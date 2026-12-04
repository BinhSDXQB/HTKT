/**
 * VT-08a (03/12/2026): HIỆU CHỈNH TỪNG GIẤY QLVT — lãnh đạo Phòng QLVT sửa trường, loại khỏi thống kê, bổ sung giấy QLVT
 * thiếu, ghi chú. Ảnh chụp QLVT (qlvt_ds_giay) bất biến; hiệu chỉnh gắn với giấy bằng khoá nhận diện (SQL qlvt_khoa_giay)
 * và được áp lúc đọc. Trạng thái (đang áp / đã khớp / xung đột / không tìm thấy) suy ra động ở đây, không lưu.
 * Người dùng chốt 03/12/2026: QLVT đổi khác giá trị đã sửa → GIỮ của lãnh đạo phòng, báo xung đột.
 * Hàm thuần (không đụng CSDL) để kiểm thử bằng node:test. Thiết kế: docs/qlvt/VT08_BANG_LAM_VIEC_THIET_KE.md.
 */
import { LOAI_DON_VI, KHU_VUC, MA_PHU_HIEU, LINH_VUC_QT, TEN_LOAI, TEN_KHU_VUC } from './tong-hop-don-vi'
import { LOAI_GIAY, chuanChu, ngayVn, luaChonMa, type LoaiGiay } from './danh-sach'
import { ngayHopLe } from './dong-bo'

export const KIEU_HC = ['SUA', 'LOAI', 'BO_SUNG', 'GHI_CHU'] as const
export type KieuHc = (typeof KIEU_HC)[number]
export const TEN_KIEU_HC: Record<KieuHc, string> = {
  SUA: 'Sửa thông tin', LOAI: 'Loại khỏi thống kê', BO_SUNG: 'Bổ sung giấy QLVT thiếu', GHI_CHU: 'Ghi chú',
}

export const LY_DO_MA = ['TRUNG', 'QUA_HAN', 'CAP_SAI', 'THIEU_TREN_QLVT', 'SAI_THONG_TIN', 'KHAC'] as const
export type LyDoMa = (typeof LY_DO_MA)[number]
export const TEN_LY_DO: Record<LyDoMa, string> = {
  TRUNG: 'Trùng (giấy cũ chưa thu hồi khi cấp lại)',
  QUA_HAN: 'Đã quá hạn nhưng QLVT còn ghi hiệu lực',
  CAP_SAI: 'Cấp sai / đã thu hồi',
  THIEU_TREN_QLVT: 'QLVT thiếu giấy này',
  SAI_THONG_TIN: 'Thông tin trên QLVT sai / thiếu',
  KHAC: 'Khác',
}
/** Lý do hợp lệ theo kiểu (lý do mặc định là phần tử đầu). */
export const LY_DO_THEO_KIEU: Record<KieuHc, readonly LyDoMa[]> = {
  SUA: ['SAI_THONG_TIN', 'KHAC'],
  LOAI: ['TRUNG', 'QUA_HAN', 'CAP_SAI', 'KHAC'],
  BO_SUNG: ['THIEU_TREN_QLVT'],
  GHI_CHU: ['KHAC'],
}

/** Trường được sửa (khoá nhận diện — số giấy, biển số, mã loại/lĩnh vực, MST — KHÔNG sửa: sửa khoá = loại + bổ sung). */
export const TRUONG_SUA = ['tenDonVi', 'loaiDonVi', 'khuVuc', 'ngayCap', 'ngayHetHan'] as const
export type TruongSua = (typeof TRUONG_SUA)[number]
export const TEN_TRUONG: Record<TruongSua, string> = {
  tenDonVi: 'Tên đơn vị', loaiDonVi: 'Loại đơn vị', khuVuc: 'Khu vực', ngayCap: 'Ngày cấp', ngayHetHan: 'Ngày hết hạn',
}
/** Trường của giấy bổ sung (không có MST: không nhập mã số cá nhân/hộ kinh doanh mới). */
export const TRUONG_BO_SUNG = ['soGiay', 'bienSo', 'tenDonVi', 'loaiDonVi', 'khuVuc', 'maLoai', 'ngayCap', 'ngayHetHan',
  'mauPhuHieu', 'capLanThu', 'loaiHinh', 'cuaKhau', 'hanNgach'] as const
