# Chạy lại kiểm thử hành trình Giới thiệu

Website local chạy commit `1b3c844` trên nhánh `codex/banigroup-stitch-public`. Bộ kiểm thử xuất phát từ `f0075d9`. Chạy tại [URL mặc định](http://127.0.0.1:8091/) bằng Chromium desktop 1280 px và mobile 390 px.

## Căn cứ cập nhật ca kiểm thử

1. Yêu cầu trước đó đặt nút “Tìm hiểu về Bani Group” trong khối Giới thiệu trên trang chủ. Commit website `ddc9752` thêm cả khối và nút trong `resources/views/public/home.blade.php`.
2. Yêu cầu sau đó ghi “sẽ bỏ phần Giới thiệu Bani Group trên Trang chủ”. Commit `0254297` xóa phần Blade chứa khối và nút. Cùng commit đó, PHPUnit chuyển sang kiểm tra khối vắng mặt ở trang chủ và giữ liên kết đến trang Giới thiệu.
3. Yêu cầu tiếp theo đưa Trang chủ lên trước Giới thiệu và tô vàng mục đang mở. Commit `1b3c844` đổi thứ tự menu cùng kỳ vọng PHPUnit tương ứng. Luồng đã duyệt dẫn đến `/gioi-thieu` từ menu.

Có thể xem lại bằng `git show ddc9752 -- resources/views/public/home.blade.php`, `git show 0254297 -- resources/views/public/home.blade.php tests/Feature/WebsiteContentTest.php` và `git show 1b3c844 -- resources/views/partials/public-nav.blade.php` trong repo website.

## Phạm vi ca kiểm thử

Ca menu hiện có trên mỗi kích thước đã bấm Giới thiệu và xác minh URL. Ca này giờ kiểm tra thêm tiêu đề chính tại đích. Trên desktop, Playwright bấm mục Giới thiệu trong menu chính. Trên mobile, Playwright mở menu rồi bấm mục Giới thiệu. Cả hai xác nhận `/gioi-thieu` và tiêu đề chính hiển thị. Ca mở trực tiếp màn Giới thiệu vẫn kiểm tra phần nội dung và liên kết nội bộ của trang.

Tổng số giảm từ 48 xuống 46 vì gộp hai ca nút cũ, mỗi kích thước một ca, vào hai ca menu sẵn có. Chỉ repo kiểm thử có thay đổi. Các ca gửi form tiếp tục chạy trên Laravel và SQLite riêng.

Toàn bộ `npm run test:ui` hoàn tất với **46 ca đạt, 0 thất bại, 0 bỏ qua**. Mỗi kích thước có 23 ca đạt. `npm run typecheck` cũng thành công.

- [Báo cáo HTML chạy lại](artifacts/chay-lai-gioi-thieu/playwright-report/index.html)
- [Kết quả JSON chạy lại](artifacts/chay-lai-gioi-thieu/run.json)
- [Báo cáo lần đầu](bao-cao-lan-dau.md)
