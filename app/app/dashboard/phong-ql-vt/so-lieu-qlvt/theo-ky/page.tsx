import Link from 'next/link'
import { ArrowLeft, CalendarRange, Download, Info } from 'lucide-react'
import { requireDeptAccess } from '@/lib/auth'
import { daCai061, PHONG_QLVT } from '@/lib/qlvt/dong-bo-may-chu'
import { docKy, kyTruoc, cungKyNamTruoc, nhanKy, MA_KY, LOAI_KY, MAU_KY_SO, type Ky } from '@/lib/qlvt/ky-bao-cao'
import { chenh, TEN_TRANG_THAI, type O } from '@/lib/qlvt/theo-ky'
import { docTheoKyHienHanh } from '@/lib/qlvt/theo-ky-may-chu'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export const dynamic = 'force-dynamic'

/**
 * VT-11 (VT-05 giai đoạn 3): số giấy theo ngày cấp và hồ sơ theo ngày nhận/hoàn tất trong MỘT kỳ báo cáo, so với kỳ trước
 * và cùng kỳ năm trước. Chỉ đọc lần đồng bộ đang công bố. Thiết kế `docs/qlvt/VT05_GD3_THIET_KE.md`.
 */
type SP = { loai?: string; kySo?: string; tu?: string; den?: string }
type SPVao = Record<string, string | string[] | undefined>
const GOC = '/dashboard/phong-ql-vt/so-lieu-qlvt'
const so = (n: number) => n.toLocaleString('vi-VN')
const gio = (s: string) => new Date(s).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour12: false })

/** Mặc định: tháng lịch trước tháng hiện tại (giờ Việt Nam). */
function macDinh(): SP {
  const [y, m] = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).split('-').map(Number)
  return m === 1 ? { loai: 'TL', kySo: `12/${y - 1}` } : { loai: 'TL', kySo: `${String(m - 1).padStart(2, '0')}/${y}` }
}