type TruongBoSung = (typeof TRUONG_BO_SUNG)[number]
const DAI_BO_SUNG: Record<string, number> = {
  soGiay: 100, bienSo: 100, tenDonVi: 300, mauPhuHieu: 100, capLanThu: 20, loaiHinh: 300, cuaKhau: 300, hanNgach: 200,
}
/** Trường so sánh khi giấy bổ sung đã xuất hiện trên QLVT (khớp / xung đột). */
export const TRUONG_SO_SANH_BO_SUNG = ['tenDonVi', 'loaiDonVi', 'khuVuc', 'ngayCap', 'ngayHetHan'] as const

/**
 * Chữ tự do có chứa dãy số dạng CMND (9 số) / CCCD (12 số) — kể cả có khoảng trắng, dấu chấm, gạch ngang xen giữa.
 * Không tính dấu "/" là phân cách (để "số 12/2026/QĐ-SXD ngày 01/12/2026" không bị bắt nhầm). Chặn để không đưa số giấy
 * tờ cá nhân vào CSDL qua ô lý do / ghi chú / căn cứ / tên đơn vị.
 */
export function coSoGiayToCaNhan(s: string): boolean {
  // Dấu phân cách giữa các chữ số: khoảng trắng . - _ (Codex VT-08 #13). KHÔNG nối qua "/": số văn bản/số giấy kiểu
  // "123/2024/QĐ-UBND" sẽ thành dãy dài báo nhầm.
  for (const m of s.matchAll(/[0-9](?:[ ._\-]?[0-9])*/g)) {
    const n = m[0].replace(/[^0-9]/g, '').length
    if (n === 9 || n === 12) return true
  }
  return false
}

type Loi = string[]
/** Chữ tự do: chuẩn hoá, độ dài, bắt buộc, chặn dãy số dạng CMND/CCCD. Lỗi đẩy vào `loi`, trả null. */
export function chuanChuHc(loi: Loi, ten: string, v: unknown, max: number, batBuoc: boolean): string | null {
  return chu(loi, ten, v, max, batBuoc)
}
function chu(loi: Loi, ten: string, v: unknown, max: number, batBuoc: boolean, kiemCaNhan = true): string | null {
  const t = chuanChu(v === undefined ? null : v, max)
  if (t === undefined) { loi.push(`${ten}: phải là chữ, tối đa ${max} ký tự`); return null }
  if (t === null) { if (batBuoc) loi.push(`${ten}: bắt buộc`); return null }
  if (kiemCaNhan && coSoGiayToCaNhan(t)) { loi.push(`${ten}: có dãy số dạng CMND/CCCD — không nhập số giấy tờ cá nhân`); return null }
  return t
}
function ngay(loi: Loi, ten: string, v: unknown, batBuoc: boolean): string | null {
  if (v === null || v === undefined || v === '') { if (batBuoc) loi.push(`${ten}: bắt buộc`); return null }
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v) || !ngayHopLe(v) || v < '1990-01-01' || v > '2100-12-31') {
    loi.push(`${ten}: ngày không hợp lệ (YYYY-MM-DD, 1990–2100)`); return null
  }
  return v
}
function trongDs(loi: Loi, ten: string, v: unknown, ds: readonly string[], batBuoc: boolean): string | null {
  if (v === null || v === undefined || v === '') { if (batBuoc) loi.push(`${ten}: bắt buộc`); return null }
  if (typeof v !== 'string' || !ds.includes(v)) { loi.push(`${ten}: giá trị không hợp lệ`); return null }
  return v
}
const laDoiTuong = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Giá trị một trường của giấy về dạng so sánh (chuỗi đã cắt khoảng trắng, ngày YYYY-MM-DD; rỗng → null). */
export function giaTriSo(v: unknown): string | null {
  if (v === null || v === undefined) return null
  if (v instanceof Date) return v.toISOString().slice(0, 10)
  const s = String(v).trim()
  return s === '' ? null : s
}

/** Kiểm một giá trị mới của trường được sửa. */
export function kiemGiaTriTruong(loi: Loi, f: TruongSua, v: unknown): string | null {
  switch (f) {
    case 'tenDonVi': return chu(loi, TEN_TRUONG[f], v, 300, true)
    case 'loaiDonVi': return trongDs(loi, TEN_TRUONG[f], v, LOAI_DON_VI, true)
    case 'khuVuc': return trongDs(loi, TEN_TRUONG[f], v, KHU_VUC, true)
    case 'ngayCap': case 'ngayHetHan': return ngay(loi, TEN_TRUONG[f], v, true)
  }
}

