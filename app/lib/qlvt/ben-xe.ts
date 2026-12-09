// QV-10 bến xe: hàm thuần (kiểm dữ liệu nhập, nhãn, cảnh báo) — không đọc CSDL, test bằng node --test.
// CSDL (migration 067) kiểm lại mọi ràng buộc bằng CHECK/trigger; tầng này báo lỗi rõ ràng tiếng Việt TRƯỚC khi ghi
// và sinh các CẢNH BÁO mà CSDL cố ý không chặn (thông báo trước 90 ngày, QĐ ghi ngày hết, nộp báo cáo muộn).
// Thiết kế: docs/qlvt/QV10_THIET_KE_BEN_XE.md.

export type NgayISO = string
export type KetQuaVao<T> = { ok: true; v: T; canhBao: string[] } | { ok: false; loi: string[] }

export const LOAI_BEN = ['KHACH', 'HANG'] as const
export type LoaiBen = (typeof LOAI_BEN)[number]
export const NHAN_LOAI_BEN: Record<LoaiBen, string> = { KHACH: 'Bến xe khách', HANG: 'Bến xe hàng' }

export const KIEU_QD = ['CONG_BO', 'CONG_BO_LAI', 'TAM_NGUNG', 'CHAM_DUT', 'HUY_BO', 'TIEP_NHAN_BXH'] as const
export type KieuQd = (typeof KIEU_QD)[number]
export const NHAN_KIEU_QD: Record<KieuQd, string> = {
  CONG_BO: 'Công bố đưa vào khai thác',
  CONG_BO_LAI: 'Công bố lại',
  TAM_NGUNG: 'Tạm ngừng khai thác',
  CHAM_DUT: 'Chấm dứt khai thác',
  HUY_BO: 'Huỷ bỏ một QĐ',
  TIEP_NHAN_BXH: 'Tiếp nhận văn bản tự công bố (bến xe hàng)',
}
/** Kiểu dùng được cho từng loại bến (khớp trigger qlvt_bx_qd_bv). */
export const KIEU_THEO_LOAI: Record<LoaiBen, readonly KieuQd[]> = {
  KHACH: ['CONG_BO', 'CONG_BO_LAI', 'TAM_NGUNG', 'CHAM_DUT', 'HUY_BO'],
  HANG: ['TIEP_NHAN_BXH'],
}
/** Kiểu phải có loại bến theo quy chuẩn + đơn vị khai thác (CHECK qlvt_bxq_cb_chk). */
const KIEU_CAN_LOAI: readonly KieuQd[] = ['CONG_BO', 'CONG_BO_LAI', 'TIEP_NHAN_BXH']

export const TINH_TRANG = ['DANG_KHAI_THAC', 'DA_TU_CONG_BO', 'TAM_NGUNG', 'CHAM_DUT', 'HET_HIEU_LUC_GHI_TREN_QD', 'SAP_HIEU_LUC',
  'CAN_XEM', 'XUNG_DOT', 'CHUA_CO_DU_LIEU_QD'] as const
export type TinhTrang = (typeof TINH_TRANG)[number]
export const NHAN_TINH_TRANG: Record<TinhTrang, { nhan: string; mau: 'xanh' | 'vang' | 'do' | 'xam' }> = {
  DANG_KHAI_THAC: { nhan: 'Đang khai thác', mau: 'xanh' },
  DA_TU_CONG_BO: { nhan: 'Đã tự công bố (bến hàng)', mau: 'xanh' },
  TAM_NGUNG: { nhan: 'Tạm ngừng', mau: 'vang' },
  CHAM_DUT: { nhan: 'Chấm dứt', mau: 'do' },
  HET_HIEU_LUC_GHI_TREN_QD: { nhan: 'Hết hạn ghi trên văn bản', mau: 'do' },
  SAP_HIEU_LUC: { nhan: 'QĐ chưa tới ngày hiệu lực', mau: 'vang' },
  CAN_XEM: { nhan: 'Cần xem lại QĐ', mau: 'vang' },
  XUNG_DOT: { nhan: 'Các QĐ xung đột', mau: 'do' },
  CHUA_CO_DU_LIEU_QD: { nhan: 'Chưa có dữ liệu QĐ', mau: 'xam' },
}
export const GIAI_THICH_TINH_TRANG: Partial<Record<TinhTrang, string>> = {
  CHUA_CO_DU_LIEU_QD: 'Hệ thống chưa nhập QĐ nào của bến này — không có nghĩa là bến chưa được công bố.',
  CAN_XEM: 'Có văn bản huỷ bỏ, hoặc công bố lại mà QĐ tạm ngừng/chấm dứt trước đó chưa được ghi là bị thay thế.',
  XUNG_DOT: 'Có nhiều QĐ cùng ngày hiệu lực; hệ thống không tự chọn. Kiểm tra lại QĐ nào thay thế QĐ nào.',
}

