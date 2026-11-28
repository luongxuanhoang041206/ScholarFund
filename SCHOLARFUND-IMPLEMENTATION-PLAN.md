# ScholarFund — Kế hoạch triển khai từ A đến Z

**Phiên bản:** 1.0  
**Cơ sở:** `ScholarFund_6_Month_Roadmap_Midnight_Privacy_ZKP_v2` và `ScholarFund_MVP_Business_Spec_Architecture_v0.1`  
**Thời lượng tham chiếu:** 24 tuần  
**Mục tiêu:** xây dựng, kiểm thử và trình diễn một prototype nghiên cứu về phân bổ học bổng có bảo vệ dữ liệu, kiểm tra được policy và trạng thái trên Midnight.

> Đây là kế hoạch triển khai, không phải khẳng định mọi cơ chế riêng tư, proof, credential, wallet hay phí đều đã được Midnight hỗ trợ theo cách thiết kế. Mỗi tích hợp phụ thuộc nền tảng cần qua technical gate và có bằng chứng chạy được.

---

## 1. Kết quả cuối cùng cần đạt

Người xem có thể theo dõi một luồng dùng **dữ liệu tổng hợp**:

1. Donor tạo quỹ và công bố policy có phiên bản.
2. Applicant chuẩn bị dữ liệu riêng tư và tạo claim/proof theo cơ chế đã xác minh.
3. Hệ thống chấp nhận hoặc từ chối claim theo policy, quỹ, kỳ và phiên bản đúng.
4. Committee ra quyết định trong giới hạn vai trò, số suất và ngân sách đã cấu hình.
5. Hệ thống ghi nhận award và payout giả lập, không chuyển tiền thật.
6. Public auditor kiểm tra policy, commitment và các chuyển trạng thái được phép công khai mà không cần xem hồ sơ gốc.

Kèm theo demo phải có: test dương/âm tự động, threat model, kiểm tra rò rỉ dữ liệu, ghi chú giả định và giới hạn, hướng dẫn cài đặt tái lập, cùng benchmark chỉ dùng những metric có thể đo đáng tin cậy.

## 2. Phạm vi và nguyên tắc không đổi

### Trong MVP

- Một quỹ mẫu, một policy công khai có phiên bản và một kỳ/campaign.
- Policy demo có thể dùng điều kiện GPA và thu nhập trên dữ liệu tổng hợp.
- Fund, CriteriaVersion, application/eligibility, decision, award và payout record.
- Kiểm soát quyền, state transition, chống replay/double claim và giới hạn ngân sách/số suất.
- Applicant, donor/committee và public audit journey ở mức đủ để trình diễn.
- Eligibility proof/privacy workflow chỉ được mô tả là bảo đảm mật mã khi đã có technical spike và test xác nhận.

### Ngoài phạm vi

- Hồ sơ cá nhân hoặc credential thật.
- Chuyển học bổng/fiat/token thật, ngân hàng, tokenomics hoặc vận hành quỹ thật.
- Nhiều chain, bridge, credential/DID ecosystem hoàn chỉnh, hoặc xây proving system từ đầu.
- Khẳng định ẩn danh tuyệt đối, credential đầu vào luôn chân thực, hay donor/committee phân bổ công bằng.
- Tuyên bố fee, hiệu năng, wallet UX hoặc tính năng riêng tư chưa được đo/kiểm chứng.

### Nguyên tắc kỹ thuật

1. Raw GPA, thu nhập, giấy tờ, witness và secret không được ghi lên public chain/event/log.
2. Policy đã publish là bất biến; mọi sửa đổi tạo version mới.
3. Claim gắn với `fundId`, policy version, campaign/round và domain context.
4. Contract/state transition là nơi thực thi invariant quan trọng; UI/API chỉ hỗ trợ, không thay thế guard.
5. PostgreSQL là lớp ứng dụng/index/read model, không thay thế chain state làm nguồn sự thật.
6. Mọi giới hạn chưa giải quyết được phải hiển thị trong demo/report, không che bằng mock mang dáng vẻ bảo đảm thật.

