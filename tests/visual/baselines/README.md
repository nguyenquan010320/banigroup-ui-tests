# Ảnh chuẩn đã duyệt

Hai ảnh `trang-chu-hero.png` lấy từ ảnh Laravel đã duyệt tại commit website `f231da3`, trong thư mục `visual-delivery/stitch-compare/laravel` của máy này. Dùng phần hero vì ảnh vật liệu minh họa và tiêu đề trùng dữ liệu hiện tại. Các phần có thay đổi về dữ liệu, menu và footer được quản lý riêng theo ảnh toàn trang chờ duyệt.

| Ảnh gốc | Vùng cắt theo metadata của ảnh gốc |
|---|---|
| `1280.png` | x=0, y=81, rộng 1280, cao 571 |
| `390.png` | x=0, y=65, rộng 390, cao 584 |

Kiểm tra `@visual` bỏ qua khi ảnh hero hoặc tiêu đề không cùng dữ liệu với mốc. Ngưỡng 0,5% số pixel dành cho sai khác raster chữ nhỏ. Ảnh lỗi thị giác có tệp expected, actual và diff trong báo cáo Playwright. Tệp chụp mới được lưu vì mục đích duyệt.
