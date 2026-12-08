/**
 * QV-02 / VT-02: một đợt tập huấn. GET chi tiết (số định danh che, trừ người phụ trách/quản trị); PUT sửa thông tin đợt;
 * POST thao tác trong đợt theo `thaoTac`, mỗi thao tác kiểm quyền riêng:
 *   lop, dang_ky, hoc_vien, sua_hoc_vien, ket_qua, sua_ket_qua → cán bộ Phòng QLVT / quản trị
 *   cong_nhan                                               → lãnh đạo Phòng QLVT / quản trị, không công nhận kết quả mình nhập
 *   cap_gcn, thu_hoi_gcn                                    → người phụ trách tập huấn / quản trị
 */
import { NextRequest, NextResponse } from 'next/server'
import { xacThucApi, xacThucApiQuyen, type CurrentUser } from '@/lib/auth'
import { kiemYeuCauGhi, docDoiTuong } from '@/lib/qlvt/dong-bo-may-chu'
import {
  daCai060, coTheXemTapHuan, coTheGhiTapHuan, coTheCongNhan, laPhuTrach, chiTietDot, suaDot, ngayBatDauDot,
  taoLop, taoDangKy, taoHocVien, suaHocVien, nhapKetQua, suaKetQua, congNhan, capGcn, thuHoiGcn, LoiTh,
} from '@/lib/qlvt/tap-huan-may-chu'
import {
  kiemTraDotVao, kiemTraLopVao, kiemTraDangKyVao, kiemTraHocVienVao, kiemTraKetQuaVao, kiemTraQdVao, kiemTraGcnVao, maHopLe,
  type KetQuaVao,
} from '@/lib/qlvt/tap-huan-vao'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const CHUA_CAI = { error: 'Chưa cài chức năng tập huấn lái xe (migration 060)' }
const sai422 = (loi: string[]) => NextResponse.json({ error: 'Dữ liệu không hợp lệ', loi }, { status: 422 })

function loi(e: unknown) {
  if (e instanceof LoiTh) return NextResponse.json({ error: e.message, ma: e.ma }, { status: e.status })
  console.error('[qlvt/tap-huan/id]', (e as Error)?.name ?? 'lỗi') // không ghi thông điệp: có thể chứa dữ liệu cá nhân
  return NextResponse.json({ error: 'Lỗi máy chủ' }, { status: 500 })
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!maHopLe(id)) return NextResponse.json({ error: 'Mã đợt sai' }, { status: 400 })
  const xt = await xacThucApiQuyen('qlvt/tap-huan/id', coTheXemTapHuan, 'Chỉ Phòng QLVT, lãnh đạo Sở xem được tập huấn')
  if (xt.phanHoi) return xt.phanHoi
  try {
    if (!(await daCai060())) return NextResponse.json(CHUA_CAI, { status: 503 })
    const ct = await chiTietDot(id, await laPhuTrach(xt.user))
    return ct ? NextResponse.json(ct) : NextResponse.json({ error: 'Không có đợt này' }, { status: 404 })
  } catch (e) {
    return loi(e)
  }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!maHopLe(id)) return NextResponse.json({ error: 'Mã đợt sai' }, { status: 400 })
  const xt = await xacThucApiQuyen('qlvt/tap-huan/id', coTheGhiTapHuan, 'Chỉ cán bộ Phòng QLVT được sửa đợt tập huấn')
  if (xt.phanHoi) return xt.phanHoi
  const sai = kiemYeuCauGhi(req)
  if (sai) return sai
  const b = await docDoiTuong(req)
  if (!b) return NextResponse.json({ error: 'Body phải là đối tượng JSON' }, { status: 400 })
  const kq = kiemTraDotVao(b)
  if (!kq.ok) return sai422(kq.loi)
  try {
    if (!(await daCai060())) return NextResponse.json(CHUA_CAI, { status: 503 })
    await suaDot(xt.user, id, kq.v)
    return NextResponse.json({ ok: true, canhBao: kq.canhBao })
  } catch (e) {
    return loi(e)
  }
}

