/**
 * VT-08b (04/12/2026): BẢNG TỔNG HỢP TỰ LẬP trên số liệu QLVT — lãnh đạo Phòng QLVT dựng bảng thống kê theo kỳ từ DANH SÁCH
 * ĐÃ HIỆU CHỈNH của lần đang công bố, sửa tay ô (có lý do, giữ số tính để đối chiếu), thêm dòng tự nhập (số ngoài QLVT), ẩn
 * dòng, đổi thứ tự, tính lại, chốt (cả phòng dùng chung một bản), nhân bản, xoá mềm bản nháp, xuất Excel.
 * Hàm thuần (không đụng CSDL, không import server-only) để kiểm thử bằng node:test.
 * Thiết kế: docs/qlvt/VT08_BANG_LAM_VIEC_THIET_KE.md §5, §14. Migration 064.
 */
import {
  MA_PHU_HIEU, LOAI_DON_VI, KHU_VUC, LINH_VUC_QT, TEN_PHU_HIEU, TEN_LOAI, TEN_KHU_VUC, TEN_LINH_VUC,
} from './tong-hop-don-vi'
import { LOAI_GIAY, TEN_LOAI_GIAY, type LoaiGiay } from './danh-sach'
import { ngayHopLe } from './dong-bo'
import { chuanChuHc } from './hieu-chinh'

/** Chiều hàng của bảng. Giữ khớp qlvt_bang_mau_hop_le (migration 064). */
export const CHIEU_HANG = ['LOAI_DON_VI', 'KHU_VUC', 'MA'] as const
export type ChieuHang = (typeof CHIEU_HANG)[number]
export function tenChieuHang(c: ChieuHang, loai: LoaiGiay): string {
  if (c === 'LOAI_DON_VI') return 'Loại đơn vị'
  if (c === 'KHU_VUC') return 'Khu vực'
  return loai === 'PH' ? 'Loại phù hiệu, biển hiệu' : 'Lĩnh vực'
}
/** GPKD không chia loại/lĩnh vực. */
export function chieuHopLe(loai: LoaiGiay, c: ChieuHang): boolean {
  return !(loai === 'GPKD' && c === 'MA')
}

/** Chỉ tiêu cột. Giữ khớp qlvt_bang_mau_hop_le và CHECK cột của qlvt_bang_th_o (migration 064). */
export const CHI_TIEU = ['TONG', 'CON_HAN', 'KHONG_HAN', 'QUA_HAN', 'HET_30', 'HET_60', 'HET_90', 'CAP_MOI', 'SO_DON_VI'] as const
export type ChiTieu = (typeof CHI_TIEU)[number]
export const TEN_CHI_TIEU: Record<ChiTieu, string> = {
  TONG: 'Tổng số giấy QLVT ghi hiệu lực',
  CON_HAN: 'Còn hạn theo ngày',
  KHONG_HAN: 'Trong đó: không ghi hạn',
  QUA_HAN: 'Đã quá ngày hết hạn',
  HET_30: 'Hết hạn trong 30 ngày',
  HET_60: 'Hết hạn trong 60 ngày',
  HET_90: 'Hết hạn trong 90 ngày',
  CAP_MOI: 'Cấp mới trong kỳ',
  SO_DON_VI: 'Số đơn vị (có giấy còn hạn)',
}
/** Cách tính (ghi ở trang và đầu tệp Excel). M = ngày mốc tính. */
export const CACH_TINH: Record<ChiTieu, string> = {
  TONG: 'giấy QLVT ghi còn hiệu lực trong ảnh chụp (đã hiệu chỉnh, bỏ giấy đã loại), cấp đến ngày mốc (gồm giấy không ghi ngày cấp) = còn hạn + đã quá hạn',
  CON_HAN: 'ngày hết hạn từ ngày mốc trở đi, hoặc không ghi hạn',
  KHONG_HAN: 'không ghi ngày hết hạn (đã tính trong "còn hạn"; không suy ra là vô thời hạn)',
  QUA_HAN: 'ngày hết hạn trước ngày mốc nhưng QLVT vẫn ghi hiệu lực',
  HET_30: 'ngày hết hạn từ ngày mốc đến ngày mốc + 30 ngày',
  HET_60: 'ngày hết hạn từ ngày mốc đến ngày mốc + 60 ngày',
  HET_90: 'ngày hết hạn từ ngày mốc đến ngày mốc + 90 ngày',
  CAP_MOI: 'ngày cấp từ đầu kỳ đến ngày mốc',
  SO_DON_VI: 'đếm không trùng theo mã số (không có mã số thì theo tên) trên giấy còn hạn; KHÔNG cộng dồn các dòng (một đơn vị có thể ở nhiều dòng)',
}
/** Cột cộng dồn được: dòng tổng = tổng các dòng đang hiện. SO_DON_VI thì không. */
export function congDonDuoc(c: ChiTieu): boolean {
  return c !== 'SO_DON_VI'
}
export const COT_MAC_DINH: readonly ChiTieu[] = ['TONG', 'CON_HAN', 'QUA_HAN', 'HET_30', 'CAP_MOI', 'SO_DON_VI']

