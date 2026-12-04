import Link from 'next/link'
import { ArrowLeft, Table2 } from 'lucide-react'
import { requireDeptAccess } from '@/lib/auth'
import { daCai061, PHONG_QLVT } from '@/lib/qlvt/dong-bo-may-chu'
import { daCai062, homNay } from '@/lib/qlvt/danh-sach-may-chu'
import { daCai063, coTheHieuChinh } from '@/lib/qlvt/hieu-chinh-may-chu'
import { daCai064, docDanhSachBang } from '@/lib/qlvt/bang-tong-hop-may-chu'
import { cauHinhBang, tenMau } from '@/lib/qlvt/bang-tong-hop'
import { ngayVn } from '@/lib/qlvt/danh-sach'
import { TaoBang } from '@/components/qlvt/bang-tong-hop'
import { Card, CardContent } from '@/components/ui/card'

export const dynamic = 'force-dynamic'

// VT-08b: danh sách bảng tổng hợp tự lập QLVT. Xem: Phòng QLVT, lãnh đạo Sở, quản trị (chỉ số tổng hợp). Lập/sửa: lãnh đạo
// Phòng QLVT. Thiết kế: docs/qlvt/VT08_BANG_LAM_VIEC_THIET_KE.md §5, §14.

const GOC = '/dashboard/phong-ql-vt/so-lieu-qlvt'
const gio = (s: string | null) => (s ? new Date(s).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour12: false }) : '')

type SP = Record<string, string | string[] | undefined>

export default async function BangTongHopPage({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requireDeptAccess(PHONG_QLVT)
  if (!(await daCai061()) || !(await daCai062()) || !(await daCai063()) || !(await daCai064())) {
    return <Khung><p className="text-muted-foreground">Chức năng bảng tổng hợp QLVT chưa được cài trên máy chủ (migration 064).</p></Khung>
  }
  const sp = await searchParams
  const xemXoa = sp.xem === 'xoa'
  const [ds, suaDuoc] = await Promise.all([docDanhSachBang(xemXoa), coTheHieuChinh(user)])
  // kỳ gợi ý: tháng trước (ngày 0 của tháng này = ngày cuối tháng trước)
  const hn = homNay()
  const cuoiThangTruoc = new Date(Date.UTC(Number(hn.slice(0, 4)), Number(hn.slice(5, 7)) - 1, 0)).toISOString().slice(0, 10)
  const kyGoiY = { tu: `${cuoiThangTruoc.slice(0, 7)}-01`, den: cuoiThangTruoc }

  return (
    <Khung>
      <p className="text-sm text-muted-foreground">
        Lãnh đạo Phòng QLVT tự lập bảng thống kê theo kỳ từ danh sách giấy <b>đã hiệu chỉnh</b> của lần đồng bộ đang công bố, sửa tay ô khi
        cần (giữ số hệ thống tính để đối chiếu, bắt buộc lý do), thêm dòng số liệu ngoài QLVT, rồi <b>chốt</b> để cả phòng dùng chung một bản.
        Bảng đã chốt không sửa được; muốn sửa thì tạo bản sửa.{!suaDuoc && <> Anh/chị chỉ có quyền xem.</>}
      </p>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        {suaDuoc && <TaoBang cauHinh={cauHinhBang()} kyGoiY={kyGoiY} />}
        <span className="ml-auto flex gap-1.5">
          <Link href={`${GOC}/bang-tong-hop`} className={`rounded-md border px-3 py-1.5 ${!xemXoa ? 'border-emerald-600 bg-emerald-600 text-white' : 'hover:bg-muted'}`}>Đang dùng</Link>
          <Link href={`${GOC}/bang-tong-hop?xem=xoa`} className={`rounded-md border px-3 py-1.5 ${xemXoa ? 'border-emerald-600 bg-emerald-600 text-white' : 'hover:bg-muted'}`}>Đã xoá (100 gần nhất)</Link>
        </span>
      </div>
      <Card>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/50 text-left text-muted-foreground">
                <th className="px-2 py-2 font-medium">Bảng</th>
                <th className="px-2 py-2 font-medium">Mẫu</th>
                <th className="px-2 py-2 font-medium">Kỳ</th>
                <th className="px-2 py-2 font-medium">Trạng thái</th>
                <th className="px-2 py-2 font-medium">Người lập</th>
              </tr>
            </thead>
            <tbody>
              {ds.length === 0 && <tr><td colSpan={5} className="p-4 text-center text-muted-foreground">Chưa có bảng nào</td></tr>}
              {ds.map((b) => (
                <tr key={b.id} className="border-b align-top last:border-0">
                  <td className="px-2 py-2">
                    {xemXoa ? b.ten : <Link className="font-medium underline" href={`${GOC}/bang-tong-hop/${b.id}`}>{b.ten}</Link>}
                    <span className="block text-xs text-muted-foreground">#{b.id}{b.banTruocId && <> · bản sửa của #{b.banTruocId}</>}</span>
                  </td>
                  <td className="px-2 py-2">{tenMau(b.mau)}</td>
                  <td className="whitespace-nowrap px-2 py-2">{ngayVn(b.kyTu)} – {ngayVn(b.kyDen)}</td>
                  <td className="px-2 py-2">
                    {xemXoa
                      ? <span className="text-xs">Đã xoá {gio(b.daXoaLuc)} ({b.daXoaBoi}): {b.lyDoXoa}</span>
                      : b.trangThai === 'DA_CHOT'
                        ? <><span className="rounded bg-emerald-100 px-1.5 py-0.5 text-xs text-emerald-800">Đã chốt</span>
                          <span className="block text-xs text-muted-foreground">{gio(b.chotLuc)} · {b.chotBoi}</span>
                          {b.banSauId && <Link href={`${GOC}/bang-tong-hop/${b.banSauId}`} className="block text-xs text-amber-700 underline">Đã có bản sửa #{b.banSauId}</Link>}</>
                        : <span className="rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-800">Nháp</span>}
                  </td>
                  <td className="whitespace-nowrap px-2 py-2 text-xs">{b.taoBoi}<br />{gio(b.taoLuc)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </Khung>
  )
}

function Khung({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Table2 className="size-6 text-emerald-600" />
        <div>
          <h1 className="text-xl font-semibold">Bảng tổng hợp QLVT</h1>
          <p className="text-sm text-muted-foreground">Bảng thống kê tự lập theo kỳ — sửa, chốt, dùng chung cả phòng</p>
        </div>
        <span className="ml-auto flex gap-3 text-sm">
          <Link href={`${GOC}/hieu-chinh`} className="underline">Hiệu chỉnh</Link>
          <Link href={GOC} className="inline-flex items-center gap-1 underline"><ArrowLeft className="size-4" />Số liệu QLVT</Link>
        </span>
      </div>
      {children}
    </div>
  )
}
