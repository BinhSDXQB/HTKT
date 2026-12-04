/**
 * VT-05: kiểm gói số liệu TỔNG HỢP QLVT do cán bộ đồng bộ từ Excel (Phuhieu_VBA) lên HTKT.
 * Hàm thuần (không đụng CSDL, không import server-only) để kiểm thử bằng node:test.
 *
 * Thiết kế: docs/qlvt/QLVT_BAO_CAO_TU_DONG_THIET_KE.md §9 (bản 2), §10. Migration nháp 061.
 * Máy chủ KHÔNG tự kiểm được số có đúng của QLVT không: chỉ kiểm cấu trúc, phạm vi, tổng khớp, tính nhất quán giữa
 * các tập, và biến động bất thường so với phiên hiện hành (vượt ngưỡng → CHO_DUYET).
 * v2 (Codex vòng 1, 02/12/2026): đối chiếu số theo đơn vị ≤ số tổng; phạm vi cố định từ 2024 đến ngày lấy; so cả hồ
 * sơ, phân bổ theo đơn vị, lệch từng ngày; danh sách mã thủ tục; kiểm tên DN/HTX; không phản chiếu ký tự lạ.
 */
import { createHash, randomBytes } from 'node:crypto'
import { MA_PHU_HIEU, MA_DON_VI_V3, laMaTongHop, kiemTongHop, tenTongHop } from './tong-hop-don-vi'

export { MA_PHU_HIEU }
export const PHIEN_BAN_GOI = 'QLVT_SYNC_v2'
/**
 * VT-06 (02/12/2026): gói v3 = v2 + ĐỦ 142 mã tổng hợp `TH_*` (lib/qlvt/tong-hop-don-vi.ts) + số theo DN/HTX theo
 * MA_DON_VI_V3. Gói v2 (Excel, tiện ích cũ) vẫn nhận tới khi mọi máy cập nhật.
 */
export const PHIEN_BAN_GOI_V3 = 'QLVT_SYNC_v3'

/**
 * Phiên bản máy khách được chấp nhận; phiên bản khác bị từ chối (fail-closed). Mở nhận 02/12/2026 (người dùng duyệt):
 *  - vba: DB_VBA_v1_20261202 = ModDongBoHTKT (Excel, kênh TOKEN); EXT_v1_20261202 = tiện ích trình duyệt (kênh PHIEN,
 *    app/lib/qlvt/tien-ich.ts);
 *  - js: DB_JS_v1_20261202 = G:\My Drive\QLVT\tools\qlvt_dongbo.js (đã chạy thật trên QLVT 02/12/2026, sha256 33690e8e…).
 * Đổi JS/VBA/tiện ích thì nâng phiên bản và thêm vào đây (giữ bản cũ tới khi máy cán bộ cập nhật xong).
 * Từ điển chỉ tiêu: G:\My Drive\QLVT\tools\dinh_nghia_chi_tieu.py.
 */
export const PHIEN_BAN_CHAP_NHAN: CauHinhPhienBan = {
  // VT-06: EXT_v2_20261202 = tiện ích lập gói v3; DB_JS_v2_20261202 = G:\My Drive\QLVT\tools\qlvt_dongbo_v3.js.
  // VT-07: EXT_v3_20261203 = tiện ích 1.2.0 (cùng JS v3 cho gói số; danh sách giấy gửi riêng, lib/qlvt/danh-sach.ts).
  vba: ['DB_VBA_v1_20261202', 'EXT_v1_20261202', 'EXT_v2_20261202', 'EXT_v3_20261203'],
  js: ['DB_JS_v1_20261202', 'DB_JS_v2_20261202'],
  tuDien: ['DN_v2_20261201'],
}

export type CauHinhPhienBan = { vba: string[]; js: string[]; tuDien: string[] }

/** Giới hạn cứng (chống gói quá lớn; RAM máy chủ 6 GB). */
export const GIOI_HAN = {
  bytes: 2 * 1024 * 1024,
  dongThongKe: 60_000,
  dongHoSo: 60_000,
  chiTieuHienTai: 300,
  donVi: 5_000,
  chiTieuMoiDonVi: 30,
  giaTriToiDa: 10_000_000,
  /** Lúc lấy xong không quá 24 giờ trước lúc gửi; không quá 5 phút sau đồng hồ máy chủ. */
  tuoiToiDaMs: 24 * 3600_000,
  lechDongHoMs: 5 * 60_000,
  thoiGianLayToiDaMs: 2 * 3600_000,
} as const

/** Mọi phạm vi phải bắt đầu không muộn hơn ngày này và kết thúc đúng ngày lấy (chặn thu hẹp lịch sử). */
export const PHAM_VI_TU_TOI_THIEU = '2024-01-01'

/** Mã chỉ tiêu cấp theo ngày (khớp khoá của tools/qlvt_thongke.js TK_v2). MA_PHU_HIEU ở tong-hop-don-vi.ts. */
export const CHI_TIEU_THONG_KE: readonly string[] = ['GPKD', 'TB', 'LV', 'LV_KHAC', ...MA_PHU_HIEU.map((m) => 'PH_' + m)]

