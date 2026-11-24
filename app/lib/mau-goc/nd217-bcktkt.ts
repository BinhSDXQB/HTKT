// HỒ SƠ THẨM ĐỊNH BÁO CÁO KINH TẾ - KỸ THUẬT khi UBND tỉnh (người quyết định đầu tư) giao Sở chủ trì.
// Đọc NGUYÊN VĂN ngày 24/11/2026 từ kho VBPL:
//   - Luật Xây dựng số 135/2025/QH15 (10/12/2025): Đ25 (nội dung BCKTKT), Đ26 k2, k3, k4, k5 (thẩm định của
//     người quyết định đầu tư; thẩm tra), Đ27 k2 (BCKTKT KHÔNG thẩm định tại cơ quan chuyên môn về xây dựng).
//   - NĐ 217/2026/NĐ-CP (19/6/2026): Đ26 (quy hoạch làm căn cứ), Đ27 k2, k3 (dự án chỉ cần lập BCKTKT),
//     Đ28 k3 c (dự án thành phần độc lập không được lập BCKTKT), Đ30 (nội dung), Đ31 k2, k3, k6 đ, k7 b, k8,
//     Đ73 k4 b (UBND tỉnh ban hành quy trình thẩm định), Phụ lục I Mẫu số 04 (văn bản đề nghị), Mẫu số 06
//     (thông báo kết quả, tham khảo).
// Hệ quả: Sở thẩm định BCKTKT với tư cách cơ quan ĐƯỢC NGƯỜI QUYẾT ĐỊNH ĐẦU TƯ GIAO, không theo Đ32–38 NĐ 217:
// không áp thời hạn Đ37, không dùng Mẫu 15/16. NĐ 217 không quy định thời hạn cho trường hợp này → cán bộ
// nhập hạn theo quy trình của UBND tỉnh (chưa có trong kho), hệ thống KHÔNG tự tính.

import {
  type DinhNghiaForm, type DuLieuForm, type PhatHien, type QuyTac, type LuaChon,
  chuoi, rong, soTu,
} from '@/lib/form-thong-minh/kiem-tra'
import { CAN_CU_ND217, CAP_CONG_TRINH, CAP_QUYET_DINH_DAU_TU, CHUYEN_NGANH, NHOM_DU_AN, KET_LUAN, phongTheoChuyenNganh } from './nd217-bcnckt'

const C = (s: string) => `${s} ${CAN_CU_ND217}`
const L = (s: string) => `${s} Luật Xây dựng năm 2025`
const LC = (pairs: [string, string][]): LuaChon[] => pairs.map(([value, label]) => ({ value, label }))

export const LOAI_DU_AN_BCKTKT = LC([
  ['dau_tu_cong', 'Dự án đầu tư công'],
  ['von_nsnn_khac', 'Dự án dùng vốn chi thường xuyên / vốn ngân sách nhà nước khác (không thuộc đầu tư công)'],
  ['ppp', 'Dự án PPP'],
  ['kinh_doanh', 'Dự án đầu tư kinh doanh'],
])
// Đ27 k2 NĐ 217 — chép sát câu chữ từng điểm.
export const TRUONG_HOP_BCKTKT = LC([
  ['ton_giao', 'a) Dự án đầu tư xây dựng sử dụng cho mục đích tôn giáo'],
  ['duoi_40_ty', 'b) Tổng mức đầu tư không quá 40 tỷ đồng (không gồm bồi thường, GPMB, tiền sử dụng đất)'],
  ['sua_chua_bao_tri', 'c) Dự án sửa chữa nhằm mục đích bảo trì có quy mô nhóm C'],
  ['nao_vet', 'd) Dự án nạo vét duy tu luồng hàng hải công cộng, đường thủy nội địa'],
  ['mua_sam', 'đ) Chủ yếu mua sắm hàng hóa, cung cấp dịch vụ, lắp đặt thiết bị; chi phí xây dựng dưới 10% tổng mức đầu tư và không quá 20 tỷ đồng'],
])
// Mẫu 04 mục I.5 chỉ nêu "toàn bộ dự án/một hoặc một số công trình"; chú thích 17 nêu thêm dự án thành phần,
// phân kỳ. Dự án thành phần ĐỘC LẬP giữ trong danh sách để bắt lỗi Đ28 k3 c.
export const PHAM_VI_BCKTKT = LC([
  ['toan_bo', 'Toàn bộ dự án'],
  ['mot_so_cong_trinh', 'Một hoặc một số công trình của dự án'],
  ['thanh_phan_khong_doc_lap', 'Dự án thành phần (không độc lập)'],
  ['giai_doan', 'Theo phân kỳ đầu tư'],
  ['thanh_phan_doc_lap', 'Dự án thành phần độc lập'],
])
export const NGUON_VON_BCKTKT = LC([
  ['dau_tu_cong', 'Vốn đầu tư công'], ['chi_thuong_xuyen', 'Vốn chi thường xuyên từ ngân sách nhà nước'],
  ['nsnn_khac', 'Vốn ngân sách nhà nước khác'], ['von_khac', 'Vốn khác'], ['ppp', 'Thực hiện theo phương thức PPP'],
])

const TY = 1_000_000_000
const co = (d: DuLieuForm, k: string) => d[k] === true
const la = (d: DuLieuForm, k: string, ...v: string[]) => v.includes(chuoi(d[k]))
/** Dự án có chọn điểm `v` của Đ27 k2 không (được chọn nhiều điểm — Codex 24/11/2026 #3). */
export const coDiem = (d: DuLieuForm, v: string) => Array.isArray(d.truongHopBcktkt) && d.truongHopBcktkt.includes(v)
const hienTongMucKhongGpmb = (d: DuLieuForm) => coDiem(d, 'duoi_40_ty')
const hienChiPhiXayDung = (d: DuLieuForm) => coDiem(d, 'mua_sam')
const laBaoTriKhongLapDuAn = (d: DuLieuForm) => coDiem(d, 'sua_chua_bao_tri') && co(d, 'baoTriKhongLapDuAn')
const coThamTra = (d: DuLieuForm) => !rong(d.thuocDienThamTra) && !la(d, 'thuocDienThamTra', 'khong')

// ───────────────────────── Diện lập BCKTKT (Đ27 k2) ─────────────────────────

export type KetQuaDien = { hopLe: boolean | null; noiDung: string; canCu: string; truong?: string }

/**
 * Dự án có thuộc trường hợp chỉ cần lập BCKTKT không. null = chưa đủ dữ liệu để kết luận.
 * Chọn được nhiều điểm: đạt MỘT điểm là thuộc diện; không đạt điểm đang xét chỉ có nghĩa là không thuộc
 * điểm đó, không tự kết luận "phải lập BCNCKT" (dự án tôn giáo trên 40 tỷ vẫn thuộc điểm a).
 */
