import Link from 'next/link'
import { ArrowLeft, Building2, Download, Info } from 'lucide-react'
import { requireDeptAccess } from '@/lib/auth'
import { daCai061, PHONG_QLVT } from '@/lib/qlvt/dong-bo-may-chu'
import { docTongHopHienHanh } from '@/lib/qlvt/tong-hop-may-chu'
import { dungBangTongHop, dungBangDonVi, type BangTongHop } from '@/lib/qlvt/tong-hop-don-vi'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export const dynamic = 'force-dynamic'

const so = (n: number) => n.toLocaleString('vi-VN')
const gio = (s: string) => new Date(s).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour12: false })

/**
 * VT-06: tổng hợp đơn vị kinh doanh vận tải, phương tiện, phù hiệu, giấy phép (trong nước, quốc tế, liên vận) theo
 * lần đồng bộ đang công bố. Một chiều QLVT → phần mềm Sở, chỉ để thống kê (người dùng chốt 02/12/2026).
 */
export default async function TongHopDonViPage() {
  await requireDeptAccess(PHONG_QLVT)
  if (!(await daCai061())) {
    return <Khung><p className="text-muted-foreground">Chức năng đồng bộ số liệu QLVT chưa được cài trên máy chủ (migration 061).</p></Khung>
  }
  const d = await docTongHopHienHanh()
  if (!d) {
    return (
      <Khung>
        <p className="text-muted-foreground">
          Chưa có lần đồng bộ nào được công bố. Số trên trang này chỉ hiện sau khi lãnh đạo duyệt một lần đồng bộ.{' '}
          <Link href="/dashboard/phong-ql-vt/so-lieu-qlvt/lich-su" className="underline">Xem kết quả từng lần (kể cả lần chờ duyệt)</Link>
        </p>
      </Khung>
    )
  }
  if (!d.coTongHop) {
    return (
      <Khung>
        <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">
          <Info className="mt-0.5 size-4 shrink-0" />
          Lần đang công bố (#{d.lanId}) được lập bằng gói cũ nên chưa có số theo loại đơn vị và theo doanh nghiệp/HTX.
          Cập nhật tiện ích &quot;QLVT - Lấy số tổng hợp&quot; bản 1.1.0 rồi bấm &quot;Lấy số từ QLVT&quot; để có số tổng hợp.
        </div>
      </Khung>
    )
  }

  const bang = dungBangTongHop(d.ht)
  const dv = dungBangDonVi(d.ht, d.donVi)
  return (
    <Khung coXuat>
      <p className="text-sm text-muted-foreground">
        Theo ảnh chụp QLVT lúc {gio(d.lucLay)}, lần #{d.lanId} do {d.nguoiDay} đồng bộ. Số còn hiệu lực tại thời điểm chụp;
        số liệu chỉ lấy về để thống kê, không gửi ngược lên QLVT.
      </p>
      <div className="grid gap-4 xl:grid-cols-2">
        {bang.map((b) => <BangSo key={b.ma} b={b} />)}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Số theo doanh nghiệp / hợp tác xã</CardTitle>
          <CardDescription>
            {so(dv.dong.length)} đơn vị có mã số thuế, tên hợp lệ và còn ít nhất một xe, phù hiệu hoặc giấy phép còn hiệu lực.
            Dòng &quot;phần số chưa gán&quot; là số của DN/HTX không đưa được vào danh sách (ví dụ MST trên QLVT sai dạng).
            Hộ kinh doanh chỉ có số gộp; giấy phép liên vận không chia theo đơn vị.
          </CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th className="py-1.5 pr-2">STT</th><th className="py-1.5 pr-2">Mã số thuế</th><th className="py-1.5 pr-2">Tên đơn vị</th>
                <th className="py-1.5 pr-2">Loại</th>
                {dv.cot.map((c) => <th key={c} className="py-1.5 pl-2 text-right">{c}</th>)}
              </tr>
            </thead>
            <tbody>
              {dv.dong.map((r, i) => (
                <tr key={r.mst} className="border-b">
                  <td className="py-1 pr-2 tabular-nums">{i + 1}</td>
                  <td className="py-1 pr-2 tabular-nums">{r.mst}</td>
                  <td className="py-1 pr-2">{r.ten}</td>
                  <td className="py-1 pr-2">{r.loai}</td>
                  {r.so.map((x, j) => <td key={j} className="py-1 pl-2 text-right tabular-nums">{x ? so(x) : ''}</td>)}
                </tr>
              ))}
              {[...dv.gop, dv.tong].map((g) => (
                <tr key={g.ten} className="border-b bg-muted/50 font-medium last:border-0">
                  <td className="py-1 pr-2" colSpan={4}>{g.ten}</td>
                  {g.so.map((x, j) => <td key={j} className="py-1 pl-2 text-right tabular-nums">{so(x)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </Khung>
  )
}

function BangSo({ b }: { b: BangTongHop }) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle className="text-sm">{b.tieuDe}</CardTitle>
        {b.ghiChu && <CardDescription className="text-xs">{b.ghiChu}</CardDescription>}
      </CardHeader>
      <CardContent className="overflow-x-auto">
        {b.dong.length === 0 ? <p className="text-sm text-muted-foreground">Không có số.</p> : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-xs text-muted-foreground">
                {b.cot.map((c, i) => <th key={c} className={`py-1.5 ${i ? 'pl-2 text-right' : 'pr-2 text-left'}`}>{c}</th>)}
              </tr>
            </thead>
            <tbody>
              {b.dong.map((r) => (
                <tr key={r.ten} className={`border-b last:border-0 ${r.tong ? 'bg-muted/50 font-medium' : ''}`}>
                  <td className="py-1 pr-2">{r.ten}</td>
                  {r.so.map((x, j) => <td key={j} className="py-1 pl-2 text-right tabular-nums">{so(x)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </CardContent>
    </Card>
  )
}

function Khung({ children, coXuat = false }: { children: React.ReactNode; coXuat?: boolean }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Building2 className="size-6 text-emerald-600" />
          <div>
            <h1 className="text-xl font-semibold">Tổng hợp đơn vị vận tải (QLVT)</h1>
            <p className="text-sm text-muted-foreground">Doanh nghiệp, HTX, hộ kinh doanh; phương tiện, phù hiệu, giấy phép trong nước và quốc tế</p>
          </div>
        </div>
        <div className="flex gap-3 text-sm">
          {coXuat && (
            <a href="/api/qlvt/tong-hop/xuat" className="inline-flex items-center gap-1 rounded-md border px-3 py-1.5 hover:bg-muted">
              <Download className="size-4" />Xuất Excel
            </a>
          )}
          <Link href="/dashboard/phong-ql-vt/so-lieu-qlvt" className="inline-flex items-center gap-1 underline"><ArrowLeft className="size-4" />Số liệu QLVT</Link>
        </div>
      </div>
      {children}
    </div>
  )
}