type ThaoTac = 'lop' | 'dang_ky' | 'hoc_vien' | 'sua_hoc_vien' | 'ket_qua' | 'sua_ket_qua' | 'cong_nhan' | 'cap_gcn' | 'thu_hoi_gcn'
const QUYEN: Record<ThaoTac, { kiem: (u: CurrentUser) => Promise<boolean>; thongBao: string }> = {
  lop: { kiem: coTheGhiTapHuan, thongBao: 'Chỉ cán bộ Phòng QLVT được nhập' },
  dang_ky: { kiem: coTheGhiTapHuan, thongBao: 'Chỉ cán bộ Phòng QLVT được nhập' },
  hoc_vien: { kiem: coTheGhiTapHuan, thongBao: 'Chỉ cán bộ Phòng QLVT được nhập' },
  sua_hoc_vien: { kiem: coTheGhiTapHuan, thongBao: 'Chỉ cán bộ Phòng QLVT được sửa' },
  ket_qua: { kiem: coTheGhiTapHuan, thongBao: 'Chỉ cán bộ Phòng QLVT được nhập kết quả' },
  sua_ket_qua: { kiem: coTheGhiTapHuan, thongBao: 'Chỉ cán bộ Phòng QLVT được sửa kết quả' },
  cong_nhan: { kiem: coTheCongNhan, thongBao: 'Chỉ lãnh đạo Phòng QLVT được ghi QĐ công nhận kết quả' },
  cap_gcn: { kiem: laPhuTrach, thongBao: 'Chỉ người được giao phụ trách tập huấn được cấp GCN' },
  thu_hoi_gcn: { kiem: laPhuTrach, thongBao: 'Chỉ người được giao phụ trách tập huấn được thu hồi GCN' },
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!maHopLe(id)) return NextResponse.json({ error: 'Mã đợt sai' }, { status: 400 })
  const sai = kiemYeuCauGhi(req)
  if (sai) return sai
  // QV-09 (Codex #3): quyền cụ thể phụ thuộc thaoTac trong body, nhưng phải xác thực đăng nhập TRƯỚC khi đọc body.
  const dn = await xacThucApi('qlvt/tap-huan/id')
  if (dn.phanHoi) return dn.phanHoi
  const b = await docDoiTuong(req)
  if (!b) return NextResponse.json({ error: 'Body phải là đối tượng JSON' }, { status: 400 })
  const tt = b.thaoTac
  if (typeof tt !== 'string' || !Object.hasOwn(QUYEN, tt)) return NextResponse.json({ error: 'Thao tác không hợp lệ' }, { status: 400 })
  const q = QUYEN[tt as ThaoTac]
  const xt = await xacThucApiQuyen('qlvt/tap-huan/id', q.kiem, q.thongBao)
  if (xt.phanHoi) return xt.phanHoi
  const u = xt.user
  try {
    if (!(await daCai060())) return NextResponse.json(CHUA_CAI, { status: 503 })
    const tra = <T,>(kq: KetQuaVao<T>, lam: (v: T) => Promise<unknown>) =>
      kq.ok
        ? lam(kq.v).then((r) => {
          const o = (r && typeof r === 'object' ? r : {}) as { canhBao?: string[] }
          return NextResponse.json({ ...o, ok: true, canhBao: [...kq.canhBao, ...(o.canhBao ?? [])] })
        })
        : Promise.resolve(sai422(kq.loi))
    switch (tt as ThaoTac) {
      case 'lop': return await tra(kiemTraLopVao(b), (v) => taoLop(u, id, v))
      case 'dang_ky': {
        const bd = await ngayBatDauDot(id)
        if (!bd) return NextResponse.json({ error: 'Không có đợt này' }, { status: 404 })
        return await tra(kiemTraDangKyVao(b, bd), (v) => taoDangKy(u, id, v))
      }
      case 'hoc_vien': return await tra(kiemTraHocVienVao(b), (v) => taoHocVien(u, id, v))
      case 'sua_hoc_vien': {
        if (!maHopLe(b.hocVienId)) return NextResponse.json({ error: 'Mã học viên sai' }, { status: 400 })
        const hv = b.hocVienId
        // Người không phụ trách chỉ thấy số định danh đã che: không cho đổi số định danh, giữ giá trị trong CSDL.
        const phuTrach = await laPhuTrach(u)
        const vao = phuTrach ? b : { ...b, soDinhDanh: undefined }
        return await tra(kiemTraHocVienVao(vao), (v) => suaHocVien(u, id, hv, v, !phuTrach))
      }
      case 'ket_qua': return await tra(kiemTraKetQuaVao(b), (v) => nhapKetQua(u, id, v, b.xacNhanLichNghi === true))
      case 'sua_ket_qua': {
        if (!maHopLe(b.ketQuaId)) return NextResponse.json({ error: 'Mã kết quả sai' }, { status: 400 })
        const kqId = b.ketQuaId
        return await tra(kiemTraKetQuaVao({ ...b, hocVienId: kqId }), (v) => suaKetQua(u, id, kqId, v, b.xacNhanLichNghi === true))
      }
      case 'cong_nhan': return await tra(kiemTraQdVao(b), (v) => congNhan(u, id, v))
      case 'cap_gcn': return await tra(kiemTraGcnVao(b), (v) => capGcn(u, id, v))
      case 'thu_hoi_gcn': {
        if (!maHopLe(b.gcnId)) return NextResponse.json({ error: 'Mã GCN sai' }, { status: 400 })
        const lyDo = typeof b.lyDo === 'string' ? b.lyDo.trim() : ''
        if (!lyDo || lyDo.length > 1000) return sai422(['Ghi lý do thu hồi (tối đa 1000 ký tự)'])
        await thuHoiGcn(u, id, b.gcnId, lyDo)
        return NextResponse.json({ ok: true })
      }
    }
  } catch (e) {
    return loi(e)
  }
}
