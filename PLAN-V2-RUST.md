# Bàn giao triển khai Threads Ghostty V2

**Ngày lập 23/12/2026 · macOS Apple Silicon · Repo `~/Documents/threads-ghostty`**

Người nhận có thể bắt đầu từ file này mà không cần lịch sử chat. Mục tiêu là đọc Threads, Facebook và nhắn Messenger ngay trong Ghostty, giữ thao tác mượt khi Chrome đang tải và tránh chuyển nhầm cửa sổ. Hướng triển khai là **Rust + Ratatui + Chrome Extension Manifest V3 + Native Messaging**. Giữ bản Node.js dùng được trong suốt quá trình.

## 1. Việc cần làm ngay

1. Đọc `README.md`, chạy các lệnh bên dưới, ghi lại phiên bản và trạng thái ban đầu. Máy lập kế hoạch đã có Rust, Cargo, Node và thư viện Node.
2. Bảo toàn toàn bộ thay đổi hiện có, kể cả file chưa được Git theo dõi. Tạo nhánh làm việc riêng nếu phù hợp với quy trình repo. Chụp bản sao cục bộ của mã nguồn hiện tại trước khi sửa. Đừng tạo worktree từ riêng HEAD rồi coi đó là bản V1 đầy đủ.
3. Làm **M0 → M1 → M2** trước. Bàn giao được một bản đọc thử từ Chrome đến Ghostty và bảng so sánh A/B. Sau đó đi tiếp theo điều kiện ở mục 5.
4. Tất cả tên lệnh, thư mục V2 và ngưỡng phía dưới là đề xuất triển khai. Chưa có binary Rust hoặc extension V2 trong repo lúc lập kế hoạch.

```bash
cd ~/Documents/threads-ghostty
git status --short --branch
git rev-parse --short HEAD
git ls-files --others --exclude-standard
node --version
rustc --version
cargo --version
ls -l ~/.local/bin/{threads,facebook,messenger}
npm test
```

**Mốc Git cần chú ý.** HEAD lúc khảo sát là `9e07afc`, khi đó V1 có nhiều sửa đổi chưa commit và mọi file nằm ở thư mục gốc. Từ `944a021`, các sửa đổi này đã được commit và mã nguồn được chia vào `src/`, `test/`, `scripts/`. Đường dẫn trong file này theo cấu trúc mới. Các file mới gồm `src/chrome/bridge.js`, `src/messenger/chat.js`, `test/chat.test.js`, `src/messenger/composer.js`, `src/feed/features.js`, `test/features.test.js`, `src/ui/pictures.js`. Giữ cả các file đã sửa và `package-lock.json`. Ba lệnh trong `~/.local/bin` đang liên kết thẳng tới `index.js`. Sửa file này sẽ ảnh hưởng lần khởi động V1 kế tiếp.

**Giới hạn khi làm việc.** Không đăng bài, gửi tin thật, bấm thích, mở hội thoại chưa đọc để thử, đóng tab người dùng, đổi profile hoặc thoát Chrome. Dùng dữ liệu giả cho thao tác có tác dụng phụ. Chỉ thử gửi thật khi người dùng chỉ rõ người nhận, nội dung và đồng ý gửi. Không tự publish extension, push mã, thay symlink V1 hoặc đăng ký host vào profile chính trong lúc thử nghiệm.

## 2. Hiện trạng và bằng chứng

Khảo sát trên macOS 27.3.1 arm64, Ghostty 1.4.0, Chrome 159.0.8154.113, Node 26.14.0, Rust/Cargo 1.100.1. `npm test` đạt **29/29**. Đây là kết quả trên máy khảo sát, cần kiểm tra lại ở máy tiếp nhận.

| Phép đo nhanh V1 | Mẫu sau làm nóng | p50 | p95 |
|---|---:|---:|---:|
| Dựng giao diện 20 bài | 100 | 0,16 ms | 0,43 ms |
| Dựng giao diện 100 bài | 100 | 0,44 ms | 0,64 ms |
| Dựng giao diện 500 bài | 100 | 1,96 ms | 4,93 ms |
| Node → JXA đang chạy → Chrome → Node, trả chuỗi hằng | 30 | 83,47 ms | 93,44 ms |

