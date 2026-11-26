'use server'

import { requireDeptAccess } from '@/lib/auth'
import { FORM_HO_SO_GPXD, trangThaiGpxd } from '@/lib/mau-goc/nd217-gpxd'
import { LINH_VUC_GPXD, docBanGhi, danhSachBanGhi, danhSachGpCoThoiHan, luuHoSo, xoaMemHoSo, type BanGhiBcnckt, type CauHinhHoSo, type KetQuaLuu } from '@/lib/mau-goc/may-chu-bcnckt'

// Hồ sơ cấp giấy phép xây dựng mới (NĐ 217/2026 Chương III) — Phòng QLHĐ-XD. Cùng quyền, cùng cách lưu với
// hồ sơ thẩm định BCNCKT/BCKTKT; linhVuc riêng, trạng thái suy ra theo kết quả cấp phép.

const DEPT = 'PHONG_QLHD_XD'
const CH: CauHinhHoSo = { form: FORM_HO_SO_GPXD, linhVuc: LINH_VUC_GPXD, module: 'ho_so_gpxd', ten: 'hồ sơ cấp giấy phép xây dựng', tenTruong: 'tenCongTrinh', trangThai: trangThaiGpxd }

export async function listHoSoGpxd(): Promise<BanGhiBcnckt[]> {
  const user = await requireDeptAccess(DEPT)
  return danhSachBanGhi(user, LINH_VUC_GPXD)
}

/** Giấy phép có thời hạn (toàn bộ, không giới hạn 300) cho khối theo dõi thời hạn tồn tại. */
export async function listGpCoThoiHan(): Promise<BanGhiBcnckt[]> {
  const user = await requireDeptAccess(DEPT)
  return danhSachGpCoThoiHan(user)
}

export async function getHoSoGpxd(id: string): Promise<BanGhiBcnckt | null> {
  const user = await requireDeptAccess(DEPT)
  return docBanGhi(user, String(id), LINH_VUC_GPXD)
}

export async function saveHoSoGpxd(input: { id?: string; updatedAt?: string; hoSo: unknown }): Promise<KetQuaLuu> {
  const user = await requireDeptAccess(DEPT)
  return luuHoSo(user, CH, input)
}

/** Xoá mềm (đặt deletedAt) — không xoá cứng. */
export async function xoaHoSoGpxd(id: string): Promise<{ ok: boolean; error?: string }> {
  const user = await requireDeptAccess(DEPT)
  return xoaMemHoSo(user, CH, id)
}