export default async function TheoKyPage({ searchParams }: { searchParams: Promise<SPVao> }) {
  await requireDeptAccess(PHONG_QLVT)
  if (!(await daCai061())) {
    return <Khung><p className="text-muted-foreground">Chức năng đồng bộ số liệu QLVT chưa được cài trên máy chủ (migration 061).</p></Khung>
  }
  const raw = await searchParams
  // Tham số lặp (?loai=a&loai=b) → từ chối, như route xuất (Codex VT-11 #4).
  if ((['loai', 'kySo', 'tu', 'den'] as const).some((k) => Array.isArray(raw[k]))) {
    return <Khung vao={macDinh()}><Loi>Tham số trên địa chỉ bị lặp. Chọn lại kỳ.</Loi></Khung>
  }
  const sp = raw as SP
  const vao: SP = sp.loai ? { loai: sp.loai, kySo: sp.kySo, tu: sp.tu, den: sp.den } : macDinh()
  const r = docKy(vao)
  if (!r.ok) return <Khung vao={vao}><Loi>{r.loi}</Loi></Khung>
  const ky = r.ky
  const kys: [Ky, Ky | null, Ky | null] = [ky, kyTruoc(ky), cungKyNamTruoc(ky)]
  const d = await docTheoKyHienHanh(kys)
  if (!d) {
    return (
      <Khung vao={vao}>
        <p className="text-muted-foreground">
          Chưa có lần đồng bộ nào được công bố. Số trên trang này chỉ hiện sau khi lãnh đạo phòng duyệt một lần đồng bộ.{' '}
          <Link href={`${GOC}/lich-su`} className="underline">Xem kết quả từng lần (kể cả lần chờ duyệt)</Link>
        </p>
      </Khung>
    )
  }
  if (ky.tu > d.ngayLay) {
    return <Khung vao={vao}><Loi>Kỳ bắt đầu sau ngày lấy số của lần đang công bố ({d.ngayLay.split('-').reverse().join('/')}). Chọn kỳ khác.</Loi></Khung>
  }
  const tamTinh = ky.den >= d.ngayLay
  const qs = new URLSearchParams(Object.entries(vao).filter(([, v]) => typeof v === 'string' && v) as [string, string][]).toString()
  return (
    <Khung vao={vao} xuat={`/api/qlvt/theo-ky/xuat?${qs}&lan=${d.lanId}`}>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{nhanKy(ky)}</CardTitle>
          <CardDescription>
            Lần #{d.lanId} đang công bố, do {d.nguoiDay} lấy từ QLVT {d.lucBatDau ? `từ ${gio(d.lucBatDau)} ` : ''}đến {gio(d.lucLay)}.
            {LOAI_KY[ky.ma].chuThich && <> Ghi chú loại kỳ: {LOAI_KY[ky.ma].chuThich}.</>}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {tamTinh && (
            <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">
              <Info className="mt-0.5 size-4 shrink-0" />
              SỐ TẠM TÍNH ĐẾN {gio(d.lucLay)}: kỳ chưa kết thúc hoặc kết thúc đúng ngày lấy số. Không tính chênh lệch.
            </div>
          )}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="py-1.5 pr-2">Chỉ tiêu</th>
                  <th className="py-1.5 pl-2 text-right">Kỳ này<br /><span className="font-normal">{khoang(kys[0])}</span></th>
                  <th className="py-1.5 pl-2 text-right">Kỳ trước<br /><span className="font-normal">{khoang(kys[1])}</span></th>
                  <th className="py-1.5 pl-2 text-right">So kỳ trước</th>
                  <th className="py-1.5 pl-2 text-right">Cùng kỳ năm trước<br /><span className="font-normal">{khoang(kys[2])}</span></th>
                  <th className="py-1.5 pl-2 text-right">So cùng kỳ</th>
                </tr>
              </thead>
              {d.bang.nhom.map((n) => (
                <tbody key={n.ma}>
                  <tr className="border-b bg-muted/40">
                    <td colSpan={6} className="py-1.5 pr-2 font-medium">{n.ten} <span className="text-xs font-normal text-muted-foreground">{n.dinhNghia}</span></td>
                  </tr>
                  {n.dong.map((r) => (
                    <tr key={r.ten} className={`border-b ${r.laTong ? 'font-semibold' : ''}`}>
                      <td className="py-1 pr-2">{r.ten}</td>
                      <td className="py-1 pl-2 text-right"><Oso o={r.o[0]} /></td>
                      <td className="py-1 pl-2 text-right"><Oso o={r.o[1]} /></td>
                      <td className="py-1 pl-2 text-right"><Chenh a={r.o[0]} b={r.o[1]} /></td>
                      <td className="py-1 pl-2 text-right"><Oso o={r.o[2]} /></td>
                      <td className="py-1 pl-2 text-right"><Chenh a={r.o[0]} b={r.o[2]} /></td>
                    </tr>
                  ))}
                </tbody>
              ))}
            </table>
          </div>
          <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
            <li>Số theo ngày cấp gồm cả giấy sau đó đã hết hiệu lực hoặc bị thu hồi; muốn biết số <b>hiện còn</b>, xem <Link href={`${GOC}/danh-sach`} className="underline">Danh sách giấy</Link>.</li>
            <li>&quot;Chưa xác định độ đầy đủ&quot;: kỳ bắt đầu trước mốc có dữ liệu đầy đủ (liên vận, hồ sơ: 01/01/2026; loại khác: 01/01/2024). Không hiện số 0 để tránh hiểu nhầm.</li>
            <li>Chênh lệch chỉ tính khi cả hai kỳ đều đủ số. Số của kỳ đã qua có thể đổi ở lần đồng bộ sau nếu QLVT nhập muộn hoặc sửa ngày.</li>
            {d.bang.ghiChuGoi.map((g) => <li key={g}>{g}</li>)}
          </ul>
        </CardContent>
      </Card>
    </Khung>
  )
}

