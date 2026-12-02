import Link from 'next/link'
import { History, ArrowLeft } from 'lucide-react'
import { db } from '@/lib/db'
import { requireDeptAccess } from '@/lib/auth'
import { daCai061, PHONG_QLVT } from '@/lib/qlvt/dong-bo-may-chu'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

export const dynamic = 'force-dynamic'

/** Thời điểm đọc dạng chuỗi ISO UTC (qlvt_iso), hiện theo giờ Việt Nam. */
const gio = (s: string | null) => (s ? new Date(s).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour12: false }) : '—')
// Không export từ page.tsx (Next chỉ cho phép export mặc định và cấu hình trang).
const NHAN_TRANG_THAI: Record<string, { ten: string; mau: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  OK: { ten: 'Hợp lệ', mau: 'default' },
  CHO_DUYET: { ten: 'Chờ duyệt', mau: 'secondary' },
  BI_TU_CHOI: { ten: 'Bị từ chối', mau: 'destructive' },
}

type Lan = {
  id: string; lucNhan: string; lucLay: string | null; nguoiDay: string; trangThai: string; lyDo: string | null
  soDongThongKe: number; soDongHoSo: number; soDongDonVi: number; nguoiDuyet: string | null; duyetLuc: string | null; ghiChuDuyet: string | null
}

export default async function LichSuDongBoPage() {
  await requireDeptAccess(PHONG_QLVT)
  if (!(await daCai061())) {
    return <p className="text-muted-foreground">Chức năng đồng bộ số liệu QLVT chưa được cài trên máy chủ (migration 061).</p>
  }
  const [choDuyet, lans, phien, conTro] = await Promise.all([
    // Mọi lần đang chờ (không bị đẩy khỏi danh sách 100 lần gần nhất — Codex v3 #2).
    db.$queryRaw<Lan[]>`
      select l.id::text, qlvt_iso(l."lucNhan") as "lucNhan", qlvt_iso(l."lucKetThucLay") as "lucLay", u.name as "nguoiDay", l."trangThai",
             l."lyDo", l."soDongThongKe", l."soDongHoSo", l."soDongDonVi", null as "nguoiDuyet", null as "duyetLuc", null as "ghiChuDuyet"
      from qlvt_lan_dong_bo l join users u on u.id = l."userId"
      where l."trangThai" = 'CHO_DUYET' order by l.id limit 200`,
    db.$queryRaw<Lan[]>`
      select l.id::text, qlvt_iso(l."lucNhan") as "lucNhan", qlvt_iso(l."lucKetThucLay") as "lucLay", u.name as "nguoiDay", l."trangThai",
             l."lyDo", l."soDongThongKe", l."soDongHoSo", l."soDongDonVi", ud.name as "nguoiDuyet", qlvt_iso(l."duyetLuc") as "duyetLuc",
             l."ghiChuDuyet"
      from qlvt_lan_dong_bo l join users u on u.id = l."userId" left join users ud on ud.id = l."duyetBoiId"
      order by l.id desc limit 100`,
    db.$queryRaw<{ lanId: string }[]>`select "lanDongBoId"::text as "lanId" from qlvt_phien_hien_hanh where id = 1`,
    db.$queryRaw<{ id: string; lanId: string; lanTruocId: string | null; capNhatLuc: string; nguoi: string; lyDo: string }[]>`
      select s.id::text, s."lanDongBoId"::text as "lanId", s."lanTruocId"::text as "lanTruocId", qlvt_iso(s."capNhatLuc") as "capNhatLuc",
             u.name as nguoi, s."lyDo"
      from qlvt_phien_lich_su s join users u on u.id = s."capNhatBoiId" order by s.id desc limit 20`,
  ])
  const hienHanh = phien[0]?.lanId

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <History className="size-6 text-emerald-600" />
        <div>
          <h1 className="text-xl font-semibold">Lịch sử đồng bộ số liệu QLVT</h1>
          <p className="text-sm text-muted-foreground">Lần đang công bố: {hienHanh ? <Link className="underline" href={`/dashboard/phong-ql-vt/so-lieu-qlvt/lich-su/${hienHanh}`}>#{hienHanh}</Link> : 'chưa có'}</p>
        </div>
        <Link href="/dashboard/phong-ql-vt/so-lieu-qlvt" className="ml-auto inline-flex items-center gap-1 text-sm underline"><ArrowLeft className="size-4" />Số liệu QLVT</Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Chờ duyệt ({choDuyet.length})</CardTitle>
          <CardDescription>Mở từng lần để xem số chi tiết, so với lần đang công bố, rồi duyệt hoặc từ chối.</CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <BangLan lans={choDuyet} hienHanh={hienHanh} trong="Không có lần nào chờ duyệt." />
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">100 lần gần nhất (kể cả bị từ chối)</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto">
          <BangLan lans={lans} hienHanh={hienHanh} trong="Chưa có lần đồng bộ nào." />
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Lịch sử lần được công bố</CardTitle></CardHeader>
        <CardContent>
          <ul className="space-y-1 text-sm">
            {conTro.length === 0 && <li className="text-muted-foreground">Chưa có.</li>}
            {conTro.map((c) => (
              <li key={c.id}>{gio(c.capNhatLuc)}: công bố lần #{c.lanId}{c.lanTruocId ? ` (thay #${c.lanTruocId})` : ''} — {c.nguoi}, {c.lyDo}</li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  )
}

function BangLan({ lans, hienHanh, trong }: { lans: Lan[]; hienHanh?: string; trong: string }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Lần</TableHead>
          <TableHead>Nhận lúc</TableHead>
          <TableHead>Ảnh chụp QLVT lúc</TableHead>
          <TableHead>Người đẩy</TableHead>
          <TableHead>Trạng thái</TableHead>
          <TableHead className="text-right">Dòng (TK/HS/ĐV)</TableHead>
          <TableHead>Lý do / duyệt</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {lans.length === 0 && <TableRow><TableCell colSpan={7} className="text-muted-foreground">{trong}</TableCell></TableRow>}
        {lans.map((l) => (
          <TableRow key={l.id} className={l.id === hienHanh ? 'bg-emerald-50' : undefined}>
            <TableCell className="font-medium">
              <Link className="underline" href={`/dashboard/phong-ql-vt/so-lieu-qlvt/lich-su/${l.id}`}>#{l.id}</Link>
              {l.id === hienHanh && <span className="ml-1 text-xs text-emerald-700">(đang công bố)</span>}
            </TableCell>
            <TableCell className="whitespace-nowrap">{gio(l.lucNhan)}</TableCell>
            <TableCell className="whitespace-nowrap">{gio(l.lucLay)}</TableCell>
            <TableCell>{l.nguoiDay}</TableCell>
            <TableCell><Badge variant={NHAN_TRANG_THAI[l.trangThai]?.mau ?? 'outline'}>{NHAN_TRANG_THAI[l.trangThai]?.ten ?? l.trangThai}</Badge></TableCell>
            <TableCell className="text-right tabular-nums">{l.soDongThongKe}/{l.soDongHoSo}/{l.soDongDonVi}</TableCell>
            <TableCell className="max-w-md align-top text-xs">
              {l.lyDo && <ul className="list-disc space-y-0.5 pl-4">{l.lyDo.split('; ').slice(0, 5).map((x, i) => <li key={i}>{x}</li>)}</ul>}
              {l.nguoiDuyet && <p className="mt-1 text-muted-foreground">Duyệt: {l.nguoiDuyet}, {gio(l.duyetLuc)} — {l.ghiChuDuyet}</p>}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