export const KHOA_TONG = '__TONG'
export const GIOI_HAN_BANG = {
  soMax: 1_000_000_000,
  hangTuNhapMax: 50,
} as const

export type MauBang = { loai: LoaiGiay; hang: ChieuHang; cot: ChiTieu[] }

/** Các dòng tính theo chiều hàng (đủ mọi giá trị của danh mục, kể cả bằng 0 — bố cục ổn định giữa các kỳ). */
export function dongCuaChieu(m: Pick<MauBang, 'loai' | 'hang'>): { khoa: string; nhan: string }[] {
  if (m.hang === 'LOAI_DON_VI') return LOAI_DON_VI.map((k) => ({ khoa: k, nhan: TEN_LOAI[k] }))
  if (m.hang === 'KHU_VUC') return KHU_VUC.map((k) => ({ khoa: k, nhan: TEN_KHU_VUC[k] }))
  if (m.loai === 'PH') return MA_PHU_HIEU.map((k) => ({ khoa: k, nhan: TEN_PHU_HIEU[k] ?? k }))
  if (m.loai === 'QT' || m.loai === 'LV') return LINH_VUC_QT.map((k) => ({ khoa: k, nhan: TEN_LINH_VUC[k] ?? k }))
  return []
}

/**
 * Ngày mốc tính = ngày cuối kỳ, nhưng không quá ngày lấy danh sách từ QLVT (ảnh chụp không biết tương lai). Kỳ đã qua: giấy
 * đã thu hồi/hết hiệu lực trên QLVT trước ngày chụp không còn trong ảnh chụp nên không tính lại được (ghi rõ ở trang, Excel).
 */
export function ngayMoc(kyDen: string, ngayLay: string): string {
  return kyDen < ngayLay ? kyDen : ngayLay
}

type Loi = string[]
const laDoiTuong = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const laMa = (v: unknown): v is string => typeof v === 'string' && /^[1-9][0-9]{0,17}$/.test(v)

function ngayKy(loi: Loi, ten: string, v: unknown): string | null {
  if (typeof v !== 'string' || !ngayHopLe(v) || v < '2015-01-01' || v > '2100-12-31') {
    loi.push(`${ten}: ngày không hợp lệ (YYYY-MM-DD, 2015–2100)`)
    return null
  }
  return v
}
function tenBang(loi: Loi, v: unknown): string | null {
  const t = chuanChuHc(loi, 'Tên bảng', v, 200, true)
  if (t !== null && t.length < 3) { loi.push('Tên bảng: tối thiểu 3 ký tự'); return null }
  return t
}

