/**
 * VT-07 (03/12/2026): DANH SÁCH TỪNG GIẤY còn hiệu lực lấy từ QLVT — phù hiệu/biển hiệu (PH), giấy phép kinh doanh vận tải
 * (GPKD), giấy phép vận tải quốc tế (QT), giấy phép liên vận (LV). Gói `QLVT_DS_v1` do tiện ích lập ngay sau gói tổng hợp
 * v3, trong cùng tab QLVT đã đăng nhập (G:\My Drive\QLVT\tools\qlvt_danhsach_v1.js), và gắn với lần đồng bộ v3 đó.
 * Hàm thuần (không đụng CSDL, không import server-only) để kiểm thử bằng node:test.
 *
 * Người dùng (lãnh đạo Phòng QLVT) chốt 03/12/2026: đưa ĐỦ danh sách (biển số, tên đơn vị kể cả hộ kinh doanh), chỉ Phòng
 * QLVT / lãnh đạo Sở / quản trị xem, ghi nhật ký truy cập. Mã số 9 hoặc 12 chữ số (CMND/CCCD nhập nhầm vào ô MST) bị che
 * ngay trong trình duyệt; máy chủ từ chối gói còn mã dạng đó.
 * Thiết kế: docs/qlvt/VT07_DANH_SACH_GIAY_THIET_KE.md. Migration nháp 062.
 */
import {
  MA_PHU_HIEU, LOAI_DON_VI, KHU_VUC, LINH_VUC_QT, TEN_PHU_HIEU, TEN_LOAI, TEN_KHU_VUC, TEN_LINH_VUC, type LoaiDonVi,
} from './tong-hop-don-vi'
import { ngayHopLe } from './dong-bo'

export const PHIEN_BAN_GOI_DS = 'QLVT_DS_v1'
/** Phiên bản JS lập danh sách được chấp nhận (fail-closed). */
export const PHIEN_BAN_JS_DS: readonly string[] = ['DS_JS_v1_20261203']

export const LOAI_GIAY = ['PH', 'GPKD', 'QT', 'LV'] as const
export type LoaiGiay = (typeof LOAI_GIAY)[number]
export const TEN_LOAI_GIAY: Record<LoaiGiay, string> = {
  PH: 'Phù hiệu, biển hiệu',
  GPKD: 'Giấy phép kinh doanh vận tải',
  QT: 'Giấy phép vận tải quốc tế',
  LV: 'Giấy phép liên vận',
}

/** Cột của từng loại, đúng thứ tự trong gói (= COT của qlvt_danhsach_v1.js). */
export const COT_DS: Record<LoaiGiay, readonly string[]> = {
  PH: ['soGiay', 'bienSo', 'mst', 'tenDonVi', 'loaiDonVi', 'khuVuc', 'maLoai', 'mauPhuHieu', 'ngayCap', 'ngayHetHan'],
  GPKD: ['soGiay', 'mst', 'tenDonVi', 'loaiDonVi', 'khuVuc', 'capLanThu', 'ngayCap', 'ngayHetHan'],
  QT: ['soGiay', 'mst', 'tenDonVi', 'loaiDonVi', 'khuVuc', 'maLinhVuc', 'loaiHinh', 'ngayCap', 'ngayHetHan'],
  LV: ['soGiay', 'bienSo', 'mst', 'tenDonVi', 'loaiDonVi', 'khuVuc', 'maLinhVuc', 'cuaKhau', 'hanNgach', 'ngayCap', 'ngayHetHan'],
}

/** Độ dài tối đa của từng trường chữ (JS đã cắt theo đúng mức này). */
const DAI: Record<string, number> = {
  soGiay: 100, bienSo: 100, mst: 20, tenDonVi: 300, mauPhuHieu: 100, capLanThu: 20, loaiHinh: 300, cuaKhau: 300, hanNgach: 200,
}

