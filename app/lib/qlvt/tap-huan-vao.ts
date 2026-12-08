// Tập huấn lái xe KDVT (VT-02): kiểm tra dữ liệu nhập từ giao diện/API — hàm thuần, không đọc CSDL.
// CSDL (migration 060) kiểm lại toàn bộ ràng buộc bằng CHECK/trigger; tầng này chỉ để báo lỗi rõ ràng, tiếng Việt,
// trước khi ghi. Thiết kế: docs/qlvt/QLVT_BUOC1_TAP_HUAN_THIET_KE.md.

import { parseNgay, isoNgay, type NgayISO } from '../form-thong-minh/ngay-lam-viec'
import { diemHopLe, kiemTraThongBaoKeHoach, kiemTraNhanDanhSach, TONG_GIO_HOC } from './tap-huan'

export type KetQuaVao<T> = { ok: true; v: T; canhBao: string[] } | { ok: false; loi: string[] }

/** Ngày sớm nhất Sở có thẩm quyền (NĐ 218/2026 hiệu lực 10/8/2026); khớp CHECK của QĐ, GCN. */
export const NGAY_HIEU_LUC_ND218 = '2026-08-10'
export const HINH_THUC_DOT = ['TRUC_TIEP', 'TRUC_TUYEN'] as const
export const CHUYEN_NGANH = ['CHUNG', 'HANG_HOA', 'HANH_KHACH'] as const
export const HINH_THUC_KIEM_TRA = ['GIAY_TU_LUAN', 'GIAY_TRAC_NGHIEM', 'MAY_TINH'] as const
export const TOI_DA_MOI_LAN = 500

type Doc = Record<string, unknown>

class GomLoi {
  loi: string[] = []
  them(s: string) { this.loi.push(s) }
}

/** Chuỗi: bỏ khoảng trắng đầu/cuối; rỗng → null. Kiểu khác chuỗi (trừ null/undefined) → lỗi. */
function chuoi(g: GomLoi, b: Doc, k: string, nhan: string, o: { batBuoc?: boolean; toiDa?: number } = {}): string | null {
  const x = b[k]
  if (x === undefined || x === null) { if (o.batBuoc) g.them(`Thiếu ${nhan}`); return null }
  if (typeof x !== 'string') { g.them(`${nhan} phải là chữ`); return null }
  const s = x.trim()
  if (!s) { if (o.batBuoc) g.them(`Thiếu ${nhan}`); return null }
  if (s.length > (o.toiDa ?? 500)) { g.them(`${nhan} quá dài (tối đa ${o.toiDa ?? 500} ký tự)`); return null }
  return s
}

function ngay(g: GomLoi, b: Doc, k: string, nhan: string, batBuoc = false): NgayISO | null {
  const x = b[k]
  if (x === undefined || x === null || (typeof x === 'string' && !x.trim())) { if (batBuoc) g.them(`Thiếu ${nhan}`); return null }
  if (typeof x !== 'string' || !/^\s*\d{4}-\d{2}-\d{2}\s*$/.test(x)) { g.them(`${nhan} phải dạng YYYY-MM-DD`); return null }
  const d = parseNgay(x.trim())
  if (!d || isoNgay(d) !== x.trim()) { g.them(`${nhan} không phải ngày có thật`); return null }
  return x.trim()
}

function so(g: GomLoi, b: Doc, k: string, nhan: string, o: { batBuoc?: boolean; min?: number; max?: number; nguyen?: boolean } = {}): number | null {
  const x = b[k]
  if (x === undefined || x === null || x === '') { if (o.batBuoc) g.them(`Thiếu ${nhan}`); return null }
  const n = typeof x === 'number' ? x : typeof x === 'string' && x.trim() ? Number(x.trim().replace(',', '.')) : NaN
  if (!Number.isFinite(n)) { g.them(`${nhan} phải là số`); return null }
  if (o.nguyen && !Number.isInteger(n)) { g.them(`${nhan} phải là số nguyên`); return null }
  if (o.min !== undefined && n < o.min) { g.them(`${nhan} không được nhỏ hơn ${o.min}`); return null }
  if (o.max !== undefined && n > o.max) { g.them(`${nhan} không được lớn hơn ${o.max}`); return null }
  return n
}

function mot<T extends string>(g: GomLoi, b: Doc, k: string, nhan: string, ds: readonly T[], macDinh: T): T {
  const x = b[k]
  if (x === undefined || x === null || x === '') return macDinh
  if (typeof x === 'string' && (ds as readonly string[]).includes(x)) return x as T
  g.them(`${nhan} không hợp lệ`)
  return macDinh
}

