// HỒ SƠ THẨM ĐỊNH BÁO CÁO NGHIÊN CỨU KHẢ THI tại Sở (cơ quan chuyên môn về xây dựng thuộc UBND tỉnh).
// Form thông minh + quy tắc theo NĐ 217/2026/NĐ-CP — mọi điều khoản dưới đây đã đọc NGUYÊN VĂN từ
// bản Công báo trong kho VBPL ngày 19/11/2026:
//   Đ32 (thẩm quyền), Đ33 (trường hợp riêng), Đ34 k2 (đề xuất Hội đồng trong 07 ngày làm việc),
//   Đ35 (hồ sơ), Đ36 (trình tự: từ chối, 05 ngày làm việc bổ sung một lần, tạm dừng không quá 01 lần,
//   20 ngày làm việc không khắc phục thì dừng), Đ37 (thời gian thẩm định, gia hạn 01 lần),
//   Đ38 (nội dung, kết quả — Mẫu số 03), Đ73 k5 (chuyên ngành giữa các sở).
// KHÔNG suy ra nhóm dự án từ tổng mức đầu tư (ngưỡng thuộc Luật Đầu tư công — chưa đối chiếu ở đây):
// cán bộ chọn nhóm theo văn bản chủ trương đầu tư.

import {
  type DinhNghiaForm, type DuLieuForm, type PhatHien, type QuyTac, type LuaChon,
  chuoi, rong, soTu,
} from '@/lib/form-thong-minh/kiem-tra'
import {
  type LichNghi, type NgayISO, congNgayLamViec, congNgayLich, LICH_NGHI_CO_DINH,
} from '@/lib/form-thong-minh/ngay-lam-viec'

export const CAN_CU_ND217 = 'NĐ 217/2026/NĐ-CP'
const C = (s: string) => `${s} ${CAN_CU_ND217}`

const LC = (pairs: [string, string][]): LuaChon[] => pairs.map(([value, label]) => ({ value, label }))

export const LOAI_DU_AN = LC([
  ['dau_tu_cong', 'Dự án đầu tư công'],
  ['ppp', 'Dự án PPP'],
  ['kd_quy_mo_lon', 'Dự án đầu tư kinh doanh quy mô lớn (QH/TTg chấp thuận chủ trương, hoặc đạt tiêu chí quan trọng quốc gia)'],
  ['kd_phu_luc_iv', 'Dự án đầu tư kinh doanh có công trình thuộc Phụ lục IV'],
  ['kd_khac', 'Dự án đầu tư kinh doanh khác (không thuộc hai loại trên)'],
  ['von_khac', 'Dự án sử dụng vốn khác (chi thường xuyên, vốn nhà nước ngoài đầu tư công...)'],
])
export const NHOM_DU_AN = LC([['qtqg', 'Quan trọng quốc gia'], ['A', 'Nhóm A'], ['B', 'Nhóm B'], ['C', 'Nhóm C']])
export const CAP_CONG_TRINH = LC([['dac_biet', 'Cấp đặc biệt'], ['I', 'Cấp I'], ['II', 'Cấp II'], ['III', 'Cấp III'], ['IV', 'Cấp IV']])
export const CHUYEN_NGANH = LC([
  ['dan_dung', 'Dân dụng'],
  ['khu_do_thi_nha_o', 'Khu đô thị, khu nhà ở'],
  ['ha_tang_khu_chuc_nang', 'Hạ tầng kỹ thuật khu chức năng'],
  ['cn_nhe_vlxd', 'Công nghiệp nhẹ, công nghiệp vật liệu xây dựng'],
  ['htkt', 'Hạ tầng kỹ thuật'],
  ['giao_thong', 'Giao thông'],
  ['nong_nghiep_moi_truong', 'Phục vụ nông nghiệp và môi trường'],
  ['cong_nghiep_khac', 'Công nghiệp (trừ công nghiệp nhẹ, VLXD)'],
])
export const LINH_VUC_RIENG = LC([
  ['hang_khong', 'Hàng không'],
  ['duong_sat_qg', 'Đường sắt quốc gia'],
  ['hang_hai', 'Hàng hải'],
  ['thuy_loi_lien_tinh', 'Thủy lợi, đê điều phạm vi từ hai tỉnh trở lên'],
  ['tren_bien_ngoai_tinh', 'Công trình trên biển ngoài phạm vi quản lý của UBND tỉnh'],
  ['lan_bien', 'Dự án/hạng mục lấn biển'],
])
export const CO_QUAN_CHU_QUAN = LC([
  ['ubnd_tinh', 'UBND tỉnh là cơ quan chủ quản / cơ quan có thẩm quyền (PPP)'],
  ['bo_chuyen_nganh', 'Bộ quản lý công trình xây dựng chuyên ngành'],
  ['bo_khac', 'Bộ, cơ quan trung ương khác'],
  ['ubnd_xa', 'UBND cấp xã là cơ quan chủ quản'],
  ['khong_ap_dung', 'Không áp dụng (dự án đầu tư kinh doanh)'],
])
// Tách khỏi cơ quan chủ quản (Codex 20/11/2026): Đ32 k4 xét "UBND cấp xã QUYẾT ĐỊNH ĐẦU TƯ", còn
// Đ33 k1 a/đ xét "cơ quan chủ quản / cơ quan có thẩm quyền PPP" — hai sự kiện độc lập.
export const CAP_QUYET_DINH_DAU_TU = LC([
  ['ubnd_tinh', 'Chủ tịch/UBND tỉnh'],
  ['ubnd_xa', 'UBND cấp xã (xã, phường, đặc khu)'],
  ['bo_tw', 'Bộ, cơ quan trung ương'],
  ['quoc_hoi_ttg', 'Quốc hội / Thủ tướng Chính phủ'],
  ['doanh_nghiep', 'Nhà đầu tư, doanh nghiệp'],
])
export const PHAM_VI_TRINH = LC([
  ['toan_bo', 'Toàn bộ dự án'],
  ['thanh_phan_doc_lap', 'Dự án thành phần độc lập'],
  ['thanh_phan_khong_doc_lap', 'Dự án thành phần không độc lập'],
  ['giai_doan', 'Theo giai đoạn / phân kỳ đầu tư'],
  ['mot_so_cong_trinh', 'Một hoặc một số công trình của dự án'],
])
// Vai trò của Sở trong hồ sơ — quyết định văn bản kết quả (đọc NĐ 217 ngày 20/11/2026):
//   - 'co_quan_chuyen_mon': Sở thẩm định với tư cách cơ quan chuyên môn về xây dựng (Đ32, 33) → Mẫu số 03 (Đ38 k6).
//   - 'duoc_giao_chu_tri': người quyết định đầu tư (Chủ tịch/UBND tỉnh) giao Sở làm cơ quan chủ trì thẩm định
//     (Đ31 k3), Sở đồng thời là cơ quan chuyên môn về xây dựng trực thuộc người quyết định đầu tư → Mẫu số 08
//     (tham khảo; chú thích 1 của Mẫu 08). Đ31 k4 dẫn chiếu "Mẫu số 03, Mẫu số 04" cho kết quả thẩm định — Mẫu 04
//     là văn bản đề nghị nên nghi lệch số mẫu; hệ thống chọn mẫu theo bảng liệt kê đầu Phụ lục I.
export const VAI_TRO_SO = LC([
  ['co_quan_chuyen_mon', 'Sở thẩm định với tư cách cơ quan chuyên môn về xây dựng (Mẫu số 03)'],
  ['duoc_giao_chu_tri', 'UBND tỉnh (người quyết định đầu tư) giao Sở chủ trì thẩm định, Sở đồng thời là cơ quan chuyên môn về xây dựng (Mẫu số 08)'],
])

export const KET_LUAN = LC([
  ['du', 'Đủ điều kiện để tổng hợp, trình phê duyệt'],
  ['du_sau_hoan_thien', 'Chỉ đủ điều kiện sau khi hoàn thiện các nội dung yêu cầu'],
  ['chua_du', 'Chưa đủ điều kiện'],
])

const co = (d: DuLieuForm, k: string) => d[k] === true
const la = (d: DuLieuForm, k: string, ...v: string[]) => v.includes(chuoi(d[k]))
const coLinhVuc = (d: DuLieuForm, v: string) => Array.isArray(d.linhVucRieng) && d.linhVucRieng.includes(v)
const laKinhDoanh = (d: DuLieuForm) => la(d, 'loaiDuAn', 'kd_quy_mo_lon', 'kd_phu_luc_iv', 'kd_khac')
/** Chỉ khi Chủ tịch/UBND tỉnh quyết định đầu tư thì Sở mới là cơ quan chuyên môn "trực thuộc người quyết định đầu tư". */
export const coTheChuTri = (d: DuLieuForm) => la(d, 'capQuyetDinhDauTu', 'ubnd_tinh')
/** Hồ sơ dùng Mẫu số 08: đã chọn vai trò "được giao chủ trì" VÀ cấp quyết định đầu tư vẫn là UBND tỉnh. */
export const laChuTriMau08 = (d: DuLieuForm) => coTheChuTri(d) && la(d, 'vaiTroSo', 'duoc_giao_chu_tri')

// ───────────────────────── Thẩm quyền ─────────────────────────

export type CoQuanThamQuyen = 'so_xay_dung' | 'so_khac' | 'bo' | 'bql_khu' | 'ubnd_xa' | 'khong_thuoc_dien' | 'chua_du_thong_tin' | 'phap_luat_dat_dai'

export type KetQuaThamQuyen = { coQuan: CoQuanThamQuyen; noiDung: string; canCu: string; luuY: string[] }

