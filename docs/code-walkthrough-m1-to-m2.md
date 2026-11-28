# ScholarFund: đọc code từ M1 đến M2

Tài liệu này hướng dẫn đọc code theo thứ tự: từ nền M1, qua contract M2, đến cách simulator, test và CLI gọi nhau. Mục tiêu là hiểu request chạy qua những hàm nào và file nào chịu trách nhiệm cho phần nào.

## 0. Bản đồ nhanh

Project hiện có hai luồng. M1 là app Midnight mẫu có wallet, provider, deployment và CLI để gửi transaction. M2 là contract nghiệp vụ ScholarFund cùng test/CLI simulator chạy trong một process Node. M2 chưa được nối vào deployment M1.

```text
M1 — luồng network thật
src/setup.ts
  ├─ docker compose up (local devnet) hoặc dịch vụ public network
  ├─ npm run compile → contracts/hello-world.compact
  └─ npm run deploy → src/deploy.ts → contract address
                                    ↓
                         src/cli.ts → callTx → network

M2 — luồng mô phỏng hiện tại
contracts/scholarfund-v0.compact
  └─ scripts/compile-m2.mjs → compact compile
          └─ contracts/managed/scholarfund-v0/ (generated code/artifacts)
                └─ src/m2-sim.ts → gọi circuit trong Compact runtime
                    ├─ tests/m2-contract.test.ts
                    └─ scripts/m2-cli.ts

src/m2-policy.ts ── tạo ID và digest dùng bởi test/CLI M2
```

## 1. M1: từ contract mẫu đến transaction

### 1.1 Contract M1 chỉ đăng ký Fund và digest tiêu chí

File: [`contracts/hello-world.compact`](../contracts/hello-world.compact)

Logic rút gọn của contract:

```compact
export ledger fundCriteriaCommitments: Map<Bytes<32>, Bytes<32>>;

export circuit registerFund(fundId: Bytes<32>, criteriaCommitments: Bytes<32>): [] {
  const publicFundId = disclose(fundId);
  const publicCriteriaCommitment = disclose(criteriaCommitments);
  assert(!fundCriteriaCommitments.member(publicFundId), "Fund already exists");
  fundCriteriaCommitments.insert(publicFundId, publicCriteriaCommitment);
}
```

- `ledger` là state được contract giữ. Ở đây là map từ Fund ID sang digest tiêu chí.
- `circuit` là hàm có thể được thực thi trong contract. `registerFund` nhận hai giá trị 32-byte.
- `disclose(...)` đánh dấu giá trị được đưa ra public trong circuit/ledger.
- `member(key)` kiểm tra map đã có key chưa; `insert(key, value)` ghi state mới.
- `assert(...)` là luật bắt buộc. Nếu điều kiện sai, thao tác bị từ chối và state không được cập nhật thành công.
- `: []` nghĩa circuit không trả về một giá trị dữ liệu riêng; kết quả quan trọng là thay đổi ledger.

M1 chưa có Application, trạng thái xét duyệt, award cap hay payout. Nó là một lát cắt nhỏ để đăng ký/quy vấn Fund.

### 1.2 Người dùng nhập lệnh trong M1 CLI

File: [`src/cli.ts`](../src/cli.ts). Khi chọn đăng ký Fund, CLI đọc chuỗi nhập vào rồi:

1. Băm Fund ID và Criteria thành byte array 32-byte.
2. Gọi `deployed.callTx.registerFund(fundId, criteriaCommitment)`.
3. Midnight.js dựng transaction/proof, wallet cân bằng và ký/gửi transaction qua provider.
4. CLI in transaction ID/block height nếu gửi thành công.

Trong code có một lời gọi như sau:

```ts
const tx = await deployed.callTx.registerFund(fundId, criteriaCommitment);
```

`deployed` ở đây là đối tượng SDK gắn với contract address đã deploy. `callTx` có nghĩa là tạo/gửi transaction để gọi circuit. Đây là điểm khác biệt lớn so với M2 simulator, nơi gọi trực tiếp hàm circuit trong process.

### 1.3 Ai chuẩn bị wallet, contract và provider?

