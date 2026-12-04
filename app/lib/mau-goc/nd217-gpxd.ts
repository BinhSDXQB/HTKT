// HỒ SƠ CẤP GIẤY PHÉP XÂY DỰNG tại Sở: cấp MỚI (Mẫu 03 PL II) và SỬA CHỮA, CẢI TẠO, DI DỜI (Mẫu 04 PL II —
// NĐ 217 Đ51, Đ61, Đ54 k1 b; thêm 24/11/2026) cho công trình không theo tuyến / theo tuyến, kể cả tôn giáo,
// tượng đài. Đọc NGUYÊN VĂN ngày 24/11/2026 từ kho VBPL:
//   - Luật Xây dựng số 135/2025/QH15: Đ43 k1, k2 (trường hợp miễn GPXD), k3 (thông báo khởi công), Đ44 k1
//     (điều kiện), Đ45 (trách nhiệm cơ quan cấp phép).
//   - NĐ 217/2026/NĐ-CP: Đ49 (nội dung GPXD, hiệu lực khởi công 12 tháng), Đ50 (điều kiện cấp mới),
//     Đ53 (thẩm quyền), Đ54 (trình tự, thời hạn), Đ55 (giấy tờ đất), Đ56, Đ57 (hồ sơ), Phụ lục II
//     Mẫu số 01 (đơn), Mẫu số 03 (giấy phép).
// CÓ THỜI HẠN (Mẫu 05 PL II, thêm 24/11/2026): Luật Đ43 k1 c, Đ44 k2; NĐ 217 Đ52, Đ62, Đ54 k1 b. Quy mô, chiều cao,
// thời hạn tồn tại do UBND tỉnh quy định (Đ52 k1 b, k5) — tra cứu web 24/11/2026 CHƯA thấy quy định mới của UBND
// tỉnh Quảng Trị theo NĐ 217 → cán bộ NHẬP TAY văn bản căn cứ và giới hạn, hệ thống không tự điền (người dùng chốt).
// THEO DÕI THỜI HẠN TỒN TẠI (Đ52 k3, thêm 26/11/2026): giấy phép có thời hạn đã cấp → danh sách hết hạn / sắp hết hạn,
// ghi số, ngày thông báo gia hạn thời gian tồn tại. NĐ 217 KHÔNG có mẫu thông báo, KHÔNG quy định báo trước bao lâu:
// hệ thống không soạn văn bản, mốc "sắp hết" 90 ngày là QUY ƯỚC HỆ THỐNG. Mọi phát hiện ở phần này chỉ là cảnh báo
// (không chặn lưu, không làm giấy phép đã cấp đổi trạng thái).
// Chưa làm: nhà ở riêng lẻ (đa số thuộc UBND cấp xã), theo giai đoạn, cấp cho dự án, công trình ngầm.
// Không lưu số định danh cá nhân của chủ đầu tư là cá nhân, mã căn cước của người đại diện (dữ liệu nhạy cảm):
// giấy phép in chỗ trống.

import {
  type DinhNghiaForm, type DuLieuForm, type PhatHien, type QuyTac, type LuaChon,
  chuoi, rong, soTu, kiemTraForm,
} from '@/lib/form-thong-minh/kiem-tra'
import { type LichNghi, type NgayISO, congNgayLamViec, parseNgay, LICH_NGHI_CO_DINH } from '@/lib/form-thong-minh/ngay-lam-viec'
import { CAN_CU_ND217, CAP_CONG_TRINH } from './nd217-bcnckt'

const C = (s: string) => `${s} ${CAN_CU_ND217}`

/** Ngày NĐ 217/2026 có hiệu lực (Đ75 k1). Hồ sơ cấp, điều chỉnh, gia hạn, cấp lại GPXD nộp trước ngày này theo
 *  NĐ 175/2024 thì tiếp tục xử lý theo NĐ 175/2024 (Đ76 k19). */
export const NGAY_HIEU_LUC_ND217 = '2026-07-01'
const L = (s: string) => `${s} Luật Xây dựng năm 2025`
const LC = (pairs: [string, string][]): LuaChon[] => pairs.map(([value, label]) => ({ value, label }))

export const LOAI_CONG_TRINH_GP = LC([['khong_theo_tuyen', 'Công trình không theo tuyến'], ['theo_tuyen', 'Công trình theo tuyến']])
export const NHOM_DAC_THU = LC([
  ['thong_thuong', 'Công trình thông thường'],
  ['ton_giao', 'Công trình tôn giáo (chưa hỗ trợ công trình tín ngưỡng — Điều 57 khoản 2 điểm b)'],
  ['tuong_dai', 'Tượng đài, tranh hoành tráng'],
])
// Luật Đ43 k2 — nhãn rút gọn, giữ ký hiệu điểm để cán bộ đối chiếu nguyên văn.
export const MIEN_GPXD = LC([
  ['a', 'a) Công trình bí mật nhà nước; khẩn cấp, cấp bách; dự án đầu tư công đặc biệt; thủ tục đầu tư đặc biệt; công trình tạm; đất quốc phòng, an ninh'],
  ['b', 'b) Công trình thuộc dự án đầu tư công do Thủ tướng, người đứng đầu cơ quan trung ương, Bộ, Chủ tịch UBND các cấp quyết định đầu tư'],
  ['c', 'c) Công trình theo tuyến qua từ hai tỉnh trở lên; theo tuyến ngoài khu vực định hướng phát triển đô thị'],
  ['d', 'd) Công trình trên biển ngoài khơi đã được giao khu vực biển; cảng hàng không, công trình bảo đảm hoạt động bay'],
  ['dd', 'đ) Công trình quảng cáo không phải cấp phép theo pháp luật quảng cáo; hạ tầng kỹ thuật viễn thông thụ động'],
  ['e', 'e) Công trình thuộc dự án đã được cơ quan chuyên môn về xây dựng thẩm định BCNCKT (điều chỉnh) và đã được phê duyệt'],
  ['g', 'g) Công trình cấp IV, nhà ở riêng lẻ dưới 07 tầng, tổng diện tích sàn dưới 500 m2, ngoài các khu vực nêu tại điểm g'],
  ['h', 'h) Sửa chữa, cải tạo bên trong hoặc mặt ngoài không tiếp giáp đường đô thị có yêu cầu quản lý kiến trúc, không đổi công năng, không ảnh hưởng kết cấu'],
])
// NĐ 217 Đ55 — khoản 1..16 (nhãn rút gọn) + hai giấy tờ thay thế của Đ57 k1 b.
export const GIAY_TO_DAT = LC([
  ['k1', 'Khoản 1: Giấy chứng nhận QSDĐ, quyền sở hữu nhà ở và tài sản khác gắn liền với đất'],
  ['k2', 'Khoản 2: Giấy chứng nhận QSDĐ (và tài sản gắn liền) cấp qua các thời kỳ'],
  ['k3', 'Khoản 3: Giấy chứng nhận quyền sở hữu nhà ở và QSDĐ ở'],
  ['k4', 'Khoản 4: Giấy chứng nhận quyền sở hữu nhà ở / công trình xây dựng'],
  ['k5', 'Khoản 5: Giấy tờ đủ điều kiện cấp giấy chứng nhận (Điều 137 Luật Đất đai 2024...)'],
  ['k6', 'Khoản 6: Quyết định giao đất, cho thuê đất, chuyển mục đích (sau 01/7/2004); trúng đấu giá, đấu thầu'],
  ['k7', 'Khoản 7: Báo cáo hiện trạng sử dụng đất của tổ chức tôn giáo'],
  ['k8', 'Khoản 8: Giấy tờ xếp hạng, kiểm kê di tích (bảo quản, tu bổ, phục hồi)'],
  ['k9', 'Khoản 9: Văn bản chấp thuận địa điểm (quảng cáo, viễn thông, cột điện, trạm biến áp...)'],
  ['k10', 'Khoản 10: Giấy tờ đất của chủ rừng + hợp đồng thuê môi trường rừng'],
  ['k11', 'Khoản 11: Giấy tờ đất + phương án sử dụng đất đa mục đích (Điều 218 Luật Đất đai)'],
  ['k12', 'Khoản 12: Hợp đồng thuê đất / chấp thuận xây dựng trong phạm vi đất giao thông'],
  ['k13', 'Khoản 13: Văn bản xác định diện tích các loại đất'],
  ['k14', 'Khoản 14: Giấy tờ đất + hợp đồng thuê đất / thuê công trình'],
  ['k15', 'Khoản 15: Công trình phục vụ sản xuất nông nghiệp trên đất trồng lúa (quy định của UBND tỉnh)'],
  ['k16', 'Khoản 16: Giấy tờ hợp pháp khác theo pháp luật đất đai'],
  ['chap_thuan_tuyen', 'Văn bản chấp thuận vị trí và phương án tuyến (Điều 57 khoản 1 điểm b)'],
  ['thu_hoi_dat', 'Quyết định thu hồi đất của cơ quan có thẩm quyền (Điều 57 khoản 1 điểm b)'],
])
export const QUY_HOACH_D26 = LC([
  ['a', 'a) Quy hoạch chung / phân khu / chuyên ngành HTKT (dự án HTKT khung)'],
  ['b', 'b) Quy hoạch không gian ngầm / chuyên ngành HTKT / quy hoạch chung đô thị (công trình ngầm)'],
  ['c', 'c) Quy hoạch chi tiết ngành về kết cấu hạ tầng'],
  ['d', 'd) Quy hoạch tỉnh (phát triển kết cấu hạ tầng)'],
  ['dd', 'đ) Quy hoạch bảo quản, tu bổ, phục hồi di tích'],
  ['e', 'e) Quy hoạch hệ thống du lịch / lâm nghiệp (du lịch sinh thái trong rừng)'],
  ['g', 'g) Thiết kế đô thị riêng / quy chế quản lý kiến trúc'],
  ['h', 'h) Phương án tuyến, vị trí, mặt bằng tổng thể được chấp thuận'],
  ['i', 'i) Quy hoạch chi tiết / quy hoạch tổng mặt bằng'],
])
export const KET_QUA_GP = LC([['cap', 'Cấp giấy phép xây dựng'], ['khong_cap', 'Không cấp (thông báo lý do)']])
// Luật XD 2025 Đ43 k1 a, b; số giấy phép theo Mẫu 04: …/GPSC (GPCT; GPDD).
export const LOAI_CAP_PHEP = LC([
  ['moi', 'Cấp mới (giấy phép theo Mẫu số 03)'],
  ['sua_chua', 'Sửa chữa công trình (Mẫu số 04, số …/GPSC)'],
  ['cai_tao', 'Cải tạo công trình (Mẫu số 04, số …/GPCT)'],
  ['di_doi', 'Di dời công trình (Mẫu số 04, số …/GPDD)'],
])

const co = (d: DuLieuForm, k: string) => d[k] === true
const la = (d: DuLieuForm, k: string, ...v: string[]) => v.includes(chuoi(d[k]))
const khongTuyen = (d: DuLieuForm) => la(d, 'loaiCongTrinhGp', 'khong_theo_tuyen')
const theoTuyen = (d: DuLieuForm) => la(d, 'loaiCongTrinhGp', 'theo_tuyen')
const laToChuc = (d: DuLieuForm) => la(d, 'loaiChuDauTu', 'to_chuc')
const coThamTra = (d: DuLieuForm) => !rong(d.thuocDienThamTra) && !la(d, 'thuocDienThamTra', 'khong')
const choBoSung = (d: DuLieuForm) => !rong(d.ngayThongBaoBoSung) && rong(d.ngayNhanBoSung)
const laGiayToDat = (d: DuLieuForm) => /^k\d+$/.test(chuoi(d.giayToDat))
const CAP_THU_TU = ['IV', 'III', 'II', 'I', 'dac_biet']
/** Hồ sơ lưu trước khi có trường loaiCapPhep được coi là cấp mới. */
export const laCapMoi = (d: DuLieuForm) => rong(d.loaiCapPhep) || la(d, 'loaiCapPhep', 'moi')
export const laSuaCaiTao = (d: DuLieuForm) => la(d, 'loaiCapPhep', 'sua_chua', 'cai_tao')
export const laDiDoi = (d: DuLieuForm) => la(d, 'loaiCapPhep', 'di_doi')
/** Giấy phép xây dựng có thời hạn (Luật Đ43 k1 c) — kết hợp với cấp mới hoặc sửa chữa, cải tạo (NĐ 217 Đ52 k5). */
export const laCoThoiHan = (d: DuLieuForm) => co(d, 'coThoiHan')
const CAN_CU_UBND = LC([
  ['quy_dinh', 'Quy định của UBND tỉnh về quy mô, thời hạn tồn tại cho khu vực'],
  ['chap_thuan', 'Văn bản UBND tỉnh chấp thuận đối với công trình cụ thể'],
])
// Nội dung thiết kế theo mục 2.1/2.3 Mẫu 03 dùng cho cấp mới và sửa chữa, cải tạo (Mẫu 04 mục 3.1 dẫn chiếu Mẫu 03);
// di dời có mục 3.2 riêng.
const coThietKe = (d: DuLieuForm) => !laDiDoi(d)
const khongTuyenTk = (d: DuLieuForm) => khongTuyen(d) && coThietKe(d)
const theoTuyenTk = (d: DuLieuForm) => theoTuyen(d) && coThietKe(d)
/** Đ51 k1: sửa chữa, cải tạo giữ nguyên quy mô, chức năng hiện hữu → không xét điều kiện quy hoạch (Đ50 k2). */
const giuQuyMo = (d: DuLieuForm) => laSuaCaiTao(d) && co(d, 'giuNguyenQuyMo')
/** Không xét điều kiện phù hợp quy hoạch (Đ50 k2): sửa chữa, cải tạo giữ nguyên quy mô (Đ51 k1); giấy phép có
 *  thời hạn — Luật Đ44 k1 b "trừ trường hợp cấp giấy phép xây dựng có thời hạn", NĐ Đ52 k2 chỉ dẫn Đ50 k3, k4. */
