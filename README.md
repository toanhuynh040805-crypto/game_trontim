# Nấp Đi! — Trốn tìm 3D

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
- Người trốn có 15 giây chuẩn bị, sau đó người tìm có 150 giây. Đến gần dưới 1,65 m và không có vật cản sẽ tự bắt. Người bị bắt đứng yên xem tiếp. Còn ít nhất một người trốn khi hết giờ thì phe trốn thắng.
- Máy tính dùng WASD và kéo chuột hoặc phím trái/phải. Trên điện thoại dùng cần bên trái, vuốt bên phải để nhìn. Nên xoay ngang.
- Mất kết nối sẽ rời phòng. Nếu người tìm thoát thì trận dừng. Chưa có tự kết nối lại, xếp hạng hay lưu lịch sử.

## Kiểm tra

Chạy npm test để kiểm tra map, quyền đăng nhập, hai client WebSocket và thời gian chuẩn bị. Bài kiểm tra dùng máy chủ con trên cổng ngẫu nhiên, không cần tài khoản Google.