## 3. Cổng quyết định kỹ thuật

Trước khi code phụ thuộc vào một primitive, ghi lại kết quả của các gate sau:

| Gate | Cần xác nhận | Nếu chưa xác nhận |
|---|---|---|
| Network/toolchain | Network đích; compiler, Compact, runtime, SDK tương thích; cách compile/test/deploy | Giữ local devnet; pin phiên bản hiện chạy được; không tuyên bố public deployment |
| State và quyền | Cách biểu diễn state, caller/role, visibility, transaction và event trong Compact hiện hành | Thu nhỏ state machine; không tự giả định quyền/field là private |
| Proof/privacy | Private input, witness, proof generation/verification, disclosure và dữ liệu transaction công khai | Chuyển claim sang PoC/future work; chỉ demo logic không tuyên bố ZK |
| Credential trust | Cách xác minh chữ ký issuer, key validity và revocation | Ghi rõ trust assumption; chỉ dùng fixture tổng hợp, không tuyên bố xác thực credential |
| Replay/nullifier | Cơ chế chống replay an toàn, scope theo fund/campaign, nguy cơ linkability | Không dùng ID ổn định hoặc nhạy cảm; khóa phạm vi demo và công khai limitation |
| Ví/phí/metrics | Cách ký/gửi giao dịch, DUST/fee và metric chính thức có thể lấy | Ghi rõ constraint; không tuyên bố no-wallet hoặc ước lượng phí |

Mỗi gate có một artifact: ghi chú ngắn, link tài liệu chính thức/phiên bản hoặc test tái lập. Không tiếp tục architecture phụ thuộc một gate đang thất bại nếu chưa có quyết định fallback.

## 4. Kế hoạch 24 tuần

Các tuần là thứ tự và thời lượng tham chiếu từ roadmap. Nếu repo đã có artifact tương ứng, xác nhận bằng cách chạy lại và lưu bằng chứng; không đánh dấu hoàn thành chỉ vì code/tài liệu đã tồn tại.

### M1 — Foundation, tuần 1–4

| Tuần | Việc chính | Artifact/tiêu chí hoàn thành | Demo |
|---|---|---|---|
| 1 | Chốt bản thiết kế đã review; kiểm tra repo, môi trường, network và toolchain | Context diagram, glossary, log baseline compiler/setup/test; các quyết định nghiệp vụ được ghi vào spec | Cả nhóm giải thích được luồng và ranh giới public/private |
| 2 | Nắm kiến trúc Midnight, public/private state, contract model và data flow | Architecture note v1, danh sách dữ liệu public/private, threat list ban đầu | Chỉ ra mỗi nhóm dữ liệu lưu ở đâu và ai xem được |
| 3 | Ôn Compact qua contract nhỏ, state/registry và kiểm thử transition | Contract lab, test checklist, domain model nháp | Thực hiện một transition hợp lệ và một transition bị từ chối |
| 4 | Khóa baseline và quy trình phát triển | README/setup tái lập; compile/deploy/e2e baseline; compatibility record; demo script | Repo chạy được trên môi trường nhóm hỗ trợ |

**Gate M1:** xác định chính xác lệnh test hiện có và baseline thực tế. Không coi việc deploy scaffold là kiểm thử nghiệp vụ ScholarFund.

### M2 — ScholarFund v0, tuần 5–8

| Tuần | Việc chính | Artifact/tiêu chí hoàn thành | Demo |
|---|---|---|---|
| 5 | Chuyển quyết định nghiệp vụ thành domain model và state machine | Fund, CriteriaVersion, Application, Decision, Award, Payout; role/action matrix; invariant list | Trình bày từ tạo quỹ tới payout record |
| 6 | Thực hiện publish policy version và integrity | Canonical policy format được định nghĩa; version/commitment; version đã publish không bị ghi đè | Publish v1 rồi v2; hồ sơ cũ vẫn tham chiếu v1 |
| 7 | Xây threat model và kiểm tra quyền | Threat model v1; cases cho unauthorized action, state sai, policy tampering | Chạy qua 5–10 kịch bản tấn công và kết quả mong đợi |
| 8 | Hoàn thành ScholarFund v0 chưa có privacy proof | Contract flow và integration cơ bản; state-transition tests; luồng end-to-end nghiệp vụ | `createFund → publishCriteria → apply/eligibility placeholder → approve/reject → award → payout record` |