export type HcVao = {
  kieu: KieuHc
  loai: LoaiGiay
  lyDoMa: LyDoMa
  lyDo: string
  canCu: string | null
  /** SUA/LOAI/GHI_CHU: giấy được chọn trong lần đang công bố. */
  lanId: string | null
  stt: number | null
  /** SUA: giá trị mới (chỉ trường đổi). */
  moi: Partial<Record<TruongSua, string>> | null
  /** LOAI: chỉ loại bản sao cùng khoá (giữ dòng đầu). */
  loaiBanSao: boolean
  /** BO_SUNG: giấy bổ sung. */
  giay: Partial<Record<TruongBoSung, string | null>> | null
}

/** Kiểm yêu cầu tạo hiệu chỉnh (không ném lỗi với JSON bất kỳ). */
export function kiemTraHcMoi(raw: unknown): { ok: true; hc: HcVao } | { ok: false; loi: string[] } {
  const loi: Loi = []
  if (!laDoiTuong(raw)) return { ok: false, loi: ['Yêu cầu phải là đối tượng JSON'] }
  const kieu = trongDs(loi, 'Kiểu hiệu chỉnh', raw.kieu, KIEU_HC, true) as KieuHc | null
  const loai = trongDs(loi, 'Loại giấy', raw.loai, LOAI_GIAY, true) as LoaiGiay | null
  if (!kieu || !loai) return { ok: false, loi }
  const lyDoMa = (raw.lyDoMa === undefined || raw.lyDoMa === null || raw.lyDoMa === ''
    ? LY_DO_THEO_KIEU[kieu][0]
    : trongDs(loi, 'Lý do', raw.lyDoMa, LY_DO_THEO_KIEU[kieu], true)) as LyDoMa | null
  const lyDo = chu(loi, kieu === 'GHI_CHU' ? 'Nội dung ghi chú' : 'Diễn giải lý do', raw.lyDo, 1000, true)
  if (lyDo !== null && lyDo.length < 5) loi.push('Diễn giải lý do: tối thiểu 5 ký tự')
  const canCu = chu(loi, 'Căn cứ', raw.canCu, 300, kieu === 'BO_SUNG')
  const hc: HcVao = { kieu, loai, lyDoMa: lyDoMa ?? LY_DO_THEO_KIEU[kieu][0], lyDo: lyDo ?? '', canCu, lanId: null, stt: null, moi: null, loaiBanSao: false, giay: null }

  if (kieu !== 'BO_SUNG') {
    if (typeof raw.lanId !== 'string' || !/^[1-9][0-9]{0,17}$/.test(raw.lanId)) loi.push('Thiếu lần đồng bộ (lanId)')
    else hc.lanId = raw.lanId
    if (typeof raw.stt !== 'number' || !Number.isInteger(raw.stt) || raw.stt < 1 || raw.stt > 1_000_000) loi.push('Thiếu số thứ tự giấy (stt)')
    else hc.stt = raw.stt
  }
  if (kieu === 'SUA') {
    if (!laDoiTuong(raw.moi)) loi.push('Sửa: thiếu giá trị mới')
    else {
      const moi: Partial<Record<TruongSua, string>> = {}
      for (const [k, v] of Object.entries(raw.moi)) {
        if (!(TRUONG_SUA as readonly string[]).includes(k)) { loi.push(`Trường "${k}" không được sửa`); continue }
        const g = kiemGiaTriTruong(loi, k as TruongSua, v)
        if (g !== null) moi[k as TruongSua] = g
      }
      if (!Object.keys(moi).length && !loi.length) loi.push('Sửa: chưa nhập trường nào')
      hc.moi = moi
    }
  }
  if (kieu === 'LOAI') {
    if (raw.loaiBanSao !== undefined && typeof raw.loaiBanSao !== 'boolean') loi.push('loaiBanSao phải là true/false')
    hc.loaiBanSao = raw.loaiBanSao === true
  }
  if (kieu === 'BO_SUNG') {
    if (!laDoiTuong(raw.giay)) loi.push('Bổ sung: thiếu thông tin giấy')
    else hc.giay = kiemGiayBoSung(loi, loai, raw.giay)
  }
  return loi.length ? { ok: false, loi: loi.slice(0, 30) } : { ok: true, hc }
}

