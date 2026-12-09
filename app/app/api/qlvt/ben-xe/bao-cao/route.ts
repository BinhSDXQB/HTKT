/**
 * QV-10 bến xe: báo cáo tháng (TT 36/2024 Đ46, Phụ lục XVI), Phòng QLVT nhập từ PDF đơn vị gửi.
 * GET: danh sách báo cáo; ?chuTheId=&ky=YYYY-MM → các bến đơn vị đó khai thác trong kỳ (dựng bảng nhập).
 * POST: nhập báo cáo (phiên bản tự tăng), hoặc { thaoTac: 'huy', id, lyDo } huỷ một báo cáo nhập sai.
 */
import { NextRequest, NextResponse } from 'next/server'
import { xacThucApiQuyen } from '@/lib/auth'
import { kiemYeuCauGhi, docDoiTuong } from '@/lib/qlvt/dong-bo-may-chu'
import { daCai067, coTheXemBenXe, coTheGhiBenXe, dsBaoCao, benCuaChuThe, taoBaoCao, huy, LoiBx } from '@/lib/qlvt/ben-xe-may-chu'
import { idHopLe, kiemBaoCao, kiemHuy } from '@/lib/qlvt/ben-xe'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const CHUA_CAI = { error: 'Chưa cài chức năng bến xe (migration 067)' }

function loi(e: unknown) {
  if (e instanceof LoiBx) return NextResponse.json({ error: e.message }, { status: e.status })
  console.error('[qlvt/ben-xe/bao-cao]', (e as Error)?.name ?? 'lỗi')
  return NextResponse.json({ error: 'Lỗi máy chủ' }, { status: 500 })
}

export async function GET(req: NextRequest) {
  const xt = await xacThucApiQuyen('qlvt/ben-xe/bao-cao', coTheXemBenXe, 'Không có quyền xem bến xe')
  if (xt.phanHoi) return xt.phanHoi
  const sp = req.nextUrl.searchParams
  const chuTheId = sp.get('chuTheId'), ky = sp.get('ky')
  try {
    if (!(await daCai067())) return NextResponse.json(CHUA_CAI, { status: 503 })
    if (chuTheId !== null || ky !== null) {
      if (!idHopLe(chuTheId) || !ky || !/^\d{4}-(0[1-9]|1[0-2])$/.test(ky)) return NextResponse.json({ error: 'chuTheId hoặc ky (YYYY-MM) sai' }, { status: 400 })
      return NextResponse.json({ ben: await benCuaChuThe(chuTheId, `${ky}-01`) })
    }
    return NextResponse.json({ baoCao: await dsBaoCao() })
  } catch (e) {
    return loi(e)
  }
}

export async function POST(req: NextRequest) {
  const xt = await xacThucApiQuyen('qlvt/ben-xe/bao-cao', coTheGhiBenXe, 'Chỉ cán bộ Phòng QLVT được nhập báo cáo bến xe')
  if (xt.phanHoi) return xt.phanHoi
  const sai = kiemYeuCauGhi(req)
  if (sai) return sai
  const b = await docDoiTuong(req)
  if (!b) return NextResponse.json({ error: 'Body phải là đối tượng JSON' }, { status: 400 })
  try {
    if (b.thaoTac === 'huy') {
      const kq = kiemHuy({ ...b, bang: 'bc' })
      if (!kq.ok) return NextResponse.json({ error: 'Dữ liệu không hợp lệ', loi: kq.loi }, { status: 422 })
      if (!(await daCai067())) return NextResponse.json(CHUA_CAI, { status: 503 })
      await huy(xt.user, null, kq.v)
      return NextResponse.json({ ok: true })
    }
    const kq = kiemBaoCao(b)
    if (!kq.ok) return NextResponse.json({ error: 'Dữ liệu báo cáo không hợp lệ', loi: kq.loi }, { status: 422 })
    if (!(await daCai067())) return NextResponse.json(CHUA_CAI, { status: 503 })
    return NextResponse.json({ ...(await taoBaoCao(xt.user, kq.v)), canhBao: kq.canhBao })
  } catch (e) {
    return loi(e)
  }
}