/** Kiểm mẫu bảng (không ném với JSON bất kỳ). */
export function kiemMau(loi: Loi, raw: unknown): MauBang | null {
  if (!laDoiTuong(raw)) { loi.push('Mẫu bảng phải là đối tượng'); return null }
  const loai = raw.loai, hang = raw.hang, cot = raw.cot
  if (typeof loai !== 'string' || !(LOAI_GIAY as readonly string[]).includes(loai)) { loi.push('Loại giấy không hợp lệ'); return null }
  if (typeof hang !== 'string' || !(CHIEU_HANG as readonly string[]).includes(hang)) { loi.push('Chiều hàng không hợp lệ'); return null }
  if (!chieuHopLe(loai as LoaiGiay, hang as ChieuHang)) { loi.push('GPKD không chia theo loại/lĩnh vực: chọn chiều Loại đơn vị hoặc Khu vực'); return null }
  if (!Array.isArray(cot) || cot.length < 1 || cot.length > CHI_TIEU.length) { loi.push('Chọn 1–9 chỉ tiêu cột'); return null }
  const ds: ChiTieu[] = []
  for (const c of cot) {
    if (typeof c !== 'string' || !(CHI_TIEU as readonly string[]).includes(c)) { loi.push('Chỉ tiêu cột không hợp lệ'); return null }
    if (ds.includes(c as ChiTieu)) { loi.push('Chỉ tiêu cột bị trùng'); return null }
    ds.push(c as ChiTieu)
  }
  // giữ thứ tự chuẩn của danh mục (bảng các kỳ cùng mẫu có cùng bố cục)
  return { loai: loai as LoaiGiay, hang: hang as ChieuHang, cot: CHI_TIEU.filter((c) => ds.includes(c)) }
}

export type BangVao = { ten: string; kyTu: string; kyDen: string; ghiChu: string | null }
function kiemKy(loi: Loi, raw: Record<string, unknown>): Pick<BangVao, 'kyTu' | 'kyDen'> | null {
  const kyTu = ngayKy(loi, 'Từ ngày', raw.kyTu), kyDen = ngayKy(loi, 'Đến ngày', raw.kyDen)
  if (kyTu && kyDen && kyTu > kyDen) { loi.push('Kỳ báo cáo: "từ ngày" sau "đến ngày"'); return null }
  return kyTu && kyDen ? { kyTu, kyDen } : null
}

/** Kiểm yêu cầu tạo bảng mới: tên, kỳ, mẫu, ghi chú. */
export function kiemTaoBang(raw: unknown): { ok: true; vao: BangVao; mau: MauBang } | { ok: false; loi: string[] } {
  const loi: Loi = []
  if (!laDoiTuong(raw)) return { ok: false, loi: ['Yêu cầu phải là đối tượng JSON'] }
  const ten = tenBang(loi, raw.ten)
  const ky = kiemKy(loi, raw)
  const ghiChu = chuanChuHc(loi, 'Ghi chú', raw.ghiChu, 2000, false)
  const mau = kiemMau(loi, raw.mau)
  if (loi.length || !ten || !ky || !mau) return { ok: false, loi: loi.slice(0, 20) }
  return { ok: true, vao: { ten, ...ky, ghiChu }, mau }
}

/**
 * Nhân bản: BAN_SUA = "Tạo bản sửa" của bảng ĐÃ CHỐT (chép nguyên số kể cả số sửa tay, trỏ banTruocId; bản chốt giữ nguyên);
 * KY_MOI = bảng kỳ mới cùng mẫu (chép bố cục: nhãn, thứ tự, dòng ẩn, dòng tự nhập KHÔNG kèm số; tính lại từ danh sách).
 */