const khongXetQuyHoach = (d: DuLieuForm) => giuQuyMo(d) || laCoThoiHan(d)
const dangNha = (d: DuLieuForm) => khongTuyenTk(d) && co(d, 'laDangNha')

// ───────────────────────── Thẩm quyền (Đ53) ─────────────────────────

export type CoQuanGp = 'so_xay_dung' | 'ubnd_xa' | 'bql_khu' | 'mien' | 'chua_du_thong_tin'
export type KetQuaThamQuyenGp = { coQuan: CoQuanGp; noiDung: string; canCu: string }

export function xacDinhThamQuyenGp(d: DuLieuForm): KetQuaThamQuyenGp {
  const mien = Array.isArray(d.mienGiayPhep) ? d.mienGiayPhep : []
  if (mien.length) {
    return { coQuan: 'mien', noiDung: `Công trình thuộc trường hợp được miễn giấy phép xây dựng (điểm ${mien.map((x) => (x === 'dd' ? 'đ' : x)).join(', ')}). Trước khi khởi công, chủ đầu tư gửi thông báo khởi công (điểm b, c: chỉ thông báo; các điểm còn lại: kèm hồ sơ tương ứng) — TRỪ công trình bí mật nhà nước, khẩn cấp, cấp bách, công trình tạm tại điểm a và nhà ở riêng lẻ của hộ gia đình, cá nhân.`, canCu: L('Điều 43 khoản 2, 3') }
  }
  if (co(d, 'trongKhuKinhTe')) return { coQuan: 'bql_khu', noiDung: 'Công trình trong khu công nghiệp, khu chế xuất, khu công nghệ cao, khu kinh tế được giao quản lý: Ban Quản lý cấp giấy phép.', canCu: C('Điều 53 khoản 2') }
  if (rong(d.loaiChuDauTu)) return { coQuan: 'chua_du_thong_tin', noiDung: 'Chưa chọn chủ đầu tư là tổ chức hay hộ gia đình, cá nhân.', canCu: C('Điều 53 khoản 1') }
  if (co(d, 'laNhaORiengLe') && !laToChuc(d)) return { coQuan: 'ubnd_xa', noiDung: 'Nhà ở riêng lẻ của hộ gia đình, cá nhân: UBND cấp xã cấp giấy phép.', canCu: C('Điều 53 khoản 1') }
  // Cấp mới: cấp cao nhất của dự án (Đ53 k4 c). Sửa chữa, cải tạo, di dời một công trình: cấp của chính công
  // trình, sau sửa chữa/cải tạo nếu thay đổi (Đ53 k4 d) — Codex 24/11/2026 Mẫu 04 #4.
  const khoaCap = laCapMoi(d) ? 'capCongTrinh' : 'capCongTrinhGp'
  if (rong(d[khoaCap])) return { coQuan: 'chua_du_thong_tin', noiDung: laCapMoi(d) ? 'Chưa chọn cấp công trình (dự án nhiều công trình: lấy công trình có cấp cao nhất).' : 'Chưa chọn cấp của công trình (sau sửa chữa, cải tạo nếu thay đổi cấp).', canCu: C(laCapMoi(d) ? 'Điều 53 khoản 4 điểm c' : 'Điều 53 khoản 4 điểm d') }
  if (la(d, khoaCap, 'III', 'IV')) return { coQuan: 'ubnd_xa', noiDung: 'Công trình cấp III, cấp IV: UBND cấp xã nơi có công trình cấp giấy phép.', canCu: C('Điều 53 khoản 1') }
  return { coQuan: 'so_xay_dung', noiDung: 'Thuộc thẩm quyền cấp giấy phép xây dựng của Sở Xây dựng.', canCu: C(laCapMoi(d) ? 'Điều 53 khoản 3, khoản 4 điểm c' : 'Điều 53 khoản 3, khoản 4 điểm d') }
}

// ───────────────────────── Thời hạn (Đ54) ─────────────────────────

export type MocGp = { ma: string; nhan: string; ngay: NgayISO | null; canCu: string; ghiChu?: string }

/**
 * Đ54 k1 b: thời gian cấp GPXD mới tính từ ngày nhận đủ hồ sơ hợp lệ — 10 ngày làm việc (07 với nhà ở
 * riêng lẻ). Đ54 k2: thẩm định hồ sơ trong 05 (03) ngày làm việc, thông báo bổ sung MỘT lần; người đề nghị
 * bổ sung trong 02 ngày làm việc kể từ ngày nhận thông báo; bổ sung không đạt → 01 ngày làm việc thông báo
 * lý do không cấp; cơ quan được hỏi ý kiến trả lời trong 02 ngày làm việc. NĐ không nói thời hạn 10 ngày có
 * tính lại sau bổ sung hay không (UNKNOWN) → hệ thống KHÔNG cộng thêm, chỉ ghi chú.
 */
export function tinhMocGp(d: DuLieuForm, lich: LichNghi = LICH_NGHI_CO_DINH): { moc: MocGp[]; thieuLichNghi: boolean } {
  const moc: MocGp[] = []
  let thieu = false
  const cong = (tu: string, n: number) => { const r = congNgayLamViec(tu, n, lich); if (r?.thieuLichNghi) thieu = true; return r?.han ?? null }
  const nhaO = co(d, 'laNhaORiengLe')
  const hopLe = chuoi(d.ngayHoSoHopLe) || null
  const goc = hopLe || chuoi(d.ngayTiepNhan) || null
  if (goc) {
    const tam = hopLe ? undefined : 'TẠM tính từ ngày tiếp nhận — nhập ngày nhận đủ hồ sơ hợp lệ để tính đúng.'
    moc.push({ ma: 'han_tham_dinh', nhan: `Hạn thẩm định hồ sơ, thông báo bổ sung một lần (${nhaO ? '03' : '05'} ngày làm việc)`, ngay: cong(goc, nhaO ? 3 : 5), canCu: C('Điều 54 khoản 2 điểm a, b'), ghiChu: tam })
    // Đ54 k1 b: nhà ở riêng lẻ 07; công trình còn lại: mới, di dời 10; sửa chữa, cải tạo 09 ngày làm việc.
    const soNgay = nhaO ? 7 : laSuaCaiTao(d) ? 9 : 10
    const thanTrong = !nhaO && laCoThoiHan(d) && laSuaCaiTao(d)
    moc.push({ ma: 'han_cap', nhan: `Hạn cấp giấy phép (${String(soNgay).padStart(2, '0')} ngày làm việc${thanTrong ? ' — mốc quản lý thận trọng' : ''})`, ngay: cong(goc, soNgay), canCu: C('Điều 54 khoản 1 điểm b'),
      ghiChu: [tam, 'NĐ không quy định tính lại thời hạn sau bổ sung — hệ thống không cộng thêm.',
        // Đ54 k1 b xếp "có thời hạn" vào nhóm 10 ngày và "sửa chữa, cải tạo" vào nhóm 09 ngày — chưa rõ giấy phép
        // sửa chữa, cải tạo CÓ THỜI HẠN theo nhóm nào (UNKNOWN) → lấy mốc ngắn hơn.
        thanTrong ? 'Sửa chữa, cải tạo có thời hạn: NĐ ghi "có thời hạn" 10 ngày, "sửa chữa, cải tạo" 09 ngày — hệ thống lấy mốc ngắn hơn (09) để quản lý nội bộ; chưa có hướng dẫn thống nhất.' : '',
      ].filter(Boolean).join(' ') })
  }
  const tb = chuoi(d.ngayThongBaoBoSung) || null
  if (tb) {
    const nhan = chuoi(d.ngayCdtNhanThongBao) || null
    moc.push({ ma: 'han_bo_sung', nhan: 'Hạn chủ đầu tư bổ sung hồ sơ (02 ngày làm việc)', ngay: cong(nhan || tb, 2), canCu: C('Điều 54 khoản 2 điểm b'),
      ghiChu: nhan ? 'Tính từ ngày nhận thông báo.' : 'TẠM tính từ ngày gửi thông báo.' })
  }
  if (boSungKhongDatHieuLuc(d)) {
    moc.push({ ma: 'han_bao_khong_cap', nhan: 'Hạn thông báo lý do không cấp (01 ngày làm việc)', ngay: cong(chuoi(d.ngayNhanBoSung), 1), canCu: C('Điều 54 khoản 2 điểm b') })
  }
  if (co(d, 'coLayYKien') && !rong(d.ngayGuiLayYKien)) {
    const nhanYK = chuoi(d.ngayCoQuanNhanYKien) || null
    moc.push({ ma: 'han_y_kien', nhan: 'Hạn cơ quan được hỏi trả lời (02 ngày làm việc, trừ khi pháp luật quy định khác)', ngay: cong(nhanYK || chuoi(d.ngayGuiLayYKien), 2), canCu: C('Điều 54 khoản 2 điểm c'),
      ghiChu: nhanYK ? 'Tính từ ngày cơ quan được hỏi nhận hồ sơ.' : 'TẠM tính từ ngày gửi — luật tính từ ngày cơ quan đó nhận hồ sơ.' })
  }
  return { moc, thieuLichNghi: thieu }
}

/** Trạng thái suy ra từ dữ liệu hồ sơ GPXD (không phải cờ tự đặt). */
// Codex 24/11/2026 #1: "Đã cấp" chỉ khi có số, ngày và hồ sơ đủ điều kiện xuất giấy phép; "Không cấp" chỉ khi
// có ngày và lý do. Thiếu một điều kiện thì vẫn là "Đang xử lý".
export function trangThaiGpxd(d: DuLieuForm): 'MOI' | 'DANG_XU_LY' | 'HOAN_THANH' | 'HUY' {
  const kq = kiemTraForm(FORM_HO_SO_GPXD, d)
  // "Không cấp" chỉ đóng hồ sơ khi ngày tháng hợp lệ, đúng thứ tự (Codex Mẫu 02 #5).
  const ngaySai = kq.loi.some((l) => /^(ngay|thu_tu_ngay):/.test(l.ma))
  if (la(d, 'ketQua', 'khong_cap') && !rong(d.ngayKetQua) && !rong(d.lyDoKhongCap) && !ngaySai) return 'HUY'
  if (la(d, 'ketQua', 'cap') && !rong(d.soGiayPhep) && !rong(d.ngayKetQua)) {
    if (dieuKienXuatGpxd(mauCuaHoSo(d), d, kq.loi, kq.canhBao).length === 0) return 'HOAN_THANH'
  }
  if (!rong(d.ngayThongBaoBoSung) || co(d, 'coLayYKien') || !rong(d.ketQua)) return 'DANG_XU_LY'
  return 'MOI'
}

// ───────────────────────── Định nghĩa form ─────────────────────────

