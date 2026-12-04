import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ArrowLeft, FileSpreadsheet, ListChecks, Search } from 'lucide-react'
import { requireDeptAccess } from '@/lib/auth'
import { daCai061, PHONG_QLVT } from '@/lib/qlvt/dong-bo-may-chu'
import { daCai062, docDsHienHanh, docDongDs, demTongHc, ghiNhatKyDs } from '@/lib/qlvt/danh-sach-may-chu'
import {
  docLoc, chuoiLoc, COT_HIEN_THI, LOAI_GIAY, TEN_LOAI_GIAY, oHienThi, luaChonMa, LOC_HC, TEN_LOC_HC, type LocDs,
} from '@/lib/qlvt/danh-sach'
import { daCai063, coTheHieuChinh } from '@/lib/qlvt/hieu-chinh-may-chu'
import { cauHinhHc } from '@/lib/qlvt/hieu-chinh'
import { NutHieuChinh, NutBoSung } from '@/components/qlvt/hieu-chinh-giay'
import { LOAI_DON_VI, KHU_VUC, TEN_LOAI, TEN_KHU_VUC } from '@/lib/qlvt/tong-hop-don-vi'
import { Card, CardContent } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

export const dynamic = 'force-dynamic'

// VT-07: danh sách từng giấy còn hiệu lực (lần đang công bố). Có biển số, tên đơn vị: chỉ Phòng QLVT, lãnh đạo Sở, quản trị
// (requireDeptAccess); mỗi lần xem ghi nhật ký QLVT_XEM_DS.

const MOI_TRANG = 50
const so = (n: number) => n.toLocaleString('vi-VN')
const gio = (s: string) => new Date(s).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour12: false })
const GOC = '/dashboard/phong-ql-vt/so-lieu-qlvt'
const NHAN_HH: Record<string, string> = { '0': 'Còn hạn theo ngày (kể cả giấy không ghi hạn)', '30': 'Hết hạn trong 30 ngày', '60': 'Hết hạn trong 60 ngày', '90': 'Hết hạn trong 90 ngày', '-1': 'Đã quá ngày hết hạn (QLVT vẫn ghi còn hiệu lực)' }

type SP = Record<string, string | string[] | undefined>

