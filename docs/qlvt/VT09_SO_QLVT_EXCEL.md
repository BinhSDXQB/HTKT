# VT-09 — Tải "Sổ QLVT" Excel nhiều sheet theo từng lần đồng bộ

Ngày: 04/12/2026. Trạng thái: đã viết mã, Codex 1 vòng, chạy thử trên bản sao; commit 4ff7aaf. Không cần migration.
Liên kết tải sổ cũng có trên trang "Kết quả từng lần" (VT-10, `VT10_KET_QUA_TUNG_LAN.md`).

## 1. Yêu cầu

Người dùng (04/12/2026): trang lần đồng bộ chỉ có bảng chỉ tiêu, cần tải về "dạng từng sheet giống file Phuhieu_VBA_toiuu"
(`G:\My Drive\QLVT\20261119_API\Phuhieu_VBA_toiuu.xlsm`, 25 sheet).

Người dùng chọn:
- **Sheet:** sheet dữ liệu + tổng hợp, làm được ngay từ dữ liệu web đã có. Không làm đủ 25 sheet.
- **Lần tải:** mọi lần còn danh sách giấy, kể cả lần chờ duyệt, để lãnh đạo phòng đối chiếu trước khi duyệt. Tệp ghi rõ trạng thái duyệt.

## 2. Tệp tải về

Nút "Tải sổ Excel (từng sheet)" nằm trên trang `lich-su/[id]`. Có 2 lựa chọn: số QLVT gốc, hoặc theo số đã hiệu chỉnh (`?hc=1`, cần 063).

| Sheet | Nội dung | So với tệp VBA |
|---|---|---|
| TrangChu | trạng thái duyệt, chế độ gốc/hiệu chỉnh, số liệu chính, mục lục có liên kết | không có khối "công việc hằng ngày" (nút VBA) |
| Phuhieu | mọi phù hiệu + biển hiệu còn hiệu lực; trùng BKS, trùng số PH, cảnh báo hết hạn (≤ 60 ngày / quá hạn), cảnh báo đơn vị không thấy GPKD cùng MST; thêm MST, loại đơn vị, khu vực | không có cột "Cơ quan cấp phép" |
| GPKD | số xe theo MST, trùng số, trùng tên, cảnh báo hết hạn | không có cơ quan cấp, người điều hành |
| GPVTQT | như tệp VBA, thêm loại đơn vị, khu vực | không có lần cấp |
| GP_Lienvan | như tệp VBA | không có lần cấp, tuyến hoạt động |
| Bienhieu | mã DL (cũng nằm trong Phuhieu, như tệp VBA) | — |
| Tonghop | I. số phù hiệu theo loại cho từng đơn vị (gộp theo MST, thiếu MST thì theo tên); II. GP liên vận theo tổ chức | thêm cột "Số xe (BKS khác nhau)", MST |
| GPKD_PhuongTien | mỗi GPKD: số PH, số xe, các cách ghi tên, kết luận SÀNG LỌC + mức độ | ghép theo MST/tên trùng, không ghép gần đúng như `gpkd_phuongtien.py` |
| So_DongBo | các chỉ tiêu trong gói đồng bộ, giống bảng trên trang | — |

Không có trong tệp, vì web chưa lấy từ QLVT: Đơn vị KDVT, NguoiDHVT (có số CMND/CCCD), TB_Khaithactuyen, các sheet kiểm tra (Sosanh, KT_MST, KiemTra…).
Muốn có các sheet này thì phải sửa tiện ích để lấy thêm dữ liệu. Việc này để sau; riêng NguoiDHVT cần quyết định riêng về che số.

## 3. Quy tắc

- **Hiệu chỉnh:** `?hc=1` chỉ cho lần đang công bố hoặc lần chờ duyệt (409 với lần khác). Lý do: hiệu chỉnh là trạng thái hiện tại, không có lịch sử theo lần.
- **Đọc nhất quán:** trạng thái lần, 4 loại giấy và chỉ tiêu đọc trong MỘT giao dịch REPEATABLE READ. Số dòng gốc từng loại phải khớp số đã nhận (409 nếu lệch). Giới hạn 60.000 tính trên dòng thực xuất.
- **Quyền:** chỉ `coTheXem` (Phòng QLVT, lãnh đạo Sở, quản trị) được tải. Mỗi lần tải ghi `auditLog` QLVT_XUAT_SO (lần, hc, trạng thái, số dòng). Không ghi được nhật ký thì không xuất (503).
- **Ngoại lệ:**
  - Lần chỉ có số, không có danh sách → 404.
  - Danh sách đã dọn → 410.
  - Quá 60.000 giấy → 413.
  - Mỗi tiến trình chỉ dựng một tệp một lúc (429), dùng khoá chung với xuất danh sách (`lib/qlvt/khoa-xuat.ts`).