export const GIOI_HAN_DS = {
  /** ~16.000 giấy (02/12/2026) ≈ 3–4 MB; để dư cho tăng trưởng. */
  bytes: 12 * 1024 * 1024,
  dong: { PH: 30_000, GPKD: 5_000, QT: 2_000, LV: 20_000 } as Record<LoaiGiay, number>,
  /** Danh sách phải lấy ngay sau gói tổng hợp: lúc lấy xong cách lúc lấy xong của gói v3 không quá 30 phút. */
  lechVoiGoiMs: 30 * 60_000,
  tuoiToiDaMs: 24 * 3600_000,
  lechDongHoMs: 5 * 60_000,
  thoiGianLayToiDaMs: 30 * 60_000,
} as const

/** Một dòng giấy đã chuẩn hoá. Trường không thuộc loại đó = null. maLoai: PH = mã phù hiệu; QT, LV = lĩnh vực. */
export type DongGiay = {
  soGiay: string | null
  bienSo: string | null
  mst: string | null
  tenDonVi: string | null
  loaiDonVi: LoaiDonVi
  khuVuc: (typeof KHU_VUC)[number]
  maLoai: string | null
  mauPhuHieu: string | null
  capLanThu: string | null
  loaiHinh: string | null
  cuaKhau: string | null
  hanNgach: string | null
  ngayCap: string | null
  ngayHetHan: string | null
}

export type GoiDsChuan = {
  verJs: string
  lucBatDau: Date
  lucKetThuc: Date
  dong: Record<LoaiGiay, DongGiay[]>
}
export type KetQuaKiemDs = { ok: true; goi: GoiDsChuan } | { ok: false; loi: string[] }

const RE_LUC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/
/** Mã số dạng CMND (9 số) hoặc CCCD (12 số) — không được lưu (JS che thành dạng có dấu *). */
export const RE_GIAY_TO_CA_NHAN = /^(\d{9}|\d{12})$/
/** Ký tự phân cách người nhập hay chèn vào mã số (khoảng trắng . - / _): bỏ trước khi nhận diện CMND/CCCD (Codex VT-07 #1). */
const RE_PHAN_CACH = /[\s.\-/_]/g
/** Chuỗi là CMND/CCCD (kể cả có dấu phân cách) → phải che. MST thật là 10 số hoặc 10-3 số nên không bị bắt nhầm. */
export function laGiayToCaNhan(s: string): boolean {
  return RE_GIAY_TO_CA_NHAN.test(s.replace(RE_PHAN_CACH, ''))
}

