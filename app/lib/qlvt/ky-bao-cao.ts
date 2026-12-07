/**
 * VT-11 (VT-05 giai đoạn 3): sinh khoảng ngày của kỳ báo cáo từ loại kỳ + kỳ số. Hàm thuần, ngày dạng 'YYYY-MM-DD' (ngày
 * Việt Nam, không giờ). Thiết kế `docs/qlvt/VT05_GD3_THIET_KE.md` §4.1 và §8 (#9, #10).
 * - Từ ngày, đến ngày là nguồn sự thật; loại kỳ chỉ sinh hai ngày này.
 * - Loại 15→14 bắt buộc nhập kỳ số, không đoán từ ngày.
 * - Tên trung tính (mô tả cách cắt ngày); căn cứ chỉ ở chú thích.
 */

export const MA_KY = ['TC', 'N1', 'N2', 'TL', 'T15', 'QL', 'Q15', 'S6', 'S15', 'NL', 'N12', 'N15'] as const
export type MaKy = (typeof MA_KY)[number]
type KieuSo = 'NGAY' | 'THANG' | 'QUY' | 'NUA_NAM' | 'NAM'

export const LOAI_KY: Record<MaKy, { ten: string; kieu: KieuSo; chuThich: string | null }> = {
  TC: { ten: 'Tùy chọn (nhập từ ngày, đến ngày)', kieu: 'NGAY', chuThich: null },
  N1: { ten: 'Nửa đầu tháng (01–15)', kieu: 'THANG', chuThich: 'Quy ước nội bộ phòng (kỳ "1–15 hàng tháng")' },
  N2: { ten: 'Nửa cuối tháng (16–cuối tháng)', kieu: 'THANG', chuThich: 'Quy ước nội bộ phòng (kỳ "cuối tháng")' },
  TL: { ten: 'Tháng (01–cuối tháng)', kieu: 'THANG', chuThich: null },
  T15: { ten: 'Tháng 15→14', kieu: 'THANG', chuThich: 'Cách cắt của NĐ 09/2019 Đ12 k1; chưa xác định áp cho báo cáo nào' },
  QL: { ten: 'Quý (đầu quý–cuối quý)', kieu: 'QUY', chuThich: null },
  Q15: { ten: 'Quý 15→14', kieu: 'QUY', chuThich: 'Cách cắt của NĐ 09/2019 Đ12 k2' },
  S6: { ten: '6 tháng (01/01–30/06; 01/07–31/12)', kieu: 'NUA_NAM', chuThich: 'Cách cắt của TT 37/2023 Đ27 (báo cáo liên vận)' },
  S15: { ten: '6 tháng 15→14', kieu: 'NUA_NAM', chuThich: 'Cách cắt của NĐ 09/2019 Đ12 k3' },
  NL: { ten: 'Năm (01/01–31/12)', kieu: 'NAM', chuThich: null },
  N12: { ten: 'Năm 01/12→30/11', kieu: 'NAM', chuThich: 'Cách cắt của TT 36/2024 Đ46 k2 (cần đối chiếu bản chính thức)' },
  N15: { ten: 'Năm 15/12→14/12', kieu: 'NAM', chuThich: 'Cách cắt của NĐ 09/2019 Đ12 k4' },
}

export const NAM_MIN = 2015
export const NAM_MAX = 2100

/** Kỳ số đã đọc: `so` = tháng 1–12 / quý 1–4 / nửa năm 1–2 / 0 (năm). */
export type KySo = { nam: number; so: number }
export type Ky = { ma: MaKy; kySo: KySo | null; tu: string; den: string }

const p2 = (n: number) => String(n).padStart(2, '0')
const ngay = (y: number, m: number, d: number) => `${y}-${p2(m)}-${p2(d)}`
/** Số ngày của tháng m (1–12). */
const soNgayThang = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate()
/** Ngày cuối tháng; m có thể ngoài 1–12 (tự quy về năm). */
function cuoiThang(y: number, m: number) {
  const d = new Date(Date.UTC(y, m, 0))
  return ngay(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate())
}
/** Ngày `d` của tháng m (m có thể ≤ 0 hoặc > 12). */
function ngayThang(y: number, m: number, d: number) {
  const t = new Date(Date.UTC(y, m - 1, 1))
  return ngay(t.getUTCFullYear(), t.getUTCMonth() + 1, d)
}

