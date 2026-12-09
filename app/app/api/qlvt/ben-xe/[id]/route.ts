/**
 * QV-10 bến xe: một bến. GET chi tiết (Phòng QLVT, QLKCHT, lãnh đạo Sở, quản trị); PUT sửa thông tin bến; POST thao tác
 * theo `thaoTac` (ma, khai_thac, dong_khoang, qd, bien_ban, cam_ket, hoan_thanh, huy) — mọi thao tác ghi: cán bộ
 * Phòng QLVT hoặc quản trị. Mọi bản ghi con phải thuộc đúng bến trong đường dẫn (máy chủ + FK tổng hợp CSDL).
 */
import { NextRequest, NextResponse } from 'next/server'
import { xacThucApiQuyen } from '@/lib/auth'
import { kiemYeuCauGhi, docDoiTuong } from '@/lib/qlvt/dong-bo-may-chu'
import {
  daCai067, coTheXemBenXe, coTheGhiBenXe, chiTietBen, loaiCuaBen, suaBen, themMa, themKhaiThac, dongKhoang, taoQd,
  taoBienBan, taoCamKet, hoanThanhCamKet, huy, LoiBx,
} from '@/lib/qlvt/ben-xe-may-chu'
import {
  idHopLe, ngayHopLe, kiemBen, kiemMa, kiemKhaiThac, kiemQd, kiemBienBan, kiemCamKet, kiemHoanThanh, kiemHuy, type KetQuaVao,
} from '@/lib/qlvt/ben-xe'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const CHUA_CAI = { error: 'Chưa cài chức năng bến xe (migration 067)' }
const sai422 = (loi: string[]) => NextResponse.json({ error: 'Dữ liệu không hợp lệ', loi }, { status: 422 })

function loi(e: unknown) {
  if (e instanceof LoiBx) return NextResponse.json({ error: e.message }, { status: e.status })
  console.error('[qlvt/ben-xe/id]', (e as Error)?.name ?? 'lỗi')
  return NextResponse.json({ error: 'Lỗi máy chủ' }, { status: 500 })
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!idHopLe(id)) return NextResponse.json({ error: 'Mã bến sai' }, { status: 400 })
  const xt = await xacThucApiQuyen('qlvt/ben-xe/id', coTheXemBenXe, 'Chỉ Phòng QLVT, Phòng QLKCHT, lãnh đạo Sở xem được bến xe')
  if (xt.phanHoi) return xt.phanHoi
  const ngay = req.nextUrl.searchParams.get('ngay')
  if (ngay !== null && !ngayHopLe(ngay)) return NextResponse.json({ error: 'ngay phải là ngày có thật dạng YYYY-MM-DD' }, { status: 400 })
  try {
    if (!(await daCai067())) return NextResponse.json(CHUA_CAI, { status: 503 })
    const ct = await chiTietBen(id, ngay ?? undefined)
    return ct ? NextResponse.json(ct) : NextResponse.json({ error: 'Không có bến này' }, { status: 404 })
  } catch (e) {
    return loi(e)
  }
}

async function docGhi(req: NextRequest, id: string) {
  if (!idHopLe(id)) return { phanHoi: NextResponse.json({ error: 'Mã bến sai' }, { status: 400 }) }
  const xt = await xacThucApiQuyen('qlvt/ben-xe/id', coTheGhiBenXe, 'Chỉ cán bộ Phòng QLVT được sửa dữ liệu bến xe')
  if (xt.phanHoi) return { phanHoi: xt.phanHoi }
  const sai = kiemYeuCauGhi(req)
  if (sai) return { phanHoi: sai }
  const b = await docDoiTuong(req)
  if (!b) return { phanHoi: NextResponse.json({ error: 'Body phải là đối tượng JSON' }, { status: 400 }) }
  if (!(await daCai067())) return { phanHoi: NextResponse.json(CHUA_CAI, { status: 503 }) }
  return { user: xt.user, b }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  try {
    const d = await docGhi(req, id)
    if (d.phanHoi) return d.phanHoi
    // Loại bến không sửa được (bất biến ở CSDL): kiểm với loại hiện tại.
    const loai = await loaiCuaBen(id)
    if (!loai) return NextResponse.json({ error: 'Không có bến này' }, { status: 404 })
    const kq = kiemBen({ ...d.b, loaiBen: loai, ma: null, khaiThac: null })
    if (!kq.ok) return sai422(kq.loi)
    await suaBen(d.user, id, kq.v)
    return NextResponse.json({ ok: true })
  } catch (e) {
    return loi(e)
  }
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  try {
    const d = await docGhi(req, id)
    if (d.phanHoi) return d.phanHoi
    const { user: u, b } = d
    const chay = async <T>(kq: KetQuaVao<T>, fn: (v: T) => Promise<unknown>) => {
      if (!kq.ok) return sai422(kq.loi)
      const r = await fn(kq.v)
      return NextResponse.json({ ok: true, ...(r && typeof r === 'object' ? r : {}), canhBao: kq.canhBao })
    }
    switch (b.thaoTac) {
      case 'ma': return await chay(kiemMa(b), (v) => themMa(u, id, v))
      case 'khai_thac': return await chay(kiemKhaiThac(b), (v) => themKhaiThac(u, id, v))
      case 'dong_khoang': {
        const bang = b.bang === 'ma' || b.bang === 'khai_thac' ? b.bang : null
        const den = ngayHopLe(b.denNgay) ? b.denNgay : null
        if (!bang || !idHopLe(b.id) || !den) return sai422(['Thiếu loại khoảng, bản ghi, hoặc ngày kết thúc không phải ngày có thật'])
        await dongKhoang(u, id, bang, b.id, den)
        return NextResponse.json({ ok: true })
      }
      case 'qd': {
        const loai = await loaiCuaBen(id)
        if (!loai) return NextResponse.json({ error: 'Không có bến này' }, { status: 404 })
        return await chay(kiemQd(b, loai), (v) => taoQd(u, id, v))
      }
      case 'bien_ban': return await chay(kiemBienBan(b), (v) => taoBienBan(u, id, v))
      case 'cam_ket': return await chay(kiemCamKet(b), (v) => taoCamKet(u, id, v))
      case 'hoan_thanh': return await chay(kiemHoanThanh(b), (v) => hoanThanhCamKet(u, id, v))
      case 'huy': return await chay(kiemHuy(b), (v) => huy(u, id, v))
      default: return NextResponse.json({ error: 'thaoTac không hợp lệ' }, { status: 400 })
    }
  } catch (e) {
    return loi(e)
  }
}