/** Số và ngày văn bản đi cặp (CHECK của CSDL): có số thì phải có ngày và ngược lại. */
function cap(g: GomLoi, b: Doc, kSo: string, kNgay: string, nhan: string): { so: string | null; ngay: NgayISO | null } {
  const s = chuoi(g, b, kSo, `số ${nhan}`, { toiDa: 100 })
  const n = ngay(g, b, kNgay, `ngày ${nhan}`)
  if ((s === null) !== (n === null) && !g.loi.some((l) => l.includes(nhan))) g.them(`Số và ngày ${nhan} phải nhập cùng nhau`)
  return { so: s, ngay: n }
}

/** Mã bản ghi do máy chủ sinh (UUID) — chặn chuỗi lạ trước khi vào SQL. */
export function maHopLe(x: unknown): x is string {
  return typeof x === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x)
}

function ma(g: GomLoi, b: Doc, k: string, nhan: string, batBuoc = false): string | null {
  const x = b[k]
  if (x === undefined || x === null || x === '') { if (batBuoc) g.them(`Thiếu ${nhan}`); return null }
  if (!maHopLe(x)) { g.them(`${nhan} không hợp lệ`); return null }
  return x
}

function dsMa(g: GomLoi, b: Doc, k: string, nhan: string): string[] {
  const x = b[k]
  if (!Array.isArray(x) || !x.length) { g.them(`Chọn ít nhất một ${nhan}`); return [] }
  if (x.length > TOI_DA_MOI_LAN) { g.them(`Tối đa ${TOI_DA_MOI_LAN} ${nhan} mỗi lần`); return [] }
  if (!x.every(maHopLe)) { g.them(`Danh sách ${nhan} không hợp lệ`); return [] }
  return [...new Set(x as string[])]
}

function ketThuc<T>(g: GomLoi, v: T, canhBao: string[] = []): KetQuaVao<T> {
  return g.loi.length ? { ok: false, loi: g.loi } : { ok: true, v, canhBao }
}

export type DotVao = {
  ten: string; ngayBatDau: NgayISO; ngayKetThuc: NgayISO; diaDiem: string | null; hinhThuc: (typeof HINH_THUC_DOT)[number]
  kinhPhiHocVien: number | null; soVbThongBao: string | null; ngayThongBao: NgayISO | null
  soQdToChuc: string | null; ngayQdToChuc: NgayISO | null; donViPhoiHop: string | null
  soVbDeNghi: string | null; ngayVbDeNghi: NgayISO | null; ngayBienBanTongKet: NgayISO | null
  noiLuuHoSo: string | null; ghiChu: string | null
}

export function kiemTraDotVao(b: Doc): KetQuaVao<DotVao> {
  const g = new GomLoi()
  const ten = chuoi(g, b, 'ten', 'tên đợt', { batBuoc: true, toiDa: 200 })
  const ngayBatDau = ngay(g, b, 'ngayBatDau', 'ngày bắt đầu', true)
  const ngayKetThuc = ngay(g, b, 'ngayKetThuc', 'ngày kết thúc', true)
  if (ngayBatDau && ngayKetThuc && ngayKetThuc < ngayBatDau) g.them('Ngày kết thúc phải từ ngày bắt đầu trở đi')
  const tb = cap(g, b, 'soVbThongBao', 'ngayThongBao', 'văn bản thông báo')
  const qd = cap(g, b, 'soQdToChuc', 'ngayQdToChuc', 'QĐ tổ chức')
  const dn = cap(g, b, 'soVbDeNghi', 'ngayVbDeNghi', 'văn bản đề nghị')
  const ngayBienBanTongKet = ngay(g, b, 'ngayBienBanTongKet', 'ngày biên bản tổng kết')
  if (ngayBienBanTongKet && ngayKetThuc && ngayBienBanTongKet < ngayKetThuc) g.them('Biên bản tổng kết không được trước ngày kết thúc đợt')
  const v: DotVao = {
    ten: ten ?? '', ngayBatDau: ngayBatDau ?? '', ngayKetThuc: ngayKetThuc ?? '',
    diaDiem: chuoi(g, b, 'diaDiem', 'địa điểm', { toiDa: 300 }),
    hinhThuc: mot(g, b, 'hinhThuc', 'Hình thức', HINH_THUC_DOT, 'TRUC_TIEP'),
    kinhPhiHocVien: so(g, b, 'kinhPhiHocVien', 'kinh phí/học viên', { min: 0, max: 1e12, nguyen: true }),
    soVbThongBao: tb.so, ngayThongBao: tb.ngay, soQdToChuc: qd.so, ngayQdToChuc: qd.ngay,
    donViPhoiHop: chuoi(g, b, 'donViPhoiHop', 'đơn vị phối hợp', { toiDa: 300 }),
    soVbDeNghi: dn.so, ngayVbDeNghi: dn.ngay, ngayBienBanTongKet,
    noiLuuHoSo: chuoi(g, b, 'noiLuuHoSo', 'nơi lưu hồ sơ', { toiDa: 300 }),
    ghiChu: chuoi(g, b, 'ghiChu', 'ghi chú', { toiDa: 2000 }),
  }
  const canhBao: string[] = []
  if (ngayBatDau && tb.ngay) {
    const k = kiemTraThongBaoKeHoach(ngayBatDau, tb.ngay)
    if (k && !k.dungHan) canhBao.push(`Thông báo kế hoạch muộn: hạn chậm nhất ${k.han} (trước 30 ngày, NĐ 218/2026 Đ4)`)
  }
  return ketThuc(g, v, canhBao)
}