export const FORM_HO_SO_GPXD: DinhNghiaForm = {
  ma: 'nd217-ho-so-gpxd',
  ten: 'Hồ sơ cấp giấy phép xây dựng',
  nhom: [
    {
      key: 'tiep_nhan', tieuDe: '1. Tiếp nhận đơn (Mẫu số 01 Phụ lục II)',
      moTa: 'Hồ sơ nộp trực tuyến tại Cổng Dịch vụ công quốc gia; chỉ nhận trực tiếp/bưu chính khi có sự cố khách quan, đột xuất (Điều 54 khoản 1, Điều 56 khoản 1).',
      truong: [
        { key: 'tenCongTrinh', label: 'Tên công trình', kieu: 'text', batBuoc: true, doDaiToiDa: 500, viTriMau: 'Mẫu 03 mục 2' },
        { key: 'loaiChuDauTu', label: 'Chủ đầu tư là', kieu: 'radio', batBuoc: true, luaChon: LC([['to_chuc', 'Tổ chức'], ['ca_nhan', 'Hộ gia đình, cá nhân']]), canCu: C('Điều 53 khoản 1') },
        { key: 'chuDauTu', label: 'Tên chủ đầu tư', kieu: 'text', batBuoc: true, doDaiToiDa: 300, viTriMau: 'Mẫu 01 mục 1; Mẫu 03 mục 1' },
        { key: 'maSoDoanhNghiep', label: 'Mã số doanh nghiệp', kieu: 'mst', viTriMau: 'Mẫu 03 mục 1', hienKhi: laToChuc, batBuocKhi: laToChuc },
        { key: 'diaChiChuDauTu', label: 'Địa chỉ chủ đầu tư (số nhà, đường/phố, phường/xã, tỉnh/thành phố)', kieu: 'text', batBuoc: true, doDaiToiDa: 300, viTriMau: 'Mẫu 03 mục 1' },
        { key: 'nguoiDaiDien', label: 'Người đại diện', kieu: 'text', doDaiToiDa: 200, viTriMau: 'Mẫu 01 mục 1; Mẫu 04 mục 1', hienKhi: laToChuc,
          goiY: 'Không nhập số định danh cá nhân, mã căn cước vào hệ thống — giấy phép để trống cho điền tay.' },
        { key: 'chucVuDaiDien', label: 'Chức vụ người đại diện', kieu: 'text', doDaiToiDa: 120, viTriMau: 'Mẫu 01 mục 1; Mẫu 04 mục 1', hienKhi: laToChuc },
        { key: 'dienThoai', label: 'Số điện thoại liên hệ', kieu: 'text', doDaiToiDa: 30, viTriMau: 'Mẫu 01 mục 1' },
        { key: 'ngayDon', label: 'Ngày đơn', kieu: 'date', batBuoc: true },
        { key: 'ngayTiepNhan', label: 'Ngày tiếp nhận hồ sơ', kieu: 'date', batBuoc: true, canCu: C('Điều 54 khoản 1 điểm a') },
        { key: 'apDungNd175', label: 'Xác nhận: hồ sơ đã nộp theo NĐ 175/2024 trước 01/7/2026 và chưa được giải quyết (xử lý theo NĐ 175)', kieu: 'checkbox', canCu: C('Điều 76 khoản 19'),
          hienKhi: (d) => { const tn = chuoi(d.ngayTiepNhan); return !!tn && tn < NGAY_HIEU_LUC_ND217 } },
        { key: 'hinhThucNop', label: 'Hình thức nộp', kieu: 'radio', batBuoc: true, canCu: C('Điều 54 khoản 1; Điều 56 khoản 1'),
          luaChon: LC([['truc_tuyen', 'Trực tuyến (Cổng DVC quốc gia)'], ['truc_tiep', 'Trực tiếp tại Bộ phận Một cửa'], ['buu_chinh', 'Bưu chính công ích']]) },
        { key: 'lyDoKhongTrucTuyen', label: 'Sự cố khách quan, đột xuất khiến không thực hiện được trực tuyến', kieu: 'text', doDaiToiDa: 300, canCu: C('Điều 54 khoản 1'),
          hienKhi: (d) => !rong(d.hinhThucNop) && !la(d, 'hinhThucNop', 'truc_tuyen'), batBuocKhi: (d) => !rong(d.hinhThucNop) && !la(d, 'hinhThucNop', 'truc_tuyen') },
      ],
    },
    {
      key: 'tham_quyen', tieuDe: '2. Loại công trình, miễn phép và thẩm quyền',
      truong: [
        { key: 'loaiCapPhep', label: 'Loại giấy phép đề nghị (để trống = cấp mới)', kieu: 'radio', luaChon: LOAI_CAP_PHEP, canCu: `${L('Điều 43 khoản 1 điểm a, b')}; ${C('Điều 51; Điều 61')}` },
        { key: 'coThoiHan', label: 'Đề nghị cấp giấy phép xây dựng CÓ THỜI HẠN (Mẫu số 05)', kieu: 'checkbox', canCu: `${L('Điều 43 khoản 1 điểm c; Điều 44 khoản 2')}; ${C('Điều 52; Điều 62')}`,
          hienKhi: (d) => !laDiDoi(d) || laCoThoiHan(d),
          goiY: 'Khu vực có quy hoạch đã phê duyệt, công bố nhưng chưa thực hiện, chưa có quyết định thu hồi đất. Dùng cho xây dựng mới hoặc sửa chữa, cải tạo.' },
        { key: 'giuNguyenQuyMo', label: 'Sửa chữa, cải tạo giữ nguyên quy mô, chức năng hiện hữu của công trình', kieu: 'checkbox', canCu: C('Điều 51 khoản 1'), hienKhi: laSuaCaiTao,
          goiY: 'Khi đó không xét điều kiện phù hợp quy hoạch (khoản 2 Điều 50).' },
        { key: 'loaiCongTrinhGp', label: 'Loại công trình đề nghị cấp phép', kieu: 'radio', batBuoc: true, luaChon: LOAI_CONG_TRINH_GP, viTriMau: 'Mẫu 01 mục 4.1 / 4.2' },
        { key: 'nhomDacThu', label: 'Nhóm công trình', kieu: 'select', batBuoc: true, luaChon: NHOM_DAC_THU, canCu: C('Điều 57 khoản 1, 2, 3') },
        { key: 'laNhaORiengLe', label: 'Công trình nhà ở riêng lẻ', kieu: 'checkbox', canCu: C('Điều 53 khoản 1; Điều 54 khoản 1 điểm b'),
          goiY: 'Hồ sơ nhà ở riêng lẻ theo Điều 60 chưa dựng ở đợt này; hệ thống chỉ dùng ô này để xác định thẩm quyền và thời hạn.' },
        { key: 'loaiCongTrinh', label: 'Loại công trình (theo phân loại)', kieu: 'text', batBuoc: true, doDaiToiDa: 200, viTriMau: 'Mẫu 03 mục 2.1/2.3' },
        { key: 'capCongTrinh', label: 'Cấp công trình cao nhất của dự án (để xác định thẩm quyền)', kieu: 'select', luaChon: CAP_CONG_TRINH, canCu: C('Điều 53 khoản 4 điểm c'),
          hienKhi: laCapMoi, batBuocKhi: laCapMoi },
        { key: 'capCongTrinhGp', label: 'Cấp của công trình đề nghị cấp phép, sau sửa chữa/cải tạo nếu có (in trên giấy phép)', kieu: 'select', batBuoc: true, luaChon: CAP_CONG_TRINH, canCu: C('Điều 49 khoản 4; Điều 53 khoản 4 điểm d'), viTriMau: 'Mẫu 03 mục 2; Mẫu 04 mục 3.1',
          goiY: 'Sửa chữa, cải tạo, di dời: thẩm quyền xác định theo cấp này (sửa chữa, cải tạo làm thay đổi cấp thì lấy cấp SAU sửa chữa, cải tạo).' },
        { key: 'trongKhuKinhTe', label: 'Nằm trong KCN, KCX, khu công nghệ cao, khu kinh tế được giao Ban Quản lý', kieu: 'checkbox', canCu: C('Điều 53 khoản 2') },
        { key: 'mienGiayPhep', label: 'Thuộc trường hợp miễn giấy phép xây dựng (nếu có)', kieu: 'multiselect', luaChon: MIEN_GPXD, canCu: L('Điều 43 khoản 2'),
          goiY: 'Đối chiếu nguyên văn khoản 2 Điều 43 Luật Xây dựng 2025 trước khi chọn.' },
        { key: 'maDinhDanhCongTrinh', label: 'Mã định danh công trình xây dựng', kieu: 'text', doDaiToiDa: 60, viTriMau: 'Mẫu 03 mục 2' },
      ],
    },
    {
      key: 'hien_trang', tieuDe: '2a. Hiện trạng công trình (Mẫu số 04 mục 2)', hienKhi: (d) => !laCapMoi(d),
      moTa: 'Thông tin công trình hiện hữu trước khi sửa chữa, cải tạo hoặc di dời.',
      truong: [
        { key: 'hienTrang', label: 'Hiện trạng công trình (mô tả chung)', kieu: 'textarea', batBuoc: true, doDaiToiDa: 3000, viTriMau: 'Mẫu 04 mục 2' },
        { key: 'loDatSo', label: 'Lô đất số', kieu: 'text', doDaiToiDa: 100, viTriMau: 'Mẫu 04 mục 2' },
        { key: 'htCapCongTrinh', label: 'Cấp công trình hiện trạng', kieu: 'select', batBuoc: true, luaChon: CAP_CONG_TRINH, viTriMau: 'Mẫu 04 mục 2' },
        { key: 'htDienTichXayDung', label: 'Diện tích xây dựng hiện trạng', kieu: 'number', min: 0, donVi: 'm2', viTriMau: 'Mẫu 04 mục 2' },
        { key: 'htTongDienTichSan', label: 'Tổng diện tích sàn hiện trạng (công trình dạng nhà)', kieu: 'number', min: 0, donVi: 'm2', viTriMau: 'Mẫu 04 mục 2' },
        { key: 'htChiTietSan', label: 'Chi tiết diện tích sàn các tầng hầm, tầng trên mặt đất, tầng kỹ thuật, tầng lửng, tum', kieu: 'textarea', doDaiToiDa: 1000, viTriMau: 'Mẫu 04 mục 2' },
        { key: 'htChieuCao', label: 'Chiều cao công trình hiện trạng', kieu: 'number', min: 0, donVi: 'm', viTriMau: 'Mẫu 04 mục 2' },
        { key: 'htChiTietChieuCao', label: 'Chi tiết chiều cao các tầng hầm, tầng trên mặt đất, tầng lửng, tum', kieu: 'textarea', doDaiToiDa: 1000, viTriMau: 'Mẫu 04 mục 2' },
        { key: 'htSoTang', label: 'Số tầng hiện trạng (ghi rõ tầng hầm, tầng lửng, tum...)', kieu: 'text', doDaiToiDa: 200, viTriMau: 'Mẫu 04 mục 2' },
        { key: 'htThongTinKhac', label: 'Thông tin khác: chiều dài, cốt xây dựng, tĩnh không, chiều sâu... (theo loại công trình)', kieu: 'textarea', doDaiToiDa: 2000, viTriMau: 'Mẫu 04 mục 2' },
      ],
    },
    {
      key: 'co_thoi_han', tieuDe: '2b. Điều kiện giấy phép có thời hạn (Điều 52)', hienKhi: laCoThoiHan,
      moTa: 'Quy mô, chiều cao và thời hạn tồn tại do UBND tỉnh quy định cho từng khu vực hoặc chấp thuận cho công trình cụ thể. Hệ thống KHÔNG tự điền: nhập đúng văn bản căn cứ.',
      truong: [
        { key: 'qhChuaThucHien', label: 'Quy hoạch đã phê duyệt, công bố nhưng chưa thực hiện (tên quy hoạch; số, ngày quyết định phê duyệt)', kieu: 'textarea', batBuoc: true, doDaiToiDa: 1000,
          canCu: `${C('Điều 52 khoản 1 điểm a')}; ${L('Điều 44 khoản 2')}` },
        { key: 'canCuUbndTinh', label: 'Căn cứ của UBND tỉnh', kieu: 'radio', batBuoc: true, luaChon: CAN_CU_UBND, canCu: C('Điều 52 khoản 1 điểm b, khoản 5; Điều 62 khoản 1') },
        { key: 'vanBanUbndTinh', label: 'Số, ngày, trích yếu văn bản của UBND tỉnh', kieu: 'text', batBuoc: true, doDaiToiDa: 500, canCu: C('Điều 52 khoản 1 điểm b'),
          goiY: 'Tra cứu ngày 24/11/2026: chưa thấy quy định mới của UBND tỉnh Quảng Trị theo NĐ 217/2026. QĐ 30/2022/QĐ-UBND ban hành theo Luật Xây dựng 2014 — chỉ dùng khi đã xác nhận còn áp dụng.' },
        { key: 'quyMoTheoUbnd', label: 'Quy mô, chiều cao cho phép theo văn bản trên (chép đúng nội dung áp dụng cho khu vực/công trình)', kieu: 'textarea', batBuoc: true, doDaiToiDa: 2000, canCu: C('Điều 52 khoản 1 điểm b, khoản 5') },
        { key: 'chieuCaoToiDaUbnd', label: 'Chiều cao tối đa cho phép (nếu văn bản có quy định)', kieu: 'number', min: 0, donVi: 'm', canCu: C('Điều 52 khoản 5') },
        // Codex Mẫu 05 #2: không tự quy "N năm" về ngày cấp — văn bản có thể tính từ mốc khác → cán bộ nhập NGÀY giới hạn.
        { key: 'hanTonTaiToiDaUbnd', label: 'Ngày giới hạn tồn tại tối đa theo văn bản trên (nếu xác định được)', kieu: 'date', canCu: C('Điều 52 khoản 1 điểm b, khoản 5'),
          goiY: 'Tự quy đổi theo đúng mốc tính trong văn bản (vd "05 năm kể từ ngày cấp" hay "đến hết kỳ quy hoạch"). Để trống nếu văn bản không quy định.' },
        { key: 'thoiHanTonTaiDen', label: 'Công trình được tồn tại đến ngày', kieu: 'date', batBuoc: true, viTriMau: 'Mẫu 05 mục 2', canCu: C('Điều 52 khoản 1 điểm b'),
          goiY: 'Phù hợp thời hạn do UBND tỉnh quy định và kế hoạch thực hiện quy hoạch.' },
        // Codex Mẫu 05 #1: ô đánh dấu không phân biệt "chưa kiểm tra" với "không có" → lựa chọn bắt buộc.
        { key: 'keHoachSdDatXa', label: 'Khu vực đã có kế hoạch sử dụng đất cấp xã chưa?', kieu: 'radio', batBuoc: true, canCu: C('Điều 52 khoản 4'),
          luaChon: LC([['khong', 'Chưa có (đã kiểm tra)'], ['co', 'Đã có']]) },
        { key: 'ngayPheDuyetKhsdd', label: 'Ngày phê duyệt kế hoạch sử dụng đất cấp xã', kieu: 'date', canCu: C('Điều 52 khoản 4'),
          hienKhi: (d) => la(d, 'keHoachSdDatXa', 'co'), batBuocKhi: (d) => laCapMoi(d) && la(d, 'keHoachSdDatXa', 'co') && co(d, 'qua02NamKhsdd') },
        { key: 'qua02NamKhsdd', label: 'Đã quá 02 năm liên tục kể từ ngày kế hoạch sử dụng đất cấp xã được phê duyệt mà chưa có quyết định thu hồi đất / chưa cho phép chuyển mục đích, và kế hoạch không được điều chỉnh, hủy bỏ (hoặc có nhưng không công bố)', kieu: 'checkbox', canCu: C('Điều 52 khoản 4'),
          hienKhi: (d) => la(d, 'keHoachSdDatXa', 'co') },
        { key: 'dk_chuaThuHoiDat', label: 'Đạt: thuộc khu vực có quy hoạch đã phê duyệt, công bố nhưng CHƯA thực hiện và CHƯA có quyết định thu hồi đất', kieu: 'checkbox', canCu: `${C('Điều 52 khoản 1 điểm a')}; ${L('Điều 44 khoản 2')}` },
        { key: 'dk_quyMoThoiHan', label: 'Đạt: quy mô, chiều cao và thời hạn tồn tại phù hợp văn bản của UBND tỉnh và thời hạn quy hoạch', kieu: 'checkbox', canCu: C('Điều 52 khoản 1 điểm b') },
        { key: 'dk_camKetPhaDo', label: 'Đạt: chủ đầu tư có cam kết tự phá dỡ công trình khi hết thời hạn tồn tại và có quyết định thu hồi đất', kieu: 'checkbox', canCu: C('Điều 52 khoản 1 điểm d') },
      ],
    },
    {
      key: 'thiet_ke', tieuDe: '3. Thiết kế và nội dung đề nghị cấp phép (Mẫu số 01 mục 3, 4)',
      truong: [
        { key: 'tenHoSoThietKe', label: 'Theo thiết kế (tên, ký hiệu hồ sơ thiết kế)', kieu: 'text', batBuocKhi: coThietKe, doDaiToiDa: 300, viTriMau: 'Mẫu 03 mục 2' },
        { key: 'toChucThietKe', label: 'Tổ chức/cá nhân lập thiết kế (di dời: tổ chức lập phương án di dời)', kieu: 'text', batBuoc: true, doDaiToiDa: 300, viTriMau: 'Mẫu 01 mục 3.1; Mẫu 03 "Do… lập"' },
        { key: 'maCcnlThietKe', label: 'Mã số chứng chỉ năng lực/hành nghề của tổ chức/cá nhân thiết kế', kieu: 'text', doDaiToiDa: 60, viTriMau: 'Mẫu 01 mục 3.1' },
        { key: 'chuNhiemThietKe', label: 'Chủ nhiệm, chủ trì thiết kế (tên, mã số chứng chỉ hành nghề)', kieu: 'textarea', batBuocKhi: coThietKe, doDaiToiDa: 1000, viTriMau: 'Mẫu 01 mục 3.1; Mẫu 03 mục 2' },
        { key: 'thuocDienThamTra', label: 'Công trình thuộc đối tượng phải thẩm tra thiết kế', kieu: 'radio', batBuoc: true, canCu: `${C('Điều 50 khoản 3')}; ${L('Điều 26 khoản 5')}`,
          luaChon: LC([['co', 'Có'], ['khong', 'Không'], ['khong_bat_buoc_co_tham_tra', 'Không bắt buộc nhưng có thẩm tra']]) },
        { key: 'donViThamDinhThamTra', label: 'Đơn vị thẩm định, thẩm tra', kieu: 'text', doDaiToiDa: 300, viTriMau: 'Mẫu 03 mục 2', batBuocKhi: coThamTra },
        { key: 'chuTriThamTra', label: 'Chủ trì thẩm tra thiết kế (tên, mã số chứng chỉ hành nghề)', kieu: 'textarea', doDaiToiDa: 1000, viTriMau: 'Mẫu 01 mục 3.2; Mẫu 03 mục 2', hienKhi: coThamTra, batBuocKhi: coThamTra },
        { key: 'viTriXayDung', label: 'Vị trí xây dựng (lô đất, địa chỉ; phường/xã, tỉnh)', kieu: 'textarea', batBuoc: true, doDaiToiDa: 1000, viTriMau: 'Mẫu 01 mục 2; Mẫu 03 mục 2' },
        { key: 'dienTichLoDat', label: 'Diện tích lô đất', kieu: 'number', min: 0, donVi: 'm2', viTriMau: 'Mẫu 01 mục 2' },
        // Không theo tuyến — Mẫu 01 mục 4.1; Mẫu 03 mục 2.1
        { key: 'noiDungSuaChua', label: 'Nội dung được phép sửa chữa, cải tạo', kieu: 'textarea', doDaiToiDa: 3000, viTriMau: 'Mẫu 04 mục 3.1', hienKhi: laSuaCaiTao, batBuocKhi: laSuaCaiTao },
        { key: 'dienTichXayDung', label: 'Diện tích xây dựng', kieu: 'number', min: 0, donVi: 'm2', viTriMau: 'Mẫu 01 mục 4.1', hienKhi: khongTuyenTk, batBuocKhi: khongTuyenTk },
        { key: 'cotXayDung', label: 'Cốt xây dựng (theo tuyến: ghi rõ qua từng khu vực; di dời: cốt của công trình di dời)', kieu: 'text', doDaiToiDa: 300, donVi: 'm', viTriMau: 'Mẫu 03 mục 2.1/2.3', batBuoc: true },
        { key: 'khoangLui', label: 'Khoảng lùi (nếu có)', kieu: 'text', doDaiToiDa: 100, donVi: 'm', viTriMau: 'Mẫu 03 mục 2.1; Mẫu 04 mục 3.2', hienKhi: (d) => khongTuyenTk(d) || laDiDoi(d) },
        { key: 'matDoXayDung', label: 'Mật độ xây dựng', kieu: 'text', doDaiToiDa: 60, viTriMau: 'Mẫu 03 mục 2.1', hienKhi: khongTuyenTk, canCu: C('Điều 49 khoản 7') },
        { key: 'heSoSuDungDat', label: 'Hệ số sử dụng đất', kieu: 'text', doDaiToiDa: 60, viTriMau: 'Mẫu 03 mục 2.1', hienKhi: khongTuyenTk, canCu: C('Điều 49 khoản 8') },
        { key: 'chiGioiDuongDo', label: 'Chỉ giới đường đỏ', kieu: 'text', doDaiToiDa: 200, viTriMau: 'Mẫu 03 mục 2.1; Mẫu 04 mục 3.2', hienKhi: (d) => khongTuyenTk(d) || laDiDoi(d), canCu: C('Điều 49 khoản 6') },
        { key: 'chiGioiXayDung', label: 'Chỉ giới xây dựng', kieu: 'text', doDaiToiDa: 200, viTriMau: 'Mẫu 03 mục 2.1; Mẫu 04 mục 3.2', hienKhi: (d) => khongTuyenTk(d) || laDiDoi(d), canCu: C('Điều 49 khoản 6') },
        { key: 'mauSac', label: 'Màu sắc công trình (nếu có)', kieu: 'text', doDaiToiDa: 200, viTriMau: 'Mẫu 03 mục 2.1', hienKhi: khongTuyenTk },
        { key: 'chieuSau', label: 'Chiều sâu công trình (công trình có tầng hầm / công trình ngầm theo tuyến)', kieu: 'text', doDaiToiDa: 200, viTriMau: 'Mẫu 03 mục 2.1/2.3', hienKhi: coThietKe },
        { key: 'laDangNha', label: 'Công trình dân dụng / có kết cấu dạng nhà', kieu: 'checkbox', canCu: C('Điều 49 khoản 9'), hienKhi: khongTuyenTk },
        { key: 'dienTichTang1', label: 'Diện tích xây dựng tầng 1 (tầng trệt)', kieu: 'number', min: 0, donVi: 'm2', viTriMau: 'Mẫu 03 mục 2.1', hienKhi: dangNha, batBuocKhi: dangNha },
        { key: 'tongDienTichSan', label: 'Tổng diện tích sàn (gồm tầng hầm, tầng lửng)', kieu: 'number', min: 0, donVi: 'm2', viTriMau: 'Mẫu 03 mục 2.1', hienKhi: dangNha, batBuocKhi: dangNha },
        { key: 'chieuCao', label: 'Chiều cao công trình (chiều cao tối đa toàn công trình)', kieu: 'number', min: 0, donVi: 'm', viTriMau: 'Mẫu 03 mục 2.1', hienKhi: dangNha, batBuocKhi: dangNha },
        { key: 'soTang', label: 'Số tầng (ghi rõ số tầng hầm, tầng lửng, tầng kỹ thuật, tum)', kieu: 'text', doDaiToiDa: 200, viTriMau: 'Mẫu 03 mục 2.1', hienKhi: dangNha, batBuocKhi: dangNha },
        // Theo tuyến — Mẫu 01 mục 4.2; Mẫu 03 mục 2.3
        { key: 'huongTuyen', label: 'Hướng tuyến công trình', kieu: 'textarea', doDaiToiDa: 2000, viTriMau: 'Mẫu 03 mục 2.3', hienKhi: theoTuyenTk, batBuocKhi: theoTuyenTk },
        { key: 'tongChieuDai', label: 'Tổng chiều dài công trình (ghi rõ qua từng khu vực, địa giới hành chính)', kieu: 'text', doDaiToiDa: 500, donVi: 'm', viTriMau: 'Mẫu 01 mục 4.2', hienKhi: theoTuyenTk, batBuocKhi: theoTuyenTk },
        { key: 'tinhKhong', label: 'Chiều cao tĩnh không của tuyến', kieu: 'text', doDaiToiDa: 300, donVi: 'm', viTriMau: 'Mẫu 01 mục 4.2', hienKhi: theoTuyenTk },
        { key: 'thoiGianHoanThanh', label: 'Dự kiến thời gian hoàn thành công trình', kieu: 'number', min: 1, soNguyen: true, donVi: 'tháng', batBuoc: true, viTriMau: 'Mẫu 01 mục 5; Mẫu 03 mục 4; Mẫu 04 mục 5' },
        // Di dời — Mẫu 01 mục 4.8; Mẫu 04 mục 3.2
        { key: 'diaDiemDiDoiDen', label: 'Địa điểm di dời tới (lô đất, địa chỉ)', kieu: 'textarea', doDaiToiDa: 1000, viTriMau: 'Mẫu 04 mục 3.2', hienKhi: laDiDoi, batBuocKhi: laDiDoi },
        { key: 'quyMoDiDoi', label: 'Quy mô công trình di dời (diện tích mặt bằng, chiều cao)', kieu: 'text', doDaiToiDa: 300, viTriMau: 'Mẫu 04 mục 3.2', hienKhi: laDiDoi, batBuocKhi: laDiDoi },
        { key: 'loDatDiDoiDen', label: 'Lô đất di dời đến (diện tích, ranh giới)', kieu: 'text', doDaiToiDa: 300, viTriMau: 'Mẫu 04 mục 3.2', hienKhi: laDiDoi },
        { key: 'cotNoiDen', label: 'Cốt xây dựng (công trình di dời đến)', kieu: 'text', doDaiToiDa: 100, donVi: 'm', viTriMau: 'Mẫu 04 mục 3.2', hienKhi: laDiDoi },
        { key: 'thoiGianDiDoiTu', label: 'Thời gian di dời từ ngày', kieu: 'date', viTriMau: 'Mẫu 04 mục 3.2', hienKhi: laDiDoi, batBuocKhi: laDiDoi },
        { key: 'thoiGianDiDoiDen', label: 'Thời gian di dời đến ngày', kieu: 'date', viTriMau: 'Mẫu 04 mục 3.2', hienKhi: laDiDoi, batBuocKhi: laDiDoi },
      ],
    },
    {
      key: 'ho_so', tieuDe: '4. Thành phần hồ sơ (Điều 56, 57, 61)', moTa: 'Đánh dấu tài liệu đã có. Mục chỉ hiện khi công trình thuộc trường hợp phải nộp.',
      truong: [
        { key: 'hs_don', label: 'a) Đơn đề nghị cấp giấy phép xây dựng theo Mẫu số 01 Phụ lục II', kieu: 'checkbox', canCu: C('Điều 57 khoản 1 điểm a; Điều 61 khoản 1') },
        { key: 'hs_donCoThoiHan', label: 'Đơn ghi đúng tiêu đề "Đơn đề nghị cấp giấy phép xây dựng có thời hạn"', kieu: 'checkbox', canCu: C('Điều 62 khoản 2'), hienKhi: laCoThoiHan },
        { key: 'giayToDat', label: 'b) Giấy tờ về đất đai (di dời: giấy tờ quyền sử dụng đất nơi công trình di dời đến)', kieu: 'select', batBuoc: true, luaChon: GIAY_TO_DAT, canCu: C('Điều 55; Điều 57 khoản 1 điểm b; Điều 61 khoản 2 điểm a, khoản 3 điểm a') },
        { key: 'soGiayToDat', label: 'Số, ngày, cơ quan cấp giấy tờ về đất đai, sở hữu công trình (in vào giấy phép)', kieu: 'text', doDaiToiDa: 300, viTriMau: 'Mẫu 03 mục 3; Mẫu 04 mục 4' },
        { key: 'datTrenCsdlQg', label: 'Giấy tờ đất đã có trên cơ sở dữ liệu quốc gia (chủ đầu tư không phải nộp)', kieu: 'checkbox', canCu: C('Điều 56 khoản 2'), hienKhi: laGiayToDat },
        { key: 'hs_datDai', label: 'Đã có trong hồ sơ bản tài liệu đã chọn ở trên (giấy tờ đất / văn bản chấp thuận vị trí, phương án tuyến / quyết định thu hồi đất)', kieu: 'checkbox', canCu: C('Điều 57 khoản 1 điểm b'), hienKhi: (d) => !(laGiayToDat(d) && co(d, 'datTrenCsdlQg')) },
        { key: 'hs_qdPheDuyetDuAn', label: 'c) Quyết định phê duyệt dự án', kieu: 'checkbox', canCu: C('Điều 57 khoản 1 điểm c'), hienKhi: coThietKe },
        { key: 'hs_banVeHienTrang', label: 'Bản vẽ hiện trạng các bộ phận công trình dự kiến sửa chữa, cải tạo đã được phê duyệt (tỷ lệ tương ứng bản vẽ xin phép)', kieu: 'checkbox', canCu: C('Điều 61 khoản 2 điểm b'), hienKhi: laSuaCaiTao },
        { key: 'hs_anhHienTrang', label: 'Ảnh chụp (tối thiểu 10 x 15 cm) hiện trạng công trình và công trình lân cận trước khi sửa chữa, cải tạo', kieu: 'checkbox', canCu: C('Điều 61 khoản 2 điểm b'), hienKhi: laSuaCaiTao },
        { key: 'hs_soHuuCongTrinh', label: 'Giấy tờ hợp pháp về sở hữu công trình được di dời', kieu: 'checkbox', canCu: C('Điều 61 khoản 3 điểm a'), hienKhi: laDiDoi },
        { key: 'hs_banVeHoanCong', label: 'Bản vẽ hoàn công công trình (nếu có) HOẶC bản vẽ thiết kế mô tả thực trạng công trình được di dời gồm mặt bằng, mặt cắt móng và bản vẽ kết cấu chịu lực chính; bản vẽ tổng mặt bằng địa điểm di dời tới; bản vẽ mặt bằng, mặt cắt móng tại địa điểm di dời đến', kieu: 'checkbox', canCu: C('Điều 61 khoản 3 điểm b'), hienKhi: laDiDoi },
        { key: 'hs_khaoSatChatLuong', label: 'Báo cáo khảo sát đánh giá chất lượng hiện trạng công trình (tổ chức có chức năng thiết kế/kiểm định)', kieu: 'checkbox', canCu: C('Điều 61 khoản 3 điểm c'), hienKhi: laDiDoi },
        { key: 'hs_phuongAnDiDoi', label: 'Phương án di dời (thuyết minh hiện trạng, giải pháp, an toàn, môi trường, tiến độ, bản vẽ biện pháp thi công di dời)', kieu: 'checkbox', canCu: C('Điều 61 khoản 3 điểm d'), hienKhi: laDiDoi },
        { key: 'hs_baoCaoThamTra', label: 'c) Báo cáo kết quả thẩm tra thiết kế xây dựng (bắt buộc khi có thẩm tra, kể cả thẩm tra không bắt buộc)', kieu: 'checkbox', canCu: C('Điều 56 khoản 4; Điều 57 khoản 1 điểm c'), hienKhi: coThamTra },
        { key: 'yeuCauPccc', label: 'Công trình có yêu cầu thủ tục hành chính về PCCC và CNCH', kieu: 'checkbox', canCu: C('Điều 57 khoản 1 điểm c'), hienKhi: coThietKe },
        { key: 'hs_pccc', label: 'c) Kết quả thủ tục hành chính về PCCC và CNCH đối với hồ sơ thiết kế', kieu: 'checkbox', canCu: C('Điều 57 khoản 1 điểm c'), hienKhi: (d) => coThietKe(d) && co(d, 'yeuCauPccc') },
        { key: 'yeuCauMoiTruong', label: 'Công trình có yêu cầu thủ tục hành chính về bảo vệ môi trường', kieu: 'checkbox', canCu: C('Điều 57 khoản 1 điểm c'), hienKhi: coThietKe },
        { key: 'hs_moiTruong', label: 'c) Kết quả thủ tục hành chính về bảo vệ môi trường', kieu: 'checkbox', canCu: C('Điều 57 khoản 1 điểm c'), hienKhi: (d) => coThietKe(d) && co(d, 'yeuCauMoiTruong') },
        { key: 'yeuCauVanHoa', label: 'Có yêu cầu ý kiến của cơ quan chuyên môn về văn hóa cấp tỉnh', kieu: 'checkbox', canCu: C('Điều 57 khoản 1 điểm c'), hienKhi: coThietKe },
        { key: 'hs_vanHoa', label: 'c) Văn bản ý kiến của cơ quan chuyên môn về văn hóa cấp tỉnh', kieu: 'checkbox', canCu: C('Điều 57 khoản 1 điểm c'), hienKhi: (d) => coThietKe(d) && co(d, 'yeuCauVanHoa') },
        { key: 'hs_banVe', label: 'd) Bộ bản vẽ thiết kế (tổng mặt bằng/sơ đồ tuyến, kiến trúc hoặc mặt cắt tuyến, móng, kết cấu chính, đấu nối HTKT)', kieu: 'checkbox', canCu: C('Điều 57 khoản 1 điểm d; Điều 61 khoản 2 điểm c'), hienKhi: coThietKe },
        { key: 'hs_chuKySo', label: 'Bản vẽ có chữ ký số của tổ chức, cá nhân thiết kế, đúng quy cách', kieu: 'checkbox', canCu: C('Điều 56 khoản 3') },
        { key: 'hs_tonGiao', label: 'Văn bản chấp thuận sự cần thiết xây dựng và quy mô của cơ quan chuyên môn về tín ngưỡng, tôn giáo cấp tỉnh', kieu: 'checkbox', canCu: C('Điều 57 khoản 2 điểm a'), hienKhi: (d) => coThietKe(d) && la(d, 'nhomDacThu', 'ton_giao') },
        { key: 'hs_tuongDai', label: 'Văn bản của cơ quan quản lý nhà nước về văn hóa theo pháp luật về hoạt động mỹ thuật', kieu: 'checkbox', canCu: C('Điều 57 khoản 3'), hienKhi: (d) => coThietKe(d) && la(d, 'nhomDacThu', 'tuong_dai') },
      ],
    },
    {
      key: 'xu_ly', tieuDe: '5. Thẩm định hồ sơ và điều kiện cấp phép (Điều 50, Điều 54)',
      moTa: 'Thông báo bổ sung chỉ một lần (thư điện tử hoặc tin nhắn). Mỗi điều kiện phải được cán bộ đối chiếu và xác nhận.',
      truong: [
        { key: 'ngayHoSoHopLe', label: 'Ngày nhận đủ hồ sơ hợp lệ', kieu: 'date', canCu: C('Điều 54 khoản 1 điểm b'),
          goiY: 'Mốc tính thời hạn cấp phép. Để trống thì hệ thống tạm tính từ ngày tiếp nhận.' },
        { key: 'ngayThongBaoBoSung', label: 'Ngày gửi thông báo bổ sung, hoàn chỉnh hồ sơ', kieu: 'date', canCu: C('Điều 54 khoản 2 điểm b') },
        { key: 'noiDungBoSung', label: 'Tài liệu còn thiếu / không đúng (mỗi dòng một nội dung)', kieu: 'textarea', doDaiToiDa: 5000,
          hienKhi: (d) => !rong(d.ngayThongBaoBoSung), batBuocKhi: (d) => !rong(d.ngayThongBaoBoSung) },
        { key: 'ngayCdtNhanThongBao', label: 'Ngày chủ đầu tư nhận thông báo', kieu: 'date', hienKhi: (d) => !rong(d.ngayThongBaoBoSung) },
        { key: 'ngayNhanBoSung', label: 'Ngày nhận hồ sơ bổ sung', kieu: 'date', hienKhi: (d) => !rong(d.ngayThongBaoBoSung) },
        { key: 'boSungKhongDat', label: 'Hồ sơ bổ sung không đáp ứng nội dung thông báo', kieu: 'checkbox', canCu: C('Điều 54 khoản 2 điểm b'), hienKhi: (d) => !rong(d.ngayNhanBoSung) },
        { key: 'coLayYKien', label: 'Có lấy ý kiến cơ quan quản lý nhà nước về lĩnh vực liên quan', kieu: 'checkbox', canCu: C('Điều 54 khoản 2 điểm a, c') },
        { key: 'coQuanLayYKien', label: 'Cơ quan được hỏi ý kiến, nội dung', kieu: 'text', doDaiToiDa: 300, hienKhi: (d) => co(d, 'coLayYKien'), batBuocKhi: (d) => co(d, 'coLayYKien') },
        { key: 'ngayGuiLayYKien', label: 'Ngày gửi văn bản lấy ý kiến', kieu: 'date', hienKhi: (d) => co(d, 'coLayYKien'), batBuocKhi: (d) => co(d, 'coLayYKien') },
        { key: 'ngayCoQuanNhanYKien', label: 'Ngày cơ quan được hỏi nhận hồ sơ', kieu: 'date', hienKhi: (d) => co(d, 'coLayYKien'), canCu: C('Điều 54 khoản 2 điểm c'),
          goiY: 'Để trống thì hệ thống TẠM tính từ ngày gửi. Pháp luật chuyên ngành có thể quy định thời hạn khác.' },
        { key: 'loaiQuyHoach', label: 'Quy hoạch đối chiếu (Điều 26 khoản 1)', kieu: 'select', luaChon: QUY_HOACH_D26, canCu: C('Điều 50 khoản 2 điểm a'), hienKhi: (d) => !khongXetQuyHoach(d) },
        { key: 'dk_datDai', label: 'Đạt: phù hợp mục đích sử dụng đất theo giấy tờ hợp pháp về đất đai', kieu: 'checkbox', canCu: `${C('Điều 50 khoản 1')}; ${L('Điều 44 khoản 1 điểm a')}` },
        { key: 'dk_quyHoach', label: 'Đạt: thiết kế phù hợp quy hoạch đã chọn', kieu: 'checkbox', canCu: `${C('Điều 50 khoản 2')}; ${L('Điều 44 khoản 1 điểm b')}`, hienKhi: (d) => !khongXetQuyHoach(d) },
        { key: 'dk_anToan', label: 'Đạt: an toàn kết cấu công trình và công trình lân cận; môi trường; PCCC; hạ tầng kỹ thuật, hành lang bảo vệ, khoảng cách an toàn', kieu: 'checkbox', canCu: `${C('Điều 50 khoản 3')}; ${L('Điều 44 khoản 1 điểm c')}` },
        { key: 'dk_thietKe', label: 'Đạt: thiết kế đã được lập, thẩm định, phê duyệt theo quy định', kieu: 'checkbox', canCu: C('Điều 50 khoản 4') },
        { key: 'doiChieuKhongApDung', label: 'Không có hồ sơ thiết kế đã thẩm định để đối chiếu (điểm a khoản 6 Điều 54 ghi "nếu có")', kieu: 'checkbox', canCu: C('Điều 54 khoản 6 điểm a') },
        { key: 'lyDoKhongDoiChieu', label: 'Căn cứ không có hồ sơ đã thẩm định', kieu: 'text', doDaiToiDa: 300, hienKhi: (d) => co(d, 'doiChieuKhongApDung'), batBuocKhi: (d) => co(d, 'doiChieuKhongApDung') },
        { key: 'dk_doiChieuBanVe', label: 'Đạt: bản vẽ xin phép khớp hồ sơ thiết kế đã thẩm định; đã thực hiện yêu cầu trong thông báo kết quả thẩm định', kieu: 'checkbox', canCu: C('Điều 54 khoản 6 điểm a'), hienKhi: (d) => !co(d, 'doiChieuKhongApDung') },
        { key: 'dk_pccc', label: 'Đạt: bản vẽ khớp bản vẽ được thẩm duyệt/thẩm định thiết kế PCCC', kieu: 'checkbox', canCu: C('Điều 54 khoản 6 điểm b'), hienKhi: (d) => coThietKe(d) && co(d, 'yeuCauPccc') },
        { key: 'dk_diDoiAnToan', label: 'Đạt: phương án di dời bảo đảm an toàn lao động, an toàn công trình di dời và lân cận, môi trường, hạ tầng kỹ thuật', kieu: 'checkbox', canCu: C('Điều 51 khoản 2'), hienKhi: laDiDoi },
        { key: 'dk_thamTra', label: 'Đạt: Báo cáo kết quả thẩm tra đầy đủ, hợp lệ', kieu: 'checkbox', canCu: C('Điều 54 khoản 6 điểm c'), hienKhi: (d) => la(d, 'thuocDienThamTra', 'co') },
      ],
    },
    {
      key: 'ket_qua', tieuDe: '6. Kết quả (Mẫu số 03 / Mẫu số 04 Phụ lục II)',
      truong: [
        { key: 'ketQua', label: 'Kết quả', kieu: 'radio', luaChon: KET_QUA_GP },
        { key: 'lyDoKhongCap', label: 'Lý do không cấp', kieu: 'textarea', doDaiToiDa: 5000, hienKhi: (d) => la(d, 'ketQua', 'khong_cap'), batBuocKhi: (d) => la(d, 'ketQua', 'khong_cap') },
        { key: 'soGiayPhep', label: 'Số giấy phép (phần trước "/GPXD", "/GPSC", "/GPCT", "/GPDD")', kieu: 'text', doDaiToiDa: 30, hienKhi: (d) => la(d, 'ketQua', 'cap') },
        { key: 'ngayKetQua', label: 'Ngày cấp / ngày thông báo không cấp', kieu: 'date', hienKhi: (d) => !rong(d.ketQua) },
        { key: 'chucDanhKy', label: 'Chức danh người ký', kieu: 'text', doDaiToiDa: 120, goiY: 'vd: KT. GIÁM ĐỐC / PHÓ GIÁM ĐỐC', hienKhi: (d) => la(d, 'ketQua', 'cap') },
        { key: 'nguoiKy', label: 'Họ tên người ký', kieu: 'text', doDaiToiDa: 120, hienKhi: (d) => la(d, 'ketQua', 'cap') },
      ],
    },
    {
      key: 'theo_doi_ton_tai', tieuDe: '7. Theo dõi thời hạn tồn tại (Điều 52 khoản 3)', hienKhi: (d) => laCoThoiHan(d) && la(d, 'ketQua', 'cap'),
      moTa: 'Hết thời hạn tồn tại ghi trong giấy phép mà quy hoạch chưa thực hiện: cơ quan đã cấp giấy phép thông báo gia hạn thời gian tồn tại (k3); chủ đầu tư được tiếp tục sử dụng công trình đến khi có quyết định thu hồi đất (k1 d). Nghị định không có mẫu thông báo — ghi lại văn bản đã ban hành (lần gần nhất; các lần trước ghi ở Ghi chú). Chủ đầu tư muốn xây dựng mới hoặc sửa chữa, cải tạo: lập hồ sơ cấp giấy phép có thời hạn mới, không ghi vào mục này (k3).',
      truong: [
        { key: 'qhVanChuaThucHien', label: 'Xác nhận: đến thời điểm thông báo gia hạn, quy hoạch vẫn CHƯA thực hiện và chưa có quyết định thu hồi đất', kieu: 'checkbox', canCu: C('Điều 52 khoản 3; khoản 1 điểm d') },
        { key: 'soThongBaoGiaHanTonTai', label: 'Số văn bản thông báo gia hạn thời gian tồn tại', kieu: 'text', doDaiToiDa: 60, canCu: C('Điều 52 khoản 3') },
        { key: 'ngayThongBaoGiaHanTonTai', label: 'Ngày thông báo gia hạn', kieu: 'date', canCu: C('Điều 52 khoản 3') },
        { key: 'giaHanTonTaiDen', label: 'Công trình được tiếp tục tồn tại đến ngày (theo thông báo gia hạn)', kieu: 'date', canCu: C('Điều 52 khoản 3'),
          goiY: 'Để trống nếu chưa gia hạn. Đối chiếu kế hoạch thực hiện quy hoạch và văn bản của UBND tỉnh.' },
        { key: 'ketThucTonTai', label: 'Đã có quyết định thu hồi đất hoặc công trình đã phá dỡ — ngừng theo dõi', kieu: 'checkbox', canCu: C('Điều 52 khoản 1 điểm d, khoản 4') },
        { key: 'ghiChuTonTai', label: 'Ghi chú (số quyết định thu hồi đất, tình hình thực hiện quy hoạch...)', kieu: 'textarea', doDaiToiDa: 2000 },
      ],
    },
  ],
  quyTac: [] as QuyTac[],
}

