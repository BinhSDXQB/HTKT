/**
 * VT-08a: cập nhật một hiệu chỉnh còn hiệu lực — DONG (đóng, có lý do), GIU_CUA_TOI (xung đột: giữ số của lãnh đạo phòng,
 * ghi nhận giá trị QLVT hiện tại làm mốc), SUA_LAI (sửa giá trị/lý do). Khoá lạc quan bằng phienBan. Chỉ lãnh đạo Phòng QLVT.
 */
import { NextRequest, NextResponse } from 'next/server'
import { xacThucApiQuyen } from '@/lib/auth'
import { daCai061, kiemYeuCauGhi, docDoiTuong } from '@/lib/qlvt/dong-bo-may-chu'
import { daCai062 } from '@/lib/qlvt/danh-sach-may-chu'
import { daCai063, coTheHieuChinh, capNhatHc, LoiHc } from '@/lib/qlvt/hieu-chinh-may-chu'
import { kiemThaoTac } from '@/lib/qlvt/hieu-chinh'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^[1-9][0-9]{0,17}$/.test(id)) return NextResponse.json({ error: 'Mã hiệu chỉnh sai' }, { status: 400 })
  const xt = await xacThucApiQuyen('qlvt/hieu-chinh/id', coTheHieuChinh, 'Chỉ lãnh đạo Phòng QLVT được hiệu chỉnh số liệu')
  if (xt.phanHoi) return xt.phanHoi
  const sai = kiemYeuCauGhi(req)
  if (sai) return sai
  const b = await docDoiTuong(req)
  if (!b) return NextResponse.json({ error: 'Body phải là đối tượng JSON' }, { status: 400 })
  const kq = kiemThaoTac(b)
  if (!kq.ok) return NextResponse.json({ error: 'Yêu cầu không hợp lệ', loi: kq.loi }, { status: 422 })
  try {
    if (!(await daCai061()) || !(await daCai062()) || !(await daCai063())) {
      return NextResponse.json({ error: 'Chưa cài chức năng hiệu chỉnh số liệu QLVT (migration 063)' }, { status: 503 })
    }
    const r = await capNhatHc(xt.user, id, kq.phienBan, kq.tt)
    return NextResponse.json({ id, phienBan: r.phienBan })
  } catch (e) {
    if (e instanceof LoiHc) return NextResponse.json({ error: e.message }, { status: e.status })
    console.error('[qlvt/hieu-chinh/id]', String((e as Error)?.message ?? e).slice(0, 200))
    return NextResponse.json({ error: 'Lỗi máy chủ' }, { status: 500 })
  }
}
