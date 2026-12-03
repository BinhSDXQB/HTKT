# Tiện ích "QLVT - Lấy số tổng hợp cho phần mềm Sở"

VT-05, hướng K2 (`docs/qlvt/NGHIEN_CUU_LAY_TRUC_TIEP_QLVT.md`). Tiện ích thay nút Excel: cán bộ bấm nút ngay trên phần mềm Sở.

## Cách hoạt động
1. Cán bộ Phòng QLVT mở phần mềm Sở, vào **Phòng QLVT → Số liệu QLVT (đồng bộ)**, bấm **"Lấy số từ QLVT"**.
2. Trang gọi tiện ích. Tiện ích tìm tab `qlvt.moc.gov.vn` **đã đăng nhập**:
   - không có tab thì mở trang đăng nhập để cán bộ tự đăng nhập;
   - có tab thì chạy phép đếm tổng hợp trong tab đó (chỉ đọc, vài giây).
3. Tiện ích **trả gói về trang phần mềm Sở**. Trang gửi gói lên máy chủ bằng phiên đăng nhập của cán bộ. Máy chủ kiểm gói, so với lần đang công bố rồi công bố, hoặc chuyển sang chờ lãnh đạo phòng duyệt.

Tiện ích **không**:
- lưu hay đọc mật khẩu, cookie;
- tự gửi dữ liệu đi đâu;
- nhận lệnh từ trang nào khác ngoài `https://qlhtkt.htkt.com.vn`.

Gói có số tổng hợp, kèm MST và tên của doanh nghiệp/HTX (số xe, phù hiệu, GPKD, giấy phép quốc tế của từng đơn vị — người dùng chốt 02/12/2026, VT-06). Gói **không** có biển số, tên hay mã của hộ kinh doanh; hộ kinh doanh chỉ có số gộp.

Từ bản **1.2.0** (VT-07, `docs/qlvt/VT07_DANH_SACH_GIAY_THIET_KE.md`), tiện ích lập thêm **gói danh sách từng giấy**: phù hiệu, GPKD, giấy phép quốc tế, giấy phép liên vận. Mỗi dòng có số giấy, biển số, đơn vị (kể cả hộ kinh doanh), ngày cấp và ngày hết hạn.
- Mã CMND/CCCD của hộ kinh doanh được **che ngay trong trình duyệt** (chỉ giữ 3 số đầu, 3 số cuối) trước khi gửi.
- Danh sách chỉ Phòng QLVT, lãnh đạo Sở và quản trị xem được. Mỗi lần xem hoặc xuất Excel đều ghi nhật ký.
- Lấy danh sách mất khoảng 1–3 phút. Trong thời gian đó, giữ nguyên tab QLVT.

## Cài đặt (Chrome hoặc Edge trên máy cán bộ)
1. Lấy gói `G:\My Drive\QLVT\20261119_API\TienIch_QLVT_HTKT_v3.zip` (bản 1.2.0; bản v2 cũ vẫn gửi được số nhưng không có danh sách) và giải nén vào máy, ví dụ `D:\QLVT_TienIch`. Gói này là thư mục `tien-ich` sinh bằng `node tools/qlvt-tien-ich/gen.mjs`.
2. Lãnh đạo phòng cấp token cho cán bộ trên trang Token đồng bộ (quyền đồng bộ). Không cần nhập token vào tiện ích.
3. Mở `chrome://extensions` (Edge: `edge://extensions`), bật **Chế độ dành cho nhà phát triển**, bấm **Tải tiện ích đã giải nén**, chọn thư mục trên.
4. Mã tiện ích phải là `mkkllbgoadnbgmeianjbhcniaahdbnhb` (cố định nhờ khoá trong `manifest.json`).
5. Truy cập phần mềm Sở bằng **https://qlhtkt.htkt.com.vn**. Truy cập qua địa chỉ IP thì trang không gọi được tiện ích.

## Cập nhật
- JS lập gói của tiện ích lấy từ một nguồn duy nhất `G:\My Drive\QLVT\tools\qlvt_dongbo_v3.js` (gói QLVT_SYNC_v3, phải giữ ASCII). Sửa ở đó, chạy `node tools/qlvt-tien-ich/gen.mjs`, rồi bấm **Tải lại** tiện ích. Excel (`ModDongBoHTKT`) vẫn dùng `qlvt_dongbo.js` (gói v2). Sau khi phần mềm Sở đã công bố một lần v3, mọi gói v2 từ Excel sẽ vào chờ duyệt.
- JS lập danh sách lấy từ `G:\My Drive\QLVT\tools\qlvt_danhsach_v1.js` (gói QLVT_DS_v1, phải giữ ASCII). Nếu đổi `VER` thì thêm phiên bản mới vào `PHIEN_BAN_JS_DS` trong `app/lib/qlvt/danh-sach.ts`. `gen.mjs` kiểm tra điều này.
- Danh sách 142 mã tổng hợp trong JS phải khớp `app/lib/qlvt/tong-hop-don-vi.ts`.
- Đổi phiên bản (`EXT_v...`) thì sửa ở cả `gen.mjs` và `app/lib/qlvt/tien-ich.ts`; máy chủ phải đưa phiên bản mới vào danh sách chấp nhận.
- Khoá riêng **không lưu**. Nếu sau này cần đóng gói `.crx` để cài bằng chính sách, phải tạo khoá mới, và mã tiện ích sẽ đổi.
