# Bàn giao ScholarFund

Nếu máy chưa có công cụ, hãy làm theo [hướng dẫn cài từ đầu](SETUP_FROM_SCRATCH.md) trước.

## 1. Tổng quan

ScholarFund mô phỏng quy trình quản lý quỹ học bổng trên Midnight. M2 gồm quỹ, phiên bản tiêu chí, hồ sơ, quyết định của hội đồng, khoản cấp và bản ghi chi trả giả lập.

Dashboard trong `web/` là bản minh họa giao diện độc lập. Dữ liệu nằm trong bộ nhớ trình duyệt, mất khi tải lại trang. Các nút xét duyệt chỉ cập nhật dữ liệu mẫu. Dashboard chưa kết nối với hợp đồng, ví hay dịch vụ thanh toán.

## 2. Chạy giao diện

Yêu cầu Node.js 22 trở lên. Từ thư mục dự án, chạy

```bash
npm run ui
```

Mở địa chỉ được in trong terminal, mặc định là http://127.0.0.1:4173. Dừng bằng Ctrl+C. Có thể đặt biến môi trường `PORT` nếu cần đổi cổng.

Thử các bước sau

1. Mở Tổng quan và xem các chỉ số mẫu.
2. Vào Hồ sơ, tìm theo mã hoặc tên quỹ và lọc trạng thái.
3. Mở APP-1042, chọn Bắt đầu xét. Mở lại hồ sơ để thử duyệt hoặc từ chối.
4. Xem Hoạt động và tải lại trang để khôi phục dữ liệu ban đầu.

## 3. Bản đồ mã nguồn

| Vị trí | Vai trò |
| --- | --- |
| `web/index.html` | Khung trang và điều hướng |
| `web/styles.css` | Bố cục, màu sắc và giao diện trên màn hình nhỏ |
| `web/app.js` | Dữ liệu mẫu, hiển thị, tìm kiếm và thao tác trong phiên |
| `scripts/serve-ui.mjs` | Máy chủ cục bộ phục vụ giao diện |
| `contracts/` | Hợp đồng Compact M1 và M2 |
| `src/m2-sim.ts` | Bộ mô phỏng hợp đồng M2 |
| `src/m2-policy.ts` | Dữ liệu tiêu chí và định danh mẫu |
| `scripts/m2-cli.ts` | Luồng demo M2 trong terminal |
| `scripts/m2-chain-cli.ts` | Luồng M2 trên devnet cục bộ |
| `tests/` | Bộ kiểm thử hiện có |
| `docs/architecture/` | Mô hình dữ liệu và quy trình |
| `docs/testnet/` | Hướng dẫn và ghi nhận môi trường Midnight |
| `docs/milestones/` | Báo cáo mốc M2 |

## 4. Chạy phần M2

Đọc README.md để chuẩn bị Node.js, Compact 0.31.1 và các thành phần cần thiết. Cài phụ thuộc bằng `npm install` nếu chưa có. Biên dịch nhanh cần Compact compiler và thường chạy trong Linux/WSL.

```bash
npm run compile:m2:fast
npm run test:m2
npm run demo:m2
npm run cli:m2
```

Trên Windows dùng PowerShell làm npm script shell nếu đang ở đường dẫn UNC như README hướng dẫn. Với devnet Docker, xem [hướng dẫn M2 cục bộ](testnet/LOCAL_DEVNET_M2_GUIDE.md). Các lệnh mô phỏng trong bộ nhớ và devnet có phạm vi khác nhau.

## 5. Luồng nghiệp vụ

Quỹ được tạo và mở với một phiên bản tiêu chí. Hồ sơ nộp gắn với phiên bản đó. Sau bước ghi kết quả điều kiện mẫu, hội đồng xem xét và đưa ra quyết định. Hồ sơ được duyệt có thể được cấp khoản học bổng trong giới hạn ngân sách và số suất. Bản ghi chi trả M2 là mô phỏng và chưa chuyển tiền.

Đọc [mô hình dữ liệu](architecture/domain-model.md) và [máy trạng thái](architecture/state-machine.md) trước khi thay đổi luồng. Dashboard hiện chưa thực hiện đầy đủ các bước của hợp đồng.

## 6. Việc cần bàn giao trực tiếp

- Chia sẻ quyền truy cập repository và xác nhận người nhận có thể lấy mã nguồn.
- Ghi lại nhánh, commit đang bàn giao và phiên bản công cụ thực tế.
- Thống nhất người phụ trách giao diện, hợp đồng và môi trường chạy.
- Bàn giao quyền truy cập tài khoản, ví và môi trường qua kênh quản lý được nhóm phê duyệt. Tránh đưa seed, khóa hoặc dữ liệu cá nhân vào tài liệu hay Git.
- Ghi lại các lỗi còn mở, việc đang làm và người phụ trách từng việc.
- Cho người nhận tự chạy dashboard và bộ kiểm thử M2 trên máy của họ.

## 7. Việc tiếp theo

1. Thống nhất yêu cầu và vai trò người dùng cho giao diện thật.
2. Thiết kế lớp tích hợp với trạng thái hợp đồng và nguồn dữ liệu ngoài chuỗi phù hợp.
3. Hoàn thiện luồng điều kiện tham gia, quyết định và chi trả theo yêu cầu thực tế.
4. Bổ sung kiểm thử giao diện và kiểm thử tích hợp trước khi triển khai.

## 8. Xác nhận tiếp nhận

- [ ] Có quyền truy cập mã nguồn và biết commit bàn giao.
- [ ] Chạy được dashboard và thử luồng hồ sơ mẫu.
- [ ] Biết cách chạy M2 và vị trí tài liệu môi trường.
- [ ] Nắm rõ giới hạn mô phỏng và các phần chưa tích hợp.
- [ ] Có danh sách việc tồn đọng và người chịu trách nhiệm.
