import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireDeptAccess } from '@/lib/auth'
import { PHONG_QLVT } from '@/lib/qlvt/dong-bo-may-chu'
import { daCai060, chiTietDot, quyenTapHuan } from '@/lib/qlvt/tap-huan-may-chu'
import { maHopLe } from '@/lib/qlvt/tap-huan-vao'
import { hienNgay } from '@/lib/form-thong-minh/ngay-lam-viec'
import { ChiTietDot, FormDot, NhanTrangThai } from '@/components/qlvt/tap-huan'

export const dynamic = 'force-dynamic'

export default async function DotTapHuanPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireDeptAccess(PHONG_QLVT)
  const { id } = await params
  if (!maHopLe(id) || !(await daCai060())) notFound()
  const quyen = await quyenTapHuan(user)
  const dl = await chiTietDot(id, quyen.phuTrach)
  if (!dl) notFound()
  const d = dl.dot
  const banDau = Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v == null ? '' : String(v)]))
  return (
    <div className="p-6 space-y-4 max-w-6xl mx-auto">
      <nav className="text-xs text-muted-foreground">
        <Link className="underline" href="/dashboard/phong-ql-vt">Phòng Quản lý vận tải</Link> ›{' '}
        <Link className="underline" href="/dashboard/phong-ql-vt/tap-huan">Tập huấn lái xe KDVT</Link> › {d.ten}
      </nav>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-semibold">{d.ten}</h1>
        <NhanTrangThai tt={d.trangThai} />
        {d.daChot && <span className="text-xs text-muted-foreground">Đã có QĐ công nhận hoặc biên bản tổng kết: hồ sơ lưu 05 năm, không xoá kết quả</span>}
      </div>
      <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2 lg:grid-cols-3">
        <div><dt className="inline text-muted-foreground">Thời gian: </dt><dd className="inline">{hienNgay(d.ngayBatDau)} – {hienNgay(d.ngayKetThuc)}</dd></div>
        <div><dt className="inline text-muted-foreground">Địa điểm: </dt><dd className="inline">{d.diaDiem ?? '—'}</dd></div>
        <div><dt className="inline text-muted-foreground">Đơn vị phối hợp: </dt><dd className="inline">{d.donViPhoiHop ?? '—'}</dd></div>
        <div><dt className="inline text-muted-foreground">Thông báo kế hoạch: </dt><dd className="inline">{d.soVbThongBao ? `${d.soVbThongBao} ngày ${hienNgay(d.ngayThongBao)}` : '—'}</dd></div>
        <div><dt className="inline text-muted-foreground">QĐ tổ chức: </dt><dd className="inline">{d.soQdToChuc ? `${d.soQdToChuc} ngày ${hienNgay(d.ngayQdToChuc)}` : '—'}</dd></div>
        <div><dt className="inline text-muted-foreground">Biên bản tổng kết: </dt><dd className="inline">{d.ngayBienBanTongKet ? hienNgay(d.ngayBienBanTongKet) : '—'}</dd></div>
      </dl>
      {quyen.ghi && <FormDot dotId={d.id} banDau={banDau} />}
      <ChiTietDot dl={dl} quyen={quyen} userId={user.id} />
    </div>
  )
}
