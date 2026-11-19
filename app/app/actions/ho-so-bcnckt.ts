'use server'

import { db } from '@/lib/db'
import { requireDeptAccess } from '@/lib/auth'
import { logAction } from '@/lib/audit'
import { chuanHoaDuLieu, kiemTraForm, chuoi, type DuLieuForm } from '@/lib/form-thong-minh/kiem-tra'
import { FORM_HO_SO_BCNCKT } from '@/lib/mau-goc/nd217-bcnckt'
import { LINH_VUC_BCNCKT, PHIEN_BAN_FORM, trangThaiTuHoSo, docBanGhi, danhSachBanGhi, type BanGhiBcnckt } from '@/lib/mau-goc/may-chu-bcnckt'

// Hồ sơ thẩm định BCNCKT (NĐ 217/2026) — Phòng QLHĐ-XD. Quyền: admin/lãnh đạo Sở hoặc cán bộ phòng
// (requireDeptAccess). Phạm vi dữ liệu: theo toChucId; lãnh đạo xem toàn bộ.

const DEPT = 'PHONG_QLHD_XD'

export type KetQuaLuu = { ok: true; id: string; updatedAt: string } | { ok: false; error: string }

// Lỗi định dạng (sai kiểu, quá dài, ngoài danh sách) chặn lưu; lỗi nghiệp vụ (thẩm quyền, thiếu
// hồ sơ...) KHÔNG chặn lưu — hồ sơ bị từ chối vẫn phải được ghi lại — nhưng chặn xuất Mẫu 03.
const LOI_DINH_DANG = /^(so|ngay|mst|lua_chon|dai|min|max):/

export async function listHoSoBcnckt(): Promise<BanGhiBcnckt[]> {
  const user = await requireDeptAccess(DEPT)
  return danhSachBanGhi(user)
}

export async function getHoSoBcnckt(id: string): Promise<BanGhiBcnckt | null> {
  const user = await requireDeptAccess(DEPT)
  return docBanGhi(user, String(id))
}

export async function saveHoSoBcnckt(input: { id?: string; updatedAt?: string; hoSo: unknown }): Promise<KetQuaLuu> {
  const user = await requireDeptAccess(DEPT)
  const hoSo: DuLieuForm = chuanHoaDuLieu(FORM_HO_SO_BCNCKT, input.hoSo)
  const tenDuAn = chuoi(hoSo.tenDuAn)
  if (!tenDuAn) return { ok: false, error: 'Vui lòng nhập tên dự án.' }
  const kq = kiemTraForm(FORM_HO_SO_BCNCKT, hoSo)
  const loiDinhDang = kq.loi.filter((l) => LOI_DINH_DANG.test(l.ma))
  if (loiDinhDang.length) return { ok: false, error: loiDinhDang.map((l) => l.noiDung).join(' ') }

  const ngayTN = chuoi(hoSo.ngayTiepNhan)
  const data = {
    tieuDe: tenDuAn.slice(0, 500),
    trangThai: trangThaiTuHoSo(hoSo),
    ngayGhiNhan: ngayTN ? new Date(`${ngayTN}T00:00:00Z`) : null,
    customFields: { phienBanForm: PHIEN_BAN_FORM, hoSo } as never,
  }

  if (input.id) {
    const cur = await docBanGhi(user, String(input.id))
    if (!cur) return { ok: false, error: 'Không tìm thấy hồ sơ hoặc không có quyền sửa.' }
    // Chặn ghi đè: chỉ cập nhật khi updatedAt khớp bản người dùng đã mở. Cập nhật + đọc lại trong CÙNG
    // giao dịch: UPDATE giữ khoá dòng tới khi commit nên không ai chen giữa → updatedAt trả về đúng là
    // của lần ghi này (Codex 20/11/2026: đọc lại ngoài giao dịch có thể lấy nhầm bản của người khác).
    const moc = input.updatedAt ? new Date(input.updatedAt) : null
    if (!moc || Number.isNaN(moc.getTime())) return { ok: false, error: 'Thiếu phiên bản hồ sơ; tải lại trang rồi lưu lại.' }
    const moi = await db.$transaction(async (tx) => {
      const r = await tx.nghiepVuBanGhi.updateMany({ where: { id: cur.id, linhVuc: LINH_VUC_BCNCKT, deletedAt: null, updatedAt: moc }, data })
      if (r.count !== 1) return null
      return tx.nghiepVuBanGhi.findUnique({ where: { id: cur.id }, select: { updatedAt: true } })
    })
    if (!moi) return { ok: false, error: 'Hồ sơ đã được người khác cập nhật sau khi bạn mở. Tải lại trang để xem bản mới rồi nhập lại phần thay đổi.' }
    await logAction({ userId: user.id, action: 'UPDATE', module: 'ho_so_bcnckt', targetId: cur.id, targetType: 'nghiep_vu_ban_ghi', detail: `Cập nhật hồ sơ thẩm định BCNCKT: ${tenDuAn.slice(0, 120)}` })
    return { ok: true, id: cur.id, updatedAt: moi.updatedAt.toISOString() }
  }

  if (!user.toChucId && user.role.name !== 'admin') return { ok: false, error: 'Tài khoản chưa gắn phòng/đơn vị nên không thể tạo hồ sơ.' }
  const nam = new Date().getFullYear()
  let maBanGhi = ''
  for (let i = 0; i < 8 && !maBanGhi; i++) {
    const ma = `NV-${nam}-${Math.floor(100000 + Math.random() * 900000)}`
    if (!(await db.nghiepVuBanGhi.findUnique({ where: { maBanGhi: ma }, select: { id: true } }))) maBanGhi = ma
  }
  if (!maBanGhi) maBanGhi = `NV-${nam}-${Date.now().toString().slice(-6)}`
  const tao = await db.nghiepVuBanGhi.create({
    data: { ...data, linhVuc: LINH_VUC_BCNCKT, toChucId: user.toChucId ?? null, maBanGhi, createdById: user.id },
    select: { id: true, updatedAt: true },
  })
  await logAction({ userId: user.id, action: 'CREATE', module: 'ho_so_bcnckt', targetId: tao.id, targetType: 'nghiep_vu_ban_ghi', detail: `Tạo hồ sơ thẩm định BCNCKT: ${tenDuAn.slice(0, 120)}` })
  return { ok: true, id: tao.id, updatedAt: tao.updatedAt.toISOString() }
}

/** Xoá mềm (đặt deletedAt) — không xoá cứng. */
export async function xoaHoSoBcnckt(id: string): Promise<{ ok: boolean; error?: string }> {
  const user = await requireDeptAccess(DEPT)
  const cur = await docBanGhi(user, String(id))
  if (!cur) return { ok: false, error: 'Không tìm thấy hồ sơ hoặc không có quyền.' }
  await db.nghiepVuBanGhi.update({ where: { id: cur.id }, data: { deletedAt: new Date() } })
  await logAction({ userId: user.id, action: 'DELETE', module: 'ho_so_bcnckt', targetId: cur.id, targetType: 'nghiep_vu_ban_ghi', detail: 'Xoá mềm hồ sơ thẩm định BCNCKT' })
  return { ok: true }
}