/** Kiểm giấy bổ sung theo loại: PH/LV cần biển số; PH/QT/LV cần mã loại/lĩnh vực; cần số giấy, hoặc biển số + ngày cấp. */
export function kiemGiayBoSung(loi: Loi, loai: LoaiGiay, g: Record<string, unknown>): Partial<Record<TruongBoSung, string | null>> {
  for (const k of Object.keys(g)) {
    if (!(TRUONG_BO_SUNG as readonly string[]).includes(k)) loi.push(`Giấy bổ sung: trường "${k}" không nhận (không nhập mã số thuế/CCCD)`)
  }
  const ra: Partial<Record<TruongBoSung, string | null>> = {}
  const dat = (k: TruongBoSung, v: string | null) => { if (v !== null) ra[k] = v }
  // Số giấy, biển số: không áp kiểm CMND/CCCD (số giấy phép có thể dài) — nhưng không nhận chuỗi CHỈ gồm 9/12 chữ số.
  const so = chu(loi, 'Số giấy', g.soGiay, DAI_BO_SUNG.soGiay, false, false)
  if (so !== null && /^[0-9 .\-]+$/.test(so) && coSoGiayToCaNhan(so)) loi.push('Số giấy: dạng CMND/CCCD — không nhận')
  else dat('soGiay', so)
  const bien = chu(loi, 'Biển số', g.bienSo, DAI_BO_SUNG.bienSo, loai === 'PH' || loai === 'LV', false)
  if (bien !== null && loai !== 'GPKD') dat('bienSo', bien)
  else if (bien !== null) loi.push('GPKD không có biển số')
  dat('tenDonVi', chu(loi, 'Tên đơn vị', g.tenDonVi, DAI_BO_SUNG.tenDonVi, true))
  dat('loaiDonVi', trongDs(loi, 'Loại đơn vị', g.loaiDonVi, LOAI_DON_VI, true))
  dat('khuVuc', trongDs(loi, 'Khu vực', g.khuVuc, KHU_VUC, true))
  if (loai === 'PH') dat('maLoai', trongDs(loi, 'Loại phù hiệu', g.maLoai, MA_PHU_HIEU, true))
  else if (loai === 'QT' || loai === 'LV') dat('maLoai', trongDs(loi, 'Lĩnh vực', g.maLoai, LINH_VUC_QT, true))
  else if (g.maLoai !== undefined && g.maLoai !== null && g.maLoai !== '') loi.push('GPKD không có mã loại')
  const nc = ngay(loi, 'Ngày cấp', g.ngayCap, false)
  dat('ngayCap', nc)
  const nh = ngay(loi, 'Ngày hết hạn', g.ngayHetHan, false)
  dat('ngayHetHan', nh)
  if (nc && nh && nh < nc) loi.push('Ngày hết hạn trước ngày cấp')
  for (const k of ['mauPhuHieu', 'capLanThu', 'loaiHinh', 'cuaKhau', 'hanNgach'] as const) dat(k, chu(loi, k, g[k], DAI_BO_SUNG[k], false))
  if (so === null && loai === 'GPKD') loi.push('GPKD bổ sung phải có số giấy phép')
  if (so === null && loai !== 'GPKD' && (bien === null || nc === null)) loi.push('Giấy bổ sung cần số giấy, hoặc biển số + ngày cấp')
  return ra
}

// ---------------------------------------------------------------------------------------------------------------------
// Trạng thái (suy ra động khi đọc)
// ---------------------------------------------------------------------------------------------------------------------

