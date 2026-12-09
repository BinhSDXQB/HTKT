/**
 * QV-10 bến xe: đơn vị khai thác bến (trung tâm trực thuộc Sở hoặc doanh nghiệp/HTX). GET danh sách (người xem bến xe);
 * POST thêm (cán bộ Phòng QLVT, quản trị). Trung tâm chỉ chọn được trong danh sách trung tâm bến xe (Codex 067 #12).
 */
import { NextRequest, NextResponse } from 'next/server'
import { xacThucApiQuyen } from '@/lib/auth'
import { kiemYeuCauGhi, docDoiTuong } from '@/lib/qlvt/dong-bo-may-chu'
import { daCai067, coTheXemBenXe, coTheGhiBenXe, dsChuThe, dsTrungTamChuaCo, taoChuThe, LoiBx } from '@/lib/qlvt/ben-xe-may-chu'
import { kiemChuThe } from '@/lib/qlvt/ben-xe'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const CHUA_CAI = { error: 'Chưa cài chức năng bến xe (migration 067)' }

function loi(e: unknown) {
  if (e instanceof LoiBx) return NextResponse.json({ error: e.message }, { status: e.status })
  console.error('[qlvt/ben-xe/chu-the]', (e as Error)?.name ?? 'lỗi')
  return NextResponse.json({ error: 'Lỗi máy chủ' }, { status: 500 })
}

export async function GET() {
  const xt = await xacThucApiQuyen('qlvt/ben-xe/chu-the', coTheXemBenXe, 'Không có quyền xem bến xe')
  if (xt.phanHoi) return xt.phanHoi
  try {
    if (!(await daCai067())) return NextResponse.json(CHUA_CAI, { status: 503 })
    const [chuThe, trungTamChuaCo] = await Promise.all([dsChuThe(), dsTrungTamChuaCo()])
    return NextResponse.json({ chuThe, trungTamChuaCo })
  } catch (e) {
    return loi(e)
  }
}

export async function POST(req: NextRequest) {
  const xt = await xacThucApiQuyen('qlvt/ben-xe/chu-the', coTheGhiBenXe, 'Chỉ cán bộ Phòng QLVT được thêm đơn vị khai thác')
  if (xt.phanHoi) return xt.phanHoi
  const sai = kiemYeuCauGhi(req)
  if (sai) return sai
  const b = await docDoiTuong(req)
  if (!b) return NextResponse.json({ error: 'Body phải là đối tượng JSON' }, { status: 400 })
  const kq = kiemChuThe(b)
  if (!kq.ok) return NextResponse.json({ error: 'Dữ liệu không hợp lệ', loi: kq.loi }, { status: 422 })
  try {
    if (!(await daCai067())) return NextResponse.json(CHUA_CAI, { status: 503 })
    return NextResponse.json(await taoChuThe(xt.user, kq.v))
  } catch (e) {
    return loi(e)
  }
}
