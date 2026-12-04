import Link from 'next/link'
import { KeyRound, ArrowLeft } from 'lucide-react'
import { db } from '@/lib/db'
import { requireDeptAccess } from '@/lib/auth'
import { daCai061, coTheDuyet, PHONG_QLVT } from '@/lib/qlvt/dong-bo-may-chu'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { CapToken, ThuHoiToken } from '@/components/qlvt/quan-ly-token'

export const dynamic = 'force-dynamic'

/** Thời điểm đọc dạng chuỗi ISO UTC (qlvt_iso), hiện theo giờ Việt Nam. */
const gio = (s: string | null) => (s ? new Date(s).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour12: false }) : '—')

export default async function TokenDongBoPage() {
  const user = await requireDeptAccess(PHONG_QLVT)
  if (!(await daCai061())) {
    return <p className="text-muted-foreground">Chức năng đồng bộ số liệu QLVT chưa được cài trên máy chủ (migration 061).</p>
  }
  const quanLy = await coTheDuyet(user)
  // Chỉ lấy tên, không lấy email (tài khoản đăng nhập bằng CCCD).
  // Token còn hiệu lực luôn đứng đầu để không bị đẩy khỏi giới hạn 500 dòng (Codex v3 #1).
  const [tokens, tong, canBo] = await Promise.all([
    db.$queryRaw<{ id: string; userId: string; tenNguoi: string; thietBi: string; tienTo: string; taoLuc: string; taoBoi: string;
                   hetHan: string; thuHoiLuc: string | null; lyDoThuHoi: string | null; lanDungCuoi: string | null; conHan: boolean }[]>`
      select t.id, t."userId", u.name as "tenNguoi", t."thietBi", t."tienTo", qlvt_iso(t."taoLuc") as "taoLuc", ub.name as "taoBoi",
             qlvt_iso(t."hetHan") as "hetHan", qlvt_iso(t."thuHoiLuc") as "thuHoiLuc", t."lyDoThuHoi",
             qlvt_iso(t."lanDungCuoi") as "lanDungCuoi", t."hetHan" > now() as "conHan"
      from qlvt_token t join users u on u.id = t."userId" join users ub on ub.id = t."taoBoiId"
      where ${quanLy} or t."userId" = ${user.id}
      order by (t."thuHoiLuc" is null and t."hetHan" > now()) desc, t."taoLuc" desc limit 500`,
    db.$queryRaw<{ n: number }[]>`select count(*)::int as n from qlvt_token t where ${quanLy} or t."userId" = ${user.id}`,
    quanLy
      ? db.$queryRaw<{ id: string; name: string }[]>`
          select u.id, u.name from users u join to_chuc tc on tc.id = u."toChucId"
          where u."isActive" and tc.ma = ${PHONG_QLVT} order by u.name`
      : Promise.resolve([]),
  ])

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <KeyRound className="size-6 text-emerald-600" />
        <div>
          <h1 className="text-xl font-semibold">Token đồng bộ số liệu QLVT</h1>
          <p className="text-sm text-muted-foreground">Mỗi cán bộ, mỗi máy một token; tối đa 180 ngày; thu hồi khi đổi máy, chuyển công tác hoặc nghi lộ.</p>
        </div>
        <Link href="/dashboard/phong-ql-vt/so-lieu-qlvt" className="ml-auto inline-flex items-center gap-1 text-sm underline"><ArrowLeft className="size-4" />Số liệu QLVT</Link>
      </div>

      {quanLy && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Cấp token mới</CardTitle>
            <CardDescription>Chỉ cấp cho cán bộ Phòng QLVT đang hoạt động. Máy chủ chỉ lưu bản băm của token.</CardDescription>
          </CardHeader>
          <CardContent>
            {canBo.length ? <CapToken canBo={canBo} /> : <p className="text-sm text-muted-foreground">Phòng chưa có cán bộ đang hoạt động.</p>}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{quanLy ? 'Tất cả token' : 'Token của bạn'}</CardTitle>
          <CardDescription>{tong[0]?.n ?? 0} token{(tong[0]?.n ?? 0) > tokens.length ? `; hiện ${tokens.length} (token còn hiệu lực xếp trước)` : ''}</CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Cán bộ</TableHead>
                <TableHead>Máy</TableHead>
                <TableHead>Mã đầu</TableHead>
                <TableHead>Cấp lúc / bởi</TableHead>
                <TableHead>Hết hạn</TableHead>
                <TableHead>Dùng gần nhất</TableHead>
                <TableHead>Tình trạng</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tokens.length === 0 && <TableRow><TableCell colSpan={7} className="text-muted-foreground">Chưa có token.</TableCell></TableRow>}
              {tokens.map((t) => (
                <TableRow key={t.id}>
                  <TableCell>{t.tenNguoi}</TableCell>
                  <TableCell>{t.thietBi}</TableCell>
                  <TableCell><code>{t.tienTo}…</code></TableCell>
                  <TableCell className="whitespace-nowrap">{gio(t.taoLuc)}<br /><span className="text-xs text-muted-foreground">{t.taoBoi}</span></TableCell>
                  <TableCell className="whitespace-nowrap">{gio(t.hetHan)}</TableCell>
                  <TableCell className="whitespace-nowrap">{gio(t.lanDungCuoi)}</TableCell>
                  <TableCell>
                    {t.thuHoiLuc
                      ? <><Badge variant="destructive">Đã thu hồi</Badge><p className="mt-1 text-xs text-muted-foreground">{gio(t.thuHoiLuc)} — {t.lyDoThuHoi}</p></>
                      : !t.conHan
                        ? <Badge variant="outline">Hết hạn</Badge>
                        : <div className="flex flex-col items-start gap-1"><Badge>Đang dùng</Badge>{(quanLy || t.userId === user.id) && <ThuHoiToken id={t.id} />}</div>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
