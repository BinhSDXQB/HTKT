/**
 * QV-02 / VT-02: người được giao phụ trách tập huấn (xem đủ số định danh lái xe, cấp và in GCN — quyết định 8.6).
 * GET danh sách + ứng viên; POST { userId, giao: true|false }. Chỉ lãnh đạo Phòng QLVT hoặc quản trị.
 */
import { NextRequest, NextResponse } from 'next/server'
import { xacThucApiQuyen } from '@/lib/auth'
import { kiemYeuCauGhi, docDoiTuong } from '@/lib/qlvt/dong-bo-may-chu'
import { daCai060, coTheGiaoPhuTrach, dsPhuTrach, ungVienPhuTrach, giaoPhuTrach, LoiTh } from '@/lib/qlvt/tap-huan-may-chu'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const THONG_BAO = 'Chỉ lãnh đạo Phòng QLVT hoặc quản trị được giao phụ trách tập huấn'

function loi(e: unknown) {
  if (e instanceof LoiTh) return NextResponse.json({ error: e.message, ma: e.ma }, { status: e.status })
  console.error('[qlvt/tap-huan/phu-trach]', (e as Error)?.name ?? 'lỗi') // không ghi thông điệp: có thể chứa dữ liệu cá nhân
  return NextResponse.json({ error: 'Lỗi máy chủ' }, { status: 500 })
}

export async function GET() {
  const xt = await xacThucApiQuyen('qlvt/tap-huan/phu-trach', coTheGiaoPhuTrach, THONG_BAO)
  if (xt.phanHoi) return xt.phanHoi
  try {
    if (!(await daCai060())) return NextResponse.json({ error: 'Chưa cài chức năng tập huấn lái xe (migration 060)' }, { status: 503 })
    const [ds, ungVien] = await Promise.all([dsPhuTrach(), ungVienPhuTrach()])
    return NextResponse.json({ ds, ungVien })
  } catch (e) {
    return loi(e)
  }
}

export async function POST(req: NextRequest) {
  const xt = await xacThucApiQuyen('qlvt/tap-huan/phu-trach', coTheGiaoPhuTrach, THONG_BAO)
  if (xt.phanHoi) return xt.phanHoi
  const sai = kiemYeuCauGhi(req)
  if (sai) return sai
  const b = await docDoiTuong(req)
  if (!b || typeof b.userId !== 'string' || !b.userId || b.userId.length > 100 || typeof b.giao !== 'boolean') {
    return NextResponse.json({ error: 'Cần userId và giao (true/false)' }, { status: 400 })
  }
  try {
    if (!(await daCai060())) return NextResponse.json({ error: 'Chưa cài chức năng tập huấn lái xe (migration 060)' }, { status: 503 })
    await giaoPhuTrach(xt.user, b.userId, b.giao)
    return NextResponse.json({ ok: true })
  } catch (e) {
    return loi(e)
  }
}
