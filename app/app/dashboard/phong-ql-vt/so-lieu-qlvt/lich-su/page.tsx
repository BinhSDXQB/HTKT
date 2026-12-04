import Link from 'next/link'
import { History, ArrowLeft, FileSpreadsheet, FileSearch, AlertTriangle, CheckCircle2, Clock, Info } from 'lucide-react'
import { db } from '@/lib/db'
import { requireDeptAccess } from '@/lib/auth'
import { daCai061, coTheXem, PHONG_QLVT } from '@/lib/qlvt/dong-bo-may-chu'
import { daCai062 } from '@/lib/qlvt/danh-sach-may-chu'
import { daCai063 } from '@/lib/qlvt/hieu-chinh-may-chu'
import { MA_PHU_HIEU, TEN_PHU_HIEU } from '@/lib/qlvt/tong-hop-don-vi'
import { CHI_TIEU_KET_QUA, tomTatLan, chenhLech, coSo, type TomTat, type ChiSo } from '@/lib/qlvt/ket-qua-lan'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export const dynamic = 'force-dynamic'

// VT-10 (04/12/2026): "Kết quả từng lần đồng bộ" — mỗi lần lấy số từ QLVT một dòng, đủ số từng loại giấy, chênh lệch với lần
// trước, liên kết xem chi tiết và tải sổ Excel (dựng lại từ CSDL khi bấm). Cả phòng xem được; số CHÍNH THỨC trên các trang
// Số liệu/Tổng hợp/Danh sách vẫn chỉ là lần ĐANG CÔNG BỐ (người dùng chốt 04/12/2026): lần đầu do lãnh đạo duyệt, về sau lần
// không biến động bất thường tự công bố (lib/qlvt/nhan-goi.ts), lần biến động lớn chờ duyệt (Codex VT-10 #1: ghi đúng luồng).

const GOC = '/dashboard/phong-ql-vt/so-lieu-qlvt'
/** Số lần mỗi trang; mọi lần đều xem được qua phân trang (Codex VT-10 #2). */
const CO_TRANG = 50
/** Thời điểm đọc dạng chuỗi ISO UTC (qlvt_iso), hiện theo giờ Việt Nam. */
const gio = (s: string | null) => (s ? new Date(s).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour12: false }) : '—')
const so = (n: number | null) => (n === null ? '—' : n.toLocaleString('vi-VN'))
// Không export từ page.tsx (Next chỉ cho phép export mặc định và cấu hình trang).
const NHAN_TRANG_THAI: Record<string, { ten: string; mau: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  OK: { ten: 'Hợp lệ', mau: 'default' },
  CHO_DUYET: { ten: 'Chờ duyệt', mau: 'secondary' },
  BI_TU_CHOI: { ten: 'Bị từ chối', mau: 'destructive' },
}
const COT: { k: ChiSo; ten: string; ngan: string }[] = [
  { k: 'phuHieu', ten: 'Phù hiệu, biển hiệu còn hiệu lực', ngan: 'Phù hiệu' },
  { k: 'gpkd', ten: 'Giấy phép kinh doanh vận tải', ngan: 'GPKD' },
  { k: 'qt', ten: 'Giấy phép vận tải quốc tế', ngan: 'GP quốc tế' },
  { k: 'lv', ten: 'Giấy phép liên vận', ngan: 'Liên vận' },
  { k: 'xe', ten: 'Xe có phù hiệu/biển hiệu còn hiệu lực (mỗi biển số một xe)', ngan: 'Xe có PH' },
  { k: 'donVi', ten: 'Đơn vị kinh doanh vận tải', ngan: 'Đơn vị' },
]

type Lan = {
  id: string; lucNhan: string; lucLay: string | null; nguoiDay: string; trangThai: string; lyDo: string | null
  nguoiDuyet: string | null; duyetLuc: string | null; ghiChuDuyet: string | null
}
type Ds = { lanId: string; daDonDong: boolean; canhBao: string | null; soPH: number; soGPKD: number; soQT: number; soLV: number }

