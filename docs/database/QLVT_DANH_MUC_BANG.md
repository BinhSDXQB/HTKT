# Danh mục bảng QLVT (`qlvt_*`) — đối chiếu kho ↔ CSDL

Sinh tự động bởi `tools/qlvt/doi-chieu-danh-muc-qlvt.mjs` lúc 2026-12-08 17:02:35, CSDL đích `ql_htkt` đọc trong giao dịch CHỈ ĐỌC. Không sửa tay: chạy lại script.
Nguồn: 061_qlvt_dong_bo.sql, 062_qlvt_danh_sach.sql, 063_qlvt_hieu_chinh.sql, 064_qlvt_bang_tong_hop.sql, 066_qlvt_gioi_han_ds_cho_duyet.sql (bỏ tệp `_rollback`).

Cách so (hai tầng):
1. **Định nghĩa** — 436 đối tượng: dựng CSDL chuẩn bằng cách áp các migration trên bản sao `ql_htkt_thu051` trong một giao dịch rồi ROLLBACK, so với CSDL đích theo văn bản catalog PostgreSQL tự sinh: bảng (loại, RLS, tuỳ chọn), cột (kiểu, NOT NULL, mặc định, identity), ràng buộc (CHECK, khoá chính, khoá ngoại, unique, hoãn kiểm), chỉ mục (định nghĩa, hợp lệ), trigger (định nghĩa đầy đủ, bật/tắt), hàm (chữ ký + băm thân, bỏ CR: tệp 063 trong kho là CRLF, bản đã cài là LF). Phạm vi: bảng `public.qlvt_*`, hàm `public.qlvt_*` và hàm do trigger trên các bảng đó gọi.
2. **Tên** — bộ tách SQL đọc migration (16 bảng, 44 trigger, 32 hàm, 24 chỉ mục đặt tên; 20 trigger giải từ khối DO), dùng cho mô tả, việc sở hữu; bộ tách hiểu sai so với CSDL chuẩn thì ghi UNKNOWN.

**Không so:** quyền GRANT/REVOKE, chủ sở hữu đối tượng, đối tượng ngoài schema `public` hoặc không mang tiền tố `qlvt_` (trừ hàm trigger), dữ liệu.

**Kết quả: KHỚP**.

## Bảng