export type TrangThaiHc = 'DANG_AP' | 'DA_KHOP' | 'XUNG_DOT' | 'KHONG_TIM_THAY' | 'MO_HO'
export const TEN_TRANG_THAI: Record<TrangThaiHc, string> = {
  DANG_AP: 'Đang áp', DA_KHOP: 'QLVT đã khớp', XUNG_DOT: 'Xung đột (đang giữ số của lãnh đạo phòng)', KHONG_TIM_THAY: 'Giấy không còn trên QLVT',
  MO_HO: 'Khớp nhiều giấy khác nhau (KHÔNG áp)',
}
/** Thứ tự cần xem: vấn đề trước. */
export const THU_TU_TRANG_THAI: readonly TrangThaiHc[] = ['XUNG_DOT', 'MO_HO', 'KHONG_TIM_THAY', 'DA_KHOP', 'DANG_AP']
/** Một trường của hiệu chỉnh SUA: goc = giá trị QLVT lúc sửa (hoặc lúc "giữ của tôi"), moi = giá trị sửa. */
export type TruongHc = Partial<Record<TruongSua, { goc: string | null; moi: string }>>
export type HcSoSanh = {
  kieu: KieuHc
  truong: TruongHc | null
  giay: Record<string, string | null> | null
  gocQlvt: Record<string, string | null> | null
  loaiBanSao: boolean
}
export type KetQuaTrangThai = {
  trangThai: TrangThaiHc
  /** Khoá khớp từ 2 giấy trở lên trong lần đang xét. */
  moHo: boolean
  /** Các trường QLVT đã đổi sang giá trị thứ ba (SUA) / khác giấy bổ sung (BO_SUNG). */
  truongXungDot: string[]
}

/**
 * Các giấy cùng khoá có giống hệt nhau không (bản sao). Dòng từ máy chủ có `vanTay` (md5 mọi trường nghiệp vụ, tính trong
 * SQL như sqlNguon); không có thì so mọi trường trừ stt/khoa/loai.
 */
export function giongHetNhau(khop: readonly Record<string, unknown>[]): boolean {
  if (khop.length < 2) return true
  const vt = (d: Record<string, unknown>) => typeof d.vanTay === 'string'
    ? d.vanTay
    : JSON.stringify(Object.keys(d).filter((k) => !['stt', 'khoa', 'loai', 'vanTay'].includes(k)).sort().map((k) => [k, giaTriSo(d[k])]))
  const a = vt(khop[0])
  return khop.every((d) => vt(d) === a)
}

/**
 * Trạng thái của một hiệu chỉnh CÒN HIỆU LỰC so với các giấy cùng khoá trong lần đang công bố (`khop`, đã lấy giá trị
 * QLVT gốc, chưa áp hiệu chỉnh; GPKD bổ sung: mọi giấy cùng số giấy).
 * - Khoá khớp ≥ 2 giấy KHÁC nhau → MO_HO: KHÔNG áp (sqlNguon cũng không áp), lãnh đạo phòng xem rồi đóng (Codex VT-08 #2).
 * - LOAI mà giấy không còn trên QLVT → KHONG_TIM_THAY (có thể QLVT đổi số/biển số: cần người xem, không tự coi là khớp — #3).
 */
export function trangThaiHc(hc: HcSoSanh, khop: readonly Record<string, unknown>[]): KetQuaTrangThai {
  const moHo = khop.length > 1
  const r = (trangThai: TrangThaiHc, truongXungDot: string[] = []): KetQuaTrangThai => ({ trangThai, moHo, truongXungDot })
  const d = khop[0]
  if (hc.kieu === 'GHI_CHU') return r(d ? 'DANG_AP' : 'KHONG_TIM_THAY')
  if (moHo && !giongHetNhau(khop)) return r('MO_HO')
  switch (hc.kieu) {
    case 'LOAI':
      if (!d) return r('KHONG_TIM_THAY')
      // loại bản sao mà nay chỉ còn 1 dòng → QLVT đã khớp
      return r(hc.loaiBanSao && !moHo ? 'DA_KHOP' : 'DANG_AP')
    case 'SUA': {
      if (!d) return r('KHONG_TIM_THAY')
      const xd: string[] = []
      let conAp = false
      for (const [f, v] of Object.entries(hc.truong ?? {})) {
        if (!v) continue
        const hienTai = giaTriSo(d[f])
        if (hienTai === giaTriSo(v.moi)) continue
        if (hienTai === giaTriSo(v.goc)) conAp = true
        else xd.push(f)
      }
      // ngày sửa ghép với ngày QLVT hiện tại bị ngược (QLVT đổi ngày kia) → không áp phần ngày (sqlNguon), báo xung đột
      if (loiThuTuNgay(hc.truong ?? {}, d)) {
        for (const f of ['ngayCap', 'ngayHetHan'] as const) if (hc.truong?.[f] && !xd.includes(f)) xd.push(f)
      }
      return xd.length ? r('XUNG_DOT', xd) : r(conAp ? 'DANG_AP' : 'DA_KHOP')
    }
    case 'BO_SUNG': {
      if (!d) return r('DANG_AP')
      const g = hc.giay ?? {}
      const truong = TRUONG_SO_SANH_BO_SUNG.filter((f) => f in g)
      const khac = truong.filter((f) => giaTriSo(d[f]) !== giaTriSo(g[f]))
      if (!khac.length) return r('DA_KHOP')
      // đã "giữ của tôi" khi QLVT đang có đúng các giá trị này → không báo lại
      if (hc.gocQlvt && khac.every((f) => giaTriSo(d[f]) === giaTriSo(hc.gocQlvt![f]))) return r('DANG_AP')
      return r('XUNG_DOT', khac)
    }
  }
}