**Gate M2:** luồng nghiệp vụ và invariant chạy được trước khi đưa ZK vào. Nếu chưa có proof mechanism đã kiểm chứng, eligibility ở giai đoạn này phải được gọi đúng là placeholder/test path, không phải xác minh riêng tư.

### M3 — Privacy/ZKP PoC, tuần 9–12

| Tuần | Việc chính | Artifact/tiêu chí hoàn thành | Demo |
|---|---|---|---|
| 9 | Ôn hash, commitment, binding/hiding và dữ liệu cần cam kết | Crypto note; mini-lab commitment có secret nonce; test thay policy | Thay policy nhưng giữ commitment phải bị phát hiện theo thiết kế |
| 10 | Định nghĩa statement, witness, prover/verifier và thuộc tính cần chứng minh | ZK concept diagram; public/private input map; statement “GPA ≥ ngưỡng” làm ví dụ | Giải thích statement khác gì witness và dữ liệu công khai |
| 11 | Đánh giá các cách tiếp cận và lập danh sách điều kiện tích hợp | ZK design note, paper matrix, attack checklist; không chọn thư viện theo giả định EVM | Mô tả pipeline và assumption mà không đánh đồng ZK với kiến trúc sản phẩm |
| 12 | Spike cơ chế privacy/proof cụ thể của Midnight | PoC tối thiểu chạy được hoặc báo cáo go/no-go có test và fallback | Trình diễn proof/claim theo cơ chế đã xác nhận; nếu không khả thi, demo limitation/fallback |

**Gate M3:** chỉ đi tiếp khi có test tái lập chứng minh cơ chế được hỗ trợ trong toolchain/network mục tiêu. Không dùng Circom/snarkjs/Groth16/PLONK trong implementation trừ khi integration path đã được xác minh.

### M4 — Eligibility, tuần 13–16

| Tuần | Việc chính | Artifact/tiêu chí hoàn thành | Demo |
|---|---|---|---|
| 13 | Bind statement với quỹ, phiên bản, campaign và domain context | Statement spec; bảng public/private inputs; test sai fund/version/round | Cùng claim dùng sai context bị từ chối |
| 14 | Hiện thực eligibility flow theo PoC đã qua gate | Eligibility PoC với dữ liệu tổng hợp; test điều kiện đúng/sai; limitation issuer rõ ràng | Claim hợp lệ được chấp nhận, claim sai ngưỡng bị từ chối |
| 15 | Nối verification với contract state transition và anti-replay | Verification gate; replay/double claim/stale proof/role tests | Proof hợp lệ cho phép transition; replay hoặc caller sai bị chặn |
| 16 | Đóng vertical slice applicant private application | E2E từ chuẩn bị claim tới status; positive + negative test suite | Applicant submit → verify → trạng thái cập nhật; không lộ raw attributes |

**Gate M4:** không hiển thị trạng thái eligible trước khi transaction/verification đạt trạng thái được định nghĩa; không gọi test property proof là issuer-authenticity test nếu chữ ký issuer chưa được xác minh.

### M5 — DApp và public audit, tuần 17–20

