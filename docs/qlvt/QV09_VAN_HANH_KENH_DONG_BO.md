# QV-09 · Vận hành kênh đồng bộ QLVT (VT-05)

Ngày: 08/12/2026 · Cấp: M (cấu hình IIS production, quyền CSDL) · Trạng thái: phần chuẩn bị XONG, **chưa áp lên production**.

Người dùng chốt ngày 08/12/2026 (qua bộ câu hỏi trên điện thoại):
1. **Tiện ích trên máy cán bộ:** coi như đạt bằng các lần đồng bộ thật đã có.
2. **IIS:** chỉ giới hạn kích thước. Không cài mô-đun chặn theo IP.
3. **Vai trò CSDL riêng:** chỉ viết thiết kế, chưa làm.

## 1. Tiện ích trên máy cán bộ — ĐẠT (theo quyết định người dùng)

Đọc CSDL thật ngày 08/12/2026, giao dịch `read only`, không in tên hay CCCD. Kết quả VERIFIED:

| Kênh | Gói | Bản tiện ích/Excel | Số lần | Thời gian (lucNhan) | Trạng thái |
|---|---|---|---|---|---|
| TOKEN (Excel) | `QLVT_SYNC_v2` | `DB_VBA_v1_20261202` | 1 | 02/12 | CHO_DUYET |
| PHIEN (tiện ích) | `QLVT_SYNC_v3` | `EXT_v2_20261202` | 2 | 03/12 | CHO_DUYET |
| PHIEN (tiện ích) | `QLVT_SYNC_v3` | `EXT_v3_20261203` | 9 | 03/12–08/12 | CHO_DUYET |
| PHIEN | (gói không hợp lệ) | — | 1 | 03/12 | BI_TU_CHOI |

- Tất cả các lần do **một** tài khoản thuộc `PHONG_QL_VT` gửi.
- Có 1 token còn hiệu lực.
- Chưa lần nào được duyệt: `qlvt_phien_hien_hanh` có 0 dòng, nên trang QLVT chưa công bố số nào. Duyệt là việc nghiệp vụ của lãnh đạo phòng (C3), ngoài phạm vi QV-09.

Muốn mở cho cán bộ khác thì làm theo §14 "Việc 2" của `docs/qlvt/QLVT_BAO_CAO_TU_DONG_THIET_KE.md`: cấp token, nạp tiện ích đã giải nén, mã tiện ích `mkkllbgoadnbgmeianjbhcniaahdbnhb`.

## 2. Giới hạn kích thước tại IIS

**Hiện trạng (VERIFIED 08/12/2026, đọc `C:\inetpub\ql-htkt\web.config` và `Get-WindowsFeature`):**
- Site `QL-HTKT` (id 3) làm reverse proxy sang `localhost:3001`. Cả site dùng một giới hạn chung `maxAllowedContentLength = 52428800` (50 MB).
- `Web-Filtering` đã cài. `Web-IP-Security` (Dynamic IP Restrictions) chưa cài.
- Tệp `web.config` này không nằm trong kho mã và AutoDeploy không ghi đè nó. Không tìm thấy chuỗi `ReverseProxy-HTKT` trong kho.

