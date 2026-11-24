'use server'

import { requireDeptAccess } from '@/lib/auth'
import { FORM_HO_SO_BCNCKT } from '@/lib/mau-goc/nd217-bcnckt'
import { LINH_VUC_BCNCKT, docBanGhi, danhSachBanGhi, luuHoSo, xoaMemHoSo, type BanGhiBcnckt, type CauHinhHoSo, type KetQuaLuu } from '@/lib/mau-goc/may-chu-bcnckt'

// Hồ sơ thẩm định BCNCKT (NĐ 217/2026) — Phòng QLHĐ-XD. Quyền: admin/lãnh đạo Sở hoặc cán bộ phòng
// (requireDeptAccess). Phạm vi dữ liệu: theo toChucId; lãnh đạo xem toàn bộ. Logic lưu ở may-chu-bcnckt.ts.

const DEPT = 'PHONG_QLHD_XD'
const CH: CauHinhHoSo = { form: FORM_HO_SO_BCNCKT, linhVuc: LINH_VUC_BCNCKT, module: 'ho_so_bcnckt', ten: 'hồ sơ thẩm định BCNCKT' }

export async function listHoSoBcnckt(): Promise<BanGhiBcnckt[]> {
  const user = await requireDeptAccess(DEPT)
  return danhSachBanGhi(user, LINH_VUC_BCNCKT)
}

export async function getHoSoBcnckt(id: string): Promise<BanGhiBcnckt | null> {
  const user = await requireDeptAccess(DEPT)
  return docBanGhi(user, String(id), LINH_VUC_BCNCKT)
}

export async function saveHoSoBcnckt(input: { id?: string; updatedAt?: string; hoSo: unknown }): Promise<KetQuaLuu> {
  const user = await requireDeptAccess(DEPT)
  return luuHoSo(user, CH, input)
}

/** Xoá mềm (đặt deletedAt) — không xoá cứng. */
export async function xoaHoSoBcnckt(id: string): Promise<{ ok: boolean; error?: string }> {
  const user = await requireDeptAccess(DEPT)
  return xoaMemHoSo(user, CH, id)
}