export function xetDienBcktkt(d: DuLieuForm): KetQuaDien {
  if (la(d, 'phamViTrinh', 'thanh_phan_doc_lap')) {
    return { hopLe: false, noiDung: 'Dự án thành phần độc lập: quy mô không thuộc trường hợp được lập Báo cáo kinh tế - kỹ thuật → phải lập Báo cáo nghiên cứu khả thi.', canCu: C('Điều 28 khoản 3 điểm c'), truong: 'phamViTrinh' }
  }
  if (laBaoTriKhongLapDuAn(d)) {
    return { hopLe: false, noiDung: 'Công tác bảo trì thực hiện trên cơ sở thiết kế xây dựng của công trình hiện hữu hoặc không cần lập thiết kế: không phải lập dự án đầu tư xây dựng, nên không có BCKTKT để thẩm định.', canCu: C('Điều 27 khoản 4'), truong: 'baoTriKhongLapDuAn' }
  }
  const ds = Array.isArray(d.truongHopBcktkt) ? d.truongHopBcktkt : []
  if (!ds.length) return { hopLe: null, noiDung: 'Chưa chọn trường hợp dự án chỉ cần lập Báo cáo kinh tế - kỹ thuật.', canCu: C('Điều 27 khoản 2'), truong: 'truongHopBcktkt' }
  const kq = ds.map((th) => xetMotDiem(d, th))
  const dat = kq.filter((x) => x.hopLe === true)
  if (dat.length) return { hopLe: true, noiDung: dat.map((x) => x.noiDung).join(' '), canCu: dat.map((x) => x.canCu).join('; ') }
  const chua = kq.find((x) => x.hopLe === null)
  if (chua) return chua
  return {
    hopLe: false,
    noiDung: `${kq.map((x) => x.noiDung).join(' ')} Nếu dự án không thuộc điểm nào khác của khoản 2 Điều 27 thì phải lập Báo cáo nghiên cứu khả thi.`,
    canCu: kq.map((x) => x.canCu).join('; '), truong: kq[0].truong,
  }
}

function xetMotDiem(d: DuLieuForm, th: string): KetQuaDien {
  const k2 = (diem: string) => C(`Điều 27 khoản 2 điểm ${diem}`)
  if (th === 'ton_giao') return { hopLe: true, noiDung: 'Dự án sử dụng cho mục đích tôn giáo.', canCu: k2('a') }
  if (th === 'nao_vet') return { hopLe: true, noiDung: 'Dự án nạo vét duy tu luồng hàng hải công cộng, đường thủy nội địa.', canCu: k2('d') }
  if (th === 'duoi_40_ty') {
    const tm = soTu(d.tongMucKhongGpmb)
    if (tm == null) return { hopLe: null, noiDung: 'Nhập tổng mức đầu tư KHÔNG gồm chi phí bồi thường, giải phóng mặt bằng, tiền sử dụng đất để đối chiếu ngưỡng 40 tỷ đồng.', canCu: k2('b'), truong: 'tongMucKhongGpmb' }
    if (tm > 40 * TY) return { hopLe: false, noiDung: `Tổng mức đầu tư (không gồm bồi thường, GPMB, tiền sử dụng đất) ${tm.toLocaleString('vi-VN')} đồng vượt 40 tỷ đồng → không thuộc điểm b.`, canCu: k2('b'), truong: 'tongMucKhongGpmb' }
    return { hopLe: true, noiDung: 'Tổng mức đầu tư (không gồm bồi thường, GPMB, tiền sử dụng đất) không quá 40 tỷ đồng.', canCu: k2('b') }
  }
  if (th === 'sua_chua_bao_tri') {
    if (rong(d.nhomDuAn)) return { hopLe: null, noiDung: 'Chọn nhóm dự án: điểm c chỉ áp dụng cho dự án sửa chữa bảo trì quy mô nhóm C.', canCu: k2('c'), truong: 'nhomDuAn' }
    if (!la(d, 'nhomDuAn', 'C')) return { hopLe: false, noiDung: 'Dự án sửa chữa bảo trì nhưng không phải quy mô nhóm C → không thuộc điểm c.', canCu: k2('c'), truong: 'nhomDuAn' }
    return { hopLe: true, noiDung: 'Dự án sửa chữa nhằm mục đích bảo trì có quy mô nhóm C.', canCu: k2('c') }
  }
  if (th === 'mua_sam') {
    if (la(d, 'loaiDuAn', 'ppp') || la(d, 'nhomDuAn', 'qtqg', 'A')) {
      return { hopLe: false, noiDung: 'Điểm đ loại trừ dự án quan trọng quốc gia, dự án nhóm A, dự án PPP.', canCu: k2('đ'), truong: la(d, 'loaiDuAn', 'ppp') ? 'loaiDuAn' : 'nhomDuAn' }
    }
    const cp = soTu(d.chiPhiXayDung)
    const tm = soTu(d.tongMucDauTu)
    if (cp == null || tm == null) return { hopLe: null, noiDung: 'Nhập chi phí xây dựng (không gồm chi phí thiết bị) và tổng mức đầu tư để đối chiếu điểm đ.', canCu: k2('đ'), truong: cp == null ? 'chiPhiXayDung' : 'tongMucDauTu' }
    if (cp > 20 * TY) return { hopLe: false, noiDung: `Chi phí xây dựng ${cp.toLocaleString('vi-VN')} đồng vượt 20 tỷ đồng → không thuộc điểm đ.`, canCu: k2('đ'), truong: 'chiPhiXayDung' }
    if (!(cp < 0.1 * tm)) return { hopLe: false, noiDung: 'Chi phí xây dựng không dưới 10% tổng mức đầu tư → không thuộc điểm đ.', canCu: k2('đ'), truong: 'chiPhiXayDung' }
    return { hopLe: true, noiDung: 'Chi phí xây dựng dưới 10% tổng mức đầu tư và không quá 20 tỷ đồng.', canCu: k2('đ') }
  }
  return { hopLe: null, noiDung: `Trường hợp "${th}" không hợp lệ.`, canCu: C('Điều 27 khoản 2'), truong: 'truongHopBcktkt' }
}

/** Người quyết định đầu tư ghi ở Mẫu 04 có giống UBND/Chủ tịch UBND tỉnh không (chỉ để cảnh báo, không kết luận). */
export function nguoiQddtLaTinh(s: string): boolean {
  const x = s.normalize('NFC').toLowerCase()
  return /(ủy|uỷ) ban nhân dân tỉnh|ubnd tỉnh|chủ tịch (ủy|uỷ) ban nhân dân tỉnh|chủ tịch ubnd tỉnh/.test(x)
}

// ───────────────────────── Thẩm quyền ─────────────────────────

export type CoQuanBcktkt = 'so_duoc_giao' | 'khong_phai_so' | 'chua_du_thong_tin'
export type KetQuaThamQuyenBcktkt = { coQuan: CoQuanBcktkt; noiDung: string; canCu: string }

/**
 * BCKTKT không thẩm định tại cơ quan chuyên môn về xây dựng (Luật Đ27 k2). Sở chỉ thẩm định khi
 * Chủ tịch/UBND tỉnh là người quyết định đầu tư VÀ có văn bản giao Sở chủ trì (Luật Đ26 k3; NĐ 217 Đ31 k3).
 */
