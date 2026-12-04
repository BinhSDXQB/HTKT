/**
 * VT-09: "Sổ QLVT" — tệp Excel nhiều sheet của MỘT lần đồng bộ, theo bố cục tệp Phuhieu_VBA_toiuu.xlsm mà Phòng QLVT quen dùng
 * (người dùng chọn 04/12/2026: sheet dữ liệu + tổng hợp; mọi lần, kể cả chờ duyệt).
 *
 * Hàm thuần (không CSDL, không ExcelJS): nhận các dòng giấy của lần đó, trả về nội dung từng sheet. Route
 * app/api/qlvt/dong-bo/[id]/xuat dựng tệp.
 *
 * Giới hạn so với tệp VBA (ghi ở sheet TrangChu): web chỉ lưu 4 loại giấy CÒN HIỆU LỰC (phù hiệu + biển hiệu, GPKD, GP vận tải
 * quốc tế, GP liên vận) và không lưu cơ quan cấp, lần cấp (liên vận), tuyến hoạt động; không có sheet Đơn vị KDVT, NguoiDHVT
 * (có số CMND/CCCD), TB_Khaithactuyen.
 *
 * Ghép GPKD ↔ phù hiệu: theo MST trùng khớp (bỏ ký tự phân cách) HOẶC tên đơn vị trùng sau chuẩn hoá (chữ thường, gộp khoảng
 * trắng). KHÔNG ghép gần đúng như công cụ Python (gpkd_phuongtien.py) → "không thấy phù hiệu" chỉ là kết quả SÀNG LỌC, phải
 * xác minh hồ sơ trước khi đề xuất thu hồi.
 */
import { type LoaiGiay, ngayVn } from './danh-sach'
import { TEN_PHU_HIEU, TEN_LOAI, TEN_KHU_VUC, TEN_LINH_VUC, TEN_CUA_KHAU } from './tong-hop-don-vi'

/** Một dòng giấy (ngày dạng YYYY-MM-DD). `hc`: ghi chú hiệu chỉnh khi xuất theo số đã hiệu chỉnh (null: xuất số gốc). */
export type DongSo = {
  stt: number; soGiay: string | null; bienSo: string | null; mst: string | null; tenDonVi: string | null; loaiDonVi: string
  khuVuc: string; maLoai: string | null; mauPhuHieu: string | null; capLanThu: string | null; loaiHinh: string | null
  cuaKhau: string | null; hanNgach: string | null; ngayCap: string | null; ngayHetHan: string | null; hc?: string | null
}

export type O = string | number | null
export type MucDo = 'CAO' | 'TRUNG_BINH' | 'THEO_DOI' | null
export type Sheet = {
  ten: string
  tieuDe: string[]
  cot: string[]
  /** độ rộng cột (ký tự), cùng số phần tử với cot */
  rong: number[]
  dong: O[][]
  /** mức độ từng dòng (tô màu cột kết luận) — chỉ sheet GPKD_PhuongTien */
  mucDo?: MucDo[]
  /** chỉ số các dòng là dòng tiêu đề nhóm / dòng cộng (in đậm) */
  dam?: number[]
}

export const NGUONG_SAP_HET = 60
const PH_THEO_THU_TU = ['XB', 'CO', 'CD', 'DL', 'DK', 'HD', 'XT', 'TX', 'TC', 'CH', 'KHONGMA'] as const
const TEN_COT_PH: Record<string, string> = {
  XB: 'Xe Buýt', CO: 'Xe Container', CD: 'Xe chạy tuyến cố định', DL: 'Xe Du lịch', DK: 'Xe Đầu kéo', HD: 'Xe Hợp đồng',
  XT: 'Xe Tải', TX: 'Xe Taxi', TC: 'Xe Trung chuyển', CH: 'Xe chở hàng', KHONGMA: 'Không ghi loại',
}
const LV_THEO_THU_TU = ['CPC', 'LAO', 'LAO_CPC', 'KHAC'] as const
const TC_KHONG_TEN = '(Không ghi tổ chức trên GP liên vận)'

