# VT-10 — Trang "Kết quả từng lần đồng bộ QLVT"

Ngày: 04/12/2026. Trạng thái: đã viết mã, chạy thử trên bản sao và dựng trên CSDL thật ở chế độ chỉ đọc. Đã commit (git log "VT-10"). Không cần migration.

## 1. Yêu cầu và lựa chọn của người dùng

Người dùng (04/12/2026) yêu cầu tự review kết quả đồng bộ và làm giao diện đẹp, đúng và đủ số lượng của mỗi lần tải về.
Kết quả phải được lưu lại, có siêu liên kết để mọi người trong phòng xem và tổng hợp.

Người dùng chọn (AskUserQuestion):
- **Phạm vi:** làm lại trang Lịch sử thành bảng kết quả từng lần. Không làm trang so sánh 2 lần.
- **Số chính thức:** giữ nguyên quy tắc. Các trang Số liệu, Tổng hợp, Danh sách chỉ hiện lần ĐANG CÔNG BỐ. Trang trống thì có liên kết dẫn tới kết quả từng lần.
  - Luồng công bố có sẵn (`lib/qlvt/nhan-goi.ts`, kiểm lại 04/12/2026): lần đầu phải được lãnh đạo duyệt. Về sau, lần không biến động bất thường tự công bố; lần biến động lớn thì chờ duyệt.
- **Excel:** không lưu tệp. Khi bấm thì dựng lại từ CSDL bằng route VT-09.

## 2. Review số liệu thật (đọc `ql_htkt` chỉ đọc, 04/12/2026)