Phép đo giao diện dùng terminal giả 100 × 30, mỗi bài lặp sáu lần một câu tiếng Việt có emoji, tắt ảnh, đổi vị trí cuộn, bỏ 10 lượt đầu và thay `stdout.write` bằng hàm rỗng. Phép đo Chrome dùng `useBridge()`, tìm tab bằng `findFB`, gọi tuần tự `call('fb', ...target, 'String(1)')`, bỏ 3 lượt đầu, cuối cùng `closeBridge()`. Tính phân vị theo thứ hạng gần nhất. Chưa đo độ trễ từ phím đến pixel, mạng Meta, tốc độ gửi thành công hay RAM V2. Đừng cộng các số trên thành thời gian mở bài.

**Quyết định kỹ thuật.** Thử thay đường giao tiếp với Chrome trước. Đo lại với cùng giao diện Node để tách lợi ích của extension khỏi Rust. Chỉ chuyển giao diện sau khi đường mới kết nối ổn định. Không hứa trước tỷ lệ tăng tốc.

| Mã V1 | Hành vi phải giữ hoặc kiểm tra khi chuyển |
|---|---|
| `index.js`, `src/messenger/composer.js` | Phím, chuột, dán nhiều dòng, tiếng Việt, xoá theo cụm ký tự, xác nhận gửi, khôi phục terminal khi thoát |
| `src/chrome/bridge.js`, `src/chrome/chrome.jxa`, `src/chrome/existing.js`, `src/chrome/chrome-start.js` | Tiến trình JXA dùng lại, định danh cửa sổ/tab, chặn thao tác sai tab, hỗ trợ Chrome bị che |
| `src/feed/reader.js`, `src/feed/social.js` | Đọc DOM Threads, Facebook, Messenger, Xem thêm, bình luận, mở và đóng đúng hộp thoại |
| `src/feed/paging.js`, `src/chrome/recovery.js` | Threads tải 12 bài, dự trữ 20, ngưỡng 5. Facebook tải 5, ngưỡng 2. Khử trùng, huỷ kết quả cũ, bảo vệ bản nháp |
| `src/feed/features.js`, `src/ui/pictures.js` | Nhánh phản hồi, huy hiệu, sidebar, ảnh qua Kitty, giới hạn tải và miền ảnh |
| `src/messenger/chat.js` | Khung Messenger cùng nguồn trong trang Facebook, Lexical, kiểm tra đường dẫn, nội dung và nút gửi. Không mở tab chat mới |
| `test/paging.test.js`, `test/chat.test.js`, `test/features.test.js` | Chuyển từng tình huống thành kiểm thử tương đương. Các file `scripts/check-*.js` có thể tác động Chrome thật |

V1 kiểm tra hội thoại mỗi 1,8 giây và danh sách hoặc huy hiệu mỗi 3 giây. Khi mở lại bài trong 60 giây, V1 hiện tạm tối đa 30 phản hồi của 8 bài gần nhất. Nhớ xử lý tình huống Chrome đã nhận bản nháp nhưng Ghostty từng báo “Không thể soạn”.

## 3. Kiến trúc và cách khởi động

```text
Ghostty                       Chrome đang đăng nhập
┌─────────────────┐           ┌──────────────────────────────────────┐
│ TUI Node thử A/B│           │ Content scripts theo từng trang      │
│ hoặc Rust TUI   │           │ Threads / Facebook / Messenger       │
└────────┬────────┘           └─────────────────┬────────────────────┘
         │ Unix domain socket                  │ runtime.Port
┌────────┴────────┐           ┌─────────────────┴────────────────────┐
│ Rust native host│◄─────────►│ Manifest V3 service worker           │
└─────────────────┘  stdio    └──────────────────────────────────────┘
```

**Chiều khởi tạo là điểm dễ làm sai.** Chrome khởi chạy native host khi extension gọi `chrome.runtime.connectNative()`. Tiến trình TUI do Ghostty mở kết nối tới host bằng Unix socket. TUI không tự gọi API extension. Một binary Rust có thể chạy hai vai trò qua tên executable riêng `tg-v2` và `tg-native` trỏ về cùng binary. Host không được khởi tạo TUI hoặc ghi log vào stdout.

