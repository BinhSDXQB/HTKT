import Link from 'next/link'
import { BarChart3, AlertTriangle, History, KeyRound, Clock, Building2 } from 'lucide-react'
import { db } from '@/lib/db'
import { requireDeptAccess } from '@/lib/auth'
import { daCai061, PHONG_QLVT } from '@/lib/qlvt/dong-bo-may-chu'
import { tenChiTieu } from '@/lib/qlvt/dong-bo'
import { laMaTongHop } from '@/lib/qlvt/tong-hop-don-vi'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { LayTuQlvt } from '@/components/qlvt/lay-tu-qlvt'

export const dynamic = 'force-dynamic'

const so = (n: number) => n.toLocaleString('vi-VN')
/** Thời điểm đọc dạng chuỗi ISO UTC (qlvt_iso), hiện theo giờ Việt Nam. */
const gio = (s: string) => new Date(s).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour12: false })

/** Thứ tự thẻ chính (thiết kế §4.4). Mã khác của ảnh chụp hiện ở bảng chi tiết. */
const THE_CHINH = ['DV_HL', 'GPKD_HL', 'PH_XT_HL', 'PH_HD_HL', 'PH_CD_HL', 'PH_TX_HL', 'PH_DL_HL', 'LV_HL', 'TB_HL']