/** Xác định cơ quan thẩm định theo Đ32, Đ33, Đ73 k5. Thứ tự kiểm theo cấu trúc điều luật: Đ33 k1 loại trừ Đ32. */
export function xacDinhThamQuyen(d: DuLieuForm): KetQuaThamQuyen {
  const luuY: string[] = []
  if (rong(d.loaiDuAn)) return { coQuan: 'chua_du_thong_tin', noiDung: 'Chưa chọn loại dự án.', canCu: C('Điều 32 khoản 1'), luuY }

  if (la(d, 'loaiDuAn', 'kd_khac')) {
    return { coQuan: 'khong_thuoc_dien', noiDung: 'Dự án đầu tư kinh doanh không quy mô lớn và không có công trình thuộc Phụ lục IV: không thuộc đối tượng cơ quan chuyên môn về xây dựng thẩm định → từ chối tiếp nhận.', canCu: C('Điều 32 khoản 1; Điều 36 khoản 2 điểm b'), luuY }
  }
  if (la(d, 'loaiDuAn', 'von_khac')) {
    return { coQuan: 'khong_thuoc_dien', noiDung: 'Điều 32 khoản 1 chỉ liệt kê dự án đầu tư công, PPP và hai loại đầu tư kinh doanh. Dự án vốn khác không nằm trong danh sách → đối chiếu Điều 27 khoản 1 Luật Xây dựng 2025 trước khi tiếp nhận.', canCu: C('Điều 32 khoản 1'), luuY }
  }

  // Đ33 k1 điểm g — lấn biển
  if (coLinhVuc(d, 'lan_bien')) luuY.push(`Hạng mục lấn biển: thẩm quyền theo pháp luật đất đai; các hạng mục còn lại theo Nghị định (${C('Điều 33 khoản 1 điểm g')}).`)
  // Đ33 k1 điểm b, c, d — bộ chuyên ngành
  if (coLinhVuc(d, 'hang_khong') || coLinhVuc(d, 'duong_sat_qg') || coLinhVuc(d, 'hang_hai')) {
    return { coQuan: 'bo', noiDung: 'Dự án lĩnh vực hàng không, đường sắt quốc gia, hàng hải: cơ quan chuyên môn về xây dựng thuộc Bộ Xây dựng thẩm định.', canCu: C('Điều 33 khoản 1 điểm b'), luuY }
  }
  if (coLinhVuc(d, 'thuy_loi_lien_tinh')) {
    return { coQuan: 'bo', noiDung: 'Công trình thủy lợi, đê điều liên quan từ hai tỉnh trở lên: cơ quan chuyên môn thuộc Bộ Nông nghiệp và Môi trường thẩm định.', canCu: C('Điều 33 khoản 1 điểm c'), luuY }
  }
  if (coLinhVuc(d, 'tren_bien_ngoai_tinh')) {
    return { coQuan: 'bo', noiDung: 'Công trình trên biển nằm ngoài phạm vi quản lý của UBND tỉnh: cơ quan chuyên môn thuộc Bộ Công Thương thẩm định.', canCu: C('Điều 33 khoản 1 điểm d'), luuY }
  }

  const congPpp = la(d, 'loaiDuAn', 'dau_tu_cong', 'ppp')
  if (congPpp && rong(d.coQuanChuQuan)) return { coQuan: 'chua_du_thong_tin', noiDung: 'Dự án đầu tư công/PPP: chưa chọn cơ quan chủ quản (cơ quan có thẩm quyền).', canCu: C('Điều 33 khoản 1 điểm a, đ'), luuY }
  // Đ33 k1 điểm a — bộ chuyên ngành là cơ quan chủ quản
  if (congPpp && la(d, 'coQuanChuQuan', 'bo_chuyen_nganh')) {
    return { coQuan: 'bo', noiDung: 'Bộ quản lý công trình xây dựng chuyên ngành là cơ quan chủ quản: cơ quan chuyên môn trực thuộc bộ đó thẩm định.', canCu: C('Điều 33 khoản 1 điểm a'), luuY }
  }
  // Đ33 k1 điểm đ — UBND tỉnh là cơ quan chủ quản → cơ quan chuyên môn thuộc UBND tỉnh, trừ TTg giao bộ
  if (congPpp && la(d, 'coQuanChuQuan', 'ubnd_tinh')) {
    if (co(d, 'ttgGiaoBo')) return { coQuan: 'bo', noiDung: 'Thủ tướng Chính phủ giao cơ quan chuyên môn thuộc bộ thẩm định.', canCu: C('Điều 33 khoản 1 điểm đ'), luuY }
    if (la(d, 'capCongTrinh', 'dac_biet') || co(d, 'lienTinh') || co(d, 'qhChuTruong')) {
      luuY.push(`Dự án có công trình cấp đặc biệt / liên tỉnh / Quốc hội quyết định hoặc chấp thuận chủ trương vẫn do cơ quan chuyên môn thuộc UBND tỉnh thẩm định vì UBND tỉnh là cơ quan chủ quản: Điều 33 khoản 1 quy định "không thực hiện theo Điều 32" (${C('Điều 33 khoản 1 điểm đ')}). Cán bộ đối chiếu lại nếu có văn bản chỉ đạo khác.`)
    }
    return ketQuaTinh(d, C('Điều 33 khoản 1 điểm đ'), luuY)
  }

  // Đ32 k2 — bộ
  const lyDoBo: string[] = []
  if (la(d, 'nhomDuAn', 'qtqg') && la(d, 'coQuanChuQuan', 'bo_chuyen_nganh', 'bo_khac')) lyDoBo.push('dự án quan trọng quốc gia do bộ, cơ quan trung ương là cơ quan chủ quản')
  if (co(d, 'qhChuTruong')) lyDoBo.push('dự án do Quốc hội quyết định hoặc chấp thuận chủ trương đầu tư')
  if (co(d, 'ttgGiaoBo')) lyDoBo.push('dự án do Thủ tướng Chính phủ giao thẩm định')
  if (co(d, 'lienTinh')) lyDoBo.push('dự án trên địa bàn từ 02 tỉnh, thành phố trở lên')
  if (la(d, 'capCongTrinh', 'dac_biet')) lyDoBo.push('dự án có công trình cấp đặc biệt')
  if (lyDoBo.length) return { coQuan: 'bo', noiDung: `Thuộc thẩm quyền cơ quan chuyên môn thuộc bộ quản lý công trình xây dựng chuyên ngành: ${lyDoBo.join('; ')}.`, canCu: C('Điều 32 khoản 2'), luuY }

  // Đ32 k3 — Ban quản lý khu
  if (co(d, 'trongKhuKinhTe')) return { coQuan: 'bql_khu', noiDung: 'Dự án trong khu công nghiệp, khu chế xuất, khu công nghệ cao, khu kinh tế được giao quản lý: Ban Quản lý thẩm định (trừ khi UBND tỉnh đã điều chỉnh, phân cấp lại theo Điều 73 khoản 6).', canCu: C('Điều 32 khoản 3; Điều 73 khoản 5 điểm d'), luuY }
  // Đ32 k4 — cấp xã
  if (la(d, 'capQuyetDinhDauTu', 'ubnd_xa')) return { coQuan: 'ubnd_xa', noiDung: 'Dự án do UBND cấp xã quyết định đầu tư: cơ quan chuyên môn về xây dựng thuộc UBND cấp xã thẩm định.', canCu: C('Điều 32 khoản 4'), luuY }
  // Đ32 k5 — cơ quan chuyên môn thuộc UBND tỉnh
  return ketQuaTinh(d, C('Điều 32 khoản 5'), luuY)
}

function ketQuaTinh(d: DuLieuForm, canCu: string, luuY: string[]): KetQuaThamQuyen {
  if (rong(d.chuyenNganh)) return { coQuan: 'chua_du_thong_tin', noiDung: 'Thuộc cơ quan chuyên môn thuộc UBND tỉnh; chưa chọn chuyên ngành để xác định sở.', canCu, luuY }
  luuY.push(`UBND tỉnh được điều chỉnh, phân cấp thẩm quyền giữa các sở với Ban Quản lý khu và với UBND cấp xã (${C('Điều 73 khoản 6')}) — kiểm tra quyết định phân cấp của UBND tỉnh Quảng Trị (nếu có).`)
  if (la(d, 'chuyenNganh', 'nong_nghiep_moi_truong')) return { coQuan: 'so_khac', noiDung: 'Chuyên ngành phục vụ nông nghiệp và môi trường: Sở Nông nghiệp và Môi trường thẩm định.', canCu: `${canCu}; ${C('Điều 73 khoản 5 điểm b')}`, luuY }
  if (la(d, 'chuyenNganh', 'cong_nghiep_khac')) return { coQuan: 'so_khac', noiDung: 'Chuyên ngành công nghiệp (trừ công nghiệp nhẹ, VLXD): Sở Công Thương thẩm định.', canCu: `${canCu}; ${C('Điều 73 khoản 5 điểm c')}`, luuY }
  return { coQuan: 'so_xay_dung', noiDung: 'Thuộc thẩm quyền thẩm định của Sở Xây dựng.', canCu: `${canCu}; ${C('Điều 73 khoản 5 điểm a')}`, luuY }
}

