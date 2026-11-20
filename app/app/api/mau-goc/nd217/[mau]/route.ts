import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getCurrentUser, isLeadership } from '@/lib/auth'
import { logAction } from '@/lib/audit'
import { streamDocx } from '@/lib/office-doc-store'
import { kiemTraForm } from '@/lib/form-thong-minh/kiem-tra'
import { FORM_HO_SO_BCNCKT, dieuKienXuat, type MauXuat } from '@/lib/mau-goc/nd217-bcnckt'
import { xuatMauNd217, TEN_TEP_MAU } from '@/lib/mau-goc/nd217-docx'
import { docBanGhi } from '@/lib/mau-goc/may-chu-bcnckt'

// Xuất văn bản theo Mẫu số 03/15/16 Phụ lục I NĐ 217/2026 từ hồ sơ ĐÃ LƯU (không nhận dữ liệu tự do
// từ client) → văn bản luôn khớp hồ sơ trong CSDL. Kiểm tra lại toàn bộ quy tắc ở máy chủ trước khi xuất.
// GET /api/mau-goc/nd217/03?id=<id hồ sơ>

const MAU_HOP_LE: MauXuat[] = ['03', '08', '15', '16']

export async function GET(req: NextRequest, { params }: { params: Promise<{ mau: string }> }) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: 'Chưa đăng nhập' }, { status: 401 })
  if (!isLeadership(user)) {
    const tc = user.toChucId ? await db.toChuc.findUnique({ where: { id: user.toChucId }, select: { ma: true } }) : null
    if (tc?.ma !== 'PHONG_QLHD_XD') return NextResponse.json({ error: 'Không có quyền' }, { status: 403 })
  }

  const { mau } = await params
  if (!MAU_HOP_LE.includes(mau as MauXuat)) return NextResponse.json({ error: 'Mẫu không hỗ trợ' }, { status: 404 })
  const id = req.nextUrl.searchParams.get('id') ?? ''
  const bg = id ? await docBanGhi(user, id) : null
  if (!bg) return NextResponse.json({ error: 'Không tìm thấy hồ sơ' }, { status: 404 })

  const kq = kiemTraForm(FORM_HO_SO_BCNCKT, bg.hoSo)
  const chan = dieuKienXuat(mau as MauXuat, bg.hoSo, kq.loi, kq.canhBao)
  if (chan.length) return NextResponse.json({ error: 'Chưa đủ điều kiện xuất văn bản', chiTiet: chan }, { status: 422 })

  const buf = await xuatMauNd217(mau as MauXuat, bg.hoSo)
  await logAction({ userId: user.id, action: 'EXPORT', module: 'ho_so_bcnckt', targetId: bg.id, targetType: 'nghiep_vu_ban_ghi', detail: `Xuất Mẫu số ${mau} NĐ 217/2026` })
  return streamDocx(buf, `${TEN_TEP_MAU[mau as MauXuat]}_${bg.maBanGhi}.docx`)
}
