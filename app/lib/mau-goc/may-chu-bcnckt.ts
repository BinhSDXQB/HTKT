import 'server-only'
import { db } from '@/lib/db'
import { isLeadership, type CurrentUser } from '@/lib/auth'
import { logAction } from '@/lib/audit'
import { chuanHoaDuLieu, kiemTraForm, chuoi, type DinhNghiaForm, type DuLieuForm } from '@/lib/form-thong-minh/kiem-tra'

// Lưu hồ sơ thẩm định (BCNCKT, BCKTKT) vào bảng có sẵn nghiep_vu_ban_ghi (KHÔNG cần migration).
// Mỗi loại hồ sơ một linhVuc riêng, CỐ Ý không khai trong NGHIEP_VU_SCHEMAS: module hồ sơ nghiệp vụ chung
// sẽ không liệt kê/sửa được bản ghi này, nên không có đường nào ghi đè mất customFields.hoSo.
export const LINH_VUC_BCNCKT = 'phong-qlhd-xd/ho-so-bcnckt'
export const LINH_VUC_BCKTKT = 'phong-qlhd-xd/ho-so-bcktkt'
export const LINH_VUC_GPXD = 'phong-qlhd-xd/ho-so-gpxd'
export const LINH_VUC_GPXD_DC = 'phong-qlhd-xd/ho-so-gpxd-dieu-chinh'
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

export async function docBanGhi(user: CurrentUser, id: string, linhVuc: string = LINH_VUC_BCNCKT): Promise<BanGhiBcnckt | null> {
  const r = await db.nghiepVuBanGhi.findFirst({
    where: { id, linhVuc, deletedAt: null, ...phamVi(user) },
    select: { id: true, maBanGhi: true, trangThai: true, customFields: true, updatedAt: true, createdBy: { select: { name: true } } },
  })
  if (!r) return null
  const cf = (r.customFields ?? {}) as { hoSo?: DuLieuForm }
  return { id: r.id, maBanGhi: r.maBanGhi, trangThai: r.trangThai, hoSo: cf.hoSo ?? {}, updatedAt: r.updatedAt.toISOString(), createdByName: r.createdBy?.name ?? null }
}