| Tuần | Việc chính | Artifact/tiêu chí hoàn thành | Demo |
|---|---|---|---|
| 17 | Chốt ranh giới frontend/backend/contract và application API | DApp architecture, API contract, DB/read-model schema, auth/RBAC decisions | Clickable end-to-end flow |
| 18 | Xây donor/committee journey | Tạo quỹ, publish policy, xem thông tin được phép, approve/reject; role/state validation | Donor publish → committee quyết định đúng quyền |
| 19 | Xây applicant journey và xử lý trạng thái giao dịch | Chuẩn bị claim, submit, pending/failed/confirmed UX; tránh gửi raw data lên API | Applicant làm proof/claim mà public view không lộ GPA/thu nhập |
| 20 | Xây public audit và rà soát leakage | Public policy/version/commitment, public events, aggregate counters, caveats; audit consistency/leakage tests | Từ publish policy tới claim/award/audit |

**Gate M5:** public audit không hiển thị mapping identity ↔ nullifier/application; rà soát timestamp, số tiền, cohort nhỏ và các metadata có thể liên kết.

### M6 — Đánh giá và hoàn thiện, tuần 21–24

| Tuần | Việc chính | Artifact/tiêu chí hoàn thành | Demo |
|---|---|---|---|
| 21 | Chốt phương pháp benchmark, metric và môi trường | Benchmark protocol; dataset seed; toolchain/network versions; xác định metric không đo được | Giải thích đo gì, loại gì và giới hạn ra sao |
| 22 | Chạy benchmark có thể tái lập | Raw samples và bảng tổng hợp; median/p95 khi đủ dữ liệu; không bịa fee/cost | Tái chạy một benchmark từ hướng dẫn |
| 23 | Security review, sửa lỗi nghiêm trọng, kiểm fresh setup | Security/threat report; negative tests; fresh setup; README/reproducibility package | Chạy attack cases và cài lại từ đầu |
| 24 | Đóng gói demo và research package | DApp, report, limitations, benchmark, demo script 5–10 phút | Policy publish → private claim/proof → decision/award → public audit |

**Gate M6:** mọi claim trong báo cáo phải gắn với test/evidence hoặc được đánh dấu assumption/limitation. Không dùng kết quả đo trên nền tảng khác để suy ra metric của Midnight.

## 5. State machine và invariant cần code/test

State machine dưới đây là mục tiêu nghiệp vụ. Cách biểu diễn cụ thể phải khớp khả năng Compact đã xác nhận.

- **Fund:** `DRAFT → PUBLISHED/OPEN → CLOSED`; chỉ owner/role đúng được publish hoặc close.
- **CriteriaVersion:** `DRAFT → PUBLISHED → CLOSED/SUPERSEDED`; published version bất biến.
- **Application (ưu tiên private/off-chain):** `DRAFT → PROOF_PENDING → ELIGIBLE/INELIGIBLE → DECISION_PENDING → APPROVED/REJECTED → AWARDED → PAYOUT_RECORDED`.
- **Public contract state:** policy/version reference, claim/nullifier state tối thiểu, award count/budget aggregate và các transition được phép công khai.

Invariant bắt buộc:

1. Quỹ không nhận claim trước khi mở hoặc sau khi đóng.
2. Policy version đã publish không được sửa tại chỗ.
3. Claim chỉ dùng đúng fund, criteria version, campaign và thời hạn.
4. Nullifier/claim chống sử dụng lại trong phạm vi được quyết định.
5. Chỉ role hợp lệ mới thực hiện action đặc quyền.
6. Chỉ claim đã qua eligibility gate mới đủ điều kiện quyết định/award.
7. Không award lặp; không vượt budget hoặc award cap, kể cả request đồng thời.
8. Award/payout record tham chiếu policy version áp dụng.
9. Payout trong MVP là record giả lập, không phải bằng chứng đã trả tiền thật.
10. Public state/event/API/log không chứa raw personal values, witness hoặc secrets.

## 6. Ma trận kiểm thử tối thiểu

Tạo test tự động theo nhóm; ở cuối MVP hướng tới ít nhất 8–12 negative scenarios như Definition of Done trong spec.

