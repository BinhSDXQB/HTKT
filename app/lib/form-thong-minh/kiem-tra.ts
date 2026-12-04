// BỘ MÁY FORM THÔNG MINH — hàm thuần dùng chung cho client (kiểm tra tức thời) và server
// (kiểm tra lại trước khi lưu/xuất văn bản). Không phụ thuộc React, Prisma.
//
// Một form = danh sách nhóm trường + danh sách quy tắc chéo. Mỗi trường có thể:
//   - hiện/ẩn theo điều kiện (`hienKhi`), bắt buộc có điều kiện (`batBuocKhi`);
//   - kiểm khoảng số, độ dài, mẫu (mã số doanh nghiệp, năm...);
//   - gắn CĂN CỨ PHÁP LÝ (`canCu`) để thông báo lỗi chỉ rõ điều khoản.
// Quy tắc chéo trả LỖI (chặn lưu/xuất) hoặc CẢNH BÁO (cho lưu, nhắc cán bộ đối chiếu).

import { parseNgay } from './ngay-lam-viec'

export type GiaTri =string | number | boolean | string[] | null | undefined
export type DuLieuForm = Record<string, GiaTri>

export type KieuTruong =
  | 'text' | 'textarea' | 'number' | 'date' | 'select' | 'radio' | 'checkbox' | 'multiselect' | 'mst'

export type LuaChon = { value: string; label: string }

export type TruongForm = {
  key: string
  label: string
  kieu: KieuTruong
  luaChon?: LuaChon[]
  batBuoc?: boolean
  /** Bắt buộc khi điều kiện đúng (vd hồ sơ kiểm định khi dự án sửa chữa, cải tạo). */
  batBuocKhi?: (d: DuLieuForm) => boolean
  /** Chỉ hiện (và chỉ kiểm) khi điều kiện đúng. Trường ẩn không bị kiểm, không bị chặn lưu. */
  hienKhi?: (d: DuLieuForm) => boolean
  min?: number
  max?: number
  /** Kiểu number: chỉ nhận số nguyên (vd số ngày). */
  soNguyen?: boolean
  doDaiToiDa?: number
  donVi?: string
  goiY?: string
  canCu?: string
  /** Mẫu gốc mà trường này điền vào (vd "Mẫu số 01 mục I.1"). */
  viTriMau?: string
}

export type NhomTruong = { key: string; tieuDe: string; moTa?: string; truong: TruongForm[]; hienKhi?: (d: DuLieuForm) => boolean }

export type MucDo = 'loi' | 'canh_bao' | 'thong_tin'

export type PhatHien = { ma: string; mucDo: MucDo; noiDung: string; canCu?: string; truong?: string }

export type QuyTac = { ma: string; kiem: (d: DuLieuForm) => PhatHien | PhatHien[] | null }

export type DinhNghiaForm = { ma: string; ten: string; nhom: NhomTruong[]; quyTac: QuyTac[] }

export function rong(v: GiaTri): boolean {
  if (v == null) return true
  if (typeof v === 'string') return v.trim() === ''
  if (Array.isArray(v)) return v.length === 0
  return false // number/boolean: false vẫn là một giá trị đã chọn
}