**Mã ứng dụng đã tự giới hạn (VERIFIED từ mã):**
- **Gói số tổng hợp:** `GIOI_HAN.bytes` = 2 MB (`lib/qlvt/dong-bo.ts:42`).
- **Danh sách giấy:** `GIOI_HAN_DS.bytes` = 12 MB (`lib/qlvt/danh-sach.ts:45`).
- **Cách kiểm:** kiểm `content-length` trước, rồi đếm byte khi đọc luồng (`docBody`), vượt thì trả 413.
- **Tần suất:** tối đa 10 lần mỗi giờ cho mỗi người, vượt thì 429 (`nhan-goi.ts:117`, `danh-sach-may-chu.ts:140`).
- **Các API JSON khác** dưới `/api/qlvt` (token, duyệt, hiệu chỉnh, tập huấn, bảng tổng hợp) trước đây đọc bằng `req.json()` (`docDoiTuong`), **không có trần byte**. Riêng `POST /api/qlvt/tap-huan/[id]` còn đọc body TRƯỚC khi xác thực, vì quyền phụ thuộc `thaoTac` (Codex #3, VERIFIED).
- **Đã sửa (QV-09, chưa commit):**
  - `docDoiTuong` chuyển sang `lib/qlvt/doc-doi-tuong.ts`, có trần **3 MiB** đếm khi đọc luồng (chặn cả body chunked) và kiểm `content-length` trước. Vượt trần thì route trả 400 như body hỏng.
  - Route tập huấn `[id]` gọi `xacThucApi` trước khi đọc body.
  - Test `lib/qlvt/doc-doi-tuong.test.ts` 5/5; `npm test` 528/528; ESLint sạch; kiểm kiểu 3 tệp: 0 lỗi.

**Đề xuất áp:** script `tools/qlvt/iis/gioi-han-iis-qv09.ps1` (thuần ASCII) thêm 2 thẻ `<location>` vào `web.config` của site.

| Đường dẫn | Ngưỡng IIS | Lý do |
|---|---|---|
| `api/qlvt` (mọi API con) | 3 MiB (3.145.728) | Gói số tổng hợp tối đa 2 MiB. Các API JSON khác: mã nay tự chặn ở 3 MiB. Theo mã, tập huấn nhập một học viên mỗi yêu cầu, còn hiệu chỉnh hàng loạt gửi bộ lọc chứ không gửi danh sách bản ghi. Chưa đo payload hợp lệ lớn nhất của từng thao tác (UNKNOWN) |
| `api/qlvt/danh-sach` | 13 MB (13.631.488) | Danh sách giấy tối đa 12 MB; thực tế ~16.000 giấy, khoảng 3–4 MB |

- Đường dẫn ngoài `/api/qlvt` giữ nguyên 50 MB.
- IIS từ chối bằng **404 substatus 13**, không phải 413. Trong khoảng giữa ngưỡng mã và ngưỡng IIS, mã ứng dụng vẫn trả 413 như trước. Trang "Lấy số từ QLVT" (`components/qlvt/lay-tu-qlvt.tsx`) đọc JSON bằng `.catch(() => ({}))`, nên trang lỗi HTML của IIS hiện thành "bị từ chối — lỗi 404" (VERIFIED từ mã). Phía Excel (WinHTTP) chưa kiểm (UNKNOWN), nhưng gói tối đa 2 MB, thấp hơn ngưỡng IIS. Ngưỡng IIS cho hai luồng nhận gói cao hơn ngưỡng của mã, nên gói được mã chấp nhận sẽ không bị IIS chặn. Với các API khác, ngưỡng IIS bằng trần của mã.
- **Không chặn theo IP:** cả Sở đi ra một IP chung, chặn theo IP dễ khoá nhầm mọi người. Tần suất đã giới hạn theo từng người trong mã.

**Cách chạy** (mức HIGH, cần người dùng duyệt riêng; nên chạy ngoài giờ):
```
powershell -NoProfile -ExecutionPolicy Bypass -File tools\qlvt\iis\gioi-han-iis-qv09.ps1 -Viec XemTruoc
powershell -NoProfile -ExecutionPolicy Bypass -File tools\qlvt\iis\gioi-han-iis-qv09.ps1 -Viec Ap
powershell -NoProfile -ExecutionPolicy Bypass -File tools\qlvt\iis\gioi-han-iis-qv09.ps1 -Viec Thu -KyVong SauAp
```
- **Sao lưu trước khi ghi:** lệnh `Ap` sao lưu vào `C:\Backup_QLHTKT\iis\web.config.<thời điểm đến mili giây>-<mã ngẫu nhiên>.bak` và kiểm băm của bản sao lưu.
- **Ghi an toàn:** ghi qua tệp tạm, đọc lại được mới thay tệp thật. Nếu `web.config` đã đổi kể từ lúc đọc (so băm) thì dừng. Giữ đúng BOM và khai báo của tệp gốc; khai báo encoding khác UTF-8 thì từ chối.
- **Kiểm sau khi áp:** in cấu hình hiệu lực IIS cho `/api/qlvt`, `/api/qlvt/danh-sach`, `/api/qlvt/dong-bo`, `/api/khac`.
- **Không áp chồng:** đã có `<location>` cùng đường dẫn thì từ chối.
- Sửa `web.config` khiến IIS nạp lại cấu hình của site. Với site chỉ làm proxy, việc này không khởi động lại Node/PM2 (INFERRED; Node chạy dưới PM2, không phải tiến trình con của IIS).

**Hoàn tác:** chạy `-Viec HoanTac`.
- Lệnh này chỉ gỡ khi cả 2 thẻ **giống hệt từng ký tự** bản script tạo **và** có dấu nhận `<!-- QV-09 ... -->` ngay trước. Thẻ thiếu một trong hai điều kiện thì dừng, không gỡ gì, để người gỡ tay. Đã thử: thẻ thêm thuộc tính thì bị từ chối, tệp không đổi.
- Có thể chép lại bản `.bak` thay cho lệnh trên.

**Đã thử:**
- **Trên bản chép `web.config` thật ở scratchpad (VERIFIED):**
  - `Ap` rồi `HoanTac` trả lại **đúng từng byte** so với bản gốc (đã sửa hai lỗi: BOM UTF-8 và khai báo `utf-8`).
  - Áp lần hai bị từ chối.
  - Thẻ có thêm thuộc tính thì hoàn tác từ chối, tệp không đổi.
  - `web.config` thật không đổi (so băm).
- **Mốc trên site thật trước khi áp** — `-Viec Thu -KyVong TruocAp` (VERIFIED): **ĐẠT 8/8**.
  - Mỗi phản hồi phải nhận diện được là JSON `{"error":…}` của route hoặc trang 404 của Next; phản hồi lạ hay lỗi curl tính là FAIL (Codex #1).
  - Ca thử: vượt ngưỡng 1 byte và đúng ngưỡng tới `dong-bo`; vượt ngưỡng tới `token`, `tap-huan`, `/API/QLVT/DONG-BO` (chữ hoa); `danh-sach/phien?syncId=…` vượt 13 MiB và đúng 13 MiB; một đường dẫn ngoài `/api/qlvt`. Tất cả đều tới Node (401, hoặc 404 của Next — route tập huấn chưa có trên production).
  - Gửi chunked 13 MiB+1 tới `dong-bo` và `danh-sach/phien` (chỉ ghi nhận): Node trả 401.
  - Không ghi dữ liệu, vì route kiểm token/phiên trước khi làm gì khác.
- **NOT_RUN:**
  - `-Viec Ap` trên site thật và `-Thu -KyVong SauAp`.
  - IIS có đếm thân chunked theo ngưỡng hay không: chưa biết. Nếu không đếm, mã vẫn chặn khi đọc luồng (2/12/3 MiB).
  - Đo payload hợp lệ lớn nhất của từng API.
  - Một lượt đồng bộ thật sau khi áp: lượt nhận thường ngày kế tiếp sẽ cho biết.

**Ngữ nghĩa IIS (theo tài liệu Microsoft mà Codex dẫn; chưa thử trên site):**
- Request Filtering chạy trước rule URL Rewrite cấp site (giai đoạn `BeginRequest`) và xét theo URL gốc.
- `<location>` con ghi đè thẻ cha.
- Query string không dùng để chọn `<location>`.
- So khớp đường dẫn của IIS không phân biệt chữ hoa, nên `/API/QLVT` cũng bị chặn. Ca này có trong bộ thử `SauAp`.

## 3. Vai trò CSDL ít quyền (PROPOSED — người dùng chọn chỉ thiết kế)

**Hiện trạng (VERIFIED 08/12/2026, đọc chỉ-đọc):**
- Ứng dụng nối CSDL `ql_htkt` bằng `postgres` (`rolsuper = true`).
- Ngoài các vai trò hệ thống còn có `sxd_dev`, `sxd_user` (đăng nhập được, không phải superuser) và `anon`, `authenticated`, `service_role` (không đăng nhập được). Chưa rõ mục đích của chúng (UNKNOWN).

**Vì sao chỉ tách riêng kênh đồng bộ thì lợi ích nhỏ:**
- **Vẫn dùng chung kết nối chính:** route nhận cần kết nối này để xác thực (`users`, `to_chuc`, phiên đăng nhập), ghi `audit_logs` và đọc `qlvt_token`. Kết nối thứ hai chỉ thu hẹp phần ghi bảng `qlvt_*`.
- **Rủi ro chèn SQL vốn đã thấp:** truy vấn dùng tham số hoá của Prisma (`$queryRaw` dạng template), không ghép chuỗi.
- **Biến giao dịch không phải hàng rào:** các "hàng rào" của migration 061–065 dựa trên biến giao dịch (`qlvt.ls_dang_ghi`, `qlvt.ls_dang_xoa`…), mà biến này **mọi vai trò đều đặt được** bằng `set_config`. Tách vai trò không làm chúng thành hàng rào thật.

**Đề xuất cho TOÀN hệ thống** (việc riêng, cấp L, cần duyệt từng bước; đã bổ sung theo Codex #7, #8):
0. **Kiểm kê trước** (chỉ đọc, trên bản sao):
   - chủ sở hữu của từng bảng, hàm, sequence, schema;
   - ACL hiện có (kể cả quyền của `PUBLIC` trên schema `public` và trên hàm);
   - vai trò nào là thành viên của vai trò nào;
   - default privileges;
   - thao tác mà runtime (Prisma, `$queryRaw`) và migration (AutoDeploy) thực sự dùng.
   Tạo vai trò mới **không** tự chuyển quyền sở hữu đối tượng cũ: phải có bước `ALTER ... OWNER` riêng.
1. Tạo vai trò chủ sở hữu `htkt_owner` (sở hữu đối tượng, chạy migration) và vai trò chạy ứng dụng `htkt_app` (`NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS`).
2. **Ma trận quyền theo từng bảng × thao tác**, gồm:
   - `CONNECT`, `USAGE` trên schema;
   - SELECT/INSERT/UPDATE/DELETE trên bảng nghiệp vụ;
   - quyền sequence chỉ nơi runtime gọi trực tiếp;
   - `TEMP` (kiểm quyền thực tế, không dựa vào mặc định);
   - `ALTER DEFAULT PRIVILEGES` cho đối tượng mới.
   Bảng bằng chứng (`audit_logs`, nhật ký đồng bộ, `qlvt_ls_*`, kết quả tập huấn) mà cần "chỉ ghi qua hàm" thì `htkt_app` **không** có INSERT/UPDATE/DELETE trực tiếp, chỉ có `EXECUTE` hàm ghi.
3. **Hàm ghi nhạy cảm** là `SECURITY DEFINER`, do `htkt_owner` sở hữu:
   - nằm trong schema tin cậy, `SET search_path` cố định;
   - `REVOKE CREATE ON SCHEMA public FROM PUBLIC`;
   - `REVOKE EXECUTE ... FROM PUBLIC`, cấp `EXECUTE` chọn lọc;
   - lưu ý: trong hàm definer `current_user` là chủ hàm, `session_user` vẫn là tài khoản kết nối; không suy ra người dùng ứng dụng từ đó, người dùng ứng dụng truyền qua tham số và được kiểm bằng mã.
   Chỉ ở bước này "chỉ ghi qua hàm" mới thành hàng rào thật, khác với biến phiên hiện nay.
4. Chạy toàn bộ bộ thử bản sao (`thu-060`, `thu-065`, `thu-tap-huan-may-chu`, route VT-05) và `npm test` bằng `htkt_app` trên `ql_htkt_thu051`, kể cả luồng ít dùng và một lần nâng cấp migration bằng `htkt_owner`. Liệt kê quyền còn thiếu; advisory lock không cần quyền riêng.
5. Đổi `DATABASE_URL` sang `htkt_app` (HIGH: đổi quyền + khởi động lại PM2). Hoàn tác bằng cách trả lại URL cũ, khởi động lại.

**Rủi ro:**
- Thiếu quyền lộ ra lúc chạy, ở luồng ít dùng → cần bộ thử phủ rộng.
- Hai worker PM2 phải đổi cùng lúc.
- Mật khẩu vai trò mới chỉ nằm trong `.env`, không ghi vào tài liệu hay log.

## 4. Phản biện Codex (1 vòng, cấp M) và kiểm chứng

| # | Phát hiện | Mức | Kiểm chứng | Xử lý |
|---|---|---|---|---|
| 1 | Phép thử gọi mọi phản hồi không phải 404.13 là "Node", có thể PASS sai | HIGH | Đúng (đọc script) | Phân loại dương tính NODE / IIS_CHAN; còn lại và lỗi curl → FAIL; kiểm `$LASTEXITCODE` |
| 2 | Hoàn tác có thể xoá thẻ người khác viết cùng hình dạng | HIGH | Đúng | Chỉ gỡ khi giống hệt mẫu + có dấu nhận; kiểm hết rồi mới gỡ; thử ca bị từ chối |
| 3 | `docDoiTuong` không có trần byte; route tập huấn `[id]` đọc body trước xác thực; chunked chưa chứng minh | HIGH | Đúng (đọc route dòng 79–89) | Trần 3 MiB đếm theo luồng + test 5/5; xác thực đăng nhập trước khi đọc body; chunked IIS: NOT_RUN |
| 4 | Thử xoá mọi `qv09-*` trong TEMP, tên tệp cố định | HIGH | Đúng | Thư mục tạm riêng mỗi lượt, dọn trong `finally` |
| 5 | Thiếu ca biên ±1, query, chữ hoa; thân rỗng không chứng minh nghiệp vụ | MEDIUM | Đúng | Thêm ca đúng ngưỡng, `?syncId=`, `/API/QLVT`, `tap-huan`; nghiệp vụ thật: lượt đồng bộ sau khi áp (NOT_RUN) |
| 6 | Căn cứ 3 MiB và "không bao giờ chạm" chưa đủ | MEDIUM | Đúng (tập huấn nhập 1 học viên/yêu cầu) | Sửa mô tả, ghi UNKNOWN phần chưa đo |
| 7 | Thiết kế definer: INSERT trực tiếp mâu thuẫn; `current_user` trong definer; `PUBLIC` | MEDIUM | Đúng | Sửa §3 bước 2–3 |
| 8 | Thiếu kiểm kê owner/ACL/sequence/default privileges | MEDIUM | Đúng | Thêm bước 0 ở §3 |
| 9 | Ghi XML: thay đổi đồng thời, BOM/encoding khác, tên sao lưu trùng, chưa kiểm cấu hình hiệu lực | MEDIUM | Đúng | So băm trước khi thay; giữ BOM; từ chối encoding khác UTF-8; tên sao lưu đến mili giây + mã ngẫu nhiên, kiểm băm; in cấu hình hiệu lực sau khi áp/hoàn tác |

Codex không thấy lỗi cụ thể ở `switch`/`exit`, ở splatting `$them` rỗng hay ở `--resolve` (chưa tái hiện).

## 5. Còn lại
- **HIGH, chờ duyệt:** áp giới hạn IIS (`-Viec Ap`) rồi chạy `-Viec Thu -KyVong SauAp`.
- **Việc riêng, chưa lên lịch:** vai trò CSDL ít quyền toàn hệ thống (§3).
- **Ngoài phạm vi:** duyệt lần đồng bộ đầu tiên để trang QLVT công bố số (lãnh đạo phòng).