const ph = (ma: string, mucDo: PhatHien['mucDo'], noiDung: string, canCu?: string, truong?: string): PhatHien => ({ ma, mucDo, noiDung, canCu, truong })

/** Điều kiện Đ50, Đ54 k6 còn chưa xác nhận (theo trường hợp áp dụng). */
export function dieuKienChuaDat(d: DuLieuForm): string[] {
  const ds: [string, string, boolean][] = [
    ['dk_datDai', 'phù hợp mục đích sử dụng đất', true],
    ['dk_quyHoach', 'phù hợp quy hoạch', !khongXetQuyHoach(d)],
    ['dk_chuaThuHoiDat', 'quy hoạch chưa thực hiện, chưa có quyết định thu hồi đất', laCoThoiHan(d)],
    ['dk_quyMoThoiHan', 'quy mô, thời hạn tồn tại phù hợp văn bản UBND tỉnh', laCoThoiHan(d)],
    ['dk_camKetPhaDo', 'cam kết tự phá dỡ', laCoThoiHan(d)],
    ['dk_anToan', 'an toàn, môi trường, PCCC, hạ tầng', true],
    ['dk_thietKe', 'thiết kế đã thẩm định, phê duyệt', true],
    ['dk_doiChieuBanVe', 'bản vẽ khớp hồ sơ đã thẩm định', !(co(d, 'doiChieuKhongApDung') && !rong(d.lyDoKhongDoiChieu))],
    ['dk_pccc', 'bản vẽ khớp thẩm duyệt PCCC', coThietKe(d) && co(d, 'yeuCauPccc')],
    ['dk_thamTra', 'báo cáo thẩm tra hợp lệ', la(d, 'thuocDienThamTra', 'co')],
    ['dk_diDoiAnToan', 'phương án di dời bảo đảm an toàn', laDiDoi(d)],
  ]
  return ds.filter(([k, , ap]) => ap && !co(d, k)).map(([, t]) => t)
}