export default async function DanhSachGiayPage({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requireDeptAccess(PHONG_QLVT)
  if (!(await daCai061()) || !(await daCai062())) {
    return <Khung><p className="text-muted-foreground">Chức năng danh sách giấy QLVT chưa được cài trên máy chủ (migration 062).</p></Khung>
  }
  const l = docLoc(await searchParams)
  const { ds, lanCongBo } = await docDsHienHanh()
  if (!ds) {
    return (
      <Khung>
        <p className="text-muted-foreground">
          {lanCongBo
            ? `Lần đang công bố (#${lanCongBo}) không kèm danh sách giấy. Danh sách chỉ có khi đồng bộ bằng tiện ích bản 1.2.0 trở lên (nút "Lấy số từ QLVT"), và có sau khi lần đó được công bố.`
            : 'Chưa có lần đồng bộ nào được công bố. Danh sách chỉ hiện sau khi lãnh đạo duyệt một lần đồng bộ.'}{' '}
          <Link href="/dashboard/phong-ql-vt/so-lieu-qlvt/lich-su" className="underline">Xem kết quả từng lần và tải sổ Excel (kể cả lần chờ duyệt)</Link>
        </p>
      </Khung>
    )
  }
  // VT-08a: mặc định xem số ĐÃ HIỆU CHỈNH (người dùng chốt 03/12/2026); chưa cài 063 thì như số gốc.
  const co063 = await daCai063()
  const apHc = co063 && !l.goc
  const suaDuoc = co063 && (await coTheHieuChinh(user))
  const [{ tong, dong }, tongHc] = await Promise.all([
    docDongDs(ds.lanId, l, MOI_TRANG, (l.trang - 1) * MOI_TRANG, apHc),
    apHc ? demTongHc(ds.lanId) : null,
  ])
  const soTrang = Math.max(1, Math.ceil(tong / MOI_TRANG))
  // Liên kết cũ trỏ trang vượt tổng (bộ lọc/lần công bố đã đổi) → về trang cuối, không báo "không có giấy" sai.
  if (l.trang > soTrang) redirect(`${GOC}/danh-sach?${chuoiLoc(l, { trang: soTrang })}`)
  if (!(await ghiNhatKyDs(user.id, 'QLVT_XEM_DS', ds.lanId, l, dong.length))) {
    return <Khung><p className="text-destructive">Không ghi được nhật ký truy cập nên chưa hiển thị danh sách. Thử lại sau hoặc báo quản trị.</p></Khung>
  }
  const cot = COT_HIEN_THI[l.loai]
  const soTheoLoai: Record<string, number> = { PH: ds.soPH, GPKD: ds.soGPKD, QT: ds.soQT, LV: ds.soLV }
  const ma = luaChonMa(l.loai)
  const cauHinh = suaDuoc ? cauHinhHc() : null

  return (
    <Khung>
      <p className="text-sm text-muted-foreground">
        Ảnh chụp QLVT lúc <b>{gio(ds.lucLay)}</b>, lần đồng bộ #{ds.lanId} do {ds.nguoiDay} thực hiện. Chỉ gồm giấy <b>còn hiệu lực</b> tại
        lúc chụp; &quot;hết hạn trong N ngày&quot; tính từ hôm nay. Tài liệu có biển số, tên đơn vị: chỉ dùng cho công tác quản lý.
      </p>
      {ds.canhBao && (
        <details className="rounded-md border border-amber-300 bg-amber-50 p-2 text-xs text-amber-800">
          <summary>Danh sách có chênh lệch so với bảng tổng hợp hoặc có dòng thiếu thông tin (bấm để xem số cụ thể)</summary>
          <p className="mt-1 whitespace-pre-wrap">{ds.canhBao}</p>
        </details>
      )}

      {co063 && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted-foreground">Xem số:</span>
          <Link href={`${GOC}/danh-sach?${chuoiLoc(l, { goc: false, trang: 1 })}`}
            className={`rounded-md border px-2 py-1 ${!l.goc ? 'border-emerald-600 bg-emerald-50 font-medium text-emerald-800' : 'hover:bg-muted'}`}>Đã hiệu chỉnh</Link>
          <Link href={`${GOC}/danh-sach?${chuoiLoc(l, { goc: true, hc: null, trang: 1 })}`}
            className={`rounded-md border px-2 py-1 ${l.goc ? 'border-emerald-600 bg-emerald-50 font-medium text-emerald-800' : 'hover:bg-muted'}`}>QLVT gốc</Link>
          <Link href={`${GOC}/hieu-chinh`} className="underline">Trang hiệu chỉnh số liệu</Link>
          {cauHinh && !l.goc && <span className="ml-auto"><NutBoSung key={l.loai} loai={l.loai} tenLoai={TEN_LOAI_GIAY[l.loai]} cauHinh={cauHinh} /></span>}
        </div>
      )}
      {apHc && (
        <p className="text-xs text-muted-foreground">
          Đang xem số <b>đã hiệu chỉnh</b> của lãnh đạo Phòng QLVT: giấy đã loại bị ẩn (lọc &quot;Đã loại khỏi thống kê&quot; để xem), giấy bổ sung tay
          được tính. Bấm &quot;QLVT gốc&quot; để xem đúng ảnh chụp QLVT.
        </p>
      )}

      {l.trung && (
        <p className="rounded-md border border-amber-300 bg-amber-50 p-2 text-xs text-amber-800">
          Đang xem giấy <b>nghi trùng</b>: cùng số giấy, hoặc cùng biển số và cùng loại phù hiệu/lĩnh vực. Sắp theo biển số → loại →
          số giấy (giấy trùng số nhưng khác biển số: tìm theo số giấy để xem cặp). Thường là giấy cũ chưa thu hồi khi cấp lại.
          {l.hh === 0
            ? <> Đang lọc &quot;Còn hạn theo ngày&quot;: chỉ xét trùng <b>giữa các giấy còn hạn</b> (trùng thật).</>
            : <> Liên vận hay có giấy cũ đã quá hạn cùng giấy mới: chọn Hạn = &quot;Còn hạn theo ngày&quot; để chỉ xét trùng giữa các giấy còn hạn.</>}
        </p>
      )}

      <div className="flex flex-wrap gap-1.5">
        {LOAI_GIAY.map((x) => (
          <Link key={x} href={`${GOC}/danh-sach?loai=${x}`}
            className={`rounded-md border px-3 py-1.5 text-sm ${x === l.loai ? 'border-emerald-600 bg-emerald-600 text-white' : 'hover:bg-muted'}`}>
            {/* Số trên tab theo chế độ đang xem: đã hiệu chỉnh (kèm gốc khi khác) hoặc QLVT gốc (Codex VT-08 #4). */}
            {TEN_LOAI_GIAY[x]} <span className="tabular-nums opacity-80">({so(tongHc ? tongHc[x] : soTheoLoai[x])}{tongHc && tongHc[x] !== soTheoLoai[x] ? `; gốc ${so(soTheoLoai[x])}` : ''})</span>
          </Link>
        ))}
      </div>

      <form method="get" className="flex flex-wrap items-end gap-2 text-sm">
        <input type="hidden" name="loai" value={l.loai} />
        {l.goc && <input type="hidden" name="cd" value="goc" />}
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Tìm số giấy, biển số, mã số, tên đơn vị</span>
          <input name="tim" defaultValue={l.tim} maxLength={100} className="h-9 w-64 rounded-md border bg-background px-2" />
        </label>
        {ma.length > 0 && (
          <Chon ten="ma" nhan={l.loai === 'PH' ? 'Loại phù hiệu' : 'Lĩnh vực'} giaTri={l.ma} lua={ma.map((m) => [m.ma, m.ten])} />
        )}
        <Chon ten="ldv" nhan="Loại đơn vị" giaTri={l.ldv} lua={LOAI_DON_VI.map((x) => [x, TEN_LOAI[x]])} />
        <Chon ten="kv" nhan="Khu vực" giaTri={l.kv} lua={KHU_VUC.map((x) => [x, TEN_KHU_VUC[x]])} />
        <Chon ten="hh" nhan="Hạn" giaTri={l.hh === null ? null : String(l.hh)} lua={Object.entries(NHAN_HH)} />
        <Chon ten="trung" nhan="Trùng lặp" giaTri={l.trung ? '1' : null} lua={[['1', 'Chỉ giấy nghi trùng']]} />
        {apHc && <Chon ten="hc" nhan="Hiệu chỉnh" giaTri={l.hc} lua={LOC_HC.map((x) => [x, TEN_LOC_HC[x]])} />}
        <button type="submit" className="inline-flex h-9 items-center gap-1 rounded-md bg-emerald-600 px-3 text-white"><Search className="size-4" />Lọc</button>
        <Link href={`${GOC}/danh-sach?loai=${l.loai}${l.goc ? '&cd=goc' : ''}`} className="h-9 content-center px-2 underline">Bỏ lọc</Link>
        <a href={`/api/qlvt/danh-sach/xuat?${chuoiLoc(l, { trang: 1 })}`} className="ml-auto inline-flex h-9 items-center gap-1 rounded-md border px-3 hover:bg-muted">
          <FileSpreadsheet className="size-4 text-emerald-600" />Xuất Excel ({so(tong)} dòng)
        </a>
      </form>

      <Card>
        <CardContent className="overflow-x-auto p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-12 text-right">STT</TableHead>
                {cot.map((c) => <TableHead key={c.khoa}>{c.ten}</TableHead>)}
                {apHc && <TableHead>Hiệu chỉnh</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {dong.length === 0 && (
                <TableRow><TableCell colSpan={cot.length + (apHc ? 2 : 1)} className="text-center text-muted-foreground">Không có giấy nào theo bộ lọc</TableCell></TableRow>
              )}
              {dong.map((d, i) => (
                <TableRow key={d.stt} className={d.biLoai ? 'text-muted-foreground line-through' : undefined}>
                  <TableCell className="text-right tabular-nums text-muted-foreground">{(l.trang - 1) * MOI_TRANG + i + 1}</TableCell>
                  {cot.map((c) => (
                    <TableCell key={c.khoa} className={c.khoa === 'tenDonVi' || c.khoa === 'cuaKhau' ? 'min-w-56 whitespace-normal' : 'whitespace-nowrap'}>
                      {oHienThi(l.loai, d as unknown as Record<string, unknown>, c.khoa)}
                    </TableCell>
                  ))}
                  {apHc && (
                    <TableCell className="whitespace-nowrap no-underline">
                      <span className="flex items-center gap-1.5">
                        {d.biLoai && <span className="rounded bg-slate-200 px-1.5 text-xs text-slate-700">Đã loại</span>}
                        {d.nguon === 'BO_SUNG' && <span className="rounded bg-sky-100 px-1.5 text-xs text-sky-800">Bổ sung tay</span>}
                        {d.coHc && d.khoa && (
                          <Link href={`${GOC}/hieu-chinh?khoa=${encodeURIComponent(d.khoa)}&loai=${l.loai}`} className="text-xs underline">Xem hiệu chỉnh</Link>
                        )}
                        {cauHinh && d.nguon === 'QLVT' && d.khoa && <NutHieuChinh lanId={ds.lanId} loai={l.loai} dong={d} cauHinh={cauHinh} />}
                        {cauHinh && d.nguon === 'QLVT' && !d.khoa && <span className="text-xs text-muted-foreground" title="Thiếu số giấy, hoặc biển số + ngày cấp">Không nhận diện được</span>}
                      </span>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <PhanTrang l={l} soTrang={soTrang} tong={tong} />
    </Khung>
  )
}

function Chon({ ten, nhan, giaTri, lua }: { ten: string; nhan: string; giaTri: string | null; lua: [string, string][] }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs text-muted-foreground">{nhan}</span>
      <select name={ten} defaultValue={giaTri ?? ''} className="h-9 rounded-md border bg-background px-2">
        <option value="">Tất cả</option>
        {lua.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    </label>
  )
}

function PhanTrang({ l, soTrang, tong }: { l: LocDs; soTrang: number; tong: number }) {
  if (soTrang <= 1) return <p className="text-sm text-muted-foreground">{so(tong)} giấy</p>
  const den = (t: number) => `${GOC}/danh-sach?${chuoiLoc(l, { trang: t })}`
  return (
    <div className="flex items-center justify-between text-sm">
      <span className="text-muted-foreground">{so(tong)} giấy · trang {l.trang}/{so(soTrang)}</span>
      <div className="flex gap-2">
        {l.trang > 1 && <Link className="rounded-md border px-3 py-1 hover:bg-muted" href={den(l.trang - 1)}>← Trước</Link>}
        {l.trang < soTrang && <Link className="rounded-md border px-3 py-1 hover:bg-muted" href={den(l.trang + 1)}>Sau →</Link>}
      </div>
    </div>
  )
}

function Khung({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <ListChecks className="size-6 text-emerald-600" />
        <div>
          <h1 className="text-xl font-semibold">Danh sách giấy QLVT</h1>
          <p className="text-sm text-muted-foreground">Phù hiệu, giấy phép kinh doanh, giấy phép vận tải quốc tế, giấy phép liên vận còn hiệu lực</p>
        </div>
        <Link href={GOC} className="ml-auto inline-flex items-center gap-1 text-sm underline"><ArrowLeft className="size-4" />Số liệu QLVT</Link>
      </div>
      {children}
    </div>
  )
}