- [`src/network.ts`](../src/network.ts): biết network endpoint là gì, wallet seed nào thuộc network nào, và deployment address được lưu ở đâu.
- [`src/wallet.ts`](../src/wallet.ts): dựng wallet SDK, khôi phục state và đồng bộ wallet.
- [`src/setup.ts`](../src/setup.ts): điều phối: chọn network → bật service phù hợp → compile contract M1 → gọi deploy.
- [`src/deploy.ts`](../src/deploy.ts): nạp `contracts/managed/hello-world`, tạo providers, gọi SDK `deployContract`, lưu address.
- [`src/cli.ts`](../src/cli.ts): nạp address/artifacts, tạo providers, hỏi người dùng và gọi circuit đã deploy.
- [`docker-compose.yml`](../docker-compose.yml): mô tả các container local node, indexer và proof server. Public network dùng endpoint public cho node/indexer nhưng project thường vẫn cần proof server.

Chuỗi M1 có thể đọc là:

```text
setup.ts → deploy.ts → deployContract(...) → network
                                      ↓
                         lưu contract address
                                      ↓
cli.ts → deployed.callTx.registerFund(...) → network
```

## 2. M2: contract chứa workflow học bổng

File nguồn chính: [`contracts/scholarfund-v0.compact`](../contracts/scholarfund-v0.compact).

### 2.1 Ledger M2 lưu những loại state nào?

Đầu contract khai báo các map public như `fundStatus`, `fundBudget`, `latestCriteria`, `applicationStatus`, `applicationCriteria`, `awardAmount`, `payoutStatus`. Mỗi map lưu một loại dữ liệu để các circuit tra cứu/cập nhật.

Ví dụ:

```compact
export ledger fundStatus: Map<Bytes<32>, FundStatus>;
export ledger applicationStatus: Map<Bytes<32>, ApplicationStatus>;
export ledger awardAmount: Map<Bytes<32>, Uint<64>>;
```

Tức là Fund ID → trạng thái Fund; Application ID → trạng thái hồ sơ; Award ID → số tiền. Nhiều map thay vì một object lớn giúp Compact biểu diễn từng quan hệ riêng.

M2 không lưu hồ sơ cá nhân, GPA, thu nhập hay tài liệu ứng viên vào các map này. Nó lưu ID opaque, trạng thái, digest, reason code và số tiền. Dù ID được băm, demo này không nên được xem là hệ thống ẩn danh hoàn chỉnh.

### 2.2 `circuit`, `pure circuit`, `witness` khác nhau thế nào?

- `export circuit`: hàm contract có thể được gọi để kiểm tra luật và/hoặc thay đổi ledger, ví dụ `createFund`, `openFund`, `allocateAward`.
- `export pure circuit`: tính toán thuần, không thay ledger, ví dụ `donorKey(secret)` tính commitment của secret donor.
- `witness`: nguồn cung cấp dữ liệu private cho circuit từ private state, ví dụ `donorSecret()` hoặc `applicantSecret()`.
- `assert`: điều kiện an toàn/luật nghiệp vụ; thất bại thì circuit không hoàn tất.
- `disclose`: giá trị hoặc kết quả được công khai để lưu/kiểm tra trên ledger.

Ví dụ role authorization: constructor lưu hash/commitment của donor, còn circuit thay đổi Fund kiểm tra secret đi vào có tạo ra đúng commitment đó không:

```compact
assert(donorKey(donorSecret()) == donorAuthorization, "Unauthorized donor");
```

Ý tưởng: ledger biết commitment cần khớp, nhưng caller phải cung cấp secret qua witness để chứng minh mình giữ secret phù hợp. Với committee, contract tính `committeeKey(committeeSecret())` rồi kiểm tra key đó đã có trong `committeeMembers` hay chưa.

Các circuit này không tự biết danh tính pháp lý của người dùng. Đây là role-key demo; giữ secret, cấp quyền và xác thực danh tính thật là phần cần thiết kế thêm cho production.

### 2.3 Vì sao có nhiều circuit thay vì một hàm lớn?

Mỗi circuit đại diện cho một hành động nghiệp vụ và có guard riêng. Ví dụ:

