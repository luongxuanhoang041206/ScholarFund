# Cài ScholarFund từ đầu

Hướng dẫn dành cho người nhận dự án trên Windows 10/11 hoặc Ubuntu Linux. Các lệnh dưới đây chạy trong Ubuntu/WSL, trừ khi ghi rõ PowerShell.

## 1. Chuẩn bị

- Dashboard mẫu chỉ cần Node.js và npm.
- Chạy M2 mô phỏng cần thêm mã hợp đồng đã biên dịch. Biên dịch cần Compact 0.31.1.
- Chạy devnet cục bộ cần Docker và Docker Compose v2.
- Có quyền lấy mã nguồn từ nhóm. Cần kết nối mạng để tải công cụ và image Docker.

## 2. Windows và WSL

Trên Windows 10 phiên bản 2004 (build 19041) trở lên hoặc Windows 11, mở PowerShell bằng Run as administrator và chạy

~~~powershell
wsl --install -d Ubuntu
~~~

Khởi động lại nếu Windows yêu cầu. Mở Ubuntu từ Start, tạo tên người dùng và mật khẩu Linux. Khi gõ mật khẩu trong terminal có thể không thấy ký tự hiện lên.

Kiểm tra từ PowerShell

~~~powershell
wsl --list --verbose
~~~

Ubuntu cần có VERSION là 2. Nếu đang là 1, dùng đúng tên bản phân phối trong danh sách thay cho Ubuntu

~~~powershell
wsl --set-version Ubuntu 2
~~~

Nếu WSL đã có sẵn, có thể chạy `wsl --update` trong PowerShell khi cần cập nhật. Nếu dùng Ubuntu Linux trực tiếp, bỏ qua bước WSL.

## 3. Cài Node.js và công cụ cơ bản

Trong Ubuntu

~~~bash
sudo apt update
sudo apt install -y curl git ca-certificates
~~~

Cài Node.js bằng nvm theo hướng dẫn tại https://github.com/nvm-sh/nvm. Ví dụ với bản nvm 0.41.0

~~~bash
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.41.0/install.sh | bash
source ~/.bashrc
nvm install 22
nvm use 22
node --version
npm --version
~~~

Dự án yêu cầu Node.js 22 trở lên, các lệnh chạy TypeScript trực tiếp cần ít nhất 22.6. Nếu terminal báo không tìm thấy nvm, mở terminal Ubuntu mới rồi thử lại.

## 4. Cài Midnight Compact

Compact là trình biên dịch hợp đồng của Midnight. Cài trong Ubuntu theo hướng dẫn chính thức tại https://docs.midnight.network/guides/windows-compact-setup

~~~bash
curl --proto '=https' --tlsv1.2 -LsSf https://github.com/midnightntwrk/compact/releases/latest/download/compact-installer.sh | sh
source ~/.bashrc
compact update 0.31.1
compact --version
compact compile --version
~~~

ScholarFund M2 đang dùng Compact 0.31.1, runtime 0.16.0 và Midnight.js 4.1.1. Phiên bản này dành cho bộ công cụ Ledger 8 của dự án. Mạng công khai có thể yêu cầu bộ công cụ mới hơn. Không tự nâng riêng compiler khi tiếp tục phát triển M2. Xem https://docs.midnight.network/relnotes/compact-features-by-ledger

## 5. Cài Docker cho devnet (tùy chọn)

Trên Windows, tải Docker Desktop từ https://docs.docker.com/desktop/setup/install/windows-install/ và cài theo hướng dẫn. Mở Docker Desktop, chọn WSL 2 engine nếu có tùy chọn, rồi vào Settings → Resources → WSL Integration và bật Ubuntu. Xem https://docs.docker.com/desktop/features/wsl/ nếu cần hướng dẫn chi tiết.

Trong Ubuntu, kiểm tra

~~~bash
docker --version
docker compose version
docker info
~~~

Trên Linux trực tiếp, làm theo hướng dẫn Docker Engine và Compose cho bản phân phối tại https://docs.docker.com/engine/install/ và https://docs.docker.com/compose/install/

## 6. Lấy và chạy dự án

Lấy URL repository từ người bàn giao. Thay REPOSITORY_URL bằng URL đó

~~~bash
git clone REPOSITORY_URL scholarfund
cd scholarfund
npm install
npm run ui
~~~

Mở http://127.0.0.1:4173 trên trình duyệt. Dừng bằng Ctrl+C. Nếu đã có mã nguồn, chỉ cần chuyển vào thư mục hiện có và chạy npm install.

Nên lưu repo trong hệ thống tệp Linux, chẳng hạn ~/scholarfund. Nếu repo đã nằm ở vị trí khác, dùng đường dẫn tương ứng. Dashboard sử dụng dữ liệu mẫu trong bộ nhớ và chưa kết nối hợp đồng.

### Biên dịch và thử M2

~~~bash
npm run compile:m2:fast
npm run test:m2
npm run demo:m2
npm run cli:m2
~~~

Bản biên dịch nhanh phục vụ mô phỏng trong bộ nhớ. CLI có menu tương tác và dữ liệu mất khi thoát. Để biên dịch đầy đủ, dùng `npm run compile:m2`.

### Devnet cục bộ (tùy chọn)

Mở Docker Desktop trước trên Windows. Xem [hướng dẫn M2 trên devnet](testnet/LOCAL_DEVNET_M2_GUIDE.md) để thực hiện trình tự biên dịch, triển khai và chạy CLI cục bộ.

~~~bash
npm run devnet:up
docker compose ps
~~~

Để dừng các dịch vụ, chạy `docker compose stop`. Dữ liệu và tài nguyên đang dùng có thể ảnh hưởng đến phiên devnet sau.

## 7. Lỗi thường gặp

| Hiện tượng | Cách xử lý |
| --- | --- |
| Không nhận lệnh wsl | Kiểm tra phiên bản Windows và hướng dẫn cài WSL của Microsoft bên dưới. |
| Không nhận node hoặc nvm | Mở Ubuntu mới, chạy source ~/.bashrc rồi nvm use 22. |
| Không nhận compact | Nạp lại ~/.bashrc và kiểm tra bước cài Compact trong Ubuntu. |
| Compiler báo sai phiên bản | Chạy compact compile --version và đối chiếu 0.31.1. |
| Docker không kết nối được | Mở Docker Desktop, kiểm tra WSL Integration và chạy lại docker info. |
| Cổng 4173 đang dùng | Chọn cổng khác, ví dụ PORT=4174 npm run ui. |
| Thiếu artifact M2 | Chạy npm run compile:m2:fast trước bộ test mô phỏng. |

## 8. Xác nhận sau khi cài

- [ ] node --version và npm --version chạy được.
- [ ] Dashboard mở được và hiển thị hồ sơ mẫu.
- [ ] Compact báo phiên bản 0.31.1 và test:m2 chạy thành công nếu cần phát triển hợp đồng.
- [ ] Docker Compose và devnet hoạt động nếu cần thử luồng trên chuỗi cục bộ.

## Nguồn tham khảo

- [Cài WSL — Microsoft](https://learn.microsoft.com/windows/wsl/install)
- [Cài Compact trên Windows — Midnight](https://docs.midnight.network/guides/windows-compact-setup)
- [Cài bộ công cụ — Midnight](https://docs.midnight.network/getting-started/installation)
- [Docker Desktop với WSL — Docker](https://docs.docker.com/desktop/features/wsl/)
- [nvm — hướng dẫn cài đặt](https://github.com/nvm-sh/nvm)

Xem thêm [tài liệu bàn giao](HANDOVER.md) và [README](../README.md).