/** Bắt buộc có trong mỗi gói (các chỉ tiêu QLVT của từ điển 11 chỉ tiêu). PROPOSED, chờ nghiệp vụ duyệt. */
export const BAT_BUOC_THONG_KE = ['GPKD', 'TB', 'LV', 'PH_XT', 'PH_HD', 'PH_CD', 'PH_TX'] as const
export const BAT_BUOC_HO_SO = ['QLVTQT_GIA_HAN'] as const
export const BAT_BUOC_HIEN_TAI = ['DV_HL', 'GPKD_HL', 'LV_HL', 'PH_XT_HL', 'PH_HD_HL', 'PH_CD_HL', 'PH_TX_HL'] as const

const CO_SO_HIEN_TAI = new Set(['DV', ...CHI_TIEU_THONG_KE.filter((m) => m !== 'LV_KHAC')])
// Hậu tố dài xét trước: "LV_QUA_HAN_CON_HL" cũng kết thúc bằng "_HL".
const HAU_TO_HIEN_TAI = ['QUA_HAN_CON_HL', 'HH30', 'HH60', 'HH90', 'HL'] as const
const RE_MA = /^[A-Z][A-Z0-9_]{0,63}$/
/**
 * Mã thủ tục nhận (danh sách ĐÓNG, Codex v2 #10): các mã đã thấy trên QLVT + nhóm thiếu mã. Mã khác → từ chối cả gói
 * cho tới khi nghiệp vụ duyệt bổ sung vào từ điển (máy khách giai đoạn 2 chỉ gửi mã trong danh sách này).
 */
export const MA_THU_TUC: readonly string[] = ['QLVTQT_GIA_HAN', 'QLVTQT_VN_LAO', 'QLVTQT_VN_CPC', 'QLVTQT_VN_LCPC', 'KHONGMA']
/** Giới hạn dưới của ngày, khớp CHECK qlvt_pham_vi_ngay_chk của migration 061. */
const NGAY_SOM_NHAT = '2015-01-01'
const RE_NGAY = /^\d{4}-\d{2}-\d{2}$/
const RE_LUC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/
const RE_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
const RE_MST = /^[0-9]{10}(-[0-9]{3})?$/
/** Tên phải cho thấy là tổ chức, chặn đường đưa tên cá nhân (hộ kinh doanh) vào nhãn DN/HTX. PROPOSED. */
const RE_TEN_DN = /(công ty|doanh nghiệp|chi nhánh|dntn|tổng công ty|xí nghiệp)/iu
const RE_TEN_HTX = /(hợp tác xã|htx|liên hiệp hợp tác xã)/iu

/** Giá trị do máy khách gửi, chỉ để hiện trong thông báo lỗi: chỉ giữ ký tự an toàn, tối đa 40. */
function hien(v: unknown): string {
  return (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : typeof v).slice(0, 40).replace(/[^A-Za-z0-9_.\-]/g, '?')
}

/** Chuỗi hoặc rỗng — không ép kiểu đối tượng do máy khách kiểm soát (tránh toString độc). */
function chuoi(v: unknown): string {
  return typeof v === 'string' ? v : ''
}

/** Mã số hiện tại hợp lệ: <cơ sở>_<hậu tố>, hoặc số gộp hộ kinh doanh (không tên). */
export function laMaHienTai(ma: string): boolean {
  if (!RE_MA.test(ma)) return false
  if (ma === 'HKD_SO_DON_VI') return true
  const hkd = ma.startsWith('HKD_') ? ma.slice(4) : null
  const goc = hkd ?? ma
  for (const h of HAU_TO_HIEN_TAI) {
    if (goc.endsWith('_' + h)) {
      const coSo = goc.slice(0, -(h.length + 1))
      if (hkd !== null) return h === 'HL' && coSo !== 'DV' && CO_SO_HIEN_TAI.has(coSo)
      return CO_SO_HIEN_TAI.has(coSo)
    }
  }
  return false
}

/** Mã chỉ tiêu theo đơn vị: chỉ số còn hiệu lực của GPKD, TB, LV, PH_*. */
export function laMaDonVi(ma: string): boolean {
  if (!ma.endsWith('_HL')) return false
  const coSo = ma.slice(0, -3)
  return coSo !== 'DV' && CO_SO_HIEN_TAI.has(coSo)
}

export function ngayHopLe(s: unknown): s is string {
  if (typeof s !== 'string' || !RE_NGAY.test(s)) return false
  const [y, m, d] = s.split('-').map(Number)
  const t = new Date(Date.UTC(y, m - 1, d))
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d
}

function lucHopLe(s: unknown): Date | null {
  if (typeof s !== 'string' || !RE_LUC.test(s)) return null
  if (!ngayHopLe(s.slice(0, 10))) return null
  const t = new Date(s)
  return Number.isNaN(t.getTime()) ? null : t
}

/** Ngày lịch Việt Nam (+07:00) của một thời điểm, dạng YYYY-MM-DD. */
export function ngayVietNam(t: Date): string {
  return new Date(t.getTime() + 7 * 3600_000).toISOString().slice(0, 10)
}

function soNguyen(v: unknown, min: number, max: number): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max
}