export function xacDinhThamQuyenBcktkt(d: DuLieuForm): KetQuaThamQuyenBcktkt {
  if (rong(d.loaiDuAn)) return { coQuan: 'chua_du_thong_tin', noiDung: 'Chưa chọn loại dự án.', canCu: L('Điều 26') }
  if (la(d, 'loaiDuAn', 'ppp')) {
    return { coQuan: 'khong_phai_so', noiDung: 'Dự án PPP: việc thẩm định BCKTKT của cơ quan có thẩm quyền thực hiện theo pháp luật về đầu tư theo phương thức đối tác công tư.', canCu: `${L('Điều 26 khoản 2')}; ${C('Điều 31 khoản 2')}` }
  }
  if (la(d, 'loaiDuAn', 'kinh_doanh')) {
    return { coQuan: 'khong_phai_so', noiDung: 'Dự án đầu tư kinh doanh: người quyết định đầu tư chịu trách nhiệm tổ chức thẩm định; BCKTKT không thẩm định tại cơ quan chuyên môn về xây dựng.', canCu: `${L('Điều 26 khoản 4; Điều 27 khoản 2')}` }
  }
  if (rong(d.capQuyetDinhDauTu)) return { coQuan: 'chua_du_thong_tin', noiDung: 'Chưa chọn cấp quyết định đầu tư.', canCu: C('Điều 31 khoản 3') }
  if (!la(d, 'capQuyetDinhDauTu', 'ubnd_tinh')) {
    const ai = la(d, 'capQuyetDinhDauTu', 'ubnd_xa') ? 'UBND cấp xã quyết định đầu tư: UBND cấp xã giao cơ quan chuyên môn trực thuộc thẩm định.' : 'Người quyết định đầu tư không phải UBND tỉnh: Sở không phải cơ quan trực thuộc người quyết định đầu tư.'
    return { coQuan: 'khong_phai_so', noiDung: ai, canCu: C('Điều 31 khoản 3') }
  }
  if (rong(d.vanBanGiaoChuTri)) {
    return { coQuan: 'chua_du_thong_tin', noiDung: 'UBND tỉnh quyết định đầu tư: Sở chỉ thẩm định khi có văn bản của người quyết định đầu tư giao Sở chủ trì — nhập văn bản giao.', canCu: C('Điều 31 khoản 3') }
  }
  // Hệ thống không đọc được nội dung văn bản giao (Codex #1): cán bộ phải xác nhận đã đối chiếu.
  if (!co(d, 'daDoiChieuVanBanGiao')) {
    return { coQuan: 'chua_du_thong_tin', noiDung: 'Chưa xác nhận đã đối chiếu văn bản giao: do người quyết định đầu tư ban hành, giao Sở chủ trì thẩm định BCKTKT của chính dự án này.', canCu: C('Điều 31 khoản 3') }
  }
  return {
    coQuan: 'so_duoc_giao',
    noiDung: 'Sở được người quyết định đầu tư giao chủ trì thẩm định Báo cáo kinh tế - kỹ thuật (không phải thẩm định của cơ quan chuyên môn về xây dựng).',
    canCu: `${la(d, 'loaiDuAn', 'dau_tu_cong') ? L('Điều 26 khoản 3') + '; ' : ''}${L('Điều 27 khoản 2')}; ${C('Điều 31 khoản 3')}`,
  }
}

// ───────────────────────── Định nghĩa form ─────────────────────────