/** Phòng của Sở theo chuyên ngành — quy ước phân công nội bộ (lib/phong/mau-bieu.ts), không phải quy định pháp luật. */
export function phongTheoChuyenNganh(cn: string): { phong: string; ten: string } | null {
  if (['dan_dung', 'khu_do_thi_nha_o', 'cn_nhe_vlxd'].includes(cn)) return { phong: 'phong-qlhd-xd', ten: 'Phòng Quản lý hoạt động xây dựng' }
  if (cn === 'giao_thong') return { phong: 'phong-clct', ten: 'Phòng Quản lý chất lượng công trình giao thông' }
  if (cn === 'htkt' || cn === 'ha_tang_khu_chuc_nang') return { phong: 'phong-htkt', ten: 'Phòng Hạ tầng kỹ thuật' }
  return null
}

// ───────────────────────── Thời hạn ─────────────────────────

/** Thời gian thẩm định tối đa theo Đ37 k1. `don vi` 'ngay' chỉ cho dự án quan trọng quốc gia. */
export function thoiGianThamDinh(nhom: string, coCapIPlus: boolean): { so: number; donVi: 'ngay' | 'ngay_lam_viec'; canCu: string } | null {
  const canCu = (diem: string) => C(`Điều 37 khoản 1 điểm ${diem}`)
  if (nhom === 'qtqg') return { so: 60, donVi: 'ngay', canCu: canCu('a') }
  if (nhom === 'A') return { so: coCapIPlus ? 25 : 20, donVi: 'ngay_lam_viec', canCu: canCu('b') }
  if (nhom === 'B') return { so: coCapIPlus ? 20 : 16, donVi: 'ngay_lam_viec', canCu: canCu('c') }
  if (nhom === 'C') return { so: coCapIPlus ? 15 : 12, donVi: 'ngay_lam_viec', canCu: canCu('d') }
  return null
}

const CAP_I_PLUS = ['dac_biet', 'I']

export type MocThoiHan = { ma: string; nhan: string; ngay: NgayISO | null; canCu: string; ghiChu?: string }

export type LichTrinh = { moc: MocThoiHan[]; thieuLichNghi: boolean; mocThamDinhTu: NgayISO | null }

function cong(tu: NgayISO, n: number, lich: LichNghi, thieu: { v: boolean }): NgayISO | null {
  const r = congNgayLamViec(tu, n, lich)
  if (!r) return null
  if (r.thieuLichNghi) thieu.v = true
  return r.han
}

/**
 * Tính các mốc thời hạn từ dữ liệu hồ sơ.
 * Mốc bắt đầu tính thời gian thẩm định = ngày nhận đủ hồ sơ hợp lệ (Đ37 k1): ngày nhận hồ sơ bổ sung
 * nếu có yêu cầu bổ sung, ngược lại ngày tiếp nhận. Có tạm dừng thì thời hạn "được tính lại từ đầu"
 * khi nộp lại hồ sơ sau khắc phục (Đ36 k5) → mốc = ngày nhận hồ sơ khắc phục.
 */
export function tinhLichTrinh(d: DuLieuForm, lich: LichNghi = LICH_NGHI_CO_DINH): LichTrinh {
  const thieu = { v: false }
  const moc: MocThoiHan[] = []
  const tiepNhan = chuoi(d.ngayTiepNhan) || null
  if (!tiepNhan) return { moc, thieuLichNghi: false, mocThamDinhTu: null }

  moc.push({ ma: 'han_bo_sung', nhan: 'Hạn gửi yêu cầu bổ sung hồ sơ (một lần) / văn bản từ chối', ngay: cong(tiepNhan, 5, lich, thieu), canCu: C('Điều 36 khoản 3') })
  if (la(d, 'hinhThucThamDinh', 'hoi_dong')) {
    moc.push({ ma: 'han_de_xuat_hoi_dong', nhan: 'Hạn đề xuất thành lập Hội đồng thẩm định', ngay: cong(tiepNhan, 7, lich, thieu), canCu: C('Điều 34 khoản 2') })
  }

  // Đ36 k5: 20 ngày làm việc "kể từ ngày NHẬN ĐƯỢC yêu cầu" → dùng ngày bên kia nhận; chưa có thì tạm
  // tính từ ngày Sở gửi và ghi rõ là tạm tính (Codex 20/11/2026).
  const hanCho = (ma: string, nhan: string, gui: string | null, daNhan: string | null) => {
    const goc = daNhan || gui
    if (!goc) return
    moc.push({ ma, nhan, ngay: cong(goc, 20, lich, thieu), canCu: C('Điều 36 khoản 5'),
      ghiChu: `${daNhan ? 'Tính từ ngày nhận yêu cầu.' : 'TẠM tính từ ngày gửi — nhập ngày nhận để tính đúng.'} Không kể thời gian do lý do bất khả kháng.` })
  }
  const ycBoSung = chuoi(d.ngayYeuCauBoSung) || null
  const nhanBoSung = chuoi(d.ngayNhanBoSung) || null
  hanCho('han_nop_bo_sung', 'Hạn cơ quan chuẩn bị dự án nộp bổ sung (quá hạn → dừng thẩm định)', ycBoSung, chuoi(d.ngayCqcbNhanYcBoSung) || null)
  const tamDung = chuoi(d.ngayTamDung) || null
  const nhanKhacPhuc = chuoi(d.ngayNhanKhacPhuc) || null
  hanCho('han_khac_phuc', 'Hạn khắc phục sau tạm dừng (quá hạn → dừng thẩm định)', tamDung, chuoi(d.ngayCqcbNhanTamDung) || null)

  // Đ37 k1: tính từ ngày nhận đủ hồ sơ HỢP LỆ. Cán bộ xác nhận ở ngayHoSoHopLe; chưa xác nhận thì tạm
  // tính. Có tạm dừng: tính lại từ đầu khi nộp lại hồ sơ đã khắc phục (Đ36 k5).
  const hopLe = chuoi(d.ngayHoSoHopLe) || null
  const tamTinh = tamDung ? null : ycBoSung ? nhanBoSung : tiepNhan
  const mocThamDinhTu: NgayISO | null = tamDung ? nhanKhacPhuc : (hopLe ?? tamTinh)
  const laTamTinh = !tamDung && !hopLe
  const tg = thoiGianThamDinh(chuoi(d.nhomDuAn), CAP_I_PLUS.includes(chuoi(d.capCongTrinh)))
  if (tg && mocThamDinhTu) {
    const han = tg.donVi === 'ngay' ? congNgayLich(mocThamDinhTu, tg.so) : cong(mocThamDinhTu, tg.so, lich, thieu)
    moc.push({ ma: 'han_thong_bao', nhan: `Hạn thông báo kết quả thẩm định (${tg.so} ${tg.donVi === 'ngay' ? 'ngày' : 'ngày làm việc'})`, ngay: han, canCu: tg.canCu,
      ghiChu: tamDung ? 'Tính lại từ đầu kể từ ngày nhận hồ sơ khắc phục.' : laTamTinh ? 'TẠM tính — chưa xác nhận ngày nhận đủ hồ sơ hợp lệ.' : 'Tính từ ngày nhận đủ hồ sơ hợp lệ.' })
    const giaHan = soTu(d.soNgayGiaHan)
    if (co(d, 'coGiaHan') && giaHan && giaHan > 0 && han) {
      const hanGH = tg.donVi === 'ngay' ? congNgayLich(han, giaHan) : cong(han, giaHan, lich, thieu)
      moc.push({ ma: 'han_gia_han', nhan: `Hạn sau gia hạn (+${giaHan})`, ngay: hanGH, canCu: C('Điều 37 khoản 2') })
    }
  }
  return { moc, thieuLichNghi: thieu.v, mocThamDinhTu }
}

// ───────────────────────── Định nghĩa form ─────────────────────────

const hsKinhDoanh = (d: DuLieuForm) => laKinhDoanh(d)

