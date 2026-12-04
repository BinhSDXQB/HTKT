// DANH MỤC MẪU GỐC theo văn bản quy phạm pháp luật — dùng chung cho mọi phòng.
//
// Nguồn: đọc trực tiếp kho VBPL/RAG của Sở ngày 19/11/2026 (bảng tai_lieu_chunk), KHÔNG chép theo trí nhớ.
//   - NĐ 217/2026/NĐ-CP (19/6/2026): Phụ lục I (17 mẫu, bảng liệt kê tại đầu Phụ lục I) và
//     Phụ lục II (6 mẫu giấy phép xây dựng) — tên mẫu chép nguyên văn bảng liệt kê.
//   - NĐ 212/2026/NĐ-CP: Phụ lục III — tệp nguồn `212_2026_ND-CP_697287.docx` CHỈ có thân Nghị định
//     (kết thúc ở "Nơi nhận", ghi "đang tiếp tục cập nhật"; rà 20/11/2026). Tên mẫu dưới đây lấy từ câu
//     dẫn chiếu trong thân (Đ27 k6, Đ39, và các điều về giấy phép nhà thầu nước ngoài) nên ghi `nguonTen`.
//     Thân NĐ dẫn chiếu Mẫu 01–04, 06–13; Mẫu 05 không được dẫn chiếu (UNKNOWN).
//   - Lưu ý NĐ 217 Đ31 k4: "Kết quả thẩm định theo Mẫu số 03, Mẫu số 04" — nhưng theo bảng liệt kê, Mẫu 04 là
//     văn bản ĐỀ NGHỊ thẩm định BCKTKT; kết quả thẩm định của cơ quan được người QĐĐT giao là Mẫu 06/07/08.
//     Cả hai bản .docx trong kho cùng ghi như vậy → nghi lệch số mẫu trong văn bản, chưa có đính chính.
//
// `trangThai`:
//   'form'    có form nhập thông minh + xuất .docx đúng bố cục mẫu gốc trong hệ thống;
//   'module'  đã có module riêng xử lý (ghi đường dẫn);
//   'chua'    chưa dựng — chỉ liệt kê để cán bộ biết mẫu nào phải dùng.
// `benLap`: ai lập văn bản theo mẫu này — quyết định Sở chỉ TIẾP NHẬN/KIỂM TRA hay tự BAN HÀNH.

export type TrangThaiMau = 'form' | 'module' | 'chua'
export type BenLap = 'co_quan_chuyen_mon' | 'to_chuc_ca_nhan' | 'chu_dau_tu' | 'nha_thau' | 'nguoi_quyet_dinh_dau_tu'

export type MauGoc = {
  ma: string            // khoá duy nhất, vd 'nd217-pl1-03'
  vanBan: string        // '217/2026/NĐ-CP'
  phuLuc: string        // 'I'
  so: string            // '03'
  ten: string
  benLap: BenLap
  canCu: string         // điều khoản quy định dùng mẫu
  phong: string[]       // phongKey dùng mẫu (baseHref bỏ '/dashboard/')
  trangThai: TrangThaiMau
  duongDan?: string     // trang/module xử lý nếu có
  nguonTen?: string     // ghi chú khi tên mẫu không lấy từ bảng liệt kê gốc
}

const ND217 = '217/2026/NĐ-CP'
const ND212 = '212/2026/NĐ-CP'
// Phòng thẩm định BCNCKT theo chuyên ngành ở Sở (lib/phong/mau-bieu.ts: mauThamDinh)
const P_THAM_DINH = ['phong-qlhd-xd', 'phong-clct', 'phong-htkt']
const HO_SO_BCNCKT = '/dashboard/phong-qlhd-xd/ho-so-bcnckt'
const HO_SO_BCKTKT = '/dashboard/phong-qlhd-xd/ho-so-bcktkt'
const HO_SO_GPXD = '/dashboard/phong-qlhd-xd/ho-so-gpxd'
const HO_SO_GPXD_DC = '/dashboard/phong-qlhd-xd/ho-so-gpxd-dieu-chinh'