- **Kết luận GPKD không có xe chỉ là sàng lọc:** không viết "đề nghị thu hồi". Mức CAO ghi "cần xác minh trước khi đề xuất thu hồi".
- **MST bị che không dùng để ghép:** MST dạng CMND/CCCD đã bị tiện ích che (`***`), nên ghép theo tên và hạ xuống mức TRUNG BÌNH.

## 4. Mã

- Hàm thuần: `app/lib/qlvt/so-qlvt.ts` (test: `so-qlvt.test.ts`, 5 test).
- Route: `app/app/api/qlvt/dong-bo/[id]/xuat/route.ts`.
- Nút: `app/app/dashboard/phong-ql-vt/so-lieu-qlvt/lich-su/[id]/page.tsx`.
- Tệp mẫu dựng từ dữ liệu giả của smoke: `docs/qlvt/mau/So-QLVT_mau_du-lieu-gia.xlsx`.

## 5. Kiểm chứng (04/12/2026)

- `npm test` 450/450 (7 test `so-qlvt`); kiểm kiểu giới hạn 6 tệp: 0 lỗi; ESLint: 0 lỗi.
- Smoke trên bản sao `ql_htkt_thu051` qua route và trang thật: 48/48. Thời gian với 2.230 PH giả: khoảng 1,1–1,3 giây.
- Phép thử "danh sách thiếu dòng" không dựng được: CSDL chỉ cho xoá dòng `qlvt_ds_giay` trong giao dịch đánh dấu dọn. Vì vậy REPEATABLE READ là đủ; phép kiểm số dòng là lớp phòng thủ thêm.
- NOT_RUN: dữ liệu thật (khoảng 9.400 PH và 6.200 liên vận); trình duyệt thật.

## 6. Codex phản biện 1 vòng (cấp M, 04/12/2026) — kiểm chứng và sửa

| # | Phát hiện | Mức Codex | Kiểm chứng | Đã sửa |
|---|---|---|---|---|
| 1 | Đọc 4 loại giấy ngoài giao dịch, việc dọn danh sách cũ có thể xoá giữa chừng → sổ thiếu giấy mà vẫn 200 | HIGH | Đúng (đọc `danh-sach-may-chu.ts`: dọn trong lúc nhận gói mới) | Một giao dịch REPEATABLE READ + kiểm số dòng từng loại |
| 2 | `hc=1` lên lần cũ đưa hiệu chỉnh/bổ sung hiện tại vào ảnh chụp cũ | HIGH | Đúng (`sqlNguon` lấy mọi hiệu chỉnh HIEU_LUC) | Chỉ lần đang công bố hoặc chờ duyệt; ẩn nút; TrangChu ghi "đang hiệu lực lúc tải"; smoke 409 |
| 3 | Giới hạn 60.000 kiểm trên số gốc, không trên dòng thực | HIGH (thực tế thấp: bổ sung tay ít) | Đúng | `limit conLai + 1` từng loại, vượt thì 413 |
| 4 | Khoá xuất riêng từng route | HIGH | Đúng | Khoá chung `lib/qlvt/khoa-xuat.ts` cho cả xuất danh sách; smoke 429 cả hai route |
| 5 | Ghép GPKD × phù hiệu lặp lại | HIGH (thực tế thấp) | Một phần: tổng chi phí là tổng số khớp, chỉ phình khi nhiều GPKD cùng MST/tên | Nhớ kết quả theo cặp (MST, tên) |
| 6 | Cùng tên khác MST bị cộng xe → "có phương tiện" sai | MEDIUM | Đúng | Loại trừ khi cả hai MST dùng được và khác nhau; cột "Cách ghép" ghi số loại trừ |
| 7 | Giấy không MST, không tên gộp thành một đơn vị | MEDIUM | Đúng | Dòng "không xác định" riêng, không đánh số, không tính vào số đơn vị/tổ chức |
| 8 | "6 tháng" so theo số tháng làm tròn; ngày cấp tương lai | MEDIUM | Đúng (182 ngày làm tròn thành 6,0) | So theo tháng lịch (`congThang`); ngày cấp sau ngày tải → TRUNG BÌNH |
| 9 | "Có phương tiện" khi có phù hiệu nhưng 0 biển số | MEDIUM | Đúng | "Có phù hiệu khớp nhưng không ghi biển số — cần xác minh" |

Codex trả lời thêm: ExcelJS chỉ coi là công thức khi giá trị là đối tượng `{ formula }`, nên chuỗi QLVT bắt đầu bằng "=" vẫn là chữ (Codex đọc `node_modules/exceljs/lib/doc/cell.js`). `requireDeptAccess` và `coTheXem` cùng dựa trên `laThanhVienPhong`.
