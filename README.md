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

Mở [Threads](https://www.threads.com/) hoặc [Facebook](https://www.facebook.com/) trong cửa sổ Chrome thường, rồi chạy lệnh tương ứng trong Ghostty. Messenger dùng chung tab Facebook. Nếu dùng cả hai trang, bạn có thể mở chúng trong cùng một cửa sổ. Ứng dụng tự chọn tab khi bạn chuyển chế độ.

**Bạn có thể để Chrome phía sau Ghostty.** Không cần chia màn hình hay chừa một phần cửa sổ Chrome khi mọi thứ vẫn chạy bình thường.

| Lệnh | Phím trong ứng dụng | Tab Chrome |
| --- | --- | --- |
| `facebook` | 1 | Facebook |
| `threads` | 2 | Threads |
| `messenger` | 3 | Bảng xem trước trên Facebook |

Có thể bấm tên trên dòng thứ hai để chuyển. Ứng dụng không tạo tab mới hoặc đưa Chrome lên phía trước. Với nhiều tab cùng loại, ứng dụng ưu tiên tab đang được chọn và cửa sổ chứa cả hai trang chủ. Trong một phiên, ứng dụng nhớ tab và vị trí đọc của từng feed. Chuyển khi đang đọc bình luận sẽ đóng phần bình luận và giữ vị trí bài gốc. Messenger đọc lại danh sách khi quay lại. Phím q kết thúc phiên và để nguyên tab vừa chọn. Không áp dụng cho chế độ `threads --separate`.

Để dùng phiên đăng nhập hiện tại, trong Chrome hãy bật **View → Developer → Allow JavaScript from Apple Events**. Quyền áp dụng cho toàn trình duyệt. Nếu macOS yêu cầu quyền Automation, ứng dụng gửi lệnh là Ghostty khi chạy từ Ghostty.

Chỉ chữ được hiển thị trong Ghostty. Chrome vẫn có thể tải media. Tab nền sẽ cuộn và chuyển trang khi bạn đọc. Esc hoặc q từ màn hình bình luận đưa tab về trang chủ. Tránh dùng tab này cho việc khác trong lúc đọc.

- Cuộn chuột, ↑ ↓ hoặc Space để đọc.
- Bấm chuột vào bài hoặc dùng j / k để chọn. Dấu ▶ chỉ bài đang chọn. Nhấp đúp vào bài hoặc nhấn Enter để xem bình luận. Bấm ← Quay lại ở đầu màn hình hoặc nhấn Esc để trở về đúng bài vừa chọn. Số phản hồi đã tải chỉ tính những phản hồi có chữ.
- Nhấn `r` để tải lại Threads hoặc đọc thêm từ tab Facebook. Trong Messenger, `r` cập nhật danh sách xem trước. Nhấn `q` để thoát.

Chế độ riêng `threads --separate` dùng Chrome không giao diện với hồ sơ riêng, không cần Apple Events. Dùng `threads login --separate` để đăng nhập riêng.

## Đọc khi Chrome bị che kín trên macOS

Nếu chỉ thấy vài bài hoặc tải thêm quá chậm khi dùng Ghostty toàn màn hình, thử khởi động Chrome bằng lệnh bên dưới.

1. Lưu công việc trong Chrome và thoát hẳn bằng `⌘Q` khi thuận tiện.
2. Chạy `threads chrome` trong Ghostty. Lệnh mở Chrome với hồ sơ `Default` và yêu cầu khôi phục phiên trước. Nếu dùng hồ sơ khác, chọn đúng hồ sơ trong Chrome và mở trang chủ muốn đọc.
3. Quay lại Ghostty và chạy `threads`, `facebook` hoặc `messenger`. Nếu trình đọc đã chạy từ trước khi Chrome khởi động lại, nhấn `q` và chạy lại lệnh.

Lệnh không tự thoát Chrome. Nếu Chrome đã mở, lệnh chỉ kiểm tra tùy chọn khởi động. Tùy chọn `--disable-backgrounding-occluded-windows` áp dụng cho phiên Chrome đó, có thể làm tăng tải CPU và hao pin. Để trở về mặc định, thoát Chrome rồi mở lại theo cách thông thường.

Theo [mã nguồn Chromium](https://chromium.googlesource.com/chromium/src/+/main/content/browser/web_contents/web_contents_impl.cc), đây là tùy chọn thử nghiệm dành cho cửa sổ bị che. Nó không giữ mọi tab ở trạng thái hoạt động. Hãy giữ tab ứng dụng được chọn trong cửa sổ Chrome và tránh thu nhỏ cửa sổ vào Dock. Lệnh chuyển ứng dụng trong Ghostty tự chọn tab tương ứng.

## Khi cuộn đến cuối mà chưa có bài mới

Ghostty có thể hiển thị các bài đã tải trước ngay cả khi Chrome bị che kín. Nếu Chrome báo tab đang ẩn, trang web có thể tạm ngừng tải thêm dù vị trí cuộn vẫn thay đổi.

Khi cuộn không lấy được bài mới và sắp hết bài dự trữ, ứng dụng có thể **tải lại tab trang chủ đang ẩn** của Facebook hoặc Threads. Ghostty giữ danh sách và vị trí đọc, lọc bài trùng rồi thêm bài mới vào cuối. Dòng trạng thái phân biệt `khi cuộn` và `sau khi tải lại`. Trang có thể trả về ít bài, lặp bài cũ hoặc thay đổi thứ tự. Bình luận của một số bài Facebook đã rời khỏi trang có thể không mở lại được.

- Ứng dụng chờ ít nhất 12 giây giữa các lần tự tải lại, tăng dần đến 60 giây nếu không có bài mới. Khi bạn cuộn sát cuối, ứng dụng có thể hẹn thử lại một lần. Nếu vẫn chưa có bài, cuộn xuống để thử tiếp.
- Ứng dụng tạm dừng tự tải lại khi phát hiện hộp thoại, nội dung đang soạn hoặc yêu cầu đăng nhập. Nên dùng tab riêng cho việc đọc để tránh mất nội dung chưa lưu. Cơ chế này không áp dụng cho Messenger hoặc màn hình bình luận.
- Khi tab hiện lại, ứng dụng có thể tiếp tục cuộn bình thường. Thao tác `r` trên Threads là yêu cầu tải lại thủ công, khác với việc tự tải thêm bài.

Nếu vẫn kẹt, thử để lộ một phần cửa sổ Chrome, quay lại Ghostty rồi cuộn xuống. Khi đã có thêm bài, bạn có thể tiếp tục dùng bố cục cửa sổ quen thuộc.

## Tải trước và làm mới Threads

Ứng dụng hiển thị ngay các bài đầu tiên rồi cuộn tab Chrome theo từng đợt, mỗi đợt nhắm tới 12 bài mới. Khi đã tích được ít nhất 20 bài bên dưới màn hình, ứng dụng dừng tải trước. Khi còn 5 bài hoặc ít hơn, cuộn xuống sẽ kích hoạt đợt mới. Các bài vừa nhận được có thể đọc ngay. Dòng trạng thái hiển thị số bài tăng dần trong đợt hiện tại.

Ứng dụng dừng sớm nếu Threads không trả thêm bài. Khi mở bình luận trong phiên Chrome hiện tại, ứng dụng dừng cuộn trang chủ và tiếp tục kiểm tra số bài dự trữ khi bạn quay lại.

Trên trang chủ Threads, nhấp **↻ Tải lại** ở góc trên bên phải hoặc nhấn r để tải trang mới từ đầu. Trong cùng phiên, ứng dụng nhớ mã của những bài đã tải trước khi bạn bấm r, kể cả bài tải trước chưa đọc. Các bài này không lặp lại trong kết quả mới. Thoát bằng q sẽ xóa danh sách mã. Nếu Threads không trả bài khác, ứng dụng hiển thị thông báo để bạn thử lại.

## Facebook và Messenger

- `facebook` đọc bài có chữ, cuộn để lấy thêm từ trang. Nhấp đúp hoặc Enter mở bình luận nếu bài còn trên trang và có nút bình luận. Esc quay lại. Một số dạng bài, bình luận bị thu gọn hoặc nội dung chưa tải trên web có thể không hiện.
- `messenger` dùng bảng Messenger trên thanh đầu trang Facebook. Chương trình chỉ mở danh sách, không mở hội thoại hoặc gửi tin nhắn. Cuộn để xem thêm dòng, r đọc lại danh sách và q thoát. Nút Đọc lại cập nhật từ trang đang có. Nếu chương trình đã mở bảng, nó sẽ thử đóng bảng khi thoát.

Facebook tải trước theo đợt khoảng 5 bài có chữ và bắt đầu lấy thêm khi còn 2 bài dưới màn hình. Khi mở bình luận của bài đã rời khỏi vùng hiển thị, ứng dụng thử tìm lại bài ở vị trí cũ. Bố cục thay đổi có thể khiến thao tác này không tìm được bài.

## Kiểm thử

- `npm test` chạy kiểm thử cục bộ. `npm run test:live` mở Chrome với hồ sơ tạm.
- Các tệp `check-*.js` thao tác trên tab Chrome đang đăng nhập. Chúng có thể cuộn trang, tải lại hoặc mở bình luận. Chạy `node check-native.js` để kiểm tra riêng thao tác cuộn Threads không tải lại, `node check-scroll.js` để thử ba lượt tải trên Threads hoặc `node check-facebook.js` để kiểm tra cuộn Facebook.