/** Biển số chuẩn hoá (chỉ A–Z, 0–9). */
export function chuanBien(s: string | null): string | null {
  const b = (s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '')
  return b || null
}

/** MST dùng được để ghép: có, không bị che (dạng CMND/CCCD đã che có dấu *). */
export function khoaMst(s: string | null): string | null {
  if (!s || s.includes('*')) return null
  const m = s.toUpperCase().replace(/[^A-Z0-9]/g, '')
  return m || null
}

/** Tên đơn vị chuẩn hoá để so trùng tên (chữ thường, gộp khoảng trắng). */
export function khoaTen(s: string | null): string | null {
  const t = (s ?? '').normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim()
  return t || null
}

/** Số ngày từ a đến b (YYYY-MM-DD). */
export function soNgay(a: string, b: string): number {
  const d = (s: string) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10))
  return Math.round((d(b) - d(a)) / 86_400_000)
}

/** Ngày cộng n tháng LỊCH (YYYY-MM-DD; tràn ngày cuối tháng theo Date.UTC). */
export function congThang(s: string, n: number): string {
  return new Date(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1 + n, +s.slice(8, 10))).toISOString().slice(0, 10)
}

/** Cảnh báo hết hạn theo kiểu cột "Canh bao het han" của tệp VBA. */
export function canhBaoHetHan(het: string | null, homNay: string): string {
  if (!het) return 'Không ghi hạn'
  const n = soNgay(homNay, het)
  if (n < 0) return `Quá hạn ${-n} ngày nhưng QLVT vẫn ghi còn hiệu lực`
  if (n <= NGUONG_SAP_HET) return `Còn ${n} ngày hết hạn`
  return ''
}

function demTheo<T>(ds: readonly T[], khoa: (x: T) => string | null): Map<string, number> {
  const m = new Map<string, number>()
  for (const x of ds) {
    const k = khoa(x)
    if (k) m.set(k, (m.get(k) ?? 0) + 1)
  }
  return m
}

const ngay = (s: string | null) => ngayVn(s)
const het = (s: string | null) => (s ? ngayVn(s) : 'Không ghi hạn')
const khoangNgay = (d: DongSo) => `${ngay(d.ngayCap) || '?'} - ${d.ngayHetHan ? ngayVn(d.ngayHetHan) : 'không ghi hạn'}`
const tenLdv = (s: string) => TEN_LOAI[s as keyof typeof TEN_LOAI] ?? s
const tenKv = (s: string) => TEN_KHU_VUC[s] ?? s
const CON_HL = 'Còn hiệu lực'

/** Khoá đơn vị cho bảng tổng hợp: MST nếu dùng được, không thì tên chuẩn hoá. */
function khoaDonVi(d: DongSo): string {
  const m = khoaMst(d.mst)
  if (m) return 'M' + m
  const t = khoaTen(d.tenDonVi)
  return t ? 'T' + t : '_'
}

export type SoQlvt = {
  sheet: Sheet[]
  /** số liệu cho sheet TrangChu (nhãn, giá trị) */
  soLieu: [string, number][]
}

/**
 * Dựng toàn bộ sheet dữ liệu + tổng hợp. `ds`: các dòng theo loại (đã sắp theo stt). `homNay` (YYYY-MM-DD, giờ VN) là mốc tính
 * cảnh báo hết hạn và số tháng. `coHc`: thêm cột "Hiệu chỉnh" vào các sheet dữ liệu.
 */
