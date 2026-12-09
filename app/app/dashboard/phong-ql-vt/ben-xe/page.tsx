import Link from 'next/link'
import { Bus } from 'lucide-react'
import { redirect } from 'next/navigation'
import { requireDeptAccessAny } from '@/lib/auth'
import { PHONG_QLVT } from '@/lib/qlvt/dong-bo-may-chu'
import { daCai067, coTheXemBenXe, dsBen, dsChuThe, dsTrungTamChuaCo, dsXa, coTheGhiBenXe, PHONG_QLKCHT } from '@/lib/qlvt/ben-xe-may-chu'
import { NHAN_TINH_TRANG, NHAN_LOAI_BEN, TINH_TRANG, type TinhTrang } from '@/lib/qlvt/ben-xe'
import { hienNgay, homNayVietNam } from '@/lib/form-thong-minh/ngay-lam-viec'
import { FormBen, FormChuThe, NhanTinhTrang } from '@/components/qlvt/ben-xe'

export const dynamic = 'force-dynamic'

// QV-10: danh mục bến xe do Phòng QLVT quản lý. Tình trạng SUY RA từ QĐ đã nhập (không lưu cờ).
export default async function BenXePage({ searchParams }: { searchParams: Promise<{ loai?: string; tt?: string }> }) {
  const user = await requireDeptAccessAny(PHONG_QLVT, PHONG_QLKCHT)
  if (!(await coTheXemBenXe(user))) redirect('/forbidden')
  if (!(await daCai067())) {
    return <Khung><p className="text-muted-foreground">Chức năng bến xe chưa được cài trên máy chủ (migration 067). Liên hệ quản trị.</p></Khung>
  }
  const sp = await searchParams
  const [ds, ghi] = await Promise.all([dsBen(), coTheGhiBenXe(user)])
  const [chuThe, trungTam, xa] = ghi ? await Promise.all([dsChuThe(), dsTrungTamChuaCo(), dsXa()]) : [[], [], []]
  const loai = sp.loai === 'KHACH' || sp.loai === 'HANG' ? sp.loai : null
  const tt = (TINH_TRANG as readonly string[]).includes(sp.tt ?? '') ? (sp.tt as TinhTrang) : null
  const loc = ds.filter((b) => (!loai || b.loaiBen === loai) && (!tt || b.tinhTrang === tt))
  const dem = TINH_TRANG.map((t) => [t, ds.filter((b) => b.tinhTrang === t).length] as const).filter(([, n]) => n > 0)
  const href = (p: { loai?: string | null; tt?: string | null }) => {
    const q = new URLSearchParams()
    const l = p.loai === undefined ? loai : p.loai, t = p.tt === undefined ? tt : p.tt
    if (l) q.set('loai', l)
    if (t) q.set('tt', t)
    return `/dashboard/phong-ql-vt/ben-xe${q.size ? '?' + q : ''}`
  }
  return (
    <Khung>
      <div className="flex flex-wrap items-start gap-3">
        {ghi && <FormBen xa={xa} chuThe={chuThe} />}
        {ghi && <FormChuThe trungTam={trungTam} />}
        <Link className="text-sm underline self-center" href="/dashboard/phong-ql-vt/ben-xe/bao-cao">Báo cáo tháng của bến xe</Link>
      </div>
      <div className="flex flex-wrap gap-2 text-xs">
        <Link className={`rounded border px-2 py-1 ${!loai ? 'bg-muted font-medium' : ''}`} href={href({ loai: null })}>Tất cả ({ds.length})</Link>
        {(['KHACH', 'HANG'] as const).map((l) => <Link key={l} className={`rounded border px-2 py-1 ${loai === l ? 'bg-muted font-medium' : ''}`} href={href({ loai: l })}>{NHAN_LOAI_BEN[l]} ({ds.filter((b) => b.loaiBen === l).length})</Link>)}
        <span className="mx-2 border-l" />
        {tt && <Link className="rounded border px-2 py-1" href={href({ tt: null })}>Bỏ lọc tình trạng</Link>}
        {dem.map(([t, n]) => <Link key={t} className={`rounded border px-2 py-1 ${tt === t ? 'bg-muted font-medium' : ''}`} href={href({ tt: t })}>{NHAN_TINH_TRANG[t].nhan} ({n})</Link>)}
      </div>
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-muted-foreground border-b bg-muted/40"><tr>
            <th className="p-2">Mã</th><th className="p-2">Bến</th><th className="p-2">Xã/phường</th><th className="p-2">Đơn vị khai thác</th>
            <th className="p-2">Tình trạng</th><th className="p-2">QĐ căn cứ</th><th className="p-2 text-right">Loại</th><th className="p-2">Cam kết</th></tr></thead>
          <tbody>
            {loc.map((b) => (
              <tr key={b.id} className="border-b hover:bg-muted/30 align-top">
                <td className="p-2">{b.ma ?? '—'}</td>
                <td className="p-2"><Link className="underline" href={`/dashboard/phong-ql-vt/ben-xe/${b.id}`}>{b.ten}</Link>
                  <div className="text-xs text-muted-foreground">{NHAN_LOAI_BEN[b.loaiBen]}</div></td>
                <td className="p-2">{b.xa ?? '—'}</td>
                <td className="p-2">{b.donViKhaiThac ?? '—'}</td>
                <td className="p-2"><NhanTinhTrang tt={b.tinhTrang} />{b.ngaySapToi && <div className="text-xs text-amber-700">Có QĐ hiệu lực từ {hienNgay(b.ngaySapToi)}</div>}</td>
                <td className="p-2">{b.soQd ? <>{b.soQd}<div className="text-xs text-muted-foreground">từ {hienNgay(b.ngayHieuLuc)}</div></> : '—'}</td>
                <td className="p-2 text-right">{b.loaiQuyChuan ?? '—'}</td>
                <td className="p-2 text-xs">{b.camKetMo ? <>{b.camKetMo} đang mở{b.camKetQuaHan > 0 && <span className="text-red-600"> · {b.camKetQuaHan} quá hạn</span>}</> : '—'}</td>
              </tr>
            ))}
            {!loc.length && <tr><td colSpan={8} className="p-4 text-center text-muted-foreground">{ds.length ? 'Không có bến khớp bộ lọc.' : 'Chưa nhập bến nào. Danh sách 62 bến chờ Phòng QLVT xác nhận trước khi nhập.'}</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">Tình trạng tính tại ngày {hienNgay(homNayVietNam())} từ các QĐ đã nhập. &quot;Chưa có dữ liệu QĐ&quot; nghĩa là hệ thống chưa có QĐ, không phải bến chưa được công bố.</p>
    </Khung>
  )
}

function Khung({ children }: { children: React.ReactNode }) {
  return (
    <div className="p-6 space-y-4 max-w-7xl mx-auto">
      <nav className="text-xs text-muted-foreground"><Link className="underline" href="/dashboard/phong-ql-vt">Phòng Quản lý vận tải</Link> › Bến xe</nav>
      <div className="flex items-center gap-2"><Bus className="h-6 w-6 text-emerald-600" aria-hidden /><h1 className="text-xl font-semibold">Bến xe khách, bến xe hàng</h1></div>
      <p className="text-sm text-muted-foreground">
        Căn cứ TT 36/2024/TT-BGTVT (Đ37–40, Đ46), sửa đổi bởi TT 72/2025/TT-BXD và TT 24/2026/TT-BXD; QCVN 45:2024/BGTVT.
        Sở công bố, công bố lại, tạm ngừng, chấm dứt khai thác bến xe khách; bến xe hàng do đơn vị kinh doanh tự công bố.
      </p>
      {children}
    </div>
  )
}