export const KENH = ['DVC', 'GIAY', 'BUU_CHINH', 'KHAC'] as const
export const NHAN_KENH: Record<(typeof KENH)[number], string> = { DVC: 'Cổng DVC', GIAY: 'Nộp trực tiếp (giấy)', BUU_CHINH: 'Bưu chính', KHAC: 'Khác' }
export const DANH_GIA = ['DAT', 'KHONG_DAT', 'KHONG_QUY_DINH', 'DANG_THUC_HIEN'] as const
export const NHAN_DANH_GIA: Record<(typeof DANH_GIA)[number], string> = { DAT: 'Đạt', KHONG_DAT: 'Không đạt', KHONG_QUY_DINH: 'Không quy định', DANG_THUC_HIEN: 'Đang thực hiện' }
export const BANG_HUY = ['ben', 'ma', 'khai_thac', 'qd', 'bien_ban', 'cam_ket', 'bc'] as const
export type BangHuy = (typeof BANG_HUY)[number]
export const MAU_BC = 'TT36_PL16'
/** Số ngày phải công bố trước khi tạm ngừng/chấm dứt (TT 36/2024 Đ37 k4a). */
export const SO_NGAY_BAO_TRUOC = 90

// ── Ngày ───────────────────────────────────────────────────────────────────────────────────────────────────────
function ngayUtc(s: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s)
  if (!m) return null
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3])
  const d = new Date(t)
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? t : null
}
/** Số ngày từ a tới b (b − a). */
export function soNgay(a: NgayISO, b: NgayISO): number {
  const x = ngayUtc(a), y = ngayUtc(b)
  if (x === null || y === null) throw new Error('ngày không hợp lệ')
  return Math.round((y - x) / 86400000)
}

/**
 * Đọc số người nhập (Codex QV-10 API #3). Quy ước Việt Nam: dấu phẩy = thập phân, dấu chấm = phân nhóm nghìn.
 *   "10.839,7" → 10839.7 · "1.234" → MƠ HỒ (nghìn hay thập phân?) → từ chối · "127.8" / "0.5" → 127.8 / 0.5 (một dấu chấm,
 *   không phải đúng 3 chữ số sau) · "1,234" → 1.234 · nhóm sai ("1.23,4", "12.34.5") → NaN.
 */
export function docSo(s: string): { n: number } | { moHo: string } {
  const t = s.trim().replace(/\s/g, '')
  if (!t) return { n: NaN }
  if (t.includes(',')) {
    if (!/^\d{1,3}(\.\d{3})*,\d+$/.test(t) && !/^\d+,\d+$/.test(t)) return { n: NaN }
    return { n: Number(t.replace(/\./g, '').replace(',', '.')) }
  }
  if (/^\d{1,3}(\.\d{3})+$/.test(t)) {
    const nghin = t.replace(/\./g, '')
    return { moHo: `${nghin} (nếu là số nguyên) hoặc ${t.replace('.', ',')} (nếu có phần thập phân)` }
  }
  if (!/^\d+(\.\d+)?$/.test(t)) return { n: NaN }
  return { n: Number(t) }
}

/** Ngày lịch thật dạng YYYY-MM-DD (dùng cho tham số đường dẫn/truy vấn). */
export function ngayHopLe(x: unknown): x is NgayISO {
  return typeof x === 'string' && ngayUtc(x) !== null && x >= '1990-01-01' && x <= '2100-12-31'
}

// ── Gom lỗi ──────────────────────────────────────────────────────────────────────────────────────────────────
type Doc = Record<string, unknown>
class Gom { loi: string[] = []; canhBao: string[] = [] }

function chuoi(g: Gom, b: Doc, k: string, nhan: string, o: { batBuoc?: boolean; toiDa?: number; min?: number } = {}): string | null {
  const x = b[k]
  if (x === undefined || x === null) { if (o.batBuoc) g.loi.push(`Thiếu ${nhan}`); return null }
  if (typeof x !== 'string') { g.loi.push(`${nhan} phải là chữ`); return null }
  const s = x.trim().replace(/\s+/g, ' ')
  if (!s) { if (o.batBuoc) g.loi.push(`Thiếu ${nhan}`); return null }
  if (s.length > (o.toiDa ?? 500)) { g.loi.push(`${nhan} quá dài (tối đa ${o.toiDa ?? 500} ký tự)`); return null }
  if (o.min && s.length < o.min) { g.loi.push(`${nhan} quá ngắn`); return null }
  return s
}