export type NhanBanVao = { tuBangId: string; cach: 'BAN_SUA' | 'KY_MOI'; ten: string | null; kyTu: string | null; kyDen: string | null }
export function kiemNhanBan(raw: unknown): { ok: true; nb: NhanBanVao } | { ok: false; loi: string[] } {
  const loi: Loi = []
  if (!laDoiTuong(raw)) return { ok: false, loi: ['Yêu cầu phải là đối tượng JSON'] }
  if (!laMa(raw.tuBangId)) loi.push('Thiếu bảng nguồn (tuBangId)')
  if (raw.cach !== 'BAN_SUA' && raw.cach !== 'KY_MOI') loi.push('Cách nhân bản phải là BAN_SUA hoặc KY_MOI')
  const ten = raw.ten === undefined || raw.ten === null || raw.ten === '' ? null : tenBang(loi, raw.ten)
  let ky: Pick<BangVao, 'kyTu' | 'kyDen'> | null = null
  if (raw.cach === 'KY_MOI') ky = kiemKy(loi, raw)
  else if (raw.kyTu !== undefined || raw.kyDen !== undefined) loi.push('Bản sửa giữ nguyên kỳ của bảng đã chốt')
  if (loi.length) return { ok: false, loi }
  return { ok: true, nb: { tuBangId: raw.tuBangId as string, cach: raw.cach as NhanBanVao['cach'], ten, kyTu: ky?.kyTu ?? null, kyDen: ky?.kyDen ?? null } }
}

export type ThaoTacBang =
  | { thaoTac: 'SUA_TIEU_DE'; ten?: string; kyTu?: string; kyDen?: string; ghiChu?: string | null }
  /** giaTri null = bỏ số sửa tay (trở về số tính); dòng tự nhập: null = để trống */
  | { thaoTac: 'SUA_O'; hangId: string; cot: ChiTieu; giaTri: number | null; lyDo: string | null }
  | { thaoTac: 'THEM_HANG'; nhan: string; nguon: string }
  | { thaoTac: 'SUA_HANG'; hangId: string; nhan?: string; nguon?: string }
  | { thaoTac: 'AN_HANG'; hangId: string; an: boolean }
  | { thaoTac: 'DOI_THU_TU'; hangId: string; huong: 'LEN' | 'XUONG' }
  | { thaoTac: 'TINH_LAI' }
  | { thaoTac: 'CHOT' }
  | { thaoTac: 'XOA'; lyDo: string }

export const THAO_TAC_BANG = ['SUA_TIEU_DE', 'SUA_O', 'THEM_HANG', 'SUA_HANG', 'AN_HANG', 'DOI_THU_TU', 'TINH_LAI', 'CHOT', 'XOA'] as const

function soO(loi: Loi, v: unknown): number | null {
  if (v === null) return null
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v > GIOI_HAN_BANG.soMax) {
    loi.push('Giá trị ô phải là số nguyên từ 0 đến 1.000.000.000')
    return null
  }
  return v
}
function nhanHang(loi: Loi, v: unknown): string | null {
  return chuanChuHc(loi, 'Tên dòng', v, 200, true)
}
function nguonHang(loi: Loi, v: unknown): string | null {
  const t = chuanChuHc(loi, 'Nguồn số liệu của dòng tự nhập', v, 500, true)
  if (t !== null && t.length < 3) { loi.push('Nguồn số liệu: tối thiểu 3 ký tự'); return null }
  return t
}

