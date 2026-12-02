# Kiểm thử giao diện Bani Group

Repo Playwright và TypeScript độc lập với Laravel. Địa chỉ mặc định là [website Bani Group local](http://127.0.0.1:8091/). Hai cấu hình Chromium dùng viewport 1280 × 900 và 390 × 844, DPR 1.

## Chạy trên Windows

Giữ website đang chạy và có asset Vite đã build. Laravel ở thư mục cùng cấp `bani-codex` cần có `vendor` và PHP bật `pdo_sqlite`. Đã chạy với Node 26 và PHP XAMPP.

```powershell
Set-Location E:\xampp\htdocs\banigroup-ui-tests
npm ci
npx playwright install chromium
npm run test:ui
npm run report
```

`npm run typecheck` kiểm tra TypeScript. `npm run test:ui` trả mã thoát khác 0 khi test thất bại. `npm run report` mở báo cáo HTML của lượt gần nhất. Có thể chỉ định báo cáo đã lưu bằng `npm run report -- artifacts/lan-dau/playwright-report`.

Đổi địa chỉ trang kiểm tra chỉ đọc và thư mục Laravel nếu cần.

```powershell
$env:BASE_URL = 'http://127.0.0.1:8091'
$env:BANI_APP_DIR = 'E:\xampp\htdocs\bani-codex'
$env:PHP_BIN = 'E:\xampp\php\php.exe'
npm run test:ui
```

Các mặc định còn lại khớp bản local đang duyệt. Khi cấu hình website đổi, dùng `EXPECTED_FACEBOOK_URL`, `EXPECTED_ZALO_URL`, `EXPECTED_MESSENGER_URL` để xác nhận URL chính xác. `EXPECTED_MAPS_URL` đổi đích Maps và `EXPECT_MAPS_EMBED=0` kiểm tra trạng thái chỉ có địa chỉ kèm liên kết. `MEMBER_STATE` nhận `demo`, `published` hoặc `hidden`. `PUBLIC_MODE=production` kiểm tra quy tắc ẩn các kênh thiếu URL và mặc định kỳ vọng ẩn dải thành viên. Các biến này áp dụng theo môi trường của website đang kiểm tra. Dữ liệu kiểm thử trong SQLite luôn dùng URL giả định đã khai báo trong bộ test.

Để các ca ghi dùng SMTP thử qua loopback, đặt `BANI_UI_TEST_SMTP=1` và dùng checkout Laravel có `tests/Support/smtp.mjs`. Mỗi worker mở một hộp thư chỉ nhận `sales@example.test`. Có thể đặt `BANI_TEST_SMTP_REPORT` thành đường dẫn tệp `.jsonl` để ghi mã yêu cầu và mã phản hồi SMTP.

```powershell
$env:BANI_UI_TEST_SMTP = '1'
npm run test:ui
```

```powershell
npm run test:ui -- --grep-invert '@isolated'   # Chỉ đọc website và so ảnh đã duyệt
npm run test:ui -- --grep '@isolated'         # Laravel và SQLite riêng
npm run test:ui -- --grep '@visual'           # Riêng mốc hero trang chủ
npm run test:ui -- --grep '@interaction'      # Hover, Tab và thao tác chạm
npm run test:ui -- --project=mobile-390
```

## Route và màn hình

Danh sách lập từ `php artisan route:list --except-vendor`, menu và các nút trong nội dung. Bảng ghi URL tương đối với `BASE_URL`. Luồng tải ảnh, logo và catalogue là tài nguyên, được kiểm tra qua ảnh hoặc liên kết khi chúng hiện trên màn hình.

| Màn hình | Route mặc định hoặc đường vào | Kiểm tra chính |
|---|---|---|
| Trang chủ và Giới thiệu | `/`, `/gioi-thieu` | Tiêu đề, phần thân, mục đang chọn và đường vào Giới thiệu qua menu |
| Danh mục và nhóm | `/san-pham`, `/san-pham/nhom/{slug}` | Nhóm từ tab, danh sách và liên kết về toàn bộ danh mục |
| Chi tiết sản phẩm | `/san-pham/{slug}` | Gạch AAC có quy cách và Tấm bê tông khí hỏi giá cấp sản phẩm |
| Lĩnh vực | `/linh-vuc`, `/linh-vuc/{slug}` | Thẻ công khai, liên kết và trang chi tiết |
| Dự án | `/du-an`, `/du-an/{slug}` | Thẻ, trang chi tiết và các URL lọc `?linh_vuc=…` |
| Tin tức | `/tin-tuc`, `/tin-tuc/{slug}` | Thẻ và trang chi tiết |
| Liên hệ | `/lien-he` | Form, footer, trường lĩnh vực và luồng lỗi rồi gửi lại |
| Báo giá | `/bao-gia` qua nút sản phẩm, với tham số sản phẩm và quy cách của Laravel | Form giữ quy cách đã chọn. Mở URL trống hiển thị hướng xử lý |
| Xác nhận | `/yeu-cau/da-tiep-nhan/{receipt}` | URL do Laravel trả về sau khi gửi hợp lệ trong SQLite, mã theo phiên và liên kết quay lại |
| 404 | `/trang-khong-ton-tai-kiem-thu-ui` | HTTP 404, thông báo công khai và nút về trang chủ |

## Dữ liệu và báo cáo

- Ca công khai chỉ dùng GET hoặc HEAD. Bộ chặn của trình duyệt chặn mọi phương thức ghi dữ liệu vào `BASE_URL`.
- Ca `@isolated` khởi động PHP ở một cổng loopback trống. Mỗi worker tạo SQLite và thư mục storage tạm, nạp migration và dữ liệu giả ở đó. Laravel fixture đọc cấu hình riêng, kiểm tra đường dẫn, driver và mailer trước khi chạy migration, rồi dọn instance và SQLite khi xong. Mailer mặc định là `array` và có thể bật SMTP thử như trên. Chỉ fixture nhận POST gửi form hoặc đăng nhập.
- HTML nằm tại `playwright-report/index.html`. JSON tại `artifacts/run.json`. Ảnh từng trang nằm tại `artifacts/captures/<project>/` và đính kèm trong HTML. Test thất bại giữ PNG, trace và tệp lỗi ở `test-results/`. Mở trace bằng `npx playwright show-trace <đường-dẫn-trace.zip>`.
- Ảnh tự động chỉ dùng mốc đã xác minh trong [danh mục ảnh chuẩn](tests/visual/baselines/README.md). Các ảnh chụp toàn trang hiện tại là ảnh chờ duyệt. Sau khi duyệt, thêm riêng ảnh và điều kiện dữ liệu tương ứng. Các khung Maps và Facebook dùng phản hồi trống trong ảnh tự động để loại biến động bên thứ ba. Bài kiểm thử xác nhận khung, URL nhúng và đích liên kết trực tiếp.
- Đọc [báo cáo lần đầu](bao-cao-lan-dau.md) để xem lỗi đã tái hiện, sai khác hình ảnh và ca bỏ qua.
- Đọc [báo cáo chạy lại](bao-cao-chay-lai.md) để xem căn cứ gộp hai ca Giới thiệu và kết quả mới.
- Đọc [báo cáo hover và focus](bao-cao-hover.md) để xem số đo, ảnh trước/sau và các ca bổ sung.