- `createFund`: kiểm tra donor, Fund ID chưa tồn tại, ngân sách/số suất dương, thời gian hợp lệ; sau đó ghi các map Fund và khởi tạo tổng award/số suất bằng 0.
- `createCriteriaDraft`: kiểm tra fund hợp lệ, chưa đóng, Criteria ID mới, ordinal dương; ghi version ở trạng thái draft.
- `publishCriteria`: xác nhận Criteria thuộc Fund và ordinal kế tiếp đúng; đánh dấu published và cập nhật `latestCriteria`.
- `openFund`: chỉ mở Fund draft đã có Criteria published và cấu hình hợp lệ.
- `createApplication`: yêu cầu Fund đang open, thời gian trong hạn, Criteria đã published và thuộc đúng Fund/campaign; tạo application record và liên kết policy version.
- `submitApplication`: kiểm tra applicant secret khớp authorization đã tạo lúc hồ sơ được khởi tạo; chuyển DRAFT → PROOF_PENDING.
- `recordEligibilityFixture`: fixture issuer được ủy quyền ghi ELIGIBLE hoặc INELIGIBLE.
- `startCommitteeReview`: chỉ committee đã đăng ký mới chuyển hồ sơ eligible sang DECISION_PENDING.
- `decideApplication`: committee ghi approve/reject, reason code, và copy criteria version đã áp dụng.
- `allocateAward`: donor cấp Award cho hồ sơ APPROVED, trong giới hạn ngân sách và capacity.
- `recordMockPayout`/`transitionMockPayout`: tạo record payout giả lập và chuyển nó sang settled/failed giả lập.

Các map status là state machine. Ví dụ Application chạy theo nhánh chính:

```text
DRAFT → PROOF_PENDING → ELIGIBLE → DECISION_PENDING → APPROVED → AWARDED → PAYOUT_RECORDED
                       └→ INELIGIBLE       └→ REJECTED
```

Con số CLI hiển thị là enum numeric nội bộ (ví dụ Application status `3` tương ứng ELIGIBLE); nó không phải HTTP code.

## 3. Compile M2: source Compact thành JS có thể gọi

File: [`scripts/compile-m2.mjs`](../scripts/compile-m2.mjs).

Script nhận compiler flags từ command line và compile:

```text
contracts/scholarfund-v0.compact
          ↓ Compact compiler
contracts/managed/scholarfund-v0/
```

Đầu ra có generated `contract/index.js`, ledger helpers và các proving/verification artifacts tùy kiểu compile. `contracts/managed` là sản phẩm build, tương tự JS build output từ TypeScript; sửa file nguồn Compact rồi compile lại thay vì chỉnh generated output.

Script có nhánh Windows/WSL vì Compact compiler trong môi trường này chạy ở Linux/WSL. `compile:m2:fast` truyền `--skip-zk` để compile nhanh dùng simulator/test; `compile:m2` là compile đầy đủ.

## 4. `m2-policy.ts`: tạo ID và biểu diễn Criteria ổn định

File: [`src/m2-policy.ts`](../src/m2-policy.ts).

Các hàm nối với nhau như sau:

```text
Criteria input
   ↓ normalizeCriteria()  kiểm tra keys/range, thêm schema version
   ↓ canonicalCriteria()  tạo JSON với thứ tự field cố định
   ↓ criteriaCommitment()  SHA-256(prefix + canonical JSON)
   ↓ bytes32 truyền vào createCriteriaDraft()
```

`demoId(namespace, value)` cũng SHA-256 một chuỗi có prefix/namespace, rồi trả 32 bytes. Ví dụ fund ID, campaign ID và application ID thuộc các namespace khác nhau nên tránh dùng lẫn cùng loại. Trong demo nó cho ID lặp lại khi nhập cùng chuỗi; trong hệ thống thật cần lựa chọn ID/nonce phù hợp để tránh đoán hoặc liên kết người dùng.

`toHex` chỉ đổi bytes thành chuỗi để in/debug; `fromHex` làm chiều ngược lại và kiểm tra đúng 64 ký tự hex.