export const FORM_HO_SO_BCKTKT: DinhNghiaForm = {
  ma: 'nd217-ho-so-bcktkt',
  ten: 'Hồ sơ thẩm định Báo cáo kinh tế - kỹ thuật',
  nhom: [
    {
      key: 'tiep_nhan', tieuDe: '1. Tiếp nhận văn bản đề nghị (Mẫu số 04)', moTa: 'Văn bản đề nghị thẩm định của cơ quan chuẩn bị dự án theo Mẫu số 04 Phụ lục I NĐ 217/2026.',
      truong: [
        { key: 'tenDuAn', label: 'Tên dự án / công trình của dự án', kieu: 'text', batBuoc: true, doDaiToiDa: 500, viTriMau: 'Mẫu 04 mục I.1' },
        { key: 'coQuanChuanBi', label: 'Cơ quan chuẩn bị dự án', kieu: 'text', batBuoc: true, doDaiToiDa: 300, viTriMau: 'Mẫu 04 mục I.7' },
        { key: 'lienHe', label: 'Địa chỉ, điện thoại liên hệ', kieu: 'text', doDaiToiDa: 300, viTriMau: 'Mẫu 04 mục I.7' },
        { key: 'soVanBanDeNghi', label: 'Số văn bản đề nghị thẩm định', kieu: 'text', batBuoc: true, doDaiToiDa: 60 },
        { key: 'ngayVanBanDeNghi', label: 'Ngày văn bản đề nghị', kieu: 'date', batBuoc: true },
        { key: 'ngayTiepNhan', label: 'Ngày Sở nhận hồ sơ', kieu: 'date', batBuoc: true },
        { key: 'nguoiQuyetDinhDauTu', label: 'Người quyết định đầu tư', kieu: 'text', batBuoc: true, doDaiToiDa: 300, viTriMau: 'Mẫu 04 mục I.6' },
      ],
    },
    {
      key: 'tham_quyen', tieuDe: '2. Diện lập BCKTKT và thẩm quyền',
      moTa: 'BCKTKT không thẩm định tại cơ quan chuyên môn về xây dựng (Điều 27 khoản 2 Luật Xây dựng 2025). Sở chỉ thẩm định khi UBND tỉnh quyết định đầu tư và giao Sở chủ trì.',
      truong: [
        { key: 'loaiDuAn', label: 'Loại dự án', kieu: 'select', batBuoc: true, luaChon: LOAI_DU_AN_BCKTKT, canCu: L('Điều 26 khoản 2, 3, 4') },
        { key: 'capQuyetDinhDauTu', label: 'Cấp quyết định đầu tư', kieu: 'select', batBuoc: true, luaChon: CAP_QUYET_DINH_DAU_TU, canCu: C('Điều 31 khoản 3') },
        { key: 'vanBanGiaoChuTri', label: 'Văn bản giao Sở chủ trì thẩm định (số, ngày, cơ quan ban hành)', kieu: 'text', doDaiToiDa: 300, canCu: C('Điều 31 khoản 3'),
          hienKhi: (d) => la(d, 'capQuyetDinhDauTu', 'ubnd_tinh'), batBuocKhi: (d) => la(d, 'capQuyetDinhDauTu', 'ubnd_tinh') },
        { key: 'daDoiChieuVanBanGiao', label: 'Đã đối chiếu: văn bản do người quyết định đầu tư ban hành, giao Sở chủ trì thẩm định BCKTKT của chính dự án này', kieu: 'checkbox', canCu: C('Điều 31 khoản 3'),
          hienKhi: (d) => la(d, 'capQuyetDinhDauTu', 'ubnd_tinh') },
        { key: 'truongHopBcktkt', label: 'Trường hợp chỉ cần lập Báo cáo kinh tế - kỹ thuật (chọn mọi điểm có thể áp dụng)', kieu: 'multiselect', batBuoc: true, luaChon: TRUONG_HOP_BCKTKT, canCu: C('Điều 27 khoản 2'),
          goiY: 'Đạt một điểm là thuộc diện. Người quyết định đầu tư được yêu cầu lập BCNCKT thay cho BCKTKT (Điều 27 khoản 3) — khi đó dùng hồ sơ BCNCKT.' },
        { key: 'baoTriKhongLapDuAn', label: 'Công tác bảo trì thực hiện trên cơ sở thiết kế xây dựng của công trình hiện hữu hoặc không cần lập thiết kế xây dựng', kieu: 'checkbox', canCu: C('Điều 27 khoản 4'),
          hienKhi: (d) => coDiem(d, 'sua_chua_bao_tri') },
        { key: 'tongMucKhongGpmb', label: 'Tổng mức đầu tư không gồm bồi thường, GPMB, tiền sử dụng đất', kieu: 'number', min: 0, donVi: 'đồng', canCu: C('Điều 27 khoản 2 điểm b'),
          hienKhi: hienTongMucKhongGpmb, batBuocKhi: hienTongMucKhongGpmb },
        { key: 'chiPhiXayDung', label: 'Chi phí xây dựng (không gồm chi phí thiết bị)', kieu: 'number', min: 0, donVi: 'đồng', canCu: C('Điều 27 khoản 2 điểm đ'),
          hienKhi: hienChiPhiXayDung, batBuocKhi: hienChiPhiXayDung },
        { key: 'nhomDuAn', label: 'Nhóm dự án', kieu: 'select', batBuoc: true, luaChon: NHOM_DU_AN, viTriMau: 'Mẫu 04 mục I.2', goiY: 'Theo văn bản chủ trương đầu tư; hệ thống không tự suy từ tổng mức đầu tư.' },
        { key: 'chuyenNganh', label: 'Chuyên ngành dự án (để phân công phòng thụ lý)', kieu: 'select', luaChon: CHUYEN_NGANH },
        { key: 'loaiCongTrinh', label: 'Loại công trình chính', kieu: 'text', batBuoc: true, doDaiToiDa: 200, viTriMau: 'Mẫu 04 mục I.2' },
        { key: 'capCongTrinh', label: 'Cấp công trình chính', kieu: 'select', batBuoc: true, luaChon: CAP_CONG_TRINH, viTriMau: 'Mẫu 04 mục I.2' },
        { key: 'thoiHanSuDung', label: 'Thời hạn sử dụng theo thiết kế của công trình chính', kieu: 'text', doDaiToiDa: 100, viTriMau: 'Mẫu 04 mục I.2' },
        { key: 'phamViTrinh', label: 'Phạm vi trình thẩm định', kieu: 'select', batBuoc: true, luaChon: PHAM_VI_BCKTKT, viTriMau: 'Mẫu 04 mục I.5', canCu: C('Điều 28 khoản 3 điểm c') },
      ],
    },
    {
      key: 'thong_tin', tieuDe: '3. Thông tin chung dự án (Mẫu số 04 mục I)',
      truong: [
        { key: 'maDinhDanh', label: 'Mã định danh dự án', kieu: 'text', doDaiToiDa: 60, viTriMau: 'Mẫu 04 mục I.3' },
        { key: 'quyMo', label: 'Quy mô đầu tư xây dựng (công suất, chỉ tiêu, giải pháp kỹ thuật chính)', kieu: 'textarea', batBuoc: true, doDaiToiDa: 5000, viTriMau: 'Mẫu 04 mục I.4' },
        { key: 'congTrinhTrinh', label: 'Công trình trình thẩm định: loại, cấp, thời hạn sử dụng theo thiết kế', kieu: 'textarea', doDaiToiDa: 3000, viTriMau: 'Mẫu 04 mục I.5',
          hienKhi: (d) => !rong(d.phamViTrinh) && !la(d, 'phamViTrinh', 'toan_bo'), batBuocKhi: (d) => !rong(d.phamViTrinh) && !la(d, 'phamViTrinh', 'toan_bo') },
        { key: 'diaDiem', label: 'Địa điểm xây dựng (địa danh cấp xã, tỉnh)', kieu: 'text', batBuoc: true, doDaiToiDa: 500, viTriMau: 'Mẫu 04 mục I.8' },
        { key: 'viTriHuongTuyen', label: 'Vị trí công trình trình thẩm định; điểm đầu, điểm cuối, hướng tuyến, điểm khống chế (công trình theo tuyến)', kieu: 'textarea', doDaiToiDa: 3000, viTriMau: 'Mẫu 04 mục I.8' },
        { key: 'dienTichDat', label: 'Diện tích sử dụng đất', kieu: 'number', min: 0, donVi: 'ha', viTriMau: 'Mẫu 04 mục I.8' },
        { key: 'tongMucDauTu', label: 'Tổng mức đầu tư xây dựng của dự án', kieu: 'number', min: 0, donVi: 'đồng', viTriMau: 'Mẫu 04 mục I.9',
          batBuocKhi: (d) => la(d, 'loaiDuAn', 'dau_tu_cong') || hienChiPhiXayDung(d) },
        { key: 'chiPhiHangMuc', label: 'Chi phí đầu tư hạng mục công trình trình thẩm định', kieu: 'number', min: 0, donVi: 'đồng', viTriMau: 'Mẫu 04 mục I.9',
          hienKhi: (d) => la(d, 'phamViTrinh', 'mot_so_cong_trinh') },
        { key: 'nguonVon', label: 'Nguồn vốn đầu tư', kieu: 'select', batBuoc: true, luaChon: NGUON_VON_BCKTKT, viTriMau: 'Mẫu 04 mục I.10' },
        { key: 'thoiGianThucHien', label: 'Thời gian thực hiện dự án; phân kỳ đầu tư; thời hạn hoạt động', kieu: 'text', doDaiToiDa: 300, viTriMau: 'Mẫu 04 mục I.11' },
        { key: 'quyChuan', label: 'Quy chuẩn kỹ thuật, tiêu chuẩn áp dụng', kieu: 'textarea', batBuoc: true, doDaiToiDa: 5000, viTriMau: 'Mẫu 04 mục I.12' },
        { key: 'nhaThauLap', label: 'Nhà thầu tư vấn lập BCKTKT, thiết kế bản vẽ thi công', kieu: 'text', batBuoc: true, doDaiToiDa: 300, viTriMau: 'Mẫu 04 mục I.13' },
        { key: 'mstNhaThauLap', label: 'Mã số doanh nghiệp nhà thầu lập BCKTKT', kieu: 'mst', batBuoc: true, viTriMau: 'Mẫu 04 mục I.13' },
        { key: 'nhaThauKhaoSat', label: 'Nhà thầu khảo sát xây dựng', kieu: 'text', batBuoc: true, doDaiToiDa: 300, viTriMau: 'Mẫu 04 mục I.14' },
        { key: 'mstNhaThauKhaoSat', label: 'Mã số doanh nghiệp nhà thầu khảo sát', kieu: 'mst', batBuoc: true, viTriMau: 'Mẫu 04 mục I.14' },
        { key: 'thuocDienThamTra', label: 'Công trình thuộc đối tượng phải thẩm tra thiết kế', kieu: 'radio', batBuoc: true, canCu: L('Điều 26 khoản 5'),
          luaChon: LC([['co', 'Có'], ['khong', 'Không'], ['khong_bat_buoc_co_tham_tra', 'Không bắt buộc nhưng có thẩm tra']]) },
        { key: 'nhaThauThamTra', label: 'Nhà thầu thẩm tra thiết kế', kieu: 'text', doDaiToiDa: 300, viTriMau: 'Mẫu 04 mục I.15', hienKhi: coThamTra, batBuocKhi: coThamTra },
        { key: 'mstNhaThauThamTra', label: 'Mã số doanh nghiệp nhà thầu thẩm tra', kieu: 'mst', viTriMau: 'Mẫu 04 mục I.15', hienKhi: coThamTra, batBuocKhi: coThamTra },
        { key: 'thongTinKhac', label: 'Các thông tin khác (nếu có)', kieu: 'textarea', doDaiToiDa: 3000, viTriMau: 'Mẫu 04 mục I.16; Mẫu 06 mục I.14' },
        { key: 'tomTatNoiDung', label: 'Tóm tắt nội dung cơ bản của BCKTKT (mục III của thông báo; để trống thì dùng "Quy mô đầu tư xây dựng")', kieu: 'textarea', doDaiToiDa: 8000, viTriMau: 'Mẫu 06 mục III' },
        { key: 'thongSoNha', label: 'Thông số công trình dạng nhà (diện tích XD, mật độ, tổng diện tích sàn, hệ số SDĐ, số tầng, chiều cao, chỉ giới, cốt XD, công năng)', kieu: 'textarea', doDaiToiDa: 5000, viTriMau: 'Mẫu 06 mục III' },
      ],
    },
    {
      key: 'ho_so', tieuDe: '4. Danh mục hồ sơ (Mẫu số 04 mục II)', moTa: 'Đánh dấu tài liệu đã có trong hồ sơ.',
      truong: [
        { key: 'hs_vanBanDeNghi', label: 'Văn bản đề nghị thẩm định theo Mẫu số 04', kieu: 'checkbox', canCu: 'Mẫu số 04 Phụ lục I' },
        { key: 'hs_chuTruong', label: 'Văn bản quyết định / chấp thuận chủ trương đầu tư (nếu có)', kieu: 'checkbox', canCu: C('Điều 30 khoản 1 điểm a') },
        { key: 'laCaiTaoGiuNguyen', label: 'Sửa chữa, cải tạo, nâng cấp hoặc xây thay thế công trình hiện có, GIỮ NGUYÊN mục tiêu, địa điểm, quy mô', kieu: 'checkbox', canCu: C('Điều 26 khoản 2') },
        { key: 'hs_quyHoach', label: 'Căn cứ quy hoạch lập dự án theo một trong các điểm a–i khoản 1 Điều 26 (quy hoạch đô thị và nông thôn, quy hoạch ngành, quy hoạch tỉnh, thiết kế đô thị/quy chế quản lý kiến trúc, phương án tuyến/vị trí/mặt bằng tổng thể được chấp thuận...) kèm văn bản và bản vẽ', kieu: 'checkbox', canCu: C('Điều 26 khoản 1; Điều 31 khoản 6 điểm đ'),
          hienKhi: (d) => !co(d, 'laCaiTaoGiuNguyen') },
        { key: 'vanBanPhapLyKhac', label: 'Văn bản pháp lý khác (mỗi dòng một văn bản: số, ngày, trích yếu)', kieu: 'textarea', doDaiToiDa: 5000, viTriMau: 'Mẫu 04 mục II.1' },
        { key: 'hs_khaoSat', label: 'Hồ sơ khảo sát xây dựng phục vụ lập dự án', kieu: 'checkbox', canCu: 'Mẫu số 04 mục II.2' },
        { key: 'hs_thuyetMinh', label: 'Thuyết minh Báo cáo kinh tế - kỹ thuật (khoản 1 Điều 30)', kieu: 'checkbox', canCu: C('Điều 30 khoản 1') },
        { key: 'hs_danhMucQc', label: 'Danh mục quy chuẩn kỹ thuật, tiêu chuẩn áp dụng', kieu: 'checkbox', canCu: 'Mẫu số 04 mục II.2' },
        { key: 'hs_tkbvtc', label: 'Thiết kế bản vẽ thi công (bản vẽ và thuyết minh), thiết kế công nghệ (nếu có)', kieu: 'checkbox', canCu: `${L('Điều 25 khoản 1')}; ${C('Điều 30 khoản 3')}` },
        { key: 'hs_baoCaoThamTra', label: 'Báo cáo kết quả thẩm tra', kieu: 'checkbox', canCu: 'Mẫu số 04 mục II.2', hienKhi: coThamTra },
        { key: 'hs_phapLyNhaThau', label: 'Hồ sơ pháp lý nhà thầu tư vấn: Giấy chứng nhận đăng ký kinh doanh (hoặc tương đương); mã số chứng chỉ năng lực (nếu có) của nhà thầu khảo sát, lập TKBVTC, thẩm tra', kieu: 'checkbox', canCu: 'Mẫu số 04 mục II.3' },
        { key: 'hs_cchn', label: 'Hồ sơ năng lực: mã số chứng chỉ hành nghề chủ nhiệm khảo sát; chủ nhiệm, chủ trì thiết kế; chủ nhiệm, chủ trì thẩm tra (nếu có)', kieu: 'checkbox', canCu: 'Mẫu số 04 mục II.3' },
        { key: 'hs_gpNhaThauNN', label: 'Giấy phép hoạt động xây dựng của nhà thầu tư vấn nước ngoài (nếu có)', kieu: 'checkbox', canCu: 'Mẫu số 04 mục II.3' },
      ],
    },
    {
      key: 'xu_ly', tieuDe: '5. Quá trình xử lý',
      moTa: 'NĐ 217 không quy định trình tự, thời hạn cho thẩm định của người quyết định đầu tư; UBND tỉnh ban hành quy trình (Điều 73 khoản 4 điểm b). Nhập hạn theo quy trình đó — hệ thống không tự tính.',
      truong: [
        { key: 'hanTheoQuyTrinh', label: 'Hạn thông báo kết quả theo quy trình của UBND tỉnh', kieu: 'date', canCu: C('Điều 73 khoản 4 điểm b'),
          goiY: 'Ghi theo quyết định ban hành quy trình hoặc văn bản giao chủ trì. Để trống nếu chưa xác định.' },
        { key: 'ngayYeuCauBoSung', label: 'Ngày gửi văn bản yêu cầu bổ sung hồ sơ', kieu: 'date' },
        { key: 'noiDungBoSung', label: 'Nội dung yêu cầu bổ sung (mỗi dòng một nội dung)', kieu: 'textarea', doDaiToiDa: 8000, hienKhi: (d) => !rong(d.ngayYeuCauBoSung), batBuocKhi: (d) => !rong(d.ngayYeuCauBoSung) },
        { key: 'ngayNhanBoSung', label: 'Ngày nhận đủ hồ sơ bổ sung', kieu: 'date', hienKhi: (d) => !rong(d.ngayYeuCauBoSung) },
        { key: 'dungThamDinh', label: 'Đã dừng thẩm định, trả hồ sơ', kieu: 'checkbox' },
      ],
    },
    {
      key: 'ket_qua', tieuDe: '6. Kết quả thẩm định (Mẫu số 06)',
      moTa: 'Mục IV Mẫu 06 có 12 nội dung, theo khoản 3 Điều 26 Luật Xây dựng 2025 và khoản 6 Điều 31 NĐ 217.',
      truong: [
        { key: 'canCuChiPhi', label: 'Căn cứ văn bản QPPL về quản lý chi phí đầu tư xây dựng (số, ngày, trích yếu)', kieu: 'text', doDaiToiDa: 300, canCu: 'Mẫu số 06 phần căn cứ',
          goiY: 'Ghi đúng văn bản đang có hiệu lực; để trống thì văn bản in "…" để điền tay.' },
        { key: 'kq06_chuTruong', label: 'IV.1 Phù hợp của BCKTKT với chủ trương đầu tư (nếu có)', kieu: 'textarea', doDaiToiDa: 8000, canCu: L('Điều 26 khoản 3 điểm a') },
        { key: 'kq06_khaThi', label: 'IV.2 Yếu tố bảo đảm tính khả thi, hiệu quả; xác định tổng mức đầu tư', kieu: 'textarea', doDaiToiDa: 8000, canCu: L('Điều 26 khoản 3 điểm b') },
        { key: 'kq06_nhiemVuTk', label: 'IV.3 Phù hợp của thiết kế xây dựng với nhiệm vụ thiết kế', kieu: 'textarea', doDaiToiDa: 8000, canCu: L('Điều 26 khoản 3 điểm c') },
        { key: 'kq06_tuanThu', label: 'IV.4 Tuân thủ pháp luật về lập dự án, TKBVTC; năng lực hành nghề của cá nhân', kieu: 'textarea', doDaiToiDa: 8000, canCu: 'Mẫu số 06 mục IV.4' },
        { key: 'kq06_quyHoach', label: 'IV.5 Phù hợp của TKBVTC với quy hoạch làm cơ sở lập dự án', kieu: 'textarea', doDaiToiDa: 8000, canCu: C('Điều 31 khoản 6 điểm đ'),
          goiY: 'Dự án cải tạo giữ nguyên mục tiêu, địa điểm, quy mô: ghi "không yêu cầu căn cứ quy hoạch (khoản 2 Điều 26 NĐ 217)".' },
        { key: 'kq06_haTang', label: 'IV.6 Khả năng kết nối hạ tầng kỹ thuật khu vực (nếu có)', kieu: 'textarea', doDaiToiDa: 8000, canCu: 'Mẫu số 06 mục IV.6' },
        { key: 'kq06_quyChuan', label: 'IV.7 Tuân thủ quy chuẩn kỹ thuật, áp dụng tiêu chuẩn', kieu: 'textarea', doDaiToiDa: 8000, canCu: 'Mẫu số 06 mục IV.7' },
        // Codex #2: IV.8 phải nêu nguồn kết quả. Đ31 k7 b: người QĐĐT giao chủ đầu tư thẩm định nội dung
        // điểm h k3 Đ26 Luật; k8: cơ quan chủ trì tổng hợp kết quả đó "(nếu có)".
        { key: 'nguonKqAnToan', label: 'Nguồn kết quả đánh giá an toàn công trình, PCCC của TKBVTC (mục IV.8)', kieu: 'radio', canCu: C('Điều 31 khoản 7 điểm b, khoản 8'),
          luaChon: LC([['chu_dau_tu', 'Kết quả thẩm định của chủ đầu tư (Sở tổng hợp)'], ['khac', 'Trường hợp khác — ghi rõ căn cứ']]),
          batBuocKhi: (d) => !rong(d.ketLuan) },
        { key: 'vanBanKqChuDauTu', label: 'Văn bản kết quả thẩm định của chủ đầu tư (số, ngày)', kieu: 'text', doDaiToiDa: 300,
          canCu: `${L('Điều 26 khoản 3 điểm h')}; ${C('Điều 31 khoản 7 điểm b, khoản 8')}`,
          hienKhi: (d) => la(d, 'nguonKqAnToan', 'chu_dau_tu'), batBuocKhi: (d) => la(d, 'nguonKqAnToan', 'chu_dau_tu') },
        { key: 'canCuKqAnToanKhac', label: 'Căn cứ của trường hợp khác (vd văn bản giao ghi rõ Sở thẩm định cả nội dung này)', kieu: 'text', doDaiToiDa: 300,
          hienKhi: (d) => la(d, 'nguonKqAnToan', 'khac'), batBuocKhi: (d) => la(d, 'nguonKqAnToan', 'khac') },
        { key: 'kq06_anToanPccc', label: 'IV.8 An toàn công trình, an toàn công trình lân cận; giải pháp PCCC (nếu có)', kieu: 'textarea', doDaiToiDa: 8000, canCu: L('Điều 26 khoản 3 điểm h') },
        { key: 'thietKeCongNghe', label: 'Dự án có thiết kế công nghệ không', kieu: 'radio', luaChon: LC([['co', 'Có'], ['khong', 'Không']]), canCu: L('Điều 26 khoản 3 điểm d'),
          batBuocKhi: (d) => !rong(d.ketLuan) },
        { key: 'kq06_congNghe', label: 'IV.9 Phù hợp của thiết kế công nghệ với yêu cầu dự án', kieu: 'textarea', doDaiToiDa: 8000, canCu: L('Điều 26 khoản 3 điểm d'),
          hienKhi: (d) => la(d, 'thietKeCongNghe', 'co') },
        { key: 'kq06_moiTruong', label: 'IV.10 Thực hiện thủ tục về môi trường', kieu: 'textarea', doDaiToiDa: 8000, canCu: L('Điều 26 khoản 3 điểm đ') },
        { key: 'kq06_hinhThucQlda', label: 'IV.11 Hình thức quản lý dự án', kieu: 'textarea', doDaiToiDa: 8000, canCu: L('Điều 26 khoản 3 điểm e') },
        { key: 'kq06_khac', label: 'IV.12 Nội dung khác theo pháp luật liên quan và yêu cầu của người quyết định đầu tư', kieu: 'textarea', doDaiToiDa: 8000, canCu: L('Điều 26 khoản 3 điểm g'),
          goiY: 'Mẫu không ghi "(nếu có)": không phát sinh thì ghi "Không có".' },
        { key: 'ketLuan', label: 'Kết luận', kieu: 'radio', luaChon: KET_LUAN, canCu: 'Mẫu số 06 mục V.1' },
        { key: 'kienNghi', label: 'Các kiến nghị', kieu: 'textarea', doDaiToiDa: 5000 },
        { key: 'yeuCauHoanThien', label: 'Yêu cầu sửa đổi, bổ sung, hoàn thiện', kieu: 'textarea', doDaiToiDa: 8000, batBuocKhi: (d) => la(d, 'ketLuan', 'du_sau_hoan_thien', 'chua_du') },
        { key: 'soThongBao', label: 'Số văn bản thông báo', kieu: 'text', doDaiToiDa: 60 },
        { key: 'ngayThongBao', label: 'Ngày thông báo', kieu: 'date' },
        { key: 'chucDanhKy', label: 'Chức danh người ký', kieu: 'text', doDaiToiDa: 120, goiY: 'vd: KT. GIÁM ĐỐC / PHÓ GIÁM ĐỐC' },
        { key: 'nguoiKy', label: 'Họ tên người ký', kieu: 'text', doDaiToiDa: 120 },
      ],
    },
  ],
  quyTac: [] as QuyTac[],
}