export function soTu(v: GiaTri): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null
  if (typeof v !== 'string' || v.trim() === '') return null
  // Quy ước DUY NHẤT theo kiểu Việt Nam: dấu chấm phân nghìn, dấu phẩy thập phân.
  //   1.234.567,5 → 1234567.5 ; 12,5 → 12.5 ; 1234567 → 1234567 ; "1.234" → 1234 (phân nghìn).
  // Chuỗi không khớp đúng quy ước (vd "1,2,3", "1.23", "12a") → null, KHÔNG đoán (Codex 20/11/2026).
  const s = v.trim().replace(/\s/g, '')
  if (!/^-?(\d{1,3}(\.\d{3})+|\d+)(,\d+)?$/.test(s)) return null
  const n = Number(s.replace(/\./g, '').replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

export function chuoi(v: GiaTri): string {
  if (v == null) return ''
  if (Array.isArray(v)) return v.join(', ')
  return String(v).trim()
}

/** Mã số doanh nghiệp/mã số thuế: 10 số, hoặc 10 số + '-' + 3 số (đơn vị phụ thuộc). */
export function laMaSoDoanhNghiep(s: string): boolean {
  return /^\d{10}(-\d{3})?$/.test(s.trim())
}

function truongHien(t: TruongForm, nhom: NhomTruong, d: DuLieuForm): boolean {
  if (nhom.hienKhi && !nhom.hienKhi(d)) return false
  return t.hienKhi ? t.hienKhi(d) : true
}

export function cacTruongHien(def: DinhNghiaForm, d: DuLieuForm): TruongForm[] {
  return def.nhom.flatMap((n) => n.truong.filter((t) => truongHien(t, n, d)))
}

function kiemTruong(t: TruongForm, d: DuLieuForm): PhatHien[] {
  const v = d[t.key]
  const out: PhatHien[] = []
  const batBuoc = t.batBuoc || (t.batBuocKhi ? t.batBuocKhi(d) : false)
  if (rong(v)) {
    if (batBuoc) out.push({ ma: `bat_buoc:${t.key}`, mucDo: 'loi', truong: t.key, noiDung: `Chưa nhập "${t.label}".`, canCu: t.canCu })
    return out
  }
  if (t.kieu === 'number') {
    const n = soTu(v)
    if (n == null) out.push({ ma: `so:${t.key}`, mucDo: 'loi', truong: t.key, noiDung: `"${t.label}" phải là số (dấu chấm phân nghìn, dấu phẩy thập phân).` })
    else if (t.soNguyen && !Number.isInteger(n)) out.push({ ma: `so:${t.key}`, mucDo: 'loi', truong: t.key, noiDung: `"${t.label}" phải là số nguyên.` })
    else {
      if (t.min != null && n < t.min) out.push({ ma: `min:${t.key}`, mucDo: 'loi', truong: t.key, noiDung: `"${t.label}" không được nhỏ hơn ${t.min}${t.donVi ? ' ' + t.donVi : ''}.` })
      if (t.max != null && n > t.max) out.push({ ma: `max:${t.key}`, mucDo: 'loi', truong: t.key, noiDung: `"${t.label}" không được lớn hơn ${t.max}${t.donVi ? ' ' + t.donVi : ''}.` })
    }
  }
  // Kiểm ngày THẬT (2026-02-30 bị từ chối), không chỉ đúng khuôn.
  if (t.kieu === 'date' && (typeof v !== 'string' || !parseNgay(v))) {
    out.push({ ma: `ngay:${t.key}`, mucDo: 'loi', truong: t.key, noiDung: `"${t.label}" không phải ngày hợp lệ.` })
  }
  if (t.kieu === 'mst' && !laMaSoDoanhNghiep(chuoi(v))) {
    out.push({ ma: `mst:${t.key}`, mucDo: 'loi', truong: t.key, noiDung: `"${t.label}" phải có 10 chữ số (hoặc 10 số-3 số với đơn vị phụ thuộc).` })
  }
  if ((t.kieu === 'select' || t.kieu === 'radio') && t.luaChon && !t.luaChon.some((o) => o.value === v)) {
    out.push({ ma: `lua_chon:${t.key}`, mucDo: 'loi', truong: t.key, noiDung: `"${t.label}" có giá trị không nằm trong danh sách.` })
  }
  if (t.kieu === 'multiselect' && t.luaChon && Array.isArray(v) && v.some((x) => !t.luaChon!.some((o) => o.value === x))) {
    out.push({ ma: `lua_chon:${t.key}`, mucDo: 'loi', truong: t.key, noiDung: `"${t.label}" có giá trị không nằm trong danh sách.` })
  }
  if (t.doDaiToiDa != null && chuoi(v).length > t.doDaiToiDa) {
    out.push({ ma: `dai:${t.key}`, mucDo: 'loi', truong: t.key, noiDung: `"${t.label}" dài quá ${t.doDaiToiDa} ký tự.` })
  }
  return out
}

export type KetQuaKiemTra = { loi: PhatHien[]; canhBao: PhatHien[]; thongTin: PhatHien[]; hopLe: boolean }

export function kiemTraForm(def: DinhNghiaForm, d: DuLieuForm): KetQuaKiemTra {
  const tatCa: PhatHien[] = []
  for (const n of def.nhom) for (const t of n.truong) if (truongHien(t, n, d)) tatCa.push(...kiemTruong(t, d))
  for (const q of def.quyTac) {
    let r: PhatHien | PhatHien[] | null
    try {
      r = q.kiem(d)
    } catch {
      r = { ma: `quy_tac_loi:${q.ma}`, mucDo: 'canh_bao', noiDung: `Không chạy được quy tắc ${q.ma}; kiểm tra thủ công.` }
    }
    if (r) tatCa.push(...(Array.isArray(r) ? r : [r]))
  }
  const loi = tatCa.filter((x) => x.mucDo === 'loi')
  return { loi, canhBao: tatCa.filter((x) => x.mucDo === 'canh_bao'), thongTin: tatCa.filter((x) => x.mucDo === 'thong_tin'), hopLe: loi.length === 0 }
}

/**
 * Lọc dữ liệu gửi lên chỉ giữ khoá đã khai và ép kiểu (server dùng trước khi lưu).
 * Trường đang ẩn vẫn được giữ — người dùng đổi lựa chọn rồi đổi lại không mất dữ liệu đã nhập.
 */
export function chuanHoaDuLieu(def: DinhNghiaForm, raw: unknown): DuLieuForm {
  const src = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const out: DuLieuForm = {}
  for (const n of def.nhom) for (const t of n.truong) {
    const v = src[t.key]
    if (v == null) continue
    if (t.kieu === 'checkbox') out[t.key] = v === true || v === 'true'
    else if (t.kieu === 'multiselect') out[t.key] = Array.isArray(v) ? v.map(String).slice(0, 100) : []
    else if (t.kieu === 'number') { const n2 = soTu(v as GiaTri); out[t.key] = n2 ?? String(v).slice(0, 50) }
    else out[t.key] = String(v).slice(0, t.doDaiToiDa ?? 20000)
  }
  return out
}