| Bảng | Mô tả | Việc sở hữu (migration) | Chủ CSDL | Số dòng (ước lượng) | Cột | Trigger |
|---|---|---|---|---|---|---|
| `qlvt_ho_so_ngay` | Hồ sơ theo ngày và mã thủ tục: nhận (receiveDate), xong (finishDate, dossierStatus = done) | VT-05 đồng bộ số liệu từ tiện ích (Phòng QLVT) (061_qlvt_dong_bo.sql) | postgres | ~6061 | 6 | `qlvt_ho_so_ngay_bat_bien`, `qlvt_ho_so_ngay_chen`, `qlvt_ho_so_ngay_khong_xoa_sach` |
| `qlvt_lan_dong_bo` | Mỗi lần đồng bộ (manifest) | VT-05 đồng bộ số liệu từ tiện ích (Phòng QLVT) (061_qlvt_dong_bo.sql) | postgres | chưa thống kê | 25 | `qlvt_lan_bv`, `qlvt_lan_dong_bo_khong_xoa_sach`, `qlvt_lan_ds_da_don`, `qlvt_lan_phai_niem_phong` |
| `qlvt_pham_vi` | Phạm vi từng chỉ tiêu trong một lần (manifest chi tiết: khoảng ngày, tổng máy khách khai) | VT-05 đồng bộ số liệu từ tiện ích (Phòng QLVT) (061_qlvt_dong_bo.sql) | postgres | ~200 | 9 | `qlvt_pham_vi_bat_bien`, `qlvt_pham_vi_chen`, `qlvt_pham_vi_khong_xoa_sach` |
| `qlvt_phien_hien_hanh` | Con trỏ phiên hiện hành (một dòng, id = 1): lần đồng bộ OK đã niêm phong đang được dùng; không xoá, mỗi lần đổi ghi lịch sử (061 §8) *(bổ sung trong script)* | VT-05 đồng bộ số liệu từ tiện ích (Phòng QLVT) (061_qlvt_dong_bo.sql) | postgres | chưa thống kê | 5 | `qlvt_phien_bv`, `qlvt_phien_ds_da_don`, `qlvt_phien_ghi_lich_su`, `qlvt_phien_hien_hanh_khong_xoa_sach` |
| `qlvt_phien_lich_su` | Lịch sử đổi con trỏ phiên hiện hành (lần mới, lần trước, người, lúc, lý do); chỉ ghi được qua trigger khi đổi con trỏ (061 §8) *(bổ sung trong script)* | VT-05 đồng bộ số liệu từ tiện ích (Phòng QLVT) (061_qlvt_dong_bo.sql) | postgres | chưa thống kê | 6 | `qlvt_lich_su_chi_qua_trigger`, `qlvt_phien_lich_su_bat_bien`, `qlvt_phien_lich_su_khong_xoa_sach` |
| `qlvt_so_hien_tai` | Số hiện tại theo ảnh chụp lúc đồng bộ (còn hiệu lực, sắp hết hạn, bất nhất, hộ kinh doanh gộp) | VT-05 đồng bộ số liệu từ tiện ích (Phòng QLVT) (061_qlvt_dong_bo.sql) | postgres | ~2146 | 3 | `qlvt_so_hien_tai_bat_bien`, `qlvt_so_hien_tai_chen`, `qlvt_so_hien_tai_khong_xoa_sach` |
| `qlvt_so_theo_don_vi` | Số theo doanh nghiệp/HTX (có MST) × chỉ tiêu, theo ảnh chụp | VT-05 đồng bộ số liệu từ tiện ích (Phòng QLVT) (061_qlvt_dong_bo.sql) | postgres | ~14424 | 6 | `qlvt_so_theo_don_vi_bat_bien`, `qlvt_so_theo_don_vi_chen`, `qlvt_so_theo_don_vi_khong_xoa_sach` |
| `qlvt_thong_ke_ngay` | Số cấp theo ngày cấp (mọi hiệu lực), một dòng = một ngày có ít nhất 1 giấy | VT-05 đồng bộ số liệu từ tiện ích (Phòng QLVT) (061_qlvt_dong_bo.sql) | postgres | ~35180 | 5 | `qlvt_thong_ke_ngay_bat_bien`, `qlvt_thong_ke_ngay_chen`, `qlvt_thong_ke_ngay_khong_xoa_sach` |
| `qlvt_token` | Token đồng bộ: riêng từng người, từng máy | VT-05 đồng bộ số liệu từ tiện ích (Phòng QLVT) (061_qlvt_dong_bo.sql) | postgres | chưa thống kê | 12 | `qlvt_token_bv`, `qlvt_token_khong_xoa_sach` |
| `qlvt_ds_giay` | VT-07: từng giấy còn hiệu lực (phù hiệu, GPKD, GP quốc tế, liên vận) theo ảnh chụp QLVT; có biển số và tên đơn vị: chỉ Phòng QLVT, lãnh đạo Sở, quản trị xem | VT-07 danh sách giấy (062_qlvt_danh_sach.sql) | postgres | ~130018 | 17 | `qlvt_ds_giay_bv`, `qlvt_ds_giay_bv_truncate` |
| `qlvt_ds_lan` | VT-07: danh sách giấy QLVT gắn với một lần đồng bộ v3 (migration 062) | VT-07 danh sách giấy (062_qlvt_danh_sach.sql) | postgres | chưa thống kê | 15 | `qlvt_ds_lan_bv`, `qlvt_ds_lan_doi_chieu` |
| `qlvt_hc_giay` | VT-08a: hiệu chỉnh từng giấy QLVT do lãnh đạo Phòng QLVT lập (sửa trường, loại khỏi thống kê, bổ sung, ghi chú); áp lúc đọc theo khoá nhận diện (migration 063) | VT-08a hiệu chỉnh giấy (063_qlvt_hieu_chinh.sql) | postgres | chưa thống kê | 23 | `qlvt_hc_giay_bv`, `qlvt_hc_giay_bv_truncate`, `qlvt_hc_giay_nk` |
| `qlvt_vt08_nhat_ky` | VT-08: nhật ký chỉ thêm mọi thay đổi hiệu chỉnh / bảng tổng hợp QLVT (migration 063) | VT-08a hiệu chỉnh giấy (063_qlvt_hieu_chinh.sql) | postgres | chưa thống kê | 8 | `qlvt_vt08_nhat_ky_bv`, `qlvt_vt08_nhat_ky_bv_truncate` |
| `qlvt_bang_th` | VT-08b: bảng tổng hợp QLVT do lãnh đạo Phòng QLVT tự lập theo kỳ (tính từ danh sách đã hiệu chỉnh, sửa tay có lý do, chốt dùng chung) (migration 064) | VT-08b bảng tổng hợp (064_qlvt_bang_tong_hop.sql) | postgres | chưa thống kê | 21 | `qlvt_bang_th_bv`, `qlvt_bang_th_bv_truncate`, `qlvt_bang_th_nk` |
| `qlvt_bang_th_hang` | VT-08b: dòng của bảng tổng hợp QLVT (dòng tính theo chiều hàng, dòng tổng, dòng tự nhập; ẩn = khoá mềm) (migration 064) | VT-08b bảng tổng hợp (064_qlvt_bang_tong_hop.sql) | postgres | chưa thống kê | 8 | `qlvt_bang_th_hang_bv`, `qlvt_bang_th_hang_bv_truncate` |
| `qlvt_bang_th_o` | VT-08b: ô của bảng tổng hợp QLVT (số tính, số sửa tay + lý do, số tính lúc sửa để báo xung đột) (migration 064) | VT-08b bảng tổng hợp (064_qlvt_bang_tong_hop.sql) | postgres | chưa thống kê | 9 | `qlvt_bang_th_o_bv`, `qlvt_bang_th_o_bv_truncate` |

