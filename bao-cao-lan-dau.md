# Kết quả kiểm thử giao diện lần đầu

Ngày 01/12/2026. Website ở commit `1b3c844` trên nhánh `codex/banigroup-stitch-public`. Các ca chỉ đọc dùng [URL mặc định](http://127.0.0.1:8091/). Chromium chạy desktop 1280 × 900 và mobile 390 × 844. Các ca gửi, gửi trùng và mô phỏng lỗi dùng Laravel và SQLite tạm riêng.

**48 ca đã chạy: 46 đạt, 2 thất bại, 0 bỏ qua.** Hai ca thất bại tái hiện cùng một sai khác ở hai viewport.

## Kết quả theo yêu cầu chức năng

| URL và kích thước | Bước tái hiện | Mong đợi | Thực tế | Bằng chứng |
|---|---|---|---|---|
| `/`, 1280 và 390 px | Mở trang chủ, tìm nút “Tìm hiểu về Bani Group” trong phần nội dung | Nút hiện và mở `/gioi-thieu` | Không có nút. Menu “Giới thiệu” vẫn mở đúng trang. Đây là khác biệt với tiêu chí kiểm thử hiện tại do khối và nút đã được gỡ theo yêu cầu ở commit `0254297`. | [Ảnh desktop](artifacts/lan-dau/loi/desktop-1280/man-hinh.png) · [Trace desktop](artifacts/lan-dau/loi/desktop-1280/trace.zip) · [Ảnh mobile](artifacts/lan-dau/loi/mobile-390/man-hinh.png) · [Trace mobile](artifacts/lan-dau/loi/mobile-390/trace.zip) |

Các màn công khai đã kiểm tra có nội dung chính hiển thị, mở được các liên kết nội bộ đã kiểm tra và vừa chiều rộng cửa sổ. Menu mobile mở và đóng được. Footer có hai hotline và liên kết Maps. Fanpage chờ cấu hình trên local, cả ba icon vô hiệu hóa đúng trạng thái và không che nút gửi. Fixture có cấu hình xác nhận ba URL độc lập, nút mở Facebook trực tiếp và dải thành viên chỉ hiện bản ghi công khai.

Gạch AAC giữ đúng quy cách B khi sang báo giá. Tấm bê tông khí mở form ở cấp sản phẩm. Trên SQLite, form Liên hệ giữ “Nội thất” và ghi chú sau HTTP 422. Sửa liên hệ trả HTTP 303 cùng mã xác nhận. Gửi trùng giữ nguyên mã và số hồ sơ là một. Hồ sơ trong quản trị hiển thị lĩnh vực một lần và đầy đủ ghi chú. Ca giả lập lỗi lưu trả HTTP 503, giữ dữ liệu nhập và tạo 0 hồ sơ.

## Đối chiếu hình ảnh

Hero trang chủ đạt so sánh với phần tương ứng trong ảnh Laravel đã duyệt ở `f231da3` tại cả hai kích thước. Đã lưu 44 ảnh toàn trang, 22 ảnh cho mỗi viewport. Các ảnh này cần duyệt trước khi dùng làm mốc vì phiên bản menu, footer, dữ liệu và trạng thái đã thay đổi. Maps và Facebook được kiểm tra khung và đích liên kết. Nội dung trong iframe bên thứ ba được thay bằng phản hồi trống khi chụp.

## Ca bỏ qua và bằng chứng

Không có ca test bị bỏ qua trong lượt bàn giao. Phát nội dung từ dịch vụ bên thứ ba và gửi email thật nằm ngoài phạm vi. Laravel fixture đã dùng mailer `array`.

- [Báo cáo Playwright HTML](artifacts/lan-dau/playwright-report/index.html)
- [Bộ ảnh chờ duyệt theo màn hình](artifacts/lan-dau/anh-giao-dien.html)
- [Kết quả JSON](artifacts/lan-dau/run.json)

Các lỗi khởi tạo fixture Windows và locator trong lần chạy thử đã được sửa trong repo kiểm thử. Mã nguồn website được đối chiếu bằng `git diff HEAD`.
