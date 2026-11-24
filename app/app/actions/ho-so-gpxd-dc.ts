'use server'

import { requireDeptAccess } from '@/lib/auth'
import { FORM_HO_SO_GPXD_DC, trangThaiGpxdDc } from '@/lib/mau-goc/nd217-gpxd-dc'
import { LINH_VUC_GPXD_DC, docBanGhi, danhSachBanGhi, luuHoSo, xoaMemHoSo, type BanGhiBcnckt, type CauHinhHoSo, type KetQuaLuu } from '@/lib/mau-goc/may-chu-bcnckt'

// Hồ sơ điều chỉnh, gia hạn, cấp lại giấy phép xây dựng (Mẫu 02 PL II NĐ 217/2026) — Phòng QLHĐ-XD. Cùng quyền,
// cùng cách lưu với các hồ sơ mẫu gốc khác; linhVuc riêng.

const DEPT = 'PHONG_QLHD_XD'
const CH: CauHinhHoSo = { form: FORM_HO_SO_GPXD_DC, linhVuc: LINH_VUC_GPXD_DC, module: 'ho_so_gpxd_dc', ten: 'hồ sơ điều chỉnh/gia hạn/cấp lại GPXD', tenTruong: 'tenCongTrinh', trangThai: trangThaiGpxdDc }

export async function listHoSoGpxdDc(): Promise<BanGhiBcnckt[]> {
  const user = await requireDeptAccess(DEPT)
  return danhSachBanGhi(user, LINH_VUC_GPXD_DC)
}

export async function getHoSoGpxdDc(id: string): Promise<BanGhiBcnckt | null> {
  const user = await requireDeptAccess(DEPT)
  return docBanGhi(user, String(id), LINH_VUC_GPXD_DC)
}

export async function saveHoSoGpxdDc(input: { id?: string; updatedAt?: string; hoSo: unknown }): Promise<KetQuaLuu> {
  const user = await requireDeptAccess(DEPT)
  return luuHoSo(user, CH, input)
}

/** Xoá mềm (đặt deletedAt) — không xoá cứng. */
export async function xoaHoSoGpxdDc(id: string): Promise<{ ok: boolean; error?: string }> {
  const user = await requireDeptAccess(DEPT)
  return xoaMemHoSo(user, CH, id)
}