| Nhóm | Case tiêu biểu | Kết quả mong đợi |
|---|---|---|
| Fund/policy | Tạo trùng; publish không có quyền; sửa version đã publish; version sai/thấp hơn | Reject; state/version cũ không đổi |
| Thời gian/trạng thái | Claim trước open, sau close, hoặc sai effective period | Reject |
| Eligibility/context | Sai GPA/income; sai fund, version, campaign hoặc domain context | Reject; không tiết lộ raw lý do/giá trị |
| Credential | Chữ ký giả/issuer ngoài trust set/expired credential nếu đã hỗ trợ | Reject; nếu chưa hỗ trợ thì báo limitation, không gắn nhãn test authenticity |
| Replay/award | Submit lại nullifier; award lần hai; payout cho award không hợp lệ | Không tạo transition hoặc chiếm suất lần hai |
| Quyền | Applicant publish/decision; committee sửa policy hoặc gọi action sai quyền | Reject; state không đổi |
| Budget/cap | Award vượt ngân sách/số suất; hai award đồng thời cho slot cuối | Chỉ action hợp lệ được ghi; invariant giữ |
| Integrity | Policy thay đổi nhưng giữ commitment; proof cũ dùng cho version mới | Reject hoặc mismatch được phát hiện |
| Privacy | Quét state, tx fields, events, API response, logs và errors | Không tìm thấy dữ liệu nhạy cảm được bảo vệ |
| Audit | Indexer/read model thiếu hoặc trễ dữ liệu; so với chain state | Có thể phát hiện/re-sync; không coi indexer là nguồn sự thật |
| Reliability | Proof failure, node/indexer unavailable, tx pending/rejected | UI hiển thị đúng pending/failed; không báo thành công giả |

## 7. Dữ liệu và kiến trúc cần hiện thực

| Thành phần | Trách nhiệm | Giới hạn cần giữ |
|---|---|---|
| Compact contract | Fund/policy/version, authorization, claim gate, replay guard, award/budget invariants, public transitions | Không lưu raw GPA, income hay hồ sơ cá nhân |
| Applicant client | Policy view, private inputs/witness workflow, proof/claim UX, trạng thái cá nhân | Không gửi raw values lên API/chain nếu không cần |
| Donor/committee UI | Tạo quỹ, publish version, quyết định trong quyền hạn | Không cho bypass guard hoặc overwrite policy |
| NestJS API (khi triển khai) | Auth/RBAC, validation, orchestration, restricted metadata, index/read API | Không tự quyết định eligibility bằng dữ liệu client chưa được xác minh |
| PostgreSQL (khi triển khai) | Account/role, private metadata cần thiết, projection và báo cáo | Tối thiểu hóa dữ liệu, access control/mã hóa; không thay chain state |
| Public audit UI | Đọc policy/version và các trường/event cho phép; trình bày limitation | Không deanonymize hoặc quảng bá fairness proof |
| Midnight.js/node/indexer/proof infra | Compile/deploy, ký/gửi giao dịch, proof và đọc state theo API chính thức | Pin phiên bản đã xác minh; không giả định tương thích EVM |

Thứ tự hiện thực để giảm rủi ro: **baseline/toolchain → contract lab → state machine chưa có ZK → policy integrity → security tests → proof technical spike → eligibility integration → UI/API → public audit → benchmark/reproducibility**.

## 8. Phân chia công việc nhóm 4 người

Phân vai theo roadmap; nếu nhóm khác quy mô, giữ trách nhiệm và artifact, không nhất thiết giữ tên vai trò.

| Vai trò | Ownership | Artifact review hằng tuần |
|---|---|---|
| M — technical core | Compact, Midnight integration, proof workflow, quyết định kỹ thuật | Code/contract, tests, ADR/technical gates, demo chạy được |
| A — policy/research | Problem framing, policy, research questions, literature, methodology | Policy spec, rationale, paper matrix, assumptions/limitations |
| B — security/evaluation | Threat model, abuse cases, negative tests, leakage, benchmark | Attack matrix, test evidence, raw measurements, security report |
| C — product/API/audit | User flow, wireframes, API/DB contract, audit UX, reproducibility | Wireframes, API contract, ERD, audit screen, README/demo assets |