function ngay(g: Gom, b: Doc, k: string, nhan: string, batBuoc = false): NgayISO | null {
  const x = b[k]
  if (x === undefined || x === null || (typeof x === 'string' && !x.trim())) { if (batBuoc) g.loi.push(`Thiếu ${nhan}`); return null }
  if (typeof x !== 'string' || ngayUtc(x.trim()) === null) { g.loi.push(`${nhan} không phải ngày hợp lệ (YYYY-MM-DD)`); return null }
  const s = x.trim()
  if (s < '1990-01-01' || s > '2100-12-31') { g.loi.push(`${nhan} ngoài khoảng 1990–2100`); return null }
  return s
}

function so(g: Gom, b: Doc, k: string, nhan: string, o: { batBuoc?: boolean; min?: number; max?: number; nguyen?: boolean } = {}): number | null {
  const x = b[k]
  if (x === undefined || x === null || x === '') { if (o.batBuoc) g.loi.push(`Thiếu ${nhan}`); return null }
  const r = typeof x === 'number' ? { n: x } : typeof x === 'string' ? docSo(x) : { n: NaN }
  if ('moHo' in r) { g.loi.push(`${nhan}: "${String(x).trim()}" không rõ là số nghìn hay số thập phân — nhập ${r.moHo}`); return null }
  const n = r.n
  if (!Number.isFinite(n)) { g.loi.push(`${nhan} phải là số`); return null }
  if (o.nguyen && !Number.isInteger(n)) { g.loi.push(`${nhan} phải là số nguyên`); return null }
  if (o.min !== undefined && n < o.min) { g.loi.push(`${nhan} không được nhỏ hơn ${o.min}`); return null }
  if (o.max !== undefined && n > o.max) { g.loi.push(`${nhan} không được lớn hơn ${o.max}`); return null }
  return n
}

function mot<T extends string>(g: Gom, b: Doc, k: string, nhan: string, ds: readonly T[], batBuoc = true): T | null {
  const x = b[k]
  if (x === undefined || x === null || x === '') { if (batBuoc) g.loi.push(`Thiếu ${nhan}`); return null }
  if (typeof x === 'string' && (ds as readonly string[]).includes(x)) return x as T
  g.loi.push(`${nhan} không hợp lệ`)
  return null
}

/** Mã bản ghi bến xe là bigint do CSDL sinh: chỉ chữ số, không 0 đầu, ≤ 18 chữ số. */
export function idHopLe(x: unknown): x is string {
  return typeof x === 'string' && /^[1-9]\d{0,17}$/.test(x)
}
function id(g: Gom, b: Doc, k: string, nhan: string, batBuoc = false): string | null {
  let x = b[k]
  if (x === undefined || x === null || x === '') { if (batBuoc) g.loi.push(`Thiếu ${nhan}`); return null }
  if (typeof x === 'number' && Number.isSafeInteger(x)) x = String(x)
  if (!idHopLe(x)) { g.loi.push(`${nhan} không hợp lệ`); return null }
  return x
}

const xong = <T>(g: Gom, v: T): KetQuaVao<T> => (g.loi.length ? { ok: false, loi: g.loi } : { ok: true, v, canhBao: g.canhBao })

// ── Bến ──────────────────────────────────────────────────────────────────────────────────────────────────────
export type BenVao = {
  loaiBen: LoaiBen; ten: string; diaChiGoc: string | null; xaId: string | null; ghiChu: string | null
  /** Tuỳ chọn khi tạo: mã bến + đơn vị khai thác hiện tại (ghi cùng giao dịch). */
  ma: MaVao | null; khaiThac: KhaiThacVao | null
}
export type MaVao = { ma: string; tuNgay: NgayISO; denNgay: NgayISO | null; nguon: string }
export type KhaiThacVao = { chuTheId: string; tuNgay: NgayISO; denNgay: NgayISO | null; nguon: string }

function khoang(g: Gom, b: Doc, nhan: string): { tuNgay: NgayISO | null; denNgay: NgayISO | null } {
  const tuNgay = ngay(g, b, 'tuNgay', `từ ngày (${nhan})`, true)
  const denNgay = ngay(g, b, 'denNgay', `đến ngày (${nhan})`)
  if (tuNgay && denNgay && denNgay < tuNgay) g.loi.push(`${nhan}: đến ngày trước từ ngày`)
  return { tuNgay, denNgay }
}

export function kiemMa(b: Doc): KetQuaVao<MaVao> {
  const g = new Gom()
  const ma = chuoi(g, b, 'ma', 'mã bến', { batBuoc: true, toiDa: 20 })
  if (ma && !/^[0-9A-Za-z.-]{1,20}$/.test(ma)) g.loi.push('Mã bến chỉ gồm chữ số, chữ cái không dấu, dấu chấm, gạch ngang')
  const k = khoang(g, b, 'mã bến')
  const nguon = chuoi(g, b, 'nguon', 'nguồn (văn bản ghi mã)', { batBuoc: true, toiDa: 300 })
  return xong(g, { ma: ma!, tuNgay: k.tuNgay!, denNgay: k.denNgay, nguon: nguon! })
}