/**
 * "Giữ của tôi" khi xung đột: ghi nhận giá trị QLVT hiện tại làm mốc mới (SUA: goc của trường xung đột; BO_SUNG: gocQlvt),
 * để lần sau chỉ báo lại khi QLVT đổi tiếp. Trả null nếu không có gì để ghi nhận.
 */
export function mocGiuCuaToi(hc: HcSoSanh, d: Record<string, unknown> | undefined): { truong?: TruongHc; gocQlvt?: Record<string, string | null> } | null {
  if (!d) return null
  const kq = trangThaiHc(hc, [d])
  if (kq.trangThai !== 'XUNG_DOT') return null
  if (hc.kieu === 'SUA') {
    const truong: TruongHc = structuredClone(hc.truong ?? {})
    for (const f of kq.truongXungDot) truong[f as TruongSua]!.goc = giaTriSo(d[f])
    return { truong }
  }
  if (hc.kieu === 'BO_SUNG') {
    return { gocQlvt: Object.fromEntries(TRUONG_SO_SANH_BO_SUNG.map((f) => [f, giaTriSo(d[f])])) }
  }
  return null
}

/**
 * Ngày hết hạn sau khi áp (giá trị sửa, không có thì giá trị QLVT) phải ≥ ngày cấp (Codex VT-08 #13). Trả thông điệp lỗi hoặc null.
 */
export function loiThuTuNgay(truong: TruongHc, d: Record<string, unknown>): string | null {
  const cap = truong.ngayCap?.moi ?? giaTriSo(d.ngayCap)
  const het = truong.ngayHetHan?.moi ?? giaTriSo(d.ngayHetHan)
  return cap && het && het < cap ? `Ngày hết hạn (${ngayVn(het)}) trước ngày cấp (${ngayVn(cap)}) sau khi sửa` : null
}

/** Dựng "truong" của hiệu chỉnh SUA từ giấy QLVT + giá trị mới; bỏ trường không đổi. */
export function dungTruongSua(d: Record<string, unknown>, moi: Partial<Record<TruongSua, string>>): TruongHc {
  const t: TruongHc = {}
  for (const f of TRUONG_SUA) {
    const v = moi[f]
    if (v === undefined) continue
    const goc = giaTriSo(d[f])
    if (goc === giaTriSo(v)) continue
    t[f] = { goc, moi: v }
  }
  return t
}

/** Hiển thị giá trị một trường hiệu chỉnh (mã → tên, ngày → dd/mm/yyyy). */
export function hienGiaTri(f: string, v: string | null | undefined): string {
  if (v === null || v === undefined || v === '') return '(trống)'
  if (f === 'ngayCap' || f === 'ngayHetHan') return ngayVn(v)
  if (f === 'loaiDonVi') return TEN_LOAI[v as keyof typeof TEN_LOAI] ?? v
  if (f === 'khuVuc') return TEN_KHU_VUC[v] ?? v
  return v
}

// ---------------------------------------------------------------------------------------------------------------------
// Cập nhật hiệu chỉnh
// ---------------------------------------------------------------------------------------------------------------------

export type ThaoTacHc =
  | { thaoTac: 'DONG'; lyDoDong: string }
  | { thaoTac: 'GIU_CUA_TOI' }
  | { thaoTac: 'SUA_LAI'; moi?: Partial<Record<TruongSua, string>>; giay?: Record<string, unknown>; lyDo?: string; lyDoMa?: string; canCu?: string | null }

