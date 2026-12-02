<div align="center">
  <img src="../assets/logo.svg" width="72" height="72" alt="Agy Powertools Logo" />
  <h1>Agy Powertools</h1>
  <p><strong>Plugin mở rộng giao diện nguyên bản cho Antigravity 2.0</strong></p>
  <p>Giao diện đa ngôn ngữ, thống kê Context &amp; mức sử dụng, bố cục gọn, phân nhánh &amp; sửa tin nhắn, chuyển đổi nhiều tài khoản, Proxy không cần TUN, hỗ trợ SSH &amp; WSL2</p>
  <!-- plugin-badges:start -->
  <p>
    <a href="https://github.com/WhiteBr1ck/agy-powertools/releases"><img src="https://img.shields.io/github/v/release/WhiteBr1ck/agy-powertools?label=Release&color=2563eb" height="20" alt="Release" /></a>
    <a href="https://github.com/WhiteBr1ck/agy-powertools/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/WhiteBr1ck/agy-powertools/ci.yml?label=CI" height="20" alt="CI" /></a>
    <a href="../LICENSE"><img src="https://img.shields.io/github/license/WhiteBr1ck/agy-powertools?label=License&color=16a34a" height="20" alt="MIT License" /></a>
    <img src="https://img.shields.io/badge/Antigravity-2.35.0-0f172a" height="20" alt="Antigravity 2.35.0" />
    <img src="https://img.shields.io/badge/Node.js-%3E%3D22.13-339933" height="20" alt="Node.js >= 22.13" />
    <img src="https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux%20%7C%20WSL2-475569" height="20" alt="Platform" />
  </p>
  <!-- plugin-badges:end -->
  <p><a href="../README.md">简体中文</a> | <a href="README_ZH_TW.md">繁體中文</a> | <a href="../README_EN.md">English</a> | <a href="README_FR.md">Français</a> | <a href="README_JA.md">日本語</a> | <a href="README_KO.md">한국어</a> | <a href="README_DE.md">Deutsch</a> | <a href="README_ES.md">Español</a> | <a href="README_RU.md">Русский</a> | <strong>Tiếng Việt</strong> | <a href="README_PT_BR.md">Português (BR)</a> | <a href="README_TR.md">Türkçe</a></p>
  <p>
    <a href="#anh-chup-man-hinh">Ảnh chụp màn hình</a> |
    <a href="#tinh-nang">Tính năng</a> |
    <a href="#cai-dat">Cài đặt</a> |
    <a href="#cau-hinh">Cấu hình</a> |
    <a href="#lich-su-phien-ban">Lịch sử phiên bản</a>
  </p>
</div>

<p align="center">
  <img src="./images/hero-workspace.png" alt="Giao diện làm việc Agy Powertools" width="100%" />
</p>

> Gắn vào Antigravity 2.0 qua giao diện debug cục bộ và chỉ đọc các tệp session SQLite và JSONL cục bộ ở chế độ chỉ đọc. Plugin không sửa đổi tệp cài đặt của ứng dụng và không mở trang web bên ngoài.

---

<a id="anh-chup-man-hinh"></a>
## Ảnh chụp màn hình

<table>
  <tr>
    <th width="50%">Context Window &amp; Thống kê tốc độ</th>
    <th width="50%">Tiến độ tác vụ &amp; Quota trong Overview</th>
  </tr>
  <tr>
    <td>
      <img src="./images/card-composer.png" alt="Context window và thống kê tốc độ" width="100%" />
      <p>Xem mức dùng Context, tỷ lệ tái sử dụng Cache và tốc độ sinh token ngay cạnh bộ chọn model, kèm tùy chọn vòng Quota bao quanh khung nhập liệu.</p>
    </td>
    <td>
      <img src="./images/card-overview-panel.png" alt="Tiến độ tác vụ và Quota trong Overview" width="100%" />
      <p>Theo dõi từng bước thực thi trực tiếp, thời gian mỗi bước và Quota model còn lại ở bảng Overview bên phải; nhấn vào tiêu đề mục để thu gọn.</p>
    </td>
  </tr>
  <tr>
    <th>Tổng quan sử dụng (Giao diện Sáng)</th>
    <th>Tổng quan sử dụng (Giao diện Tối)</th>
  </tr>
  <tr>
    <td>
      <img src="./images/card-dashboard-light.png" alt="Tổng quan sử dụng ở giao diện sáng" width="100%" />
      <p>Mặc định hiển thị theo chu kỳ Quota tuần hiện tại, gồm số request, Token, tỷ lệ cache hit, chi phí ước tính, biểu đồ nhiệt 53 tuần và tình trạng từng model.</p>
    </td>
    <td>
      <img src="./images/card-dashboard-dark.png" alt="Tổng quan sử dụng ở giao diện tối" width="100%" />
      <p>Tự động đồng bộ giao diện sáng/tối của ứng dụng, so sánh tỷ trọng Token, chi phí, tỷ lệ cache hit và tốc độ giữa các model.</p>
    </td>
  </tr>
  <tr>
    <th>Danh sách Request &amp; Bất thường Cache</th>
    <th>Đa tài khoản &amp; Quản lý Quota (Mặc định tắt)</th>
  </tr>
  <tr>
    <td>
      <img src="./images/card-requests.png" alt="Danh sách request và cảnh báo bất thường cache" width="100%" />
      <p>Lọc request theo tài khoản, model, hội thoại và trạng thái; gắn cờ các lần rớt Cache bất thường trong khoảng thời gian ngắn (bỏ qua cold start và compaction).</p>
    </td>
    <td>
      <img src="./images/card-accounts.png" alt="Chuyển đổi nhiều tài khoản và quản lý Quota" width="100%" />
      <p>Lưu và chuyển đổi nhiều tài khoản Google cục bộ qua kho khóa bảo mật của hệ điều hành, xem Quota 5 giờ và theo tuần tại một nơi.</p>
    </td>
  </tr>
  <tr>
    <th>Cài đặt Ngôn ngữ &amp; Hiển thị</th>
    <th>Proxy không cần TUN (Mặc định tắt)</th>
  </tr>
  <tr>
    <td>
      <img src="./images/card-settings.png" alt="Cài đặt ngôn ngữ và hiển thị" width="100%" />
      <p>Hỗ trợ 10 ngôn ngữ giao diện, chia 5 danh mục có tìm kiếm trực tiếp, bật/tắt bố cục gọn, tô màu tin nhắn, đơn vị Token và tiền tệ hiển thị.</p>
    </td>
    <td>
      <img src="./images/card-proxy.png" alt="Cài đặt Proxy riêng không cần TUN" width="100%" />
      <p>Định tuyến riêng Antigravity qua HTTP hoặc SOCKS5 kèm kiểm tra kết nối tích hợp, ép HTTP/1.1 và xác minh cập nhật trong ứng dụng.</p>
    </td>
  </tr>
</table>

---

<a id="tinh-nang"></a>
## Tính năng

- **Giao diện đa ngôn ngữ (10 ngôn ngữ)**: Việt hóa (và 9 ngôn ngữ khác) cho các bảng Powertools, menu thường dùng của Antigravity, hộp thoại cấp quyền, cài đặt và iframe Swarm, giữ nguyên nội dung chat và khối code.
- **Đo lường Context và tốc độ**: Thêm vòng tròn sử dụng Context (kèm tỷ lệ tái sử dụng Cache, số lần nén và thanh planner/executor của Orchestrator) cùng đồng hồ tốc độ (`tok/s`, TTFT, thời gian model vs tool, chi phí phiên ước tính) ngay cạnh khung nhập, bao gồm cả thống kê Subagent.
- **Dashboard sử dụng và log Request cục bộ**: Thêm trang `Powertools` ở thanh bên kết hợp dữ liệu Desktop và `agy` CLI, gồm tổng quan sử dụng (biểu đồ nhiệt 53 tuần, biểu đồ tròn Token/chi phí, bảng model), nhật ký từng request, cờ bất thường Cache, nút copy lỗi 1 chạm, ước tính Quota, làm mới bảng giá API chính thức, tùy chọn đơn vị Token (`K / M / B` hoặc `Wan / Yi`) và tiền tệ hiển thị (`USD $` / `CNY ¥` tự động đồng bộ tỷ giá ngầm).
- **Bố cục gọn và cập nhật theo giai đoạn**: Giữ nguyên cỡ chữ của ứng dụng trong khi tinh chỉnh giãn dòng và khoảng cách khối; hiển thị tiến độ ngắn gọn trong lượt chạy nhiều bước và tự gập vào tiêu đề thời gian xử lý khi hoàn tất.
- **Phân nhánh hội thoại và sửa tin nhắn tại chỗ**: Tạo nhánh (fork) hội thoại mới từ bất kỳ phản hồi hoặc menu hội thoại nào với đầy đủ lịch sử (kể cả hội thoại có Subagent), hoặc sửa trực tiếp tin nhắn đã gửi ngay trên khung nhập nguyên bản của Antigravity.
- **Chuyển đổi nhiều tài khoản (mặc định tắt)**: Dùng Windows Credential Manager, macOS Keychain hoặc Linux Secret Service để cô lập nhiều tài khoản Google không lưu token văn bản thuần; theo dõi Quota 5 giờ / tuần ở thanh bên và tùy chọn tự chuyển khi cạn Quota.
- **Proxy riêng cho ứng dụng không cần TUN (mặc định tắt)**: Tiêm cờ Proxy và biến môi trường chỉ cho Antigravity khi khởi động lại, hỗ trợ kiểm tra HTTP CONNECT / SOCKS5, nhắc khi cold-start và tùy chọn `GODEBUG=http2client=0` để giảm lỗi ngắt `EOF`.
- **Hỗ trợ SSH Remote và WSL2**: Đọc dữ liệu phiên từ xa, Subagent và thống kê trên cửa sổ `SSH` qua OpenSSH cục bộ mà không cần cài gì lên server; hỗ trợ Antigravity trên Windows kết hợp WSL2 ở cả chế độ mạng NAT và Mirrored, lưu trữ thông tin đăng nhập lai và ủy quyền khởi động lại.
- **Menu chuột phải cho tệp và tiện ích nhỏ**: Chuột phải vào liên kết tệp hoặc cây Files để đính kèm vào chat, mở, mở thư mục chứa, sao chép tệp hoặc đường dẫn (kể cả đường dẫn NAS / SMB LAN trên Windows); bổ sung các mục thu gọn Tiến độ tác vụ & Quota trong Overview, bộ đếm chưa đọc trên thanh tiêu đề, vòng Quota và tô màu tin nhắn người dùng.

---

## Tính năng vui (Nhưng đẹp mắt)

<p align="center">
  <img src="./images/card-border-beam.webp" alt="Hiệu ứng viền sáng khung nhập khi đang xử lý" width="100%" />
</p>