export function kiemKhaiThac(b: Doc): KetQuaVao<KhaiThacVao> {
  const g = new Gom()
  const chuTheId = id(g, b, 'chuTheId', 'đơn vị khai thác', true)
  const k = khoang(g, b, 'khai thác')
  const nguon = chuoi(g, b, 'nguon', 'nguồn (văn bản giao khai thác)', { batBuoc: true, toiDa: 300 })
  return xong(g, { chuTheId: chuTheId!, tuNgay: k.tuNgay!, denNgay: k.denNgay, nguon: nguon! })
}

export function kiemBen(b: Doc): KetQuaVao<BenVao> {
  const g = new Gom()
  const loaiBen = mot(g, b, 'loaiBen', 'loại bến', LOAI_BEN)
  const ten = chuoi(g, b, 'ten', 'tên bến', { batBuoc: true, toiDa: 200, min: 2 })
  const diaChiGoc = chuoi(g, b, 'diaChiGoc', 'địa chỉ', { toiDa: 500 })
  const xaId = chuoi(g, b, 'xaId', 'xã/phường', { toiDa: 60 })
  const ghiChu = chuoi(g, b, 'ghiChu', 'ghi chú', { toiDa: 2000 })
  let ma: MaVao | null = null, khaiThac: KhaiThacVao | null = null
  for (const [k, kiem, dat] of [['ma', kiemMa, (v: unknown) => { ma = v as MaVao }], ['khaiThac', kiemKhaiThac, (v: unknown) => { khaiThac = v as KhaiThacVao }]] as const) {
    const x = b[k]
    if (x === undefined || x === null) continue
    if (typeof x !== 'object' || Array.isArray(x)) { g.loi.push(`${k} phải là đối tượng`); continue }
    const r = kiem(x as Doc)
    if (r.ok) dat(r.v); else g.loi.push(...r.loi)
  }
  return xong(g, { loaiBen: loaiBen!, ten: ten!, diaChiGoc, xaId, ghiChu, ma, khaiThac })
}

// ── Chủ thể ──────────────────────────────────────────────────────────────────────────────────────────────────
export type ChuTheVao = { toChucId: string | null; ten: string | null; mst: string | null }
export function kiemChuThe(b: Doc): KetQuaVao<ChuTheVao> {
  const g = new Gom()
  const toChucId = chuoi(g, b, 'toChucId', 'trung tâm', { toiDa: 60 })
  const ten = chuoi(g, b, 'ten', 'tên doanh nghiệp/HTX', { toiDa: 300, min: 2 })
  const mst = chuoi(g, b, 'mst', 'mã số thuế', { toiDa: 14 })
  if (!!toChucId === !!ten) g.loi.push('Chọn MỘT trong hai: trung tâm trực thuộc Sở, hoặc tên doanh nghiệp/HTX')
  if (toChucId && mst) g.loi.push('Trung tâm trực thuộc Sở không nhập mã số thuế')
  if (mst && !/^\d{10}(-\d{3})?$/.test(mst)) g.loi.push('Mã số thuế gồm 10 chữ số (chi nhánh: thêm -3 chữ số)')
  return xong(g, { toChucId, ten, mst })
}

// ── QĐ ───────────────────────────────────────────────────────────────────────────────────────────────────────
export type QdVao = {
  kieu: KieuQd; coQuanBanHanh: string; soQd: string; ngayKy: NgayISO; ngayHieuLuc: NgayISO
  ngayHetHieuLuc: NgayISO | null; canCuHetHieuLuc: string | null; chuTheId: string | null
  tenDonViTrongQd: string | null; diaChiTrongQd: string | null; maBenTrongQd: string | null; loaiBenQuyChuan: number | null
  dienTichTong: number | null; dtBaiDoCho: number | null; dtBaiDoKhac: number | null; dtPhongCho: number | null
  thayTheQdId: string | null; kenhTiepNhan: string | null; maHoSoDvc: string | null; ngayTiepNhan: NgayISO | null
  ngayGuiCuc: NgayISO | null; ngayDangWeb: NgayISO | null; ghiChu: string | null
}