export const DANH_MUC_MAU_GOC: MauGoc[] = [
  // ── NĐ 217/2026 — Phụ lục I ──
  { ma: 'nd217-pl1-01', vanBan: ND217, phuLuc: 'I', so: '01', ten: 'Tờ trình thẩm định Báo cáo nghiên cứu khả thi', benLap: 'to_chuc_ca_nhan', canCu: 'Điều 35 khoản 2', phong: P_THAM_DINH, trangThai: 'form', duongDan: HO_SO_BCNCKT },
  { ma: 'nd217-pl1-02', vanBan: ND217, phuLuc: 'I', so: '02', ten: 'Báo cáo kết quả thẩm tra thiết kế xây dựng trong Báo cáo nghiên cứu khả thi', benLap: 'nha_thau', canCu: 'Điều 35 khoản 2 điểm h', phong: P_THAM_DINH, trangThai: 'chua' },
  { ma: 'nd217-pl1-03', vanBan: ND217, phuLuc: 'I', so: '03', ten: 'Thông báo kết quả thẩm định Báo cáo nghiên cứu khả thi của cơ quan chuyên môn về xây dựng', benLap: 'co_quan_chuyen_mon', canCu: 'Điều 38 khoản 6', phong: P_THAM_DINH, trangThai: 'form', duongDan: HO_SO_BCNCKT },
  { ma: 'nd217-pl1-04', vanBan: ND217, phuLuc: 'I', so: '04', ten: 'Văn bản đề nghị thẩm định Báo cáo kinh tế - kỹ thuật', benLap: 'to_chuc_ca_nhan', canCu: 'Phụ lục I; Điều 31 khoản 4 (cơ quan chuẩn bị dự án trình hồ sơ)', phong: P_THAM_DINH, trangThai: 'form', duongDan: HO_SO_BCKTKT },
  { ma: 'nd217-pl1-05', vanBan: ND217, phuLuc: 'I', so: '05', ten: 'Văn bản đề nghị thẩm định Báo cáo nghiên cứu khả thi', benLap: 'to_chuc_ca_nhan', canCu: 'Phụ lục I', phong: P_THAM_DINH, trangThai: 'chua' },
  { ma: 'nd217-pl1-06', vanBan: ND217, phuLuc: 'I', so: '06', ten: 'Thông báo kết quả thẩm định Báo cáo kinh tế - kỹ thuật của cơ quan/đơn vị được người quyết định đầu tư giao thẩm định (tham khảo)', benLap: 'co_quan_chuyen_mon', canCu: 'Điều 31 khoản 3; Điều 26 khoản 3 Luật Xây dựng 2025', phong: P_THAM_DINH, trangThai: 'form', duongDan: HO_SO_BCKTKT },
  { ma: 'nd217-pl1-07', vanBan: ND217, phuLuc: 'I', so: '07', ten: 'Thông báo kết quả thẩm định Báo cáo nghiên cứu khả thi của cơ quan/đơn vị được người quyết định đầu tư giao thẩm định (tham khảo)', benLap: 'nguoi_quyet_dinh_dau_tu', canCu: 'Phụ lục I', phong: P_THAM_DINH, trangThai: 'chua' },
  { ma: 'nd217-pl1-08', vanBan: ND217, phuLuc: 'I', so: '08', ten: 'Thông báo kết quả thẩm định BCNCKT của cơ quan/đơn vị được người quyết định đầu tư giao thẩm định đồng thời là cơ quan chuyên môn về xây dựng', benLap: 'co_quan_chuyen_mon', canCu: 'Điều 31 khoản 3, 4; chú thích 1 Mẫu số 08', phong: P_THAM_DINH, trangThai: 'form', duongDan: HO_SO_BCNCKT },
  { ma: 'nd217-pl1-09', vanBan: ND217, phuLuc: 'I', so: '09', ten: 'Quyết định phê duyệt dự án đối với dự án yêu cầu lập Báo cáo nghiên cứu khả thi', benLap: 'nguoi_quyet_dinh_dau_tu', canCu: 'Điều 39 khoản 1', phong: P_THAM_DINH, trangThai: 'chua' },
  { ma: 'nd217-pl1-10', vanBan: ND217, phuLuc: 'I', so: '10', ten: 'Quyết định phê duyệt dự án đối với dự án chỉ cần lập Báo cáo kinh tế - kỹ thuật', benLap: 'nguoi_quyet_dinh_dau_tu', canCu: 'Điều 39 khoản 1', phong: P_THAM_DINH, trangThai: 'chua' },
  { ma: 'nd217-pl1-11', vanBan: ND217, phuLuc: 'I', so: '11', ten: 'Báo cáo kết quả thẩm tra thiết kế xây dựng triển khai sau khi dự án được phê duyệt', benLap: 'nha_thau', canCu: 'Phụ lục I', phong: P_THAM_DINH, trangThai: 'chua' },
  { ma: 'nd217-pl1-12', vanBan: ND217, phuLuc: 'I', so: '12', ten: 'Thông báo kết quả thẩm định thiết kế xây dựng triển khai sau khi dự án được phê duyệt', benLap: 'chu_dau_tu', canCu: 'Phụ lục I', phong: P_THAM_DINH, trangThai: 'chua' },
  { ma: 'nd217-pl1-13', vanBan: ND217, phuLuc: 'I', so: '13', ten: 'Quyết định phê duyệt thiết kế xây dựng triển khai sau khi dự án được phê duyệt', benLap: 'chu_dau_tu', canCu: 'Phụ lục I', phong: P_THAM_DINH, trangThai: 'chua' },
  { ma: 'nd217-pl1-14', vanBan: ND217, phuLuc: 'I', so: '14', ten: 'Mẫu dấu thẩm định, thẩm tra, phê duyệt thiết kế xây dựng', benLap: 'co_quan_chuyen_mon', canCu: 'Điều 36 khoản 8 điểm a', phong: P_THAM_DINH, trangThai: 'chua' },
  { ma: 'nd217-pl1-15', vanBan: ND217, phuLuc: 'I', so: '15', ten: 'Phiếu thông báo bổ sung, hoàn thiện hồ sơ', benLap: 'co_quan_chuyen_mon', canCu: 'Điều 36 khoản 3 điểm a', phong: P_THAM_DINH, trangThai: 'form', duongDan: HO_SO_BCNCKT },
  { ma: 'nd217-pl1-16', vanBan: ND217, phuLuc: 'I', so: '16', ten: 'Phiếu thông báo tạm dừng thẩm định', benLap: 'co_quan_chuyen_mon', canCu: 'Điều 36 khoản 4', phong: P_THAM_DINH, trangThai: 'form', duongDan: HO_SO_BCNCKT },
  { ma: 'nd217-pl1-17', vanBan: ND217, phuLuc: 'I', so: '17', ten: 'Quyết định ban hành Lệnh xây dựng công trình khẩn cấp', benLap: 'nguoi_quyet_dinh_dau_tu', canCu: 'Phụ lục I', phong: P_THAM_DINH, trangThai: 'chua' },

  // ── NĐ 217/2026 — Phụ lục II (giấy phép xây dựng) ──
  { ma: 'nd217-pl2-01', vanBan: ND217, phuLuc: 'II', so: '01', ten: 'Đơn đề nghị cấp giấy phép xây dựng mới (công trình không theo tuyến/theo tuyến trong đô thị/tín ngưỡng, tôn giáo/tượng đài, tranh hoành tráng/nhà ở riêng lẻ/sửa chữa, cải tạo/có thời hạn)', benLap: 'to_chuc_ca_nhan', canCu: 'Điều 57 khoản 1 điểm a', phong: ['phong-qlhd-xd'], trangThai: 'form', duongDan: HO_SO_GPXD },
  { ma: 'nd217-pl2-02', vanBan: ND217, phuLuc: 'II', so: '02', ten: 'Đơn đề nghị điều chỉnh/gia hạn/cấp lại giấy phép xây dựng', benLap: 'to_chuc_ca_nhan', canCu: 'Điều 63; Điều 64', phong: ['phong-qlhd-xd'], trangThai: 'form', duongDan: HO_SO_GPXD_DC },
  { ma: 'nd217-pl2-03', vanBan: ND217, phuLuc: 'II', so: '03', ten: 'Giấy phép xây dựng mới/điều chỉnh/gia hạn', benLap: 'co_quan_chuyen_mon', canCu: 'Điều 49; Điều 54', phong: ['phong-qlhd-xd'], trangThai: 'form', duongDan: HO_SO_GPXD },
  { ma: 'nd217-pl2-04', vanBan: ND217, phuLuc: 'II', so: '04', ten: 'Giấy phép sửa chữa, cải tạo, di dời công trình', benLap: 'co_quan_chuyen_mon', canCu: 'Điều 51; Điều 61', phong: ['phong-qlhd-xd'], trangThai: 'form', duongDan: HO_SO_GPXD },
  { ma: 'nd217-pl2-05', vanBan: ND217, phuLuc: 'II', so: '05', ten: 'Giấy phép xây dựng có thời hạn', benLap: 'co_quan_chuyen_mon', canCu: 'Điều 52; Điều 62', phong: ['phong-qlhd-xd'], trangThai: 'form', duongDan: HO_SO_GPXD },
  { ma: 'nd217-pl2-06', vanBan: ND217, phuLuc: 'II', so: '06', ten: 'Mẫu dấu của cơ quan thực hiện cấp giấy phép xây dựng', benLap: 'co_quan_chuyen_mon', canCu: 'Phụ lục II', phong: ['phong-qlhd-xd'], trangThai: 'chua' },

  // ── NĐ 212/2026 — Phụ lục III (tên lấy từ câu dẫn chiếu trong thân Nghị định) ──
  { ma: 'nd212-pl3-01', vanBan: ND212, phuLuc: 'III', so: '01', ten: 'Đơn đề nghị cấp chứng chỉ hành nghề', benLap: 'to_chuc_ca_nhan', canCu: 'Điều 39 khoản 1, 2', phong: ['phong-qlhd-xd'], trangThai: 'module', duongDan: '/dashboard/phong-qlhd-xd/chung-chi-nha-thau/ho-so', nguonTen: 'câu dẫn chiếu' },
  { ma: 'nd212-pl3-02', vanBan: ND212, phuLuc: 'III', so: '02', ten: 'Đơn đề nghị cấp chuyển đổi chứng chỉ hành nghề', benLap: 'to_chuc_ca_nhan', canCu: 'Điều 39 khoản 3', phong: ['phong-qlhd-xd'], trangThai: 'module', duongDan: '/dashboard/phong-qlhd-xd/chung-chi-nha-thau/ho-so', nguonTen: 'câu dẫn chiếu' },
  { ma: 'nd212-pl3-03', vanBan: ND212, phuLuc: 'III', so: '03', ten: 'Chứng chỉ hành nghề (quy cách, nội dung chủ yếu)', benLap: 'co_quan_chuyen_mon', canCu: 'Điều 27 khoản 6', phong: ['phong-qlhd-xd'], trangThai: 'chua', nguonTen: 'câu dẫn chiếu' },
  { ma: 'nd212-pl3-04', vanBan: ND212, phuLuc: 'III', so: '04, 07', ten: 'Đơn đề nghị cấp giấy phép hoạt động xây dựng (nhà thầu nước ngoài)', benLap: 'nha_thau', canCu: 'Điều về hồ sơ cấp giấy phép hoạt động xây dựng', phong: ['phong-qlhd-xd'], trangThai: 'chua', nguonTen: 'câu dẫn chiếu' },
  { ma: 'nd212-pl3-06', vanBan: ND212, phuLuc: 'III', so: '06', ten: 'Giấy ủy quyền (người không phải đại diện theo pháp luật của nhà thầu nước ngoài)', benLap: 'nha_thau', canCu: 'Điều về hồ sơ cấp giấy phép hoạt động xây dựng', phong: ['phong-qlhd-xd'], trangThai: 'chua', nguonTen: 'câu dẫn chiếu' },
  { ma: 'nd212-pl3-08', vanBan: ND212, phuLuc: 'III', so: '08, 09', ten: 'Giấy phép hoạt động xây dựng (nhà thầu nước ngoài)', benLap: 'co_quan_chuyen_mon', canCu: 'Điều về cấp giấy phép hoạt động xây dựng', phong: ['phong-qlhd-xd'], trangThai: 'chua', nguonTen: 'câu dẫn chiếu' },
  { ma: 'nd212-pl3-10', vanBan: ND212, phuLuc: 'III', so: '10', ten: 'Giấy phép điều chỉnh hoạt động xây dựng', benLap: 'co_quan_chuyen_mon', canCu: 'Điều về điều chỉnh giấy phép hoạt động xây dựng', phong: ['phong-qlhd-xd'], trangThai: 'chua', nguonTen: 'câu dẫn chiếu' },
  { ma: 'nd212-pl3-11', vanBan: ND212, phuLuc: 'III', so: '11', ten: 'Đơn đề nghị điều chỉnh giấy phép hoạt động xây dựng', benLap: 'nha_thau', canCu: 'Điều về điều chỉnh giấy phép hoạt động xây dựng', phong: ['phong-qlhd-xd'], trangThai: 'chua', nguonTen: 'câu dẫn chiếu' },
  { ma: 'nd212-pl3-12', vanBan: ND212, phuLuc: 'III', so: '12', ten: 'Thông báo kết thúc hợp đồng, chấm dứt hoạt động văn phòng điều hành của nhà thầu nước ngoài', benLap: 'nha_thau', canCu: 'Điều về nghĩa vụ nhà thầu nước ngoài', phong: ['phong-qlhd-xd'], trangThai: 'chua', nguonTen: 'câu dẫn chiếu' },
  { ma: 'nd212-pl3-13', vanBan: ND212, phuLuc: 'III', so: '13', ten: 'Thông báo văn phòng điều hành của nhà thầu nước ngoài', benLap: 'nha_thau', canCu: 'Điều về nghĩa vụ nhà thầu nước ngoài', phong: ['phong-qlhd-xd'], trangThai: 'chua', nguonTen: 'câu dẫn chiếu' },
]

export const NHAN_BEN_LAP: Record<BenLap, string> = {
  co_quan_chuyen_mon: 'Sở ban hành',
  to_chuc_ca_nhan: 'Tổ chức/cá nhân nộp',
  chu_dau_tu: 'Chủ đầu tư lập',
  nha_thau: 'Nhà thầu lập',
  nguoi_quyet_dinh_dau_tu: 'Người quyết định đầu tư',
}

export function mauGocTheoPhong(phongKey: string): MauGoc[] {
  return DANH_MUC_MAU_GOC.filter((m) => m.phong.includes(phongKey))
}

export function getMauGoc(ma: string): MauGoc | undefined {
  return DANH_MUC_MAU_GOC.find((m) => m.ma === ma)
}