Mỗi thành viên cần technical literacy đủ để giải thích luồng, ranh giới tin cậy và limitation; không yêu cầu cả nhóm cùng trở thành blockchain developer.

## 9. Nhịp làm việc và quản lý tiến độ

Mỗi tuần chốt:

- **Objective:** tuần này cần giải quyết điều gì?
- **Completed:** việc nào đã hoàn thành?
- **Artifact:** code/test/diagram/table/README nào chứng minh?
- **Demo:** cuối tuần có thể mở và trình diễn điều gì?
- **Blocker:** đang kẹt ở gate/quyết định nào, ai xử lý?
- **Next:** artifact nào chuyển thành feature ở tuần tiếp theo?

Definition of Done hằng tuần là **artifact + hiểu + demo**. “Đã đọc/đang nghiên cứu” chưa đủ nếu không có đầu ra có thể review.

Mỗi milestone kết thúc bằng review: đối chiếu acceptance criteria, chạy test, lưu commit/version/environment và ghi các assumption/limitation. Không chuyển milestone nếu gate trước đó thất bại mà chưa có fallback được chấp thuận.

## 10. Definition of Done toàn dự án

- Có thể cài đặt từ hướng dẫn trên môi trường được hỗ trợ; phiên bản compiler/runtime/SDK/network được ghi rõ.
- Policy v1/v2 và state transitions hoạt động; version cũ không bị sửa âm thầm.
- Luồng demo từ publish policy đến public audit chạy bằng dữ liệu tổng hợp.
- Proof/privacy claim khớp chính xác với cơ chế đã kiểm chứng; trust issuer được tách riêng.
- Context binding, authorization, replay guard, award cap/budget và double-award có test.
- Có ít nhất 8–12 negative scenarios tự động ở cuối MVP.
- Test kiểm tra raw GPA/income/identity/document/secrets không rò qua public surfaces.
- Public audit có caveat về nullifier, timing, amount, small cohort và limitation fairness.
- Payout được gắn nhãn rõ là mock; không có giao dịch tài chính thật.
- Benchmark có protocol, môi trường, raw evidence và chỉ báo cáo metric có thể tái lập.
- Báo cáo phân biệt kết quả đã đo, assumption, limitation và future work.
- Demo cuối dài 5–10 phút, người xem hiểu policy → claim → decision/award → audit.

## 11. Việc bắt đầu ngay

1. Ghi các quyết định đã review vào bản spec chính thức: quyền xem danh tính, cách chọn khi nhiều người đủ điều kiện hơn số suất, giới hạn của proof phiên bản đầu, thông tin công khai và phạm vi lát cắt ưu tiên.
2. Chạy lại baseline hiện có và lưu kết quả: compiler/version, setup, compile, deploy/e2e, network, Node/OS và lỗi còn tồn tại.
3. Tạo backlog tuần 1–4 và phân owner cho từng artifact; chưa bắt đầu UI/API đầy đủ.
4. Tạo test harness/lab nhỏ cho Compact, rồi xác nhận state, authorization và test workflow hỗ trợ thế nào.
5. Chuyển contract hiện tại từ ví dụ đăng ký commitment sang state machine fund/policy v0; viết positive/negative transition tests.
6. Giữ dữ liệu tổng hợp và payout giả lập; chỉ lên kế hoạch proof integration sau khi technical gate tương ứng có kết quả.

**Điều kiện bắt đầu implementation ScholarFund v0:** spec đã review có các lựa chọn còn mở được ghi rõ; baseline được lưu; contract state machine và test path đã xác nhận; nhóm đồng thuận với dữ liệu demo và scope chưa có proof cho milestone M2.

---

## Tài liệu nguồn

- `ScholarFund_6_Month_Roadmap_Midnight_Privacy_ZKP_v2.docx` — thứ tự đào tạo và roadmap 24 tuần.
- `ScholarFund_MVP_Business_Spec_Architecture_v0.1.docx` — nghiệp vụ, yêu cầu, kiến trúc, data model, threat model và tiêu chí nghiệm thu.