export default async function KetQuaTungLanPage({ searchParams }: { searchParams?: Promise<{ trang?: string }> }) {
  const user = await requireDeptAccess(PHONG_QLVT)
  if (!(await daCai061())) {
    return <p className="text-muted-foreground">Chức năng đồng bộ số liệu QLVT chưa được cài trên máy chủ (migration 061).</p>
  }
  const sp = (await searchParams) ?? {}
  const trang = /^[1-9][0-9]{0,4}$/.test(sp.trang ?? '') ? Number(sp.trang) : 1
  const [lans, dem, phien, conTro, co062, xem] = await Promise.all([
    db.$queryRaw<Lan[]>`
      select l.id::text, qlvt_iso(l."lucNhan") as "lucNhan", qlvt_iso(l."lucKetThucLay") as "lucLay", u.name as "nguoiDay",
             l."trangThai", l."lyDo", ud.name as "nguoiDuyet", qlvt_iso(l."duyetLuc") as "duyetLuc", l."ghiChuDuyet"
      from qlvt_lan_dong_bo l join users u on u.id = l."userId" left join users ud on ud.id = l."duyetBoiId"
      order by l.id desc limit ${CO_TRANG} offset ${(trang - 1) * CO_TRANG}`,
    // Đếm trên TOÀN bảng: số lần chờ không phụ thuộc trang đang xem (Codex v3 #2, VT-10 #2).
    db.$queryRaw<{ tong: number; cho: number; choMoi: string | null }[]>`
      select count(*)::int as tong, count(*) filter (where "trangThai" = 'CHO_DUYET')::int as cho,
             (max(id) filter (where "trangThai" = 'CHO_DUYET'))::text as "choMoi"
      from qlvt_lan_dong_bo`,
    db.$queryRaw<{ lanId: string }[]>`select "lanDongBoId"::text as "lanId" from qlvt_phien_hien_hanh where id = 1`,
    db.$queryRaw<{ id: string; lanId: string; lanTruocId: string | null; capNhatLuc: string; nguoi: string; lyDo: string }[]>`
      select s.id::text, s."lanDongBoId"::text as "lanId", s."lanTruocId"::text as "lanTruocId", qlvt_iso(s."capNhatLuc") as "capNhatLuc",
             u.name as nguoi, s."lyDo"
      from qlvt_phien_lich_su s join users u on u.id = s."capNhatBoiId" order by s.id desc limit 20`,
    daCai062(),
    coTheXem(user),
  ])
  const hienHanh = phien[0]?.lanId ?? null
  const { tong, cho, choMoi } = dem[0] ?? { tong: 0, cho: 0, choMoi: null }
  const soTrang = Math.max(1, Math.ceil(tong / CO_TRANG))
  // Mốc so sánh của lần cũ nhất trên trang: lần hợp lệ có số liền trước nó trong CSDL, kể cả khi nằm ở trang sau (Codex VT-10 #3).
  const moc = lans.length
    ? (await db.$queryRaw<Lan[]>`
        select l.id::text, null as "lucNhan", null as "lucLay", '' as "nguoiDay", l."trangThai", null as "lyDo",
               null as "nguoiDuyet", null as "duyetLuc", null as "ghiChuDuyet"
        from qlvt_lan_dong_bo l
        where l.id < ${lans[lans.length - 1].id}::bigint and l."trangThai" <> 'BI_TU_CHOI'
          and exists (select 1 from qlvt_so_hien_tai s where s."lanDongBoId" = l.id)
        order by l.id desc limit 1`)[0] ?? null
    : null
  const ids = [...lans.map((l) => l.id), ...(moc ? [moc.id] : [])]
  const [soRows, dsRows, co063] = await Promise.all([
    ids.length
      ? db.$queryRaw<{ lanId: string; chiTieu: string; giaTri: number }[]>`
          select "lanDongBoId"::text as "lanId", "chiTieu", "giaTri" from qlvt_so_hien_tai
          where "lanDongBoId" = any(${ids}::bigint[]) and "chiTieu" = any(${CHI_TIEU_KET_QUA as string[]}::text[])`
      : Promise.resolve([]),
    co062 && ids.length
      ? db.$queryRaw<Ds[]>`
          select "lanDongBoId"::text as "lanId", "daDonDong", "canhBao", "soPH", "soGPKD", "soQT", "soLV"
          from qlvt_ds_lan where "lanDongBoId" = any(${ids}::bigint[])`
      : Promise.resolve([] as Ds[]),
    co062 ? daCai063() : Promise.resolve(false),
  ])

  const theoLan = new Map<string, Map<string, number>>()
  for (const r of soRows) {
    let x = theoLan.get(r.lanId)
    if (!x) theoLan.set(r.lanId, (x = new Map()))
    x.set(r.chiTieu, r.giaTri)
  }
  const tatCa = moc ? [...lans, moc] : lans
  const tt = new Map<string, TomTat>(tatCa.map((l) => [l.id, tomTatLan(theoLan.get(l.id) ?? new Map())]))
  const dl = chenhLech(tatCa.map((l) => ({ id: l.id, trangThai: l.trangThai, tt: tt.get(l.id)! })))
  const ds = new Map(dsRows.map((d) => [d.lanId, d]))
  // Thẻ "lần mới nhất" và ma trận chỉ ở trang 1 (trang sau là lịch sử cũ).
  const moiNhat = trang === 1 ? lans.find((l) => l.trangThai !== 'BI_TU_CHOI' && coSo(tt.get(l.id)!)) ?? null : null
  // Tải sổ Excel: còn danh sách giấy (chưa dọn); bản "đã hiệu chỉnh" chỉ cho lần đang công bố hoặc chờ duyệt (Codex VT-09 #2).
  const taiDuoc = (id: string) => xem && co062 && !!ds.get(id) && !ds.get(id)!.daDonDong
  const taiHc = (l: Lan) => taiDuoc(l.id) && co063 && (l.id === hienHanh || l.trangThai === 'CHO_DUYET')
  // Ma trận phù hiệu theo loại: 10 lần có số gần nhất.
  const maTran = trang === 1 ? lans.filter((l) => l.trangThai !== 'BI_TU_CHOI' && coSo(tt.get(l.id)!)).slice(0, 10).reverse() : []

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <History className="size-6 text-emerald-600" />
        <div>
          <h1 className="text-xl font-semibold">Kết quả từng lần đồng bộ QLVT</h1>
          <p className="text-sm text-muted-foreground">
            Mỗi lần lấy số từ QLVT được lưu lại đủ số liệu. Bấm số lần để xem chi tiết; tải sổ Excel từng sheet khi lần đó còn danh sách giấy.
          </p>
        </div>
        <Link href={GOC} className="ml-auto inline-flex items-center gap-1 text-sm underline"><ArrowLeft className="size-4" />Số liệu QLVT</Link>
      </div>

      {!hienHanh ? (
        <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <div>
            <b>Chưa có lần nào được công bố.</b> Các trang Số liệu QLVT, Tổng hợp đơn vị, Danh sách giấy chỉ hiện số của lần đang
            công bố. Lần đầu tiên phải được lãnh đạo Phòng QLVT (hoặc lãnh đạo Sở, quản trị) duyệt, người đẩy số không tự duyệt lần
            của mình. Từ đó, lần nào số không biến động bất thường sẽ tự công bố; lần biến động lớn chờ duyệt.
            {choMoi && <> Lần mới nhất đang chờ: <Link className="font-semibold underline" href={`${GOC}/lich-su/${choMoi}`}>#{choMoi} — mở để xem và duyệt</Link>.</>}
          </div>
        </div>
      ) : cho > 0 && choMoi && (
        <div className="flex items-start gap-2 rounded-md border border-sky-300 bg-sky-50 p-3 text-sm text-sky-900 dark:border-sky-700 dark:bg-sky-950/40 dark:text-sky-200">
          <Info className="mt-0.5 size-4 shrink-0" />
          <div>
            Đang công bố lần <Link className="font-semibold underline" href={`${GOC}/lich-su/${hienHanh}`}>#{hienHanh}</Link>;
            có {cho} lần chờ duyệt (mới nhất <Link className="underline" href={`${GOC}/lich-su/${choMoi}`}>#{choMoi}</Link>).
          </div>
        </div>
      )}

      {moiNhat && <TheMoiNhat l={moiNhat} t={tt.get(moiNhat.id)!} d={dl.get(moiNhat.id)!} hienHanh={hienHanh} ds={ds.get(moiNhat.id)}
        tai={taiDuoc(moiNhat.id)} taiHc={taiHc(moiNhat)} />}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Các lần đồng bộ: tổng {tong.toLocaleString('vi-VN')} lần
            {soTrang > 1 && <span className="font-normal text-muted-foreground"> · trang {trang}/{soTrang}</span>}
          </CardTitle>
          <CardDescription>
            Số &quot;còn hiệu lực&quot; theo ảnh chụp QLVT của từng lần. Số nhỏ bên dưới là chênh lệch so với lần hợp lệ liền trước
            (ghi &quot;so với #…&quot; dưới số lần; bỏ qua lần bị từ chối). Ô &quot;—&quot;: lần đó không có đủ mã để tính (gói cũ).
            Danh sách giấy được giữ cho lần đang công bố, các lần chờ duyệt và 2 lần mới nhất khác; lần cũ hơn chỉ còn bảng số,
            không tải được sổ Excel.
          </CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {/* Không đặt min-w: dưới 1024px globals.css đã cho mọi <table> trong <main> tự cuộn ngang (tránh 2 thanh cuộn lồng nhau). */}
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="py-2 pr-3 font-medium">Lần</th>
                <th className="py-2 pr-3 font-medium">Ảnh chụp QLVT lúc</th>
                <th className="py-2 pr-3 font-medium">Trạng thái</th>
                {COT.map((c) => <th key={c.k} className="py-2 pr-3 text-right font-medium">{c.ngan}</th>)}
                <th className="py-2 pr-3 font-medium">Sổ Excel</th>
                <th className="py-2 font-medium">Ghi chú</th>
              </tr>
            </thead>
            <tbody>
              {lans.length === 0 && <tr><td colSpan={COT.length + 5} className="py-3 text-muted-foreground">
                {tong === 0 ? 'Chưa có lần đồng bộ nào.' : <>Trang {trang} không có lần nào. <Link className="underline" href={`${GOC}/lich-su`}>Về trang đầu</Link></>}
              </td></tr>}
              {lans.map((l) => {
                const t = tt.get(l.id)!, d = dl.get(l.id)!, g = ds.get(l.id)
                return (
                  <tr key={l.id} className={`border-b align-top last:border-0 ${l.id === hienHanh ? 'bg-emerald-50 dark:bg-emerald-950/30' : ''}`}>
                    <td className="py-2 pr-3 font-medium whitespace-nowrap">
                      <Link className="underline" href={`${GOC}/lich-su/${l.id}`}>#{l.id}</Link>
                      {l.id === hienHanh && <span className="block text-xs text-emerald-700 dark:text-emerald-400">đang công bố</span>}
                      {d.truoc && coSo(t) && <span className="block text-xs font-normal text-muted-foreground">so với #{d.truoc}</span>}
                    </td>
                    <td className="py-2 pr-3 whitespace-nowrap">
                      {gio(l.lucLay ?? l.lucNhan)}
                      <span className="block text-xs text-muted-foreground">{l.nguoiDay}</span>
                    </td>
                    <td className="py-2 pr-3"><Badge variant={NHAN_TRANG_THAI[l.trangThai]?.mau ?? 'outline'}>{NHAN_TRANG_THAI[l.trangThai]?.ten ?? l.trangThai}</Badge></td>
                    {COT.map((c) => (
                      <td key={c.k} className="py-2 pr-3 text-right tabular-nums">
                        {so(t[c.k])}
                        <Lech n={d.d[c.k]} />
                      </td>
                    ))}
                    <td className="py-2 pr-3 whitespace-nowrap text-xs">
                      {taiDuoc(l.id) ? (
                        <>
                          <a href={`/api/qlvt/dong-bo/${l.id}/xuat`} className="inline-flex items-center gap-1 text-emerald-700 underline dark:text-emerald-400">
                            <FileSpreadsheet className="size-3.5" />Số gốc
                          </a>
                          {taiHc(l) && <a href={`/api/qlvt/dong-bo/${l.id}/xuat?hc=1`} className="ml-2 underline">Đã hiệu chỉnh</a>}
                        </>
                      ) : <span className="text-muted-foreground">{!co062 || !xem ? '—' : !g ? 'không kèm danh sách' : g.daDonDong ? 'danh sách đã dọn' : '—'}</span>}
                    </td>
                    <td className="max-w-sm py-2 text-xs">
                      {g?.canhBao && <p className="text-amber-700 dark:text-amber-400">{rutGon(g.canhBao)}</p>}
                      {l.trangThai === 'BI_TU_CHOI' && l.lyDo && <p className="text-red-700 dark:text-red-400">{rutGon(l.lyDo)}</p>}
                      {l.nguoiDuyet && <p className="text-muted-foreground">Duyệt: {l.nguoiDuyet}, {gio(l.duyetLuc)}{l.ghiChuDuyet ? ` — ${l.ghiChuDuyet}` : ''}</p>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {soTrang > 1 && (
            <nav className="mt-3 flex flex-wrap items-center gap-3 text-sm" aria-label="Phân trang">
              {trang > 1 && <Link className="underline" href={`${GOC}/lich-su?trang=${trang - 1}`}>← Mới hơn</Link>}
              <span className="text-muted-foreground">Trang {trang}/{soTrang}</span>
              {trang < soTrang && <Link className="underline" href={`${GOC}/lich-su?trang=${trang + 1}`}>Cũ hơn →</Link>}
            </nav>
          )}
        </CardContent>
      </Card>

      {maTran.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Phù hiệu, biển hiệu theo loại qua các lần</CardTitle>
            <CardDescription>{maTran.length} lần có số gần nhất (cũ → mới), không tính lần bị từ chối. Ô được tô màu là số đã thay đổi so với lần ngay bên trái.</CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-muted-foreground">
                  <th className="py-1.5 pr-3 text-left font-medium">Loại</th>
                  {maTran.map((l) => (
                    <th key={l.id} className="py-1.5 pl-3 text-right font-medium">
                      <Link className="underline" href={`${GOC}/lich-su/${l.id}`}>#{l.id}</Link>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...MA_PHU_HIEU.map((m) => ({ ma: m, ten: TEN_PHU_HIEU[m] ?? m })), { ma: '_TONG', ten: 'Tổng' }].map((r) => (
                  <tr key={r.ma} className={`border-b last:border-0 ${r.ma === '_TONG' ? 'font-semibold' : ''}`}>
                    <td className="py-1.5 pr-3">{r.ten}</td>
                    {maTran.map((l, i) => {
                      const v = (x: Lan) => (r.ma === '_TONG' ? tt.get(x.id)!.phuHieu : tt.get(x.id)!.phTheoLoai[r.ma])
                      const doi = i > 0 && v(l) !== v(maTran[i - 1])
                      return <td key={l.id} className={`py-1.5 pl-3 text-right tabular-nums ${doi ? 'bg-amber-100 font-semibold dark:bg-amber-900/40' : ''}`}>{so(v(l))}</td>
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle className="text-base">Lịch sử lần được công bố</CardTitle></CardHeader>
        <CardContent>
          <ul className="space-y-1 text-sm">
            {conTro.length === 0 && <li className="text-muted-foreground">Chưa có.</li>}
            {conTro.map((c) => (
              <li key={c.id}>{gio(c.capNhatLuc)}: công bố lần <Link className="underline" href={`${GOC}/lich-su/${c.lanId}`}>#{c.lanId}</Link>
                {c.lanTruocId ? ` (thay #${c.lanTruocId})` : ''} — {c.nguoi}, {c.lyDo}</li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  )
}

/** Cảnh báo/lý do lưu dạng "a; b; c" — hiện 2 ý đầu. */
function rutGon(s: string): string {
  const a = s.split('; ')
  return a.slice(0, 2).join('; ') + (a.length > 2 ? ` (+${a.length - 2} ý)` : '')
}

function Lech({ n }: { n: number | null }) {
  if (n === null) return null
  if (n === 0) return <span className="block text-xs text-muted-foreground">=</span>
  return <span className={`block text-xs ${n > 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'}`}>{n > 0 ? '+' : '−'}{Math.abs(n).toLocaleString('vi-VN')}</span>
}

function TheMoiNhat({ l, t, d, hienHanh, ds, tai, taiHc }: {
  l: Lan; t: TomTat; d: { truoc: string | null; d: Record<ChiSo, number | null> }; hienHanh: string | null; ds?: Ds; tai: boolean; taiHc: boolean
}) {
  const congBo = l.id === hienHanh
  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
          <CardTitle className="text-base">Lần mới nhất: #{l.id}</CardTitle>
          <Badge variant={NHAN_TRANG_THAI[l.trangThai]?.mau ?? 'outline'}>{NHAN_TRANG_THAI[l.trangThai]?.ten ?? l.trangThai}</Badge>
          {congBo
            ? <span className="inline-flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-400"><CheckCircle2 className="size-3.5" />đang công bố</span>
            : <span className="inline-flex items-center gap-1 text-xs text-amber-700 dark:text-amber-400"><Clock className="size-3.5" />chưa công bố — số tham khảo</span>}
        </div>
        <CardDescription>
          Ảnh chụp QLVT lúc {gio(l.lucLay ?? l.lucNhan)}, do {l.nguoiDay} đồng bộ.
          {d.truoc ? ` Chênh lệch so với lần #${d.truoc}.` : ' Chưa có lần trước để so.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {COT.map((c) => (
            <div key={c.k} className="rounded-lg border p-3">
              <p className="text-xs text-muted-foreground">{c.ten}</p>
              <p className="text-2xl font-semibold tabular-nums">{so(t[c.k])}</p>
              <Lech n={d.d[c.k]} />
            </div>
          ))}
        </div>
        {ds?.canhBao && (
          <p className="flex items-start gap-1.5 text-xs text-amber-800 dark:text-amber-300">
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />Cảnh báo khi nhận danh sách: {rutGon(ds.canhBao)}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Link href={`${GOC}/lich-su/${l.id}`} className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 hover:bg-muted">
            <FileSearch className="size-4 text-emerald-700" />Xem chi tiết{l.trangThai === 'CHO_DUYET' ? ' và duyệt' : ''}
          </Link>
          {tai && (
            <a href={`/api/qlvt/dong-bo/${l.id}/xuat`} className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 hover:bg-muted"
              title="Tệp Excel nhiều sheet như Phuhieu_VBA: TrangChu, Phuhieu, GPKD, GPVTQT, GP_Lienvan, Bienhieu, Tonghop, GPKD_PhuongTien, So_DongBo">
              <FileSpreadsheet className="size-4 text-emerald-700" />Tải sổ Excel — số QLVT gốc
            </a>
          )}
          {taiHc && (
            <a href={`/api/qlvt/dong-bo/${l.id}/xuat?hc=1`} className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 hover:bg-muted">
              <FileSpreadsheet className="size-4 text-emerald-700" />Theo số đã hiệu chỉnh
            </a>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