const ph = (ma: string, mucDo: PhatHien['mucDo'], noiDung: string, canCu?: string, truong?: string): PhatHien => ({ ma, mucDo, noiDung, canCu, truong })

/** Các mục IV Mẫu 06 phải có đánh giá trước khi kết luận. */
export function mucThieuDanhGia(d: DuLieuForm): string[] {
  const thieu = ['kq06_khaThi', 'kq06_nhiemVuTk', 'kq06_tuanThu', 'kq06_quyHoach', 'kq06_quyChuan', 'kq06_anToanPccc', 'kq06_moiTruong', 'kq06_hinhThucQlda', 'kq06_khac'].filter((k) => rong(d[k]))
  if (co(d, 'hs_chuTruong') && rong(d.kq06_chuTruong)) thieu.push('kq06_chuTruong')
  if (la(d, 'thietKeCongNghe', 'co') && rong(d.kq06_congNghe)) thieu.push('kq06_congNghe')
  return thieu
}

FORM_HO_SO_BCKTKT.quyTac.push(
  {
    ma: 'tham_quyen',
    kiem: (d) => {
      const r = xacDinhThamQuyenBcktkt(d)
      if (r.coQuan === 'so_duoc_giao') return ph('tham_quyen', 'thong_tin', r.noiDung, r.canCu)
      if (r.coQuan === 'chua_du_thong_tin') return ph('tham_quyen', 'canh_bao', r.noiDung, r.canCu)
      // Codex #6: không khẳng định "phải trả hồ sơ" — chỉ nói ngoài phạm vi chức năng này, cần kiểm tra.
      return ph('tham_quyen', 'loi', `${r.noiDung} Hồ sơ nằm ngoài phạm vi chức năng này (Sở chủ trì khi UBND tỉnh quyết định đầu tư và giao) — kiểm tra văn bản giao, phân cấp trước khi trả lại.`, r.canCu, 'loaiDuAn')
    },
  },
  {
    ma: 'nguoi_qddt_khop',
    kiem: (d) => {
      const s = chuoi(d.nguoiQuyetDinhDauTu)
      if (!s || !la(d, 'capQuyetDinhDauTu', 'ubnd_tinh') || nguoiQddtLaTinh(s)) return null
      return ph('nguoi_qddt_khop', 'canh_bao', `"Người quyết định đầu tư" ghi "${s}" nhưng cấp quyết định đầu tư chọn UBND tỉnh — đối chiếu lại văn bản đề nghị.`, 'Mẫu số 04 mục I.6', 'nguoiQuyetDinhDauTu')
    },
  },
  {
    ma: 'dien_bcktkt',
    kiem: (d) => {
      const r = xetDienBcktkt(d)
      if (r.hopLe === true) return ph('dien_bcktkt', 'thong_tin', `Thuộc diện chỉ cần lập BCKTKT: ${r.noiDung}`, r.canCu)
      if (r.hopLe === null) return ph('dien_bcktkt', 'canh_bao', r.noiDung, r.canCu, r.truong)
      return ph('dien_bcktkt', 'loi', r.noiDung, r.canCu, r.truong)
    },
  },
  {
    ma: 'phong_chuyen_nganh',
    kiem: (d) => {
      const p = phongTheoChuyenNganh(chuoi(d.chuyenNganh))
      if (!p || p.phong === 'phong-qlhd-xd') return null
      return ph('phong_chuyen_nganh', 'canh_bao', `Theo phân công nội bộ, chuyên ngành này do ${p.ten} thụ lý — chuyển hồ sơ nếu chưa được phân công.`, 'Phân công nội bộ Sở (không phải quy định pháp luật)', 'chuyenNganh')
    },
  },
  {
    ma: 'so_lieu',
    kiem: (d) => {
      const out: PhatHien[] = []
      const tm = soTu(d.tongMucDauTu)
      const khongGpmb = hienTongMucKhongGpmb(d) ? soTu(d.tongMucKhongGpmb) : null
      if (tm != null && khongGpmb != null && khongGpmb > tm) out.push(ph('so_lieu_gpmb', 'loi', 'Tổng mức không gồm bồi thường, GPMB, tiền sử dụng đất lớn hơn tổng mức đầu tư.', C('Điều 27 khoản 2 điểm b'), 'tongMucKhongGpmb'))
      const hm = la(d, 'phamViTrinh', 'mot_so_cong_trinh') ? soTu(d.chiPhiHangMuc) : null
      if (tm != null && hm != null && hm > tm) out.push(ph('so_lieu_hang_muc', 'loi', 'Chi phí hạng mục trình thẩm định lớn hơn tổng mức đầu tư.', 'Mẫu số 04 mục I.9', 'chiPhiHangMuc'))
      if (la(d, 'loaiDuAn', 'dau_tu_cong') && !rong(d.nguonVon) && !la(d, 'nguonVon', 'dau_tu_cong')) out.push(ph('nguon_von', 'canh_bao', 'Loại dự án là đầu tư công nhưng nguồn vốn không ghi "vốn đầu tư công".', 'Mẫu số 04 mục I.10', 'nguonVon'))
      return out
    },
  },
  {
    ma: 'ngay_hop_ly',
    kiem: (d) => {
      const out: PhatHien[] = []
      const truoc = (a: string, b: string, nhanA: string, nhanB: string) => {
        const x = chuoi(d[a]); const y = chuoi(d[b])
        // Mã riêng `thu_tu_ngay:` (Codex #11): `ngay:` là lỗi ĐỊNH DẠNG ở kiem-tra.ts, sẽ chặn lưu.
        if (x && y && y < x) out.push(ph(`thu_tu_ngay:${b}`, 'loi', `${nhanB} (${y}) không thể trước ${nhanA} (${x}).`, undefined, b))
      }
      truoc('ngayVanBanDeNghi', 'ngayTiepNhan', 'ngày văn bản đề nghị', 'Ngày nhận hồ sơ')
      truoc('ngayTiepNhan', 'ngayYeuCauBoSung', 'ngày nhận hồ sơ', 'Ngày yêu cầu bổ sung')
      truoc('ngayYeuCauBoSung', 'ngayNhanBoSung', 'ngày yêu cầu bổ sung', 'Ngày nhận bổ sung')
      truoc('ngayTiepNhan', 'ngayThongBao', 'ngày nhận hồ sơ', 'Ngày thông báo kết quả')
      truoc('ngayNhanBoSung', 'ngayThongBao', 'ngày nhận hồ sơ bổ sung', 'Ngày thông báo kết quả')
      return out
    },
  },
  {
    ma: 'thoi_han',
    kiem: (d) => {
      const han = chuoi(d.hanTheoQuyTrinh)
      const tb = chuoi(d.ngayThongBao)
      if (han && tb && tb > han) return ph('qua_han_thong_bao', 'canh_bao', `Thông báo kết quả ngày ${tb} muộn hơn hạn theo quy trình (${han}).`, C('Điều 73 khoản 4 điểm b'), 'ngayThongBao')
      if (!han && !rong(d.ngayTiepNhan)) return ph('chua_co_han', 'thong_tin', 'Chưa nhập hạn theo quy trình của UBND tỉnh — NĐ 217 không quy định thời hạn cho thẩm định của người quyết định đầu tư.', C('Điều 73 khoản 4 điểm b'))
      return null
    },
  },
  {
    ma: 'ho_so_du',
    kiem: (d) => {
      const thieu: string[] = []
      const can = (k: string, ten: string, dieuKien = true) => { if (dieuKien && !co(d, k)) thieu.push(ten) }
      can('hs_vanBanDeNghi', 'văn bản đề nghị Mẫu số 04')
      can('hs_quyHoach', 'văn bản và bản vẽ quy hoạch làm căn cứ lập dự án', !co(d, 'laCaiTaoGiuNguyen'))
      can('hs_khaoSat', 'hồ sơ khảo sát xây dựng')
      can('hs_thuyetMinh', 'thuyết minh BCKTKT')
      can('hs_danhMucQc', 'danh mục quy chuẩn, tiêu chuẩn áp dụng')
      can('hs_tkbvtc', 'thiết kế bản vẽ thi công')
      can('hs_baoCaoThamTra', 'báo cáo kết quả thẩm tra', la(d, 'thuocDienThamTra', 'co'))
      can('hs_phapLyNhaThau', 'hồ sơ pháp lý nhà thầu tư vấn')
      can('hs_cchn', 'mã số chứng chỉ hành nghề các chức danh chủ nhiệm, chủ trì')
      const out: PhatHien[] = []
      if (thieu.length) out.push(ph('ho_so_thieu', 'canh_bao', `Hồ sơ còn thiếu: ${thieu.join('; ')}. Yêu cầu cơ quan chuẩn bị dự án bổ sung theo quy trình của UBND tỉnh.`, 'Mẫu số 04 mục II'))
      if (la(d, 'loaiDuAn', 'dau_tu_cong') && !co(d, 'hs_chuTruong')) out.push(ph('ho_so_chu_truong', 'canh_bao', 'Dự án đầu tư công chưa đánh dấu văn bản quyết định chủ trương đầu tư — đối chiếu pháp luật về đầu tư công xem dự án có thuộc diện phải có.', C('Điều 30 khoản 1 điểm a'), 'hs_chuTruong'))
      return out
    },
  },
  {
    ma: 'ket_luan',
    kiem: (d) => {
      if (rong(d.ketLuan)) return null
      const out: PhatHien[] = []
      if (co(d, 'dungThamDinh')) out.push(ph('ket_luan_sau_dung', 'loi', 'Hồ sơ đã dừng thẩm định, không ban hành thông báo kết quả.', undefined, 'ketLuan'))
      if (!rong(d.ngayYeuCauBoSung) && rong(d.ngayNhanBoSung)) out.push(ph('ket_luan_chua_bo_sung', 'loi', 'Chưa nhận hồ sơ bổ sung theo yêu cầu thì chưa đủ căn cứ kết luận thẩm định.', undefined, 'ketLuan'))
      const thieu = mucThieuDanhGia(d)
      if (thieu.length) out.push(ph('ket_luan_thieu_danh_gia', 'loi', `Kết quả thẩm định phải đánh giá từng nội dung — còn trống ${thieu.length} mục ở phần IV.`, L('Điều 26 khoản 3'), thieu[0]))
      if (rong(d.nguonKqAnToan)) out.push(ph('chua_co_nguon_iv8', 'loi', 'Chưa xác định nguồn kết quả an toàn công trình, PCCC của TKBVTC (mục IV.8): người quyết định đầu tư giao chủ đầu tư thẩm định nội dung này, Sở tổng hợp.', C('Điều 31 khoản 7 điểm b, khoản 8'), 'nguonKqAnToan'))
      else if (la(d, 'nguonKqAnToan', 'chu_dau_tu') && rong(d.vanBanKqChuDauTu)) out.push(ph('chua_co_kq_chu_dau_tu', 'loi', 'Chưa ghi văn bản kết quả thẩm định của chủ đầu tư.', C('Điều 31 khoản 7 điểm b, khoản 8'), 'vanBanKqChuDauTu'))
      else if (la(d, 'nguonKqAnToan', 'khac') && rong(d.canCuKqAnToanKhac)) out.push(ph('chua_co_can_cu_iv8', 'loi', 'Chưa ghi căn cứ của trường hợp khác cho mục IV.8.', C('Điều 31 khoản 7 điểm b'), 'canCuKqAnToanKhac'))
      if (la(d, 'ketLuan', 'du') && !rong(d.yeuCauHoanThien)) out.push(ph('ket_luan_mau_thuan', 'canh_bao', 'Kết luận "đủ điều kiện" nhưng vẫn ghi yêu cầu hoàn thiện — cân nhắc chọn "chỉ đủ điều kiện sau khi hoàn thiện".', 'Mẫu số 06 mục V', 'ketLuan'))
      return out
    },
  },
)