export type LopVao = { ten: string; chuyenNganh: (typeof CHUYEN_NGANH)[number]; tongGioHoc: number; canBoTapHuan: string[]; thoiKhoaBieu: string | null }

export function kiemTraLopVao(b: Doc): KetQuaVao<LopVao> {
  const g = new GomLoi()
  const ten = chuoi(g, b, 'ten', 'tên lớp', { batBuoc: true, toiDa: 200 })
  const gio = so(g, b, 'tongGioHoc', 'tổng giờ học', { min: TONG_GIO_HOC, max: 200 })
  let canBo: string[] = []
  const cb = b.canBoTapHuan
  if (cb !== undefined && cb !== null) {
    if (!Array.isArray(cb) || cb.length > 50 || !cb.every((x) => typeof x === 'string' && x.trim().length <= 200)) g.them('Danh sách cán bộ tập huấn không hợp lệ')
    else canBo = (cb as string[]).map((x) => x.trim()).filter(Boolean)
  }
  return ketThuc(g, {
    ten: ten ?? '', chuyenNganh: mot(g, b, 'chuyenNganh', 'Chuyên ngành', CHUYEN_NGANH, 'CHUNG'),
    tongGioHoc: gio ?? TONG_GIO_HOC, canBoTapHuan: canBo,
    thoiKhoaBieu: chuoi(g, b, 'thoiKhoaBieu', 'thời khoá biểu', { toiDa: 4000 }),
  })
}

export type DangKyVao = { tenDonVi: string; soGiayPhepKd: string | null; ngayNhanDanhSach: NgayISO; ghiChu: string | null }

export function kiemTraDangKyVao(b: Doc, ngayBatDauDot: NgayISO): KetQuaVao<DangKyVao> {
  const g = new GomLoi()
  const tenDonVi = chuoi(g, b, 'tenDonVi', 'tên đơn vị', { batBuoc: true, toiDa: 300 })
  const ngayNhan = ngay(g, b, 'ngayNhanDanhSach', 'ngày nhận danh sách', true)
  const canhBao: string[] = []
  if (ngayNhan) {
    const k = kiemTraNhanDanhSach(ngayBatDauDot, ngayNhan)
    if (k && !k.dungHan) canhBao.push(`Nhận danh sách muộn: hạn ${k.han} (trước 20 ngày). Sở quyết định có nhận hay không`)
  }
  return ketThuc(g, {
    tenDonVi: tenDonVi ?? '', soGiayPhepKd: chuoi(g, b, 'soGiayPhepKd', 'số GPKD', { toiDa: 100 }),
    ngayNhanDanhSach: ngayNhan ?? '', ghiChu: chuoi(g, b, 'ghiChu', 'ghi chú', { toiDa: 2000 }),
  }, canhBao)
}

/** Số định danh: bỏ mọi khoảng trắng (khớp CSDL), 9 hoặc 12 chữ số. */
export function chuanSoDinhDanh(x: string): string {
  return x.replace(/\s+/g, '')
}

export type HocVienVao = {
  hoTen: string; ngaySinh: NgayISO | null; diaChiThuongTru: string | null; soDinhDanh: string | null
  lopId: string | null; dangKyId: string | null; soGioDu: number | null; ghiChu: string | null
}

export function kiemTraHocVienVao(b: Doc): KetQuaVao<HocVienVao> {
  const g = new GomLoi()
  const hoTen = chuoi(g, b, 'hoTen', 'họ tên', { batBuoc: true, toiDa: 200 })
  const ngaySinh = ngay(g, b, 'ngaySinh', 'ngày sinh')
  let soDinhDanh: string | null = null
  const sd = b.soDinhDanh
  if (sd !== undefined && sd !== null && sd !== '') {
    if (typeof sd !== 'string' || !/^([0-9]{9}|[0-9]{12})$/.test(chuanSoDinhDanh(sd))) g.them('Số định danh phải gồm 9 hoặc 12 chữ số')
    else soDinhDanh = chuanSoDinhDanh(sd)
  }
  return ketThuc(g, {
    hoTen: hoTen ?? '', ngaySinh, soDinhDanh,
    diaChiThuongTru: chuoi(g, b, 'diaChiThuongTru', 'địa chỉ thường trú', { toiDa: 300 }),
    lopId: ma(g, b, 'lopId', 'lớp'), dangKyId: ma(g, b, 'dangKyId', 'đơn vị đăng ký'),
    soGioDu: so(g, b, 'soGioDu', 'số giờ dự', { min: 0, max: 200 }),
    ghiChu: chuoi(g, b, 'ghiChu', 'ghi chú', { toiDa: 2000 }),
  })
}