/** loaiBen: loại của bến đích (để báo sai kiểu sớm). */
export function kiemQd(b: Doc, loaiBen: LoaiBen): KetQuaVao<QdVao> {
  const g = new Gom()
  const kieu = mot(g, b, 'kieu', 'kiểu văn bản', KIEU_QD)
  if (kieu && !KIEU_THEO_LOAI[loaiBen].includes(kieu)) {
    g.loi.push(loaiBen === 'HANG' ? 'Bến xe hàng tự công bố: chỉ ghi văn bản tiếp nhận (TT 36/2024 Đ39–40)' : 'Bến xe khách không dùng kiểu tiếp nhận tự công bố')
  }
  const coQuanBanHanh = chuoi(g, b, 'coQuanBanHanh', 'cơ quan ban hành', { batBuoc: true, toiDa: 200, min: 2 })
  const soQd = chuoi(g, b, 'soQd', 'số văn bản', { batBuoc: true, toiDa: 60 })
  const ngayKy = ngay(g, b, 'ngayKy', 'ngày ký', true)
  const ngayHieuLuc = ngay(g, b, 'ngayHieuLuc', 'ngày hiệu lực', true)
  const ngayHetHieuLuc = ngay(g, b, 'ngayHetHieuLuc', 'ngày hết hiệu lực')
  const canCuHetHieuLuc = chuoi(g, b, 'canCuHetHieuLuc', 'căn cứ ngày hết hiệu lực', { toiDa: 500 })
  const chuTheId = id(g, b, 'chuTheId', 'đơn vị khai thác')
  const loaiBenQuyChuan = so(g, b, 'loaiBenQuyChuan', 'loại bến theo quy chuẩn', { min: 1, max: 6, nguyen: true })
  const dt = (k: string, n: string) => so(g, b, k, n, { min: 0, max: 1e9 })
  const v: QdVao = {
    kieu: kieu!, coQuanBanHanh: coQuanBanHanh!, soQd: soQd!, ngayKy: ngayKy!, ngayHieuLuc: ngayHieuLuc!,
    ngayHetHieuLuc, canCuHetHieuLuc, chuTheId,
    tenDonViTrongQd: chuoi(g, b, 'tenDonViTrongQd', 'tên đơn vị ghi trên QĐ', { toiDa: 300 }),
    diaChiTrongQd: chuoi(g, b, 'diaChiTrongQd', 'địa chỉ ghi trên QĐ', { toiDa: 500 }),
    maBenTrongQd: chuoi(g, b, 'maBenTrongQd', 'mã bến ghi trên QĐ', { toiDa: 20 }),
    loaiBenQuyChuan,
    dienTichTong: dt('dienTichTong', 'tổng diện tích'), dtBaiDoCho: dt('dtBaiDoCho', 'diện tích bãi đỗ xe chờ'),
    dtBaiDoKhac: dt('dtBaiDoKhac', 'diện tích bãi đỗ phương tiện khác'), dtPhongCho: dt('dtPhongCho', 'diện tích phòng chờ'),
    thayTheQdId: id(g, b, 'thayTheQdId', 'QĐ bị thay thế'),
    kenhTiepNhan: mot(g, b, 'kenhTiepNhan', 'kênh tiếp nhận', KENH, false),
    maHoSoDvc: chuoi(g, b, 'maHoSoDvc', 'mã hồ sơ DVC', { toiDa: 60 }),
    ngayTiepNhan: ngay(g, b, 'ngayTiepNhan', 'ngày tiếp nhận'),
    ngayGuiCuc: ngay(g, b, 'ngayGuiCuc', 'ngày gửi Cục Đường bộ'),
    ngayDangWeb: ngay(g, b, 'ngayDangWeb', 'ngày đăng trang Sở'),
    ghiChu: chuoi(g, b, 'ghiChu', 'ghi chú', { toiDa: 2000 }),
  }
  if (ngayKy && ngayHieuLuc && ngayHieuLuc < ngayKy) g.loi.push('Ngày hiệu lực trước ngày ký')
  if (ngayHieuLuc && ngayHetHieuLuc && ngayHetHieuLuc <= ngayHieuLuc) g.loi.push('Ngày hết hiệu lực phải sau ngày hiệu lực')
  if (ngayHetHieuLuc && !canCuHetHieuLuc) g.loi.push('Có ngày hết hiệu lực thì phải ghi căn cứ (văn bản nào ghi ngày đó)')
  if (kieu && KIEU_CAN_LOAI.includes(kieu)) {
    if (loaiBenQuyChuan === null) g.loi.push('Văn bản công bố phải ghi loại bến theo quy chuẩn (1–6)')
    if (chuTheId === null) g.loi.push('Văn bản công bố phải ghi đơn vị khai thác')
  }
  if (kieu === 'HUY_BO' && !v.thayTheQdId) g.loi.push('Văn bản huỷ bỏ phải chọn QĐ bị huỷ bỏ')
  if (!g.loi.length) g.canhBao.push(...canhBaoQd(v))
  return xong(g, v)
}