/** Bổ sung không đạt chỉ có hiệu lực khi đã nhập ngày nhận hồ sơ bổ sung (ô bị ẩn khi xoá ngày đó). */
export const boSungKhongDatHieuLuc = (d: DuLieuForm) => co(d, 'boSungKhongDat') && !rong(d.ngayNhanBoSung)

/**
 * Đ76 k19: hồ sơ ĐÃ NỘP THEO NĐ 175/2024 trước 01/7/2026 mà CHƯA được cấp thì tiếp tục xử lý theo NĐ 175. Hệ thống
 * không tự kết luận từ ngày tiếp nhận (Codex 24/11/2026 Mẫu 02 #9): cảnh báo để cán bộ kiểm tra; khi cán bộ xác nhận
 * (ô apDungNd175) thì chặn xuất mẫu NĐ 217. Dùng chung cho hồ sơ cấp và hồ sơ điều chỉnh/gia hạn/cấp lại.
 */
export const QUY_TAC_ND175: QuyTac = {
  ma: 'nd175',
  kiem: (d) => {
    const tn = chuoi(d.ngayTiepNhan)
    if (!tn || tn >= NGAY_HIEU_LUC_ND217) return null
    return co(d, 'apDungNd175')
      ? ph('nd175', 'loi', 'Đã xác nhận hồ sơ nộp theo NĐ 175/2024 trước 01/7/2026 và chưa được giải quyết: tiếp tục xử lý theo NĐ 175/2024/NĐ-CP — không dùng mẫu, thời hạn của NĐ 217.', C('Điều 75 khoản 1; Điều 76 khoản 19'), 'apDungNd175')
      : ph('nd175_kiem_tra', 'canh_bao', `Hồ sơ tiếp nhận ngày ${tn}, trước 01/7/2026: nếu đã nộp theo NĐ 175/2024 và chưa được giải quyết thì tiếp tục xử lý theo NĐ 175 — kiểm tra và đánh dấu ô xác nhận.`, C('Điều 76 khoản 19'), 'ngayTiepNhan')
  },
}
export const TRUONG_ND175 = { key: 'apDungNd175', label: 'Xác nhận: hồ sơ đã nộp theo NĐ 175/2024 trước 01/7/2026 và chưa được giải quyết (xử lý theo NĐ 175)', kieu: 'checkbox' as const,
  canCu: C('Điều 76 khoản 19'), hienKhi: (d: DuLieuForm) => { const tn = chuoi(d.ngayTiepNhan); return !!tn && tn < NGAY_HIEU_LUC_ND217 } }