function laDoiTuong(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function thuaKhoa(o: Record<string, unknown>, cho: readonly string[]): string[] {
  return Object.keys(o).filter((k) => !cho.includes(k))
}

/** Tên đơn vị: bỏ khoảng trắng thừa; từ chối ký tự điều khiển. */
export function chuanTen(s: unknown): string | null {
  if (typeof s !== 'string') return null
  if (/[\u0000-\u001f\u007f]/.test(s)) return null
  const t = s.normalize('NFC').replace(/\s+/g, ' ').trim()
  return t && t.length <= 300 ? t : null
}

export type PhamVi = {
  nhom: 'THONG_KE' | 'HO_SO'
  ma: string
  tuNgay: string
  denNgay: string
  tong: number
  tongXong: number | null
  soNgayTuongLai: number
  soKhongNgay: number
}
export type GoiChuan = {
  syncId: string
  phienBanGoi: string
  verVba: string
  verJs: string
  verTuDien: string
  lucBatDau: Date
  lucKetThuc: Date
  phamVi: PhamVi[]
  thongKe: { chiTieu: string; ngay: string; soCap: number }[]
  hoSo: { maThuTuc: string; ngay: string; nhan: number; xong: number }[]
  hienTai: { chiTieu: string; giaTri: number }[]
  donVi: { mst: string; ten: string; loai: 'DN' | 'HTX'; chiTieu: string; giaTri: number }[]
}
export type KetQuaKiem = { ok: true; goi: GoiChuan } | { ok: false; loi: string[] }

const KHOA_GOI = ['phienBanGoi', 'syncId', 'nguon', 'kiemTraNguon', 'lucBatDau', 'lucKetThuc', 'thongKe', 'hoSo', 'hienTai', 'donVi'] as const

/**
 * Kiểm cấu trúc và tính nhất quán nội tại của gói. Không tin cờ "khớp" do máy khách khai: tự cộng lại.
 * Trả tối đa 20 lỗi đầu. Không bao giờ ném lỗi với JSON bất kỳ (lỗi lạ → trả ok=false).
 */
export function kiemTraGoi(raw: unknown, now: Date, phienBan: CauHinhPhienBan = PHIEN_BAN_CHAP_NHAN): KetQuaKiem {
  try {
    return kiemTraGoiTrong(raw, now, phienBan)
  } catch {
    return { ok: false, loi: ['Gói dị dạng (không kiểm được)'] }
  }
}

function kiemTraGoiTrong(raw: unknown, now: Date, phienBan: CauHinhPhienBan): KetQuaKiem {
  const loi: string[] = []
  const them = (s: string) => { if (loi.length < 20) loi.push(s) }
  if (!laDoiTuong(raw)) return { ok: false, loi: ['Gói phải là đối tượng JSON'] }

  const thua = thuaKhoa(raw, KHOA_GOI)
  if (thua.length) them('Khoá không nhận: ' + thua.slice(0, 5).map(hien).join(', '))
  const laV3 = raw.phienBanGoi === PHIEN_BAN_GOI_V3
  if (raw.phienBanGoi !== PHIEN_BAN_GOI && !laV3) them(`phienBanGoi phải là ${PHIEN_BAN_GOI} hoặc ${PHIEN_BAN_GOI_V3}`)
  const syncId = chuoi(raw.syncId).toLowerCase()
  if (!RE_UUID.test(syncId)) them('syncId phải là UUID v4')

  // Phiên bản máy khách
  let verVba = '', verJs = '', verTuDien = ''
  if (!laDoiTuong(raw.nguon) || thuaKhoa(raw.nguon, ['vba', 'js', 'tuDien']).length) {
    them('nguon phải gồm đúng vba, js, tuDien')
  } else {
    verVba = chuoi(raw.nguon.vba); verJs = chuoi(raw.nguon.js); verTuDien = chuoi(raw.nguon.tuDien)
    if (!phienBan.vba.includes(verVba)) them(`Phiên bản VBA không được chấp nhận: ${hien(verVba)}`)
    if (!phienBan.js.includes(verJs)) them(`Phiên bản JS không được chấp nhận: ${hien(verJs)}`)
    if (!phienBan.tuDien.includes(verTuDien)) them(`Phiên bản từ điển không được chấp nhận: ${hien(verTuDien)}`)
  }

  // Máy khách khai mọi truy vấn nguồn đều sạch (timed_out=false, shard lỗi 0, hits.total chính xác). Lời khai,
  // không phải chứng minh; nhưng truy vấn không sạch thì máy khách phải dừng, không được gửi.
  const kt = raw.kiemTraNguon
  if (!laDoiTuong(kt) || thuaKhoa(kt, ['soTruyVan', 'timedOut', 'shardLoi', 'tongChinhXac']).length
      || !soNguyen(kt.soTruyVan, 1, 1000) || kt.timedOut !== false || kt.shardLoi !== 0 || kt.tongChinhXac !== true) {
    them('kiemTraNguon phải khai soTruyVan ≥ 1, timedOut=false, shardLoi=0, tongChinhXac=true')
  }

  // Thời điểm lấy
  const lucBatDau = lucHopLe(raw.lucBatDau)
  const lucKetThuc = lucHopLe(raw.lucKetThuc)
  let ngayChot = ''
  if (!lucBatDau || !lucKetThuc) {
    them('lucBatDau, lucKetThuc phải là thời điểm ISO có múi giờ')
  } else {
    if (lucBatDau > lucKetThuc) them('lucBatDau sau lucKetThuc')
    if (lucKetThuc.getTime() - lucBatDau.getTime() > GIOI_HAN.thoiGianLayToiDaMs) them('Thời gian lấy quá 2 giờ')
    if (lucKetThuc.getTime() > now.getTime() + GIOI_HAN.lechDongHoMs) them('lucKetThuc ở tương lai so với máy chủ')
    if (now.getTime() - lucKetThuc.getTime() > GIOI_HAN.tuoiToiDaMs) them('Gói lấy đã quá 24 giờ: lấy lại rồi gửi')
    ngayChot = ngayVietNam(lucKetThuc)
  }

  const phamVi: PhamVi[] = []
  const thongKe: GoiChuan['thongKe'] = []
  const hoSo: GoiChuan['hoSo'] = []

  // Phạm vi chung cho hai nhóm: bắt đầu ≤ 01/01/2024, kết thúc đúng ngày lấy (theo giờ Việt Nam).
  function docPhamVi(nhom: 'THONG_KE' | 'HO_SO', ds: unknown, choMa: (ma: string) => boolean): Map<string, PhamVi> {
    const m = new Map<string, PhamVi>()
    if (!Array.isArray(ds) || ds.length === 0) { them(`${nhom}: phamVi phải là mảng không rỗng`); return m }
    const khoa = nhom === 'THONG_KE'
      ? ['ma', 'tuNgay', 'denNgay', 'tong', 'soNgayTuongLai', 'soKhongNgay']
      : ['ma', 'tuNgay', 'denNgay', 'tongNhan', 'tongXong', 'soNgayTuongLai', 'soKhongNgay']
    for (const p of ds) {
      if (!laDoiTuong(p) || thuaKhoa(p, khoa).length) { them(`${nhom}: phần tử phamVi sai khoá`); continue }
      const ma = chuoi(p.ma)
      if (!RE_MA.test(ma) || !choMa(ma)) { them(`${nhom}: mã không nhận ${hien(p.ma)}`); continue }
      if (m.has(ma)) { them(`${nhom}: trùng phạm vi ${ma}`); continue }
      if (!ngayHopLe(p.tuNgay) || !ngayHopLe(p.denNgay) || p.tuNgay > p.denNgay || p.tuNgay < NGAY_SOM_NHAT) {
        them(`${nhom} ${ma}: tuNgay/denNgay sai`); continue
      }
      if (p.tuNgay > PHAM_VI_TU_TOI_THIEU) { them(`${nhom} ${ma}: tuNgay phải ≤ ${PHAM_VI_TU_TOI_THIEU}`); continue }
      if (ngayChot && p.denNgay !== ngayChot) { them(`${nhom} ${ma}: denNgay phải là ngày lấy ${ngayChot}`); continue }
      const tong = nhom === 'THONG_KE' ? p.tong : p.tongNhan
      const tongXong = nhom === 'HO_SO' ? p.tongXong : null
      if (!soNguyen(tong, 0, GIOI_HAN.giaTriToiDa) || (nhom === 'HO_SO' && !soNguyen(tongXong, 0, GIOI_HAN.giaTriToiDa))
          || !soNguyen(p.soNgayTuongLai, 0, GIOI_HAN.giaTriToiDa) || !soNguyen(p.soKhongNgay, 0, GIOI_HAN.giaTriToiDa)) {
        them(`${nhom} ${ma}: tổng phải là số nguyên không âm`); continue
      }
      m.set(ma, { nhom, ma, tuNgay: p.tuNgay, denNgay: p.denNgay, tong, tongXong: (tongXong as number | null),
        soNgayTuongLai: p.soNgayTuongLai, soKhongNgay: p.soKhongNgay })
    }
    return m
  }

  // Thống kê cấp theo ngày: rows = [ngay, chiTieu, soCap]
  if (!laDoiTuong(raw.thongKe) || thuaKhoa(raw.thongKe, ['phamVi', 'rows']).length) {
    them('thongKe phải gồm đúng phamVi, rows')
  } else {
    const pv = docPhamVi('THONG_KE', raw.thongKe.phamVi, (ma) => CHI_TIEU_THONG_KE.includes(ma))
    for (const b of BAT_BUOC_THONG_KE) if (!pv.has(b)) them(`thongKe thiếu chỉ tiêu bắt buộc ${b}`)
    const rows = raw.thongKe.rows
    if (!Array.isArray(rows) || rows.length > GIOI_HAN.dongThongKe) {
      them(`thongKe.rows phải là mảng tối đa ${GIOI_HAN.dongThongKe} dòng`)
    } else {
      const da = new Set<string>()
      const cong = new Map<string, number>()
      for (const r of rows) {
        if (!Array.isArray(r) || r.length !== 3) { them('thongKe.rows: mỗi dòng là [ngay, chiTieu, soCap]'); break }
        const [ngay, ma, so] = r
        const p = typeof ma === 'string' ? pv.get(ma) : undefined
        if (!p) { them(`thongKe: dòng có chỉ tiêu ngoài phạm vi ${hien(ma)}`); continue }
        if (!ngayHopLe(ngay) || ngay < p.tuNgay || ngay > p.denNgay) { them(`thongKe ${p.ma}: ngày ${hien(ngay)} ngoài phạm vi`); continue }
        if (!soNguyen(so, 1, GIOI_HAN.giaTriToiDa)) { them(`thongKe ${p.ma} ${ngay}: soCap phải nguyên dương`); continue }
        const k = p.ma + '|' + ngay
        if (da.has(k)) { them(`thongKe: trùng ${p.ma} ${ngay}`); continue }
        da.add(k)
        cong.set(p.ma, (cong.get(p.ma) ?? 0) + so)
        thongKe.push({ chiTieu: p.ma, ngay, soCap: so })
      }
      for (const p of pv.values()) {
        if ((cong.get(p.ma) ?? 0) !== p.tong) them(`thongKe ${p.ma}: cộng các ngày ${cong.get(p.ma) ?? 0} ≠ tổng ${p.tong}`)
      }
    }
    phamVi.push(...pv.values())
  }

  // Hồ sơ theo ngày: rows = [ngay, maThuTuc, nhan, xong]
  if (!laDoiTuong(raw.hoSo) || thuaKhoa(raw.hoSo, ['phamVi', 'rows']).length) {
    them('hoSo phải gồm đúng phamVi, rows')
  } else {
    const pv = docPhamVi('HO_SO', raw.hoSo.phamVi, (ma) => MA_THU_TUC.includes(ma))
    for (const b of BAT_BUOC_HO_SO) if (!pv.has(b)) them(`hoSo thiếu thủ tục bắt buộc ${b}`)
    const rows = raw.hoSo.rows
    if (!Array.isArray(rows) || rows.length > GIOI_HAN.dongHoSo) {
      them(`hoSo.rows phải là mảng tối đa ${GIOI_HAN.dongHoSo} dòng`)
    } else {
      const da = new Set<string>()
      const cn = new Map<string, number>(), cx = new Map<string, number>()
      for (const r of rows) {
        if (!Array.isArray(r) || r.length !== 4) { them('hoSo.rows: mỗi dòng là [ngay, maThuTuc, nhan, xong]'); break }
        const [ngay, ma, nhan, xong] = r
        const p = typeof ma === 'string' ? pv.get(ma) : undefined
        if (!p) { them(`hoSo: dòng có thủ tục ngoài phạm vi ${hien(ma)}`); continue }
        if (!ngayHopLe(ngay) || ngay < p.tuNgay || ngay > p.denNgay) { them(`hoSo ${p.ma}: ngày ${hien(ngay)} ngoài phạm vi`); continue }
        if (!soNguyen(nhan, 0, GIOI_HAN.giaTriToiDa) || !soNguyen(xong, 0, GIOI_HAN.giaTriToiDa) || nhan + xong === 0) {
          them(`hoSo ${p.ma} ${ngay}: nhan/xong phải nguyên không âm, không cùng bằng 0`); continue
        }
        const k = p.ma + '|' + ngay
        if (da.has(k)) { them(`hoSo: trùng ${p.ma} ${ngay}`); continue }
        da.add(k)
        cn.set(p.ma, (cn.get(p.ma) ?? 0) + nhan)
        cx.set(p.ma, (cx.get(p.ma) ?? 0) + xong)
        hoSo.push({ maThuTuc: p.ma, ngay, nhan, xong })
      }
      for (const p of pv.values()) {
        const a = cn.get(p.ma) ?? 0, b = cx.get(p.ma) ?? 0
        if (a !== p.tong || b !== p.tongXong) them(`hoSo ${p.ma}: cộng các ngày ${a}/${b} ≠ tổng ${p.tong}/${p.tongXong}`)
      }
    }
    phamVi.push(...pv.values())
  }

  // Số hiện tại: { "<mã>": số }
  const hienTai: GoiChuan['hienTai'] = []
  const mHienTai = new Map<string, number>()
  if (!laDoiTuong(raw.hienTai)) {
    them('hienTai phải là đối tượng {mã: số}')
  } else {
    const ks = Object.keys(raw.hienTai)
    if (ks.length > GIOI_HAN.chiTieuHienTai) them(`hienTai quá ${GIOI_HAN.chiTieuHienTai} mã`)
    else for (const k of ks) {
      const v = raw.hienTai[k]
      if (!laMaHienTai(k) && !(laV3 && laMaTongHop(k))) { them(`hienTai: mã không nhận ${hien(k)}`); continue }
      // v3: số hộ kinh doanh chỉ qua mã TH_*_HKD; mã HKD_* cũ sẽ là nguồn số thứ hai có thể mâu thuẫn (Codex VT-06 #2).
      if (laV3 && k.startsWith('HKD_')) { them(`hienTai: gói v3 không dùng mã ${hien(k)} (dùng TH_*_HKD)`); continue }
      if (!soNguyen(v, 0, GIOI_HAN.giaTriToiDa)) { them(`hienTai ${k}: phải là số nguyên không âm`); continue }
      hienTai.push({ chiTieu: k, giaTri: v })
      mHienTai.set(k, v)
    }
    for (const b of BAT_BUOC_HIEN_TAI) if (!Object.hasOwn(raw.hienTai, b)) them(`hienTai thiếu ${b}`)
  }

  // Theo đơn vị (doanh nghiệp/HTX có MST): [{mst, ten, loai, so: {mã: số}}]
  const donVi: GoiChuan['donVi'] = []
  const congDonVi = new Map<string, number>()
  if (!Array.isArray(raw.donVi) || raw.donVi.length > GIOI_HAN.donVi) {
    them(`donVi phải là mảng tối đa ${GIOI_HAN.donVi} đơn vị`)
  } else {
    const daMst = new Set<string>()
    for (const [i, d] of (raw.donVi as unknown[]).entries()) {
      const vt = `donVi[${i}]`
      if (!laDoiTuong(d) || thuaKhoa(d, ['mst', 'ten', 'loai', 'so']).length) { them('donVi: phần tử phải gồm đúng mst, ten, loai, so'); continue }
      const mst = chuoi(d.mst)
      if (!RE_MST.test(mst)) { them(`${vt}: MST sai dạng`); continue }
      if (daMst.has(mst)) { them(`${vt}: trùng MST với đơn vị trước`); continue }
      daMst.add(mst)
      const ten = chuanTen(d.ten)
      if (!ten) { them(`${vt}: tên trống, quá dài hoặc có ký tự điều khiển`); continue }
      if (d.loai !== 'DN' && d.loai !== 'HTX') { them(`${vt}: loai phải là DN hoặc HTX`); continue }
      if (!(d.loai === 'DN' ? RE_TEN_DN : RE_TEN_HTX).test(ten)) {
        them(`${vt}: tên không cho thấy là ${d.loai === 'DN' ? 'doanh nghiệp' : 'hợp tác xã'} (hộ kinh doanh chỉ gửi số gộp)`); continue
      }
      if (!laDoiTuong(d.so)) { them(`${vt}: so phải là đối tượng`); continue }
      const ks = Object.keys(d.so)
      if (ks.length === 0 || ks.length > GIOI_HAN.chiTieuMoiDonVi) { them(`${vt}: số mã phải từ 1 đến ${GIOI_HAN.chiTieuMoiDonVi}`); continue }
      for (const k of ks) {
        const v = d.so[k]
        if (laV3 ? !MA_DON_VI_V3.includes(k) : !laMaDonVi(k)) { them(`${vt}: mã không nhận ${hien(k)}`); continue }
        if (!soNguyen(v, 1, GIOI_HAN.giaTriToiDa)) { them(`${vt} ${k}: phải là số nguyên dương`); continue }
        donVi.push({ mst, ten, loai: d.loai, chiTieu: k, giaTri: v })
        congDonVi.set(k, (congDonVi.get(k) ?? 0) + v)
      }
    }
  }

  // v3: số tổng hợp phải cộng khớp số còn hiệu lực; DN/HTX không vượt số của loại đó (thay cho kiểm v2 ngay dưới).
  if (laV3) for (const l of kiemTongHop(mHienTai, donVi)) them(l)
  // Nhất quán v2: DN/HTX + hộ kinh doanh gộp không vượt tổng còn hiệu lực (phần còn lại là đơn vị không phân bổ).
  if (!laV3) for (const [k, s] of congDonVi) {
    const tong = mHienTai.get(k)
    if (tong === undefined) { them(`donVi có ${k} nhưng hienTai thiếu ${k}`); continue }
    const hkd = mHienTai.get('HKD_' + k) ?? 0
    if (s + hkd > tong) them(`${k}: DN/HTX ${s} + hộ kinh doanh ${hkd} > tổng ${tong}`)
  }
  for (const [k, v] of mHienTai) {
    if (k.startsWith('HKD_') && k !== 'HKD_SO_DON_VI') {
      const tong = mHienTai.get(k.slice(4))
      if (tong === undefined || v > tong) them(`${k} = ${v} vượt hoặc thiếu tổng ${k.slice(4)}`)
    }
  }

  if (loi.length) return { ok: false, loi }
  return {
    ok: true,
    goi: {
      syncId, phienBanGoi: laV3 ? PHIEN_BAN_GOI_V3 : PHIEN_BAN_GOI, verVba, verJs, verTuDien,
      lucBatDau: lucBatDau as Date, lucKetThuc: lucKetThuc as Date,
      phamVi, thongKe, hoSo, hienTai, donVi,
    },
  }
}

/** Ngưỡng biến động so với phiên hiện hành. PROPOSED (thiết kế §9), chờ nghiệp vụ duyệt. */
export const NGUONG = {
  /** Số còn hiệu lực: giảm quá 5% hoặc tăng quá 20% (khi số cũ ≥ 20); số nhỏ hơn thì lệch quá 10. */
  giamToiDa: 0.05,
  tangToiDa: 0.2,
  soNho: 20,
  lechSoNho: 10,
  /** Chuỗi theo ngày trong quá khứ (trừ 2 ngày cuối của phạm vi cũ): tổng |lệch từng ngày| quá max(5, 2%). */
  lechQuaKhuTuyetDoi: 5,
  lechQuaKhuTiLe: 0.02,
  ngayGanDayBoQua: 2,
  /** Theo đơn vị: số MST giảm quá 10%, hoặc tổng |lệch từng MST × chỉ tiêu| quá max(10, 10%). */
  giamDonVi: 0.1,
  lechPhanBoTuyetDoi: 10,
  lechPhanBoTiLe: 0.1,
} as const

/**
 * Ảnh rút gọn của một lần để so. `chuoi`: khoá "TK:<chỉ tiêu>", "HSN:<thủ tục>" (nhận), "HSX:<thủ tục>" (xong)
 * → (ngày → số). `phamVi`: cùng khoá → khoảng ngày. `donVi`: "MST|chỉ tiêu" → số.
 */
export type ToanCanh = {
  hienTai: Map<string, number>
  chuoi: Map<string, Map<string, number>>
  phamVi: Map<string, { tuNgay: string; denNgay: string }>
  donVi: Map<string, number>
}

export function taoToanCanh(
  hienTai: Iterable<{ chiTieu: string; giaTri: number }>,
  phamVi: Iterable<{ nhom: string; ma: string; tuNgay: string; denNgay: string }>,
  thongKe: Iterable<{ chiTieu: string; ngay: string; soCap: number }>,
  hoSo: Iterable<{ maThuTuc: string; ngay: string; nhan: number; xong: number }>,
  donVi: Iterable<{ mst: string; chiTieu: string; giaTri: number }>,
): ToanCanh {
  const chuoiNgay = new Map<string, Map<string, number>>()
  const dat = (k: string, ngay: string, so: number) => {
    if (so === 0) return
    if (!chuoiNgay.has(k)) chuoiNgay.set(k, new Map())
    chuoiNgay.get(k)!.set(ngay, so)
  }
  for (const r of thongKe) dat('TK:' + r.chiTieu, r.ngay, r.soCap)
  for (const r of hoSo) { dat('HSN:' + r.maThuTuc, r.ngay, r.nhan); dat('HSX:' + r.maThuTuc, r.ngay, r.xong) }
  const pv = new Map<string, { tuNgay: string; denNgay: string }>()
  for (const p of phamVi) {
    const kv = { tuNgay: p.tuNgay, denNgay: p.denNgay }
    if (p.nhom === 'THONG_KE') pv.set('TK:' + p.ma, kv)
    else { pv.set('HSN:' + p.ma, kv); pv.set('HSX:' + p.ma, kv) }
  }
  const dv = new Map<string, number>()
  for (const d of donVi) dv.set(d.mst + '|' + d.chiTieu, d.giaTri)
  return { hienTai: new Map([...hienTai].map((h) => [h.chiTieu, h.giaTri])), chuoi: chuoiNgay, phamVi: pv, donVi: dv }
}

export function toanCanhTuGoi(g: GoiChuan): ToanCanh {
  return taoToanCanh(g.hienTai, g.phamVi, g.thongKe, g.hoSo, g.donVi)
}

function truNgay(ngay: string, n: number): string {
  const [y, m, d] = ngay.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d - n)).toISOString().slice(0, 10)
}