Lưu ý digest Criteria là **integrity digest**, không phải mã hóa: nếu Criteria là dữ liệu công khai, người khác có thể thử các giá trị ứng viên để so sánh.

## 5. `m2-sim.ts`: adapter gọi contract trong process

File: [`src/m2-sim.ts`](../src/m2-sim.ts). Đây là lớp trung gian chung của test và CLI.

### 5.1 Khởi tạo simulator

1. `createDemoPrivateState()` tạo bốn secret ngẫu nhiên 32-byte cho donor, fixture issuer, committee, applicant.
2. Dynamic import nạp generated contract từ `contracts/managed/scholarfund-v0/contract/index.js`.
3. `new compact.Contract(witnesses)` nối tên witness trong Compact với các field tương ứng trong object `privateState`.
4. `initialState(...)` chạy constructor contract để tạo ledger ban đầu và ghi authorization commitment cho donor/fixture issuer.

### 5.2 Gọi circuit

Ý tưởng rút gọn của `call`:

```ts
call(circuit, ...args) {
  const context = createCircuitContext(address, coinKey, currentState, privateState, ..., blockTime);
  const result = instance.circuits[circuit](context, ...args);
  currentState = result.context.currentQueryContext.state;
  return result;
}
```

- `createCircuitContext` chuẩn bị môi trường cần cho lần gọi: contract address giả lập, state hiện thời, private state/witnesses, và thời gian block.
- `instance.circuits[circuit](context, ...args)` thực thi circuit do compiler sinh ra.
- Nếu circuit throw/assert fail, dòng cập nhật state không chạy; lỗi quay về caller.
- Nếu thành công, simulator lấy state mới từ result và dùng state đó cho circuit tiếp theo.

`ledger()` tạo view ledger dễ đọc; `snapshot()` tạo biểu diễn state để test so sánh trước/sau khi thao tác thất bại.

**Khác với M1:** `m2-sim.ts` không gọi `deployContract`, không lấy contract address đã deploy, không tạo wallet provider và không gọi `callTx`. Nó gọi circuit trực tiếp trên runtime local.

## 6. Test gọi simulator như thế nào?

File: [`tests/m2-contract.test.ts`](../tests/m2-contract.test.ts).

Test import `ContractSim`, tạo `sim`, rồi gọi:

```ts
sim.call('createFund', fundId, campaignId, budget, capacity, start, end);
sim.call('openFund', fundId);
```

Helper `bootstrapFund` gom các bước lặp lại: tạo Fund → tạo Criteria draft → publish → mở Fund. Sau đó test tiếp tục application, eligibility, committee decision, award và payout.

Helper `rejectsWithoutMutation` chụp `sim.snapshot()`, kỳ vọng circuit ném lỗi, rồi assert state vẫn giống ban đầu. Như vậy test kiểm tra cả hai việc: sai luật thì bị từ chối, và state không bị ghi dở.

Ba nhóm test chính kiểm tra:

1. Canonical Criteria/digest ổn định và input không hợp lệ bị chặn.
2. Luồng M2 hoàn chỉnh, gồm version Criteria v1/v2, decision, award, payout.
3. Các trường hợp quyền sai, hồ sơ trùng/không đủ điều kiện, vượt ngân sách/capacity và thao tác sai thứ tự.

## 7. CLI M2 gọi từng circuit ra sao?

File: [`scripts/m2-cli.ts`](../scripts/m2-cli.ts).

Khi chạy `cli:m2`:

1. Tạo `readline` để đọc câu trả lời từ terminal.
2. Tạo `privateState` demo một lần cho phiên này.
3. Tạo `sim = new ContractSim(privateState)`.
4. Vòng lặp menu hỏi lựa chọn.
5. Mỗi case gọi một hoặc nhiều `sim.call(...)`.
6. Sau bước thành công, `showLedger()` đọc `sim.ledger()` và in status/tổng tiền/ID rút gọn.
7. Khi thoát, process kết thúc và state memory bị bỏ.

Mapping menu → circuit:

