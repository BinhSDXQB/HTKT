import 'server-only'
import { db } from '@/lib/db'
import { isLeadership, type CurrentUser } from '@/lib/auth'
import { chuoi, type DuLieuForm } from '@/lib/form-thong-minh/kiem-tra'

// Lưu hồ sơ thẩm định BCNCKT vào bảng có sẵn nghiep_vu_ban_ghi (KHÔNG cần migration).
// linhVuc riêng, CỐ Ý không khai trong NGHIEP_VU_SCHEMAS: module hồ sơ nghiệp vụ chung sẽ không
// liệt kê/sửa được bản ghi này, nên không có đường nào ghi đè mất customFields.hoSo.
export const LINH_VUC_BCNCKT = 'phong-qlhd-xd/ho-so-bcnckt'
export const PHIEN_BAN_FORM = 1

export type BanGhiBcnckt = {
  id: string
  maBanGhi: string
  trangThai: string
  hoSo: DuLieuForm
  updatedAt: string
  createdByName: string | null
}

/** Trạng thái suy ra từ dữ liệu hồ sơ (không phải cờ người dùng tự đặt). */
export function trangThaiTuHoSo(d: DuLieuForm): 'MOI' | 'DANG_XU_LY' | 'HOAN_THANH' | 'HUY' {
  if (d.dungThamDinh === true) return 'HUY'
  if (chuoi(d.ketLuan) && chuoi(d.soThongBao) && chuoi(d.ngayThongBao)) return 'HOAN_THANH'
  if (chuoi(d.ngayYeuCauBoSung) || chuoi(d.ngayTamDung) || chuoi(d.ketLuan)) return 'DANG_XU_LY'
  return 'MOI'
}

function phamVi(user: CurrentUser) {
  if (isLeadership(user)) return {}
  return { toChucId: user.toChucId ?? '__khong_co__' }
}

export async function docBanGhi(user: CurrentUser, id: string): Promise<BanGhiBcnckt | null> {
  const r = await db.nghiepVuBanGhi.findFirst({
    where: { id, linhVuc: LINH_VUC_BCNCKT, deletedAt: null, ...phamVi(user) },
    select: { id: true, maBanGhi: true, trangThai: true, customFields: true, updatedAt: true, createdBy: { select: { name: true } } },
  })
  if (!r) return null
  const cf = (r.customFields ?? {}) as { hoSo?: DuLieuForm }
  return { id: r.id, maBanGhi: r.maBanGhi, trangThai: r.trangThai, hoSo: cf.hoSo ?? {}, updatedAt: r.updatedAt.toISOString(), createdByName: r.createdBy?.name ?? null }
}

export async function danhSachBanGhi(user: CurrentUser): Promise<BanGhiBcnckt[]> {
  const rows = await db.nghiepVuBanGhi.findMany({
    where: { linhVuc: LINH_VUC_BCNCKT, deletedAt: null, ...phamVi(user) },
    orderBy: { updatedAt: 'desc' },
    take: 300,
    select: { id: true, maBanGhi: true, trangThai: true, customFields: true, updatedAt: true, createdBy: { select: { name: true } } },
  })
  return rows.map((r) => ({
    id: r.id, maBanGhi: r.maBanGhi, trangThai: r.trangThai,
    hoSo: ((r.customFields ?? {}) as { hoSo?: DuLieuForm }).hoSo ?? {},
    updatedAt: r.updatedAt.toISOString(), createdByName: r.createdBy?.name ?? null,
  }))
}