FORM_HO_SO_GPXD.quyTac.push(
  {
    ma: 'tham_quyen',
    kiem: (d) => {
      const r = xacDinhThamQuyenGp(d)
      if (r.coQuan === 'so_xay_dung') return [ph('tham_quyen', 'thong_tin', r.noiDung, r.canCu), ph('phan_cap', 'thong_tin', 'UBND tỉnh được phân cấp thẩm quyền quản lý nhà nước trên địa bàn — kiểm tra quyết định phân cấp, ủy quyền về cấp giấy phép xây dựng của UBND tỉnh Quảng Trị (nếu có).', C('Điều 73 khoản 4 điểm a'))]
      if (r.coQuan === 'chua_du_thong_tin') return ph('tham_quyen', 'canh_bao', r.noiDung, r.canCu)
      return ph('tham_quyen', 'loi', `${r.noiDung} Sở không cấp giấy phép cho hồ sơ này — hướng dẫn chủ đầu tư, nêu rõ lý do.`, r.canCu, r.coQuan === 'mien' ? 'mienGiayPhep' : 'capCongTrinh')
    },
  },
  QUY_TAC_ND175,
  {
    ma: 'truc_tuyen',
    kiem: (d) => !rong(d.hinhThucNop) && !la(d, 'hinhThucNop', 'truc_tuyen')
      ? ph('truc_tuyen', 'thong_tin', 'Hồ sơ cấp phép thực hiện trực tuyến toàn trình; nhận trực tiếp/bưu chính chỉ khi có sự cố khách quan, đột xuất — ghi rõ sự cố.', C('Điều 54 khoản 1; Điều 56 khoản 1'))
      : null,
  },
  {
    ma: 'nha_o_rieng_le',
    kiem: (d) => co(d, 'laNhaORiengLe') && laToChuc(d)
      ? ph('nha_o_rieng_le', 'canh_bao', 'Nhà ở riêng lẻ của tổ chức: hồ sơ theo Điều 60 khoản 3 điểm b (chưa dựng ở đợt này) — đối chiếu thủ công thành phần hồ sơ.', C('Điều 60'))
      : null,
  },
  {
    ma: 'giay_to_dat_d61',
    // Văn bản chấp thuận vị trí, phương án tuyến / quyết định thu hồi đất chỉ là lựa chọn thay thế của Đ57 k1 b
    // (cấp mới). Đ61 k2 a, k3 a đòi giấy tờ hợp pháp về đất đai theo Đ55 — Codex 24/11/2026 Mẫu 04 #3.
    kiem: (d) => !laCapMoi(d) && !rong(d.giayToDat) && !laGiayToDat(d)
      ? ph('giay_to_dat_d61', 'loi', laDiDoi(d) ? 'Di dời: cần giấy tờ chứng minh quyền sử dụng đất nơi công trình di dời đến (một trong các loại tại Điều 55).' : 'Sửa chữa, cải tạo: cần một trong các loại giấy tờ hợp pháp về đất đai tại Điều 55.', C('Điều 55; Điều 61 khoản 2 điểm a, khoản 3 điểm a'), 'giayToDat')
      : null,
  },
  {
    ma: 'co_thoi_han',
    kiem: (d) => {
      if (!laCoThoiHan(d)) return null
      const out: PhatHien[] = []
      // Codex Mẫu 05 #3: NĐ không cấm thẳng di dời có thời hạn, chỉ giao tỉnh quy định quy mô cho xây mới, sửa chữa,
      // cải tạo → cảnh báo + đối chiếu thủ công; hệ thống chưa dựng nội dung di dời trong Mẫu 05 (chặn xuất).
      if (laDiDoi(d)) out.push(ph('co_thoi_han_di_doi', 'canh_bao', 'Di dời có thời hạn: NĐ 217 chỉ giao UBND tỉnh quy định quy mô cho xây dựng mới và sửa chữa, cải tạo — cần đối chiếu pháp lý thủ công; hệ thống chưa hỗ trợ xuất Mẫu 05 cho di dời.', C('Điều 52 khoản 4, khoản 5'), 'coThoiHan'))
      if (laCapMoi(d) && la(d, 'keHoachSdDatXa', 'co')) {
        if (!co(d, 'qua02NamKhsdd')) out.push(ph('co_thoi_han_khsdd', 'loi', 'Khu vực đã có kế hoạch sử dụng đất cấp xã: không cấp giấy phép có thời hạn để xây dựng mới, chỉ cấp để sửa chữa, cải tạo (trừ trường hợp quá 02 năm nêu tại khoản 4).', C('Điều 52 khoản 4'), 'keHoachSdDatXa'))
        else {
          // Codex Mẫu 05 #6: ngoại lệ 02 năm phải kiểm được bằng ngày phê duyệt kế hoạch, không chỉ một ô xác nhận.
          const pd = chuoi(d.ngayPheDuyetKhsdd); const tn = chuoi(d.ngayTiepNhan)
          if (/^\d{4}-\d{2}-\d{2}$/.test(pd) && tn) {
            const du2Nam = `${Number(pd.slice(0, 4)) + 2}${pd.slice(4) === '-02-29' ? '-02-28' : pd.slice(4)}`
            if (tn < du2Nam) out.push(ph('co_thoi_han_khsdd_2nam', 'loi', `Kế hoạch sử dụng đất cấp xã phê duyệt ngày ${pd}: đến ngày tiếp nhận ${tn} chưa đủ 02 năm (${du2Nam}) — chưa thuộc trường hợp ngoại lệ.`, C('Điều 52 khoản 4'), 'qua02NamKhsdd'))
          }
        }
      }
      // Đ52 k1 a: chưa có quyết định thu hồi đất; k1 c: giấy tờ hợp pháp về đất đai theo Đ55.
      if (la(d, 'giayToDat', 'thu_hoi_dat')) out.push(ph('co_thoi_han_thu_hoi', 'loi', 'Đã có quyết định thu hồi đất: không đủ điều kiện cấp giấy phép có thời hạn.', C('Điều 52 khoản 1 điểm a'), 'giayToDat'))
      else if (!rong(d.giayToDat) && !laGiayToDat(d)) out.push(ph('co_thoi_han_giay_to_dat', 'loi', 'Giấy phép có thời hạn cần giấy tờ hợp pháp về đất đai theo Điều 55 (không dùng văn bản chấp thuận phương án tuyến thay thế).', C('Điều 52 khoản 1 điểm c; Điều 55'), 'giayToDat'))
      const cc = soTu(d.chieuCao); const ccMax = soTu(d.chieuCaoToiDaUbnd)
      if (dangNha(d) && cc != null && ccMax != null && cc > ccMax) out.push(ph('co_thoi_han_chieu_cao', 'loi', `Chiều cao công trình ${cc} m vượt chiều cao tối đa ${ccMax} m theo văn bản của UBND tỉnh.`, C('Điều 52 khoản 1 điểm b'), 'chieuCao'))
      const den = chuoi(d.thoiHanTonTaiDen); const tran = chuoi(d.hanTonTaiToiDaUbnd)
      // Codex Mẫu 05 #5: chỉ so với ngày CẤP — ngày thông báo không cấp không phải mốc của giấy phép.
      const mocCap = la(d, 'ketQua', 'cap') ? chuoi(d.ngayKetQua) : ''
      if (den && mocCap && den <= mocCap) out.push(ph('thu_tu_ngay:thoiHanTonTaiDen', 'loi', `Ngày được tồn tại đến (${den}) phải sau ngày cấp giấy phép (${mocCap}).`, 'Mẫu số 05 mục 2', 'thoiHanTonTaiDen'))
      if (den && tran && den > tran) out.push(ph('co_thoi_han_vuot_tran', 'loi', `Công trình được tồn tại đến ${den}, quá ngày giới hạn ${tran} theo văn bản của UBND tỉnh.`, C('Điều 52 khoản 1 điểm b'), 'thoiHanTonTaiDen'))
      out.push(ph('co_thoi_han_don', 'thong_tin', 'Hồ sơ như cấp phép từng loại công trình (Điều 57); tiêu đề đơn đổi thành "Đơn đề nghị cấp giấy phép xây dựng có thời hạn". Hết thời hạn tồn tại mà quy hoạch chưa thực hiện: cơ quan đã cấp phép thông báo gia hạn thời gian tồn tại.', C('Điều 62 khoản 2; Điều 52 khoản 3')))
      return out
    },
  },
  {
    // Đ52 k3 — chỉ CẢNH BÁO: giấy phép đã cấp, không để phần theo dõi làm đổi trạng thái hay chặn xuất.
    ma: 'theo_doi_ton_tai',
    kiem: (d) => {
      const out: PhatHien[] = []
      if (!laCoThoiHan(d) || !la(d, 'ketQua', 'cap')) return out
      const goc = chuoi(d.thoiHanTonTaiDen); const gh = chuoi(d.giaHanTonTaiDen); const ngayTb = chuoi(d.ngayThongBaoGiaHanTonTai)
      const tran = chuoi(d.hanTonTaiToiDaUbnd)
      const coSoHoacNgay = !rong(d.soThongBaoGiaHanTonTai) || !!ngayTb
      if (gh && goc && gh <= goc) out.push(ph('ton_tai_gia_han_truoc_goc', 'canh_bao', `Ngày gia hạn tồn tại (${gh}) phải sau ngày tồn tại ghi trong giấy phép (${goc}).`, C('Điều 52 khoản 3'), 'giaHanTonTaiDen'))
      if (gh && (rong(d.soThongBaoGiaHanTonTai) || !ngayTb)) out.push(ph('ton_tai_thieu_thong_bao', 'canh_bao', 'Đã ghi ngày gia hạn tồn tại nhưng chưa ghi đủ số và ngày văn bản thông báo gia hạn — hệ thống chưa dùng ngày gia hạn cho danh sách theo dõi.', C('Điều 52 khoản 3'), 'soThongBaoGiaHanTonTai'))
      if ((gh || coSoHoacNgay) && !co(d, 'qhVanChuaThucHien')) out.push(ph('ton_tai_chua_xac_nhan_qh', 'canh_bao', 'Chưa xác nhận quy hoạch vẫn chưa thực hiện — điều kiện để thông báo gia hạn thời gian tồn tại; hệ thống chưa dùng ngày gia hạn cho danh sách theo dõi.', C('Điều 52 khoản 3'), 'qhVanChuaThucHien'))
      if (coSoHoacNgay && !gh) out.push(ph('ton_tai_thieu_ngay_gia_han', 'canh_bao', 'Đã ghi văn bản thông báo gia hạn nhưng chưa ghi công trình được tồn tại đến ngày nào.', C('Điều 52 khoản 3'), 'giaHanTonTaiDen'))
      const mocCap = chuoi(d.ngayKetQua)
      if (ngayTb && mocCap && ngayTb < mocCap) out.push(ph('ton_tai_thong_bao_truoc_cap', 'canh_bao', `Ngày thông báo gia hạn (${ngayTb}) trước ngày cấp giấy phép (${mocCap}).`, C('Điều 52 khoản 3'), 'ngayThongBaoGiaHanTonTai'))
      // Trần của văn bản UBND tỉnh lúc cấp phép có thể đã được thay bằng văn bản mới → chỉ cảnh báo để đối chiếu.
      if (gh && tran && gh > tran) out.push(ph('ton_tai_gia_han_vuot_tran', 'canh_bao', `Gia hạn đến ${gh}, quá ngày giới hạn ${tran} theo văn bản của UBND tỉnh đã dùng khi cấp phép — đối chiếu văn bản hiện hành.`, C('Điều 52 khoản 1 điểm b, khoản 5'), 'giaHanTonTaiDen'))
      return out
    },
  },
  {
    ma: 'so_lieu',
    kiem: (d) => {
      const out: PhatHien[] = []
      const t1 = soTu(d.dienTichTang1); const san = soTu(d.tongDienTichSan); const xd = soTu(d.dienTichXayDung); const lo = soTu(d.dienTichLoDat)
      if (dangNha(d) && t1 != null && san != null && t1 > san) out.push(ph('so_lieu_san', 'loi', 'Diện tích tầng 1 lớn hơn tổng diện tích sàn.', 'Mẫu số 03 mục 2.1', 'dienTichTang1'))
      const iMax = CAP_THU_TU.indexOf(chuoi(d.capCongTrinh)); const iGp = CAP_THU_TU.indexOf(chuoi(d.capCongTrinhGp))
      if (laCapMoi(d) && iMax >= 0 && iGp > iMax) out.push(ph('cap_vuot_cao_nhat', 'loi', 'Cấp của công trình xin phép cao hơn "cấp cao nhất của dự án" — sửa lại một trong hai.', C('Điều 53 khoản 4 điểm c'), 'capCongTrinhGp'))
      if (khongTuyenTk(d) && xd != null && lo != null && xd > lo) out.push(ph('so_lieu_lo_dat', 'canh_bao', 'Diện tích xây dựng lớn hơn diện tích lô đất — kiểm tra lại số liệu.', 'Mẫu số 01 mục 2, 4.1', 'dienTichXayDung'))
      return out
    },
  },
  {
    ma: 'ngay_hop_ly',
    kiem: (d) => {
      const out: PhatHien[] = []
      const truoc = (a: string, b: string, nhanA: string, nhanB: string) => {
        const x = chuoi(d[a]); const y = chuoi(d[b])
        // Mã riêng `thu_tu_ngay:` — `ngay:` là lỗi định dạng (chặn lưu) ở kiem-tra.ts.
        if (x && y && y < x) out.push(ph(`thu_tu_ngay:${b}`, 'loi', `${nhanB} (${y}) không thể trước ${nhanA} (${x}).`, undefined, b))
      }
      truoc('ngayDon', 'ngayTiepNhan', 'ngày đơn', 'Ngày tiếp nhận')
      truoc('ngayTiepNhan', 'ngayHoSoHopLe', 'ngày tiếp nhận', 'Ngày nhận đủ hồ sơ hợp lệ')
      truoc('ngayTiepNhan', 'ngayThongBaoBoSung', 'ngày tiếp nhận', 'Ngày thông báo bổ sung')
      truoc('ngayThongBaoBoSung', 'ngayCdtNhanThongBao', 'ngày thông báo bổ sung', 'Ngày chủ đầu tư nhận thông báo')
      truoc('ngayThongBaoBoSung', 'ngayNhanBoSung', 'ngày thông báo bổ sung', 'Ngày nhận hồ sơ bổ sung')
      truoc('ngayTiepNhan', 'ngayKetQua', 'ngày tiếp nhận', 'Ngày cấp/thông báo')
      if (laDiDoi(d)) truoc('thoiGianDiDoiTu', 'thoiGianDiDoiDen', 'ngày bắt đầu di dời', 'Ngày kết thúc di dời')
      return out
    },
  },
  {
    ma: 'thoi_han',
    kiem: (d) => {
      const out: PhatHien[] = []
      const m = tinhMocGp(d)
      const get = (ma: string) => m.moc.find((x) => x.ma === ma)?.ngay ?? null
      const tb = chuoi(d.ngayThongBaoBoSung); const hanTd = get('han_tham_dinh')
      if (tb && hanTd && tb > hanTd) out.push(ph('qua_han_tham_dinh', 'canh_bao', `Thông báo bổ sung ngày ${tb} muộn hơn hạn thẩm định hồ sơ (${hanTd}).`, C('Điều 54 khoản 2 điểm a, b'), 'ngayThongBaoBoSung'))
      const kq = chuoi(d.ngayKetQua); const hanCap = get('han_cap')
      if (kq && hanCap && kq > hanCap) out.push(ph('qua_han_cap', 'canh_bao', `Ngày cấp/thông báo ${kq} muộn hơn hạn ${hanCap}.`, C('Điều 54 khoản 1 điểm b'), 'ngayKetQua'))
      const nbs = chuoi(d.ngayNhanBoSung); const hanBs = get('han_bo_sung')
      if (nbs && hanBs && nbs > hanBs) out.push(ph('bo_sung_tre', 'canh_bao', `Chủ đầu tư nộp bổ sung ngày ${nbs}, quá hạn 02 ngày làm việc (${hanBs}) — xem xét thông báo lý do không cấp.`, C('Điều 54 khoản 2 điểm b'), 'ngayNhanBoSung'))
      if (m.thieuLichNghi) out.push(ph('lich_nghi', 'canh_bao', 'Lịch nghỉ lễ, Tết và nghỉ bù của năm liên quan chưa khai đủ: hạn tính được có thể SỚM hơn hạn thật.'))
      return out
    },
  },
  {
    ma: 'ho_so_du',
    kiem: (d) => {
      const thieu: string[] = []
      const can = (k: string, ten: string, dk = true) => { if (dk && !co(d, k)) thieu.push(ten) }
      can('hs_don', 'đơn Mẫu số 01')
      can('hs_donCoThoiHan', 'đơn ghi đúng tiêu đề "Đơn đề nghị cấp giấy phép xây dựng có thời hạn"', laCoThoiHan(d))
      if (!(laGiayToDat(d) && co(d, 'datTrenCsdlQg'))) can('hs_datDai', 'giấy tờ về đất đai / văn bản chấp thuận tuyến / quyết định thu hồi đất')
      can('hs_qdPheDuyetDuAn', 'quyết định phê duyệt dự án', coThietKe(d))
      can('hs_baoCaoThamTra', 'báo cáo kết quả thẩm tra', coThamTra(d))
      can('hs_pccc', 'kết quả thủ tục PCCC', coThietKe(d) && co(d, 'yeuCauPccc'))
      can('hs_moiTruong', 'kết quả thủ tục môi trường', coThietKe(d) && co(d, 'yeuCauMoiTruong'))
      can('hs_vanHoa', 'ý kiến cơ quan chuyên môn về văn hóa', coThietKe(d) && co(d, 'yeuCauVanHoa'))
      can('hs_banVe', 'bộ bản vẽ thiết kế', coThietKe(d))
      can('hs_chuKySo', 'chữ ký số trên bản vẽ')
      can('hs_tonGiao', 'văn bản chấp thuận của cơ quan tín ngưỡng, tôn giáo', coThietKe(d) && la(d, 'nhomDacThu', 'ton_giao'))
      can('hs_tuongDai', 'văn bản của cơ quan quản lý văn hóa (mỹ thuật)', coThietKe(d) && la(d, 'nhomDacThu', 'tuong_dai'))
      can('hs_banVeHienTrang', 'bản vẽ hiện trạng bộ phận dự kiến sửa chữa, cải tạo', laSuaCaiTao(d))
      can('hs_anhHienTrang', 'ảnh chụp hiện trạng công trình và công trình lân cận', laSuaCaiTao(d))
      can('hs_soHuuCongTrinh', 'giấy tờ sở hữu công trình di dời', laDiDoi(d))
      can('hs_banVeHoanCong', 'bản vẽ hoàn công/thực trạng và bản vẽ nơi di dời đến', laDiDoi(d))
      can('hs_khaoSatChatLuong', 'báo cáo khảo sát chất lượng hiện trạng', laDiDoi(d))
      can('hs_phuongAnDiDoi', 'phương án di dời', laDiDoi(d))
      return thieu.length ? ph('ho_so_thieu', 'canh_bao', `Hồ sơ còn thiếu: ${thieu.join('; ')}. Thông báo MỘT lần để bổ sung, hoàn chỉnh.`, C('Điều 54 khoản 2 điểm b; Điều 57; Điều 61')) : null
    },
  },
  {
    ma: 'ket_qua',
    kiem: (d) => {
      const out: PhatHien[] = []
      if (la(d, 'ketQua', 'cap')) {
        const dk = dieuKienChuaDat(d)
        if (dk.length) out.push(ph('cap_chua_du_dieu_kien', 'loi', `Chưa xác nhận đủ điều kiện cấp phép: ${dk.join('; ')}.`, `${C('Điều 50; Điều 54 khoản 6')}; ${L('Điều 44 khoản 1')}`, 'dk_datDai'))
        if (choBoSung(d)) out.push(ph('cap_khi_cho_bo_sung', 'loi', 'Đang chờ hồ sơ bổ sung — chưa đủ căn cứ cấp phép.', C('Điều 54 khoản 2 điểm b'), 'ketQua'))
        if (boSungKhongDatHieuLuc(d)) out.push(ph('cap_khi_bo_sung_khong_dat', 'loi', 'Hồ sơ bổ sung không đáp ứng: phải thông báo lý do không cấp.', C('Điều 54 khoản 2 điểm b'), 'ketQua'))
      }
      if (boSungKhongDatHieuLuc(d) && !la(d, 'ketQua', 'khong_cap')) out.push(ph('phai_bao_khong_cap', 'canh_bao', 'Hồ sơ bổ sung không đáp ứng: thông báo lý do không cấp trong 01 ngày làm việc.', C('Điều 54 khoản 2 điểm b'), 'ketQua'))
      return out
    },
  },
)

