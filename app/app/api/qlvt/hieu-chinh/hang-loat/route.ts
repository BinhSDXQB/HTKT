/**
 * VT-08b: loại hàng loạt giấy QLVT (đã quá hạn nhưng QLVT còn ghi hiệu lực / bản sao trùng cùng khoá). Chỉ lãnh đạo Phòng
 * QLVT (theo chức vụ); CSDL kiểm lại bằng trigger 063 và ghi nhật ký từng hiệu chỉnh. Hai bước: xemTruoc = true (đếm + mẫu,
 * không ghi) rồi xemTruoc = false kèm soDuKien. Thiết kế: docs/qlvt/VT08_BANG_LAM_VIEC_THIET_KE.md §14.
 */
import { NextRequest, NextResponse } from 'next/server'
import { xacThucApiQuyen } from '@/lib/auth'
import { daCai061, kiemYeuCauGhi, docDoiTuong } from '@/lib/qlvt/dong-bo-may-chu'
import { daCai062, homNay } from '@/lib/qlvt/danh-sach-may-chu'
import { daCai063, coTheHieuChinh, loaiHangLoat, LoiHc } from '@/lib/qlvt/hieu-chinh-may-chu'
import { kiemHangLoat } from '@/lib/qlvt/hieu-chinh'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  const xt = await xacThucApiQuyen('qlvt/hieu-chinh/hang-loat', coTheHieuChinh, 'Chỉ lãnh đạo Phòng QLVT được hiệu chỉnh số liệu')
  if (xt.phanHoi) return xt.phanHoi
  const sai = kiemYeuCauGhi(req)
  if (sai) return sai
  const b = await docDoiTuong(req)
  if (!b) return NextResponse.json({ error: 'Body phải là đối tượng JSON' }, { status: 400 })
  const kq = kiemHangLoat(b, homNay())
  if (!kq.ok) return NextResponse.json({ error: 'Yêu cầu loại hàng loạt không hợp lệ', loi: kq.loi }, { status: 422 })
  try {
    if (!(await daCai061()) || !(await daCai062()) || !(await daCai063())) {
      return NextResponse.json({ error: 'Chưa cài chức năng hiệu chỉnh số liệu QLVT (migration 063)' }, { status: 503 })
    }
    return NextResponse.json(await loaiHangLoat(xt.user, kq.yc))
  } catch (e) {
    if (e instanceof LoiHc) return NextResponse.json({ error: e.message }, { status: e.status })
    console.error('[qlvt/hieu-chinh/hang-loat]', String((e as Error)?.message ?? e).slice(0, 200))
    return NextResponse.json({ error: 'Lỗi máy chủ' }, { status: 500 })
  }
}