/** Kiểm body cập nhật hiệu chỉnh (thuần, không ném với JSON bất kỳ). */
export function kiemThaoTac(b: Record<string, unknown>): { ok: true; phienBan: number; tt: ThaoTacHc } | { ok: false; loi: string[] } {
  const loi: string[] = []
  const pb = b.phienBan
  if (typeof pb !== 'number' || !Number.isInteger(pb) || pb < 1) loi.push('Thiếu phiên bản (phienBan)')
  if (b.thaoTac === 'DONG') {
    const t = chu(loi, 'Lý do đóng', b.lyDoDong, 1000, true)
    if (t !== null && t.length < 3) loi.push('Lý do đóng: tối thiểu 3 ký tự')
    return loi.length ? { ok: false, loi } : { ok: true, phienBan: pb as number, tt: { thaoTac: 'DONG', lyDoDong: t! } }
  }
  if (b.thaoTac === 'GIU_CUA_TOI') return loi.length ? { ok: false, loi } : { ok: true, phienBan: pb as number, tt: { thaoTac: 'GIU_CUA_TOI' } }
  if (b.thaoTac === 'SUA_LAI') {
    const tt: ThaoTacHc = { thaoTac: 'SUA_LAI' }
    if (b.lyDo !== undefined) {
      const t = chu(loi, 'Diễn giải lý do', b.lyDo, 1000, true)
      if (t !== null && t.length < 5) loi.push('Diễn giải lý do: tối thiểu 5 ký tự')
      if (t !== null) tt.lyDo = t
    }
    if (b.canCu !== undefined) tt.canCu = chu(loi, 'Căn cứ', b.canCu, 300, false)
    if (b.lyDoMa !== undefined) {
      if (typeof b.lyDoMa !== 'string') loi.push('Lý do không hợp lệ')
      else tt.lyDoMa = b.lyDoMa
    }
    if (b.moi !== undefined) {
      if (typeof b.moi !== 'object' || b.moi === null || Array.isArray(b.moi)) loi.push('Giá trị mới phải là đối tượng')
      else {
        const moi: Partial<Record<TruongSua, string>> = {}
        for (const [k, v] of Object.entries(b.moi)) {
          if (!(TRUONG_SUA as readonly string[]).includes(k)) { loi.push(`Trường "${k}" không được sửa`); continue }
          const g = kiemGiaTriTruong(loi, k as TruongSua, v)
          if (g !== null) moi[k as TruongSua] = g
        }
        tt.moi = moi
      }
    }
    if (b.giay !== undefined) {
      if (typeof b.giay !== 'object' || b.giay === null || Array.isArray(b.giay)) loi.push('Giấy bổ sung phải là đối tượng')
      else tt.giay = b.giay as Record<string, unknown>
    }
    return loi.length ? { ok: false, loi } : { ok: true, phienBan: pb as number, tt }
  }
  loi.push('thaoTac phải là DONG, GIU_CUA_TOI hoặc SUA_LAI')
  return { ok: false, loi }
}