// ───────────────────────── Điều kiện xuất Mẫu 03 Phụ lục II ─────────────────────────

// ───────────────────────── Theo dõi thời hạn tồn tại (Đ52 k3) ─────────────────────────

/** Mốc báo "sắp hết thời hạn tồn tại" — QUY ƯỚC HỆ THỐNG (NĐ 217 không quy định báo trước bao lâu). */
export const SO_NGAY_SAP_HET_TON_TAI = 90
export type MucTonTai = 'het_han' | 'sap_het' | 'con_han' | 'can_ra_soat'
export type TheoDoiTonTai = {
  den: NgayISO | null; denGoc: NgayISO | null; daGiaHan: boolean; giaHanChuaDuCanCu: boolean; conNgay: number | null; muc: MucTonTai
}
const NGAY_MS = 86400000

/** Dấu hiệu giấy phép có thời hạn ĐÃ CẤP lấy thẳng từ dữ liệu hồ sơ (kết quả "cấp" + số + ngày cấp), KHÔNG dựa vào
 *  trạng thái xử lý — trạng thái có thể đổi khi quy tắc thẩm định đổi (Codex GM-07 #3). */
export const laGpCoThoiHanDaCap = (d: DuLieuForm) => laCoThoiHan(d) && la(d, 'ketQua', 'cap') && !rong(d.soGiayPhep) && !rong(d.ngayKetQua)