export async function danhSachBanGhi(user: CurrentUser, linhVuc: string = LINH_VUC_BCNCKT): Promise<BanGhiBcnckt[]> {
  const rows = await db.nghiepVuBanGhi.findMany({
    where: { linhVuc, deletedAt: null, ...phamVi(user) },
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

/** GPXD CÓ THỜI HẠN để theo dõi thời hạn tồn tại (Đ52 k3): lọc theo `hoSo.coThoiHan` trong CSDL, KHÔNG giới hạn 300
 *  bản ghi sửa gần nhất như danh sách hồ sơ — giấy phép cũ không ai sửa vẫn phải hiện (Codex GM-07 #2). */
export async function danhSachGpCoThoiHan(user: CurrentUser): Promise<BanGhiBcnckt[]> {
  const rows = await db.nghiepVuBanGhi.findMany({
    where: { linhVuc: LINH_VUC_GPXD, deletedAt: null, ...phamVi(user), customFields: { path: ['hoSo', 'coThoiHan'], equals: true } },
    orderBy: { updatedAt: 'desc' },
    select: { id: true, maBanGhi: true, trangThai: true, customFields: true, updatedAt: true, createdBy: { select: { name: true } } },
  })
  return rows.map((r) => ({
    id: r.id, maBanGhi: r.maBanGhi, trangThai: r.trangThai,
    hoSo: ((r.customFields ?? {}) as { hoSo?: DuLieuForm }).hoSo ?? {},
    updatedAt: r.updatedAt.toISOString(), createdByName: r.createdBy?.name ?? null,
  }))
}

// ───────────────────────── Lưu / xoá dùng chung ─────────────────────────

export type TrangThaiHoSo = 'MOI' | 'DANG_XU_LY' | 'HOAN_THANH' | 'HUY'
/** `tenTruong`: khoá trường tên hiển thị (mặc định tenDuAn); `trangThai`: cách suy trạng thái riêng của loại hồ sơ. */
export type CauHinhHoSo = { form: DinhNghiaForm; linhVuc: string; module: string; ten: string; tenTruong?: string; trangThai?: (d: DuLieuForm) => TrangThaiHoSo }
export type KetQuaLuu = { ok: true; id: string; updatedAt: string } | { ok: false; error: string }

// Lỗi định dạng (sai kiểu, quá dài, ngoài danh sách) chặn lưu; lỗi nghiệp vụ (thẩm quyền, thiếu
// hồ sơ...) KHÔNG chặn lưu — hồ sơ bị từ chối vẫn phải được ghi lại — nhưng chặn xuất văn bản.
const LOI_DINH_DANG = /^(so|ngay|mst|lua_chon|dai|min|max):/

export async function luuHoSo(user: CurrentUser, ch: CauHinhHoSo, input: { id?: string; updatedAt?: string; hoSo: unknown }): Promise<KetQuaLuu> {
  const hoSo: DuLieuForm = chuanHoaDuLieu(ch.form, input.hoSo)
  const tenDuAn = chuoi(hoSo[ch.tenTruong ?? 'tenDuAn'])
  if (!tenDuAn) return { ok: false, error: ch.tenTruong === 'tenCongTrinh' ? 'Vui lòng nhập tên công trình.' : 'Vui lòng nhập tên dự án.' }
  const kq = kiemTraForm(ch.form, hoSo)
  const loiDinhDang = kq.loi.filter((l) => LOI_DINH_DANG.test(l.ma))
  if (loiDinhDang.length) return { ok: false, error: loiDinhDang.map((l) => l.noiDung).join(' ') }

  const ngayTN = chuoi(hoSo.ngayTiepNhan)
  const data = {
    tieuDe: tenDuAn.slice(0, 500),
    trangThai: (ch.trangThai ?? trangThaiTuHoSo)(hoSo),
    ngayGhiNhan: ngayTN ? new Date(`${ngayTN}T00:00:00Z`) : null,
    customFields: { phienBanForm: PHIEN_BAN_FORM, hoSo } as never,
  }

  if (input.id) {
    const cur = await docBanGhi(user, String(input.id), ch.linhVuc)
    if (!cur) return { ok: false, error: 'Không tìm thấy hồ sơ hoặc không có quyền sửa.' }
    // Chặn ghi đè: chỉ cập nhật khi updatedAt khớp bản người dùng đã mở. Cập nhật + đọc lại trong CÙNG
    // giao dịch: UPDATE giữ khoá dòng tới khi commit nên không ai chen giữa → updatedAt trả về đúng là
    // của lần ghi này (Codex 20/11/2026: đọc lại ngoài giao dịch có thể lấy nhầm bản của người khác).
    const moc = input.updatedAt ? new Date(input.updatedAt) : null
    if (!moc || Number.isNaN(moc.getTime())) return { ok: false, error: 'Thiếu phiên bản hồ sơ; tải lại trang rồi lưu lại.' }
    const moi = await db.$transaction(async (tx) => {
      const r = await tx.nghiepVuBanGhi.updateMany({ where: { id: cur.id, linhVuc: ch.linhVuc, deletedAt: null, updatedAt: moc }, data })
      if (r.count !== 1) return null
      return tx.nghiepVuBanGhi.findUnique({ where: { id: cur.id }, select: { updatedAt: true } })
    })
    if (!moi) return { ok: false, error: 'Hồ sơ đã được người khác cập nhật sau khi bạn mở. Tải lại trang để xem bản mới rồi nhập lại phần thay đổi.' }
    await logAction({ userId: user.id, action: 'UPDATE', module: ch.module, targetId: cur.id, targetType: 'nghiep_vu_ban_ghi', detail: `Cập nhật ${ch.ten}: ${tenDuAn.slice(0, 120)}` })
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
    data: { ...data, linhVuc: ch.linhVuc, toChucId: user.toChucId ?? null, maBanGhi, createdById: user.id },
    select: { id: true, updatedAt: true },
  })
  await logAction({ userId: user.id, action: 'CREATE', module: ch.module, targetId: tao.id, targetType: 'nghiep_vu_ban_ghi', detail: `Tạo ${ch.ten}: ${tenDuAn.slice(0, 120)}` })
  return { ok: true, id: tao.id, updatedAt: tao.updatedAt.toISOString() }
}

/** Xoá mềm (đặt deletedAt) — không xoá cứng. */
export async function xoaMemHoSo(user: CurrentUser, ch: CauHinhHoSo, id: string): Promise<{ ok: boolean; error?: string }> {
  const cur = await docBanGhi(user, String(id), ch.linhVuc)
  if (!cur) return { ok: false, error: 'Không tìm thấy hồ sơ hoặc không có quyền.' }
  await db.nghiepVuBanGhi.update({ where: { id: cur.id }, data: { deletedAt: new Date() } })
  await logAction({ userId: user.id, action: 'DELETE', module: ch.module, targetId: cur.id, targetType: 'nghiep_vu_ban_ghi', detail: `Xoá mềm ${ch.ten}` })
  return { ok: true }
}
