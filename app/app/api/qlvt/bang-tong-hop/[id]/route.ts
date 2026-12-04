/**
 * VT-08b: một thao tác trên bảng tổng hợp QLVT NHÁP — SUA_TIEU_DE, SUA_O, THEM_HANG, SUA_HANG, AN_HANG, DOI_THU_TU, TINH_LAI,
 * CHOT, XOA (mềm). Khoá lạc quan bằng phienBan. Chỉ lãnh đạo Phòng QLVT; CSDL kiểm lại (trigger 064) và tự ghi nhật ký.
 */
import { NextRequest, NextResponse } from 'next/server'
import { xacThucApiQuyen } from '@/lib/auth'
import { daCai061, kiemYeuCauGhi, docDoiTuong } from '@/lib/qlvt/dong-bo-may-chu'
import { daCai062 } from '@/lib/qlvt/danh-sach-may-chu'
import { daCai063, coTheHieuChinh } from '@/lib/qlvt/hieu-chinh-may-chu'
import { daCai064, thaoTacBang, LoiBang } from '@/lib/qlvt/bang-tong-hop-may-chu'
import { kiemThaoTacBang } from '@/lib/qlvt/bang-tong-hop'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^[1-9][0-9]{0,17}$/.test(id)) return NextResponse.json({ error: 'Mã bảng sai' }, { status: 400 })
  const xt = await xacThucApiQuyen('qlvt/bang-tong-hop/id', coTheHieuChinh, 'Chỉ lãnh đạo Phòng QLVT được sửa bảng tổng hợp')
  if (xt.phanHoi) return xt.phanHoi
  const sai = kiemYeuCauGhi(req)
  if (sai) return sai
  const b = await docDoiTuong(req)
  if (!b) return NextResponse.json({ error: 'Body phải là đối tượng JSON' }, { status: 400 })
  const kq = kiemThaoTacBang(b)
  if (!kq.ok) return NextResponse.json({ error: 'Yêu cầu không hợp lệ', loi: kq.loi }, { status: 422 })
  try {
    if (!(await daCai061()) || !(await daCai062()) || !(await daCai063()) || !(await daCai064())) {
      return NextResponse.json({ error: 'Chưa cài chức năng bảng tổng hợp QLVT (migration 064)' }, { status: 503 })
    }
    const r = await thaoTacBang(xt.user, id, kq.phienBan, kq.tt)
    return NextResponse.json({ id, phienBan: r.phienBan })
  } catch (e) {
    if (e instanceof LoiBang) return NextResponse.json({ error: e.message }, { status: e.status })
    console.error('[qlvt/bang-tong-hop/id]', String((e as Error)?.message ?? e).slice(0, 200))
    return NextResponse.json({ error: 'Lỗi máy chủ' }, { status: 500 })
  }
}