/** Gia hạn chỉ được dùng làm mốc khi đủ căn cứ: số + ngày thông báo + xác nhận quy hoạch chưa thực hiện (Đ52 k3). */
const giaHanDuCanCu = (d: DuLieuForm) => !rong(d.soThongBaoGiaHanTonTai) && !!parseNgay(chuoi(d.ngayThongBaoGiaHanTonTai)) && co(d, 'qhVanChuaThucHien')

/** Giấy phép có thời hạn đã cấp còn phải theo dõi. `null` khi không phải / đã ngừng theo dõi.
 *  Thiếu hoặc sai ngày tồn tại → `can_ra_soat` (không lặng lẽ bỏ khỏi danh sách — Codex GM-07 #3, #5). */
export function theoDoiTonTai(d: DuLieuForm, homNay: NgayISO): TheoDoiTonTai | null {
  if (!laGpCoThoiHanDaCap(d) || co(d, 'ketThucTonTai')) return null
  const denGoc = chuoi(d.thoiHanTonTaiDen); const dGoc = parseNgay(denGoc); const dNay = parseNgay(homNay)
  const gh = chuoi(d.giaHanTonTaiDen); const dGh = parseNgay(gh)
  const giaHanSauGoc = !!dGoc && !!dGh && dGh.getTime() > dGoc.getTime()
  const daGiaHan = giaHanSauGoc && giaHanDuCanCu(d)
  const giaHanChuaDuCanCu = !rong(d.giaHanTonTaiDen) && !daGiaHan
  if (!dGoc || !dNay) return { den: null, denGoc: dGoc ? denGoc : null, daGiaHan: false, giaHanChuaDuCanCu, conNgay: null, muc: 'can_ra_soat' }
  const dDen = daGiaHan ? dGh! : dGoc
  // "Tồn tại đến ngày X" gồm cả ngày X → hết hạn từ ngày X + 1.
  const conNgay = Math.round((dDen.getTime() - dNay.getTime()) / NGAY_MS)
  const muc: MucTonTai = conNgay < 0 ? 'het_han' : conNgay <= SO_NGAY_SAP_HET_TON_TAI ? 'sap_het' : 'con_han'
  return { den: daGiaHan ? gh : denGoc, denGoc, daGiaHan, giaHanChuaDuCanCu, conNgay, muc }
}

export type MauXuatGpxd = 'pl2-03' | 'pl2-04' | 'pl2-05'
export const TEN_MAU_GPXD: Record<MauXuatGpxd, string> = {
  'pl2-03': 'Mẫu 03 PL II — Giấy phép xây dựng mới',
  'pl2-04': 'Mẫu 04 PL II — Giấy phép sửa chữa, cải tạo, di dời',
  'pl2-05': 'Mẫu 05 PL II — Giấy phép xây dựng có thời hạn',
}

/** Mẫu giấy phép của hồ sơ: có thời hạn → Mẫu 05; cấp mới → Mẫu 03; sửa chữa, cải tạo, di dời → Mẫu 04 Phụ lục II. */
export function mauCuaHoSo(d: DuLieuForm): MauXuatGpxd { return laCoThoiHan(d) ? 'pl2-05' : laCapMoi(d) ? 'pl2-03' : 'pl2-04' }

export function dieuKienXuatGpxd(mau: MauXuatGpxd, d: DuLieuForm, loiForm: PhatHien[], canhBao: PhatHien[] = []): string[] {
  if (!Object.hasOwn(TEN_MAU_GPXD, mau)) return ['Mẫu không hỗ trợ.']
  const chan: string[] = []
  if (mau !== mauCuaHoSo(d)) chan.push(`Hồ sơ này dùng Mẫu số ${mauCuaHoSo(d).slice(-2)}, không dùng Mẫu số ${mau.slice(-2)} Phụ lục II.`)
  const tq = xacDinhThamQuyenGp(d)
  if (tq.coQuan !== 'so_xay_dung') chan.push(`Thẩm quyền: ${tq.noiDung}`)
  if (rong(d.tenCongTrinh) || rong(d.chuDauTu)) chan.push('Thiếu tên công trình hoặc chủ đầu tư.')
  if (!la(d, 'ketQua', 'cap')) chan.push('Chỉ xuất giấy phép khi kết quả là "Cấp giấy phép xây dựng".')
  if (laCoThoiHan(d) && laDiDoi(d)) chan.push('Di dời có thời hạn chưa được hỗ trợ xuất Mẫu số 05 — đối chiếu pháp lý và lập giấy phép thủ công.')
  if (co(d, 'laNhaORiengLe')) chan.push('Nhà ở riêng lẻ (hồ sơ Điều 60, mục 2.7 Mẫu 03) chưa được hỗ trợ ở đợt này — lập giấy phép thủ công.')
  for (const l of loiForm) chan.push(l.noiDung)
  for (const c of canhBao) if (c.ma === 'ho_so_thieu') chan.push(c.noiDung)
  return [...new Set(chan)]
}
