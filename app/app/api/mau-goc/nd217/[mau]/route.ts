import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getCurrentUser, isLeadership } from '@/lib/auth'
import { logAction } from '@/lib/audit'
import { streamDocx } from '@/lib/office-doc-store'
import { kiemTraForm, type DinhNghiaForm, type DuLieuForm, type PhatHien } from '@/lib/form-thong-minh/kiem-tra'
import { FORM_HO_SO_BCNCKT, dieuKienXuat, type MauXuat } from '@/lib/mau-goc/nd217-bcnckt'
import { FORM_HO_SO_BCKTKT, dieuKienXuatBcktkt } from '@/lib/mau-goc/nd217-bcktkt'
import { FORM_HO_SO_GPXD, dieuKienXuatGpxd, type MauXuatGpxd } from '@/lib/mau-goc/nd217-gpxd'
import { FORM_HO_SO_GPXD_DC, dieuKienXuatDc } from '@/lib/mau-goc/nd217-gpxd-dc'
import { xuatMauNd217, TEN_TEP_MAU } from '@/lib/mau-goc/nd217-docx'
import { xuatMauBcktkt, TEN_TEP_MAU_BCKTKT } from '@/lib/mau-goc/nd217-bcktkt-docx'
import { xuatMauGpxd, TEN_TEP_MAU_GPXD, xuatMauGpxdDc, TEN_TEP_MAU_GPXD_DC } from '@/lib/mau-goc/nd217-gpxd-docx'
import { docBanGhi, LINH_VUC_BCNCKT, LINH_VUC_BCKTKT, LINH_VUC_GPXD, LINH_VUC_GPXD_DC } from '@/lib/mau-goc/may-chu-bcnckt'

// Xuất văn bản theo mẫu NĐ 217/2026 từ hồ sơ ĐÃ LƯU (không nhận dữ liệu tự do từ client) → văn bản luôn khớp
// hồ sơ trong CSDL. Kiểm tra lại toàn bộ quy tắc ở máy chủ trước khi xuất. Mỗi mẫu chỉ đọc đúng loại hồ sơ
// của nó (linhVuc):
//   03/08/15/16 — hồ sơ thẩm định BCNCKT (PL I) · 06 — hồ sơ thẩm định BCKTKT (PL I) · pl2-03, pl2-04, pl2-05 — hồ sơ GPXD (PL II)
//   · pl2-dc — phụ lục điều chỉnh/gia hạn của hồ sơ Mẫu 02 (PL II)
// GET /api/mau-goc/nd217/03?id=<id hồ sơ>

type CauHinhMau = {
  linhVuc: string
  module: string
  form: DinhNghiaForm
  chan: (d: DuLieuForm, loi: PhatHien[], canhBao: PhatHien[]) => string[]
  xuat: (d: DuLieuForm) => Promise<Buffer>
  tenTep: string
  nhan: string
}

const bcnckt = (m: MauXuat): CauHinhMau => ({
  linhVuc: LINH_VUC_BCNCKT, module: 'ho_so_bcnckt', form: FORM_HO_SO_BCNCKT,
  chan: (d, l, c) => dieuKienXuat(m, d, l, c), xuat: (d) => xuatMauNd217(m, d), tenTep: TEN_TEP_MAU[m], nhan: `Mẫu số ${m} PL I`,
})

function gpxd(m: MauXuatGpxd, nhan: string): CauHinhMau {
  return {
    linhVuc: LINH_VUC_GPXD, module: 'ho_so_gpxd', form: FORM_HO_SO_GPXD,
    chan: (d, l, c) => dieuKienXuatGpxd(m, d, l, c), xuat: (d) => xuatMauGpxd(m, d), tenTep: TEN_TEP_MAU_GPXD[m], nhan,
  }
}

const MAU: Record<string, CauHinhMau> = {
  '03': bcnckt('03'), '08': bcnckt('08'), '15': bcnckt('15'), '16': bcnckt('16'),
  '06': {
    linhVuc: LINH_VUC_BCKTKT, module: 'ho_so_bcktkt', form: FORM_HO_SO_BCKTKT,
    chan: (d, l, c) => dieuKienXuatBcktkt('06', d, l, c), xuat: (d) => xuatMauBcktkt('06', d), tenTep: TEN_TEP_MAU_BCKTKT['06'], nhan: 'Mẫu số 06 PL I',
  },
  'pl2-03': gpxd('pl2-03', 'Mẫu số 03 PL II'),
  'pl2-04': gpxd('pl2-04', 'Mẫu số 04 PL II'),
  'pl2-05': gpxd('pl2-05', 'Mẫu số 05 PL II'),
  'pl2-dc': {
    linhVuc: LINH_VUC_GPXD_DC, module: 'ho_so_gpxd_dc', form: FORM_HO_SO_GPXD_DC,
    chan: (d, l, c) => dieuKienXuatDc('pl2-dc', d, l, c), xuat: (d) => xuatMauGpxdDc('pl2-dc', d), tenTep: TEN_TEP_MAU_GPXD_DC['pl2-dc'], nhan: 'phụ lục điều chỉnh/gia hạn GPXD (Mẫu số 02 PL II)',
  },
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ mau: string }> }) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'Chưa đăng nhập' }, { status: 401 })
  if (!isLeadership(user)) {
    const tc = user.toChucId ? await db.toChuc.findUnique({ where: { id: user.toChucId }, select: { ma: true } }) : null
    if (tc?.ma !== 'PHONG_QLHD_XD') return NextResponse.json({ error: 'Không có quyền' }, { status: 403 })
  }

  const { mau } = await params
  const ch = Object.hasOwn(MAU, mau) ? MAU[mau] : undefined
  if (!ch) return NextResponse.json({ error: 'Mẫu không hỗ trợ' }, { status: 404 })
  const id = req.nextUrl.searchParams.get('id') ?? ''
  const bg = id ? await docBanGhi(user, id, ch.linhVuc) : null
  if (!bg) return NextResponse.json({ error: 'Không tìm thấy hồ sơ' }, { status: 404 })

  const kq = kiemTraForm(ch.form, bg.hoSo)
  const chan = ch.chan(bg.hoSo, kq.loi, kq.canhBao)
  if (chan.length) return NextResponse.json({ error: 'Chưa đủ điều kiện xuất văn bản', chiTiet: chan }, { status: 422 })

  const buf = await ch.xuat(bg.hoSo)
  await logAction({ userId: user.id, action: 'EXPORT', module: ch.module, targetId: bg.id, targetType: 'nghiep_vu_ban_ghi', detail: `Xuất ${ch.nhan} NĐ 217/2026` })
  return streamDocx(buf, `${ch.tenTep}_${bg.maBanGhi}.docx`)
}