// ───────────────────────── Điều kiện xuất Mẫu 06 ─────────────────────────

export type MauXuatBcktkt = '06'

export function dieuKienXuatBcktkt(mau: MauXuatBcktkt, d: DuLieuForm, loiForm: PhatHien[], canhBao: PhatHien[] = []): string[] {
  const chan: string[] = []
  if (mau !== '06') return ['Mẫu không hỗ trợ.']
  const tq = xacDinhThamQuyenBcktkt(d)
  if (tq.coQuan !== 'so_duoc_giao') chan.push(`Thẩm quyền: ${tq.noiDung}`)
  const dien = xetDienBcktkt(d)
  if (dien.hopLe !== true) chan.push(`Diện lập BCKTKT: ${dien.noiDung}`)
  if (rong(d.tenDuAn) || rong(d.coQuanChuanBi) || rong(d.soVanBanDeNghi) || rong(d.ngayVanBanDeNghi)) chan.push('Thiếu tên dự án, cơ quan chuẩn bị dự án, số hoặc ngày văn bản đề nghị.')
  if (co(d, 'dungThamDinh')) chan.push('Hồ sơ đã dừng thẩm định — không lập thông báo.')
  if (rong(d.ketLuan)) chan.push('Chưa chọn kết luận thẩm định.')
  for (const l of loiForm) chan.push(l.noiDung)
  // Hồ sơ thiếu chặn kết luận "đủ"/"đủ sau hoàn thiện"; vẫn cho thông báo "chưa đủ điều kiện" để nêu lý do
  // (Codex #4). Đang chờ hồ sơ bổ sung thì vẫn chặn (quy tắc ket_luan_chua_bo_sung).
  if (!la(d, 'ketLuan', 'chua_du')) for (const c of canhBao) if (c.ma === 'ho_so_thieu') chan.push(c.noiDung)
  return [...new Set(chan)]
}