- **Viền sáng chuyển động khi đang xử lý (mặc định tắt)**: Lấy cảm hứng từ [border-beam-ios](https://github.com/ismnoiet/border-beam-ios), dùng shader WebGL SDF bo góc nhẹ. Tạo vệt sáng mượt chạy đều quanh khung nhập liệu khi agent đang làm việc và mờ dần về 0% tải CPU/GPU khi lượt chạy kết thúc. Chuyển mượt với vòng sáng Quota khi bật cả hai, kèm 6 bảng màu (`Gemini`, `Aurora`, `Colorful`, `Neon`, `Accent`, `Quota`) và nút **Thử xem trước** trong Cài đặt.

---

<a id="cai-dat"></a>
## Cài đặt

> Yêu cầu: Đã cài và mở Antigravity ít nhất một lần. Sử dụng Node.js cục bộ `>= 22.13` hoặc tự động dùng `agy-node` đi kèm Antigravity. Không cần `npm install` hay quyền quản trị viên.

### Cách 1: Nhờ Agent cài giúp (khuyến nghị)

Gửi prompt sau cho Antigravity hoặc một coding agent cục bộ khác:

> Please install Agy Powertools from https://github.com/WhiteBr1ck/agy-powertools . Read README_EN.md and docs/INSTALL_AGENT.md first, and run the unified installer provided by the project using local Node.js or Antigravity's bundled runtime. Keep all other plugins, account settings, and chat history intact, and do not force-close the running client. Verify the installed version afterward and remind me if a client restart is needed.

Xem thêm chi tiết tại [Hướng dẫn cài đặt cho Agent](INSTALL_AGENT.md).

### Cách 2: Cài qua dòng lệnh

Tải và giải nén bản ZIP mới nhất từ [Releases](https://github.com/WhiteBr1ck/agy-powertools/releases) (hoặc clone repository này), sau đó chạy:

```powershell
# Windows (PowerShell)
powershell -NoProfile -ExecutionPolicy Bypass -File .\install.ps1
```

```sh
# macOS / Linux / WSL2
sh ./install.sh
```

Cài đặt lại vẫn giữ nguyên các thiết lập đã lưu và không tự đóng ép Antigravity đang chạy. Sau khi xong tác vụ hiện tại, hãy khởi động lại Antigravity; mục **Powertools** sẽ xuất hiện ở thanh bên trái. Trên macOS, mặc định plugin không tạo bản sao `.app` thừa (khi mở `Antigravity.app` gốc mà chưa có cờ debug, plugin tự động khởi chạy lại một lần kèm cờ debug); nếu muốn mở một bước từ Spotlight hoặc Launchpad, bạn có thể tùy chọn tạo ứng dụng khởi chạy nhẹ `~/Applications/Antigravity (Powertools).app` ngay trong **Cài đặt -> Hệ thống -> Khởi chạy macOS**.

### Cập nhật và gỡ bỏ

- **Cập nhật trong ứng dụng**: Vào **Powertools -> Cài đặt -> Giới thiệu -> Kiểm tra cập nhật** rồi nhấn **Cài đặt cập nhật**. Gói tải về được kiểm tra SHA-256 và tự động khôi phục (rollback) nếu khởi động lỗi.
- **Gỡ cài đặt**: Chạy `powershell -NoProfile -ExecutionPolicy Bypass -File .\uninstall.ps1` (Windows) hoặc `sh ./uninstall.sh` (macOS / Linux / WSL2). Thêm `--keep-settings` nếu muốn giữ lại tùy chọn đã lưu. Lịch sử chat, tài khoản và các plugin khác hoàn toàn không bị ảnh hưởng.

---

<a id="cau-hinh"></a>
## Cấu hình

Mọi thiết lập áp dụng trực tiếp trong **Powertools -> Cài đặt** (được phân thành 5 danh mục kèm thanh tìm kiếm trực tiếp và xuất/nhập JSON) và tự động lưu (**Khôi phục mặc định** nằm trong mục **Hệ thống -> Sao lưu & đặt lại cài đặt**).

<details>
<summary><strong>Mở rộng toàn bộ danh sách cài đặt, biến môi trường và đường dẫn</strong></summary>

### Chung & Hiển thị

| Thiết lập | Mặc định | Mô tả |
| --- | --- | --- |
| Bật Powertools | Bật | Công tắc tổng; tạm dừng mọi mở rộng giao diện mà vẫn giữ cấu hình đã lưu |
| Ngôn ngữ | `简体中文` | Chọn một trong 10 ngôn ngữ giao diện (bao gồm `Tiếng Việt`) |
| Phông chữ và độ đậm cục bộ | Mặc định app | Tìm theo tên bản địa hoặc họ font để áp dụng; chỉnh độ đậm riêng; đặt lại để về mặc định; Terminal vẫn dùng font riêng |
| Bố cục gọn | Bật | Giảm chiều cao dòng (`1.4`) và khoảng cách khối/tool trong khi giữ nguyên cỡ chữ |
| Tô màu bong bóng tin nhắn người dùng | Tắt | Thêm nền màu và viền cho tin nhắn người dùng (Accent, 5 mẫu màu, màu tùy chỉnh và thanh trượt độ đậm 10%-100%) |
| Luôn hiện thanh điều hướng hội thoại | Bật | Giữ thanh nhảy giữa các lượt trong hội thoại nhiều lượt luôn hiển thị |
| Giữ mở Overview khi chuyển hội thoại | Bật | Lưu trạng thái mở/đóng bảng Overview bên phải khi chuyển đổi chat |
| Số hội thoại mỗi dự án | `Mặc định (6)` | Điều chỉnh số chat hiển thị mỗi dự án ở thanh bên (`Mặc định (6)`, `1-10`, hoặc `Hiện tất cả`) |
| Kéo thả thư mục vào thanh bên | Bật | Tạo hoặc mở dự án bằng cách kéo thả thư mục cục bộ vào thanh bên (có tùy chọn con tự động ghim) |
| Viền sáng cho hội thoại đang chạy ở thanh bên | Tắt | Hiển thị viền sáng quanh khung hội thoại đang chạy với 3 kiểu (**Quét đáy**, **Xung sáng bên trong**, **Hào quang bên ngoài**), hỗ trợ ẩn vòng xoay 4 chấm gốc, chọn màu và cảnh báo hổ phách khi chờ xác nhận |
| Nhóm hội thoại đang chạy ở thanh bên | Tắt | Ghim mục Đang chạy thu gọn được ở đầu thanh bên hiển thị tất cả chat, dự án, Subagent đang hoạt động và cảnh báo chờ xác nhận |
| Huy hiệu chưa đọc trên thanh tiêu đề | Bật | Hiện số `(N)` chưa đọc trên tiêu đề cửa sổ/thanh tác vụ khi chat chạy nền hoàn tất |

### Thống kê & Tiến độ

| Thiết lập | Mặc định | Mô tả |
| --- | --- | --- |
| Đơn vị Token | `K / M / B (Quốc tế)` | Chọn đơn vị rút gọn quốc tế `K / M / B` (tự chuyển lên `B` từ 1 tỷ) hoặc `Wan / Yi` tiếng Trung |
| Đơn vị tiền tệ hiển thị | `USD ($)` | Chuyển đổi hiển thị chi phí ước tính giữa `USD ($)` và `CNY (¥)` với tỷ giá tự động cập nhật ngầm trên toàn bộ Tổng quan, Bảng giá và thống kê |
| Vòng tròn Context | Bật | Hiển thị vòng mức dùng Context, chi tiết tái sử dụng Cache và thanh theo từng model của Orchestrator |
| Tốc độ & thống kê | Bật | Hiển thị đồng hồ tốc độ và mở chi tiết thống kê phiên kèm chi phí ước tính |
| Tiến độ tác vụ | Bật | Mục thu gọn trong Overview hiển thị danh sách kiểm tra, giai đoạn hiện tại và thời lượng từng bước |
| Hiện Quota trong Overview | Tắt | Mục thu gọn trong Overview hiển thị Quota 5 giờ và hàng tuần còn lại |
| Mở nhanh Overview ở thanh tiêu đề | Tắt | Thêm nút Powertools ở góc trên bên phải để mở popover 6 tab ngay trên hội thoại hiện tại |
| Vòng sáng Quota quanh khung nhập | Tắt | Vẽ vòng Quota còn lại theo chiều kim đồng hồ quanh khung nhập (xanh ngọc, hổ phách hoặc đỏ), kèm tùy chọn chu kỳ (`Tự động`, `Tuần`, `5 giờ`) |
| Viền sáng chuyển động khi đang xử lý | Tắt | Chạy hiệu ứng viền sáng mượt quanh khung nhập khi đang xử lý (0% tải khi nghỉ), chuyển mượt với vòng sáng Quota, có 6 bảng màu & Xem trước |
| Context & thống kê Subagent | Bật | Hiển thị model, mức dùng Context, Token, tỷ lệ cache hit, tốc độ và chi phí cho từng Subagent |
| Thời lượng lượt chạy / Mở rộng tool | Bật | Hiển thị tổng thời gian ở lượt đã xong và nhấn để mở rộng chi tiết tool |
| Thống kê cuối mỗi lượt trả lời | Tắt | Hiện model, tỷ lệ cache hit, Token vào/ra và chi phí ước tính ở chân phản hồi, rê chuột để xem chi tiết |

### Tính năng mở rộng, Tài khoản, Proxy & Hệ thống

| Thiết lập | Mặc định | Mô tả |
| --- | --- | --- |
| Cập nhật tiến độ theo giai đoạn | Bật | Báo cáo tiến độ ngắn trong lượt chạy tool nhiều bước và gập lại khi xong |
| Tìm kiếm & đọc song song | Tắt | Hướng dẫn agent gộp nhiều thao tác tìm kiếm và đọc tệp trong một lượt |
| Tìm kiếm toàn văn trong hộp thoại gốc | Bật | Mở rộng modal tìm kiếm hội thoại gốc để tìm nội dung tin nhắn, khối code, lệnh và nhảy thẳng tới lượt khớp |
| Phân nhánh / Sửa tin nhắn / Menu tệp | Bật | Phân nhánh hội thoại nguyên bản, sửa tin nhắn tại chỗ và menu chuột phải cho tệp (kèm Mở bằng... và nhảy tới `#L:C`) |
| Nhận diện lệnh SSH khi dán | Bật | Tự trích xuất `user@host:port` khi dán `ssh -p PORT user@host` vào ô SSH Host (tự loại bỏ mật khẩu đi kèm) |
| Bật chuyển đổi nhiều tài khoản | Tắt | Cần chủ động bật kèm cảnh báo rủi ro; bộ chuyển ở thanh bên, dạng danh sách/thẻ, xem 5H/tuần và tự chuyển tài khoản |
| Proxy cho ứng dụng (không cần TUN) | Tắt | Nhập giao thức/host/port, kiểm tra kết nối, nhắc khi cold-start và ép HTTP/1.1 |
| Khởi chạy trực tiếp macOS | Tắt | Chỉ hiện trên macOS: tạo/hiển thị trong Finder/xóa `~/Applications/Antigravity (Powertools).app` và sao chép lệnh khởi chạy |
| Mục tiêu Context (Thử nghiệm) | `Mặc định` | Chọn `Mặc định`, `256K`, `500K` hoặc `1M` (`Mặc định` giữ nguyên thiết lập gốc) |

### Biến môi trường & đường dẫn

| Tên / Đường dẫn | Mô tả |
| --- | --- |
| `ANTIGRAVITY_USER_DATA_DIR` | Thư mục dữ liệu người dùng Antigravity tùy chỉnh cho profile tách biệt |
| `ANTIGRAVITY_CLI_DATA_DIR` | Thư mục dữ liệu `agy` CLI tùy chỉnh (mặc định `~/.gemini/antigravity-cli`) |
| `ANTIGRAVITY_CDP_PORT_FILE` | Đường dẫn chỉ định tới `DevToolsActivePort` (cũng hỗ trợ `AGY_BROWSER_ACTIVE_PORT_FILE`) |
| `~/.gemini/config/plugins/agy-powertools/` | Thư mục chứa tệp plugin và script thực thi đã cài |
| `~/.gemini/antigravity/plugin_data/agy-powertools/` | Dữ liệu cài đặt đã lưu, metadata tài khoản, mẫu Quota và bộ nhớ đệm bảng giá |

</details>

---

<a id="lich-su-phien-ban"></a>
## Lịch sử phiên bản

### v2.20.0-beta.7

**Cải tiến Beta và gia cố hiệu năng**
- `translate` Gia cố trình dịch và dịch suy nghĩ trực tiếp: dự phòng hết thời gian chờ theo lô và khôi phục trình giữ chỗ hỗn hợp toàn/bán chiều rộng (PR #266), chống bão thử lại khi lỗi / ổn định DOM thanh điều khiển / đồng bộ LRU khi xóa bộ nhớ đệm (PR #267), hiển thị nguyên bản khi di chuột ở chế độ thay thế (PR #268), ghi bộ nhớ đệm nguyên tử bất đồng bộ có debounce / đuôi luồng `useCache: false` và nâng cấp an toàn / gom lô miễn phí nhiều đoạn (PR #269, cảm ơn @GavinYeow123), cùng bảo vệ nhẹ cho tên tệp trần và định danh mã (#270)
- `beta-ai` Tách biệt dịch tóm tắt bước và lệnh (`betaActivityTranslate`) thành công tắc độc lập, hoạt động trong chế độ thủ công và ngay cả khi tắt dịch quá trình suy nghĩ (#271)
- `proxy` Gia cố nhóm đường hầm proxy HTTPS Keep-Alive, tái sử dụng phiên TLS cô lập theo proxy và tách riêng thời gian chờ kết nối/luồng (PR #277, cảm ơn @Hi-Jiajun)
- `analytics` Bổ sung ghi nguyên tử bất đồng bộ theo khối cho bộ nhớ đệm phân tích (`db-events-cache.json`, `usage-history-cache.json`) kèm thử lại đổi tên trên Windows và xả dữ liệu khi tắt gọn (PR #278, cảm ơn @Hi-Jiajun)

**Bao gồm toàn bộ cải tiến ổn định của v2.19.8**
- `paste` Hỗ trợ dán văn bản thuần kích thước lớn (1-32 MiB) lưu bất đồng bộ dưới dạng tham chiếu tệp cục bộ với tự động dọn dẹp (14 ngày / 256 MiB) trên đầy đủ 13 ngôn ngữ giao diện (PR #265, cảm ơn @LeonMinGod)
- `composer` Sửa lọc tốc độ/đo từ xa và TTFT dưới 1 giây dạng `xxxms`, thanh bộ nhớ đệm cũ trước khi nén, vòng lỗi đầy đủ khi vượt dung lượng, hiển thị `<0.1%` cho cửa sổ 1M, `SpeedIcon` thang logarit, thụt lề token suy nghĩ kèm giải thích 13 ngôn ngữ và tọa độ di chuột SVG có khung đệm (PR #260, #261, #262, cảm ơn @GavinYeow123)
- `overview` Sửa biểu đồ, bộ lọc Tổng quan, tràn ngăn xếp >100k yêu cầu, bảo vệ biệt danh khỏi dịch nhầm và dự phòng model/ID; tách trạng thái hạn mức tuần `expired` và `unstarted`, thêm làm mới thủ công có mục tiêu theo WAL/ngang hàng thư mục, đồng bộ `recorded`/`retryErrors`/`avgTps` giữa Tổng quan và Trạng thái, đồng thời tạm dừng thăm dò 15 giây khi ẩn hoặc ở tab khác (PR #273, #274, #276, #275, cảm ơn @GavinYeow123)
- `session` Đồng bộ tổng token `telemetry` với SQLite `requests`, khử trùng lặp `errorCount`, tính thời lượng không truyền trực tiếp/điểm kiểm tra vào `modelTimeMs` và lưu đệm đọc giá/tỷ giá theo `mtimeMs:size` (#263, cảm ơn @GavinYeow123)
- `accounts` Kiểm tra lại `stillDepleted()` trước/sau khi tìm ứng viên và trước khi thực thi đếm ngược tự động chuyển tài khoản, kèm dự phòng `active` cho trường hợp một nhóm (PR #259, cảm ơn @yulong-ge)
- `sidebar` Gia cố nhận diện DOM/fiber khi theo dõi câu hỏi phụ `/btw` đa tab và dọn dẹp trình cung cấp dùng chung (#272, cảm ơn @foreverchen9)

### v2.20.0-beta.6

**Bản sửa lỗi riêng cho Beta**
- `office` Sửa lỗi cửa sổ máy tính cục bộ báo `sshKind === 'local'` bị phân loại nhầm thành SSH từ xa trong Xem trước Office, Xem trước HTML cục bộ và Cải thiện lời nhắc, đồng thời thăm dò lại máy chủ sau khi tải lại trang; khôi phục mở liên kết gốc, đồng bộ trễ và gắn kết dự phòng của Xem trước Office trong khi ngăn tải sớm khi nhấp hoặc di chuột vào thẻ không phải Office (PR #251, cảm ơn @we1jia)
- `ui` Sửa khoảng trắng dọc khoảng 220px phía trên ô hướng dẫn tùy chỉnh của Trình cải thiện lời nhắc trong Cài đặt (`.pt-enhance-meta { flex: none }`), đồng thời điều chỉnh cơ chế giữ mức suy luận đã lưu của Codex và cảnh báo mô hình chưa cấu hình cho bộ chọn 3 cột (PR #255, cảm ơn @nyt999sq)

**Bao gồm toàn bộ cải tiến ổn định của v2.19.7**
- `accounts` Bổ sung bộ lọc nhóm hạn mức kích hoạt tự động chuyển tài khoản (`autoSwitchQuotaGroup`: `any` / `active` / `gemini` / `claude`) trên toàn bộ 13 ngôn ngữ giao diện (#250, cảm ơn @Ceasers)
- `quota` Sửa lỗi đếm trùng do bật nảy/nhiễu trong `segDelta` khi ước tính hạn mức và gia cố cắt biên `cycleStartMs` (#253, cảm ơn @fanchengliu)
- `sidebar` Duy trì theo dõi tác vụ `/btw` chạy nền trong Nhóm đang chạy ở thanh bên với cơ chế kiểm tra trạng thái tiết lưu và hết hạn (#252, cảm ơn @Ceasers); giới hạn kiểm tra lượt chạy của Beta AI trong cuộc trò chuyện hiện tại để phiên chạy nền không khóa hội thoại nhàn rỗi hoặc mới tạo (PR #257, cảm ơn @nyt999sq)
- `ui` Bổ sung đường nền mảnh quanh toàn chu vi vòng sáng hạn mức của khung nhập liệu và tiết lưu tia sáng đang chạy xuống khoảng 20fps khi cửa sổ vẫn hiển thị nhưng mất tiêu điểm (#254, cảm ơn @axunhiro-source); khởi chạy lối tắt trực tiếp trên Windows với `windowsHide: false` (#256, cảm ơn @sfgawrgarf)
- `subagent` Bổ sung dự phòng Codex `models_cache.json` và mức suy luận `[desktop]` với TTL suy giảm 15 giây, cùng đồng bộ `phase` trực tiếp trong không gian làm việc Tác nhân phụ (PR #255, cảm ơn @nyt999sq)

### v2.20.0-beta.5

**Hiệu năng & Cải tiến Beta**
- `office` Loại bỏ các điểm nghẽn của xem trước Office ngoại tuyến: giới hạn xem trước và tìm kiếm XLSX trong 256 cột đầu tiên (tránh phình JSON 82 MB trên các trang tính thưa `XFD1000`), bổ sung bộ nhớ đệm DOCX đã xác thực giới hạn 30 giây nhằm loại bỏ việc đọc đĩa O(N^2) và băm lại SHA-256 qua từng phân đoạn, giải nén mục ZIP XLSX trong một lượt duy nhất, ngừng ghi lại bảng định kiểu 380 dòng ở mỗi nhịp 500 ms và thêm độ trễ tìm kiếm (debounce) 175 ms cho cả bản xem trước gốc lẫn Sidecar (#245, cảm ơn @GavinYeow123)
- `perf` Chọn lọc và gia cố các tối ưu an toàn từ PR #239 (cảm ơn @Hi-Jiajun): phân tích tăng dần `transcript.jsonl` theo độ lệch byte (bảo vệ đọc thiếu `fstatSync` + giới hạn bộ nhớ đệm 16 MiB) và quét tiêu đề theo khối đầu 64 KB; các phân vị TTFT `p50`/`p90`/`last`, tách biệt phát hiện bất thường cache theo bậc suy luận và làm mới `stateValueSig` của TTFT; sai phân CDP `'append'` tăng dần cho dịch quá trình suy nghĩ và dịch miễn phí có thứ tự 2 luồng; lưu đệm cài đặt proxy gắn dấu `ino`/`bigint`; bộ nhớ đệm âm `temperature` có phạm vi trong 30 phút, `prompt_cache_key` chính thức của `api.openai.com`, `maxTokens: 1024` suy luận cho dự đoán ý định và tắt suy nghĩ Gemini 2.5 Flash qua mức nỗ lực suy luận thống nhất `#228`
- Bao gồm toàn bộ tính năng ổn định và bản sửa lỗi từ `v2.19.6` (cột `TTFT TB` / `Avg TTFT` PR #234, đồng bộ đa thiết bị và nhóm hạn mức dùng chung gia đình dạng chọn tham gia #237, sửa lỗi `agy-node.cmd` và `conhost.exe` trên Windows PR #240 / #238, sửa lỗi backend/UI/i18n/tự động cho phép/proxy PR #241/#242/#243, độ tin cậy MCP tác nhân phụ và watchdog Codex #244/#247, khắc phục trình duyệt che khuất khung tác nhân phụ gắn cố định #248, giới hạn tìm kiếm bản ghi/LRU CSDL/không gian làm việc #245 và gia cố bảo mật CDP/SSH/chuyển hướng/trình khởi chạy #246)

### v2.20.0-beta.4

**Tính năng mới (Bản phát hành trước Beta)**
- `subagent` Nâng cấp mục `Mô hình thực thi` của tác nhân phụ thành bộ chọn 3 cột nhà cung cấp / mô hình / mức độ suy luận, hỗ trợ cấu hình mức độ suy luận cho mô hình nhà cung cấp tùy chỉnh trên cả bốn giao thức (OpenAI / Responses / Anthropic / Gemini), ưu tiên đọc siêu dữ liệu khả năng từ API và lọc các mức khả dụng theo họ mô hình khi thiếu siêu dữ liệu (#228, cảm ơn @huangjinbo)
- `browser` Bổ sung công tắc mặc định tắt `Xem trước HTML cục bộ trong trình duyệt tích hợp (Beta)` trong mục Tăng cường hội thoại và nhập liệu, cung cấp lối vào cạnh thanh địa chỉ trình duyệt tích hợp, trong menu chuột phải tệp `.html` và khi nhập đường dẫn cục bộ rồi nhấn Enter trên thanh địa chỉ, xem trước an toàn tệp HTML cục bộ và tài nguyên cùng thư mục qua tuyến loopback được bảo vệ bằng mã thông báo ngẫu nhiên 128-bit (#233, cảm ơn @meruchan0623)
- `stats` Bổ sung đường cong tỷ lệ trúng cache theo từng yêu cầu (0%–100%) cùng cặp chú giải chỉ số phía dưới cho biểu đồ đường tốc độ; tên mô hình dài không còn che số thứ tự và tự động quay về một đường duy nhất khi không có dữ liệu cache (PR #230, cảm ơn @qimengdunjia)
- `translate` Bổ sung tùy chọn `Ngôn ngữ đích` dùng chung (mặc định `Theo ngôn ngữ giao diện`) cho tính năng dịch quá trình suy nghĩ và tự động dịch tiêu đề cuộc trò chuyện mới, cho phép chọn riêng ngôn ngữ đích với bộ nhớ đệm tách biệt độc lập (PR #221, cảm ơn @Aegisir)
- `motion` Bổ sung trên macOS tùy chọn giới hạn `Tốc độ khung hình của hiệu ứng` (mặc định `Theo màn hình`, chọn 15 / 24 / 30 / 45 / 60 FPS) trong mục Hiệu ứng ánh sáng và chuyển động, đồng bộ tiết lưu hoạt ảnh trạng thái và quả cầu tiến độ 3D để giảm tải GPU trên màn hình tần số quét cao (PR #226, cảm ơn @F1yingWhite)

**Cải tiến & Tương thích**
- `chat` Tiếp nhận cải tiến từ PR #219: chuyển cơ chế tự động thu gọn khối suy nghĩ cuộc trò chuyện chính và thẻ MCP sang trình xử lý React `onClick` không nổi bọt, đồng thời tạm dừng quét khi có lớp nổi hiển thị đang mở; bổ sung tùy chọn phụ `Thời điểm thu gọn` bên dưới mục tự động thu gọn MCP (mặc định `Tự động thu gọn khi hoàn tất`, tùy chọn `Thu gọn ngay mặc định`, luôn bảo vệ thẻ đang chờ xác nhận, gặp lỗi hoặc được mở rộng thủ công; cảm ơn @soaringmz)
- `compat` Bỏ qua đồng nhất các nút `[data-agy-ext-root]` trong các MutationObserver và bộ quét DOM cốt lõi (`native-ui` / `native-beta-ai` / `native-i18n`, cùng `[translate="no"]` trong i18n) để các tiện ích đồng hành của cộng đồng cùng tồn tại an toàn (cảm ơn @holoiallo)
- Bao gồm toàn bộ thay đổi ổn định từ `v2.19.5` (tiếng Thái và 16 đơn vị tiền tệ toàn cầu PR #232, đồng bộ hạn mức nền thận trọng #231, cùng thống nhất kiểu chữ và độ đậm trang cài đặt #225)

### v2.20.0-beta.3

**Tính năng mới (Bản phát hành trước Beta)**
- `composer` Tự động chèn tham chiếu tệp gốc khi dán tệp cục bộ lớn hơn 20 MB từ trình quản lý tệp của hệ điều hành, hỗ trợ dán nhiều tệp kích thước hỗn hợp và giữ nguyên bản nháp đích khi chuyển cuộc trò chuyện trong lúc tải tệp đính kèm, đồng thời loại trừ khung bình luận diff và hiển thị thông báo lỗi mất kết nối (chuyển thể và gia cố từ PR #211, cảm ơn @MayIHaveK)
- `chat` Bổ sung hai công tắc mặc định tắt dưới mục Tăng cường hội thoại: `Tự động mở rộng khối suy nghĩ` (giữ các khối suy nghĩ trong cuộc trò chuyện chính mở cả khi đang tạo và sau khi hoàn tất, vẫn tôn trọng thao tác thu gọn thủ công) và `Tự động thu gọn thẻ công cụ MCP đã hoàn tất` (thu gọn các thẻ công cụ MCP gốc đã hoàn thành mà không đụng tới thẻ đang chạy, đang chờ phê duyệt, gặp lỗi hoặc được mở rộng thủ công; #218, cảm ơn @soaringmz)
- `sidebar` Bổ sung công tắc mặc định tắt `Hiển thị ngày tạo trong tiêu đề thanh bên` dưới mục Thanh bên & Bố cục, hiển thị tiền tố ngày `MM-DD` dạng số cố định độ rộng màu dịu cùng cỡ chữ trước tiêu đề, tự động ẩn tên dự án trùng lặp trên các dòng đã phân nhóm hoặc có phụ đề gốc và chỉ gắn tên dự án rút gọn cho các dòng chưa phân nhóm không có phụ đề gốc mà không sửa tiêu đề đã lưu (chuyển thể và tinh chỉnh từ PR #216, cảm ơn @xiaojinlucky)

**Sửa lỗi**
- Bao gồm toàn bộ bản sửa lỗi từ `v2.19.4` (cơ chế dự phòng xác minh trình kết xuất đang chạy kèm kiểm tra lại PID sau khi thăm dò khi `/health` hết thời gian chờ trên Windows PR #213, sửa lỗi cài đặt và bổ sung chẩn đoán kho thông tin xác thực trong chế độ PowerShell `ConstrainedLanguage` #210, cùng duy trì hoạt ảnh quả cầu tiến độ 3D khi hệ điều hành bật giảm chuyển động #215)

### v2.20.0-beta.2

**Tính năng mới (Bản phát hành trước Beta)**
- `analytics` Gắn nhãn nguồn ứng dụng máy tính (`App`) và `agy` CLI (`CLI`) trên các sự kiện sử dụng cục bộ, bộ nhớ đệm, SSH và đồng bộ; tự động hiển thị bộ lọc nguồn cùng huy hiệu dòng khi có bản ghi CLI, đồng thời bổ sung công tắc `Gộp mức sử dụng Antigravity CLI` dưới mục Thống kê & tiến độ (mặc định bật, tự tính lại mốc kiểm tra hạn mức khi chuyển đổi; #208, cảm ơn @zxc1518343069)
- `accounts` Bổ sung phương án dự phòng nhập mã ủy quyền OAuth thủ công trong hộp thoại Thêm tài khoản bằng chế độ mã ủy quyền của `authService` gốc, hỗ trợ dán trực tiếp mã hoặc URL callback và khôi phục trạng thái đăng nhập hiện hành khi hủy (#195, cảm ơn @xinjiajuan)
- `beta-ai` Bổ sung tính năng Nâng cấp câu lệnh trong ô nhập liệu dạng chọn tham gia (`Alt+Shift+E`, mặc định tắt) dưới mục Nâng cao (Beta) sử dụng các nhà cung cấp tùy chỉnh sẵn có kèm khôi phục bản nháp một chạm; gia cố bằng che thông tin nhạy cảm trước khi cắt ngắn trên mọi trường, công tắc lịch sử lượt hội thoại gần đây độc lập tắt mặc định, kiểm tra `.env*` không phân biệt hoa thường cùng liên kết tượng trưng có giới hạn và xử lý SSH fail-closed (chuyển thể và gia cố từ PR #196, cảm ơn @nyt999sq)
- `office-preview` Bổ sung tính năng Xem trước tài liệu Office (Beta) dạng chọn tham gia (mặc định tắt) dưới mục Tăng cường hội thoại để xem ngoại tuyến `.xlsx`, `.csv`, `.tsv` và `.docx` ngay trong thẻ tệp gốc và Sidecar (tìm kiếm trang tính, phân trang, mục lục, thu phóng và đính kèm đoạn trích); gia cố bằng làm sạch theo danh sách trắng trên tài liệu trơ ngoài màn hình trước khi gắn vào DOM, giới hạn kép tiêu đề ZIP và số byte giải nén thực tế cùng kiểm tra thư mục gốc không gian làm việc từ phía host (chuyển thể và gia cố từ PR #164, cảm ơn @we1jia)

**Sửa lỗi**
- Bao gồm toàn bộ bản sửa lỗi từ `v2.19.3` (`sync --disable` & tuần tự hóa bản chụp #180, theo dõi hạn mức mô hình chưa có giá #182, và `waitMs: 0`/`async: true` cùng bảo vệ khi lược bỏ `cwd` cho tác nhân phụ #183)

### v2.19.5

**Tính năng mới**
- `i18n` Bổ sung tiếng Thái (`ไทย`, ngôn ngữ giao diện thứ 13), bao phủ menu gốc, trang cài đặt, bộ đếm ngược và phát hiện bỏ qua dịch suy nghĩ (PR #232, cảm ơn @EEMEEMMEEx)
- `pricing` Mở rộng hiển thị tỷ giá trực tiếp lên 16 đơn vị tiền tệ phổ biến toàn cầu (`USD`, `CNY`, `HKD`, `TWD`, `EUR`, `GBP`, `JPY`, `KRW`, `THB`, `SGD`, `CAD`, `AUD`, `BRL`, `TRY`, `VND`, `RUB`), tự động định dạng không chữ số thập phân cho `JPY`/`KRW`/`VND` và tương thích ngược với bộ nhớ đệm `fx-rate.json` cũ (mở rộng dựa trên PR #232, cảm ơn @EEMEEMMEEx)

**Sửa lỗi**
- `quota` Siết chặt chính sách đồng bộ hạn mức nền: thăm dò định kỳ trong nền, đồng bộ sau mỗi lượt hội thoại và mở trang Tổng quan thông thường giờ chỉ đọc bộ nhớ đệm cục bộ của `language_server` phía máy khách, không tự động kích hoạt `forceRefresh: true` trong nền; dừng thăm dò nền khi tắt các hiển thị hạn mức và tự động đổi tài khoản đồng thời bảng đang đóng; bổ sung thời gian chờ 30 giây cho làm mới thủ công và 5 phút cho bước xác minh tự động đổi tài khoản khi cạn hạn mức (#231, cảm ơn @xCube007)
- `ui` Thống nhất hệ thống cỡ chữ, độ đậm và khoảng cách dòng giữa các hàng chính của trang cài đặt với tiêu đề ngăn con, nhãn thanh trượt và văn bản mô tả, tránh tình trạng nhãn mục con trông đậm hơn hàng cha hoặc bố cục chật chội trên macOS và các nền tảng khác (#225, cảm ơn @inkcoalw-arch)

### v2.19.4

**Sửa lỗi**
- `updates` Sửa lỗi hoàn tác nhầm khi cập nhật trong ứng dụng trên Windows nếu bước kiểm tra `/health` của sidecar ứng viên hết thời gian chờ: chuyển sang xác minh phiên bản trình kết xuất đang chạy, dấu vân tay gói và trạng thái sẵn sàng qua CDP loopback, đồng thời xác nhận cùng PID và danh tính của sidecar ứng viên vẫn hoạt động trước và sau khi kiểm tra (kế thừa từ PR #213 và bổ sung xác minh PID sau khi thăm dò, cảm ơn @xiaojinlucky)
- `windows` Sửa lỗi `install.ps1` / `uninstall.ps1` thất bại trong chế độ PowerShell `ConstrainedLanguage` bằng cách dùng `$env:APPDATA` và `node --version`, đồng thời bổ sung nhật ký chẩn đoán đã ẩn thông tin nhạy cảm cùng thông báo giao diện rõ ràng trong `credential-vault` khi `Add-Type` bị chính sách ConstrainedLanguage chặn (#210, cảm ơn @Ceasers)
- `progress` Giữ cho quả cầu tiến độ tác vụ 3D tiếp tục hoạt ảnh khi được bật ngay cả khi hệ điều hành đang bật chế độ giảm chuyển động (tương đồng với #174), đồng thời giữ nguyên cơ chế tự động tạm dừng khi cửa sổ mất tiêu điểm hoặc bị ẩn (#215, cảm ơn @Myoontyee)

### v2.19.3

**Sửa lỗi**
- `sync` Sửa lỗi `scripts/sync.mjs` vẫn chạy đồng bộ ngay lập tức khi truyền `set-dir --disable` hoặc `add-ssh --disable`; tuần tự hóa việc xuất bản chụp cục bộ trong bộ điều phối đồng bộ và kiểm tra lại cờ bật cùng phiên bản cấu hình trước khi xuất bản (#180, cảm ơn @csszyft)
- `quota` Ngừng loại bỏ các yêu cầu từ mô hình chưa có giá khỏi bộ đếm token, bộ đếm yêu cầu và mốc kiểm tra để các mô hình mới thêm không kích hoạt nhầm phát hiện chênh lệch từ xa; giữ ước tính token hoạt động trong khi tạm dừng ngoại suy USD cho đến khi có bảng giá (#182, cảm ơn @csszyft)
- `subagent` Hỗ trợ `waitMs: 0` và `async: true` trong `external_worker_run` để khởi chạy tức thì không chặn và kiểm tra trạng thái khi điều phối MCP tuần tự, đồng thời ngăn việc lược bỏ `cwd` tự quay về thư mục cài đặt plugin (#183, cảm ơn @GavinYeow123)

### v2.19.2

**Tính năng mới**
- `updates` Bổ sung kênh cập nhật kép "Ổn định (Stable)" / "Beta" trong **Cài đặt -> Giới thiệu** với so sánh phiên bản phát hành trước theo SemVer 2.0, cô lập bộ nhớ đệm theo từng kênh, không hạ phiên bản khi chuyển về Ổn định và huy hiệu Beta gọn nhẹ
- `progress` Bổ sung công tắc phụ "Hiển thị quả cầu trạng thái 3D" (`progressOrb`) bên dưới mục "Tiến độ tác vụ" để tắt canvas quả cầu 3D và dừng gọn vòng lặp hoạt ảnh mà không gây xô lệch bố cục (#205, cảm ơn @lkw0831)

**Sửa lỗi**
- `updates` Tự động dự phòng sang proxy hệ thống của hệ điều hành (Windows/macOS/Linux) khi proxy không cần TUN của Powertools và các biến môi trường proxy đều chưa được thiết lập, đồng thời tự động chuyển sang kết nối trực tiếp nếu không thể truy cập proxy hệ thống (#203, cảm ơn @notsoabstract)
- `sidebar` Sửa lỗi thẻ xem trước phản hồi khi di chuột trên thanh bên bị kẹt mở khi rời chuột trong vòng 150ms hoặc di chuyển qua phần tử không phải dòng hội thoại, bổ sung lớp kiểm tra ranh giới khi di chuyển con trỏ và cơ chế dọn dẹp thẻ mồ côi (#207, cảm ơn @Hibioru421)
- `sidebar` Sửa lỗi tùy chọn "Ẩn vòng xoay 4 chấm mặc định" không ẩn được vòng xoay của nhóm theo dõi và vòng xoay trên các dòng tác vụ con/tác nhân phụ đang chạy (#202, cảm ơn @foreverchen9)
- `host` Bổ sung dấu vân tay nội dung `bundleHash` cho cơ chế tiêm trực tiếp để các lần cài đặt ghi đè cùng phiên bản tự nạp lại giao diện ngay lập tức mà không cần khởi động lại

### v2.19.1

**Tính năng mới**
- `custom-css` Bổ sung trình chỉnh sửa CSS tùy chỉnh (`custom.css`) dạng chọn tham gia (mặc định tắt), lưu bền vững, nạp lại tức thì và kèm trình trợ giúp prompt AI (#184 / PR #187, cảm ơn `@csszyft`)
- `subagent` Bổ sung nút nổi "Trích dẫn" khi bôi đen văn bản kèm thẻ chip trích dẫn ở ô nhập tiếp theo, nhóm công cụ thu gọn gốc, bộ nhớ đệm chi tiết LRU 24 mục và nút xóa tác vụ đã hoàn thành (PR #185, cảm ơn `@csszyft`)
- `subagent` Bổ sung luồng SSE qua API trực tiếp cho cả 4 giao thức với thời gian chờ/thử lại theo tín hiệu nhịp tim (heartbeat) và nén ngữ cảnh tự động dựa trên danh mục cửa sổ ngữ cảnh theo mô hình (PR #185, cảm ơn `@csszyft`)
- `turn-meta` Hiển thị chi phí lượt `/compact` thủ công độc lập căn phải ngay dưới bong bóng người dùng và lọc bỏ các lần sinh trống, thất bại hoặc lỗi 429 để tránh làm lệch ước tính nén ngữ cảnh (PR #190, cảm ơn `@csszyft`)
- `updates` Bản địa hóa ghi chú phát hành trong **Cài đặt -> Giới thiệu** trên toàn bộ 12 ngôn ngữ từ `docs/README_<LANG>.md` với cơ chế dự phòng song ngữ và tải trì hoãn không chặn giao diện (PR #198, cảm ơn `@nhattuan612`)

**Sửa lỗi**
- `update` Tách rời bước xác thực gói liên phiên bản (`crossVersion`), hiển thị trực tiếp lỗi cập nhật thay vì treo ở trạng thái "Đang tải xuống...", bổ sung `update-worker.log` cùng cơ chế báo lỗi nhanh khi worker dừng đột ngột và thêm nút đóng cho biểu ngữ đang tải cập nhật (#177, #193, #197 / PR #191, cảm ơn `@jakero`)
- `subagent` Giới hạn chặt chẽ phần tổng quan tác nhân phụ Powertools bên phải và khung bên gắn cố định theo đúng hội thoại đang mở (tự động ẩn khi chuyển sang phiên trống kèm khôi phục theo từng hội thoại và nút chuyển nội tuyến "Hiện tại / Tất cả"), gia cố cơ chế gán phiên cha khi chạy song song, sửa lỗi cắt góc bong bóng người dùng và tràn ngang flex, đồng thời dùng biểu tượng SVG nội tuyến cho "Trích dẫn" và "Tìm kiếm web"
- `subagent` Sửa lỗi phát hiện tệp shim `codex.exe` toàn cục của npm trên Windows kèm gợi ý ACL cho Store MSIX (#176 / PR #186, cảm ơn `@GavinYeow123`), gỡ bỏ giới hạn `maxTokens` cố định kèm lớp bảo vệ tránh suy nghĩ rỗng (PR #178, cảm ơn `@csszyft`), giữ nguyên `thoughtSignature` của Gemini và `functionCall.id` gốc với gắn thẻ `syntheticId` tường minh (#181 / PR #194, cảm ơn `@BigApple12138`), và cho phép điểm cuối `http://` trực tiếp cho nhà cung cấp AI tùy chỉnh (#201)
- `ssh` & `translate` Khôi phục hàm xuất `reconnectSshWindow` bị thiếu trong `lib/native-client.js` (#170 / PR #171, cảm ơn `@qimengdunjia`), `useCache`/`kind: 'title'` trong `lib/translator.mjs` và đồng bộ cài đặt Sidecar (PR #175, cảm ơn `@everlst`)
- `accounts` Gia cố bảo mật khởi chạy lại trên Windows (kiểm tra Junction/reparse-point, xác thực biên nhận, khóa loại trừ `runSwitchExclusive`, phân biệt mã lỗi Win32 `1168`) và giữ lại bản nháp chưa gửi trong ô nhập liệu qua các lần khởi chạy lại khi đổi tài khoản mà không dùng VBScript (#188 / PR #189, cảm ơn `@csszyft`)
- `ui` & `i18n` Loại bỏ tiêu đề mục bị trùng trong Cài đặt Beta ("Dịch thuật" / "Hỗ trợ & Tác nhân"), sửa lỗi cắt xén do flex-shrink trong Cài đặt QuickPopover, sửa lỗi chồng lấn cột thời gian và mô hình trên bảng Request ở mọi ngôn ngữ (PR #199, cảm ơn `@jakero`) và bổ sung đầy đủ các bản dịch giao diện gốc còn thiếu trên cả 12 ngôn ngữ (PR #192, cảm ơn `@Assistest`)

### v2.19.0

**Tính năng mới**
- `overview` Bổ sung biểu đồ vòng tròn phân bổ mức dùng theo dự án/không gian làm việc và danh sách bản đồ nhiệt hoạt động 28 ô trong Tổng quan, hỗ trợ chuyển đổi theo Token, Request và Chi phí (PR #167, cảm ơn `@hankexu`)
- `ssh` Hỗ trợ sao lưu mã hóa thông tin đăng nhập đa tài khoản từ xa, chuyển tài khoản kèm kết nối lại và quy chiếu mức sử dụng theo khung yêu cầu trong cửa sổ Linux SSH (#170 / PR #171, cảm ơn `@qimengdunjia`)
- `sidebar` Bổ sung tùy chọn giữ hội thoại chưa đọc, thay đổi chiều cao danh sách bằng kéo thả hoặc bàn phím và xem trước phản hồi khi di chuột cho nhóm theo dõi "Đang chạy" ghim trên thanh bên (#165 / PR #172, cảm ơn `@FlowerOfFire`, `@openai0229`)
- `translate` Bổ sung tùy chọn tự động dịch tiêu đề hội thoại mới trong mục Nâng cao bằng lệnh đổi tên gốc cục bộ, không ghi đè tiêu đề cũ hoặc tiêu đề người dùng tự sửa (PR #175, cảm ơn `@everlst`)
- `auto-allow` Bổ sung tùy chọn tự động cho phép hộp thoại cấp quyền (mặc định tắt) trong Thống kê & Hội thoại với phạm vi tùy chỉnh và giới hạn chỉ dùng ở chế độ Turbo (PR #166, cảm ơn `@shusfun`)
- `windows` Bổ sung lối tắt khởi chạy trực tiếp một bước trên màn hình nền Windows trong cài đặt Proxy không cần TUN để áp dụng proxy và cổng gỡ lỗi ngay từ lần khởi động nguội mà không cần khởi động lại (#168, cảm ơn `@wuyi-levard`)
- `ui` Tinh chỉnh bố cục cửa sổ hẹp, hiệu ứng chuyển nội dung thẻ theo hướng, hiệu ứng đóng thẻ nổi đồng nhất và thanh lọc ghim cố định (PR #162, cảm ơn `@ChouChiu`)

**Sửa lỗi**
- `subagent` Đồng bộ khung tác nhân phụ gắn cố định theo phong cách gốc với thanh tiêu đề tối giản và cột căn giữa 680px, đồng thời bỏ thẻ "Tác nhân phụ" thừa trên thanh trên cùng
- `subagent` Sửa lỗi đo cửa sổ ngữ cảnh của tác nhân phụ bằng cách đọc trực tiếp `last_token_usage` và `model_context_window` từ rollout Codex và cộng dồn token bộ nhớ đệm tách rời của Anthropic
- `subagent` Ngăn tác nhân phụ ngoài chạy dài bị hủy ở giới hạn 3 phút của MCP nhờ chạy nền tách biệt, tiếp tục chờ bằng `waitOnly` và bộ giám sát ngắt quãng hoạt động
- `quota` Sửa lỗi ước lượng hạn mức thấp trên tài khoản mới đăng nhập đã tiêu hao trước đó bằng cách lưu bền cờ chênh lệch từ xa vượt quá 16 mốc kiểm tra, nới lỏng phát hiện mẫu đầu tiên và ưu tiên các đoạn tăng trưởng cục bộ đã xác thực
- `accounts` Ngăn các hàng trong cửa sổ nổi tài khoản ở thanh bên bị nén và chồng lấn khi lưu nhiều hơn 3 tài khoản (#173, cảm ơn `@onekuta`)
- `tooltip` Đảm bảo chú thích nổi ở thanh chân lượt luôn đóng khi con trỏ rời khỏi mục tiêu hoặc cửa sổ (#169, cảm ơn `@Hibioru421`)
- `motion` Vẫn phát các hiệu ứng viền sáng ô nhập liệu và thanh bên mà người dùng chủ động bật ngay cả khi hệ điều hành bật chế độ giảm chuyển động (#174, cảm ơn `@YttriumWillow`)
- `windows` Tự động vá `sidecar.json` đã cài sang đường dẫn `node.exe` cục bộ chỉ gồm ký tự ASCII khi tên người dùng chứa ký tự không phải ASCII làm lỗi `agy-node.cmd` của Antigravity (#138, cảm ơn `@xyjddd`)

**Hiệu năng**
- `motion` Tự động tạm dừng hiển thị viền sáng ô nhập liệu và quả cầu tiến độ 3D khi cửa sổ bị ẩn hoặc mất tiêu điểm (PR #162)
- `sidebar` Thu hẹp phạm vi theo dõi DOM cho tính năng xem trước phản hồi khi di chuột thay vì quan sát toàn bộ cây con `document.body`

### v2.18.0
- **Tác nhân phụ (Powertools) (Beta, mặc định tắt)**: Ủy quyền các tác vụ đọc/ghi mã nguồn, chạy kiểm thử và rà soát kho lưu trữ cục bộ qua MCP chính thức (`agy-powertools_external`) cùng Skill nạp dần cho OpenAI Codex cục bộ (tự động phát hiện `codex` CLI độc lập và tệp thực thi tích hợp của `Codex Desktop` trên Windows Store / macOS, tự lấy danh sách mô hình giữ nguyên chữ hoa/thường và mức độ suy luận theo từng mô hình) hoặc các nhà cung cấp tùy chỉnh 4 giao thức, với chi phí hook `PreInvocation` bằng không.
- **Khung bên gắn cố định gốc, thẻ và không gian làm việc toàn màn hình**: Bổ sung mục `Tác nhân phụ (Powertools)` gọn một dòng `32px` trong Tổng quan kèm vòng tròn ngữ cảnh và nhãn tên mô hình chính xác; nhấp vào sẽ mở khung gắn cố định tích hợp với thanh thẻ gốc của bảng phụ trợ hoặc mở rộng thành không gian làm việc toàn màn hình, tái sử dụng Markdown gốc, khối thu gọn và bong bóng người dùng để hiển thị quá trình suy nghĩ, lệnh gọi công cụ, thay đổi tệp `+X -Y`, cửa sổ nổi ngữ cảnh và tốc độ, nhắn tiếp nhiều lượt cùng lệnh sao chép tiếp quản Codex trên terminal.
- **Bộ công cụ không gian làm việc Direct-API nâng cấp và tìm kiếm web gốc theo nhà cung cấp**: Tác nhân phụ Direct-API hỗ trợ đọc tệp có số dòng, tìm kiếm glob/grep, thống kê diff chính xác theo dòng bằng LCS, chạy song song các công cụ chỉ đọc trong cùng một lượt, lưu bền vững trạng thái phiên nguyên tử theo từng bước và tìm kiếm web gốc trên OpenAI, OpenAI Responses, Anthropic và Gemini có tự động lưu đệm hạ cấp khi không hỗ trợ.

### v2.17.3
- **Tự động chuyển văn bản dán dài thành tệp đính kèm `.txt` gốc (closes #135)**: Bổ sung công tắc tùy chọn **Tự động đính kèm văn bản dán dài** (tắt mặc định) kèm ngưỡng kích hoạt tùy chỉnh (`1,000` / `2,000` / `4,000` / `8,000` ký tự) trong **Thống kê & Hội thoại -> Tăng cường hội thoại**; khi bật, các đoạn văn bản thuần dài dán vào ô nhập chính hoặc Subagent sẽ tự động chuyển thành tệp đính kèm gốc `pasted-N.txt` chỉ lưu trong thư mục riêng `.user_uploaded/` của từng hội thoại Antigravity (không làm bẩn không gian làm việc hay Git), kèm cơ chế tự động quay về dán gốc khi dung lượng >1 MB, đã có >=5 tệp đính kèm, dán ảnh/tệp hoặc ở cửa sổ SSH bị giới hạn, cùng khôi phục toàn bộ văn bản nếu xảy ra lỗi.
- **Đồng bộ mức sử dụng đa thiết bị tùy chọn và biểu đồ phân bổ thiết bị ở Tổng quan (gộp và gia cố PR #140, cảm ơn `@oxibys`)**: Bổ sung **Đồng bộ mức sử dụng đa thiết bị** (tắt mặc định) trong **Hệ thống**, hỗ trợ tổng hợp thống kê yêu cầu và chi phí từ nhiều thiết bị qua thư mục chia sẻ hoặc SSH (không bao giờ đồng bộ nội dung trò chuyện), đi kèm biểu đồ vòng **Phân bổ theo thiết bị** và bộ lọc thiết bị ở Tổng quan, nhãn thiết bị cho từng yêu cầu cùng công cụ dòng lệnh [scripts/sync.mjs](../scripts/sync.mjs); được gia cố với không I/O và không quét SSH khi tắt, `sync.status` bất đồng bộ không chặn tránh treo SMB/NAS, kiểm duyệt danh sách trắng JSON từ thiết bị khác và bảo vệ đường dẫn, tương thích `retryErrors` cùng nén ngữ cảnh `CHECKPOINT`, ghi tệp nguyên tử qua [atomic-fs.mjs](../lib/atomic-fs.mjs) và đồng bộ đủ 12 ngôn ngữ.
- **Tự động phát hiện proxy cục bộ bất đồng bộ một chạm (viết lại tinh gọn lấy cảm hứng từ PR #155, cảm ơn `@x1han`)**: Bổ sung mô-đun thuần bất đồng bộ gọn nhẹ [proxy-detect.mjs](../lib/proxy-detect.mjs), chỉ kích hoạt khi nhấn **Tự động phát hiện** trong **Tài khoản & Proxy -> Proxy mạng**, kiểm tra proxy hệ thống (đường dẫn đầy đủ `reg.exe` trên Windows, `scutil` trên macOS, chế độ thủ công `gsettings` trên Linux, máy chủ WSL2), biến môi trường và 6 cổng proxy phổ biến an toàn (loại trừ máy chủ phát triển `:8080`/`:8888`) với xác minh kết nối TLS+HTTPS thực tế để tránh nhận diện nhầm; bắt buộc xóa sạch `authDraft` mỗi khi chuyển sang ứng viên có `host:port` khác để ngăn rò rỉ thông tin xác thực giữa các proxy, và bản địa hóa đầy đủ 12 ngôn ngữ.

### v2.17.2
- **Sửa lỗi ngoại lệ chưa được xử lý trong dự đoán ý định làm sập tiến trình phụ và nâng cao tương thích với mô hình suy luận (closes #152)**: Sửa lỗi Promise bị từ chối phát sinh từ `.finally()` trong [intent-predictor.mjs](../lib/intent-predictor.mjs) khiến tiến trình phụ Node 24 bị sập khi hủy hoặc lỗi HTTP; nâng `maxTokens` từ `70` lên `256`, bỏ qua lưu đệm kết quả rỗng và tự động tách bỏ khối `<think>`/`<thought>`; cho phép lược bỏ `temperature` trong [ai-provider.mjs](../lib/ai-provider.mjs) kèm tự động thử lại một lần không có `temperature` khi gặp HTTP 400; đặt nút dịch thủ công của Dịch quá trình suy nghĩ ở đầu các khối suy nghĩ dài để không cần cuộn.
- **Thiết kế lại bảng Tiến độ tác vụ và phân tích trực tiếp danh sách `update_steps` gốc (closes #139)**: Phân tích `update_steps` từ `PLANNER_RESPONSE` trong [progress.mjs](../lib/progress.mjs) (hỗ trợ cả chuỗi JSON lẫn mảng, đủ 5 trạng thái bước, cùng tồn tại theo mốc thời gian mới nhất với `task.md` và duy trì danh sách chưa hoàn tất qua nhiều lượt); [native-panels.js](../lib/native-panels.js) giữ nguyên quả cầu hạt 3D tinh gọn không vòng ngoài, bổ sung thanh tiến độ dạng viên thuốc 20 chấm và biểu tượng danh sách đơn sắc theo giao diện gốc (chuyển bước chưa xong đang tạm dừng sang biểu tượng `pause` thay cho vòng xoay đứng yên), đồng thời thu gọn nhật ký công cụ gần đây vào mục bật/tắt `Công cụ N >` ở đáy khi có danh sách bước.
- **Theo dõi và tính phí cho yêu cầu nén ngữ cảnh `CHECKPOINT` (gộp và gia cố PR #161, cảm ơn `@csszyft`)**: Đưa các yêu cầu nén ngữ cảnh thực (`kind: 'compaction'`) vào tổng mức sử dụng, chi phí ước tính và ước lượng hạn mức trên [database.mjs](../lib/database.mjs), [analytics.mjs](../lib/analytics.mjs), [dashboard.mjs](../lib/dashboard.mjs) và [session-parser.mjs](../lib/session-parser.mjs), kèm đối chiếu enum mô hình chuẩn xác, dự phòng tất định theo lượt tạo trước đó, bảo vệ tốc độ giải mã `avgTps` khỏi bị kéo thấp bởi pha nạp trước, giữ đồng bộ chi phí và Token theo từng lượt, gắn nhãn `.pt-compaction-tag` cùng tooltip chi tiết đủ 12 ngôn ngữ.
- **Gia cố ghi tệp nguyên tử, tăng cường bảo mật và độ ổn định cho cập nhật, proxy và macOS**:
  - **Ghi tệp nguyên tử bằng tệp tạm duy nhất (closes #144)**: Bổ sung mô-đun dùng chung [atomic-fs.mjs](../lib/atomic-fs.mjs) (`${filePath}.${pid}.${uuid}.tmp`, tạo độc quyền `wx`, thử lại đổi tên trên Windows và dọn dẹp trong `finally`) trên toàn bộ 10 điểm ghi cài đặt và bộ nhớ đệm nhằm chấm dứt xung đột `ENOENT` khi nhiều tiến trình phụ chạy đồng thời.
  - **Xác thực fail-closed cho giao diện phụ trợ cục bộ (closes #146)**: Gia cố [sidecar-ui.mjs](../lib/sidecar-ui.mjs) để luôn trả về `401` cho `/api/*` khi thiếu hoặc trống `token` và chuyển sang so sánh hằng thời gian bằng `crypto.timingSafeEqual`.
  - **Dự phòng sang GitHub Web Releases khi proxy dùng chung bị giới hạn tốc độ (closes #151, gộp PR #153, cảm ơn `@BlankXP`)**: Tự động chuyển từ giới hạn HTTP 403/429 của GitHub API sang kênh GitHub Web Releases được kiểm duyệt nghiêm ngặt (kiểm tra nguồn gốc, chuyển hướng và giới hạn 4 KB cho `.sha256`, có hỗ trợ proxy), giữ lại ghi chú phát hành đã lưu đệm cho cùng phiên bản và bản địa hóa thông báo lỗi `RATE_LIMITED` trên toàn bộ giao diện.
  - **Sửa lỗi khóa chết bộ ngắt mạch tự động khởi động lại proxy (closes #141)**: Giữ lại `lastProxyAutoRelaunchAt` khi cổng gỡ lỗi sẵn sàng, bổ sung thời hạn tự giải tỏa TTL 30 phút, tự đặt lại khi thay đổi proxy hoặc khởi động lại thủ công và hiển thị cảnh báo bộ ngắt mạch trong Cài đặt.
  - **Sửa lỗi nhận diện nhầm gói Electron Helper trên macOS (closes #157, gộp và mở rộng PR #158, cảm ơn `@xiaozixiaobei`)**: Lọc bỏ `Antigravity Helper.app` và các gói bên trong `Contents/Frameworks` ở cả `resolveMacSourceApp` lẫn `resolveAntigravityExecutable`.
- **Hoàn thiện giao diện và mở rộng bản địa hóa 12 ngôn ngữ**:
  - **Bổ sung bản địa hóa tiếng Thổ Nhĩ Kỳ (`tr`), mở rộng lên 12 ngôn ngữ giao diện (gộp và hoàn thiện PR #142, cảm ơn `@brhnshn`)**: Đạt 100% đối chiếu trên toàn bộ 9 gói ngôn ngữ ngoài, thêm phát hiện dịch tiếng Thổ Nhĩ Kỳ, biên dịch lại [lib/calendar-vendor.js](../lib/calendar-vendor.js) có `tr`, bổ sung [docs/README_TR.md](README_TR.md) và cập nhật thanh chuyển ngôn ngữ trên toàn bộ 12 tệp README.
  - **Dịch nội tuyến tùy chọn cho tóm tắt bước/lệnh và nạp nóng i18n (gộp PR #143, closes #145, gộp PR #156; cảm ơn `@Hi-Jiajun`, `@oxibys`)**: Bổ sung công tắc phụ `betaActivityTranslate` (tắt mặc định) cùng kênh dịch theo lô không tốn tài nguyên khi tắt, bảo vệ thuộc tính bản gốc và giới hạn đồng thời AI; hoàn thiện bản dịch 12 ngôn ngữ cho Subagent, Swarm và thông báo nâng cấp gói; tự động nạp nóng `custom-i18n.json` mỗi 4 giây; và bản địa hóa các nhãn dự phòng tiếng Trung bị mã hóa cứng khi phân nhánh hội thoại.
  - **Vi tương tác cửa sổ nổi và sửa lỗi trạng thái**: Chọn lọc hai vi tương tác từ `PR #149` (cảm ơn `@zhangr930103`) — biểu đồ đường nhỏ đo thông lượng 14 yêu cầu gần nhất kèm vạch chữ thập khi di chuột trong Thống kê phiên, cùng liên kết làm nổi bật hai chiều giữa phân đoạn/chú giải và thanh chia hai màu cho bộ nhớ đệm đầu vào từng bước trong Chi tiết ngữ cảnh; chuyển thanh tiến độ của cửa sổ nổi **Hạn mức tài khoản** sang thanh thẳng bo góc 6px sắc nét hơn; tự động lưu lại các khoảng thời gian có sẵn vừa chọn ở Tổng quan làm mặc định (closes #160); đồng bộ **Side Question** và Subagent đang chạy vào hiệu ứng viền sáng thanh bên ngay cả sau khi lượt chính đã dừng (closes #150).

### v2.17.1
- **Chỉ báo hạn mức trong khung nhập hỗ trợ vòng tròn đồng tâm kép hiển thị đồng thời giới hạn 5 giờ và giới hạn tuần (closes #136, tiếp thu ý tưởng PR #137, cảm ơn `@CryingCamel`)**: Bổ sung tùy chọn `5 giờ + Tuần` trong **Cài đặt -> Thống kê & Hội thoại -> Chu kỳ hạn mức**, gộp cả hai hạn mức vào một nút thống nhất với biểu tượng SVG hai vòng đồng tâm `17x17` phong cách Apple (vòng ngoài = giới hạn 5 giờ, vòng trong = giới hạn tuần; hai vòng và cặp số `94% / 77%` tô màu ngữ nghĩa độc lập, nhấn vào mở duy nhất cửa sổ nổi **Hạn mức tài khoản**; tự động rút gọn về một vòng với mô hình một nhóm hạn mức, tương thích đầy đủ chế độ **Xám dịu**, **Chỉ hiện biểu tượng** và giao diện đáp ứng khi thu hẹp).
- **Sửa lỗi mất nút mở rộng Subagent lồng nhau khi bật thống kê Subagent và bổ sung tooltip hiển thị trọn vẹn tiêu đề khi di chuột (closes #132, tham khảo PR #134, cảm ơn `@PIGzyj233`)**: Giữ nguyên bố cục một dòng gọn gàng (`32px`) cho các hàng Subagent trong bảng Tổng quan, gắn nút proxy mở rộng an toàn với React ngay cùng hàng cho các nút cha lồng nhau (có dự phòng `expand_more` và theo dõi số lượng nút con theo thời gian thực), đồng thời gắn tooltip theo chủ đề của Powertools lên mọi tiêu đề Subagent để hiện đầy đủ tên không bị cắt khi di chuột sang trái.
- **Bổ sung thanh trượt điều chỉnh tốc độ liên tục cho Viền sáng chuyển động khi đang xử lý và Viền sáng cho hội thoại đang chạy ở thanh bên (closes #127)**: Thêm thanh trượt tốc độ liên tục `0.25x - 2.0x` trong **Hiệu ứng & Thanh bên** cho cả hai hiệu ứng (mặc định `1.0x`, bước nhảy `0.05x`, tương thích xuất và nhập cài đặt), hỗ trợ điều chỉnh mượt thời gian thực không làm đặt lại pha WebGL cùng bản xem trước đồng bộ trong Cài đặt.
- **Sửa lỗi trình cập nhật tích hợp rơi vào vòng lặp thử lại vô hạn khi có bản phát hành mới thay thế bộ nhớ đệm 12 giờ (closes #124)**: Khi `update.install` phát hiện phiên bản thay đổi, backend trả về siêu dữ liệu có cấu trúc `VERSION_CHANGED` và làm mới `update-check.json` ngay lập tức; trang **Giới thiệu**, thẻ nhắc nổi ở góc dưới phải và Aux Pane tự động đồng bộ sang phiên bản mới nhất, đồng thời bổ sung nút **Kiểm tra lại** khi cài đặt thất bại.
- **Sửa lỗi trình khởi chạy trực tiếp macOS không phản hồi và tình trạng đăng xuất khi tự động khởi động lại lúc khởi chạy lạnh (closes #126, closes #128, gộp PR #129, cảm ơn `@statertly-pixel`)**:
  - Lọc bỏ các tệp thực thi Electron Helper (`Antigravity Helper`) khỏi `RECORDED_NODE` / `nodePath` và tự động sửa chữa gói `.app` khởi chạy bị hỏng đã tạo trước đó khi nâng cấp (#126 / PR #129);
  - Bổ sung thời gian chờ ổn định khi khởi chạy lạnh (`missingPortPolls >= 2`) trước khi tự động khởi động lại trên macOS, đóng gọn tiến trình chính trước và đợi toàn bộ cây tiến trình `.app/Contents/` (bao gồm các Helper trong `Contents/Frameworks/` và `language_server`) thoát hoàn toàn rồi mới khởi chạy lại một phiên bản duy nhất (bỏ cờ `-n` ở `/usr/bin/open` và dọn sạch biến môi trường dư thừa trong `cleanGuiEnv`).
- **Bộ nhớ đệm sự kiện DB tăng dần lưu bền vững trên đĩa và tăng tốc mạnh RPC bảng điều khiển / hạn mức (gộp và gia cố PR #122, cảm ơn `@lnb-git`)**: Lưu bền vững các mục sự kiện tăng dần theo dấu vân tay `.db/-wal` vào `plugin_data/agy-powertools/db-events-cache.json`, tránh việc `dashboard` và `quota.observe` buộc quét lại toàn bộ SQLite không cần thiết; gia cố thêm kiểm tra tên tệp bộ nhớ đệm bằng biểu thức chính quy, kiểm duyệt và chuẩn hóa lược đồ sự kiện sau giải tuần tự cùng ghi đĩa ngay lập tức khi có `force: true`.
- **Bổ sung bản địa hóa tiếng Bồ Đào Nha Brazil (`pt-BR`), mở rộng lên 11 ngôn ngữ giao diện (gộp và hoàn thiện PR #123, cảm ơn `@weesrnp`)**: Hoàn tất 100% đối chiếu toàn bộ 724 mục `uiEntries` của `v2.17.1` cho `pt-BR`, tích hợp dịch và phát hiện bỏ qua tiếng Bồ Đào Nha trong [lib/translator.mjs](../lib/translator.mjs), biên dịch lại thành phần lịch [lib/calendar-vendor.js](../lib/calendar-vendor.js) có `ptBR`, bổ sung [docs/README_PT_BR.md](README_PT_BR.md) và cập nhật `Português (BR)` trên thanh chuyển ngôn ngữ của toàn bộ 11 tệp README.

### v2.17.0
- **Bổ sung nhóm Cài đặt thứ 6 «Nâng cao» (mọi tính năng AI thử nghiệm đều tắt theo mặc định, tải lười theo nhu cầu với 0 byte khi không dùng)**:
  - **Dịch quá trình suy nghĩ (Beta)**: Tích hợp sẵn **Google Dịch** (Google Translate) không cần đăng nhập (dự phòng 3 tầng `translateHtml` + `gtx` + Microsoft Edge qua kênh proxy riêng của plugin, dùng ngay không cần cấu hình), đồng thời hỗ trợ chuyển sang dịch trực tuyến (streaming) bằng mô hình AI tùy chỉnh. Chỉ áp dụng nghiêm ngặt trong khối suy nghĩ thu gọn, tự động che bảo vệ khối mã, mã nội tuyến, URL và định danh bằng trình giữ chỗ; hỗ trợ «Chỉ hiển thị bản dịch» hoặc «Song ngữ đối chiếu», tự động dịch lười theo khung nhìn hoặc «Nhấn để dịch», chuyển đổi tức thì «Bản gốc / Đã dịch» căn trái cho từng khối, tự động gộp bộ nhớ đệm toàn khối sau khi stream xong để mở lại không cần tải lại, và tự xóa bộ nhớ đệm cục bộ `0600` 7 ngày khi tắt công tắc.
  - **Dự đoán ý định trong ô nhập liệu (Beta)**: Tự động tạo gợi ý viết tiếp theo nhu cầu khi phản hồi hoàn tất và ô nhập chính đang trống; với hội thoại cũ đang rảnh chỉ kích hoạt khi chủ động nhấp hoặc dùng phím `Tab` để tiêu điểm vào ô nhập trống (duyệt lịch sử ở thanh bên không tốn API). Nếu chờ quá `160ms` sẽ luân phiên hiển thị nhẹ nhàng các thông điệp vui nhộn theo 10 ngôn ngữ ngay trong dòng, rồi thay placeholder gốc bằng chữ mờ xám nhạt kèm nhãn `Tab` tối giản (nhấn `Tab` chỉ chèn nội dung chứ không tự gửi; xóa trắng ô nhập sẽ khôi phục ngay gợi ý trong bộ nhớ của lượt hiện tại; gõ phím, dán, gõ bộ gõ IME hoặc nhấn `Esc` sẽ hủy ngay lập tức và ngắt yêu cầu đang chạy, hoàn toàn không lưu xuống ổ đĩa).
  - **«Nhà cung cấp tùy chỉnh» đa giao thức và «Chọn model» thống nhất**: Nâng cấp kênh [proxy.mjs](../lib/proxy.mjs) hỗ trợ POST, JSON và streaming SSE; quản lý nhiều nhà cung cấp độc lập trong tệp cục bộ `0600` riêng biệt `ai-providers.json` (tách khỏi chức năng xuất và nhập cài đặt). Hộp thoại «Thêm nhà cung cấp» / «Chỉnh sửa nhà cung cấp» tái sử dụng bộ chọn phân đoạn của trang Bảng giá để chuyển đổi 4 giao thức **Tương thích OpenAI**, **OpenAI Responses**, **Tương thích Anthropic**, **Tương thích Gemini**, kèm nút con mắt ẩn/hiện khóa API, lấy danh sách mô hình một chạm có ô lọc và chọn nhiều cùng kiểm tra kết nối; bên dưới thống nhất gán **Mô hình mặc định**, **Mô hình dịch suy nghĩ** và **Mô hình dự đoán ý định**.
- **Tinh giản chỉ báo thanh nhập liệu và cửa sổ nổi Hạn mức tài khoản thanh tiến độ gợn sóng MD3 Expressive (closes #115, closes #116)**:
  - Trong **Thống kê & Hội thoại** bổ sung **Kiểu chỉ báo thanh nhập liệu** (`Màu ngữ nghĩa` / `Xám dịu`) và **Chỉ hiện biểu tượng** (ẩn các con số nội tuyến theo phong cách thanh đáy tối giản như Codex, nhấn để mở chi tiết đầy đủ cho cả ô nhập chính lẫn Subagent), cùng tùy chọn màu **Đơn sắc** cho **Vòng sáng Quota quanh khung nhập liệu**.
  - Thêm **Chỉ báo hạn mức trong khung nhập** tùy chọn (tắt mặc định) kèm bộ chọn **Chu kỳ hạn mức** độc lập (`Tự động (mức thấp hơn)` / `Giới hạn 5 giờ` / `Giới hạn tuần`) theo dõi nhóm hạn mức của mô hình đang dùng; nhấn vào sẽ mở cửa sổ nổi **Hạn mức tài khoản** `268px` thiết kế mới, dùng thanh tiến độ gợn sóng **Material 3 Expressive** (đường hoạt động hình sin, khoảng ngắt 4px, đường nền thẳng và chấm cuối) cùng phân cấp cỡ chữ nhóm rõ ràng.
- **Ghim bảng Tổng quan trong cửa sổ hẹp (closes #114)**: Thêm tùy chọn **Ghim Tổng quan trong cửa sổ hẹp** (tắt mặc định) trong nhóm đổi tên thành **Hiệu ứng & Thanh bên**, cùng nút đinh ghim đơn sắc ngay trên tiêu đề Tổng quan (nét viền khi chưa ghim, tô đặc khi đã ghim), giúp giữ bảng Tổng quan bên phải cố định khi cửa sổ thu hẹp mà vẫn tôn trọng thao tác thu gọn thủ công.
- **Đồng bộ và hoàn thiện trải nghiệm Cài đặt cùng Tổng quan nhanh**:
  - **Tổng quan nhanh trên thanh tiêu đề** và trang quản lý ghi nhớ bền vững thẻ và nhóm Cài đặt truy cập lần cuối qua các lần đóng mở lại hoặc chuyển hội thoại;
  - Nhóm Cài đặt thứ hai đổi tên thành **Hiệu ứng & Thanh bên**, đồng thời chuẩn hóa các nhóm nút tùy chọn không đều (công cụ, chế độ hiển thị và kích hoạt dịch, kiểu chỉ báo, tông vòng sáng, kiểu dải sáng thanh bên) thành danh sách thả xuống gọn gàng;
  - Bản địa hóa đầy đủ toàn bộ điều khiển mới và 10 thông điệp chờ tải sang đủ 10 ngôn ngữ giao diện kèm bộ kiểm thử tự động toàn diện.

### v2.16.14
- **Sửa lỗi hồi quy chuyển đổi tài khoản trên Windows báo `process-list-unavailable` và bỏ qua bước khôi phục thông tin đăng nhập (closes #120)**: Viết lại `listWindowsCredentialWriters()` trong [relaunch-worker.mjs](../scripts/relaunch-worker.mjs) để tránh hết thời gian chờ do quét không giới hạn `tasklist /FI USERNAME`, bằng cách chạy trước lệnh toàn phần tốc độ cao `tasklist /FO CSV /NH`, bỏ qua `PID 0` (`System Idle Process`) không khớp, và chỉ truy vấn thu hẹp theo từng cặp `IMAGENAME + USERNAME` trùng khớp (có hỗ trợ thông báo không tìm thấy bản địa hóa) khi còn tiến trình ghi thông tin đăng nhập.
- **Sửa lỗi khởi động lại kèm Proxy trên WSL2 và vòng lặp sai lệch trạng thái `not-applied` (closes #113)**: Luôn sao chép `relaunch-worker.mjs` sang thư mục `%TEMP%` của Windows cùng `cwd` tương ứng (tránh treo đường dẫn 9P UNC vượt quá timeout ACK 6 giây), chuyển tiếp và kiểm duyệt danh sách cho phép cho `--wsl-distro=<distro>`, đồng thời trong [relaunch-worker.mjs](../scripts/relaunch-worker.mjs) truyền một chiều và tự động dọn dẹp các biến môi trường proxy, `AGY_POWERTOOLS_PROXY_SPEC` cùng `GODEBUG` qua các mục `WSLENV` `/u` đối với tác vụ WSL2.
- **Ưu tiên phát hiện runtime Node 22.5+ hỗ trợ `node:sqlite` trên máy chủ SSH từ xa (gộp PR #117, cảm ơn `@dubhe`)**: Cập nhật [ssh-remote.mjs](../lib/ssh-remote.mjs) để dò qua `nvm`, `fnm`, `mise`, `asdf`, `volta` và `~/.antigravity-hub-server/bin/agy-node` nhằm chọn phiên bản Node cao nhất hỗ trợ `node:sqlite`, bổ sung lọc khớp neo theo phân đoạn phiên bản và đảm bảo an toàn với `set -e`.

### v2.16.13
- **Chuyển đổi tiền tệ CNY sang tỷ giá thực tự động cập nhật ngầm (dự phòng cố định `6.7`, không có giao diện chỉnh tỷ giá)**: Bổ sung `createExchangeRateStore` trong [pricing.mjs](../lib/pricing.mjs) tự động lấy tỷ giá USD sang CNY công khai miễn phí qua `createProxyFetcher()` (nguồn chính `open.er-api.com`, nguồn dự phòng `api.frankfurter.app`, lưu đệm cục bộ 24 giờ, dự phòng ngầm `6.7` khi ngoại tuyến) đồng thời gỡ bỏ ô nhập tỷ giá thủ công và ghi chú tỷ giá tham khảo khỏi Cài đặt và Bảng giá.
- **Sửa lỗi thiếu thống kê cuối mỗi lượt trả lời và nút phân nhánh `...` trên Antigravity 2.35.2 (closes #111)**: Bổ sung hàm trợ giúp chuyên trách `findResponseActionRow()` duyệt ngược các phần tử cha trong một lượt vượt qua `[data-turn-content]` / `worked-for-collapsible`, gỡ lớp bọc tooltip đơn nút và nhận diện dự phòng theo tầng qua thuộc tính, ký tự biểu tượng, tooltip liên kết và siêu dữ liệu React fiber, đồng thời khôi phục bộ nhớ đệm `responseDoneCache`.
- **Giữ nguyên độ rộng popover Mở nhanh Overview nhờ không gian trống bên trái trên cửa sổ hẹp (closes #110, gộp PR #109, cảm ơn `@qimengdunjia`)**: Thay thế mức co cố định `64vw` của `.pt-qp-pop` bằng giá trị đo động `--pt-qp-max-w` nhằm giữ bố cục rộng hai cột trên dải kích thước cửa sổ `960px–1468px` và tự dọn dẹp thuộc tính khi đóng, tắt hoặc gỡ bỏ.
- **Bổ sung bản địa hóa tiếng Việt (`vi`) và tài liệu `docs/README_VI.md` (gộp PR #112, cảm ơn `@nhattuan612`)**: Mở rộng Powertools lên 10 ngôn ngữ hiển thị với đủ 623 mục `uiEntries` đồng bộ từ `v2.16.12`+, chuẩn hóa khớp biểu thức chính quy `Worked for` / `Đã xử lý` và gắn liên kết chuyển ngôn ngữ `Tiếng Việt` trên toàn bộ 10 tệp README.

### v2.16.12
- **Thiết kế lại giao diện Cài đặt theo danh mục kèm tìm kiếm trực tiếp xuyên suốt**: Tổ chức lại trang Cài đặt thành 5 danh mục phân đoạn phía trên (**Chung**, **Viền sáng & Thanh bên**, **Thống kê & Hội thoại**, **Tài khoản & Proxy**, **Hệ thống**) cùng thanh tìm kiếm trực tiếp; lồng 4 tùy chọn phụ (ẩn vòng xoay 4 chấm, chu kỳ vòng sáng Quota, nhấn thời lượng để mở rộng tool, tự động ghim dự án kéo thả) vào ngăn kéo của mục cha, loại bỏ 3 dòng cấu hình trùng lặp trong khi vẫn giữ nguyên dữ liệu đã lưu, gộp Xuất / Nhập / Đặt lại thành một hàng gọn gàng và giữ thẻ Giới thiệu luôn hiển thị ở cuối trang.
- **Thêm 2 kiểu viền sáng thanh bên mới: Xung sáng bên trong và Hào quang bên ngoài**: Sử dụng viền động siêu mảnh 1px kết hợp 3 quầng sáng chuyển động và nhịp thở lệch pha, dải chuyển sắc mượt cho các bảng màu đa sắc, hào quang ngoài gọn gàng không bị cắt viền, khung xem trước cố định không giật layout, bản địa hóa đầy đủ và tinh chỉnh tương phản sáng/tối trong khi vẫn giữ **Quét đáy** làm mặc định.
- **Hỗ trợ khởi chạy trực tiếp một bước trên macOS (closes #87, closes #101, gộp PR #105, cảm ơn `@puyialeng233-spec`)**: Bổ sung bộ khởi chạy cấu hình trực tiếp [launch-macos.mjs](../scripts/launch-macos.mjs) cùng các nút dành riêng cho macOS trong Cài đặt (**Tạo biểu tượng khởi chạy**, **Hiển thị trong Finder**, **Xóa biểu tượng khởi chạy**, **Sao chép lệnh khởi chạy**) quản lý gói ứng dụng nhẹ `LSUIElement` `~/Applications/Antigravity (Powertools).app` với đồng bộ biểu tượng `.icns` và dọn dẹp `lsregister -f/-u` tự động.
- **Thêm tùy chọn đơn vị Token, hiển thị tiền tệ CNY với tỷ giá tự động cập nhật ngầm và định dạng thời lượng theo giờ**:
  - Bổ sung **Đơn vị Token** (`K / M / B` quốc tế tự đổi sang `B` từ 1 tỷ trở lên, hoặc `Wan / Yi` tiếng Trung) trên Tổng quan, Yêu cầu, Cửa sổ Context, Thống kê phiên, Subagent và chân phản hồi;
  - Bổ sung **Đơn vị tiền tệ hiển thị** (`USD $` / `CNY ¥`) đồng bộ toàn bộ Tổng quan, Bảng giá, Yêu cầu, thống kê phiên và chân phản hồi, với tỷ giá USD sang CNY được tự động làm mới ngầm (lưu đệm cục bộ 24 giờ và dự phòng ngoại tuyến);
  - Tự động chuyển các thời lượng `>= 1 giờ` sang định dạng giờ/phút/giây (`21h 53m 18s`) trong Thống kê phiên và Subagent, đồng thời định dạng `h:mm:ss` trong đồng hồ Tiến độ tác vụ.
- **Cải thiện chi tiết giao diện và tương tác**: Khắc phục lỗi tự mở tooltip của Subagent đầu tiên khi nhấn vòng tròn Context (chỉ kích hoạt khi focus bằng bàn phím `:focus-visible`) và giới hạn vùng hover đúng tên Subagent; gỡ tooltip thừa trên quả cầu và tiêu đề Tiến độ tác vụ; loại bỏ dòng Cache window không còn dùng trong Thống kê phiên; thay chữ `stop` bị vỡ trên nút Dừng xem trước bằng biểu tượng SVG sắc nét.
- **Tăng cường độ ổn định backend và bảo mật (chọn lọc PR #102, PR #103, PR #105, PR #106, cảm ơn `@puyialeng233-spec`)**:
  - Thiết lập rõ `NODE_USE_ENV_PROXY: "0"` trong `sidecar.json` và worker cập nhật để cách ly biến môi trường proxy kế thừa từ hệ điều hành;
  - Nhận diện `language_server_windows_*.exe` và `agy.exe` kèm kiểm tra `tasklist` an toàn (fail-closed), giữ nguyên `ANTIGRAVITY_USER_DATA_DIR` tùy chỉnh, kiểm tra email thông tin đăng nhập fail-closed bằng `.NET JavaScriptSerializer` và siết chặt cơ chế gán Quota đa tài khoản cùng khóa chống chuyển đổi đồng thời;
  - Bổ sung giai đoạn `submitting`, `requestId` đơn điệu và `lastUpdateActionAt` trong `sidecar-ui.mjs` để loại bỏ tranh chấp poll khi cập nhật;
  - Neo chặt đường dẫn gốc bằng `realpathSync.native` chống `TOCTOU` và kiểm tra `assertOwnedPath` trên mọi đường dẫn dọn dẹp/mở khóa trong [lifecycle.mjs](../lib/lifecycle.mjs) và [update-manager.mjs](../lib/update-manager.mjs).

<details>
<summary>Xem các phiên bản trước (v2.16.7 - v2.16.11)</summary>

### v2.16.11
- **Sửa lỗi crash sidecar khi dùng Proxy SOCKS5 và tăng độ ổn định khi khởi động lại kèm Proxy (#93, #64)**: Bỏ `NODE_USE_ENV_PROXY`, chuyển `lib/pricing.mjs` sang `createProxyFetcher()`, nâng timeout ACK trên Windows lên 6 giây và giữ cooldown chặn relaunch qua các chu kỳ poll.
- **Sửa lỗi lẫn thông tin đăng nhập đa tài khoản và giải mã tiền tố Keyring macOS (#97, #95)**: Thêm `refreshHash` và kiểm tra chống ghi đè chéo, xử lý dọn dẹp `language_server.exe` trước khi khôi phục thông tin đăng nhập, kiểm tra đối chiếu `fromLsAddress` và giải mã tiền tố `go-keyring-base64:` trên macOS.
- **Hỗ trợ NTFS junction `.gemini` trên Windows và sửa kẹt banner cài đặt trên Aux Pane (#96, #100)**: Cho phép symlink/junction ở thư mục gốc trong `assertOwnedPath` nhưng vẫn chặn symlink lồng bên trong, hỗ trợ fallback copy `EXDEV` khác phân vùng.
- **Sửa độ đậm font tùy chỉnh không đều và lệch `font-variation-settings` trên `body`**: Dùng thang biến `--agy-fw-*` đồng bộ trong `lib/native-ui.js`.
- **Sửa lỗi hỏng bộ nhớ Node 24 trên Windows khi quét shortcut `.lnk`**: Thay bằng bộ quét byte không cấp phát (`containsFoldedBytes`) trong `lib/launcher.mjs`.
- **Nâng giới hạn mục `custom-i18n.json` lên 2000 ký tự và gộp 3 PR cộng đồng (#94, PR #98, PR #86, PR #83)**.

### v2.16.10
- **Sửa lỗi HTTPS tunnel bỏ qua Proxy khi kiểm tra cập nhật (PR #92, #90)**.
- **Sửa nhấp nháy cửa sổ gõ tiếng (IME) trên Windows trong các lượt gọi tool dài (#89)**.
- **Thêm Xuất / Nhập cài đặt cá nhân dạng JSON (#88)**: Loại bỏ thông tin xác thực trong URL Proxy và tách riêng các khóa bí mật/đa tài khoản cục bộ.

### v2.16.9
- **Thay thế bộ khởi động lại PowerShell/`.lnk` trên Windows bằng static Node.js worker (`scripts/relaunch-worker.mjs`)** để loại bỏ cảnh báo nhầm từ AV/EDR doanh nghiệp.
- **Sửa giá trị đỉnh tốc độ (`peakTps`) bị thổi phồng** do luồng tool-call ngắn hoặc buffer flush cuối lượt.

### v2.16.8
- **Chuyển tệp kéo thả quá dung lượng (> 20 MB) thành tham chiếu tệp gốc (#46)**.
- **Giới hạn phạm vi dịch menu hiển thị ở thanh bên trong ngữ cảnh menu (PR #82)** để không làm biến dạng tên dự án, hội thoại hoặc khối code.

### v2.16.7
- **Hỗ trợ đa ngôn ngữ nguyên bản (gồm PR #80 tiếng Pháp)** với kiến trúc tải gói ngôn ngữ theo yêu cầu (`lib/locales/`), tự nhận diện ngôn ngữ hệ điều hành và ghi đè qua `custom-i18n.json`.

</details>

Xem toàn bộ lịch sử phiên bản đầy đủ tại [README_EN.md](../README_EN.md#changelog).

---

## Giấy phép & liên kết

- **Giấy phép**: [MIT License](../LICENSE) (lịch chọn khoảng ngày tùy biến từ HextaUI dùng `react-day-picker` và `date-fns`; xem [lib/vendor/NOTICE.txt](../lib/vendor/NOTICE.txt))
- **Báo lỗi**: [GitHub Issues](https://github.com/WhiteBr1ck/agy-powertools/issues) (vui lòng ghi rõ hệ điều hành, phiên bản Antigravity và phiên bản plugin)
- **Cộng đồng**: [LINUX DO](https://linux.do/)