/** Danh mục nhãn cho nút hiệu chỉnh phía trình duyệt (component không import thư viện này vì kéo node:crypto). */
export function cauHinhHc() {
  return {
    loaiDonVi: LOAI_DON_VI.map((x) => [x, TEN_LOAI[x]] as [string, string]),
    khuVuc: KHU_VUC.map((x) => [x, TEN_KHU_VUC[x]] as [string, string]),
    ma: Object.fromEntries((['PH', 'QT', 'LV'] as const).map((l) => [l, luaChonMa(l).map((m) => [m.ma, m.ten] as [string, string])])),
    lyDoLoai: LY_DO_THEO_KIEU.LOAI.map((x) => [x, TEN_LY_DO[x]] as [string, string]),
    truong: TRUONG_SUA.map((f) => [f, TEN_TRUONG[f]] as [string, string]),
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// VT-08b: loại hàng loạt (giấy đã quá hạn nhưng QLVT còn ghi hiệu lực; bản sao trùng cùng khoá)
// ---------------------------------------------------------------------------------------------------------------------

export const KIEU_HANG_LOAT = ['QUA_HAN', 'BAN_SAO'] as const
export type KieuHangLoat = (typeof KIEU_HANG_LOAT)[number]
export const TEN_KIEU_HANG_LOAT: Record<KieuHangLoat, string> = {
  QUA_HAN: 'Loại các giấy đã hết hạn trước một ngày (QLVT còn ghi hiệu lực)',
  BAN_SAO: 'Loại các bản sao trùng cùng khoá (giữ 1 dòng mỗi giấy)',
}
/** Số hiệu chỉnh tối đa mỗi lần gửi (còn lại thì gửi tiếp). */
export const GIOI_HAN_HANG_LOAT = 2000

export type YeuCauHangLoat = {
  kieu: KieuHangLoat
  loai: LoaiGiay
  /** Lọc theo mã loại phù hiệu / lĩnh vực (PH, QT, LV); null = mọi mã. */
  ma: string | null
  /** Lần đang công bố người dùng đã xem (khác lần công bố hiện tại → 409). */
  lanId: string
  /** QUA_HAN: loại giấy có ngày hết hạn (đã áp hiệu chỉnh) TRƯỚC ngày này; không quá hôm nay. */
  hetHanTruoc: string | null
  lyDo: string
  canCu: string | null
  /** true: chỉ đếm + mẫu, không ghi. */
  xemTruoc: boolean
  /** Ghi thật: dấu vân tay (md5) của ĐÚNG tập khoá người dùng đã xem ở bước xem trước; tập đổi → 409 (Codex VT-08b #1:
   *  so số lượng không đủ — một giấy ra, một giấy khác vào thì cùng số). */
  dauVan: string | null
}

/** Kiểm yêu cầu loại hàng loạt (thuần; `homNay` YYYY-MM-DD giờ VN truyền vào để kiểm thử được). */
export function kiemHangLoat(raw: unknown, homNay: string): { ok: true; yc: YeuCauHangLoat } | { ok: false; loi: string[] } {
  const loi: Loi = []
  if (!laDoiTuong(raw)) return { ok: false, loi: ['Yêu cầu phải là đối tượng JSON'] }
  const kieu = trongDs(loi, 'Kiểu loại hàng loạt', raw.kieu, KIEU_HANG_LOAT, true) as KieuHangLoat | null
  const loai = trongDs(loi, 'Loại giấy', raw.loai, LOAI_GIAY, true) as LoaiGiay | null
  let ma: string | null = null
  if (loai && raw.ma !== undefined && raw.ma !== null && raw.ma !== '') {
    const ds = loai === 'GPKD' ? [] : luaChonMa(loai).map((m) => m.ma)
    ma = trongDs(loi, loai === 'PH' ? 'Loại phù hiệu' : 'Lĩnh vực', raw.ma, ds, true)
  }
  let lanId = ''
  if (typeof raw.lanId !== 'string' || !/^[1-9][0-9]{0,17}$/.test(raw.lanId)) loi.push('Thiếu lần đồng bộ (lanId)')
  else lanId = raw.lanId
  let hetHanTruoc: string | null = null
  if (kieu === 'QUA_HAN') {
    hetHanTruoc = ngay(loi, 'Hết hạn trước ngày', raw.hetHanTruoc, true)
    if (hetHanTruoc && hetHanTruoc > homNay) { loi.push('Hết hạn trước ngày: không được sau hôm nay'); hetHanTruoc = null }
  }
  const lyDo = chu(loi, 'Diễn giải lý do', raw.lyDo, 1000, true)
  if (lyDo !== null && lyDo.length < 5) loi.push('Diễn giải lý do: tối thiểu 5 ký tự')
  const canCu = chu(loi, 'Căn cứ', raw.canCu, 300, false)
  if (raw.xemTruoc !== undefined && typeof raw.xemTruoc !== 'boolean') loi.push('xemTruoc phải là true/false')
  const xemTruoc = raw.xemTruoc !== false
  let dauVan: string | null = null
  if (!xemTruoc) {
    if (typeof raw.dauVan !== 'string' || !/^[0-9a-f]{32}$/.test(raw.dauVan)) loi.push('Thiếu kết quả xem trước (xem trước rồi mới loại)')
    else dauVan = raw.dauVan
  }
  if (loi.length || !kieu || !loai) return { ok: false, loi: loi.length ? loi.slice(0, 30) : ['Yêu cầu không hợp lệ'] }
  return { ok: true, yc: { kieu, loai, ma, lanId, hetHanTruoc, lyDo: lyDo ?? '', canCu, xemTruoc, dauVan } }
}