/** Cảnh báo không chặn (CSDL cố ý cho nhập văn bản lịch sử). */
export function canhBaoQd(v: Pick<QdVao, 'kieu' | 'ngayHieuLuc' | 'ngayHetHieuLuc' | 'ngayDangWeb' | 'ngayGuiCuc' | 'thayTheQdId'>): string[] {
  const c: string[] = []
  if (v.kieu === 'TAM_NGUNG' || v.kieu === 'CHAM_DUT') {
    if (!v.ngayDangWeb || !v.ngayGuiCuc) {
      c.push('Chưa ghi ngày đăng trang Sở và/hoặc ngày gửi Cục Đường bộ: TT 36/2024 Đ37 k4a yêu cầu công bố và gửi Cục trước ít nhất 90 ngày.')
    } else {
      const sm = [v.ngayDangWeb, v.ngayGuiCuc].sort()[1]
      const n = soNgay(sm, v.ngayHieuLuc)
      if (n < SO_NGAY_BAO_TRUOC) c.push(`Chỉ báo trước ${n} ngày (đăng web/gửi Cục muộn nhất ${sm}); TT 36/2024 Đ37 k4a yêu cầu tối thiểu 90 ngày.`)
    }
  }
  if ((v.kieu === 'CONG_BO' || v.kieu === 'CONG_BO_LAI') && v.ngayHetHieuLuc) {
    c.push('QĐ công bố bến xe khách không có thời hạn (TT 36/2024 Đ38 k3c); ngày hết chỉ ghi khi văn bản thực sự ghi.')
  }
  if (v.kieu === 'CONG_BO_LAI' && !v.thayTheQdId) {
    c.push('Công bố lại thường thay QĐ trước (công bố hoặc tạm ngừng). Không chọn QĐ bị thay thì tình trạng có thể thành "Cần xem lại".')
  }
  return c
}

// ── Huỷ (nhập sai) ───────────────────────────────────────────────────────────────────────────────────────────
export type HuyVao = { bang: BangHuy; id: string; lyDo: string }
export function kiemHuy(b: Doc): KetQuaVao<HuyVao> {
  const g = new Gom()
  const bang = mot(g, b, 'bang', 'loại bản ghi', BANG_HUY)
  const i = id(g, b, 'id', 'bản ghi', true)
  const lyDo = chuoi(g, b, 'lyDo', 'lý do huỷ', { batBuoc: true, toiDa: 500, min: 3 })
  return xong(g, { bang: bang!, id: i!, lyDo: lyDo! })
}

// ── Biên bản ─────────────────────────────────────────────────────────────────────────────────────────────────
export type TieuChiBbVao = { maTieuChi: number; mucGhiTrenBb: string | null; thucTeSo: number | null; thucTeChu: string | null; danhGia: string | null }
export type NhomBbVao = { stt: number; ten: string; nhanXet: string | null }
export type BienBanVao = {
  quyChuan: string; ngayKiemTra: NgayISO; qdThanhLapDoan: string | null; ngayQdThanhLap: NgayISO | null
  loaiDeNghi: number | null; ketLuanLoai: number | null; ketLuan: string | null; qdId: string | null
  tieuChi: TieuChiBbVao[]; nhom: NhomBbVao[]
}
export function kiemBienBan(b: Doc): KetQuaVao<BienBanVao> {
  const g = new Gom()
  const quyChuan = chuoi(g, b, 'quyChuan', 'quy chuẩn', { batBuoc: true, toiDa: 40 })
  const ngayKiemTra = ngay(g, b, 'ngayKiemTra', 'ngày kiểm tra', true)
  const ngayQdThanhLap = ngay(g, b, 'ngayQdThanhLap', 'ngày QĐ thành lập đoàn')
  if (ngayKiemTra && ngayQdThanhLap && ngayQdThanhLap > ngayKiemTra) g.loi.push('Ngày QĐ thành lập đoàn sau ngày kiểm tra')
  const tieuChi: TieuChiBbVao[] = []
  const tc = b.tieuChi ?? []
  if (!Array.isArray(tc) || tc.length > 50) g.loi.push('Danh sách tiêu chí không hợp lệ')
  else {
    const daCo = new Set<number>()
    tc.forEach((x, i) => {
      if (typeof x !== 'object' || x === null || Array.isArray(x)) { g.loi.push(`Tiêu chí dòng ${i + 1} không hợp lệ`); return }
      const d = x as Doc
      const ma = so(g, d, 'maTieuChi', `mã tiêu chí dòng ${i + 1}`, { batBuoc: true, min: 1, max: 50, nguyen: true })
      if (ma !== null) { if (daCo.has(ma)) g.loi.push(`Tiêu chí ${ma} nhập hai lần`); daCo.add(ma) }
      const dong = {
        maTieuChi: ma!, mucGhiTrenBb: chuoi(g, d, 'mucGhiTrenBb', `mức ghi trên biên bản (tiêu chí ${ma})`, { toiDa: 200 }),
        thucTeSo: so(g, d, 'thucTeSo', `thực tế (tiêu chí ${ma})`, { min: 0, max: 1e9 }),
        thucTeChu: chuoi(g, d, 'thucTeChu', `thực tế (tiêu chí ${ma})`, { toiDa: 1000 }),
        danhGia: mot(g, d, 'danhGia', `đánh giá (tiêu chí ${ma})`, DANH_GIA, false),
      }
      // Bỏ dòng trống hoàn toàn (giao diện gửi đủ 17 dòng).
      if (dong.mucGhiTrenBb || dong.thucTeSo !== null || dong.thucTeChu || dong.danhGia) tieuChi.push(dong)
    })
  }
  const nhom: NhomBbVao[] = []
  const nh = b.nhom ?? []
  if (!Array.isArray(nh) || nh.length > 50) g.loi.push('Danh sách nhóm nhận xét không hợp lệ')
  else nh.forEach((x, i) => {
    if (typeof x !== 'object' || x === null || Array.isArray(x)) { g.loi.push(`Nhóm dòng ${i + 1} không hợp lệ`); return }
    const d = x as Doc
    const ten = chuoi(g, d, 'ten', `tên nhóm dòng ${i + 1}`, { toiDa: 200 })
    const nhanXet = chuoi(g, d, 'nhanXet', `nhận xét dòng ${i + 1}`, { toiDa: 2000 })
    if (ten) nhom.push({ stt: nhom.length + 1, ten, nhanXet })
    else if (nhanXet) g.loi.push(`Nhóm dòng ${i + 1}: có nhận xét nhưng thiếu tên nhóm`)
  })
  return xong(g, {
    quyChuan: quyChuan!, ngayKiemTra: ngayKiemTra!, qdThanhLapDoan: chuoi(g, b, 'qdThanhLapDoan', 'số QĐ thành lập đoàn', { toiDa: 60 }),
    ngayQdThanhLap, loaiDeNghi: so(g, b, 'loaiDeNghi', 'loại đề nghị', { min: 1, max: 6, nguyen: true }),
    ketLuanLoai: so(g, b, 'ketLuanLoai', 'loại kết luận', { min: 1, max: 6, nguyen: true }),
    ketLuan: chuoi(g, b, 'ketLuan', 'kết luận', { toiDa: 4000 }), qdId: id(g, b, 'qdId', 'QĐ ban hành sau kiểm tra'),
    tieuChi, nhom,
  })
}

