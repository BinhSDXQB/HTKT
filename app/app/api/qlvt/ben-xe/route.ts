/**
 * QV-10 bến xe: danh sách bến kèm tình trạng suy ra từ QĐ (GET, ?ngay=YYYY-MM-DD) và tạo bến (POST).
 * Xem: Phòng QLVT, Phòng QLKCHT, lãnh đạo Sở, quản trị. Ghi: cán bộ Phòng QLVT, quản trị.
 * Thiết kế: docs/qlvt/QV10_THIET_KE_BEN_XE.md.
 */
import { NextRequest, NextResponse } from 'next/server'
import { xacThucApiQuyen } from '@/lib/auth'
import { kiemYeuCauGhi, docDoiTuong } from '@/lib/qlvt/dong-bo-may-chu'
import { daCai067, coTheXemBenXe, coTheGhiBenXe, dsBen, taoBen, LoiBx } from '@/lib/qlvt/ben-xe-may-chu'
import { kiemBen, ngayHopLe } from '@/lib/qlvt/ben-xe'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const CHUA_CAI = { error: 'Chưa cài chức năng bến xe (migration 067)' }

function loi(e: unknown) {
  if (e instanceof LoiBx) return NextResponse.json({ error: e.message }, { status: e.status })
  console.error('[qlvt/ben-xe]', (e as Error)?.name ?? 'lỗi')
  return NextResponse.json({ error: 'Lỗi máy chủ' }, { status: 500 })
}

export async function GET(req: NextRequest) {
  const xt = await xacThucApiQuyen('qlvt/ben-xe', coTheXemBenXe, 'Chỉ Phòng QLVT, Phòng QLKCHT, lãnh đạo Sở xem được bến xe')
  if (xt.phanHoi) return xt.phanHoi
  const ngay = req.nextUrl.searchParams.get('ngay')
  if (ngay !== null && !ngayHopLe(ngay)) return NextResponse.json({ error: 'ngay phải là ngày có thật dạng YYYY-MM-DD' }, { status: 400 })
  try {
    if (!(await daCai067())) return NextResponse.json(CHUA_CAI, { status: 503 })
    return NextResponse.json({ ben: await dsBen(ngay ?? undefined) })
  } catch (e) {
    return loi(e)
  }
}

export async function POST(req: NextRequest) {
  const xt = await xacThucApiQuyen('qlvt/ben-xe', coTheGhiBenXe, 'Chỉ cán bộ Phòng QLVT được thêm bến xe')
  if (xt.phanHoi) return xt.phanHoi
  const sai = kiemYeuCauGhi(req)
  if (sai) return sai
  const b = await docDoiTuong(req)
  if (!b) return NextResponse.json({ error: 'Body phải là đối tượng JSON' }, { status: 400 })
  const kq = kiemBen(b)
  if (!kq.ok) return NextResponse.json({ error: 'Dữ liệu bến không hợp lệ', loi: kq.loi }, { status: 422 })
  try {
    if (!(await daCai067())) return NextResponse.json(CHUA_CAI, { status: 503 })
    return NextResponse.json({ ...(await taoBen(xt.user, kq.v)), canhBao: kq.canhBao })
  } catch (e) {
    return loi(e)
  }
}