1. Ở profile thử, cài extension unpacked và lấy ID thực. Tạo manifest host `local.threads_ghostty` với đường dẫn tuyệt đối tới `tg-native`, `type=stdio`, `allowed_origins` chỉ chứa `chrome-extension://<ID>/`. Với Google Chrome macOS, vị trí theo người dùng là `~/Library/Application Support/Google/Chrome/NativeMessagingHosts/local.threads_ghostty.json`. Nếu dùng user-data-dir riêng, xác minh lại vị trí. Installer có `--dry-run`, chỉ ghi file do mình quản lý và có uninstall.
2. MVP khởi động bằng một click vào biểu tượng extension. Worker mở port, host tạo socket, TUI bắt tay. Khi chưa kết nối, TUI báo rõ bước còn thiếu. Giai đoạn sau thử tự kết nối khi có tab hợp lệ và người dùng đã bật tuỳ chọn. Tránh vòng lặp khởi động host liên tục khi không có TUI.
3. Tạo socket dưới thư mục riêng của UID, quyền thư mục 0700, socket 0600. Dùng đường dẫn ngắn phù hợp macOS, kiểm tra UID phía kết nối, không xoá socket còn hoạt động. Mỗi profile có mã cục bộ riêng. Nếu nhiều profile hoặc nhiều terminal, yêu cầu chọn phiên, chỉ một TUI có quyền gửi trong cùng phiên.
4. Content script chạy trong isolated world. Chỉ gắn vào trang HTTPS cần dùng trên `www.threads.com` và `www.facebook.com`. Dùng `nativeMessaging` và các quyền tối thiểu khác theo chức năng thực tế. Không xin quyền cookie, debugger, tất cả website hoặc chạy JavaScript tùy ý. Để script trang Facebook quản lý iframe cùng nguồn, tránh đăng ký hai bộ đọc trên cùng hội thoại.
5. Worker xác định nguồn từ `sender.tab`, `sender.frameId`, `sender.documentId` và URL thực. Chỉ bắt đầu theo dõi DOM sau khi ghép phiên. Khi TUI thoát, huỷ đăng ký, tháo observer, gỡ đúng khung do phiên tạo khi an toàn, ngắt port và dọn socket. Không xoá bản nháp còn trong trang.

