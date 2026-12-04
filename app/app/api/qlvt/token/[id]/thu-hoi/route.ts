/**
 * VT-05: thu hồi token đồng bộ QLVT. Được: lãnh đạo Phòng QLVT / lãnh đạo Sở / quản trị, hoặc chính chủ token.
 * Thu hồi một lần, phải có lý do; thời điểm do CSDL đặt (trigger qlvt_token_bv).
 */
import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { xacThucApiQuyen } from '@/lib/auth'
import { chuanTen } from '@/lib/qlvt/dong-bo'
import { daCai061, coTheXem, coTheDuyet, ghiLoi, kiemYeuCauGhi, docDoiTuong } from '@/lib/qlvt/dong-bo-may-chu'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const xt = await xacThucApiQuyen('qlvt/token/thu-hoi', coTheXem)
  if (xt.phanHoi) return xt.phanHoi
  const sai = kiemYeuCauGhi(req)
  if (sai) return sai
  const b = await docDoiTuong(req)
  if (!b) return NextResponse.json({ error: 'Body phải là đối tượng JSON' }, { status: 400 })
  const lyDo = chuanTen(b.lyDo)
  if (!lyDo || lyDo.length > 300) return NextResponse.json({ error: 'Phải ghi lý do thu hồi (tối đa 300 ký tự)' }, { status: 400 })
  try {
    if (!(await daCai061())) return NextResponse.json({ error: 'Chưa cài chức năng đồng bộ QLVT' }, { status: 503 })
    const quanLy = await coTheDuyet(xt.user)
    const kq = await db.$transaction(async (tx) => {
      const t = await tx.$queryRaw<{ userId: string; thuHoi: boolean }[]>`
        select "userId", "thuHoiLuc" is not null as "thuHoi" from qlvt_token where id = ${id} for update`
      if (!t[0]) return { status: 404, error: 'Không có token này' }
      if (!quanLy && t[0].userId !== xt.user.id) return { status: 403, error: 'Chỉ thu hồi được token của mình' }
      if (t[0].thuHoi) return { status: 409, error: 'Token đã thu hồi' }
      await tx.$executeRaw`update qlvt_token set "thuHoiBoiId" = ${xt.user.id}, "lyDoThuHoi" = ${lyDo} where id = ${id}`
      await tx.auditLog.create({
        data: { userId: xt.user.id, action: 'QLVT_THU_HOI_TOKEN', module: 'qlvt', targetId: id, targetType: 'qlvt_token',
          detail: JSON.stringify({ lyDo }) },
      })
      return { status: 200 }
    })
    if (kq.status !== 200) return NextResponse.json({ error: kq.error }, { status: kq.status })
    return NextResponse.json({ ok: true })
  } catch (e) {
    ghiLoi('lỗi thu hồi token', e)
    return NextResponse.json({ error: 'Lỗi máy chủ khi thu hồi token' }, { status: 500 })
  }
}
