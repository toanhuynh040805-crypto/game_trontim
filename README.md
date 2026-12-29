# Nấp Đi! — Trốn tìm 3D

## Bản 1.1 · Kỹ năng và góc nhìn

- Chủ phòng chọn 30–900 giây cho thời gian tìm, mặc định 150. Mỗi trận bắt đầu bằng 10 giây chia 5 lượt kỹ năng, sau đó 15 giây đi trốn. Nhấn +/− để phân bổ, có thể chọn cùng một kỹ năng 5 lần. Nếu chưa đủ, phần còn lại tự chia lần lượt từ trái sang phải theo thứ tự 1–5. Chốt sẽ khóa lựa chọn.
- Khi bắt đầu tìm, nhấn nút kỹ năng hoặc phím số 1–5. Người trốn có Khói, Ẩn dấu, Mồi giả, Bứt tốc và Khiên. Nhắm hướng nhìn trước khi ném khói hoặc thả mồi. Khói làm mù mọi người trong bán kính 4 m kể cả người ném. Người tìm có Radar, Hãm tốc, Truy đuổi, Tầm xa và Phá khói.
- Nhấn V hoặc nút Góc 3 / Góc 1 để đổi camera. Camera tự thu lại gần tường. Trên bản đồ nhỏ, vàng là bạn, xanh là người trốn và đỏ là người tìm. Người tìm chỉ thấy người trốn trong 11 m trừ khi bật Radar. Ẩn dấu chống cả Radar, nhân vật vẫn có thể bị nhìn thấy và bị bắt.
## Chơi trên điện thoại và iPad

[Chơi Nấp Đi!](https://nap-di-3d-toan.onrender.com/)

- Android, iPhone và iPad có thể mở trực tiếp bằng trình duyệt. Trên Safari, dùng Chia sẻ → Thêm vào MH chính, bật Mở dưới dạng ứng dụng web nếu có rồi mở từ biểu tượng. Tắt khóa xoay, xoay ngang. Nút ⛶ yêu cầu toàn màn hình nếu trình duyệt hỗ trợ. Cần trái di chuyển, vuốt bên phải xoay góc nhìn.
- Chọn **Chơi online · Khách** để nhận nhân vật tạm. Một người tạo phòng, những người khác nhập mã rồi chủ phòng bắt đầu. Máy chủ miễn phí có thể cần thời gian khởi động lại khi ít người chơi. Biến ALLOW_GUEST=1 cho phép khách, đặt về 0 để chỉ cho đăng nhập Google khi chơi mạng. Hồ sơ Google cần GOOGLE_CLIENT_ID và nơi lưu SQLite bền vững. Hệ thống file của bản miễn phí có thể bị đặt lại khi triển khai.
- Chọn **Chơi với máy · Ngoại tuyến** để mô phỏng ngay trên thiết bị. Bản web cần truy cập mạng lần đầu và hoàn tất lưu bộ nhớ đệm. Android APK đã có tài nguyên offline. Không tạo tài khoản khi chơi ngoại tuyến.

### Đóng gói APK thử nghiệm

Dùng Node 24, JDK 21, Android SDK Platform 35 và Build Tools 35.0.1 trên Linux. Sau npm ci, cấu hình ANDROID_HOME, KEYSTORE (đường dẫn kho ký có một khóa), KS_PASS (mật khẩu của kho và khóa) bên ngoài Git. Chạy bash android/build.sh, kiểm tra dist/android/NapDi.apk. Thay URL ở android/bundle.js và host trong android/Main.java nếu đổi máy chủ. Phiên bản thử nghiệm dùng khóa ký riêng, cần gỡ bản cũ khi thay khóa. Chưa phát hành trên cửa hàng ứng dụng.

Game trình duyệt tiếng Việt, Three.js + Node.js 24 + WebSocket + SQLite. Máy chủ quản lý vị trí, vật cản, đồng hồ và kết quả. Mỗi phòng có một người tìm, tối đa 12 nhân vật kể cả bot.

## Thử ngay trên máy cá nhân

Cài Node.js 24, mở Terminal tại thư mục dự án.

```sh
npm ci
npm run demo
```

Mở http://127.0.0.1:3000 bằng Chrome hoặc Edge có WebGL 2. Bản demo chỉ nghe trên loopback và dùng hồ sơ tạm. Không đưa bản này lên hosting. Thử hai tab, đặt hai tên, tạo phòng ở tab đầu và nhập mã 6 số ở tab sau. Chủ phòng bấm Bắt đầu.

## Chạy với Google

1. Tạo OAuth client loại Web application theo [hướng dẫn Google Identity](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid). Thêm http://localhost:3000 và địa chỉ HTTPS của game vào Authorized JavaScript origins. Nếu ứng dụng đang thử nghiệm, thêm tài khoản thử khi cần.
2. Tạo file .env cạnh server.js, thay giá trị bên dưới bằng Client ID thật. Không cần Client Secret.
   
   ```env
   GOOGLE_CLIENT_ID=YOUR_ID.apps.googleusercontent.com
   PORT=3000
   ```
3. Chạy npm start rồi vào http://localhost:3000. Server xác minh ID token trước khi tạo hồ sơ. Lần đầu chọn tên, màu và phụ kiện. Bấm tên trong sảnh để sửa. Hồ sơ lưu theo Google sub trong data/users.sqlite. Mỗi tài khoản mở một phiên chơi.
4. Để chơi từ nhiều mạng, chạy một instance Node.js 24 trên máy chủ có HTTPS và chuyển tiếp WebSocket cùng tên miền. Build bằng npm ci --omit=dev, start bằng npm start, cấu hình GOOGLE_CLIENT_ID trong môi trường và gắn ổ lưu bền cho data/. Không dùng GitHub Pages vì game có backend. Phòng nằm trong RAM, khởi động lại sẽ đóng các phòng.

## Luật chơi

- Chơi với máy cho phép chọn vai và 1–11 bot. Ghép nhanh tìm phòng công khai còn trống hoặc tạo phòng chờ. Chủ phòng quyết định lúc bắt đầu. Tạo phòng có thể thêm máy và đặt vai cho chủ phòng.
- Chọn một trong 10 bản đồ hoặc Tự tạo ngẫu nhiên. Chọn chủ đề, thời tiết, kích thước, số nhà và nhóm đồ vật. Bản đồ được tạo khi lập phòng và giữ nguyên khi chơi lại. Tạo phòng mới để đổi bố cục.
- Người trốn có 15 giây chuẩn bị, sau đó người tìm có mặc định 150 giây. Đến gần dưới 1,65 m và không có vật cản sẽ tự bắt. Người bị bắt đứng yên xem tiếp. Còn ít nhất một người trốn khi hết giờ thì phe trốn thắng.
- Máy tính dùng WASD và kéo chuột hoặc phím trái/phải. Trên điện thoại dùng cần bên trái, vuốt bên phải để nhìn. Nên xoay ngang.
- Mất kết nối sẽ rời phòng. Nếu người tìm thoát thì trận dừng. Chưa có tự kết nối lại, xếp hạng hay lưu lịch sử.

## Kiểm tra

Chạy npm test để kiểm tra map, quyền đăng nhập, hai client WebSocket và thời gian chuẩn bị. Bài kiểm tra dùng máy chủ con trên cổng ngẫu nhiên, không cần tài khoản Google.
