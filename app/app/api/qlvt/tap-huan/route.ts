/**
 * QV-02 / VT-02: danh sách đợt tập huấn lái xe KDVT (GET) và tạo đợt (POST). Xem: cán bộ Phòng QLVT, lãnh đạo Sở, quản
 * trị. Tạo: cán bộ Phòng QLVT, quản trị. Thiết kế: docs/qlvt/QLVT_BUOC1_TAP_HUAN_THIET_KE.md.
 */
import { NextRequest, NextResponse } from 'next/server'
import { xacThucApiQuyen } from '@/lib/auth'
import { kiemYeuCauGhi, docDoiTuong } from '@/lib/qlvt/dong-bo-may-chu'
import { daCai060, coTheXemTapHuan, coTheGhiTapHuan, dsDot, taoDot, LoiTh } from '@/lib/qlvt/tap-huan-may-chu'
import { kiemTraDotVao } from '@/lib/qlvt/tap-huan-vao'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const CHUA_CAI = { error: 'Chưa cài chức năng tập huấn lái xe (migration 060)' }

function loi(nhan: string, e: unknown) {
  if (e instanceof LoiTh) return NextResponse.json({ error: e.message, ma: e.ma }, { status: e.status })
  console.error(`[${nhan}]`, (e as Error)?.name ?? 'lỗi') // không ghi thông điệp: có thể chứa dữ liệu cá nhân
  return NextResponse.json({ error: 'Lỗi máy chủ' }, { status: 500 })
}

export async function GET() {
  const xt = await xacThucApiQuyen('qlvt/tap-huan', coTheXemTapHuan, 'Chỉ Phòng QLVT, lãnh đạo Sở xem được tập huấn')
  if (xt.phanHoi) return xt.phanHoi
  try {
    if (!(await daCai060())) return NextResponse.json(CHUA_CAI, { status: 503 })
    return NextResponse.json({ dot: await dsDot() })
  } catch (e) {
    return loi('qlvt/tap-huan', e)
  }
}

export async function POST(req: NextRequest) {
  const xt = await xacThucApiQuyen('qlvt/tap-huan', coTheGhiTapHuan, 'Chỉ cán bộ Phòng QLVT được tạo đợt tập huấn')
  if (xt.phanHoi) return xt.phanHoi
  const sai = kiemYeuCauGhi(req)
  if (sai) return sai
  const b = await docDoiTuong(req)
  if (!b) return NextResponse.json({ error: 'Body phải là đối tượng JSON' }, { status: 400 })
  const kq = kiemTraDotVao(b)
  if (!kq.ok) return NextResponse.json({ error: 'Dữ liệu đợt không hợp lệ', loi: kq.loi }, { status: 422 })
  try {
    if (!(await daCai060())) return NextResponse.json(CHUA_CAI, { status: 503 })
    const r = await taoDot(xt.user, kq.v)
    return NextResponse.json({ id: r.id, canhBao: kq.canhBao })
  } catch (e) {
    return loi('qlvt/tap-huan', e)
  }
}
