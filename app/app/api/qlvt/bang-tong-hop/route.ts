/**
 * VT-08b: tạo bảng tổng hợp QLVT (mẫu + kỳ) hoặc nhân bản (tuBangId: BAN_SUA từ bảng đã chốt / KY_MOI). Chỉ lãnh đạo Phòng
 * QLVT; CSDL kiểm lại bằng trigger 064 và tự ghi nhật ký. Thiết kế: docs/qlvt/VT08_BANG_LAM_VIEC_THIET_KE.md §5, §14.
 */
import { NextRequest, NextResponse } from 'next/server'
import { xacThucApiQuyen } from '@/lib/auth'
import { daCai061, kiemYeuCauGhi, docDoiTuong } from '@/lib/qlvt/dong-bo-may-chu'
import { daCai062 } from '@/lib/qlvt/danh-sach-may-chu'
import { daCai063, coTheHieuChinh } from '@/lib/qlvt/hieu-chinh-may-chu'
import { daCai064, taoBang, nhanBan, LoiBang } from '@/lib/qlvt/bang-tong-hop-may-chu'
import { kiemTaoBang, kiemNhanBan } from '@/lib/qlvt/bang-tong-hop'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  const xt = await xacThucApiQuyen('qlvt/bang-tong-hop', coTheHieuChinh, 'Chỉ lãnh đạo Phòng QLVT được lập bảng tổng hợp')
  if (xt.phanHoi) return xt.phanHoi
  const sai = kiemYeuCauGhi(req)
  if (sai) return sai
  const b = await docDoiTuong(req)
  if (!b) return NextResponse.json({ error: 'Body phải là đối tượng JSON' }, { status: 400 })
  const laNhanBan = b.tuBangId !== undefined
  const kq = laNhanBan ? kiemNhanBan(b) : kiemTaoBang(b)
  if (!kq.ok) return NextResponse.json({ error: 'Yêu cầu không hợp lệ', loi: kq.loi }, { status: 422 })
  try {
    if (!(await daCai061()) || !(await daCai062()) || !(await daCai063()) || !(await daCai064())) {
      return NextResponse.json({ error: 'Chưa cài chức năng bảng tổng hợp QLVT (migration 064)' }, { status: 503 })
    }
    const r = 'nb' in kq ? await nhanBan(xt.user, kq.nb) : await taoBang(xt.user, kq.vao, kq.mau)
    return NextResponse.json({ id: r.id, phienBan: 1 })
  } catch (e) {
    if (e instanceof LoiBang) return NextResponse.json({ error: e.message }, { status: e.status })
    console.error('[qlvt/bang-tong-hop]', String((e as Error)?.message ?? e).slice(0, 200))
    return NextResponse.json({ error: 'Lỗi máy chủ' }, { status: 500 })
  }
}