// ── Cam kết ──────────────────────────────────────────────────────────────────────────────────────────────────
export type CamKetVao = {
  bienBanId: string | null; noiDung: string; soVanBan: string | null; ngayVanBan: NgayISO | null; hanChot: NgayISO; canCuHan: string
}
export function kiemCamKet(b: Doc): KetQuaVao<CamKetVao> {
  const g = new Gom()
  const v = {
    bienBanId: id(g, b, 'bienBanId', 'biên bản'),
    noiDung: chuoi(g, b, 'noiDung', 'nội dung cam kết', { batBuoc: true, toiDa: 1000, min: 3 })!,
    soVanBan: chuoi(g, b, 'soVanBan', 'số văn bản cam kết', { toiDa: 60 }),
    ngayVanBan: ngay(g, b, 'ngayVanBan', 'ngày văn bản'),
    hanChot: ngay(g, b, 'hanChot', 'hạn chót', true)!,
    canCuHan: chuoi(g, b, 'canCuHan', 'căn cứ của hạn', { batBuoc: true, toiDa: 500 })!,
  }
  return xong(g, v)
}
export type HoanThanhVao = { id: string; ngayHoanThanh: NgayISO; minhChung: string }
export function kiemHoanThanh(b: Doc): KetQuaVao<HoanThanhVao> {
  const g = new Gom()
  return xong(g, {
    id: id(g, b, 'id', 'cam kết', true)!,
    ngayHoanThanh: ngay(g, b, 'ngayHoanThanh', 'ngày hoàn thành', true)!,
    minhChung: chuoi(g, b, 'minhChung', 'minh chứng hoàn thành', { batBuoc: true, toiDa: 1000, min: 3 })!,
  })
}

export type TrangThaiCamKet = 'XONG' | 'QUA_HAN' | 'SAP_HAN' | 'CON_HAN'
/** Suy ra từ ngày (không lưu cờ). Sắp hạn: còn ≤ 30 ngày. */
export function trangThaiCamKet(ck: { hanChot: NgayISO; ngayHoanThanh: NgayISO | null }, homNay: NgayISO): TrangThaiCamKet {
  if (ck.ngayHoanThanh) return 'XONG'
  const con = soNgay(homNay, ck.hanChot)
  return con < 0 ? 'QUA_HAN' : con <= 30 ? 'SAP_HAN' : 'CON_HAN'
}
export const NHAN_CAM_KET: Record<TrangThaiCamKet, string> = { XONG: 'Đã hoàn thành', QUA_HAN: 'Quá hạn', SAP_HAN: 'Sắp đến hạn', CON_HAN: 'Còn hạn' }

