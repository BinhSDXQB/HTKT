import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { requireDeptAccessAny } from '@/lib/auth'
import { PHONG_QLVT } from '@/lib/qlvt/dong-bo-may-chu'
import { daCai067, coTheXemBenXe, chiTietBen, coTheGhiBenXe, dsChuThe, dsTieuChi, dsChiTieu, dsXa, PHONG_QLKCHT } from '@/lib/qlvt/ben-xe-may-chu'
import { idHopLe, NHAN_LOAI_BEN, GIAI_THICH_TINH_TRANG } from '@/lib/qlvt/ben-xe'
import { hienNgay } from '@/lib/form-thong-minh/ngay-lam-viec'
import { ChiTietBenView, FormSuaBen, NhanTinhTrang } from '@/components/qlvt/ben-xe'

export const dynamic = 'force-dynamic'

export default async function BenXeChiTietPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireDeptAccessAny(PHONG_QLVT, PHONG_QLKCHT)
  if (!(await coTheXemBenXe(user))) redirect('/forbidden')
  const { id } = await params
  if (!idHopLe(id)) notFound()
  if (!(await daCai067())) {
    return <div className="p-6 max-w-6xl mx-auto text-muted-foreground">Chức năng bến xe chưa được cài trên máy chủ (migration 067). Liên hệ quản trị.</div>
  }
  const dl = await chiTietBen(id)
  if (!dl) notFound()
  const ghi = await coTheGhiBenXe(user)
  const [chuThe, tieuChi, chiTieu, xa] = await Promise.all([dsChuThe(), dsTieuChi(), dsChiTieu(), ghi ? dsXa() : Promise.resolve([])])
  const b = dl.ben, t = dl.tinhTrang
  const ma = dl.ma.find((m) => !m.daHuy && !m.denNgay)
  return (
    <div className="p-6 space-y-4 max-w-6xl mx-auto">
      <nav className="text-xs text-muted-foreground">
        <Link className="underline" href="/dashboard/phong-ql-vt">Phòng Quản lý vận tải</Link> ›{' '}
        <Link className="underline" href="/dashboard/phong-ql-vt/ben-xe">Bến xe</Link> › {b.ten}
      </nav>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-semibold">{b.ten}</h1>
        <span className="text-sm text-muted-foreground">{NHAN_LOAI_BEN[b.loaiBen]}{ma && ` · mã ${ma.ma}`}</span>
        <NhanTinhTrang tt={t.tinhTrang} />
      </div>
      <div className="text-sm space-y-1">
        <div><span className="text-muted-foreground">Địa chỉ: </span>{b.diaChiGoc ?? '—'}{b.xa && ` (${b.xa})`}</div>
        {GIAI_THICH_TINH_TRANG[t.tinhTrang] && <div className="text-xs text-muted-foreground">{GIAI_THICH_TINH_TRANG[t.tinhTrang]}</div>}
        {t.ngaySapToi && <div className="text-xs text-amber-700">Có QĐ chưa tới ngày hiệu lực: từ {hienNgay(t.ngaySapToi)}.</div>}
        {b.ghiChu && <div className="text-xs text-muted-foreground">{b.ghiChu}</div>}
      </div>
      {ghi && <FormSuaBen ben={b} xa={xa} />}
      <ChiTietBenView dl={dl} ghi={ghi} chuThe={chuThe} tieuChi={tieuChi} chiTieu={chiTieu} />
    </div>
  )
}