export type KetQuaKtVao = { hocVienId: string; ngayKiemTra: NgayISO; diem: number; hinhThuc: (typeof HINH_THUC_KIEM_TRA)[number] }

export function kiemTraKetQuaVao(b: Doc): KetQuaVao<KetQuaKtVao> {
  const g = new GomLoi()
  const hocVienId = ma(g, b, 'hocVienId', 'học viên', true)
  const ngayKiemTra = ngay(g, b, 'ngayKiemTra', 'ngày kiểm tra', true)
  const diem = so(g, b, 'diem', 'điểm', { batBuoc: true, min: 0, max: 10 })
  if (diem !== null && !diemHopLe(diem)) g.them('Điểm tối đa 2 chữ số thập phân')
  return ketThuc(g, {
    hocVienId: hocVienId ?? '', ngayKiemTra: ngayKiemTra ?? '', diem: diem ?? 0,
    hinhThuc: mot(g, b, 'hinhThuc', 'Hình thức kiểm tra', HINH_THUC_KIEM_TRA, 'GIAY_TU_LUAN'),
  })
}

export type QdVao = { soQd: string; ngayQd: NgayISO; nguoiKy: string | null; ketQuaIds: string[] }

export function kiemTraQdVao(b: Doc): KetQuaVao<QdVao> {
  const g = new GomLoi()
  const soQd = chuoi(g, b, 'soQd', 'số QĐ công nhận', { batBuoc: true, toiDa: 100 })
  const ngayQd = ngay(g, b, 'ngayQd', 'ngày QĐ', true)
  if (ngayQd && ngayQd < NGAY_HIEU_LUC_ND218) g.them('Ngày QĐ không được trước 10/8/2026 (NĐ 218/2026 có hiệu lực)')
  return ketThuc(g, {
    soQd: soQd ?? '', ngayQd: ngayQd ?? '', nguoiKy: chuoi(g, b, 'nguoiKy', 'người ký', { toiDa: 200 }),
    ketQuaIds: dsMa(g, b, 'ketQuaIds', 'kết quả'),
  })
}

export type GcnVao = { ngayCap: NgayISO; nguoiKy: string | null; ketQuaIds: string[] }

export function kiemTraGcnVao(b: Doc): KetQuaVao<GcnVao> {
  const g = new GomLoi()
  const ngayCap = ngay(g, b, 'ngayCap', 'ngày cấp', true)
  if (ngayCap && ngayCap < NGAY_HIEU_LUC_ND218) g.them('Ngày cấp không được trước 10/8/2026')
  return ketThuc(g, {
    ngayCap: ngayCap ?? '', nguoiKy: chuoi(g, b, 'nguoiKy', 'người ký', { toiDa: 200 }),
    ketQuaIds: dsMa(g, b, 'ketQuaIds', 'kết quả'),
  })
}

/** Trạng thái đợt SUY RA từ dữ liệu (nguyên tắc trạng thái động), không lưu cờ. */
export type TrangThaiDot = 'KE_HOACH' | 'DA_CO_QD_TO_CHUC' | 'DANG_HOC' | 'DA_KET_THUC' | 'DA_CONG_NHAN'
export function trangThaiDot(d: { ngayBatDau: NgayISO; ngayKetThuc: NgayISO; soQdToChuc: string | null; soQdCongNhan: number }, homNay: NgayISO): TrangThaiDot {
  if (d.soQdCongNhan > 0) return 'DA_CONG_NHAN'
  if (homNay > d.ngayKetThuc) return 'DA_KET_THUC'
  if (homNay >= d.ngayBatDau) return 'DANG_HOC'
  return d.soQdToChuc ? 'DA_CO_QD_TO_CHUC' : 'KE_HOACH'
}
export const NHAN_TRANG_THAI_DOT: Record<TrangThaiDot, string> = {
  KE_HOACH: 'Kế hoạch', DA_CO_QD_TO_CHUC: 'Đã có QĐ tổ chức', DANG_HOC: 'Đang học', DA_KET_THUC: 'Đã kết thúc', DA_CONG_NHAN: 'Đã công nhận kết quả',
}
