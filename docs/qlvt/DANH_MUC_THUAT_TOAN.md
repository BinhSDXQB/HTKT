# Danh mục thuật toán nghiệp vụ QLVT

Master Prompt V14.0 §2, §4 (Algorithm Registry). Phiên bản 1 · 01/12/2026 · Lập: Claude Code · Người chịu trách nhiệm nghiệp vụ: Phòng QLVT.
Mỗi dòng là một quy tắc có thể kiểm tra độc lập: công thức, đầu vào, căn cứ, mã nguồn, test. Danh mục dạng tệp; chỉ lên bảng CSDL khi số quy tắc và người dùng đủ lớn.
Nhãn căn cứ: **VERIFIED** (đối chiếu bản gốc trong kho `G:\My Drive\Tailieu_VBPL`) · **INFERRED** (cách hiểu khi văn bản không nói rõ) · **NGƯỜI DÙNG CHỐT** (quyết định ghi trong `docs/ai/DECISIONS.md`).
Trạng thái duyệt: NHÁP (chưa chạy production) · ĐANG DÙNG · NGỪNG.

Mã nguồn chung: hàm thuần `app/lib/qlvt/tap-huan.ts` (test `app/lib/qlvt/tap-huan.test.ts`, chạy bằng `npm test`); ràng buộc CSDL `docs/database/nhap/060_tap_huan_lai_xe.NHAP.sql` (thử trên bản sao bằng script trong thiết kế). Thiết kế: `docs/qlvt/QLVT_BUOC1_TAP_HUAN_THIET_KE.md`.

## VT-02 Tập huấn nghiệp vụ vận tải cho lái xe kinh doanh vận tải

