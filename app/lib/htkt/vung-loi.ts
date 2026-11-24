// Phân loại "Vùng lõi" (phường + xã có thị trấn/thị xã cũ trước sắp xếp 01/7/2025) — Gemini dựng 26/6/2026, lặp ở 3 trang;
// gom về một chỗ 24/11/2026 (Codex rà việc Gemini #12). Đây là phân loại TẠM theo chuỗi mô tả trong CSDL
// (`trungTamHc`, `truocSapNhap`), CHƯA phải danh sách được nghiệp vụ xác nhận; diện tích, dân số cả xã KHÔNG mặc nhiên là
// diện tích, dân số đô thị.

export type DonViPhanLoai = { name: string; trungTamHc?: string | null; truocSapNhap?: string | null }

const coDoThiCu = (s?: string | null) => {
  const t = (s || '').toLowerCase()
  return t.includes('thị trấn') || t.includes('thị xã')
}

export const laVungLoi = (u: DonViPhanLoai): boolean => u.name.startsWith('Phường') || coDoThiCu(u.trungTamHc) || coDoThiCu(u.truocSapNhap)

export const NHAN_VUNG_LOI = 'Vùng lõi (Phường & Xã trung tâm)'
export const NHAN_VUNG_KHAC = 'Vùng khác (Xã nông thôn & hải đảo)'

/**
 * Đường có chiều dài ≥ 20 km ở đơn vị không phải phường đô thị lớn thường là MÉT ghi nhầm thành km (quy tắc người dùng chốt
 * 28/7/2026). Có ngoại lệ hợp lệ (dòng gộp toàn xã, đường tỉnh) → chỉ ĐÁNH DẤU để rà, không tự chia 1000.
 */
export const PHUONG_DO_THI_LON = ['Phường Đồng Hới', 'Phường Đông Hà', 'Phường Đồng Sơn']
export const nghiSaiDonViDuong = (tenDonVi: string, chieuDaiKm: number | null | undefined) =>
  (chieuDaiKm ?? 0) >= 20 && !PHUONG_DO_THI_LON.includes(tenDonVi)