function khoang(k: Ky | null) {
  if (!k) return '—'
  const v = (s: string) => `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`
  return `${v(k.tu)}–${v(k.den)}`
}

function Oso({ o }: { o: O }) {
  if (o.giaTri === null) return <span className="text-xs text-muted-foreground">{TEN_TRANG_THAI[o.trangThai]}</span>
  return (
    <span className="tabular-nums">
      {so(o.giaTri)}
      {o.trangThai !== 'DU' && <span className="ml-1 text-xs text-amber-700">({TEN_TRANG_THAI[o.trangThai]})</span>}
    </span>
  )
}

function Chenh({ a, b }: { a: O; b: O }) {
  const c = chenh(a, b)
  if (!c) return <span className="text-muted-foreground">—</span>
  const mau = c.so > 0 ? 'text-emerald-700' : c.so < 0 ? 'text-red-700' : ''
  return (
    <span className={`tabular-nums ${mau}`}>
      {c.so > 0 ? '+' : ''}{so(c.so)} ({c.phanTram === null ? '—' : `${c.phanTram > 0 ? '+' : ''}${c.phanTram.toLocaleString('vi-VN')}`}%)
    </span>
  )
}

function Loi({ children }: { children: React.ReactNode }) {
  return <div className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-800">{children}</div>
}

function Khung({ children, vao, xuat }: { children: React.ReactNode; vao?: SP; xuat?: string }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CalendarRange className="size-6 text-emerald-600" />
          <div>
            <h1 className="text-xl font-semibold">Số liệu QLVT theo kỳ báo cáo</h1>
            <p className="text-sm text-muted-foreground">Giấy cấp theo ngày cấp, hồ sơ theo ngày nhận và ngày hoàn tất; so kỳ trước, cùng kỳ năm trước</p>
          </div>
        </div>
        <div className="flex gap-3 text-sm">
          {xuat && (
            <a href={xuat} className="inline-flex items-center gap-1 rounded-md border px-3 py-1.5 hover:bg-muted">
              <Download className="size-4" />Xuất Excel
            </a>
          )}
          <Link href={GOC} className="inline-flex items-center gap-1 underline"><ArrowLeft className="size-4" />Số liệu QLVT</Link>
        </div>
      </div>
      {vao && <ChonKy vao={vao} />}
      {children}
    </div>
  )
}

/** Biểu mẫu GET: loại kỳ + kỳ số, hoặc từ ngày/đến ngày khi chọn "Tùy chọn". */
function ChonKy({ vao }: { vao: SP }) {
  return (
    <form method="get" className="flex flex-wrap items-end gap-3 rounded-md border p-3 text-sm">
      <label className="flex flex-col gap-1">
        <span className="text-xs text-muted-foreground">Loại kỳ</span>
        <select name="loai" defaultValue={vao.loai ?? 'TL'} className="rounded-md border px-2 py-1.5">
          {MA_KY.map((m) => <option key={m} value={m}>{LOAI_KY[m].ten}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-xs text-muted-foreground">Kỳ số (tháng 11/2026, quý Q4/2026, 6 tháng 6T2/2026, năm 2026)</span>
        <input name="kySo" defaultValue={vao.kySo ?? ''} placeholder={MAU_KY_SO.THANG} className="rounded-md border px-2 py-1.5" />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-xs text-muted-foreground">Từ ngày (Tùy chọn)</span>
        <input type="date" name="tu" defaultValue={vao.tu ?? ''} className="rounded-md border px-2 py-1.5" />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-xs text-muted-foreground">Đến ngày (Tùy chọn)</span>
        <input type="date" name="den" defaultValue={vao.den ?? ''} className="rounded-md border px-2 py-1.5" />
      </label>
      <button type="submit" className="rounded-md bg-emerald-600 px-3 py-1.5 text-white hover:bg-emerald-700">Xem số</button>
    </form>
  )
}