function soMst(dv: Map<string, number>): number {
  return new Set([...dv.keys()].map((k) => k.split('|')[0])).size
}

/**
 * So gói mới với phiên hiện hành. Trả danh sách lý do; rỗng = công bố ngay (OK), có lý do = CHO_DUYET.
 * Không có phiên hiện hành (lần đầu) → luôn chờ duyệt.
 */
export function soSanhBatThuong(moi: ToanCanh, cu: ToanCanh | null): string[] {
  if (!cu) return ['Lần đồng bộ đầu tiên: cần lãnh đạo phòng duyệt']
  const lyDo: string[] = []
  // v3: lần đầu có số tổng hợp theo loại đơn vị thì chưa có mốc so phân bổ → chờ duyệt (Codex VT-06 #5).
  if (moi.hienTai.has('TH_XE') && !cu.hienTai.has('TH_XE')) lyDo.push('Lần đầu có số tổng hợp theo loại đơn vị, khu vực (gói v3): cần lãnh đạo phòng duyệt')
  for (const [k, a] of cu.hienTai) {
    // v3: so MỌI mã TH_ (từng chiều phân bổ), để chuyển số giữa các loại đơn vị/khu vực mà tổng giữ nguyên vẫn bị bắt (Codex VT-06 #1).
    if (!k.endsWith('_HL') && !k.startsWith('TH_')) continue
    const b = moi.hienTai.get(k)
    if (b === undefined) { lyDo.push(`${k}: lần trước có (${a}), lần này không có`); continue }
    if (a >= NGUONG.soNho) {
      if (b < a * (1 - NGUONG.giamToiDa)) lyDo.push(`${k}: giảm từ ${a} xuống ${b}`)
      else if (b > a * (1 + NGUONG.tangToiDa)) lyDo.push(`${k}: tăng từ ${a} lên ${b}`)
    } else if (Math.abs(b - a) > NGUONG.lechSoNho) {
      lyDo.push(`${k}: đổi từ ${a} thành ${b}`)
    }
  }
  for (const [k, pvCu] of cu.phamVi) {
    const pvMoi = moi.phamVi.get(k)
    if (!pvMoi) { lyDo.push(`${k}: lần trước có, lần này không có`); continue }
    if (pvMoi.tuNgay > pvCu.tuNgay) { lyDo.push(`${k}: phạm vi thu hẹp từ ${pvCu.tuNgay} còn ${pvMoi.tuNgay}`); continue }
    const tu = pvCu.tuNgay
    const den = truNgay(pvCu.denNgay < pvMoi.denNgay ? pvCu.denNgay : pvMoi.denNgay, NGUONG.ngayGanDayBoQua)
    if (tu > den) continue
    // So TỪNG NGÀY (tổng độ lệch tuyệt đối), để hai sai lệch ngược chiều không che nhau.
    const a = cu.chuoi.get(k) ?? new Map<string, number>(), b = moi.chuoi.get(k) ?? new Map<string, number>()
    let lech = 0, tongCu = 0
    for (const ngay of new Set([...a.keys(), ...b.keys()])) {
      if (ngay < tu || ngay > den) continue
      const x = a.get(ngay) ?? 0
      tongCu += x
      lech += Math.abs((b.get(ngay) ?? 0) - x)
    }
    if (lech > Math.max(NGUONG.lechQuaKhuTuyetDoi, tongCu * NGUONG.lechQuaKhuTiLe)) {
      lyDo.push(`${k}: ${tu} – ${den} lệch tổng ${lech} (trên ${tongCu}) so với lần trước`)
    }
  }
  const mCu = soMst(cu.donVi), mMoi = soMst(moi.donVi)
  if (mCu > 0 && mMoi < mCu * (1 - NGUONG.giamDonVi)) lyDo.push(`Số doanh nghiệp/HTX giảm từ ${mCu} xuống ${mMoi}`)
  let lechDv = 0, tongDv = 0
  for (const k of new Set([...cu.donVi.keys(), ...moi.donVi.keys()])) {
    const x = cu.donVi.get(k) ?? 0
    tongDv += x
    lechDv += Math.abs((moi.donVi.get(k) ?? 0) - x)
  }
  // Nền bằng 0 (lần trước chưa có đơn vị nào) cũng phải xét: tongDv = 0 thì ngưỡng là lechPhanBoTuyetDoi (Codex v2).
  if (lechDv > Math.max(NGUONG.lechPhanBoTuyetDoi, tongDv * NGUONG.lechPhanBoTiLe)) {
    lyDo.push(`Phân bổ theo doanh nghiệp/HTX lệch tổng ${lechDv} (trên ${tongDv}) so với lần trước`)
  }
  return lyDo
}