function laDoiTuong(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

/** Chữ: null giữ null; chuỗi → bỏ ký tự điều khiển, NFC, gộp khoảng trắng; rỗng → null; dài quá / sai kiểu → undefined (lỗi). */
export function chuanChu(v: unknown, max: number): string | null | undefined {
  if (v === null) return null
  if (typeof v !== 'string') return undefined
  const t = v.replace(/[\u0000-\u001f\u007f]/g, ' ').normalize('NFC').replace(/\s+/g, ' ').trim()
  if (!t) return null
  return t.length <= max ? t : undefined
}

/** Che mã giấy tờ cá nhân: giữ 3 số đầu, 3 số cuối (giống JS). */
export function cheMaSo(s: string): string {
  const so = s.replace(RE_PHAN_CACH, '')
  return RE_GIAY_TO_CA_NHAN.test(so) ? so.slice(0, 3) + '*'.repeat(so.length - 6) + so.slice(-3) : s
}

function lucHopLe(s: unknown): Date | null {
  if (typeof s !== 'string' || !RE_LUC.test(s) || !ngayHopLe(s.slice(0, 10))) return null
  const t = new Date(s)
  return Number.isNaN(t.getTime()) ? null : t
}

const ENUM: Record<string, readonly string[]> = {
  loaiDonVi: LOAI_DON_VI,
  khuVuc: KHU_VUC,
  maLoai: MA_PHU_HIEU,
  maLinhVuc: LINH_VUC_QT,
}

/**
 * Kiểm gói danh sách (không ném lỗi với JSON bất kỳ). Dừng sớm khi quá 30 lỗi.
 * Không kiểm số khớp với gói tổng hợp ở đây (xem doiChieuDs).
 */
export function kiemTraGoiDs(raw: unknown, now: Date, jsChapNhan: readonly string[] = PHIEN_BAN_JS_DS): KetQuaKiemDs {
  const loi: string[] = []
  const them = (s: string) => { if (loi.length < 30) loi.push(s) }
  if (!laDoiTuong(raw)) return { ok: false, loi: ['Gói phải là đối tượng JSON'] }
  const thua = Object.keys(raw).filter((k) => !['phienBanGoi', 'verJs', 'lucBatDau', 'lucKetThuc', 'cot', 'ds'].includes(k))
  if (thua.length) them('Gói có khoá lạ')
  if (raw.phienBanGoi !== PHIEN_BAN_GOI_DS) them(`phienBanGoi phải là ${PHIEN_BAN_GOI_DS}`)
  if (typeof raw.verJs !== 'string' || !jsChapNhan.includes(raw.verJs)) them('Phiên bản JS lập danh sách không được chấp nhận')
  const bd = lucHopLe(raw.lucBatDau), kt = lucHopLe(raw.lucKetThuc)
  if (!bd || !kt) them('lucBatDau/lucKetThuc phải là thời điểm ISO UTC')
  else {
    if (bd > kt) them('lucBatDau sau lucKetThuc')
    if (kt.getTime() - bd.getTime() > GIOI_HAN_DS.thoiGianLayToiDaMs) them('Thời gian lấy danh sách quá 30 phút')
    if (kt.getTime() > now.getTime() + GIOI_HAN_DS.lechDongHoMs) them('lucKetThuc ở tương lai (lệch đồng hồ?)')
    if (now.getTime() - kt.getTime() > GIOI_HAN_DS.tuoiToiDaMs) them('Danh sách lấy đã quá 24 giờ')
  }
  // Cột phải đúng hợp đồng (bắt JS và máy chủ lệch phiên bản).
  if (!laDoiTuong(raw.cot) || Object.keys(raw.cot).length !== LOAI_GIAY.length
    || LOAI_GIAY.some((l) => JSON.stringify((raw.cot as Record<string, unknown>)[l]) !== JSON.stringify(COT_DS[l]))) {
    them('cot không khớp danh sách cột của máy chủ')
  }
  const dong = { PH: [], GPKD: [], QT: [], LV: [] } as Record<LoaiGiay, DongGiay[]>
  if (!laDoiTuong(raw.ds) || Object.keys(raw.ds).length !== LOAI_GIAY.length || LOAI_GIAY.some((l) => !Array.isArray((raw.ds as Record<string, unknown>)[l]))) {
    them('ds phải gồm đúng 4 mảng PH, GPKD, QT, LV')
    return { ok: false, loi }
  }
  if (loi.length) return { ok: false, loi }
  for (const l of LOAI_GIAY) {
    const mang = (raw.ds as Record<string, unknown[]>)[l]
    if (mang.length > GIOI_HAN_DS.dong[l]) { them(`${l}: quá ${GIOI_HAN_DS.dong[l]} dòng`); continue }
    const cot = COT_DS[l]
    for (const [i, r] of mang.entries()) {
      if (loi.length >= 30) break
      if (!Array.isArray(r) || r.length !== cot.length) { them(`${l}[${i}]: phải là mảng ${cot.length} cột`); continue }
      const d: DongGiay = {
        soGiay: null, bienSo: null, mst: null, tenDonVi: null, loaiDonVi: 'CPL', khuVuc: 'KXD', maLoai: null, mauPhuHieu: null,
        capLanThu: null, loaiHinh: null, cuaKhau: null, hanNgach: null, ngayCap: null, ngayHetHan: null,
      }
      let hong = false
      cot.forEach((c, j) => {
        const v = r[j]
        if (c === 'ngayCap' || c === 'ngayHetHan') {
          if (v === null) return
          if (!ngayHopLe(v) || v < '1990-01-01' || v > '2100-12-31') { them(`${l}[${i}].${c}: ngày không hợp lệ`); hong = true; return }
          d[c] = v
          return
        }
        if (ENUM[c]) {
          if (typeof v !== 'string' || !ENUM[c].includes(v)) { them(`${l}[${i}].${c}: mã không hợp lệ`); hong = true; return }
          if (c === 'maLinhVuc') d.maLoai = v
          else (d as Record<string, unknown>)[c] = v
          return
        }
        const t = chuanChu(v, DAI[c] ?? 300)
        if (t === undefined) { them(`${l}[${i}].${c}: phải là chuỗi tối đa ${DAI[c] ?? 300} ký tự hoặc null`); hong = true; return }
        ;(d as Record<string, unknown>)[c] = t
      })
      if (hong) continue
      if (d.mst !== null && laGiayToCaNhan(d.mst)) { them(`${l}[${i}].mst: mã dạng CMND/CCCD phải được che trước khi gửi`); continue }
      if (l === 'PH' && d.maLoai === null) { them(`PH[${i}]: thiếu mã loại phù hiệu`); continue }
      dong[l].push(d)
    }
  }
  if (loi.length) return { ok: false, loi }
  return { ok: true, goi: { verJs: raw.verJs as string, lucBatDau: bd!, lucKetThuc: kt!, dong } }
}

function dem<T>(ds: readonly T[], khoa: (x: T) => string): Map<string, number> {
  const m = new Map<string, number>()
  for (const x of ds) { const k = khoa(x); m.set(k, (m.get(k) ?? 0) + 1) }
  return m
}

/**
 * Đối chiếu danh sách với số còn hiệu lực của chính lần đồng bộ v3 mà nó gắn vào (`ht`: chỉ tiêu → số).
 * - loi (từ chối gói): tổng từng loại phù hiệu, GPKD, từng lĩnh vực QT/LV phải BẰNG số của gói tổng hợp — hai bên cùng bộ
 *   lọc, lấy cách nhau vài phút; lệch nghĩa là dữ liệu QLVT đổi giữa hai lần lấy hoặc tải thiếu → bấm lấy lại.
 * - canhBao (vẫn nhận, ghi lại): phân bổ theo loại đơn vị/khu vực lệch với TH_* (cách gắn MST trùng/mảng có thể khác nhau).
 */
export function doiChieuDs(g: GoiDsChuan, ht: ReadonlyMap<string, number>): { loi: string[]; canhBao: string[] } {
  const loi: string[] = [], canhBao: string[] = []
  const so = (ma: string): number | null => (ht.has(ma) ? ht.get(ma)! : null)
  const bang = (ma: string, n: number, nhan: string, vaoLoi: boolean) => {
    const x = so(ma)
    if (x === null) { (vaoLoi ? loi : canhBao).push(`Lần đồng bộ thiếu số ${ma} để đối chiếu ${nhan}`); return }
    if (x !== n) (vaoLoi ? loi : canhBao).push(`${nhan}: danh sách ${n}, số tổng hợp ${x}`)
  }
  const ph = dem(g.dong.PH, (d) => d.maLoai!)
  for (const m of MA_PHU_HIEU) bang(`PH_${m}_HL`, ph.get(m) ?? 0, `Phù hiệu ${m}`, true)
  bang('GPKD_HL', g.dong.GPKD.length, 'GPKD', true)
  const qt = dem(g.dong.QT, (d) => d.maLoai!), lv = dem(g.dong.LV, (d) => d.maLoai!)
  for (const x of LINH_VUC_QT) {
    bang(`TH_QT_${x}`, qt.get(x) ?? 0, `GP vận tải quốc tế ${x}`, true)
    bang(`TH_LV_${x}`, lv.get(x) ?? 0, `Liên vận ${x}`, true)
  }
  const phL = dem(g.dong.PH, (d) => d.maLoai + '|' + d.loaiDonVi), phK = dem(g.dong.PH, (d) => d.maLoai + '|' + d.khuVuc)
  for (const m of MA_PHU_HIEU) {
    for (const l of LOAI_DON_VI) bang(`TH_PH_${m}_${l}`, phL.get(m + '|' + l) ?? 0, `Phù hiệu ${m} của ${l}`, false)
    for (const k of KHU_VUC) bang(`TH_PH_${m}_KV_${k}`, phK.get(m + '|' + k) ?? 0, `Phù hiệu ${m} khu vực ${k}`, false)
  }
  const gpL = dem(g.dong.GPKD, (d) => d.loaiDonVi), qtL = dem(g.dong.QT, (d) => d.loaiDonVi)
  for (const l of LOAI_DON_VI) {
    bang(`TH_GPKD_${l}`, gpL.get(l) ?? 0, `GPKD của ${l}`, false)
    bang(`TH_QT_${l}`, qtL.get(l) ?? 0, `GP quốc tế của ${l}`, false)
  }
  // Trường nhận diện (Codex VT-07 #17): đủ số dòng mà không có số giấy/biển số thì danh sách vô dụng — thường do đường dẫn
  // _source trên QLVT đổi. Thiếu gần hết (≥ 90% của ≥ 20 dòng) → từ chối; thiếu lẻ tẻ → cảnh báo kèm số dòng.
  // Cảnh báo thiếu trường đặt TRƯỚC cảnh báo phân bổ: nơi lưu/hiển thị chỉ giữ vài chục cảnh báo đầu (Codex vòng 2).
  const cbThieu: string[] = []
  const thieu = (ten: string, ds: readonly DongGiay[], co: (d: DongGiay) => boolean) => {
    const n = ds.filter((d) => !co(d)).length
    if (!n) return
    if (ds.length >= 20 && n >= ds.length * 0.9) loi.push(`${ten}: ${n}/${ds.length} dòng trống — cấu trúc dữ liệu QLVT có thể đã đổi`)
    else cbThieu.push(`${ten}: ${n}/${ds.length} dòng trống`)
  }
  for (const l of LOAI_GIAY) thieu(`Số giấy ${l}`, g.dong[l], (d) => d.soGiay !== null)
  thieu('Biển số PH', g.dong.PH, (d) => d.bienSo !== null)
  thieu('Biển số LV', g.dong.LV, (d) => d.bienSo !== null)
  return { loi, canhBao: [...cbThieu, ...canhBao] }
}

/** Ngày lịch Việt Nam cộng n ngày (YYYY-MM-DD). */
export function congNgay(ngay: string, n: number): string {
  const [y, m, d] = ngay.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10)
}