export const FORM_HO_SO_BCNCKT: DinhNghiaForm = {
  ma: 'nd217-ho-so-bcnckt',
  ten: 'Hồ sơ thẩm định Báo cáo nghiên cứu khả thi',
  nhom: [
    {
      key: 'tiep_nhan', tieuDe: '1. Tiếp nhận hồ sơ', moTa: 'Thông tin Tờ trình theo Mẫu số 01 Phụ lục I và việc tiếp nhận tại Bộ phận một cửa (Điều 36 khoản 1, 2).',
      truong: [
        { key: 'tenDuAn', label: 'Tên dự án / công trình của dự án', kieu: 'text', batBuoc: true, doDaiToiDa: 500, viTriMau: 'Mẫu 01 mục I.1' },
        { key: 'coQuanChuanBi', label: 'Cơ quan chuẩn bị dự án', kieu: 'text', batBuoc: true, doDaiToiDa: 300, viTriMau: 'Mẫu 01 mục I.7' },
        { key: 'lienHe', label: 'Địa chỉ, điện thoại liên hệ', kieu: 'text', doDaiToiDa: 300, viTriMau: 'Mẫu 01 mục I.7' },
        { key: 'soToTrinh', label: 'Số Tờ trình', kieu: 'text', batBuoc: true, doDaiToiDa: 60 },
        { key: 'ngayToTrinh', label: 'Ngày Tờ trình', kieu: 'date', batBuoc: true },
        { key: 'ngayTiepNhan', label: 'Ngày tiếp nhận hồ sơ', kieu: 'date', batBuoc: true, canCu: C('Điều 36 khoản 3') },
        { key: 'hinhThucNop', label: 'Hình thức nộp', kieu: 'radio', batBuoc: true, canCu: C('Điều 36 khoản 1'),
          luaChon: LC([['truc_tiep', 'Trực tiếp tại Bộ phận Một cửa'], ['buu_chinh', 'Dịch vụ bưu chính'], ['truc_tuyen', 'Trực tuyến (Cổng DVC quốc gia)']]) },
        { key: 'nguoiQuyetDinhDauTu', label: 'Người quyết định đầu tư', kieu: 'text', batBuoc: true, doDaiToiDa: 300, viTriMau: 'Mẫu 01 mục I.6' },
      ],
    },
    {
      key: 'tham_quyen', tieuDe: '2. Phân loại dự án và thẩm quyền', moTa: 'Hệ thống tự xác định cơ quan có thẩm quyền theo Điều 32, 33, 73 — chọn đúng theo văn bản chủ trương đầu tư.',
      truong: [
        { key: 'loaiDuAn', label: 'Loại dự án', kieu: 'select', batBuoc: true, luaChon: LOAI_DU_AN, canCu: C('Điều 32 khoản 1') },
        { key: 'coQuanChuQuan', label: 'Cơ quan chủ quản / cơ quan có thẩm quyền (PPP)', kieu: 'select', luaChon: CO_QUAN_CHU_QUAN, canCu: C('Điều 33 khoản 1 điểm a, đ'),
          batBuocKhi: (d) => la(d, 'loaiDuAn', 'dau_tu_cong', 'ppp') },
        { key: 'capQuyetDinhDauTu', label: 'Cấp quyết định đầu tư', kieu: 'select', batBuoc: true, luaChon: CAP_QUYET_DINH_DAU_TU, canCu: C('Điều 32 khoản 4') },
        { key: 'vaiTroSo', label: 'Vai trò của Sở trong hồ sơ này', kieu: 'radio', luaChon: VAI_TRO_SO, canCu: C('Điều 31 khoản 3; Điều 38 khoản 6'),
          hienKhi: coTheChuTri, batBuocKhi: coTheChuTri,
          goiY: 'Chọn Mẫu 08 chỉ khi có văn bản của UBND tỉnh giao Sở làm cơ quan chủ trì thẩm định dự án.' },
        { key: 'vanBanGiaoChuTri', label: 'Văn bản giao Sở chủ trì thẩm định (số, ngày, cơ quan ban hành)', kieu: 'text', doDaiToiDa: 300, canCu: C('Điều 31 khoản 3'),
          hienKhi: laChuTriMau08, batBuocKhi: laChuTriMau08 },
        { key: 'nhomDuAn', label: 'Nhóm dự án', kieu: 'select', batBuoc: true, luaChon: NHOM_DU_AN, viTriMau: 'Mẫu 01 mục I.2', goiY: 'Theo văn bản chủ trương đầu tư; hệ thống không tự suy từ tổng mức đầu tư.' },
        { key: 'chuyenNganh', label: 'Chuyên ngành dự án', kieu: 'select', batBuoc: true, luaChon: CHUYEN_NGANH, canCu: C('Điều 73 khoản 5') },
        { key: 'loaiCongTrinh', label: 'Loại công trình chính', kieu: 'text', batBuoc: true, doDaiToiDa: 200, viTriMau: 'Mẫu 01 mục I.2' },
        { key: 'capCongTrinh', label: 'Cấp công trình chính (cao nhất)', kieu: 'select', batBuoc: true, luaChon: CAP_CONG_TRINH, canCu: C('Điều 33 khoản 3'),
          goiY: 'Dự án nhiều công trình: lấy công trình chính, hoặc công trình chính có cấp cao nhất.' },
        { key: 'nhieuCongTrinhChinhCungCap', label: 'Có nhiều công trình chính cùng cấp', kieu: 'checkbox', canCu: C('Điều 33 khoản 3') },
        { key: 'thoiHanSuDung', label: 'Thời hạn sử dụng theo thiết kế của công trình chính', kieu: 'text', doDaiToiDa: 100, viTriMau: 'Mẫu 01 mục I.2' },
        { key: 'phamViTrinh', label: 'Phạm vi trình thẩm định', kieu: 'select', batBuoc: true, luaChon: PHAM_VI_TRINH, canCu: C('Điều 33 khoản 4, 5'), viTriMau: 'Mẫu 01 mục I.5' },
        { key: 'linhVucRieng', label: 'Thuộc lĩnh vực riêng (nếu có)', kieu: 'multiselect', luaChon: LINH_VUC_RIENG, canCu: C('Điều 33 khoản 1 điểm b, c, d, g') },
        // Chỉ QUỐC HỘI (Đ32 k2, Đ33 k2). Thủ tướng chấp thuận chủ trương chỉ là tiêu chí "quy mô lớn"
        // của Đ32 k1 điểm c (chọn ở Loại dự án), không tự kéo dự án lên bộ.
        { key: 'qhChuTruong', label: 'Quốc hội quyết định hoặc chấp thuận chủ trương đầu tư', kieu: 'checkbox', canCu: C('Điều 32 khoản 2; Điều 33 khoản 2'),
          goiY: 'Thủ tướng chấp thuận chủ trương KHÔNG thuộc ô này — chỉ xếp dự án vào loại "quy mô lớn".' },
        { key: 'ttgGiaoBo', label: 'Thủ tướng giao cơ quan thuộc bộ thẩm định', kieu: 'checkbox', canCu: C('Điều 32 khoản 2') },
        { key: 'lienTinh', label: 'Dự án trên địa bàn từ 02 tỉnh trở lên', kieu: 'checkbox', canCu: C('Điều 32 khoản 2') },
        { key: 'trongKhuKinhTe', label: 'Nằm trong KCN, KCX, khu công nghệ cao, khu kinh tế được giao Ban Quản lý', kieu: 'checkbox', canCu: C('Điều 32 khoản 3') },
        { key: 'hinhThucThamDinh', label: 'Hình thức thẩm định', kieu: 'radio', batBuoc: true, canCu: C('Điều 33 khoản 2; Điều 34'),
          luaChon: LC([['co_quan', 'Cơ quan chuyên môn thẩm định'], ['hoi_dong', 'Hội đồng thẩm định (dự án QTQG, dự án QH quyết định/chấp thuận chủ trương)']]) },
      ],
    },
    {
      key: 'thong_tin', tieuDe: '3. Thông tin chung dự án (Mẫu số 01 mục I)',
      truong: [
        { key: 'maDinhDanh', label: 'Mã định danh dự án', kieu: 'text', doDaiToiDa: 60, viTriMau: 'Mẫu 01 mục I.3' },
        { key: 'quyMo', label: 'Quy mô đầu tư xây dựng (công suất, chỉ tiêu chính)', kieu: 'textarea', batBuoc: true, doDaiToiDa: 5000, viTriMau: 'Mẫu 01 mục I.4' },
        { key: 'diaDiem', label: 'Địa điểm xây dựng (địa danh cấp xã, tỉnh)', kieu: 'text', batBuoc: true, doDaiToiDa: 500, viTriMau: 'Mẫu 01 mục I.8' },
        { key: 'viTriHuongTuyen', label: 'Vị trí công trình trình thẩm định; điểm đầu, điểm cuối, hướng tuyến, điểm khống chế (công trình theo tuyến)', kieu: 'textarea', doDaiToiDa: 3000, viTriMau: 'Mẫu 01 mục I.8' },
        { key: 'congTrinhTrinh', label: 'Công trình trình thẩm định: loại, cấp, thời hạn sử dụng theo thiết kế', kieu: 'textarea', doDaiToiDa: 3000, viTriMau: 'Mẫu 01 mục I.5',
          hienKhi: (d) => !la(d, 'phamViTrinh', 'toan_bo'), batBuocKhi: (d) => !rong(d.phamViTrinh) && !la(d, 'phamViTrinh', 'toan_bo') },
        { key: 'chiPhiHangMuc', label: 'Chi phí đầu tư hạng mục công trình trình thẩm định', kieu: 'number', min: 0, donVi: 'đồng', viTriMau: 'Mẫu 01 mục I.9',
          hienKhi: (d) => la(d, 'phamViTrinh', 'mot_so_cong_trinh') },
        { key: 'tomTatNoiDung', label: 'Tóm tắt nội dung cơ bản của BCNCKT trình thẩm định (mục III của thông báo; để trống thì dùng "Quy mô đầu tư xây dựng")', kieu: 'textarea', doDaiToiDa: 8000, viTriMau: 'Mẫu 03/08 mục III' },
        { key: 'thongSoNha', label: 'Thông số công trình dạng nhà (diện tích XD, mật độ, tổng diện tích sàn, hệ số SDĐ, số tầng, chiều cao, chỉ giới, cốt XD, công năng)', kieu: 'textarea', doDaiToiDa: 5000, viTriMau: 'Mẫu 03 mục III' },
        { key: 'dienTichDat', label: 'Diện tích sử dụng đất', kieu: 'number', min: 0, donVi: 'ha', viTriMau: 'Mẫu 01 mục I.8' },
        { key: 'tongMucDauTu', label: 'Tổng mức đầu tư', kieu: 'number', min: 0, donVi: 'đồng', viTriMau: 'Mẫu 01 mục I.9',
          batBuocKhi: (d) => la(d, 'loaiDuAn', 'dau_tu_cong', 'ppp') },
        { key: 'nguonVon', label: 'Nguồn vốn đầu tư', kieu: 'select', batBuoc: true, viTriMau: 'Mẫu 01 mục I.10',
          luaChon: LC([['dau_tu_cong', 'Vốn đầu tư công'], ['chi_thuong_xuyen', 'Vốn chi thường xuyên từ ngân sách nhà nước'], ['nsnn_khac', 'Vốn ngân sách nhà nước khác'], ['von_khac', 'Vốn khác'], ['ppp', 'Thực hiện theo phương thức PPP']]) },
        { key: 'thoiGianThucHien', label: 'Thời gian thực hiện dự án; phân kỳ đầu tư', kieu: 'text', doDaiToiDa: 300, viTriMau: 'Mẫu 01 mục I.11' },
        { key: 'quyChuan', label: 'Quy chuẩn kỹ thuật, tiêu chuẩn áp dụng', kieu: 'textarea', batBuoc: true, doDaiToiDa: 5000, viTriMau: 'Mẫu 01 mục I.12', canCu: C('Điều 38 khoản 3') },
        { key: 'nhaThauLapDuAn', label: 'Nhà thầu tư vấn lập BCNCKT / thiết kế', kieu: 'text', batBuoc: true, doDaiToiDa: 300, viTriMau: 'Mẫu 01 mục I.13' },
        { key: 'mstNhaThauLapDuAn', label: 'Mã số doanh nghiệp nhà thầu lập dự án', kieu: 'mst', batBuoc: true, viTriMau: 'Mẫu 01 mục I.13' },
        { key: 'nhaThauKhaoSat', label: 'Nhà thầu khảo sát xây dựng', kieu: 'text', doDaiToiDa: 300, viTriMau: 'Mẫu 01 mục I.14' },
        { key: 'mstNhaThauKhaoSat', label: 'Mã số doanh nghiệp nhà thầu khảo sát', kieu: 'mst', batBuocKhi: (d) => !rong(d.nhaThauKhaoSat), viTriMau: 'Mẫu 01 mục I.14' },
        { key: 'thuocDienThamTra', label: 'Công trình thuộc đối tượng phải thẩm tra thiết kế', kieu: 'radio', batBuoc: true, canCu: 'Khoản 5 Điều 26 Luật Xây dựng năm 2025',
          luaChon: LC([['co', 'Có'], ['khong', 'Không'], ['khong_bat_buoc_co_tham_tra', 'Không bắt buộc nhưng có thẩm tra']]) },
        { key: 'nhaThauThamTra', label: 'Nhà thầu thẩm tra thiết kế', kieu: 'text', doDaiToiDa: 300, viTriMau: 'Mẫu 01 mục I.15',
          hienKhi: (d) => !la(d, 'thuocDienThamTra', 'khong'), batBuocKhi: (d) => !la(d, 'thuocDienThamTra', 'khong') },
        { key: 'mstNhaThauThamTra', label: 'Mã số doanh nghiệp nhà thầu thẩm tra', kieu: 'mst', viTriMau: 'Mẫu 01 mục I.15',
          hienKhi: (d) => !la(d, 'thuocDienThamTra', 'khong'), batBuocKhi: (d) => !la(d, 'thuocDienThamTra', 'khong') },
        { key: 'laSuaChuaCaiTao', label: 'Dự án sửa chữa, cải tạo', kieu: 'checkbox', canCu: C('Điều 33 khoản 6; Điều 35 khoản 2 điểm m') },
        { key: 'coViPhamHanhChinh', label: 'Dự án có vi phạm hành chính đã bị xử phạt, khắc phục hậu quả yêu cầu thẩm định', kieu: 'checkbox', canCu: C('Điều 35 khoản 2 điểm l') },
        { key: 'coThiTuyen', label: 'Có yêu cầu thi tuyển phương án kiến trúc', kieu: 'checkbox', canCu: C('Điều 35 khoản 2 điểm c') },
        { key: 'duongSatTieuChuan', label: 'Tuyến đường sắt có yêu cầu chấp thuận danh mục tiêu chuẩn', kieu: 'checkbox', canCu: C('Điều 35 khoản 2 điểm i') },
      ],
    },
    {
      key: 'ho_so', tieuDe: '4. Thành phần hồ sơ (Điều 35 khoản 2)', moTa: 'Đánh dấu tài liệu đã có. Mục chỉ hiện khi dự án thuộc trường hợp phải nộp.',
      truong: [
        { key: 'hs_toTrinh', label: 'Tờ trình thẩm định theo Mẫu số 01 Phụ lục I', kieu: 'checkbox', canCu: C('Điều 35 khoản 2') },
        { key: 'hs_chuTruong', label: 'a) Văn bản chủ trương đầu tư / phê duyệt thông tin dự án / phê duyệt Đề án du lịch sinh thái trong rừng', kieu: 'checkbox', canCu: C('Điều 35 khoản 2 điểm a') },
        { key: 'chuyenTiepKhongChuTruong', label: 'Dự án chuyển tiếp theo pháp luật đầu tư, không có yêu cầu chấp thuận chủ trương đầu tư', kieu: 'checkbox', hienKhi: hsKinhDoanh, canCu: C('Điều 35 khoản 2 điểm b') },
        { key: 'hs_giayPhepDauTu', label: 'b) Giấy phép/Giấy chứng nhận đầu tư, QĐ trúng đấu giá/đấu thầu hoặc văn bản pháp lý tương đương', kieu: 'checkbox', hienKhi: (d) => hsKinhDoanh(d) && co(d, 'chuyenTiepKhongChuTruong'), canCu: C('Điều 35 khoản 2 điểm b') },
        { key: 'hs_thiTuyen', label: 'c) Văn bản phê duyệt phương án kiến trúc qua thi tuyển và bản vẽ', kieu: 'checkbox', hienKhi: (d) => co(d, 'coThiTuyen'), canCu: C('Điều 35 khoản 2 điểm c') },
        { key: 'hs_quyHoach', label: 'd) Văn bản phê duyệt và bản vẽ quy hoạch làm căn cứ lập dự án', kieu: 'checkbox', canCu: C('Điều 35 khoản 2 điểm d') },
        { key: 'hs_dauNoi', label: 'đ) Văn bản thỏa thuận đấu nối HTKT; chấp thuận độ cao công trình (nếu có)', kieu: 'checkbox', canCu: C('Điều 35 khoản 2 điểm đ') },
        { key: 'hs_khaoSat', label: 'g) Hồ sơ khảo sát xây dựng được phê duyệt', kieu: 'checkbox', canCu: C('Điều 35 khoản 2 điểm g') },
        { key: 'hs_bcnckt', label: 'h) Báo cáo nghiên cứu khả thi (thuyết minh + hồ sơ thiết kế)', kieu: 'checkbox', canCu: C('Điều 35 khoản 2 điểm h') },
        { key: 'hs_baoCaoThamTra', label: 'h) Báo cáo kết quả thẩm tra thiết kế theo Mẫu số 02', kieu: 'checkbox', hienKhi: (d) => !la(d, 'thuocDienThamTra', 'khong'), canCu: C('Điều 35 khoản 2 điểm h') },
        { key: 'hs_tieuChuanDuongSat', label: 'i) Văn bản chấp thuận danh mục tiêu chuẩn (đường sắt)', kieu: 'checkbox', hienKhi: (d) => co(d, 'duongSatTieuChuan'), canCu: C('Điều 35 khoản 2 điểm i') },
        { key: 'hs_tongMuc', label: 'k) Tổng mức đầu tư; thông tin giá, định mức, báo giá, kết quả thẩm định giá', kieu: 'checkbox', canCu: C('Điều 35 khoản 2 điểm k'),
          goiY: 'Bắt buộc với dự án tại điểm a, b, c khoản 1 Điều 17 Luật Xây dựng 2025 — đối chiếu điều này.' },
        { key: 'hs_viPham', label: 'l) Báo cáo quá trình thực hiện, biên bản/quyết định xử phạt, báo cáo kiểm định khả năng chịu lực', kieu: 'checkbox', hienKhi: (d) => co(d, 'coViPhamHanhChinh'), canCu: C('Điều 35 khoản 2 điểm l') },
        { key: 'hs_suaChua', label: 'm) Hồ sơ khảo sát hiện trạng, báo cáo kiểm định khả năng chịu lực (nếu liên quan)', kieu: 'checkbox', hienKhi: (d) => co(d, 'laSuaChuaCaiTao'), canCu: C('Điều 35 khoản 2 điểm m') },
        { key: 'hs_cchn', label: 'Danh sách mã số chứng chỉ hành nghề chủ nhiệm khảo sát, chủ nhiệm/chủ trì thiết kế, thẩm tra', kieu: 'checkbox', canCu: 'Mẫu số 01 Phụ lục I mục II.3' },
        { key: 'hs_phapLyNhaThau', label: 'Hồ sơ pháp lý nhà thầu tư vấn: Giấy chứng nhận đăng ký kinh doanh (hoặc tương đương); mã số chứng chỉ năng lực (nếu có) của nhà thầu khảo sát, thiết kế, thẩm tra', kieu: 'checkbox', canCu: 'Mẫu số 08 mục II.3' },
        { key: 'hs_gpNhaThauNN', label: 'Giấy phép hoạt động xây dựng của nhà thầu tư vấn nước ngoài (nếu có)', kieu: 'checkbox', canCu: 'Mẫu số 08 mục II.3' },
        { key: 'hs_xacNhan', label: 'Hồ sơ có xác nhận của cơ quan chuẩn bị dự án (nộp trực tuyến: ký số)', kieu: 'checkbox', canCu: C('Điều 35 khoản 1 điểm b') },
      ],
    },
    {
      key: 'xu_ly', tieuDe: '5. Quá trình xử lý', moTa: 'Yêu cầu bổ sung chỉ một lần; tạm dừng không quá một lần; gia hạn một lần.',
      truong: [
        { key: 'ngayYeuCauBoSung', label: 'Ngày gửi yêu cầu bổ sung (Mẫu số 15)', kieu: 'date', canCu: C('Điều 36 khoản 3 điểm a') },
        { key: 'noiDungBoSung', label: 'Nội dung yêu cầu bổ sung (mỗi dòng một nội dung)', kieu: 'textarea', doDaiToiDa: 8000, batBuocKhi: (d) => !rong(d.ngayYeuCauBoSung) },
        { key: 'ngayCqcbNhanYcBoSung', label: 'Ngày cơ quan chuẩn bị dự án NHẬN yêu cầu bổ sung', kieu: 'date', hienKhi: (d) => !rong(d.ngayYeuCauBoSung), canCu: C('Điều 36 khoản 5'),
          goiY: 'Hạn 20 ngày làm việc tính từ ngày NHẬN (theo phiếu chuyển/bưu chính/cổng DVC). Để trống thì hệ thống tạm tính từ ngày gửi.' },
        { key: 'ngayNhanBoSung', label: 'Ngày nhận đủ hồ sơ bổ sung', kieu: 'date', hienKhi: (d) => !rong(d.ngayYeuCauBoSung) },
        { key: 'ngayHoSoHopLe', label: 'Ngày xác định nhận đủ hồ sơ hợp lệ', kieu: 'date', canCu: C('Điều 37 khoản 1'),
          goiY: 'Mốc bắt đầu tính thời gian thẩm định. Để trống thì hệ thống TẠM tính từ ngày tiếp nhận (hoặc ngày nhận hồ sơ bổ sung).' },
        { key: 'ngayTamDung', label: 'Ngày thông báo tạm dừng thẩm định (Mẫu số 16)', kieu: 'date', canCu: C('Điều 36 khoản 4') },
        { key: 'noiDungTamDung', label: 'Lỗi, sai sót dẫn đến tạm dừng (mỗi dòng một nội dung)', kieu: 'textarea', doDaiToiDa: 8000, batBuocKhi: (d) => !rong(d.ngayTamDung) },
        { key: 'ngayCqcbNhanTamDung', label: 'Ngày cơ quan chuẩn bị dự án NHẬN thông báo tạm dừng', kieu: 'date', hienKhi: (d) => !rong(d.ngayTamDung), canCu: C('Điều 36 khoản 5') },
        { key: 'ngayNhanKhacPhuc', label: 'Ngày nhận hồ sơ khắc phục', kieu: 'date', hienKhi: (d) => !rong(d.ngayTamDung) },
        { key: 'coGiaHan', label: 'Gia hạn thời gian thẩm định', kieu: 'checkbox', canCu: C('Điều 37 khoản 2') },
        { key: 'soNgayGiaHan', label: 'Số ngày gia hạn', kieu: 'number', min: 1, soNguyen: true, hienKhi: (d) => co(d, 'coGiaHan'), batBuocKhi: (d) => co(d, 'coGiaHan') },
        { key: 'lyDoGiaHan', label: 'Lý do gia hạn (ghi trong văn bản gửi người đề nghị)', kieu: 'textarea', doDaiToiDa: 3000, hienKhi: (d) => co(d, 'coGiaHan'), batBuocKhi: (d) => co(d, 'coGiaHan') },
        { key: 'dungThamDinh', label: 'Đã dừng thẩm định, trả hồ sơ (quá 20 ngày làm việc không khắc phục)', kieu: 'checkbox', canCu: C('Điều 36 khoản 5') },
      ],
    },
    {
      key: 'ket_qua', tieuDe: '6. Kết quả thẩm định (Mẫu số 03 / Mẫu số 08)',
      moTa: 'Mục V.1–V.5 dùng chung cho hai mẫu (Mẫu 08 đánh số lại thành V.4–V.8). Các mục "Mẫu 08" chỉ hiện khi Sở được giao chủ trì thẩm định.',
      truong: [
        { key: 'canCuChiPhi', label: 'Mẫu 08 — Căn cứ văn bản QPPL về quản lý chi phí đầu tư xây dựng (số, ngày, trích yếu)', kieu: 'text', doDaiToiDa: 300,
          canCu: 'Mẫu số 08 phần căn cứ', hienKhi: laChuTriMau08, goiY: 'Ghi đúng văn bản đang có hiệu lực; để trống thì văn bản in "…" để điền tay.' },
        { key: 'kq08_chuTruong', label: 'Mẫu 08 V.1 — Phù hợp với chủ trương đầu tư (nếu có)', kieu: 'textarea', doDaiToiDa: 8000, canCu: 'Mẫu số 08 mục V.1', hienKhi: laChuTriMau08 },
        { key: 'kq08_nguonVonHieuQua', label: 'Mẫu 08 V.2 — Nguồn vốn; yếu tố bảo đảm tính khả thi, hiệu quả; xác định tổng mức đầu tư', kieu: 'textarea', doDaiToiDa: 8000, canCu: 'Mẫu số 08 mục V.2', hienKhi: laChuTriMau08 },
        { key: 'kq08_nhiemVuThietKe', label: 'Mẫu 08 V.3 — Phù hợp của thiết kế xây dựng với nhiệm vụ thiết kế', kieu: 'textarea', doDaiToiDa: 8000, canCu: 'Mẫu số 08 mục V.3', hienKhi: laChuTriMau08 },
        // Ba trạng thái (Codex #3): để trống ≠ "không có" — văn bản chỉ khẳng định "không có" khi cán bộ chọn rõ.
        { key: 'thietKeCongNghe', label: 'Mẫu 08 — Dự án có thiết kế công nghệ không', kieu: 'radio', luaChon: LC([['co', 'Có'], ['khong', 'Không']]),
          canCu: 'Mẫu số 08 mục V.9', hienKhi: laChuTriMau08, batBuocKhi: laChuTriMau08 },
        { key: 'kq08_congNghe', label: 'Mẫu 08 V.9 — Phù hợp của thiết kế công nghệ với yêu cầu dự án', kieu: 'textarea', doDaiToiDa: 8000, canCu: 'Mẫu số 08 mục V.9',
          hienKhi: (d) => laChuTriMau08(d) && la(d, 'thietKeCongNghe', 'co') },
        { key: 'kq08_moiTruong', label: 'Mẫu 08 V.10 — Thực hiện thủ tục về môi trường', kieu: 'textarea', doDaiToiDa: 8000, canCu: 'Mẫu số 08 mục V.10', hienKhi: laChuTriMau08 },
        { key: 'kq08_hinhThucQlda', label: 'Mẫu 08 V.11 — Hình thức quản lý dự án', kieu: 'textarea', doDaiToiDa: 8000, canCu: 'Mẫu số 08 mục V.11', hienKhi: laChuTriMau08 },
        { key: 'kq08_khac', label: 'Mẫu 08 V.12 — Nội dung khác theo pháp luật liên quan, yêu cầu của người quyết định đầu tư', kieu: 'textarea', doDaiToiDa: 8000, canCu: 'Mẫu số 08 mục V.12', hienKhi: laChuTriMau08 },
        { key: 'kq_tuanThuPhapLuat', label: 'V.1 Tuân thủ pháp luật về lập dự án, thiết kế; năng lực hành nghề', kieu: 'textarea', doDaiToiDa: 8000, canCu: 'Mẫu số 03 mục V.1' },
        { key: 'kq_phuHopQuyHoach', label: 'V.2 Phù hợp của thiết kế với quy hoạch làm cơ sở lập dự án', kieu: 'textarea', doDaiToiDa: 8000, canCu: C('Điều 38 khoản 1') },
        { key: 'kq_ketNoiHaTang', label: 'V.3 Khả năng kết nối hạ tầng kỹ thuật khu vực', kieu: 'textarea', doDaiToiDa: 8000, canCu: C('Điều 38 khoản 2') },
        { key: 'kq_quyChuanAnToan', label: 'V.4 Quy chuẩn, tiêu chuẩn; an toàn xây dựng; phòng cháy chữa cháy', kieu: 'textarea', doDaiToiDa: 8000, canCu: C('Điều 38 khoản 3, 4') },
        { key: 'kq_chiPhi', label: 'V.5 Tuân thủ quy định quản lý chi phí đầu tư xây dựng', kieu: 'textarea', doDaiToiDa: 8000, canCu: C('Điều 38 khoản 5'),
          hienKhi: (d) => la(d, 'loaiDuAn', 'dau_tu_cong', 'ppp') },
        { key: 'ketLuan', label: 'Kết luận', kieu: 'radio', luaChon: KET_LUAN, canCu: 'Mẫu số 03 mục VI' },
        { key: 'kienNghi', label: 'Các kiến nghị', kieu: 'textarea', doDaiToiDa: 5000 },
        { key: 'yeuCauHoanThien', label: 'Yêu cầu sửa đổi, bổ sung, hoàn thiện', kieu: 'textarea', doDaiToiDa: 8000,
          batBuocKhi: (d) => la(d, 'ketLuan', 'du_sau_hoan_thien', 'chua_du') },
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

FORM_HO_SO_BCNCKT.quyTac.push(
  {
    ma: 'tham_quyen',
    kiem: (d) => {
      const r = xacDinhThamQuyen(d)
      const out: PhatHien[] = r.luuY.map((s, i) => ph(`tham_quyen_luu_y_${i}`, 'thong_tin', s))
      if (r.coQuan === 'so_xay_dung') out.unshift(ph('tham_quyen', 'thong_tin', r.noiDung, r.canCu))
      else if (r.coQuan === 'chua_du_thong_tin') out.unshift(ph('tham_quyen', 'canh_bao', r.noiDung, r.canCu))
      else out.unshift(ph('tham_quyen', 'loi', `${r.noiDung} Sở Xây dựng không có thẩm quyền → lập văn bản từ chối tiếp nhận, nêu rõ lý do (Điều 36 khoản 2).`, r.canCu, 'loaiDuAn'))
      return out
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
    ma: 'hoi_dong',
    kiem: (d) => {
      const canHoiDong = la(d, 'nhomDuAn', 'qtqg') || co(d, 'qhChuTruong')
      if (la(d, 'hinhThucThamDinh', 'hoi_dong') && !canHoiDong) return ph('hoi_dong', 'canh_bao', 'Hội đồng thẩm định chỉ được thành lập cho dự án quan trọng quốc gia, dự án do Quốc hội quyết định hoặc chấp thuận chủ trương đầu tư.', C('Điều 33 khoản 2; Điều 34 khoản 1'), 'hinhThucThamDinh')
      if (canHoiDong && la(d, 'hinhThucThamDinh', 'co_quan')) return ph('hoi_dong', 'thong_tin', 'Dự án thuộc diện được thành lập Hội đồng thẩm định — xem xét đề xuất trong 07 ngày làm việc kể từ khi tiếp nhận.', C('Điều 33 khoản 2; Điều 34 khoản 2'))
      return null
    },
  },
  {
    ma: 'nhieu_cong_trinh_chinh',
    kiem: (d) => co(d, 'nhieuCongTrinhChinhCungCap')
      ? ph('nhieu_cong_trinh_chinh', 'thong_tin', 'Các công trình chính cùng cấp: cơ quan thẩm định phải lấy ý kiến cơ quan chuyên môn theo chuyên ngành đối với các công trình chính còn lại.', C('Điều 33 khoản 3'))
      : null,
  },
  {
    ma: 'nguon_von_khop_loai',
    kiem: (d) => {
      if (la(d, 'loaiDuAn', 'dau_tu_cong') && !rong(d.nguonVon) && !la(d, 'nguonVon', 'dau_tu_cong')) return ph('nguon_von', 'canh_bao', 'Loại dự án là đầu tư công nhưng nguồn vốn không ghi "vốn đầu tư công".', 'Mẫu số 01 mục I.10', 'nguonVon')
      if (la(d, 'loaiDuAn', 'ppp') && !rong(d.nguonVon) && !la(d, 'nguonVon', 'ppp')) return ph('nguon_von', 'canh_bao', 'Loại dự án là PPP nhưng nguồn vốn không ghi "phương thức PPP".', 'Mẫu số 01 mục I.10', 'nguonVon')
      return null
    },
  },
  {
    ma: 'ngay_hop_ly',
    kiem: (d) => {
      const out: PhatHien[] = []
      const truoc = (a: string, b: string, nhanA: string, nhanB: string, truong: string) => {
        const x = chuoi(d[a]); const y = chuoi(d[b])
        // Mã riêng `thu_tu_ngay:` (như BCKTKT/GPXD): `ngay:` là lỗi ĐỊNH DẠNG ở kiem-tra.ts → chặn lưu (MG-06 c).
        if (x && y && y < x) out.push(ph(`thu_tu_ngay:${b}`, 'loi', `${nhanB} (${y}) không thể trước ${nhanA} (${x}).`, undefined, truong))
      }
      truoc('ngayToTrinh', 'ngayTiepNhan', 'ngày Tờ trình', 'Ngày tiếp nhận', 'ngayTiepNhan')
      truoc('ngayTiepNhan', 'ngayYeuCauBoSung', 'ngày tiếp nhận', 'Ngày yêu cầu bổ sung', 'ngayYeuCauBoSung')
      truoc('ngayYeuCauBoSung', 'ngayNhanBoSung', 'ngày yêu cầu bổ sung', 'Ngày nhận bổ sung', 'ngayNhanBoSung')
      truoc('ngayTiepNhan', 'ngayTamDung', 'ngày tiếp nhận', 'Ngày tạm dừng', 'ngayTamDung')
      truoc('ngayNhanBoSung', 'ngayTamDung', 'ngày nhận hồ sơ bổ sung', 'Ngày tạm dừng', 'ngayTamDung')
      truoc('ngayTamDung', 'ngayNhanKhacPhuc', 'ngày tạm dừng', 'Ngày nhận khắc phục', 'ngayNhanKhacPhuc')
      truoc('ngayTiepNhan', 'ngayThongBao', 'ngày tiếp nhận', 'Ngày thông báo kết quả', 'ngayThongBao')
      return out
    },
  },
  {
    ma: 'thoi_han',
    kiem: (d) => {
      const out: PhatHien[] = []
      const lt = tinhLichTrinh(d)
      const get = (m: string) => lt.moc.find((x) => x.ma === m)?.ngay ?? null
      const hanBS = get('han_bo_sung')
      const yc = chuoi(d.ngayYeuCauBoSung)
      if (yc && hanBS && yc > hanBS) out.push(ph('qua_han_bo_sung', 'canh_bao', `Yêu cầu bổ sung gửi ngày ${yc}, quá hạn 05 ngày làm việc (${hanBS}).`, C('Điều 36 khoản 3'), 'ngayYeuCauBoSung'))
      const tb = chuoi(d.ngayThongBao)
      const hanTB = get('han_gia_han') ?? get('han_thong_bao')
      if (tb && hanTB && tb > hanTB) out.push(ph('qua_han_thong_bao', 'canh_bao', `Thông báo kết quả ngày ${tb} muộn hơn hạn ${hanTB}.`, C('Điều 37'), 'ngayThongBao'))
      if (lt.thieuLichNghi) out.push(ph('lich_nghi', 'canh_bao', 'Lịch nghỉ lễ, Tết và nghỉ bù của năm liên quan chưa được khai đủ: hạn tính được có thể SỚM hơn hạn thật. Đối chiếu lịch nghỉ chính thức.'))
      if (yc && rong(d.ngayNhanBoSung) && !co(d, 'dungThamDinh')) out.push(ph('cho_bo_sung', 'thong_tin', `Đang chờ bổ sung; thời gian thẩm định chưa bắt đầu tính (chỉ tính từ ngày nhận đủ hồ sơ hợp lệ).`, C('Điều 37 khoản 1')))
      return out
    },
  },
  {
    ma: 'gia_han',
    kiem: (d) => {
      if (!co(d, 'coGiaHan')) return null
      const tg = thoiGianThamDinh(chuoi(d.nhomDuAn), CAP_I_PLUS.includes(chuoi(d.capCongTrinh)))
      const n = soTu(d.soNgayGiaHan)
      if (tg && n != null && n > tg.so) return ph('gia_han_vuot', 'loi', `Thời gian gia hạn (${n}) vượt thời gian thẩm định tương ứng (${tg.so}).`, C('Điều 37 khoản 2'), 'soNgayGiaHan')
      return null
    },
  },
  {
    ma: 'ho_so_du',
    kiem: (d) => {
      const thieu: string[] = []
      const can = (k: string, ten: string, dieuKien = true) => { if (dieuKien && !co(d, k)) thieu.push(ten) }
      can('hs_toTrinh', 'Tờ trình Mẫu số 01')
      // Điểm b chỉ thay điểm a với dự án chuyển tiếp không phải chấp thuận chủ trương (Codex 20/11/2026).
      const duocDungDiemB = laKinhDoanh(d) && co(d, 'chuyenTiepKhongChuTruong')
      if (!co(d, 'hs_chuTruong') && !(duocDungDiemB && co(d, 'hs_giayPhepDauTu'))) thieu.push(duocDungDiemB ? 'văn bản chủ trương đầu tư (điểm a) hoặc giấy tờ tương đương (điểm b)' : 'văn bản chủ trương đầu tư (điểm a)')
      can('hs_thiTuyen', 'phê duyệt phương án kiến trúc thi tuyển (điểm c)', co(d, 'coThiTuyen'))
      can('hs_quyHoach', 'văn bản và bản vẽ quy hoạch (điểm d)')
      can('hs_khaoSat', 'hồ sơ khảo sát được phê duyệt (điểm g)')
      can('hs_bcnckt', 'Báo cáo nghiên cứu khả thi (điểm h)')
      can('hs_baoCaoThamTra', 'báo cáo kết quả thẩm tra Mẫu số 02 (điểm h)', la(d, 'thuocDienThamTra', 'co'))
      can('hs_tieuChuanDuongSat', 'chấp thuận danh mục tiêu chuẩn đường sắt (điểm i)', co(d, 'duongSatTieuChuan'))
      can('hs_viPham', 'hồ sơ xử lý vi phạm và kiểm định (điểm l)', co(d, 'coViPhamHanhChinh'))
      can('hs_suaChua', 'hồ sơ khảo sát hiện trạng (điểm m)', co(d, 'laSuaChuaCaiTao'))
      can('hs_xacNhan', 'xác nhận/ký số của cơ quan chuẩn bị dự án (khoản 1 điểm b)')
      const out: PhatHien[] = []
      if (thieu.length) out.push(ph('ho_so_thieu', 'canh_bao', `Hồ sơ chưa hợp lệ, còn thiếu: ${thieu.join('; ')}. Gửi yêu cầu bổ sung MỘT LẦN trong 05 ngày làm việc (Mẫu số 15), hoặc từ chối nếu thuộc Điều 36 khoản 2.`, C('Điều 35; Điều 36 khoản 3')))
      if (la(d, 'loaiDuAn', 'dau_tu_cong', 'ppp') && !co(d, 'hs_tongMuc')) out.push(ph('ho_so_tong_muc', 'canh_bao', 'Chưa có hồ sơ tổng mức đầu tư (giá, định mức, báo giá) — đối chiếu điểm a, b, c khoản 1 Điều 17 Luật Xây dựng 2025 xem dự án có thuộc diện bắt buộc.', C('Điều 35 khoản 2 điểm k')))
      return out
    },
  },
  {
    ma: 'xu_ly_mot_lan',
    kiem: (d) => {
      const out: PhatHien[] = []
      // Thứ tự ngày tạm dừng / nhận bổ sung đã kiểm ở quy tắc ngay_hop_ly.
      if (!rong(d.ngayYeuCauBoSung) && rong(d.ngayNhanBoSung) && !rong(d.ngayTamDung)) {
        out.push(ph('tam_dung_khi_cho_bo_sung', 'loi', 'Tạm dừng thẩm định là việc trong quá trình thẩm định — hồ sơ đang chờ bổ sung, chưa ở giai đoạn thẩm định.', C('Điều 36 khoản 3, 4'), 'ngayTamDung'))
      }
      return out
    },
  },
  {
    ma: 'ket_luan',
    kiem: (d) => {
      if (rong(d.ketLuan)) return null
      const out: PhatHien[] = []
      if (co(d, 'dungThamDinh')) out.push(ph('ket_luan_sau_dung', 'loi', 'Hồ sơ đã dừng thẩm định, không ban hành thông báo kết quả; cơ quan chuẩn bị dự án trình lại thì tính thời hạn lại từ đầu.', C('Điều 36 khoản 5'), 'ketLuan'))
      if (!rong(d.ngayYeuCauBoSung) && rong(d.ngayNhanBoSung)) out.push(ph('ket_luan_chua_bo_sung', 'loi', 'Chưa nhận hồ sơ bổ sung theo yêu cầu thì chưa đủ căn cứ kết luận thẩm định.', C('Điều 36 khoản 3, 5'), 'ketLuan'))
      if (!rong(d.ngayTamDung) && rong(d.ngayNhanKhacPhuc)) out.push(ph('ket_luan_dang_tam_dung', 'loi', 'Đang tạm dừng thẩm định — chưa nhận hồ sơ khắc phục.', C('Điều 36 khoản 4, 5'), 'ketLuan'))
      const thieuDanhGia = ['kq_tuanThuPhapLuat', 'kq_phuHopQuyHoach', 'kq_ketNoiHaTang', 'kq_quyChuanAnToan'].filter((k) => rong(d[k]))
      if (la(d, 'loaiDuAn', 'dau_tu_cong', 'ppp') && rong(d.kq_chiPhi)) thieuDanhGia.push('kq_chiPhi')
      // Mẫu 08: các mục không ghi "(nếu có)" phải có đánh giá; V.9 chỉ khi có thiết kế công nghệ.
      if (laChuTriMau08(d)) {
        // V.12 không ghi "(nếu có)" trong mẫu → bắt buộc (ghi "Không có" nếu không phát sinh). V.1 "(nếu có)":
        // bắt buộc khi hồ sơ có văn bản chủ trương đầu tư (Codex #4).
        for (const k of ['kq08_nguonVonHieuQua', 'kq08_nhiemVuThietKe', 'kq08_moiTruong', 'kq08_hinhThucQlda', 'kq08_khac']) if (rong(d[k])) thieuDanhGia.push(k)
        if (co(d, 'hs_chuTruong') && rong(d.kq08_chuTruong)) thieuDanhGia.push('kq08_chuTruong')
        if (la(d, 'thietKeCongNghe', 'co') && rong(d.kq08_congNghe)) thieuDanhGia.push('kq08_congNghe')
      }
      if (thieuDanhGia.length) out.push(ph('ket_luan_thieu_danh_gia', 'loi', `Kết quả thẩm định phải đánh giá mức độ đáp ứng TỪNG nội dung — còn trống ${thieuDanhGia.length} mục ở phần V.`, C('Điều 38 khoản 6'), thieuDanhGia[0]))
      if (la(d, 'ketLuan', 'du') && !rong(d.yeuCauHoanThien)) out.push(ph('ket_luan_mau_thuan', 'canh_bao', 'Kết luận "đủ điều kiện" nhưng vẫn ghi yêu cầu hoàn thiện — cân nhắc chọn "chỉ đủ điều kiện sau khi hoàn thiện".', 'Mẫu số 03 mục VI', 'ketLuan'))
      return out
    },
  },
  {
    ma: 'vai_tro_so',
    kiem: (d) => {
      if (!laChuTriMau08(d)) return null
      const out: PhatHien[] = [ph('vai_tro_so', 'thong_tin', 'Sở được giao chủ trì thẩm định: có thể dùng Mẫu số 08 (mẫu THAM KHẢO, gộp hai vai trò); Mẫu số 03 vẫn là mẫu bắt buộc cho kết quả thẩm định của cơ quan chuyên môn (Điều 38 khoản 6). Sở tổng hợp kết quả, ý kiến các cơ quan liên quan trình người quyết định đầu tư phê duyệt dự án. Lãnh đạo/pháp chế quyết định dùng mẫu nào.', C('Điều 31 khoản 3, 8; Điều 38 khoản 6'))]
      if (la(d, 'loaiDuAn', 'ppp')) out.push(ph('vai_tro_so_ppp', 'canh_bao', 'Dự án PPP: việc thẩm định của cơ quan có thẩm quyền thực hiện theo pháp luật về PPP, không theo khoản 3 Điều 31 — kiểm tra lại văn bản giao chủ trì.', C('Điều 31 khoản 2'), 'vaiTroSo'))
      if (la(d, 'nhomDuAn', 'qtqg')) out.push(ph('vai_tro_so_qtqg', 'canh_bao', 'Dự án quan trọng quốc gia là dự án đầu tư công: UBND tỉnh được thành lập Hội đồng thẩm định (khoản 1 Điều 31). Nếu đã thành lập Hội đồng thì Hội đồng thẩm định, không dùng Mẫu số 08 của Sở.', C('Điều 31 khoản 1'), 'vaiTroSo'))
      if (la(d, 'hinhThucThamDinh', 'hoi_dong')) out.push(ph('vai_tro_so_hoi_dong', 'loi', 'Đã chọn hình thức Hội đồng thẩm định nhưng lại chọn Sở được giao chủ trì: Hội đồng thực hiện đồng thời thẩm định của người quyết định đầu tư và của cơ quan chuyên môn — chọn lại một trong hai.', C('Điều 31 khoản 1'), 'vaiTroSo'))
      return out
    },
  },
)

// ───────────────────────── Điều kiện xuất từng mẫu ─────────────────────────

export type MauXuat = '03' | '08' | '15' | '16'

/** Kiểm tra trước khi xuất văn bản. Trả danh sách lý do chặn (rỗng = được xuất). */
export function dieuKienXuat(mau: MauXuat, d: DuLieuForm, loiForm: PhatHien[], canhBao: PhatHien[] = []): string[] {
  const chan: string[] = []
  const tq = xacDinhThamQuyen(d)
  if (tq.coQuan !== 'so_xay_dung') chan.push(`Thẩm quyền: ${tq.noiDung}`)
  if (rong(d.tenDuAn) || rong(d.coQuanChuanBi) || rong(d.soToTrinh) || rong(d.ngayToTrinh)) chan.push('Thiếu tên dự án, cơ quan chuẩn bị dự án, số hoặc ngày Tờ trình.')
  // Mọi mẫu: hồ sơ đã dừng thẩm định thì không lập thông báo mới; lỗi ngày tháng làm sai văn bản (Codex #12).
  if (co(d, 'dungThamDinh')) chan.push('Hồ sơ đã dừng thẩm định (Điều 36 khoản 5) — không lập thông báo mới.')
  // `thu_tu_ngay:` không chặn LƯU nhưng vẫn chặn XUẤT (Codex GM-07 #1)
  for (const l of loiForm) if (/^(ngay|thu_tu_ngay):/.test(l.ma)) chan.push(l.noiDung)
  if (mau === '15') {
    if (rong(d.ngayYeuCauBoSung) || rong(d.noiDungBoSung)) chan.push('Nhập ngày và nội dung yêu cầu bổ sung trước khi xuất Mẫu số 15.')
  }
  if (mau === '16') {
    if (rong(d.ngayTamDung) || rong(d.noiDungTamDung)) chan.push('Nhập ngày và nội dung tạm dừng trước khi xuất Mẫu số 16.')
    if (!rong(d.ngayYeuCauBoSung) && rong(d.ngayNhanBoSung)) chan.push('Đang chờ hồ sơ bổ sung — chưa ở giai đoạn thẩm định nên không tạm dừng.')
  }
  // Mẫu 08 chỉ cho trường hợp ở chú thích 1 của mẫu. KHÔNG chặn Mẫu 03 khi Sở được giao chủ trì (Codex #2):
  // Đ38 k6 bắt buộc Mẫu 03 cho cơ quan chuyên môn, Mẫu 08 chỉ là mẫu tham khảo — chưa có căn cứ loại trừ.
  if (mau === '08') {
    if (!laChuTriMau08(d)) chan.push('Mẫu số 08 chỉ dùng khi UBND tỉnh quyết định đầu tư và giao Sở chủ trì thẩm định (chọn ở "Vai trò của Sở").')
    if (la(d, 'hinhThucThamDinh', 'hoi_dong')) chan.push('Hồ sơ do Hội đồng thẩm định — không ban hành Mẫu số 08 với tư cách Sở.')
  }
  if (mau === '03' || mau === '08') {
    if (rong(d.ketLuan)) chan.push('Chưa chọn kết luận thẩm định.')
    for (const l of loiForm) chan.push(l.noiDung)
    // Hồ sơ chưa hợp lệ thì chưa có kết quả thẩm định (Đ35 k1, Đ37 k1) — chặn, không chỉ cảnh báo (Codex #6).
    for (const c of canhBao) if (c.ma === 'ho_so_thieu') chan.push(c.noiDung)
  }
  return [...new Set(chan)]
}