export function dungSoQlvt(ds: Record<LoaiGiay, readonly DongSo[]>, homNay: string, coHc = false): SoQlvt {
  const PH = ds.PH, GP = ds.GPKD, QT = ds.QT, LV = ds.LV
  const cotHc = coHc ? ['Hiệu chỉnh'] : []
  const rongHc = coHc ? [22] : []
  const oHc = (d: DongSo): O[] => (coHc ? [d.hc ?? ''] : [])

  // ---- chỉ mục dùng chung
  const gpMst = new Set(GP.map((g) => khoaMst(g.mst)).filter((x): x is string => !!x))
  const phTheoMst = new Map<string, DongSo[]>()
  const phTheoTen = new Map<string, DongSo[]>()
  for (const p of PH) {
    const m = khoaMst(p.mst), t = khoaTen(p.tenDonVi)
    if (m) { const a = phTheoMst.get(m); if (a) a.push(p); else phTheoMst.set(m, [p]) }
    if (t) { const a = phTheoTen.get(t); if (a) a.push(p); else phTheoTen.set(t, [p]) }
  }
  const trungBien = demTheo(PH, (p) => chuanBien(p.bienSo))
  const trungSoPh = demTheo(PH, (p) => p.soGiay?.trim() || null)

  const canhBaoDonVi = (p: DongSo): string => {
    if (!p.mst) return 'Không có MST đơn vị trên QLVT'
    const m = khoaMst(p.mst)
    if (!m) return 'MST ghi dạng số CMND/CCCD (đã che) — không đối chiếu được GPKD'
    return gpMst.has(m) ? '' : 'Không thấy GPKD còn hiệu lực cùng MST — cần xác minh'
  }

  // ---- Phuhieu (mọi phù hiệu + biển hiệu còn hiệu lực, như tệp VBA)
  const phuHieu: Sheet = {
    ten: 'Phuhieu',
    tieuDe: [],
    cot: ['STT', 'Số phù hiệu', 'Đơn vị KDVT', 'Ngày cấp', 'Ngày hết hạn', 'Biển kiểm soát', 'Mẫu phù hiệu', 'Phù hiệu', 'Trạng thái',
      'Trùng BKS', 'Trùng số PH', 'Cảnh báo hết hạn', 'Cảnh báo đơn vị (GPKD)', 'MST đơn vị', 'Loại đơn vị', 'Khu vực', ...cotHc],
    rong: [7, 16, 45, 12, 12, 13, 10, 20, 13, 9, 9, 30, 42, 15, 15, 15, ...rongHc],
    dong: PH.map((p, i) => [
      i + 1, p.soGiay, p.tenDonVi, ngay(p.ngayCap), het(p.ngayHetHan), p.bienSo, p.mauPhuHieu,
      TEN_PHU_HIEU[p.maLoai ?? ''] ?? p.maLoai, CON_HL,
      chuanBien(p.bienSo) ? trungBien.get(chuanBien(p.bienSo)!)! : null, p.soGiay?.trim() ? trungSoPh.get(p.soGiay.trim())! : null,
      canhBaoHetHan(p.ngayHetHan, homNay), canhBaoDonVi(p), p.mst, tenLdv(p.loaiDonVi), tenKv(p.khuVuc), ...oHc(p),
    ]),
  }

  // ---- Bienhieu (biển hiệu xe du lịch = mã DL)
  const BH = PH.filter((p) => p.maLoai === 'DL')
  const bienHieu: Sheet = {
    ten: 'Bienhieu',
    tieuDe: [],
    cot: ['STT', 'Số biển hiệu', 'Đơn vị KDVT', 'Ngày cấp', 'Ngày hết hạn', 'Biển kiểm soát', 'Biển hiệu', 'Trạng thái', 'MST đơn vị',
      'Cảnh báo hết hạn', ...cotHc],
    rong: [7, 16, 45, 12, 12, 13, 16, 13, 15, 30, ...rongHc],
    dong: BH.map((p, i) => [i + 1, p.soGiay, p.tenDonVi, ngay(p.ngayCap), het(p.ngayHetHan), p.bienSo, 'Xe Du lịch', CON_HL, p.mst,
      canhBaoHetHan(p.ngayHetHan, homNay), ...oHc(p)]),
  }

  // ---- GPKD
  const trungSoGp = demTheo(GP, (g) => g.soGiay?.trim() || null)
  const trungTenGp = demTheo(GP, (g) => khoaTen(g.tenDonVi))
  const xeCuaMst = (m: string | null) => (m ? new Set((phTheoMst.get(m) ?? []).map((p) => chuanBien(p.bienSo)).filter(Boolean)).size : null)
  const gpkd: Sheet = {
    ten: 'GPKD',
    tieuDe: [],
    cot: ['STT', 'Số giấy phép', 'Lần cấp', 'Ngày cấp - Ngày hết hạn', 'Trạng thái', 'Doanh nghiệp', 'Trùng số', 'Số lượng xe (theo MST)',
      'Trùng tên', 'MST', 'Loại đơn vị', 'Khu vực', 'Cảnh báo hết hạn', ...cotHc],
    rong: [7, 16, 8, 25, 13, 45, 9, 12, 9, 15, 15, 15, 30, ...rongHc],
    dong: GP.map((g, i) => [
      i + 1, g.soGiay, g.capLanThu, khoangNgay(g), CON_HL, g.tenDonVi,
      g.soGiay?.trim() ? trungSoGp.get(g.soGiay.trim())! : null, xeCuaMst(khoaMst(g.mst)),
      khoaTen(g.tenDonVi) ? trungTenGp.get(khoaTen(g.tenDonVi)!)! : null, g.mst, tenLdv(g.loaiDonVi), tenKv(g.khuVuc),
      canhBaoHetHan(g.ngayHetHan, homNay), ...oHc(g),
    ]),
  }

  // ---- GPVTQT
  const gpvtqt: Sheet = {
    ten: 'GPVTQT',
    tieuDe: [],
    cot: ['STT', 'Số giấy phép', 'Ngày cấp', 'Ngày hết hạn', 'Hiệu lực giấy tờ', 'Tổ chức', 'Lĩnh vực', 'Loại hình kinh doanh vận tải',
      'MST tổ chức', 'Loại đơn vị', 'Khu vực', ...cotHc],
    rong: [7, 20, 12, 13, 14, 45, 25, 40, 15, 15, 15, ...rongHc],
    dong: QT.map((q, i) => [i + 1, q.soGiay, ngay(q.ngayCap), het(q.ngayHetHan), CON_HL, q.tenDonVi,
      TEN_LINH_VUC[q.maLoai ?? ''] ?? q.maLoai, q.loaiHinh, q.mst, tenLdv(q.loaiDonVi), tenKv(q.khuVuc), ...oHc(q)]),
  }

  // ---- GP_Lienvan
  const gpLienVan: Sheet = {
    ten: 'GP_Lienvan',
    tieuDe: [],
    cot: ['STT', 'Số giấy phép', 'Ngày cấp', 'Ngày hết hạn', 'Hiệu lực giấy tờ', 'Tổ chức', 'Lĩnh vực', 'Phương tiện', 'Cửa khẩu',
      'Cảnh báo hết hạn', 'Hạn ngạch áp dụng', 'MST tổ chức', ...cotHc],
    rong: [7, 20, 12, 13, 14, 40, 25, 18, 30, 30, 15, 15, ...rongHc],
    dong: LV.map((v, i) => [i + 1, v.soGiay, ngay(v.ngayCap), het(v.ngayHetHan), CON_HL, v.tenDonVi,
      TEN_LINH_VUC[v.maLoai ?? ''] ?? v.maLoai, v.bienSo, TEN_CUA_KHAU[v.cuaKhau ?? ''] ?? v.cuaKhau,
      canhBaoHetHan(v.ngayHetHan, homNay), v.hanNgach, v.mst, ...oHc(v)]),
  }

  // ---- Tonghop: I. đơn vị trong nước (số phù hiệu theo loại), II. vận tải quốc tế (GP liên vận theo tổ chức)
  type Dv = { ten: Map<string, number>; mst: string | null; ldv: string; so: Record<string, number>; bien: Set<string> }
  const dvMap = new Map<string, Dv>()
  for (const p of PH) {
    const k = khoaDonVi(p)
    const o: Dv = dvMap.get(k) ?? { ten: new Map(), mst: khoaMst(p.mst) ? p.mst : null, ldv: p.loaiDonVi, so: {}, bien: new Set<string>() }
    const t = p.tenDonVi?.trim() || '(Không ghi tên đơn vị)'
    o.ten.set(t, (o.ten.get(t) ?? 0) + 1)
    const ma = p.maLoai ?? 'KHONGMA'
    o.so[ma] = (o.so[ma] ?? 0) + 1
    const b = chuanBien(p.bienSo)
    if (b) o.bien.add(b)
    dvMap.set(k, o)
  }
  const tenNhieuNhat = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'vi'))[0][0]
  const congSo = (so: Record<string, number>) => Object.values(so).reduce((a, b) => a + b, 0)
  // Giấy không có cả MST lẫn tên: KHÔNG coi là một đơn vị (Codex VT-09 #7) — dòng riêng, không đánh số, không tính vào số đơn vị.
  const dvKhongXd = dvMap.get('_')
  const dvDs = [...dvMap].filter(([k]) => k !== '_').map(([, o]) => ({ ...o, tenHt: tenNhieuNhat(o.ten), cong: congSo(o.so) }))
    .sort((a, b) => b.cong - a.cong || a.tenHt.localeCompare(b.tenHt, 'vi'))
  const soCotTh = 2 + PH_THEO_THU_TU.length + 4
  const rongDong = (o: O[]): O[] => [...o, ...Array(Math.max(0, soCotTh - o.length)).fill(null)]
  const thDong: O[][] = []
  const thDam: number[] = []
  thDam.push(thDong.length); thDong.push(rongDong(['I', 'ĐƠN VỊ VẬN TẢI TRONG NƯỚC (số phù hiệu, biển hiệu còn hiệu lực theo loại)']))
  thDam.push(thDong.length); thDong.push(rongDong(['TT', 'Tên đơn vị kinh doanh vận tải', ...PH_THEO_THU_TU.map((m) => TEN_COT_PH[m]), 'Cộng',
    'Số xe (BKS khác nhau)', 'MST', 'Loại đơn vị']))
  dvDs.forEach((o, i) => thDong.push([i + 1, o.tenHt, ...PH_THEO_THU_TU.map((m) => o.so[m] ?? null), o.cong, o.bien.size, o.mst,
    tenLdv(o.ldv)]))
  if (dvKhongXd) {
    thDong.push(rongDong(['', '(Không xác định đơn vị: không có MST, không có tên)', ...PH_THEO_THU_TU.map((m) => dvKhongXd.so[m] ?? null),
      congSo(dvKhongXd.so), dvKhongXd.bien.size]))
  }
  const tongLoai = PH_THEO_THU_TU.map((m) => PH.filter((p) => (p.maLoai ?? 'KHONGMA') === m).length)
  thDam.push(thDong.length)
  thDong.push(rongDong(['', `Cộng (${dvDs.length} đơn vị${dvKhongXd ? ' + giấy không xác định đơn vị' : ''})`, ...tongLoai, PH.length,
    new Set(PH.map((p) => chuanBien(p.bienSo)).filter(Boolean)).size]))
  thDong.push(rongDong([]))
  type Tc = { ten: string; so: Record<string, number>; bien: Set<string>; quaHan: number; cong: number }
  const tcMap = new Map<string, Tc>()
  for (const v of LV) {
    const ten = v.tenDonVi?.trim() || TC_KHONG_TEN
    const k = khoaTen(v.tenDonVi) ?? '_'
    const o: Tc = tcMap.get(k) ?? { ten, so: {}, bien: new Set<string>(), quaHan: 0, cong: 0 }
    const ma = v.maLoai ?? 'KHAC'
    o.so[ma] = (o.so[ma] ?? 0) + 1
    for (const b of (v.bienSo ?? '').split(',')) { const c = chuanBien(b); if (c) o.bien.add(c) }
    if (v.ngayHetHan && v.ngayHetHan < homNay) o.quaHan++
    o.cong++
    tcMap.set(k, o)
  }
  const tcKhongTen = tcMap.get('_')
  const tcDs = [...tcMap].filter(([k]) => k !== '_').map(([, o]) => o).sort((a, b) => b.cong - a.cong || a.ten.localeCompare(b.ten, 'vi'))
  thDam.push(thDong.length); thDong.push(rongDong(['II', 'VẬN TẢI QUỐC TẾ (giấy phép liên vận còn hiệu lực theo tổ chức)']))
  thDam.push(thDong.length); thDong.push(rongDong(['TT', 'Tên đơn vị (tổ chức trên GP liên vận)', ...LV_THEO_THU_TU.map((m) => TEN_LINH_VUC[m] ?? m),
    'Số xe (BKS)', 'Trong đó GP đã quá hạn', 'Cộng (số GP)']))
  const dongTc = (o: Tc, tt: O) => rongDong([tt, o.ten, ...LV_THEO_THU_TU.map((m) => o.so[m] ?? null), o.bien.size, o.quaHan || null, o.cong])
  tcDs.forEach((o, i) => thDong.push(dongTc(o, i + 1)))
  if (tcKhongTen) thDong.push(dongTc(tcKhongTen, ''))
  const tcTatCa = [...tcDs, ...(tcKhongTen ? [tcKhongTen] : [])]
  thDam.push(thDong.length)
  thDong.push(rongDong(['', `Cộng (${tcDs.length} tổ chức${tcKhongTen ? ' + giấy không ghi tổ chức' : ''})`,
    ...LV_THEO_THU_TU.map((m) => tcTatCa.reduce((a, o) => a + (o.so[m] ?? 0), 0)), null, tcTatCa.reduce((a, o) => a + o.quaHan, 0), LV.length]))
  const tongHop: Sheet = {
    ten: 'Tonghop',
    tieuDe: [],
    cot: [],
    rong: [6, 45, ...PH_THEO_THU_TU.map(() => 11), 9, 12, 15, 15],
    dong: thDong,
    dam: thDam,
  }

  // ---- GPKD_PhuongTien (sàng lọc GPKD không có phù hiệu còn hiệu lực)
  // Kết quả ghép theo cặp (MST, tên) được nhớ lại: nhiều GPKD cùng MST/tên không duyệt lại danh sách phù hiệu (Codex VT-09 #5).
  type Ghep = { soPh: number; soXe: number; tenPh: string; cach: string }
  const nho = new Map<string, Ghep>()
  const ghep = (m: string | null, t: string | null): Ghep => {
    const k = `${m ?? ''}|${t ?? ''}`
    const daCo = nho.get(k)
    if (daCo) return daCo
    const khop = new Set<DongSo>()
    let theoTen = 0, loaiTru = 0
    for (const p of (m ? phTheoMst.get(m) : undefined) ?? []) khop.add(p)
    const theoMst = khop.size
    for (const p of (t ? phTheoTen.get(t) : undefined) ?? []) {
      if (khop.has(p)) continue
      // cùng tên nhưng cả hai bên có MST dùng được và KHÁC nhau → đơn vị khác trùng tên, không cộng xe (Codex VT-09 #6)
      const pm = khoaMst(p.mst)
      if (m && pm && pm !== m) { loaiTru++; continue }
      khop.add(p); theoTen++
    }
    const tenPh = new Map<string, number>()
    const bien = new Set<string>()
    for (const p of khop) {
      const x = p.tenDonVi?.trim() || '(không ghi tên)'
      tenPh.set(x, (tenPh.get(x) ?? 0) + 1)
      const b = chuanBien(p.bienSo)
      if (b) bien.add(b)
    }
    const kq: Ghep = {
      soPh: khop.size, soXe: bien.size,
      tenPh: [...tenPh].sort((a, b) => b[1] - a[1]).map(([x, n]) => `${x} (${n})`).join(' || '),
      cach: [theoMst ? `cùng MST: ${theoMst}` : '', theoTen ? `cùng tên: ${theoTen}` : '',
        loaiTru ? `loại trừ ${loaiTru} PH cùng tên khác MST` : ''].filter(Boolean).join('; '),
    }
    nho.set(k, kq)
    return kq
  }
  const mucDo: MucDo[] = []
  const ptDong: O[][] = GP.map((g, i) => {
    const m = khoaMst(g.mst)
    const gh = ghep(m, khoaTen(g.tenDonVi))
    const thang = g.ngayCap ? Math.round((soNgay(g.ngayCap, homNay) / 30.44) * 10) / 10 : null
    // "6 tháng" so theo tháng LỊCH, số tháng làm tròn chỉ để hiển thị (Codex VT-09 #8)
    const chuaDu6 = !!g.ngayCap && homNay < congThang(g.ngayCap, 6)
    let kl: string, md: MucDo
    if (g.ngayCap && g.ngayCap > homNay) { kl = 'Ngày cấp GPKD sau ngày tải — kiểm tra dữ liệu QLVT'; md = 'TRUNG_BINH' }
    else if (gh.soPh && gh.soXe) { kl = 'CÓ PHƯƠNG TIỆN'; md = null }
    else if (gh.soPh) { kl = 'Có phù hiệu khớp nhưng không ghi biển số — cần xác minh'; md = 'TRUNG_BINH' }
    else if (g.ngayHetHan && g.ngayHetHan < homNay) { kl = `GPKD đã quá ngày hết hạn (${ngayVn(g.ngayHetHan)}) nhưng QLVT vẫn ghi còn hiệu lực — cập nhật trạng thái`; md = 'TRUNG_BINH' }
    else if (chuaDu6) { kl = 'Chưa đủ 6 tháng từ ngày cấp GPKD — theo dõi'; md = 'THEO_DOI' }
    else if (!m) { kl = g.mst ? 'MST dạng số CMND/CCCD (đã che): chỉ ghép được theo tên, không thấy phù hiệu — cần xác minh' : 'GPKD không có MST: chỉ ghép được theo tên, không thấy phù hiệu — cần xác minh'; md = 'TRUNG_BINH' }
    else { kl = 'Không thấy phù hiệu còn hiệu lực cùng MST hoặc cùng tên — cần xác minh trước khi đề xuất thu hồi'; md = 'CAO' }
    mucDo.push(md)
    return [i + 1, g.soGiay, g.tenDonVi, g.mst, khoangNgay(g), thang, gh.soPh, gh.soXe, gh.tenPh, gh.cach,
      kl, md === 'TRUNG_BINH' ? 'TRUNG BÌNH' : md === 'THEO_DOI' ? 'THEO DÕI' : md]
  })
  const gpkdPt: Sheet = {
    ten: 'GPKD_PhuongTien',
    tieuDe: [
      'PHƯƠNG TIỆN THEO TỪNG GPKD (sàng lọc)',
      'Căn cứ: phù hiệu, biển hiệu CÒN HIỆU LỰC trong ảnh chụp QLVT của lần đồng bộ này; ghép theo MST trùng khớp hoặc tên đơn vị trùng (sau chuẩn hoá; '
        + 'cùng tên nhưng khác MST thì loại trừ). '
        + 'Tên ghi khác nhau không được ghép gần đúng → "không thấy phù hiệu" có thể do tên/MST ghi lệch. Trước khi ra thông báo thu hồi: kiểm tra lịch sử '
        + 'phù hiệu (ngừng kinh doanh 6 tháng liên tục) và hồ sơ gốc.',
    ],
    cot: ['STT', 'Số GPKD', 'Tên đơn vị trên GPKD', 'MST', 'Ngày cấp - Ngày hết hạn', 'Số tháng từ ngày cấp', 'Số phù hiệu còn hiệu lực',
      'Số xe (BKS)', 'Tên trên phù hiệu (các cách ghi)', 'Cách ghép', 'Kết luận sàng lọc', 'Mức độ'],
    rong: [7, 16, 45, 15, 25, 10, 10, 9, 55, 30, 55, 12],
    dong: ptDong,
    mucDo,
  }

  // ---- số liệu TrangChu
  const quaHan = (xs: readonly DongSo[]) => xs.filter((x) => x.ngayHetHan && x.ngayHetHan < homNay).length
  const sapHet = (xs: readonly DongSo[]) => xs.filter((x) => x.ngayHetHan && x.ngayHetHan >= homNay && soNgay(homNay, x.ngayHetHan) <= NGUONG_SAP_HET).length
  const soLieu: [string, number][] = [
    ['Phù hiệu, biển hiệu (còn hiệu lực)', PH.length],
    ['  trong đó biển hiệu xe du lịch', BH.length],
    ['GPKD (còn hiệu lực)', GP.length],
    ['Đơn vị có phù hiệu (theo MST, thiếu MST thì theo tên; không tính giấy không xác định đơn vị)', dvDs.length],
    ['PH quá hạn nhưng QLVT vẫn ghi "Còn hiệu lực"', quaHan(PH)],
    [`PH sắp hết hạn (<= ${NGUONG_SAP_HET} ngày)`, sapHet(PH)],
    ['PH không thấy GPKD còn hiệu lực cùng MST', PH.filter((p) => khoaMst(p.mst) && !gpMst.has(khoaMst(p.mst)!)).length],
    ['PH có biển kiểm soát trùng (số dòng)', PH.filter((p) => chuanBien(p.bienSo) && trungBien.get(chuanBien(p.bienSo)!)! > 1).length],
    ['GPKD không thấy phù hiệu (mức CAO — cần xác minh)', mucDo.filter((x) => x === 'CAO').length],
    ['GPKD cần xác minh / theo dõi', mucDo.filter((x) => x === 'TRUNG_BINH' || x === 'THEO_DOI').length],
    ['GP vận tải quốc tế', QT.length],
    ['GP liên vận (còn hiệu lực)', LV.length],
    ['GP liên vận quá hạn nhưng QLVT vẫn ghi "Còn hiệu lực"', quaHan(LV)],
  ]
  return { sheet: [phuHieu, gpkd, gpvtqt, gpLienVan, bienHieu, tongHop, gpkdPt], soLieu }
}

/** Mô tả từng sheet cho mục lục ở TrangChu (theo thứ tự sheet). */
export const MO_TA_SHEET: Record<string, string> = {
  Phuhieu: 'Phù hiệu, biển hiệu còn hiệu lực; cảnh báo hết hạn; đơn vị chưa thấy GPKD cùng MST; trùng BKS / số PH',
  GPKD: 'Giấy phép kinh doanh vận tải còn hiệu lực; số xe theo MST; trùng số / trùng tên',
  GPVTQT: 'Giấy phép vận tải quốc tế (cơ quan cấp 44)',
  GP_Lienvan: 'Giấy phép liên vận còn hiệu lực (cơ quan cấp 44); cảnh báo hết hạn',
  Bienhieu: 'Biển hiệu xe du lịch (cũng có trong sheet Phuhieu)',
  Tonghop: 'Tổng hợp số phù hiệu theo loại cho từng đơn vị; GP liên vận theo tổ chức',
  GPKD_PhuongTien: 'Mỗi GPKD: số phù hiệu, số xe, các cách ghi tên; sàng lọc GPKD không thấy phương tiện (cần xác minh)',
  So_DongBo: 'Số tổng hợp trong gói đồng bộ (như bảng trên trang lần đồng bộ)',
}