/** Bộ lọc trang danh sách (đọc từ query string; giá trị lạ → bỏ). */
export type LocDs = {
  loai: LoaiGiay; tim: string; ma: string | null; ldv: LoaiDonVi | null; kv: string | null; hh: number | null
  /** Nghi trùng: cùng số giấy, hoặc cùng biển số + cùng mã loại/lĩnh vực trong cùng loại giấy (VT-07 B, 03/12/2026). */
  trung: boolean
  /** VT-08: true = xem số QLVT GỐC (không áp hiệu chỉnh); mặc định xem số đã hiệu chỉnh (người dùng chốt 03/12/2026). */
  goc: boolean
  /** VT-08: lọc theo hiệu chỉnh (CO / LOAI / BO_SUNG); bỏ qua khi xem số gốc. */
  hc: LocHc | null
  trang: number
}
/** VT-08: lọc danh sách theo hiệu chỉnh — CO: có hiệu chỉnh bất kỳ; LOAI: đã loại khỏi thống kê; BO_SUNG: giấy bổ sung tay. */
export const LOC_HC = ['CO', 'LOAI', 'BO_SUNG'] as const
export type LocHc = (typeof LOC_HC)[number]
export const TEN_LOC_HC: Record<LocHc, string> = { CO: 'Có hiệu chỉnh', LOAI: 'Đã loại khỏi thống kê', BO_SUNG: 'Giấy bổ sung tay' }
/** -1 = đã quá ngày hết hạn nhưng QLVT còn ghi hiệu lực; 0 = còn hạn theo ngày (kể cả giấy không ghi hạn); 30/60/90 = sắp hết hạn. */
export const HH_CHO_PHEP = [-1, 0, 30, 60, 90] as const