| Mã | Quy tắc | Công thức / điều kiện | Đầu vào → đầu ra | Căn cứ | Mã nguồn | Test | Giới hạn | Trạng thái |
|---|---|---|---|---|---|---|---|---|
| TH-01 | Khung thời lượng | 4 bài: 02 + 16 + 02 + 02 = 22 giờ học, + 02 giờ kiểm tra = tối thiểu 24 giờ | — → hằng số | NĐ 158 Đ12 k2 điểm a, b (VERIFIED); chương trình khung kèm QĐ 994/QĐ-CĐBVN ngày 10/8/2026, mục IV (VERIFIED) | `KHUNG_CHUONG_TRINH`, `TONG_GIO_HOC` (tap-huan.ts:16-24); CHECK `tongGioHoc ≥ 22` | "khung chương trình…" | Sở được "vận dụng" nội dung nhưng phải giữ khối lượng và thời gian | NHÁP |
| TH-02 | Hạn thông báo kế hoạch | ngày thông báo ≤ ngày bắt đầu − 30 ngày lịch; đúng ngày hạn là đạt | ngày bắt đầu, ngày thông báo → đạt/không, số ngày | NĐ 218 Đ4 (VERIFIED); đếm ngày lịch: INFERRED | `kiemTraThongBaoKeHoach` (:60) | "thông báo kế hoạch…" | Văn bản không ghi "ngày làm việc" | NHÁP |
| TH-03 | Hạn nhận danh sách | ngày nhận ≤ ngày bắt đầu − 20 ngày lịch | ngày bắt đầu, ngày nhận → đạt/không | NĐ 218 Đ4 (VERIFIED); ngày lịch: INFERRED | `kiemTraNhanDanhSach` (:71) | "đơn vị KDVT gửi danh sách…" | Chỉ cảnh báo, không chặn nhập | NHÁP |
| TH-04 | Đủ điều kiện kiểm tra | số giờ dự ≥ tổng giờ học của lớp | số giờ dự, tổng giờ học → có/không | NĐ 158 Đ12 k2; Quy chế lớp (QĐ 1285/QĐ-SXD ngày 28/10/2026) Đ8 k1 "tham gia đầy đủ thời lượng" (VERIFIED) | `duDieuKienKiemTra` (:79); trigger kết quả khi gắn QĐ | "phải dự đủ giờ học…" | Chưa hỗ trợ học bổ sung ở lớp khác (thiết kế §14, Q-14.3) | NHÁP |
| TH-05 | Điểm hợp lệ, đạt yêu cầu | 0 ≤ điểm ≤ 10, không NaN; đạt khi điểm ≥ 5 | điểm → hợp lệ; đạt/không/không xác định | NĐ 218 Đ4 (VERIFIED) | `diemHopLe`, `datYeuCau` (:85-92); CHECK điểm | "điểm thang 10…" | — | NHÁP |
| TH-06 | Ngày sớm nhất kiểm tra lại | ngày lịch liền sau ngày làm việc thứ 5 kể từ ngày kết thúc đợt (ngày kết thúc không tính); CSDL chặn sàn = ngày kết thúc + 6 ngày lịch | ngày kết thúc, lịch nghỉ → ngày, cờ thiếu lịch | NĐ 218 Đ4 "sau tối thiểu 05 ngày làm việc kể từ ngày kết thúc" (VERIFIED); cách đếm: INFERRED, chọn phía chặt | `ngaySomNhatKiemTraLai`, `duocKiemTraLai` (:102-114) | "kiểm tra lại…" | Thiếu lịch nghỉ của năm thì trả cờ để giao diện cảnh báo. Ví dụ Khoá 01 kết thúc 20/11/2026 → sớm nhất 28/11/2026 | NHÁP |
| TH-07 | Giá trị đến của GCN | ngày cấp + 05 năm − 01 ngày; cấp 29/02 → 28/02 | ngày cấp → ngày | NĐ 218 Đ4 "05 năm kể từ ngày cấp" (VERIFIED); − 01 ngày: NGƯỜI DÙNG CHỐT 01/12/2026; 29/02: INFERRED | `giaTriDen` (:125); CHECK `giatri_chk` | "GCN có giá trị đến…" | — | NHÁP |
| TH-08 | GCN cấp lại do đính chính | giữ "giá trị đến" của GCN gốc; ngày cấp ≥ GCN cũ và ≥ ngày văn bản đính chính; không cấp lại khi GCN gốc đã hết giá trị | GCN gốc → ngày | NGƯỜI DÙNG CHỐT 01/12/2026 (văn bản không nói rõ) | `giaTriDenCapLai` (:243); trigger GCN | "GCN cấp lại…" | — | NHÁP |
| TH-09 | Hạn lưu trữ hồ sơ | ngày kết thúc + 05 năm; kết thúc 29/02 → 01/03 | ngày kết thúc → ngày | NĐ 218 Đ4 (VERIFIED); 29/02: INFERRED | `hanLuuTru`, `conTrongHanLuuTru` (:136-141); trigger chặn xoá đợt có QĐ | "lưu trữ hồ sơ…" | — | NHÁP |
| TH-10 | Tình trạng GCN | còn giá trị / sắp hết (≤ 90 ngày) / hết giá trị | giá trị đến, hôm nay → tình trạng | NĐ 158 Đ12 k3 tập huấn định kỳ (VERIFIED); 90 ngày: PROPOSED | `tinhTrangGcn` (:151) | "tình trạng GCN…" | Ngưỡng nhắc chưa được người dùng duyệt | NHÁP |
| TH-11 | Số GCN | `NNNN/YYYY/GCNTH-SXD`, năm ≥ 2026 | số thứ tự, năm → chuỗi; chuỗi → thành phần | NGƯỜI DÙNG DUYỆT 08/12/2026 (Khoá 01 chưa cấp tay → bắt đầu 0001) | `taoSoGcn`, `phanTichSoGcn`, `soGcnTiepTheo`; CSDL `so_uq` + CHECK `tap_huan_gcn_so_chk` (060 v8: dạng, ≠0000, năm = năm ngày cấp) | "số GCN…"; bản sao 7 ca "v8" | Số tiếp theo phải cấp trong giao dịch có khoá (tầng API) | NHÁP v8 |
| TH-12 | Che số định danh | chỉ hiện 4 số cuối, trừ người trong `tap_huan_phu_trach` và quản trị | số → chuỗi đã che | NGƯỜI DÙNG CHỐT 01/12/2026 | `cheSoDinhDanh` (:188) | "che số định danh…" | Quyền thực thi ở tầng API (chưa làm) | NHÁP |
| TH-13 | Đính chính nhân thân | chỉ 4 trường in trên GCN; chuẩn hoá khoảng trắng; số định danh bỏ mọi khoảng trắng; bản đính chính khớp từng trường; tự thu hồi GCN đang hiệu lực | giá trị hiện tại, đề nghị → nội dung thay đổi hoặc lỗi | NGƯỜI DÙNG CHỐT 01/12/2026 | `lapNoiDungDinhChinh` (:209); hàm CSDL `tap_huan_dinh_chinh_hoc_vien`, trigger học viên | "đính chính…" | CSDL không xác thực được *người* sửa (một tài khoản CSDL dùng chung) | NHÁP |
| TH-14 | Huỷ kết quả kiểm tra | chỉ lần cuối, chưa công nhận, không kèm sửa nội dung; có lý do + số biên bản; mốc do trigger; sau huỷ: không sửa, xoá, gắn QĐ, kiểm tra lại trong đợt; hồ sơ học viên không sửa trực tiếp | kết quả → trạng thái huỷ | Quy chế lớp (QĐ 1285/QĐ-SXD) Đ10 k3 (VERIFIED); NGƯỜI DÙNG CHỐT 01/12/2026 | trigger `tap_huan_ket_qua_kiem`; CHECK `huy_chk`, `huy_qd_chk` (060 v7) | bản sao: 15 ca "v7: …huỷ…" + đồng thời v7-a | Chưa xử lý gian lận phát hiện sau khi đã công nhận | NHÁP |
| TH-15 | Đình chỉ học viên | chỉ qua cập nhật, có lý do + số biên bản; mốc do trigger; không đình chỉ người đã công nhận; không bỏ, không xoá; chặn nhập, sửa, công nhận kết quả; hồ sơ học viên không sửa trực tiếp | học viên → trạng thái đình chỉ | Quy chế lớp Đ10 k2, k3 (VERIFIED); NGƯỜI DÙNG CHỐT 01/12/2026 | trigger `tap_huan_hoc_vien_khoa`, `tap_huan_ket_qua_kiem`; CHECK `dinhchi_chk` (060 v7) | bản sao: 10 ca "v7: …đình chỉ…" + đồng thời v7-b | Đình chỉ một buổi không cần trạng thái | NHÁP |
| TH-16 | Học chưa đủ giờ | không cộng giờ giữa các đợt; đăng ký lại đợt sau, học đủ giờ đợt đó | — | Quy chế lớp Đ8 k2; NGƯỜI DÙNG CHỐT 01/12/2026 phương án (a) | chỉ mục `tap_huan_hoc_vien_dot_dinhdanh_uq` (duy nhất theo đợt) | — | — | NHÁP |

## Lịch sử

| Ngày | Phiên bản | Nội dung | Kiểm |
|---|---|---|---|
| 01/12/2026 | 1 | Lập danh mục 13 quy tắc VT-02 từ mã đã có | Test TS 14/14 (`node --test` tap-huan.test.ts, 01/12/2026); bản sao CSDL 145/145 (thiết kế §13) |
| 01/12/2026 | 2 | Thêm TH-14, TH-15, TH-16 theo đối chiếu Khoá 01-2026 (migration nháp 060 v7); sửa theo Codex 6 phát hiện | Bản sao CSDL 187/187; đột biến 10/10 |
| 01/12/2026 | 2.1 | Ghi số văn bản căn cứ: QĐ 994/QĐ-CĐBVN, QĐ 1285/QĐ-SXD (trước ghi nhầm "chưa ghi số" vì văn bản ký số) | Vẽ trang 1 bản ký số |

Danh mục chỉ tiêu Sheets đăng kiểm nằm ở dự án riêng: `G:\My Drive\QLVT_Dangkiem\DANH_MUC_CHI_TIEU.md` (thư mục đổi tên ngày 01/12/2026).