| Menu | Circuit được gọi |
|---|---|
| 1 Tạo/mở Fund | `createFund` → `createCriteriaDraft` → `publishCriteria` → `openFund` |
| 2 Application | `createApplication` → `submitApplication` |
| 3 Eligibility | `recordEligibilityFixture` |
| 4 Review | `addCommitteeMember` → `startCommitteeReview` |
| 5 Decision | `decideApplication` |
| 6 Award | `allocateAward` |
| 7 Ghi payout | `recordMockPayout` |
| 8 Kết quả payout | `transitionMockPayout` |
| 9 Xem | Chỉ đọc `sim.ledger()`, không gọi circuit thay đổi state |

Ví dụ chọn **1**: CLI hỏi input, gọi `demoId` tạo IDs, gọi `criteriaCommitment` tạo digest, sau đó gọi bốn circuit setup theo thứ tự. Nếu `createFund` hoặc bước sau lỗi, error bị catch và in ra terminal. Nếu createFund thành công mà bước sau lỗi thì state Fund vẫn đã có trong phiên; vì mỗi circuit là một lần gọi riêng.

Ví dụ chọn **6**: CLI tạo `awardId`, gọi `allocateAward`; contract tự tra Application → Fund, kiểm tra APPROVED, kiểm tra số tiền/ngân sách/số suất, rồi ghi Award và tăng các tổng. CLI không tự quyết định các luật đó.

## 8. Một thao tác “Tạo Fund” chạy từ đầu đến cuối

```text
Người dùng chọn 1 trong m2-cli.ts
  ↓
ask()/amount() lấy dữ liệu terminal và kiểm tra số dương
  ↓
demoId() tạo fundId/campaignId/policyId
criteriaCommitment() chuẩn hóa + hash Criteria
  ↓
sim.call('createFund', ...)
  ↓
ContractSim.call dựng Compact circuit context
  ↓
generated Compact circuit createFund thực thi luật trong .compact
  ↓ thành công
ContractSim cập nhật state hiện tại
  ↓
CLI tiếp tục gọi createCriteriaDraft → publishCriteria → openFund
  ↓
showLedger() đọc state mới và in kết quả
```

Ở M1 luồng tương tự ở mức khái niệm, nhưng đoạn cuối khác: thay vì cập nhật state local, SDK dựng/gửi transaction ra network và state được đọc lại từ chain/indexer.

## 9. Các lệnh project đang dùng

Khai báo ở [`package.json`](../package.json):

```text
npm run compile         → compile M1 hello-world
npm run setup           → setup M1/local hoặc chọn network, rồi deploy M1
npm run deploy          → deploy M1 hello-world
npm run cli             → CLI M1 gọi contract đã deploy

npm run compile:m2:fast → compile M2 nhanh cho test/simulator
npm run compile:m2      → compile M2 đầy đủ
npm run test:m2         → test circuit M2
npm run demo:m2         → chạy test flow Compact được đặt tên Compact
npm run cli:m2          → CLI thao tác M2 simulator
```

Trên Windows/WSL checkout hiện tại, README dùng `npm --script-shell powershell.exe run <script>` để giữ đúng UNC path cho npm. Trên Linux/WSL có Node cài trực tiếp, dùng `npm run <script>`.

## 10. Hiện trạng và ranh giới

- M1 deployment/CLI làm việc với `hello-world.compact`.
- M2 có contract workflow, simulator, test và CLI thủ công.
- M2 test thành công chỉ cho biết compiler-generated circuits chạy đúng trong runtime simulator với các tình huống đã kiểm tra.
- M2 chưa có deployment file riêng gọi `deployContract` với generated M2 artifact; do đó `cli:m2` không ghi gì lên Preview/Preprod.
- Eligibility hiện là boolean fixture, chưa phải credential validation hay eligibility ZKP.
- Payout chỉ ghi trạng thái mock; không có payment rail.
- Chưa có frontend, backend API hay DB cho thông tin ứng viên.

Nếu muốn lần đầu tự đọc code, thứ tự dễ theo nhất là: `hello-world.compact` → `src/cli.ts` đoạn `callTx.registerFund` → `scholarfund-v0.compact` từ `createFund` xuống `allocateAward` → `src/m2-sim.ts` → `scripts/m2-cli.ts` → `tests/m2-contract.test.ts`.