export function laNgay(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const [y, m, d] = s.split('-').map(Number)
  return y >= NAM_MIN && y <= NAM_MAX && m >= 1 && m <= 12 && d >= 1 && d <= soNgayThang(y, m)
}

export function congNgay(s: string, n: number): string {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10)
}

/** Số ngày tính cả hai đầu. */
export function doDai(tu: string, den: string): number {
  return Math.round((Date.parse(den + 'T00:00:00Z') - Date.parse(tu + 'T00:00:00Z')) / 86400000) + 1
}

/** Đọc kỳ số theo kiểu của loại kỳ. Tháng "MM/YYYY", quý "Qn/YYYY", nửa năm "6Tn/YYYY", năm "YYYY". */
export function docKySo(ma: MaKy, raw: unknown): KySo | null {
  if (typeof raw !== 'string') return null
  const s = raw.trim().toUpperCase()
  const namOk = (y: number) => y >= NAM_MIN && y <= NAM_MAX
  let r: RegExpMatchArray | null
  switch (LOAI_KY[ma].kieu) {
    case 'THANG':
      r = s.match(/^(\d{1,2})\/(\d{4})$/)
      return r && +r[1] >= 1 && +r[1] <= 12 && namOk(+r[2]) ? { nam: +r[2], so: +r[1] } : null
    case 'QUY':
      r = s.match(/^Q([1-4])\/(\d{4})$/)
      return r && namOk(+r[2]) ? { nam: +r[2], so: +r[1] } : null
    case 'NUA_NAM':
      r = s.match(/^6T([12])\/(\d{4})$/)
      return r && namOk(+r[2]) ? { nam: +r[2], so: +r[1] } : null
    case 'NAM':
      r = s.match(/^(\d{4})$/)
      return r && namOk(+r[1]) ? { nam: +r[1], so: 0 } : null
    default:
      return null
  }
}

export function vietKySo(ma: MaKy, k: KySo): string {
  switch (LOAI_KY[ma].kieu) {
    case 'THANG': return `${p2(k.so)}/${k.nam}`
    case 'QUY': return `Q${k.so}/${k.nam}`
    case 'NUA_NAM': return `6T${k.so}/${k.nam}`
    case 'NAM': return String(k.nam)
    default: return ''
  }
}

export const MAU_KY_SO: Record<KieuSo, string> = { NGAY: '', THANG: '11/2026', QUY: 'Q4/2026', NUA_NAM: '6T2/2026', NAM: '2026' }

/** Khoảng ngày của một loại kỳ có kỳ số (không dùng cho TC). */
export function sinhKhoang(ma: Exclude<MaKy, 'TC'>, k: KySo): { tu: string; den: string } {
  const { nam: y, so } = k
  switch (ma) {
    case 'N1': return { tu: ngay(y, so, 1), den: ngay(y, so, 15) }
    case 'N2': return { tu: ngay(y, so, 16), den: cuoiThang(y, so) }
    case 'TL': return { tu: ngay(y, so, 1), den: cuoiThang(y, so) }
    case 'T15': return { tu: ngayThang(y, so - 1, 15), den: ngay(y, so, 14) }
    case 'QL': return { tu: ngay(y, so * 3 - 2, 1), den: cuoiThang(y, so * 3) }
    case 'Q15': return { tu: ngayThang(y, so * 3 - 3, 15), den: ngay(y, so * 3, 14) }
    case 'S6': return so === 1 ? { tu: ngay(y, 1, 1), den: ngay(y, 6, 30) } : { tu: ngay(y, 7, 1), den: ngay(y, 12, 31) }
    case 'S15': return so === 1 ? { tu: ngay(y - 1, 12, 15), den: ngay(y, 6, 14) } : { tu: ngay(y, 6, 15), den: ngay(y, 12, 14) }
    case 'NL': return { tu: ngay(y, 1, 1), den: ngay(y, 12, 31) }
    case 'N12': return { tu: ngay(y - 1, 12, 1), den: ngay(y, 11, 30) }
    case 'N15': return { tu: ngay(y - 1, 12, 15), den: ngay(y, 12, 14) }
  }
}

export type KetQuaKy = { ok: true; ky: Ky } | { ok: false; loi: string }

