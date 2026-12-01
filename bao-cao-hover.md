# Đồng bộ hover và focus công khai

Kiểm tra tại [URL local mặc định](http://127.0.0.1:8091/). Mốc website trước sửa là `1b3c844`, bản sau sửa là `0199634` trên `codex/banigroup-stitch-public`. Mốc Playwright là `437d1c1`.

| Thành phần | Quan sát trước khi sửa | Kết quả sau khi sửa |
|---|---|---|
| Hai hotline và Google Maps ở footer, trang Liên hệ | `a:hover` trong `bani.css` ghi đè màu kế thừa của hotline. Chữ xanh trên nền xanh đậm chỉ đạt 1,20:1 khi rê. Maps có màu hover riêng. | Hotline và Maps dùng chữ trắng, gạch chân vàng khi hover. Cả ba đạt 16,64:1. |
| Nút vàng ở header, trang chủ, danh mục, chi tiết sản phẩm, báo giá và liên hệ | Quy tắc header và nút nội dung nhận màu hover khác nhau. Nút theo quy cách có quy tắc nâu riêng trong `product-detail.css`. | Dùng nền hover `#FFD18A` và chữ `#002413`, đạt 11,68:1 ở các nút đo được. |
| Liên kết và thẻ trên nền sáng | “Xem chi tiết” ở danh mục dùng màu nâu khi hover, đạt 5,85:1. Màu, gạch chân của liên kết trong thẻ thay đổi theo từng trang. | Dùng xanh đậm và gạch chân tại liên kết thực sự bấm được. Ví dụ danh mục đạt 15,06:1. Thẻ thông tin có con trỏ mặc định. |
| Menu, bộ lọc và phân trang | Rê mục Dự án và rê mục menu mobile hiển thị gần như mục đang chọn. | Mục đang chọn giữ dấu nền hoặc viền vàng riêng. Hover dùng gạch chân, bộ lọc chưa chọn có nền sáng. Phân trang được thử trên hai trang sản phẩm của SQLite vì danh mục preview chỉ có hai sản phẩm. |
| Biểu mẫu và phím Tab | Viền focus dùng chung màu vàng nên khó thấy trên nền sáng. | Viền xanh trên nền sáng, vàng trên nền đậm. Khi lỗi, viền đỏ giữ trên ô nhập và bộ chọn lúc hover hoặc focus. Kiểm thử lỗi 422 chạy trên SQLite riêng. |
| Ba icon liên hệ | Logo kênh chờ cấu hình bị giảm độ đậm. Viền hover và focus dùng các quy tắc riêng. | Icon có URL dùng cùng viền xanh khi hover và focus, kèm viền focus bàn phím. Kênh chờ cấu hình giữ màu logo, có viền nét đứt và mô tả trạng thái. |

Tỷ lệ được đo từ màu thực tế Chromium sau khi chồng các nền trong suốt. Các ảnh chụp giữ cùng viewport 1280 px và cùng thao tác trước/sau. Màu logo ảnh được kiểm tra qua biểu tượng hiển thị và độ đậm, còn độ tương phản chữ đo qua màu CSS. Ở 390 px đã thử chạm lần đầu vào menu, lọc, phân trang, thẻ sản phẩm, nút form và icon đã cấu hình. Các thao tác hover riêng dùng `(hover: hover)`. URL icon đã cấu hình được thử bằng đích giả trong instance riêng.

Vite build và kiểm tra TypeScript thành công. PHPUnit đạt 35 ca và 570 xác nhận. Playwright đạt **54 ca, gồm 46 ca hiện có và 8 ca mới**, với 0 thất bại và 0 bỏ qua. Hai ảnh chuẩn hero từ `f231da3` vẫn đạt.

- [Báo cáo HTML](artifacts/hover-audit/playwright-report/index.html)
- [Ảnh so sánh trước và sau](artifacts/hover-audit/anh-doi-chieu.html)
- [Số đo trước](artifacts/hover-audit/before.json) và [số đo sau](artifacts/hover-audit/after.json)