export function docLoc(sp: Record<string, string | string[] | undefined>): LocDs {
  const mot = (k: string) => { const v = sp[k]; return typeof v === 'string' ? v : Array.isArray(v) ? v[0] ?? '' : '' }
  const loai = (LOAI_GIAY as readonly string[]).includes(mot('loai')) ? (mot('loai') as LoaiGiay) : 'PH'
  const maHopLe = loai === 'PH' ? MA_PHU_HIEU : loai === 'QT' || loai === 'LV' ? LINH_VUC_QT : []
  const ma = (maHopLe as readonly string[]).includes(mot('ma')) ? mot('ma') : null
  const ldv = (LOAI_DON_VI as readonly string[]).includes(mot('ldv')) ? (mot('ldv') as LoaiDonVi) : null
  const kv = (KHU_VUC as readonly string[]).includes(mot('kv')) ? mot('kv') : null
  // Number('') = 0 = "còn hạn": phải loại chuỗi rỗng, không thì trang mặc định lọc mất giấy quá hạn (bắt khi thử 03/12/2026).
  const hhChu = mot('hh').trim(), hhSo = Number(hhChu)
  const hh = hhChu !== '' && (HH_CHO_PHEP as readonly number[]).includes(hhSo) ? hhSo : null
  const tim = mot('tim').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100)
  const tr = Number(mot('trang'))
  const goc = mot('cd') === 'goc'
  const hc = !goc && (LOC_HC as readonly string[]).includes(mot('hc')) ? (mot('hc') as LocHc) : null
  return { loai, tim, ma, ldv, kv, hh, trung: mot('trung') === '1', goc, hc, trang:Number.isInteger(tr) && tr >= 1 && tr <= 10_000 ? tr : 1 }
}