/** Kiểm body thao tác trên một bảng (thuần, không ném với JSON bất kỳ). */
export function kiemThaoTacBang(b: Record<string, unknown>): { ok: true; phienBan: number; tt: ThaoTacBang } | { ok: false; loi: string[] } {
  const loi: Loi = []
  const pb = b.phienBan
  if (typeof pb !== 'number' || !Number.isInteger(pb) || pb < 1) loi.push('Thiếu phiên bản (phienBan)')
  const xong = (tt: ThaoTacBang) => (loi.length ? { ok: false as const, loi: loi.slice(0, 20) } : { ok: true as const, phienBan: pb as number, tt })
  const hangId = () => { if (!laMa(b.hangId)) { loi.push('Thiếu dòng (hangId)'); return '' } return b.hangId as string }
  switch (b.thaoTac) {
    case 'SUA_TIEU_DE': {
      const tt: Extract<ThaoTacBang, { thaoTac: 'SUA_TIEU_DE' }> = { thaoTac: 'SUA_TIEU_DE' }
      if (b.ten !== undefined) { const t = tenBang(loi, b.ten); if (t) tt.ten = t }
      if (b.kyTu !== undefined || b.kyDen !== undefined) {
        const ky = kiemKy(loi, b)
        if (ky) { tt.kyTu = ky.kyTu; tt.kyDen = ky.kyDen }
      }
      if (b.ghiChu !== undefined) tt.ghiChu = chuanChuHc(loi, 'Ghi chú', b.ghiChu, 2000, false)
      if (Object.keys(tt).length === 1 && !loi.length) loi.push('Chưa đổi gì')
      return xong(tt)
    }
    case 'SUA_O': {
      const id = hangId()
      const cot = b.cot
      if (typeof cot !== 'string' || !(CHI_TIEU as readonly string[]).includes(cot)) loi.push('Cột không hợp lệ')
      if (b.giaTri === undefined) loi.push('Thiếu giá trị (null = bỏ sửa tay)')
      const giaTri = b.giaTri === undefined ? null : soO(loi, b.giaTri)
      const lyDo = chuanChuHc(loi, 'Lý do sửa số', b.lyDo, 500, false)
      if (lyDo !== null && lyDo.length < 3) loi.push('Lý do sửa số: tối thiểu 3 ký tự')
      return xong({ thaoTac: 'SUA_O', hangId: id, cot: cot as ChiTieu, giaTri, lyDo })
    }
    case 'THEM_HANG': {
      const nhan = nhanHang(loi, b.nhan), nguon = nguonHang(loi, b.nguon)
      return xong({ thaoTac: 'THEM_HANG', nhan: nhan ?? '', nguon: nguon ?? '' })
    }
    case 'SUA_HANG': {
      const id = hangId()
      const tt: Extract<ThaoTacBang, { thaoTac: 'SUA_HANG' }> = { thaoTac: 'SUA_HANG', hangId: id }
      if (b.nhan !== undefined) { const t = nhanHang(loi, b.nhan); if (t) tt.nhan = t }
      if (b.nguon !== undefined) { const t = nguonHang(loi, b.nguon); if (t) tt.nguon = t }
      if (tt.nhan === undefined && tt.nguon === undefined && !loi.length) loi.push('Chưa đổi gì')
      return xong(tt)
    }
    case 'AN_HANG': {
      const id = hangId()
      if (typeof b.an !== 'boolean') loi.push('an phải là true/false')
      return xong({ thaoTac: 'AN_HANG', hangId: id, an: b.an === true })
    }
    case 'DOI_THU_TU': {
      const id = hangId()
      if (b.huong !== 'LEN' && b.huong !== 'XUONG') loi.push('huong phải là LEN hoặc XUONG')
      return xong({ thaoTac: 'DOI_THU_TU', hangId: id, huong: b.huong === 'XUONG' ? 'XUONG' : 'LEN' })
    }
    case 'TINH_LAI': return xong({ thaoTac: 'TINH_LAI' })
    case 'CHOT': return xong({ thaoTac: 'CHOT' })
    case 'XOA': {
      const t = chuanChuHc(loi, 'Lý do xoá', b.lyDo, 1000, true)
      if (t !== null && t.length < 3) loi.push('Lý do xoá: tối thiểu 3 ký tự')
      return xong({ thaoTac: 'XOA', lyDo: t ?? '' })
    }
  }
  loi.push(`thaoTac phải là một trong: ${THAO_TAC_BANG.join(', ')}`)
  return { ok: false, loi }
}

/**
 * Quy tắc ô khi sửa (thuần; máy chủ gọi sau khi đọc dòng/ô hiện có).
 * - Dòng tổng: chỉ sửa cột không cộng dồn (số đơn vị); cột cộng dồn luôn là tổng các dòng đang hiện.
 * - Ô số tính (giaTriTinh có): sửa phải có lý do; giá trị = số tính → coi như bỏ sửa tay.
 * - Dòng tự nhập: giá trị tự do (null = trống), không cần lý do (nguồn số liệu ghi ở dòng).
 * Trả: { xoaSua: true } = về số tính; { giaTriSua, lyDo } = ghi số sửa; hoặc lỗi.
 */