/** Đọc loại kỳ + kỳ số (hoặc từ ngày/đến ngày cho TC) từ tham số trang/route. */
export function docKy(raw: { loai?: unknown; kySo?: unknown; tu?: unknown; den?: unknown }): KetQuaKy {
  const ma = typeof raw.loai === 'string' && (MA_KY as readonly string[]).includes(raw.loai) ? (raw.loai as MaKy) : null
  if (!ma) return { ok: false, loi: 'Chưa chọn loại kỳ' }
  if (ma === 'TC') {
    if (!laNgay(raw.tu) || !laNgay(raw.den)) return { ok: false, loi: `Từ ngày, đến ngày phải là ngày hợp lệ (năm ${NAM_MIN}–${NAM_MAX})` }
    if (raw.tu > raw.den) return { ok: false, loi: 'Từ ngày sau đến ngày' }
    return { ok: true, ky: { ma, kySo: null, tu: raw.tu, den: raw.den } }
  }
  const k = docKySo(ma, raw.kySo)
  if (!k) return { ok: false, loi: `Kỳ số không hợp lệ, ví dụ ${MAU_KY_SO[LOAI_KY[ma].kieu]}` }
  return { ok: true, ky: { ma, kySo: k, ...sinhKhoang(ma, k) } }
}

function lui(ma: MaKy, k: KySo): { ma: MaKy; k: KySo } {
  const { nam, so } = k
  switch (LOAI_KY[ma].kieu) {
    case 'THANG':
      if (ma === 'N2') return { ma: 'N1', k }
      if (ma === 'N1') return { ma: 'N2', k: so === 1 ? { nam: nam - 1, so: 12 } : { nam, so: so - 1 } }
      return { ma, k: so === 1 ? { nam: nam - 1, so: 12 } : { nam, so: so - 1 } }
    case 'QUY': return { ma, k: so === 1 ? { nam: nam - 1, so: 4 } : { nam, so: so - 1 } }
    case 'NUA_NAM': return { ma, k: so === 1 ? { nam: nam - 1, so: 2 } : { nam, so: 1 } }
    default: return { ma, k: { nam: nam - 1, so: 0 } }
  }
}

/**
 * Kỳ trước liền kề. Có kỳ số: N1 tháng M → N2 tháng M−1; N2 → N1 cùng tháng; loại khác lùi một kỳ số.
 * TC: khoảng cùng độ dài (tính cả hai đầu) ngay trước. Trả null nếu ra ngoài năm hợp lệ.
 */
export function kyTruoc(ky: Ky): Ky | null {
  if (ky.ma === 'TC' || !ky.kySo) {
    const n = doDai(ky.tu, ky.den)
    const den = congNgay(ky.tu, -1), tu = congNgay(ky.tu, -n)
    return laNgay(tu) ? { ma: 'TC', kySo: null, tu, den } : null
  }
  const t = lui(ky.ma, ky.kySo)
  if (t.k.nam < NAM_MIN) return null
  return { ma: t.ma, kySo: t.k, ...sinhKhoang(t.ma as Exclude<MaKy, 'TC'>, t.k) }
}

/** Lùi một năm một ngày; 29/02 → 28/02. */
function luiNam(s: string): string {
  const [y, m, d] = s.split('-').map(Number)
  return ngay(y - 1, m, Math.min(d, soNgayThang(y - 1, m)))
}

/** Cùng kỳ năm trước. Có kỳ số: sinh lại từ cùng loại, năm − 1. TC: lùi từng đầu mút 1 năm (29/02 → 28/02). */
export function cungKyNamTruoc(ky: Ky): Ky | null {
  if (ky.ma === 'TC' || !ky.kySo) {
    const tu = luiNam(ky.tu), den = luiNam(ky.den)
    return laNgay(tu) ? { ma: 'TC', kySo: null, tu, den } : null
  }
  const k = { nam: ky.kySo.nam - 1, so: ky.kySo.so }
  if (k.nam < NAM_MIN) return null
  return { ma: ky.ma, kySo: k, ...sinhKhoang(ky.ma, k) }
}

const vn = (s: string) => `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`
export { vn as ngayVnKy }

/** Nhãn đầy đủ, ví dụ "Tháng 15→14 11/2026: 15/10/2026 – 14/11/2026". */
export function nhanKy(ky: Ky): string {
  const kh = `${vn(ky.tu)} – ${vn(ky.den)}`
  return ky.ma === 'TC' || !ky.kySo ? `Tùy chọn: ${kh}` : `${LOAI_KY[ky.ma].ten} ${vietKySo(ky.ma, ky.kySo)}: ${kh}`
}