/** Query string của bộ lọc (bỏ giá trị mặc định), dùng cho liên kết trang và xuất Excel. */
export function chuoiLoc(l: LocDs, sua: Partial<LocDs> = {}): string {
  const x = { ...l, ...sua }
  const p = new URLSearchParams()
  p.set('loai', x.loai)
  if (x.tim) p.set('tim', x.tim)
  if (x.ma) p.set('ma', x.ma)
  if (x.ldv) p.set('ldv', x.ldv)
  if (x.kv) p.set('kv', x.kv)
  if (x.hh !== null) p.set('hh', String(x.hh))
  if (x.trung) p.set('trung', '1')
  if (x.goc) p.set('cd', 'goc')
  else if (x.hc) p.set('hc', x.hc)
  if (x.trang > 1) p.set('trang', String(x.trang))
  return p.toString()
}

/** Cột hiển thị (trang, Excel) của từng loại giấy: khoá trường của dòng đọc từ CSDL + tiêu đề. */
export const COT_HIEN_THI: Record<LoaiGiay, { khoa: string; ten: string }[]> = {
  PH: [
    { khoa: 'soGiay', ten: 'Số phù hiệu' }, { khoa: 'bienSo', ten: 'Biển số' }, { khoa: 'maLoai', ten: 'Loại' },
    { khoa: 'tenDonVi', ten: 'Đơn vị kinh doanh' }, { khoa: 'mst', ten: 'Mã số' }, { khoa: 'loaiDonVi', ten: 'Loại đơn vị' },
    { khoa: 'khuVuc', ten: 'Khu vực' }, { khoa: 'mauPhuHieu', ten: 'Mẫu' }, { khoa: 'ngayCap', ten: 'Ngày cấp' }, { khoa: 'ngayHetHan', ten: 'Hết hạn' },
  ],
  GPKD: [
    { khoa: 'soGiay', ten: 'Số giấy phép' }, { khoa: 'tenDonVi', ten: 'Đơn vị kinh doanh' }, { khoa: 'mst', ten: 'Mã số' },
    { khoa: 'loaiDonVi', ten: 'Loại đơn vị' }, { khoa: 'khuVuc', ten: 'Khu vực' }, { khoa: 'capLanThu', ten: 'Cấp lần' },
    { khoa: 'ngayCap', ten: 'Ngày cấp' }, { khoa: 'ngayHetHan', ten: 'Hết hạn' },
  ],
  QT: [
    { khoa: 'soGiay', ten: 'Số giấy phép' }, { khoa: 'tenDonVi', ten: 'Đơn vị' }, { khoa: 'mst', ten: 'Mã số' },
    { khoa: 'loaiDonVi', ten: 'Loại đơn vị' }, { khoa: 'maLoai', ten: 'Lĩnh vực' }, { khoa: 'loaiHinh', ten: 'Loại hình' },
    { khoa: 'ngayCap', ten: 'Ngày cấp' }, { khoa: 'ngayHetHan', ten: 'Hết hạn' },
  ],
  LV: [
    { khoa: 'soGiay', ten: 'Số giấy phép' }, { khoa: 'bienSo', ten: 'Biển số' }, { khoa: 'tenDonVi', ten: 'Đơn vị' },
    { khoa: 'mst', ten: 'Mã số' }, { khoa: 'maLoai', ten: 'Lĩnh vực' }, { khoa: 'cuaKhau', ten: 'Cửa khẩu' },
    { khoa: 'hanNgach', ten: 'Hạn ngạch' }, { khoa: 'ngayCap', ten: 'Ngày cấp' }, { khoa: 'ngayHetHan', ten: 'Hết hạn' },
  ],
}