## Hàm

- `qlvt_061_phien_ban` (061_qlvt_dong_bo.sql)
- `qlvt_062_phien_ban` (062_qlvt_danh_sach.sql)
- `qlvt_063_phien_ban` (063_qlvt_hieu_chinh.sql)
- `qlvt_064_phien_ban` (064_qlvt_bang_tong_hop.sql)
- `qlvt_066_phien_ban` (066_qlvt_gioi_han_ds_cho_duyet.sql)
- `qlvt_bang_mau_hop_le` (064_qlvt_bang_tong_hop.sql)
- `qlvt_bang_th_bv` (064_qlvt_bang_tong_hop.sql)
- `qlvt_bang_th_con_bv` (064_qlvt_bang_tong_hop.sql)
- `qlvt_bang_th_nk` (064_qlvt_bang_tong_hop.sql)
- `qlvt_bat_bien` (061_qlvt_dong_bo.sql)
- `qlvt_chuan` (063_qlvt_hieu_chinh.sql)
- `qlvt_ds_doi_chieu` (062_qlvt_danh_sach.sql)
- `qlvt_ds_giay_bv` (062_qlvt_danh_sach.sql)
- `qlvt_ds_lan_bv` (066_qlvt_gioi_han_ds_cho_duyet.sql)
- `qlvt_du_lieu_chen` (061_qlvt_dong_bo.sql)
- `qlvt_hc_giay_bv` (063_qlvt_hieu_chinh.sql)
- `qlvt_hc_giay_nk` (063_qlvt_hieu_chinh.sql)
- `qlvt_hc_hop_le` (063_qlvt_hieu_chinh.sql)
- `qlvt_iso` (061_qlvt_dong_bo.sql)
- `qlvt_khoa_giay` (063_qlvt_hieu_chinh.sql)
- `qlvt_la_lanh_dao_qlvt` (063_qlvt_hieu_chinh.sql)
- `qlvt_lan_bv` (061_qlvt_dong_bo.sql)
- `qlvt_lan_doi_chieu` (061_qlvt_dong_bo.sql)
- `qlvt_lan_ds_da_don` (066_qlvt_gioi_han_ds_cho_duyet.sql)
- `qlvt_lan_phai_niem_phong` (061_qlvt_dong_bo.sql)
- `qlvt_lich_su_chi_qua_trigger` (061_qlvt_dong_bo.sql)
- `qlvt_ngay_hop_le` (063_qlvt_hieu_chinh.sql)
- `qlvt_phien_bv` (061_qlvt_dong_bo.sql)
- `qlvt_phien_ds_da_don` (066_qlvt_gioi_han_ds_cho_duyet.sql)
- `qlvt_phien_ghi_lich_su` (061_qlvt_dong_bo.sql)
- `qlvt_token_bv` (061_qlvt_dong_bo.sql)
- `qlvt_vt08_nhat_ky_bv` (063_qlvt_hieu_chinh.sql)

Chỉ đọc trên CSDL đích: kết nối đặt `default_transaction_read_only=on`, truy vấn trong `BEGIN READ ONLY`; lần chạy này đã kiểm `transaction_read_only = on` trước khi đọc. Tài khoản trong `.env` vẫn có quyền ghi, nên đây là chặn theo phiên, chưa phải chặn theo quyền; vai trò CSDL chỉ đọc riêng: PROPOSED, cần duyệt (đổi quyền CSDL = HIGH). CSDL chuẩn dựng trên bản sao trong giao dịch luôn ROLLBACK.

Ghi chú: "Chủ CSDL" là vai trò sở hữu bảng trong PostgreSQL; "Việc sở hữu" là việc nghiệp vụ tạo bảng. Số dòng lấy từ `pg_class.reltuples` (ước lượng của thống kê, không đếm dữ liệu).
