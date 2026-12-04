'use server'

import { requireDeptAccess } from '@/lib/auth'
import { FORM_HO_SO_BCKTKT } from '@/lib/mau-goc/nd217-bcktkt'
import { LINH_VUC_BCKTKT, docBanGhi, danhSachBanGhi, luuHoSo, xoaMemHoSo, type BanGhiBcnckt, type CauHinhHoSo, type KetQuaLuu } from '@/lib/mau-goc/may-chu-bcnckt'

// Hồ sơ thẩm định Báo cáo kinh tế - kỹ thuật khi UBND tỉnh giao Sở chủ trì (NĐ 217/2026 Đ31 k3) — Phòng
// QLHĐ-XD. Cùng quyền, cùng cách lưu với hồ sơ BCNCKT; linhVuc riêng.

const DEPT = 'PHONG_QLHD_XD'
const CH: CauHinhHoSo = { form: FORM_HO_SO_BCKTKT, linhVuc: LINH_VUC_BCKTKT, module: 'ho_so_bcktkt', ten: 'hồ sơ thẩm định BCKTKT' }

export async function listHoSoBcktkt(): Promise<BanGhiBcnckt[]> {
  const user = await requireDeptAccess(DEPT)
  return danhSachBanGhi(user, LINH_VUC_BCKTKT)
}

export async function getHoSoBcktkt(id: string): Promise<BanGhiBcnckt | null> {
  const user = await requireDeptAccess(DEPT)
  return docBanGhi(user, String(id), LINH_VUC_BCKTKT)
}

export async function saveHoSoBcktkt(input: { id?: string; updatedAt?: string; hoSo: unknown }): Promise<KetQuaLuu> {
  const user = await requireDeptAccess(DEPT)
  return luuHoSo(user, CH, input)
}

/** Xoá mềm (đặt deletedAt) — không xoá cứng. */
export async function xoaHoSoBcktkt(id: string): Promise<{ ok: boolean; error?: string }> {
  const user = await requireDeptAccess(DEPT)
  return xoaMemHoSo(user, CH, id)
}