/** Ngày YYYY-MM-DD → dd/mm/yyyy. */
export function ngayVn(s: string | null): string {
  return s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : ''
}

/** Giá trị hiển thị của một ô (mã → tên; ngày → dd/mm/yyyy; null → rỗng). */
export function oHienThi(loai: LoaiGiay, d: Record<string, unknown>, khoa: string): string {
  const v = d[khoa]
  if (v === null || v === undefined) return khoa === 'ngayHetHan' ? 'Không ghi hạn' : '' // trống hoặc QLVT ghi ngày không đọc được — KHÔNG suy ra vô thời hạn (Codex #13)
  const s = String(v)
  if (khoa === 'ngayCap' || khoa === 'ngayHetHan') return ngayVn(s)
  if (khoa === 'loaiDonVi') return TEN_LOAI[s as LoaiDonVi] ?? s
  if (khoa === 'khuVuc') return TEN_KHU_VUC[s] ?? s
  if (khoa === 'maLoai') return loai === 'PH' ? (TEN_PHU_HIEU[s] ?? s) : (TEN_LINH_VUC[s] ?? s)
  return s
}

/** Tên các giá trị lọc "mã" theo loại giấy (PH: loại phù hiệu; QT/LV: lĩnh vực; GPKD: không có). */
export function luaChonMa(loai: LoaiGiay): { ma: string; ten: string }[] {
  if (loai === 'PH') return MA_PHU_HIEU.map((m) => ({ ma: m, ten: TEN_PHU_HIEU[m] ?? m }))
  if (loai === 'QT' || loai === 'LV') return LINH_VUC_QT.map((m) => ({ ma: m, ten: TEN_LINH_VUC[m] ?? m }))
  return []
}

/** Mô tả ĐỦ bộ lọc (ghi vào đầu tệp Excel để tệp chia sẻ không bị hiểu là danh sách đầy đủ — Codex VT-07.1). */
export function moTaLoc(l: LocDs): string {
  const p: string[] = []
  if (l.ma) p.push(`${l.loai === 'PH' ? 'Loại phù hiệu' : 'Lĩnh vực'}: ${luaChonMa(l.loai).find((x) => x.ma === l.ma)?.ten ?? l.ma}`)
  if (l.ldv) p.push(`Loại đơn vị: ${TEN_LOAI[l.ldv]}`)
  if (l.kv) p.push(`Khu vực: ${TEN_KHU_VUC[l.kv] ?? l.kv}`)
  if (l.hh === 0) p.push('Hạn: còn hạn theo ngày (gồm giấy không ghi hạn)')
  else if (l.hh === -1) p.push('Hạn: đã quá ngày hết hạn (QLVT vẫn ghi hiệu lực)')
  else if (l.hh !== null) p.push(`Hạn: hết hạn trong ${l.hh} ngày`)
  if (l.trung) p.push(l.hh === 0 ? 'Nghi trùng giữa các giấy còn hạn' : 'Nghi trùng')
  if (l.hc) p.push(`Hiệu chỉnh: ${TEN_LOC_HC[l.hc]}`)
  if (l.tim) p.push(`Tìm: "${l.tim}"`)
  return p.length ? 'Bộ lọc: ' + p.join('; ') + '.' : 'Không lọc: toàn bộ danh sách loại giấy này.'
}
