# Threads, Facebook và Messenger trong Ghostty

Đọc bài và bình luận dạng chữ trên macOS bằng phiên Chrome đang đăng nhập. Ghostty mặc định ẩn ảnh và video. Nhấn `Ctrl+P` để hiện ảnh bài viết. Messenger hỗ trợ xem danh sách, đọc hội thoại, gửi tin nhắn chữ và hình. Nhấn `4` để nghe YouTube hoặc `5` để [chơi game](#chơi-game).

## Bắt đầu nhanh

Nếu chưa cài, xem [Cài đặt](#cài-đặt). Sau khi cài, mở trang chủ bạn muốn đọc trong cửa sổ Chrome thường, rồi chạy lệnh tương ứng trong Ghostty.

| Lệnh | Phím chuyển nhanh | Trang cần mở trong Chrome |
| --- | --- | --- |
| `facebook` | `1` | [Trang chủ Facebook](https://www.facebook.com/) |
| `threads` | `2` | [Trang chủ Threads](https://www.threads.com/) |
| `messenger` | `3` | [Trang chủ Facebook](https://www.facebook.com/) để đọc bảng Messenger |
| `youtube` | `4` | [YouTube](#youtube) phát trong cửa sổ Chrome có cả Threads và Facebook |
| `game` | `5` | [Chơi game](#chơi-game) ngoại tuyến, không cần Chrome |

Gõ `youtube` hoặc `game` để mở thẳng từng màn hình. Nếu đã cài lệnh `threads`, bạn cũng có thể dùng `threads youtube` hoặc `threads game`. Nhấn `1`, `2`, `3` để chuyển sang ứng dụng đọc hoặc `q` để thoát.

**Bạn có thể để Ghostty che kín Chrome.** Nếu cuộn vẫn tải thêm bài, cứ dùng Chrome như bình thường. Nếu chỉ thấy vài bài hoặc phải chờ lâu, chạy `threads chrome` để kiểm tra chế độ đọc nền.

### Dùng Ghostty toàn màn hình

1. Nếu trình đọc đang chạy, nhấn `q` để về dòng lệnh. Chạy `threads chrome`.
2. Nếu lệnh báo Chrome đang chạy bình thường, lưu công việc và các tab quan trọng. Thoát hẳn Chrome bằng `⌘Q`, rồi chạy lại `threads chrome`. Lệnh không tự đóng Chrome.
3. Kiểm tra đúng hồ sơ đăng nhập và trang chủ cần đọc đã mở. Quay lại Ghostty, chạy `threads`, `facebook` hoặc `messenger`.

Khi Chrome đã thoát, `threads chrome` mở hồ sơ `Default` và yêu cầu Chrome khôi phục phiên trước. **Chrome có thể không khôi phục đủ mọi tab.** Nếu dùng hồ sơ khác, hãy chọn lại hồ sơ đó. Khi Chrome đang mở, lệnh chỉ kiểm tra cấu hình của phiên hiện tại.

Tùy chọn `--disable-backgrounding-occluded-windows` giúp cửa sổ bị che tiếp tục cập nhật. Đây là [tùy chọn thử nghiệm của Chromium](https://chromium.googlesource.com/chromium/src/+/main/content/browser/web_contents/web_contents_impl.cc), có thể tăng mức sử dụng CPU và pin. Nó chỉ có hiệu lực trong lần chạy Chrome đó. Sau khi thoát Chrome, mở bằng `threads chrome` để dùng lại hoặc mở theo cách thông thường để trở về mặc định.

**Che cửa sổ khác với thu nhỏ vào Dock hoặc chuyển sang tab khác.** Hãy để cửa sổ Chrome mở phía sau Ghostty. Dùng `1`, `2`, `3` hoặc bấm tên ứng dụng trên dòng thứ hai để trình đọc tự chọn đúng tab mà vẫn giữ Ghostty ở phía trước.

## Cài đặt

Cần macOS, Ghostty, Google Chrome, Git và Node.js 22.13 trở lên kèm npm.

```sh
git clone https://github.com/dungntk309/threads-ghostty.git
cd threads-ghostty
npm ci
npm test
mkdir -p "$HOME/.local/bin"
for name in threads facebook messenger youtube game; do
  ln -s "$PWD/index.js" "$HOME/.local/bin/$name"
done
export PATH="$HOME/.local/bin:$PATH"
```

Các liên kết trỏ đến thư mục vừa tải. Giữ thư mục này sau khi cài. Nếu lệnh chưa có trong phiên terminal mới, thêm dòng `export PATH` ở trên vào `~/.zshrc`. Nếu tên lệnh đã tồn tại, `ln -s` báo lỗi và giữ nguyên tệp cũ.

Để dùng phiên đăng nhập hiện tại, vào Chrome → **View → Developer → Allow JavaScript from Apple Events**. Quyền này áp dụng cho toàn trình duyệt. Nếu macOS hỏi quyền Automation khi chạy lệnh, kiểm tra ứng dụng yêu cầu là Ghostty và trình duyệt đích là Google Chrome.

**Quyền riêng tư.** Trình đọc cuộn và chuyển trang trong tab Chrome có sẵn. Chrome vẫn có thể tải media. Nên dành riêng tab này cho việc đọc, tránh để bản nháp chưa lưu. Mở một hội thoại có thể đánh dấu tin nhắn là đã đọc. Trong khung soạn Messenger, `Enter` gửi ngay, không hỏi lại.

### Cập nhật bản đã cài

Nhấn `q`, vào thư mục đã clone rồi chạy các lệnh sau. Các liên kết đã tạo vẫn dùng được nếu thư mục không đổi.

```sh
git pull --ff-only
npm ci
npm test
```

Sau đó chạy lại lệnh đọc bạn muốn dùng.

## Điều khiển

| Thao tác | Kết quả |
| --- | --- |
| Cuộn chuột, `↑` / `↓`, `Space` | Cuộn theo dòng hoặc xuống một trang |
| Bấm một lần, `j` / `k` | Chọn bài có dấu ▶ |
| `l` (chữ L thường) | Dán link Facebook hoặc Threads rồi nhấn `Enter` để đọc trong Ghostty. `Esc` trở về màn hình trước |
| Nhấp đúp hoặc `Enter` | Xem bình luận trên Facebook hoặc Threads |
| `Esc` hoặc **← Quay lại** | Quay về vị trí bài gốc |
| `r` hoặc nút ở góc trên bên phải | Trong bài Facebook hoặc Threads, tải lại bài và bình luận từ đầu. Esc quay về vị trí cũ trên bảng tin. Trên trang chính, làm mới theo từng ứng dụng |
| `1` / `2` / `3` | Chuyển ứng dụng và giữ vị trí đọc trong phiên |
| `4` | Tìm và nghe [YouTube](#youtube) |
| `5` | [Chơi game](#chơi-game): 2048, Dò mìn, Sudoku, Tetris, Xếp kẹo, Đẩy thùng, Xếp màu vào ống, Rắn săn mồi |
| **Xem thêm** hoặc `x` | Mở bài dài. Bấm **Thu gọn** để trở về bản rút gọn |
| Bấm tiêu đề có ▾ hoặc ▸ | Thu gọn hoặc mở nhánh phản hồi đã tải |
| **Ảnh tắt** / **Ảnh bật** hoặc `Ctrl+P` | Bật hoặc tắt ảnh. Phím `v` vẫn dùng được khi không soạn tin |
| Bấm vào ảnh, nhãn **[Ảnh]** hoặc `p` | Mở mọi ảnh đã nhận diện của bài trong app Preview. `p` dùng cho bài đang chọn trên Facebook và Threads |
| **▶ Video** hoặc `o` | Mở video trong Chrome. Threads mở bài trong tab mới cùng cửa sổ, Facebook đưa tab đang đọc lên trước và cuộn tới bài. Khi cần tải thêm bài Threads, trình đọc tự chọn lại tab đang đọc |
| `u` trong danh sách Messenger | Đánh dấu hoặc bỏ dấu chưa đọc trong phiên Ghostty |
| `q` | Thoát trình đọc, để Chrome tiếp tục chạy |

Khi đang đọc bảng tin hoặc bình luận bằng Chrome thường, nhấn `l`, dán link bằng `⌘V` rồi nhấn `Enter`. Trình đọc dùng lại tab Chrome đang kết nối và hiển thị bài trong Ghostty. Nếu tab đang mở hộp thoại hoặc còn bản nháp, hãy quay ra bảng tin trước. Nhấn `r` để tải lại, `Esc` để quay về. Trình đọc chỉ hiển thị bài có nội dung nhận diện được với tài khoản hiện tại. Trang yêu cầu đăng nhập, bài riêng tư và trang chỉ có video có thể không hiện.

Khi chuyển ứng dụng từ màn hình bình luận, trình đọc đóng phần bình luận và giữ vị trí bài gốc. Messenger cập nhật danh sách khi bạn quay lại. Nếu có nhiều tab cùng loại, trình đọc ưu tiên tab đang được chọn và cửa sổ có cả hai trang chủ.

Khi bật ảnh, trình đọc hiện ảnh đầu tiên nhận diện được của mỗi bài trong vùng đọc. Bài nhiều ảnh có nhãn như **[Ảnh 1/4]**, các ảnh còn lại chỉ tải khi bạn mở Preview. Preview nhận bản lớn nhất mà trang cung cấp. Facebook có thể chỉ đưa vài ảnh đầu của album lên bảng tin, nên số trên nhãn có thể ít hơn số ảnh thật. Ảnh bài viết tải từ CDN của Meta, không gửi cookie của Chrome. Ảnh thu nhỏ được lưu tạm trong bộ nhớ và hiển thị qua Kitty Graphics Protocol khi đủ chỗ. Ảnh hết hạn, yêu cầu đăng nhập hoặc quá lớn có thể không hiện. Trong hội thoại Messenger, `Ctrl+P` cũng hiện ảnh và nhãn dán. Bấm (hoặc `⌘`+bấm) vào ảnh, nhãn dán hay nhãn chữ của nó để mở trong app Preview. File tạm được xoá khi thoát trình đọc hoặc vài giây sau khi đóng tab Ghostty. Nhãn dán động chỉ hiện khung hình đầu. Video và tệp khác vẫn hiện bằng nhãn chữ.

Các bài dài hơn sáu dòng được rút gọn trên bảng tin. Nếu Threads cắt nội dung từ nguồn, **Xem thêm** mở bài chi tiết. Facebook gỡ bài ở xa khỏi trang, nên với bài đã cuộn qua, Ghostty cuộn tab Facebook về bài đó để mở rồi trả về chỗ cũ. Việc này cần tab Facebook không bị ẩn. Khi trang cung cấp cấp độ hoặc thụt lề, Ghostty dùng thông tin đó để nhóm phản hồi đã tải. Bình luận không có dấu hiệu phân cấp có thể hiện cùng cấp.

## YouTube

Để chọn đúng hồ sơ, mở cả **Threads và Facebook trong cùng một cửa sổ Chrome thường**. Lệnh `youtube` và phím `4` chỉ mở trình phát trong cửa sổ này. Nếu thiếu một trong hai tab, mở lại rồi nhấn `4`. Video chỉ hiển thị trong Chrome. YouTube vẫn có thể phát quảng cáo và lưu lịch sử xem theo cài đặt tài khoản. Cần bật **View → Developer → Allow JavaScript from Apple Events** trong Chrome.

Nhấn `4`, **bấm một lần vào tiêu đề hoặc tên kênh để phát**. Bấm lại cùng dòng để tạm dừng hoặc nghe tiếp. Có thể dùng `↑` / `↓` rồi `Enter`. Nhấn `Space` để tạm dừng hoặc tiếp tục bài đang phát và `s` để dừng. `Esc` quay lại trang đang đọc và vẫn giữ âm thanh. Nhấn `4` để điều khiển lại hoặc `q` để thoát trình đọc và dừng phát. Khi dừng hoặc thoát, trình đọc đưa tab phát về `about:blank#threads-ghostty-youtube` để dùng lại. Giữ tab trống này để lần sau phát ngay trong nền. Nếu đã đóng tab YouTube, chạy `youtube`, nhấn `4` hoặc chọn bài để mở lại tab phát. Trình đọc dùng lại tab đã đánh dấu nếu còn. Nếu có một tab video do bạn tự mở, nhấn `y` khi được hỏi để thay video trong tab đó. Nếu có nhiều tab video riêng, nhấn `y` khi được hỏi để tạo tab phát riêng. Khi tạo tab, Chrome có thể hiện thoáng qua.

Khi mở, trình đọc hiện **Trang chủ**: các video YouTube đang gợi ý cho tài khoản đăng nhập trong Chrome. Nhấn `h` để về trang chủ, `r` để lấy gợi ý mới. Trình đọc tải trang chủ bằng tab YouTube trong Chrome và không đổi video đang phát. Shorts và danh sách phát không hiện. Cuộn gần cuối, trình đọc tải lại trang chủ và nối thêm các gợi ý chưa có.

Trong tab YouTube, nhấn `6` để xem **Review phim** hoặc `7` để mở **Audio** (tìm theo từ khóa `lanh audio`). Bấm tên chủ đề hoặc dùng `←` / `→` để đổi chủ đề. Khi cửa sổ hẹp, bấm mũi tên hai bên tên chủ đề. Nhấn `/` để nhập từ khóa rồi nhấn `Enter`. Trình đọc gửi từ khóa đến YouTube và hiển thị kết quả công khai. Nhấn `r` để tìm lại. Nhấn `c` để sao chép link đã chọn hoặc `⌘` + bấm link ở cuối màn hình để mở trên YouTube.

Nhấn `a` để thêm vào hàng đợi, `Tab` để đổi danh sách và `d` để bỏ khỏi hàng đợi. Khi nghe hết một bài trong hàng đợi, trình đọc phát tiếp đến hết danh sách. `n` và `p` phát bài kế tiếp hoặc trước đó, theo thứ tự kết quả nếu hàng đợi trống.

Nhấn `t` để bật hoặc tắt **Tự phát**: hết bài thì phát bài kế tiếp trong danh sách bạn đã chọn bài. Hàng đợi vẫn được ưu tiên. Hàng đợi và lựa chọn Tự phát được lưu trong `~/Library/Application Support/threads-ghostty/youtube.json`.

## Chơi game

Nhấn `5` hoặc bấm tab **Game**, chọn game rồi nhấn `Enter`. Trong game, `m` quay về danh sách, `r` chơi ván mới, `z` che màn hình, `Esc` quay về trang đang đọc.

**Chơi kín đáo.** `z` thay ngay màn hình bằng kết quả chạy test giả, dừng giờ và lưu ván. Nhấn `z` lần nữa để chơi tiếp, các phím khác không có tác dụng, trừ `Ctrl+C` để thoát. Xếp kẹo mặc định dùng kiểu **Bảng test**: kẹo là các mã như `OK`, `NG`, và `**` là kẹo nổ cả màu. Nhấn `t` để đổi sang kiểu có hình.

| Game | Phím |
| --- | --- |
| 2048 | Phím mũi tên để dồn ô, `u` để đi lại một bước. Lỡ nhấn `r` thì nhấn `u` ngay để lấy lại ván cũ |
| Dò mìn | Bấm chuột hoặc `Enter` để mở ô, chuột phải hoặc `f` để cắm cờ, `s` để đổi cỡ 9×9 / 16×16. Mở lại một số đã đủ cờ sẽ mở các ô quanh nó |
| Sudoku | `1`–`9` để điền, `x` để xoá, `n` để bật ghi nháp, `u` để đi lại, `s` để đổi mức Dễ / Vừa / Khó. Mỗi đề chỉ có một lời giải |
| Tetris | `←` / `→` để đi, `↑` để xoay, `↓` để xuống nhanh, `Space` để thả, `p` để dừng. Tự dừng khi rời game hoặc chuyển cửa sổ. Cứ 10 hàng lên một cấp và rơi nhanh hơn |
| Xếp kẹo | Bấm một kẹo rồi bấm kẹo bên cạnh để đổi chỗ, hoặc `Enter` rồi phím mũi tên. `s` để chọn màn, `g` để xin gợi ý, `t` để đổi kiểu hình. Đổi hụt không mất lượt, nổ dây chuyền được nhân điểm |
| Đẩy thùng (Sokoban) | Phím mũi tên để đi và đẩy thùng `o` vào đích `.`, vào đúng thì thành `*`. Chỉ đẩy được một thùng và không kéo lại. Bấm một ô trống để tự đi tới đó. `u` để đi lại từng bước, `s` để chọn trong 30 màn |
| Xếp màu vào ống | Bấm ống muốn rót rồi bấm ống nhận, hoặc `←` / `→` và `Enter`. Chỉ rót được vào ống trống hoặc lên cùng màu. `u` để đi lại, `g` để xin gợi ý, `t` để đổi mã chữ / khối màu, `s` để chọn trong 60 màn |
| Rắn săn mồi | Phím mũi tên để rẽ, `p` để dừng. Bắt đầu chậm, mỗi lần ăn mồi nhanh thêm một chút. Đụng tường hoặc đụng thân là thua. Tự dừng khi rời game hoặc chuyển cửa sổ |

Xếp kẹo có 30 màn. Mỗi màn giới hạn số lượt và có một hoặc hai mục tiêu:

- **Đạt điểm:** đủ số điểm yêu cầu.
- **Gom kẹo:** nổ đủ số kẹo của từng loại.
- **Phá thạch:** nổ kẹo nằm trên ô có nền màu. Nền xanh còn một lớp, nền tím còn hai lớp.

Đủ mục tiêu là qua màn, mỗi lượt dư thành một kẹo sọc và thêm 50 điểm. Điểm quyết định số sao, từ 1 đến 3. Qua màn thì nhấn `Enter` để sang màn sau, hết lượt thì `Enter` để chơi lại. Nhấn `s` để mở bản đồ, chơi lại màn cũ lấy thêm sao. Màn mới mở dần khi bạn qua màn trước. Đẩy thùng và Xếp màu vào ống dùng cùng kiểu bản đồ, nhưng lưu số bước ít nhất thay cho sao.

Kẹo đặc biệt trong Xếp kẹo:

| Cách ghép | Kẹo nhận được | Khi nổ |
| --- | --- | --- |
| 4 kẹo hàng ngang | `←🍎→` | Nổ cả hàng ngang |
| 4 kẹo hàng dọc | `↑🍎↓` | Nổ cả cột dọc |
| Chữ L hoặc T | `(🍎)` | Nổ các ô xung quanh |
| 5 kẹo thẳng hàng | 🌈 | Đổi với kẹo nào thì nổ hết màu đó |

Đổi chỗ hai kẹo đặc biệt cạnh nhau thì nổ cả hai, không cần ra hàng 3. Đổi 🌈 với kẹo đặc biệt thì mọi kẹo cùng màu đều nổ kiểu đó, đổi hai 🌈 thì nổ cả bàn. Cửa sổ nhỏ hiện dấu gọn ở bên phải kẹo: `🍎↔`, `🍎↕`, `🍎)`.

Trong Sudoku, phím số dùng để điền. Muốn đổi ứng dụng thì bấm tab, hoặc nhấn `Esc` rồi nhấn số. Trừ 2048, các game hỏi lại một lần trước khi bỏ ván đang chơi. Dò mìn và Sudoku chỉ tính giờ khi game đang mở.

Ván đang chơi và kỷ lục tự lưu trong `~/Library/Application Support/threads-ghostty/`. Mở game khi đang trong hội thoại Messenger sẽ rời hội thoại và giữ nháp. Thông báo tin mới vẫn hiện khi đang chơi.

Đẩy thùng và Rắn săn mồi mặc định chỉ dùng chữ. Nhấn `t` để đổi sang hình vẽ, game nhớ lựa chọn này. Hình vẽ dùng được cả trong tmux. Khi cửa sổ không đủ chỗ thì vẫn hiện chữ.

Bàn chơi tự co theo cửa sổ. Rắn săn mồi chỉ chuyển sang khối thu nhỏ khi cửa sổ thấp hơn 20 dòng. Dò mìn 16×16 cần cửa sổ rộng ít nhất 40 cột. Tetris dùng khối thu nhỏ khi cửa sổ thấp hơn 28 dòng. Chế độ `--separate` không có game.

## Nhắn tin Messenger

1. Mở trang chủ Facebook trong Chrome, chạy `messenger` hoặc nhấn `3` trong trình đọc.
2. Dùng `j` / `k` để chọn người nhận rồi nhấn `Enter`, hoặc nhấp đúp vào cuộc trò chuyện.
3. Mở chat là gõ được luôn, kể cả khi hội thoại còn đang tải. Nhấn `Tab` để chuyển giữa soạn và phím tắt (`r`, `q`, `1` / `2` / `3`), hoặc bấm vào khung soạn để gõ lại. Có thể dán văn bản, các dòng sẽ nối bằng khoảng trắng. Dùng Backspace để xoá từng ký tự hoặc Ctrl+U để xoá hết. Khi đang soạn vẫn cuộn đọc tin cũ được. Trình đọc tự tải sẵn khoảng hai màn hình tin cũ và tải tiếp khi bạn cuộn lên.
   Nhấn `Ctrl+V` để dán một hình từ clipboard hoặc một file hình đã copy trong Finder. Hình chỉ được chuyển sang Messenger khi bạn gửi. Hình lớn được thu về tối đa 2048 px. Nhấn Backspace khi chưa có chữ để bỏ hình.
4. Nhấn `Enter` hoặc bấm **Gửi** để gửi ngay, không có bước xác nhận. Tên người nhận hiện trên viền khung soạn. Nhấn `Esc`, `Tab` hoặc bấm ra ngoài khung để thôi soạn mà vẫn giữ nháp. Gửi xong, con trỏ ở lại khung soạn. Khi khung soạn trống hoặc khi đang đọc, `Esc` quay lại danh sách.
5. Ghostty tự kiểm tra tin mới mỗi 1,8 giây trong hội thoại đang mở khi có ô soạn. Nhấn `r` để đọc lại ngay khi đang ở chế độ đọc. Nếu Messenger yêu cầu mã PIN, xử lý trực tiếp trong Chrome rồi quay về Ghostty.

Từ 82 cột trở lên, Ghostty hiển thị danh sách bên trái khi đang đọc chat. Cuộn và bấm vào tên để đổi hội thoại. Mỗi hội thoại giữ nháp riêng trong bộ nhớ cho đến khi thoát.

Tin của bạn nằm bên phải, tin người khác bên trái. Vạch đậm `┃` mở đầu một tin, vạch mảnh `│` là phần tiếp theo. Tin không xác định được người gửi nằm bên trái. Trong danh sách, `↑` / `↓` hoặc `j` / `k` để chọn người.

Ứng dụng kiểm tra danh sách Messenger hoặc huy hiệu trên Facebook mỗi 3 giây. Khi lướt Threads, giữ trang chủ Facebook mở trong Chrome để thấy thông báo trong Ghostty khi số chưa đọc tăng. Chrome có thể tạm ngừng cập nhật tab nền. Nếu số trên huy hiệu không đổi, một tin mới trong hội thoại đã có tin chưa đọc có thể không tạo thông báo. Dấu `u` chỉ lưu trong phiên Ghostty, không đồng bộ về Facebook.

Khi bạn nhấp đúp hoặc nhấn `Enter`, ứng dụng tải hội thoại trong một khung ẩn trên trang chủ Facebook đã mở. Bạn tiếp tục đọc và soạn trong Ghostty. Ứng dụng gỡ khung khi rời hội thoại. Nếu có lỗi gửi, kiểm tra Messenger trước khi thử lại. “Đã bấm gửi” chỉ cho biết ứng dụng đã bấm nút và ô soạn đã trống. Trạng thái chuyển phát xem trong Messenger.

## Tải thêm và làm mới

| Ứng dụng | Tải trước | Khi nhấn `r` trên trang chính |
| --- | --- | --- |
| Threads | Mục tiêu 12 bài mỗi đợt, dự trữ khoảng 20 bài, tải tiếp khi còn 5 bài hoặc ít hơn | Tải lại từ đầu và lọc các mã bài đã tải trong phiên, kể cả bài tải trước chưa đọc |
| Facebook | Mục tiêu 5 bài có chữ mỗi đợt, tải tiếp khi còn 2 bài hoặc ít hơn | Tải lại trang chủ và đọc lại từ đầu. Nếu Chrome đang có hộp thoại hoặc nội dung soạn dở, giữ nguyên danh sách và không tải lại |
| Messenger | Đọc các dòng xem trước trong bảng Messenger | Đọc lại danh sách, không mở chat |

Các con số trên là mục tiêu. Bạn đọc được bài ngay khi ứng dụng nhận được. Số lượng thực tế tùy nội dung trang. Nhấn `q` để kết thúc phiên và xóa danh sách mã bài đã nhớ.

Khi mở bình luận, ứng dụng đọc ngay và kiểm tra lại nếu trang chưa tải xong. Mở lại bài trong vòng 60 giây sẽ hiện tối đa 30 phản hồi đã lưu trong lúc chờ cập nhật. Bộ nhớ tạm chỉ giữ 8 bài gần nhất trên mỗi bảng tin và không ghi ra đĩa.

Trình đọc chỉ đếm phản hồi có chữ đã tải. Facebook có thể gỡ bài khỏi trang khi bạn cuộn xa. Ứng dụng sẽ tìm lại bài ở vị trí cũ khi mở bình luận, nhưng có thể không tìm được nếu bố cục đã đổi.

### Khi cuộn đến cuối mà chưa có bài mới

- **Dòng trạng thái báo `khi cuộn`** nghĩa là ứng dụng lấy thêm bài từ trang đang mở. Nếu báo `sau khi tải lại`, ứng dụng đã tải lại trang chủ đang ẩn, giữ danh sách cũ trong Ghostty và lọc bài trùng. Thứ tự bài có thể thay đổi.
- **Nếu ứng dụng đang chờ thử lại**, khoảng nghỉ giữa các lần tự tải lại bắt đầu từ 12 giây và tăng đến 60 giây khi chưa có bài mới. Cuộn sát cuối có thể kích hoạt thêm một lần thử. Nếu vẫn kẹt, kiểm tra bằng `threads chrome` hoặc thử để lộ một phần cửa sổ Chrome rồi cuộn tiếp.
- **Nếu ứng dụng tạm dừng**, kiểm tra hộp thoại, nội dung đang soạn hoặc yêu cầu đăng nhập trong Chrome. Trình đọc không tự tải lại khi phát hiện các trạng thái này. Chế độ tự tải lại không áp dụng cho Messenger hoặc màn hình bình luận.
- **Nếu Xem thêm báo tab Facebook đang bị ẩn**, chọn lại tab Facebook trong Chrome rồi bấm **Xem thêm** lần nữa. Chrome ngừng vẽ tab bị ẩn nên Facebook không dựng lại bài cũ.
- **Nếu vừa khởi động lại Chrome**, nhấn `q` rồi chạy lại lệnh đọc để kết nối với các tab đã khôi phục.

## Chế độ riêng cho Threads

Dùng `threads login --separate` để đăng nhập vào hồ sơ riêng. Đóng cửa sổ đăng nhập rồi chạy `threads --separate`. Chế độ này chạy Chrome không giao diện, không cần Apple Events và không hỗ trợ chuyển sang Facebook hay Messenger bằng phím số.

## Kiểm thử

- `npm test` chạy kiểm thử cục bộ. `npm run test:live` mở Chrome với hồ sơ tạm.
- Mã nguồn nằm trong `src/`: `chrome` nối với Chrome, `feed` đọc bài, `messenger` nhắn tin, `ui` vẽ màn hình và ảnh, `games` là các game. Kiểm thử nằm trong `test/`, chạy bằng `npm test`.
- Các tệp `scripts/check-*.js` thao tác trên tab Chrome đang đăng nhập, có thể cuộn trang, tải lại hoặc mở bình luận. Dùng `node scripts/check-native.js` để thử cuộn Threads không tải lại, `node scripts/check-scroll.js` để thử ba lượt tải Threads hoặc `node scripts/check-facebook.js` để thử cuộn Facebook.