Tài liệu gốc cho phần này gồm [Chrome Native Messaging](https://developer.chrome.com/docs/extensions/develop/concepts/native-messaging), [vòng đời service worker](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle), [content scripts](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts) và [Rust UnixStream](https://doc.rust-lang.org/std/os/unix/net/struct.UnixStream.html).

### Bố cục đề xuất

```text
v2/
  Cargo.toml                   # workspace, pin toolchain và Cargo.lock
  crates/
    protocol/                  # serde, framing, lỗi, version
    host/                      # Chrome stdio, socket, điều phối phiên
    core/                      # trạng thái, paging, cache, huỷ tác vụ
    tui/                       # Ratatui, Crossterm, hit testing, Kitty
    app/                       # entry point CLI và native host
  extension/
    manifest.json
    src/worker.ts
    src/content/{threads,facebook,messenger,observe}.ts
  experiment/node-client.cjs   # chạy thử A/B riêng, không sửa lệnh V1
  fixtures/                    # HTML và sự kiện giả, không chứa dữ liệu cá nhân
  tests/
  scripts/{install,uninstall,bench,doctor}
  reports/
```

Phần TypeScript chỉ xử lý DOM và API Chrome. Rust quản lý giao diện, trạng thái, dữ liệu tạm và IPC. Thử Ratatui + Crossterm, Tokio, serde, unicode-segmentation, unicode-width, image. Chốt phiên bản khi build thử trên máy đích. Chưa cần SQLite ở bản đầu. Nếu cần nhớ vị trí qua lần mở lại, chỉ lưu mã bài, độ lệch dòng và thời gian theo profile khi người dùng bật. Không lưu nội dung chat, bản nháp, cookie hay URL ảnh có chữ ký lên đĩa.

## 4. Giao thức và các quy tắc bắt buộc

Chrome Native Messaging dùng JSON UTF-8 với tiền tố độ dài 32 bit theo byte order bản địa. Chrome giới hạn tin từ host tới trình duyệt ở 1 MB theo [đặc tả](https://developer.chrome.com/docs/extensions/develop/concepts/native-messaging). Đặt giới hạn nội bộ **256 KiB mỗi khung**, tính theo byte sau mã hoá. Chia snapshot theo trang, kiểm tra kích thước trước cấp phát, đọc đủ header và payload kể cả khi pipe bị chia nhỏ. Log đã lọc chỉ ra stderr. Không đẩy ảnh base64 qua hàng đợi chat.

Ví dụ sự kiện giả, không dùng tên hoặc nội dung người thật.

```json
{
  "v": 1,
  "type": "comments.delta",
  "requestId": "req-17",
  "sessionId": "session-demo",
  "tabId": 42,
  "documentId": "doc-3",
  "viewId": "post-9",
  "generation": 4,
  "seq": 18,
  "payload": {
    "upsert": [{"id": "c2", "parentId": "c1", "body": "Bình luận mẫu"}],
    "remove": []
  }
}
```

| Nhóm | Lệnh hoặc sự kiện tối thiểu | Khi lỗi |
|---|---|---|
| Phiên | `hello`, `capabilities`, `attach`, `detach`, `health` | Sai version thì khóa thao tác ghi, hiện cách cập nhật |
| Bảng tin | `feed.snapshot`, `feed.delta`, `feed.next`, `post.expand` | Tải lại snapshot khi mất số thứ tự |
| Bình luận | `comments.open`, `comments.delta`, `comments.next`, `comments.close` | Bỏ phản hồi của bài cũ khi Esc, đổi tab hoặc đổi bài |
| Tin nhắn | `unread.changed`, `inbox.delta`, `chat.open`, `chat.delta`, `chat.close` | Báo trạng thái khi mất kết nối, không tự mở cuộc trò chuyện |
| Gửi | `send.prepare`, `send.ready`, `send.commit`, `send.result` | Không tự lặp lại commit dù chưa nhận kết quả |

- Mỗi lần chuyển màn hình tăng `generation`. Khi điều hướng thay tài liệu, ghép lại `documentId` sau khi xác nhận URL đích. Bỏ sự kiện cũ, trùng hoặc sai phiên. Mất chuỗi thì yêu cầu snapshot mới. Không coi phần tử biến mất do danh sách ảo là tin bị xoá.
- Observer theo vùng DOM, gộp thay đổi trong 50–100 ms, gắn lại khi SPA thay container. Giới hạn hàng đợi, ưu tiên gửi và thao tác trực tiếp hơn ảnh hoặc tải trước. Khi đầy, bỏ delta đã lỗi thời và đồng bộ lại. Không bỏ kết quả gửi.
- Khi mất port, reconnect có backoff và jitter, ví dụ 0,5 / 1 / 2 / 5 / 10 giây, dừng khi người dùng ngắt. Chỉ khôi phục thao tác đọc. Nếu tab bị freeze hoặc discard, hiện “Đang chờ Chrome”, giữ nội dung đã tải và đồng bộ lại khi tab hoạt động. [Chrome không chạy tác vụ trong tab bị đóng băng](https://developer.chrome.com/docs/extensions/reference/api/tabs#property-Tab-frozen).
- Loại bỏ ký tự điều khiển và escape sequence từ mọi nội dung bên ngoài trước khi ghi terminal. Không gửi nội dung bài, chat, định danh người dùng hoặc token vào benchmark, log, crash report.

## 5. Lộ trình và điều kiện nghiệm thu

Ước lượng cho một người quen Rust và Chrome Extension, tính theo ngày công. Đây là dự trù trước thử nghiệm, chưa tính thời gian chờ quyền cài extension, thay đổi DOM của Meta hoặc phát hành công khai.

| Mốc | Ngày công | Việc bàn giao | Điều kiện chuyển tiếp |
|---|---:|---|---|
| M0 · Đường cơ sở | 1–2 | Bản sao V1, fixture ẩn danh, benchmark tái chạy được, danh sách 29 test | V1 chạy được, kết quả có môi trường và p50/p95 |
| M1 · Kết nối | 2–3 | Host Rust, manifest mẫu, extension MV3, lệnh doctor, client Node thử nghiệm | Bắt tay, ping, reconnect, ngắt sạch, từ chối sai origin/version |
| M2 · Đọc thử | 2–3 | Một bảng tin Threads, một luồng mở bình luận, một sự kiện huy hiệu Facebook từ DOM tới Node | A/B cùng máy, cùng dữ liệu. Không giật focus, không mở chat để đo |
| M3 · Rust TUI | 3–5 | Khung Ratatui, phím, click, resize, cuộn, giữ vị trí, dữ liệu giả và client socket | Dùng được bằng bàn phím và chuột, text tiếng Việt đúng, không treo khi mất host |
| M4 · Feed và comment | 3–5 | Hai nền tảng, phân trang, Xem thêm, cache, cây phản hồi, ảnh | Đạt checklist bảng tin, không nhảy sai bài khi tải muộn |
| M5 · Messenger chỉ đọc | 3–4 | Inbox, sidebar, chat, cập nhật tin và số chưa đọc, thông báo | Không tạo tab mới. Đổi chat không lẫn người nhận. Phân biệt mất kết nối và không có tin |
| M6 · Gửi có xác nhận | 3–5 | Soạn, sửa, xác nhận, kiểm tra Lexical, xử lý kết quả chưa rõ | Test giả chứng minh không gửi sai hoặc gửi lặp khi timeout, đổi chat, reconnect |
| M7 · Hoàn thiện | 2–3 | Cài đặt/gỡ, so sánh hiệu năng, kiểm tra chạy lâu, hướng dẫn chuyển và quay lại | Chạy song song an toàn với V1 trên fixture, có báo cáo giới hạn và cách rollback |

**Tổng dự trù 19–30 ngày công.** Sau 5–8 ngày đầu phải có số liệu M0–M2. Nếu extension không cải thiện đáng kể, đo lại đoạn tốn thời gian trước khi tiếp tục chuyển giao diện. Nếu phần lớn độ trễ nằm ở mạng Meta, ưu tiên hiển thị nội dung cũ có nhãn, tải dần và xử lý huỷ. Nếu chính sách máy chặn extension, giữ V1 và xem xét Rust TUI nối JXA cho thử nghiệm riêng. Không chạy hai đường gửi cùng lúc.

### Tiêu chí cho từng màn hình

**Bảng tin, bình luận và ảnh**

- Giữ `1/2/3`, `j/k`, chuột, Space, `g/G`, Enter, click đúp, Esc, `r`, `q`. Threads refresh lọc mã bài đã thấy. Facebook refresh giữ danh sách cũ. Khôi phục đúng bài và độ lệch sau khi quay lại.
- Chỉ dựng các hàng đang nhìn thấy và vùng dự phòng. Cache dòng đã wrap theo mã bài, phiên bản nội dung và chiều rộng. Dùng cùng phép tính chiều rộng cho hitbox và chữ hiển thị. Khi đổi kích thước giữ mốc theo ID thay vì số dòng tuyệt đối.
- Rút gọn sau 6 dòng. Click **Xem thêm** hoặc `x` mở nội dung, **Thu gọn** trả lại vị trí. Nếu trang gốc cắt bài, chỉ tác động đúng nút trong bài được chọn. Không mở link ngoài.
- Mở bình luận phải thấy bài gốc ngay. Hiện bản lưu có nhãn khi còn hạn, thay bằng dữ liệu mới và giữ vị trí. Ưu tiên ID cha thật rồi đến cấu trúc DOM, mức ARIA và độ thụt lề. Không đủ bằng chứng thì hiện phẳng. Click ▾/▸ gập cả nhánh, giữ các nhánh cùng cấp. Phân biệt mở nhánh đã tải với tải thêm phản hồi từ trang.
- Ảnh mặc định tắt, bật bằng `v` hoặc một click. Chỉ tải ảnh đang nhìn thấy, tối đa 2 tác vụ, 8 MB/ảnh và 25 triệu pixel như V1. Giữ danh sách CDN cho phép, HTTPS, không cookie, không redirect. Dùng cache RAM giới hạn, xoá đúng ID ảnh khi cuộn, tắt, resize hoặc thoát. Không hỗ trợ đồ hoạ thì thay bằng nhãn chữ. Phối hợp ghi hình và vẽ chữ để tránh lỗi khung cũ theo [Ratatui Terminal](https://docs.rs/ratatui/latest/ratatui/struct.Terminal.html), [Kitty Graphics Protocol](https://sw.kovidgoyal.net/kitty/graphics-protocol/) và [cấu hình ảnh Ghostty](https://ghostty.org/docs/config/reference#image-storage-limit).

**Messenger**

- Từ 82 cột hiển thị hai cột, hẹp hơn chuyển một cột. Click tên để đổi người nhận. Khi đang soạn, chặn đổi người nhận ngoài ý muốn. Cuộn lên đọc lịch sử thì giữ vị trí và hiện nhãn tin mới. Chỉ tự cuộn khi đang ở cuối.
- Khi lướt Threads chỉ quan sát huy hiệu Facebook. Không tự mở chat để phát hiện tin. Nếu bộ đếm giữ nguyên thì có thể bỏ sót tin mới, không hứa báo đủ từng tin. Trong inbox theo dõi thay đổi danh sách. Tách trạng thái chưa đọc do Messenger báo và dấu `u` thủ công của phiên Ghostty. Không đồng bộ thao tác `u` lên Facebook.
- Thử nghiệm sớm khả năng iframe cùng nguồn, E2EE, PIN và Lexical trong profile thử. Không lưu PIN. Khi Meta chặn iframe, báo rõ, giữ nguyên màn hình và không tự mở tab mới. Không lấy cookie, đọc API nội bộ hoặc vượt yêu cầu xác thực.
- Ô soạn hỗ trợ tiếng Việt, emoji ghép, Backspace, Ctrl+U, Esc và bracketed paste. Dán nhiều dòng không tự gửi. Click **Xem lại → Gửi** hoặc Enter hai lần. Hiện rõ người nhận và toàn bộ nội dung có thể cuộn xem trước.
- Một lần xác nhận tạo một `sendId`. Trước khi nhập và ngay trước khi bấm gửi phải đối chiếu phiên, profile, tab, tài liệu, đường dẫn hội thoại, ô soạn, người nhận và nội dung. Nếu có bản nháp khác hoặc tệp đính kèm, dừng. Bản nháp giống nội dung đã xác nhận thì không chèn thêm lần nữa.
- Chờ Lexical cập nhật và đúng một nút gửi văn bản được bật. Không dùng nút emoji, clip âm thanh hay nút gửi ở chat khác. Chặn click kép. Chỉ có một nơi thực thi `commit`. Giữ tập ID đã xử lý trong phiên và không phát lại lệnh ghi sau reconnect.
- Trạng thái hiển thị lần lượt là **Đang soạn → Xem lại → Đang gửi → Đã bấm gửi**. Chỉ hiện **Đã gửi** khi giao diện Messenger xác nhận rõ. Ô soạn trống chưa chứng minh chuyển phát. Lỗi trước click giữ nháp. Mất kết nối sau click hiện **Chưa rõ kết quả**, yêu cầu kiểm tra lịch sử trước khi người dùng quyết định gửi lại.

## 6. Đo hiệu năng và kiểm thử

Mỗi kịch bản chạy bản release trên cùng máy. So sánh A = V1 Node + JXA, B = Node + extension/host, C = Rust + extension/host. Dùng cùng fixture, cùng kích thước cửa sổ và trạng thái ảnh. Đo riêng lần đầu và khi cache nóng. Với phép đo cục bộ, bỏ 10 lượt làm nóng, lấy tối thiểu 100 mẫu mỗi lượt, chạy 3 lượt. Đo thời lượng bằng đồng hồ đơn điệu trong cùng tiến trình, dùng request ID ghép các giai đoạn. Không trừ timestamp khác hệ đồng hồ.

| Chỉ số | Mục tiêu đề xuất | Phạm vi |
|---|---|---|
| Ping khứ hồi TUI → host → worker → content script → TUI | p95 ≤ 35 ms và giảm ≥ 40% so với A đo lại | Tab đang chạy, phản hồi hằng, không có mạng |
| Phím cuộn → hoàn tất ghi frame | p95 ≤ 16 ms | 500 bài đã tải, 100 × 30, tắt ảnh |
| Click mở lại bình luận → frame có bản lưu | p95 ≤ 50 ms | Cache nóng |
| DOM có bình luận/tin mới → frame chứa thay đổi | p95 ≤ 300 ms | Tab không freeze, fixture có mốc thay đổi |
| Xác nhận → trạng thái Đang gửi | p95 ≤ 50 ms | Không đợi Messenger phản hồi |
| Chạy liên tục | 60 phút, 100 lần chuyển màn hình, 20 lần ngắt/kết nối | Không rò tiến trình, socket, iframe, ảnh hoặc tăng RAM không trở về sau khi xả cache |

Ghi riêng CPU nhàn rỗi, RSS đỉnh và sau ổn định, số tiến trình, dung lượng IPC, số frame bị chậm, lỗi và tỷ lệ timeout. Đo cả thời gian từ click đến bình luận đầu tiên trên trang thật nếu có phiên được phép thử. Báo riêng thời gian chờ Meta và tab bị freeze. Không dùng số đo fixture làm cam kết tốc độ mạng.

**Ma trận kiểm thử tối thiểu**

- [ ] Unit test Rust cho framing bị chia nhỏ, JSON lỗi, gói vượt hạn, event trùng, lệch thứ tự, đổi generation, cache hết hạn, huỷ và reconnect.
- [ ] Fixture DOM tiếng Việt/Anh cho Threads, Facebook, Messenger. Bao gồm post dài, URL có dấu gạch cuối, tên trùng, comment trùng nội dung, reply 3 cấp, thiếu ID, danh sách ảo và DOM thay mới.
- [ ] Test terminal giả tại 60, 81, 82, 100 và 140 cột. Click đúng nút sau resize, cuộn sidebar, gõ tiếng Việt, paste chứa Enter, Ctrl+C, lỗi bất ngờ rồi trả lại con trỏ và mouse mode.
- [ ] Chrome profile thử có extension và native host thật. Kiểm tra popup, tab bị che, freeze, discard, đổi tab, hai profile, mất port và browser khởi động lại. Không dùng phiên cá nhân trong CI.
- [ ] Mô phỏng gửi với bộ đếm click, nút chuyển từ emoji sang gửi chậm, bản nháp khác, chọn nhầm hội thoại, xác nhận kép và timeout ngay sau click. Sai người nhận phải có 0 click, một lần xác nhận hợp lệ tối đa 1 click.
- [ ] Kiểm tra không có dữ liệu cá nhân trong repo, stdout host, stderr, log và báo cáo. Chạy lại 29 test Node trước khi kết luận tương thích.

## 7. Phát hành và quay lại V1

Trong thời gian thử, dùng lệnh riêng `tg-v2 threads`, `tg-v2 facebook`, `tg-v2 messenger`, `tg-v2 doctor`. Doctor chỉ báo trạng thái kết nối, phiên bản, quyền, tab hỗ trợ, tuổi snapshot và lỗi đã lọc. Không in tên người nhận hoặc nội dung. Giữ `threads chrome`, `threads login` và `threads --separate` ở V1 đến khi có phương án tương đương.

**Quay lại** bằng cách thoát V2, ngắt kết nối extension rồi chạy lệnh V1 đang có. Không bật hai trình đọc điều khiển cùng tab thật. Nếu gỡ V2, chỉ gỡ manifest, socket và extension riêng đã cài cho V2. Không xoá profile, cookie, dữ liệu Chrome hay source V1. Chỉ đổi lệnh mặc định sau khi người dùng nghiệm thu.

**Đầu ra mỗi mốc** gồm mã nguồn, cách chạy, kết quả test, số đo trước/sau, giới hạn còn lại và bước rollback. Báo cáo M2 đặt tại `v2/reports/M2-transport.md`. Báo cáo cuối đặt tại `v2/reports/acceptance.md`. Nêu rõ mục nào dùng fixture, mục nào đã thử trên trang thật và mục nào chưa xác minh. Không đánh dấu hoàn tất phần gửi thật chỉ dựa trên việc nút Gửi đã sẵn sàng.