// ---------------------------------------------------------------------------
// Token đồng bộ (riêng từng người, từng máy). CSDL chỉ giữ SHA-256.
// ---------------------------------------------------------------------------
const RE_TOKEN = /^qvt_[A-Za-z0-9_-]{43}$/

export function taoToken(): { token: string; hash: string; tienTo: string } {
  const token = 'qvt_' + randomBytes(32).toString('base64url')
  return { token, hash: bamToken(token), tienTo: token.slice(0, 8) }
}

export function bamToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex')
}

/** Lấy token từ header Authorization: "Bearer qvt_…". Sai dạng → null (không phân biệt lý do ra ngoài). */
export function docToken(authorization: string | null): string | null {
  if (!authorization) return null
  const m = /^Bearer ([^\s]+)$/.exec(authorization.trim())
  return m && RE_TOKEN.test(m[1]) ? m[1] : null
}

export function sha256Hex(buf: Uint8Array): string {
  return createHash('sha256').update(buf).digest('hex')
}

/** syncId hợp lệ (UUID v4, chữ thường) hoặc null — dùng ở route trước khi kiểm cả gói. */
export function docSyncId(raw: unknown): string | null {
  if (!laDoiTuong(raw)) return null
  const s = chuoi(raw.syncId).toLowerCase()
  return RE_UUID.test(s) ? s : null
}