export function quyTacSuaO(
  hang: { khoa: string | null; tuNhap: boolean },
  cot: ChiTieu,
  giaTriTinh: number | null,
  giaTri: number | null,
  lyDo: string | null,
): { loi: string } | { xoaSua: true } | { giaTriSua: number; lyDo: string | null } {
  if (hang.khoa === KHOA_TONG && congDonDuoc(cot)) return { loi: 'Dòng tổng của cột này là tổng các dòng đang hiện: sửa ở từng dòng' }
  if (hang.tuNhap) return giaTri === null ? { xoaSua: true } : { giaTriSua: giaTri, lyDo }
  if (giaTri === null || giaTri === giaTriTinh) return { xoaSua: true }
  if (!lyDo) return { loi: 'Sửa số hệ thống tính phải ghi lý do' }
  return { giaTriSua: giaTri, lyDo }
}

// ---------------------------------------------------------------------------------------------------------------------
// Dựng bảng hiển thị (trang, Excel)
// ---------------------------------------------------------------------------------------------------------------------

export type HangLuu = { id: string; khoa: string | null; nhan: string; thuTu: number; tuNhap: boolean; an: boolean; nguon: string | null }
export type OLuu = {
  hangId: string; cot: string; giaTriTinh: number | null; giaTriTinhLucSua: number | null; giaTriSua: number | null
  lyDo: string | null; suaBoi: string | null; suaLuc: string | null
}
export type OHienThi = {
  giaTri: number | null
  /** số hệ thống tính (null: dòng tự nhập / dòng tổng cộng dồn) */
  tinh: number | null
  /** 'TINH' số tính; 'SUA' số sửa tay; 'TU_NHAP' dòng tự nhập; 'CONG' tổng các dòng đang hiện */
  nguon: 'TINH' | 'SUA' | 'TU_NHAP' | 'CONG'
  /** Tính lại làm số tính khác số tính lúc sửa tay — vẫn giữ số sửa tay */
  xungDot: boolean
  /** số tính lúc sửa tay (khi xung đột) */
  tinhLucSua: number | null
  lyDo: string | null
  suaBoi: string | null
  suaLuc: string | null
}
export type DongHienThi = { hang: HangLuu; o: Record<ChiTieu, OHienThi> }

function oCua(o: OLuu | undefined, tuNhap: boolean): OHienThi {
  if (!o) return { giaTri: tuNhap ? null : 0, tinh: tuNhap ? null : 0, nguon: tuNhap ? 'TU_NHAP' : 'TINH', xungDot: false, tinhLucSua: null, lyDo: null, suaBoi: null, suaLuc: null }
  const sua = o.giaTriSua !== null
  const xungDot = sua && !tuNhap && o.giaTriTinh !== null && o.giaTriTinhLucSua !== o.giaTriTinh
  return {
    giaTri: sua ? o.giaTriSua : o.giaTriTinh,
    tinh: o.giaTriTinh,
    nguon: tuNhap ? 'TU_NHAP' : sua ? 'SUA' : 'TINH',
    xungDot, tinhLucSua: xungDot ? o.giaTriTinhLucSua : null,
    lyDo: o.lyDo, suaBoi: o.suaBoi, suaLuc: o.suaLuc,
  }
}

/**
 * Dựng bảng: dòng theo thứ tự (dòng tổng luôn cuối), giá trị hiển thị = số sửa tay nếu có, không thì số tính.
 * Dòng tổng: cột cộng dồn = tổng các dòng ĐANG HIỆN (gồm dòng tự nhập; ô trống tính 0); cột số đơn vị = ô của chính dòng tổng
 * (đếm không trùng trên toàn bộ giấy, sửa tay được).
 */