export default async function SoLieuQlvtPage() {
  const user = await requireDeptAccess(PHONG_QLVT)
  if (!(await daCai061())) {
    return <KhungTrang><p className="text-muted-foreground">Chức năng đồng bộ số liệu QLVT chưa được cài trên máy chủ (migration 061).</p></KhungTrang>
  }
  const p = (await db.$queryRaw<{ lanId: string; lucLay: string; ngayLay: string; nguoiDay: string; soNgay: number }[]>`
    select p."lanDongBoId"::text as "lanId", qlvt_iso(l."lucKetThucLay") as "lucLay",
           to_char(l."lucKetThucLay" at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD') as "ngayLay", u.name as "nguoiDay",
           floor(extract(epoch from now() - l."lucKetThucLay") / 86400)::int as "soNgay"
    from qlvt_phien_hien_hanh p join qlvt_lan_dong_bo l on l.id = p."lanDongBoId" join users u on u.id = l."userId"
    where p.id = 1`)[0]
  const choDuyet = (await db.$queryRaw<{ n: number }[]>`
    select count(*)::int as n from qlvt_lan_dong_bo where "trangThai" = 'CHO_DUYET'`)[0]?.n ?? 0
  // Nút "Lấy số từ QLVT" (tiện ích trình duyệt): cán bộ đang hoạt động thuộc TRỰC TIẾP Phòng QLVT và đang có token còn
  // hiệu lực (quyền đồng bộ do lãnh đạo phòng cấp). API và CSDL kiểm lại đúng hai điều này.
  const coTheDay = ((await db.$queryRaw<{ ok: boolean }[]>`
    select (u."isActive" and tc.ma = ${PHONG_QLVT}
            and exists (select 1 from qlvt_token t where t."userId" = u.id and t."thuHoiLuc" is null and t."hetHan" > now())) as ok
    from users u left join to_chuc tc on tc.id = u."toChucId"
    where u.id = ${user.id}`)[0]?.ok) === true

  if (!p) {
    return (
      <KhungTrang coTheDay={coTheDay}>
        <p className="text-muted-foreground">Chưa có lần đồng bộ nào được công bố.</p>
        {choDuyet > 0 && <BaoChoDuyet n={choDuyet} />}
      </KhungTrang>
    )
  }

  const [hienTai, donVi, giaHan] = await Promise.all([
    db.$queryRaw<{ chiTieu: string; giaTri: number }[]>`
      select "chiTieu", "giaTri" from qlvt_so_hien_tai where "lanDongBoId" = ${p.lanId}::bigint order by "chiTieu"`,
    db.$queryRaw<{ dn: number; htx: number }[]>`
      select count(distinct mst) filter (where "loaiDonVi" = 'DN')::int as dn, count(distinct mst) filter (where "loaiDonVi" = 'HTX')::int as htx
      from qlvt_so_theo_don_vi where "lanDongBoId" = ${p.lanId}::bigint`,
    db.$queryRaw<{ xong: number }[]>`
      select coalesce(sum(xong), 0)::int as xong from qlvt_ho_so_ngay
      where "lanDongBoId" = ${p.lanId}::bigint and "maThuTuc" = 'QLVTQT_GIA_HAN'
        and ngay >= date_trunc('month', ${p.ngayLay}::date) and ngay <= ${p.ngayLay}::date`,
  ])
  const m = new Map(hienTai.map((h) => [h.chiTieu, h.giaTri]))
  const soNgay = p.soNgay
  const mau = soNgay > 30 ? 'border-red-300 bg-red-50 text-red-800' : soNgay > 7 ? 'border-amber-300 bg-amber-50 text-amber-800' : 'border-emerald-300 bg-emerald-50 text-emerald-800'
  // Mã TH_* (gói v3, VT-06) hiện ở trang Tổng hợp đơn vị, không lặp ở đây.
  const khac = hienTai.filter((h) => !THE_CHINH.includes(h.chiTieu) && !laMaTongHop(h.chiTieu))

  return (
    <KhungTrang coTheDay={coTheDay}>
      <div className={`flex items-start gap-2 rounded-md border p-3 text-sm ${mau}`}>
        <Clock className="mt-0.5 size-4 shrink-0" />
        <div>
          <b>Số theo ảnh chụp QLVT lúc {gio(p.lucLay)}</b> (cách đây {soNgay} ngày), do {p.nguoiDay} đồng bộ từ phiên đăng nhập QLVT,
          lần #{p.lanId}. Đây không phải số trực tiếp của hệ thống QLVT; số &quot;còn hiệu lực&quot; và &quot;sắp hết hạn&quot; đứng yên tới lần đồng bộ sau.
        </div>
      </div>
      {choDuyet > 0 && <BaoChoDuyet n={choDuyet} />}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {THE_CHINH.filter((k) => m.has(k)).map((k) => (
          <Card key={k} size="sm">
            <CardHeader>
              <CardDescription>{tenChiTieu(k)}</CardDescription>
              <CardTitle className="text-2xl tabular-nums">{so(m.get(k)!)}</CardTitle>
            </CardHeader>
          </Card>
        ))}
        <Card size="sm">
          <CardHeader>
            <CardDescription>Doanh nghiệp / HTX có số liệu theo MST</CardDescription>
            <CardTitle className="text-2xl tabular-nums">{so(donVi[0]?.dn ?? 0)} / {so(donVi[0]?.htx ?? 0)}</CardTitle>
          </CardHeader>
        </Card>
        <Card size="sm">
          <CardHeader>
            <CardDescription>Hồ sơ gia hạn liên vận Việt – Lào hoàn tất tháng {p.ngayLay.slice(5, 7)}/{p.ngayLay.slice(0, 4)} (từ ngày 01 đến {p.ngayLay.slice(8, 10)}/{p.ngayLay.slice(5, 7)}, theo ngày hoàn tất)</CardDescription>
            <CardTitle className="text-2xl tabular-nums">{so(giaHan[0]?.xong ?? 0)}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      {khac.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-base">Số khác trong ảnh chụp</CardTitle></CardHeader>
          <CardContent>
            <table className="w-full text-sm">
              <tbody>
                {khac.map((h) => (
                  <tr key={h.chiTieu} className="border-b last:border-0">
                    <td className="py-1.5 pr-3">{tenChiTieu(h.chiTieu)}</td>
                    <td className="py-1.5 text-right tabular-nums">{so(h.giaTri)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </KhungTrang>
  )
}

function BaoChoDuyet({ n }: { n: number }) {
  return (
    <div className="flex items-center gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">
      <AlertTriangle className="size-4 shrink-0" />
      Có {n} lần đồng bộ đang chờ lãnh đạo phòng duyệt (biến động lớn hoặc lần đầu) — chưa được công bố.{' '}
      <Link href="/dashboard/phong-ql-vt/so-lieu-qlvt/lich-su" className="underline">Xem lịch sử</Link>
    </div>
  )
}

function KhungTrang({ children, coTheDay = false }: { children: React.ReactNode; coTheDay?: boolean }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BarChart3 className="size-6 text-emerald-600" />
          <div>
            <h1 className="text-xl font-semibold">Số liệu QLVT</h1>
            <p className="text-sm text-muted-foreground">Số tổng hợp từ hệ thống QLVT do cán bộ Phòng QLVT đồng bộ</p>
          </div>
        </div>
        <div className="flex gap-3 text-sm">
          <Link href="/dashboard/phong-ql-vt/so-lieu-qlvt/tong-hop" className="inline-flex items-center gap-1 underline"><Building2 className="size-4" />Tổng hợp đơn vị</Link>
          <Link href="/dashboard/phong-ql-vt/so-lieu-qlvt/lich-su" className="inline-flex items-center gap-1 underline"><History className="size-4" />Lịch sử đồng bộ</Link>
          <Link href="/dashboard/phong-ql-vt/so-lieu-qlvt/token" className="inline-flex items-center gap-1 underline"><KeyRound className="size-4" />Token đồng bộ</Link>
        </div>
      </div>
      {coTheDay && <div className="flex justify-end"><LayTuQlvt /></div>}
      {children}
    </div>
  )
}