- Có 10 lần đồng bộ: #4 bị từ chối (phiên bản VBA lạ), còn lại đều CHỜ DUYỆT. Chưa lần nào được công bố, nên mọi lần đều bị ghi "lần đầu tiên, cần duyệt".
- Danh sách giấy (#6–#10) khớp số tổng hợp. Số PH từng mã đúng bằng `PH_<mã>_HL`, không lệch dòng nào.
- So với #9, lần #10 có thêm 1 phù hiệu hợp đồng. Các loại giấy khác không đổi.
- Thiếu dữ liệu ngay trên QLVT:
  - 5 PH không có số. Danh sách 5 giấy đã báo người dùng.
  - 8 PH không có MST/tên đơn vị.
  - 3.006/6.228 giấy liên vận không có tổ chức (đã biết từ lần thăm dò 02/12).
  - 3.301 giấy liên vận đã quá ngày hết hạn nhưng QLVT vẫn ghi còn hiệu lực.
- Không có ngày hết hạn:
  - 26/26 GP quốc tế và 526/534 GPKD. Tệp VBA ghi các giấy này là "Không thời hạn", tức cùng cách hiểu.

## 3. Trang

Đường dẫn: `/dashboard/phong-ql-vt/so-lieu-qlvt/lich-su`.
- **Ai xem được:** cả Phòng QLVT, lãnh đạo Sở, quản trị.
- **Dải trạng thái:**
  - Chưa có lần công bố: báo rõ và dẫn tới lần chờ mới nhất để duyệt.
  - Đã có lần công bố: ghi lần đang công bố và số lần đang chờ.
- **Thẻ "Lần mới nhất":** lần mới nhất không bị từ chối và có số.
  - 6 chỉ số: phù hiệu, GPKD, GP quốc tế, liên vận, xe, đơn vị. Mỗi chỉ số kèm chênh lệch so với lần trước.
  - Cảnh báo khi nhận danh sách.
  - Nút: xem chi tiết (và duyệt), tải sổ Excel gốc, tải theo số đã hiệu chỉnh.
- **Bảng "Các lần đồng bộ":** ghi tổng số lần, phân trang 50 lần mỗi trang (`?trang=`). Số lần chờ duyệt đếm trên toàn bảng.
  - Mỗi lần một dòng, ghi đủ 6 chỉ số và chênh lệch, kèm "so với #…".
  - Cột trạng thái, cột liên kết tải sổ, cột ghi chú (cảnh báo danh sách, lý do từ chối, người duyệt).
- **Ma trận "Phù hiệu theo loại qua các lần":** 10 lần có số gần nhất. Ô nào có số thay đổi thì được tô màu.
- **Lịch sử lần được công bố:** có liên kết tới từng lần.

### Cách cộng (giống trang Số liệu QLVT, `lib/qlvt/ket-qua-lan.ts`)

- **Phù hiệu** = tổng `PH_<mã>_HL` của mọi mã, gồm cả biển hiệu xe du lịch. Số này khớp số dòng PH của danh sách.
- **QT, LV** = tổng `TH_QT_*`, `TH_LV_*` (đủ 4 lĩnh vực). Gói cũ không có các mã này thì hiện "—".
  - KHÔNG lấy `LV_HL` thay: `LV_HL` chỉ là liên vận Việt–Lào (bằng `TH_LV_LAO`, đã kiểm CSDL thật). `QT_HL` không có ở lần nào.
- **Tổng:** chỉ tính khi có đủ mọi mã thành phần. Thiếu mã thì hiện "—".
- **Chênh lệch:** so với lần HỢP LỆ liền trước theo số thứ tự. Bỏ qua lần bị từ chối và lần không có số.
  - Mốc của dòng cũ nhất trên trang được truy vấn riêng từ CSDL.

### Tải Excel

- Liên kết chỉ hiện khi người xem có quyền `coTheXem` và lần đó còn danh sách giấy chưa bị dọn.
- Bản "đã hiệu chỉnh" chỉ có cho lần đang công bố hoặc lần chờ duyệt (ràng buộc của VT-09).

## 4. Kiểm chứng (04/12/2026)

- Unit test `ket-qua-lan.test.ts` 2/2 (gồm ca Codex #3, #4); `npm test` 452/452.
- Kiểm kiểu giới hạn 6 tệp: 0 lỗi. ESLint: 0 lỗi.
- Smoke trên bản sao `ql_htkt_thu051`, qua trang thật: 30/30.
  - Trang trống; lần chờ duyệt; số khớp gói.
  - Liên kết tải; phòng khác bị chặn.
  - Liên kết trên trang trống Tổng hợp/Danh sách.
  - Sau duyệt: lần 2 so với lần 1; lần cũ không còn bản hiệu chỉnh.
  - Phân trang: trang ngoài phạm vi, tham số lạ.
- Dựng trang trên CSDL thật, kết nối `default_transaction_read_only=on`: 381 ms.
  - #10 = 9.457 PH (+1), 534 GPKD, 26 QT, 6.228 LV, 9.403 xe (+1), 926 đơn vị.
  - Khớp truy vấn đối chiếu ở §2.
  - #1 (gói cũ): QT, LV, xe ghi "—".
  - #5 so với #3, bỏ qua #4 bị từ chối.
- Review sau commit (04/12/2026):
  - Đối chiếu chéo lần #10 trên CSDL thật (chỉ đọc): 17/17 khớp. Số trang = số TrangChu của sổ Excel VT-09 = số dòng từng sheet = đếm SQL; 11 mã PH khớp; xe có PH 9.403 = số biển số khác nhau.
  - Xem bằng trình duyệt: dựng trang từ số thật kèm CSS Tailwind của dự án thành HTML tĩnh, xem ở khổ điện thoại, máy tính bảng, 1366px và giao diện tối.
  - Lỗi tìm thấy và đã sửa: trên điện thoại bảng có 2 thanh cuộn ngang lồng nhau, do `min-w-[960px]` chồng lên quy tắc cuộn bảng của `globals.css`. Đã bỏ `min-w`.
- NOT_RUN:
  - Trình duyệt trên ứng dụng chạy thật (cần triển khai). Bản xem ở trên là HTML tĩnh, không có thanh bên và đầu trang của ứng dụng.
  - Trường hợp lần bị từ chối trong smoke, vì API trả 422 và không tạo dòng nào. Trường hợp này mới được unit test kiểm.

## 5. Codex phản biện 1 vòng (04/12/2026) — kiểm chứng và sửa

| # | Phát hiện | Mức Codex | Kiểm chứng | Đã sửa |
|---|---|---|---|---|
| 1 | Lời giải thích "chỉ hiện số sau khi lãnh đạo duyệt" sai: lần không biến động bất thường tự công bố | HIGH | Đúng (đọc `nhan-goi.ts`: `trangThai = OK` thì tự đặt con trỏ công bố). Đây là thiết kế có sẵn, không phải lỗi VT-10 | Sửa lời giải thích trên trang, chú thích mã, tài liệu. KHÔNG đổi luồng duyệt (người dùng chọn giữ nguyên) |
| 2 | Giới hạn 300 dòng mà ghi "Tất cả"; lần cũ ngoài 100 không xem được | HIGH (thực tế thấp: hiện có 10 lần) | Đúng | Phân trang 50 lần/trang, ghi tổng số lần, đếm lần chờ trên toàn bảng |
| 3 | Mốc so sánh lấy trong tập đã lọc; `LV_HL` (gói cũ) khác phạm vi với tổng `TH_LV_*` | MEDIUM | Đúng. CSDL thật cho thấy `LV_HL` = `TH_LV_LAO`; bản cũ hiện #2 "6.218 +31" so với #1 | Truy vấn mốc từ CSDL; bỏ dự phòng `LV_HL`/`QT_HL`; hiện "so với #…" |
| 4 | Tổng thiếu mã thành phần vẫn hiện như tổng đủ | MEDIUM | Đúng về mã (CSDL thật: mọi lần đủ 11 mã PH, các lần v3 đủ 4+4 mã) | Thiếu mã thì hiện "—"; có unit test |
| 5 | Nhãn "Phương tiện (biển số khác nhau)" quá rộng; chưa cài 062 vẫn ghi "không kèm danh sách" | LOW | Đúng | Đổi nhãn thành "Xe có phù hiệu/biển hiệu còn hiệu lực"; chưa cài 062 thì hiện "—" |

Codex cũng xác nhận: quyền không bị mở rộng (route Excel tự kiểm quyền và ràng buộc `hc=1`); hai mảng `ANY` đều truyền tham số.
`ghiChuDuyet` là văn bản tự do và trang cũ cũng đã hiện cho cả phòng, nên không đổi.