export function dungBang(hang: readonly HangLuu[], o: readonly OLuu[], cot: readonly ChiTieu[]): {
  dong: DongHienThi[]; tong: DongHienThi | null; soXungDot: number; soSuaTay: number
} {
  const theoHang = new Map<string, Map<string, OLuu>>()
  for (const x of o) {
    const m = theoHang.get(x.hangId) ?? new Map<string, OLuu>()
    m.set(x.cot, x)
    theoHang.set(x.hangId, m)
  }
  const dungDong = (h: HangLuu): DongHienThi => ({
    hang: h,
    o: Object.fromEntries(cot.map((c) => [c, oCua(theoHang.get(h.id)?.get(c), h.tuNhap)])) as Record<ChiTieu, OHienThi>,
  })
  const sx = [...hang].sort((a, b) => a.thuTu - b.thuTu || Number(a.id) - Number(b.id))
  const dong = sx.filter((h) => h.khoa !== KHOA_TONG).map(dungDong)
  const hTong = sx.find((h) => h.khoa === KHOA_TONG)
  let tong: DongHienThi | null = null
  if (hTong) {
    tong = dungDong(hTong)
    for (const c of cot) {
      if (!congDonDuoc(c)) continue
      let s = 0
      for (const d of dong) if (!d.hang.an) s += d.o[c].giaTri ?? 0
      tong.o[c] = { giaTri: s, tinh: null, nguon: 'CONG', xungDot: false, tinhLucSua: null, lyDo: null, suaBoi: null, suaLuc: null }
    }
  }
  let soXungDot = 0, soSuaTay = 0
  for (const d of [...dong, ...(tong ? [tong] : [])]) {
    for (const c of cot) {
      if (d.o[c].xungDot) soXungDot++
      if (d.o[c].nguon === 'SUA') soSuaTay++
    }
  }
  return { dong, tong, soXungDot, soSuaTay }
}

/** Thứ tự mới khi đổi chỗ một dòng lên/xuống (bỏ qua dòng tổng — luôn cuối). Trả các cặp [id, thuTu] cần ghi, rỗng nếu ở mép. */
export function doiThuTu(hang: readonly HangLuu[], id: string, huong: 'LEN' | 'XUONG'): [string, number][] {
  const sx = [...hang].filter((h) => h.khoa !== KHOA_TONG).sort((a, b) => a.thuTu - b.thuTu || Number(a.id) - Number(b.id))
  const i = sx.findIndex((h) => h.id === id)
  const j = huong === 'LEN' ? i - 1 : i + 1
  if (i < 0 || j < 0 || j >= sx.length) return []
  ;[sx[i], sx[j]] = [sx[j], sx[i]]
  // đánh lại 10, 20, 30… (thứ tự cũ có thể trùng sau nhân bản); chỉ trả dòng đổi
  const ra: [string, number][] = []
  sx.forEach((h, k) => { if (h.thuTu !== (k + 1) * 10) ra.push([h.id, (k + 1) * 10]) })
  return ra
}

export function tenMau(m: MauBang): string {
  return `${TEN_LOAI_GIAY[m.loai]} theo ${tenChieuHang(m.hang, m.loai).toLowerCase()}`
}

/** Danh mục cho form tạo bảng phía trình duyệt (component không import thư viện này). */
export function cauHinhBang() {
  return {
    loai: LOAI_GIAY.map((l) => [l, TEN_LOAI_GIAY[l]] as [string, string]),
    hang: Object.fromEntries(LOAI_GIAY.map((l) => [l, CHIEU_HANG.filter((c) => chieuHopLe(l, c)).map((c) => [c, tenChieuHang(c, l)] as [string, string])])),
    cot: CHI_TIEU.map((c) => [c, TEN_CHI_TIEU[c]] as [string, string]),
    cotMacDinh: [...COT_MAC_DINH] as string[],
  }
}
