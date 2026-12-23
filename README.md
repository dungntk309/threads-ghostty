# Threads, Facebook và Messenger trong Ghostty

Đọc bài và bình luận dạng chữ trên macOS. Messenger chỉ hiển thị danh sách và dòng xem trước.

## Cài đặt

Cần Ghostty, Google Chrome, Git và Node.js 22.13 trở lên kèm npm.

```sh
git clone https://github.com/dungntk309/threads-ghostty.git
cd threads-ghostty
npm ci
npm test
mkdir -p "$HOME/.local/bin"
for name in threads facebook messenger; do
  ln -s "$PWD/index.js" "$HOME/.local/bin/$name"
done
export PATH="$HOME/.local/bin:$PATH"
```

Các lệnh trên tạo liên kết tới thư mục vừa tải và giữ nguyên lệnh trùng tên nếu đã có. Nếu cần, thêm dòng `export PATH` vào `~/.zshrc` để dùng trong các phiên sau.

## Sử dụng

Mở sẵn trang chủ https://www.threads.com/ và https://www.facebook.com/ trong cùng cửa sổ Chrome thường. Giữ một phần cửa sổ đó hiện cạnh Ghostty để trang có thể tải thêm khi cuộn. Gõ một lệnh trong Ghostty để tự chọn tab Chrome tương ứng. Không cần chuyển tab thủ công.

| Lệnh | Phím trong ứng dụng | Tab Chrome |
| --- | --- | --- |
| `facebook` | 1 | Facebook |
| `threads` | 2 | Threads |
| `messenger` | 3 | Bảng xem trước trên Facebook |

Có thể bấm tên trên dòng thứ hai để chuyển. Ứng dụng không tạo tab mới hoặc đưa Chrome lên phía trước. Với nhiều tab cùng loại, ứng dụng ưu tiên tab đang được chọn và cửa sổ chứa cả hai trang chủ. Trong một phiên, ứng dụng nhớ tab và vị trí đọc của từng feed. Chuyển khi đang đọc bình luận sẽ đóng phần bình luận và giữ vị trí bài gốc. Messenger đọc lại danh sách khi quay lại. Phím q kết thúc phiên và để nguyên tab vừa chọn. Không áp dụng cho chế độ `threads --separate`.

Dòng trạng thái cho biết số bài mới sau mỗi lần cuộn hoặc sau khi tải lại. Nếu trang bị ẩn hoàn toàn, Chrome có thể ngừng tải tiếp. Để kiểm tra riêng thao tác cuộn mà không tải lại, chạy `node check-native.js` khi đang ở trang chủ.

Chrome cần bật **View → Developer → Allow JavaScript from Apple Events**. Quyền áp dụng cho toàn trình duyệt. Nếu macOS yêu cầu quyền Automation, ứng dụng gửi lệnh là Ghostty khi chạy từ Ghostty.

Chỉ chữ được hiển thị trong Ghostty. Chrome vẫn có thể tải media. Tab nền sẽ cuộn và chuyển trang khi bạn đọc. Esc hoặc q từ màn hình bình luận đưa tab về trang chủ. Tránh dùng tab này cho việc khác trong lúc đọc.

- Cuộn chuột, ↑ ↓ hoặc Space để đọc.
- Bấm chuột vào bài hoặc dùng j / k để chọn. Dấu ▶ chỉ bài đang chọn. Nhấp đúp vào bài hoặc nhấn Enter để xem bình luận. Bấm ← Quay lại ở đầu màn hình hoặc nhấn Esc để trở về đúng bài vừa chọn. Số phản hồi đã tải chỉ tính những phản hồi có chữ.
- r tải lại. q thoát.

Chế độ riêng `threads --separate` dùng Chrome không giao diện với hồ sơ riêng, không cần Apple Events. Dùng `threads login --separate` để đăng nhập riêng.

`npm test` chạy kiểm thử cục bộ. `npm run test:live` mở Chrome với hồ sơ tạm. Các tệp `check-*.js` thao tác trên tab Chrome đang đăng nhập, có thể cuộn trang, tải lại hoặc mở bình luận.

Khi tab nền dừng ở cuối trang chủ, ứng dụng có thể tải lại trang để tìm bài mới, giữ các bài đã đọc và lọc trùng theo liên kết. Thứ tự bài mới tùy Threads, có thể khác khi cuộn trực tiếp trên web. Cuộn xuống để thử lại nếu chưa có thêm bài. Phím r tải lại từ đầu.

Chạy `node --test paging.test.js` để kiểm tra logic tải thêm, hoặc `node check-scroll.js` để thử ba lần tải trong tab Threads nền.

## Tải trước trên trang chủ

Ứng dụng hiển thị ngay các bài đầu tiên rồi cuộn tab Chrome theo từng đợt, mỗi đợt nhắm tới 12 bài mới. Khi đã tích được ít nhất 20 bài bên dưới màn hình, ứng dụng dừng tải trước. Khi còn 5 bài hoặc ít hơn, cuộn xuống sẽ kích hoạt đợt mới. Các bài vừa nhận được có thể đọc ngay. Dòng trạng thái hiển thị số bài tăng dần trong đợt hiện tại.

Ứng dụng dừng sớm nếu Threads không trả thêm bài. Khi mở bình luận trong phiên Chrome hiện tại, ứng dụng dừng cuộn trang chủ và tiếp tục kiểm tra số bài dự trữ khi bạn quay lại.

## Nút tải lại và các lệnh Facebook

Trên trang chủ Threads, nhấp **↻ Tải lại** ở góc trên bên phải hoặc nhấn r để tải trang mới từ đầu. Trong cùng phiên, ứng dụng nhớ mã của những bài đã tải trước khi bạn bấm r, kể cả bài tải trước chưa đọc. Các bài này không lặp lại trong kết quả mới. Thoát bằng q sẽ xóa danh sách mã. Nếu Threads không trả bài khác, ứng dụng hiển thị thông báo để bạn thử lại.

Mở trang chủ https://www.facebook.com/ trong Chrome và quay lại Ghostty. Để lộ một phần trang khi muốn Facebook tải thêm. Hai chế độ dùng chung tab Facebook. Dùng phím 1 và 3 để chuyển trong cùng phiên.

- `facebook` đọc bài có chữ, cuộn để lấy thêm từ trang. Nhấp đúp hoặc Enter mở bình luận nếu bài còn trên trang và có nút bình luận. Esc quay lại. Một số dạng bài, bình luận bị thu gọn hoặc nội dung chưa tải trên web có thể không hiện.
- `messenger` dùng bảng Messenger trên thanh đầu trang Facebook. Chương trình chỉ mở danh sách, không mở hội thoại hoặc gửi tin nhắn. Cuộn để xem thêm dòng, r đọc lại danh sách và q thoát. Nút Đọc lại cập nhật từ trang đang có. Nếu chương trình đã mở bảng, nó sẽ thử đóng bảng khi thoát.

Facebook tải trước theo đợt khoảng 5 bài có chữ và bắt đầu lấy thêm khi còn 2 bài dưới màn hình. Nếu tab Facebook bị che kín, ứng dụng chờ và tự thử lại khi tab hiện. Phím r trên trang chủ Facebook đọc thêm mà vẫn giữ danh sách hiện tại. Giữ tab Facebook được chọn và để một phần cửa sổ hiện cạnh Ghostty. Khi mở bình luận của bài đã rời khỏi vùng hiển thị, ứng dụng thử tìm lại bài ở vị trí cũ. Bố cục thay đổi có thể khiến thao tác này không tìm được bài.
