// Phân loại "Vùng lõi" — gom về một chỗ 24/11/2026 (Codex rà việc Gemini #12).
// NGUỒN CHUẨN (người dùng chốt 25/11/2026): cột `administrative_units."vungLoi"` (mig 032, phân theo mã GSO + huyện cũ),
// cùng nguồn với báo cáo NQ 06 (`lib/htkt/nq06-ha-tang.ts`) → 29 đơn vị có đô thị. Chỉ khi cột trống mới dùng heuristic
// cũ theo chuỗi mô tả (`trungTamHc`, `truocSapNhap`). Diện tích, dân số cả xã KHÔNG mặc nhiên là diện tích, dân số đô thị.

/** Các giá trị cột `vungLoi` được tính là "có đô thị" (mig 032; 8 + 2 + 19 = 29 đơn vị). */
export const VUNG_LOI_DO_THI = [
  'Lõi đô thị',
  'Thuộc đô thị (phần xã)',
  'Bán đô thị (thị trấn)',
] as const

export type DonViPhanLoai = { name: string; vungLoi?: string | null; trungTamHc?: string | null; truocSapNhap?: string | null }

const coDoThiCu = (s?: string | null) => {
  const t = (s || '').toLowerCase()
  return t.includes('thị trấn') || t.includes('thị xã')
}

/** Dự phòng khi chưa có cột `vungLoi`: phường hoặc xã có thị trấn/thị xã cũ (heuristic Gemini 26/6/2026). */
export const laVungLoiTheoMoTa = (u: DonViPhanLoai): boolean =>
  u.name.startsWith('Phường') || coDoThiCu(u.trungTamHc) || coDoThiCu(u.truocSapNhap)

export const laVungLoi = (u: DonViPhanLoai): boolean => {
  const v = u.vungLoi?.trim()
  if (v) return (VUNG_LOI_DO_THI as readonly string[]).includes(v)
  return laVungLoiTheoMoTa(u)
}

export const NHAN_VUNG_LOI = 'Vùng lõi (Phường & Xã trung tâm)'
export const NHAN_VUNG_KHAC = 'Vùng khác (Xã nông thôn & hải đảo)'

/**
 * Đường có chiều dài ≥ 20 km ở đơn vị không phải phường đô thị lớn thường là MÉT ghi nhầm thành km (quy tắc người dùng chốt
 * 28/7/2026). Có ngoại lệ hợp lệ (dòng gộp toàn xã, đường tỉnh) → chỉ ĐÁNH DẤU để rà, không tự chia 1000.
 */
export const PHUONG_DO_THI_LON = ['Phường Đồng Hới', 'Phường Đông Hà', 'Phường Đồng Sơn']
export const nghiSaiDonViDuong = (tenDonVi: string, chieuDaiKm: number | null | undefined) =>
  (chieuDaiKm ?? 0) >= 20 && !PHUONG_DO_THI_LON.includes(tenDonVi)