// ── Báo cáo tháng ────────────────────────────────────────────────────────────────────────────────────────────
export type DongBcVao = { benId: string | null; maChiTieu: string; giaTri: number }
export type BaoCaoVao = {
  chuTheId: string; ky: NgayISO; soVanBan: string | null; ngayVanBan: NgayISO | null; ngayNhan: NgayISO
  thuanLoiKhoKhan: string | null; deXuat: string | null; dong: DongBcVao[]
}
/** Hạn nộp: trước ngày 20 tháng sau kỳ (TT 36/2024 Đ46 k1) → hạn cuối là ngày 19. */
export function hanNopBc(ky: NgayISO): NgayISO {
  const [y, m] = ky.split('-').map(Number)
  const ny = m === 12 ? y + 1 : y, nm = m === 12 ? 1 : m + 1
  return `${ny}-${String(nm).padStart(2, '0')}-19`
}
export function kiemBaoCao(b: Doc): KetQuaVao<BaoCaoVao> {
  const g = new Gom()
  const chuTheId = id(g, b, 'chuTheId', 'đơn vị báo cáo', true)
  let ky: NgayISO | null = null
  const k = b.ky
  if (typeof k === 'string' && /^\d{4}-\d{2}$/.test(k.trim()) && ngayUtc(k.trim() + '-01') !== null) ky = k.trim() + '-01'
  else g.loi.push('Kỳ báo cáo phải dạng YYYY-MM')
  if (ky && ky < '2025-01-01') g.loi.push('Kỳ báo cáo từ 01/2025 (TT 36/2024 hiệu lực 01/01/2025)')
  const ngayNhan = ngay(g, b, 'ngayNhan', 'ngày Sở nhận', true)
  if (ky && ngayNhan && ngayNhan < ky) g.loi.push('Ngày nhận trước kỳ báo cáo')
  const dong: DongBcVao[] = []
  const ds = b.dong
  if (!Array.isArray(ds) || !ds.length || ds.length > 2000) g.loi.push('Báo cáo phải có ít nhất một chỉ tiêu')
  else {
    const daCo = new Set<string>()
    ds.forEach((x, i) => {
      if (typeof x !== 'object' || x === null || Array.isArray(x)) { g.loi.push(`Dòng ${i + 1} không hợp lệ`); return }
      const d = x as Doc
      const benId = id(g, d, 'benId', `bến (dòng ${i + 1})`)
      const maChiTieu = chuoi(g, d, 'maChiTieu', `chỉ tiêu (dòng ${i + 1})`, { batBuoc: true, toiDa: 40 })
      if (d.giaTri === undefined || d.giaTri === null || d.giaTri === '') return // ô bỏ trống: không nhập
      const giaTri = so(g, d, 'giaTri', `giá trị (dòng ${i + 1})`, { min: 0, max: 1e12 })
      if (!maChiTieu || giaTri === null) return
      const khoa = `${benId ?? 'TONG'}|${maChiTieu}`
      if (daCo.has(khoa)) { g.loi.push(`Chỉ tiêu ${maChiTieu} nhập hai lần cho cùng bến`); return }
      daCo.add(khoa)
      dong.push({ benId, maChiTieu, giaTri })
    })
    if (!g.loi.length && !dong.length) g.loi.push('Chưa nhập giá trị chỉ tiêu nào')
  }
  // Hạn là hạn GỬI (TT 36/2024 Đ46 k1), ngày Sở nhận không chứng minh ngày gửi (Codex QV-10 API #5): chỉ cảnh báo để đối chiếu.
  const ngayVanBan = ngay(g, b, 'ngayVanBan', 'ngày văn bản')
  if (ky) {
    const han = hanNopBc(ky)
    if (ngayVanBan && ngayVanBan > han) g.canhBao.push(`Văn bản đề ngày ${ngayVanBan}, sau hạn gửi ${han} (trước ngày 20 tháng sau, TT 36/2024 Đ46 k1).`)
    else if (ngayNhan && ngayNhan > han) g.canhBao.push(`Sở nhận ngày ${ngayNhan}, sau hạn gửi ${han}: đối chiếu ngày gửi (ngày văn bản, dấu bưu điện, thời điểm gửi điện tử) trước khi kết luận nộp muộn.`)
  }
  return xong(g, {
    chuTheId: chuTheId!, ky: ky!, soVanBan: chuoi(g, b, 'soVanBan', 'số văn bản', { toiDa: 60 }),
    ngayVanBan, ngayNhan: ngayNhan!,
    thuanLoiKhoKhan: chuoi(g, b, 'thuanLoiKhoKhan', 'thuận lợi, khó khăn', { toiDa: 4000 }),
    deXuat: chuoi(g, b, 'deXuat', 'đề xuất', { toiDa: 4000 }), dong,
  })
}