// ---------------------------------------------------------------------------
// Tên hiển thị. Mã chưa rõ nghĩa (PH_TC, PH_CH, PH_KHONGMA) giữ mã, không đoán (UNKNOWN, chờ nghiệp vụ).
// ---------------------------------------------------------------------------
const TEN_CO_SO: Record<string, string> = {
  DV: 'Đơn vị kinh doanh vận tải',
  GPKD: 'Giấy phép kinh doanh vận tải',
  TB: 'Thông báo khai thác tuyến',
  LV: 'Giấy phép liên vận Việt – Lào',
  PH_XT: 'Phù hiệu xe tải',
  PH_HD: 'Phù hiệu xe hợp đồng',
  PH_CD: 'Phù hiệu xe tuyến cố định',
  PH_TX: 'Phù hiệu xe taxi',
  PH_XB: 'Phù hiệu xe buýt',
  PH_DK: 'Phù hiệu xe đầu kéo',
  PH_CO: 'Phù hiệu xe công-ten-nơ',
  PH_DL: 'Biển hiệu xe du lịch',
}
const TEN_HAU_TO: Record<string, string> = {
  HL: 'còn hiệu lực',
  HH30: 'hết hạn trong 30 ngày tới',
  HH60: 'hết hạn trong 60 ngày tới',
  HH90: 'hết hạn trong 90 ngày tới',
  QUA_HAN_CON_HL: 'đã quá ngày hết hạn nhưng QLVT vẫn ghi còn hiệu lực',
}

/** Tên hiển thị của mã số hiện tại / chỉ tiêu, ví dụ "PH_XT_HL" → "Phù hiệu xe tải còn hiệu lực". */
export function tenChiTieu(ma: string): string {
  const th = tenTongHop(ma)
  if (th) return th
  if (ma === 'HKD_SO_DON_VI') return 'Hộ kinh doanh (số đơn vị, gộp)'
  const hkd = ma.startsWith('HKD_')
  const goc = hkd ? ma.slice(4) : ma
  for (const h of HAU_TO_HIEN_TAI) {
    if (goc.endsWith('_' + h)) {
      const coSo = goc.slice(0, -(h.length + 1))
      const ten = `${TEN_CO_SO[coSo] ?? coSo} ${TEN_HAU_TO[h]}`
      return hkd ? `${ten} (của hộ kinh doanh, gộp)` : ten
    }
  }
  return TEN_CO_SO[goc] ?? ma
}
