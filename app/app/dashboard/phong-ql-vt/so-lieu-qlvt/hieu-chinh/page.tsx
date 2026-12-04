import Link from 'next/link'
import { ArrowLeft, FileSpreadsheet, PencilLine } from 'lucide-react'
import { requireDeptAccess } from '@/lib/auth'
import { db } from '@/lib/db'
import { daCai061, PHONG_QLVT, ghiLoi } from '@/lib/qlvt/dong-bo-may-chu'
import { daCai062, homNay } from '@/lib/qlvt/danh-sach-may-chu'
import { daCai063, coTheHieuChinh, docHieuChinh, type HcHienThi } from '@/lib/qlvt/hieu-chinh-may-chu'
import { LOAI_GIAY, TEN_LOAI_GIAY, luaChonMa, type LoaiGiay } from '@/lib/qlvt/danh-sach'
import {
  TEN_KIEU_HC, TEN_LY_DO, TEN_TRANG_THAI, THU_TU_TRANG_THAI, TEN_TRUONG, TRUONG_SO_SANH_BO_SUNG, cauHinhHc, hienGiaTri, type TruongSua,
} from '@/lib/qlvt/hieu-chinh'
import { ThaoTacHc, NutLoaiHangLoat } from '@/components/qlvt/hieu-chinh-giay'
import { Card, CardContent } from '@/components/ui/card'

export const dynamic = 'force-dynamic'

// VT-08a: trang hiệu chỉnh số liệu QLVT. Xem: Phòng QLVT, lãnh đạo Sở, quản trị (có biển số, tên đơn vị → ghi nhật ký
// QLVT_XEM_HC). Thao tác: chỉ lãnh đạo Phòng QLVT. Trạng thái so với lần đang công bố, tính lúc xem.

const GOC = '/dashboard/phong-ql-vt/so-lieu-qlvt'
const MOI_TRANG = 100
const so = (n: number) => n.toLocaleString('vi-VN')
const gio = (s: string | null) => (s ? new Date(s).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour12: false }) : '')
const MAU: Record<string, string> = {
  XUNG_DOT: 'bg-red-100 text-red-800', MO_HO: 'bg-orange-100 text-orange-800', KHONG_TIM_THAY: 'bg-amber-100 text-amber-800', DA_KHOP: 'bg-emerald-100 text-emerald-800',
  DANG_AP: 'bg-sky-100 text-sky-800', DA_DONG: 'bg-slate-200 text-slate-700',
}

type SP = Record<string, string | string[] | undefined>

export default async function HieuChinhPage({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requireDeptAccess(PHONG_QLVT)
  if (!(await daCai061()) || !(await daCai062()) || !(await daCai063())) {
    return <Khung><p className="text-muted-foreground">Chức năng hiệu chỉnh số liệu QLVT chưa được cài trên máy chủ (migration 063).</p></Khung>
  }
  const sp = await searchParams
  const mot = (k: string) => { const v = sp[k]; return typeof v === 'string' ? v : '' }
  const loai = (LOAI_GIAY as readonly string[]).includes(mot('loai')) ? (mot('loai') as LoaiGiay) : null
  const khoa = mot('khoa').slice(0, 400) || null
  const xemDong = mot('xem') === 'dong'
  const tt = (THU_TU_TRANG_THAI as readonly string[]).includes(mot('tt')) ? mot('tt') : null
  const trang = Math.max(1, Math.min(10_000, Number.parseInt(mot('trang'), 10) || 1))

  const [{ lanId, ds }, suaDuoc] = await Promise.all([docHieuChinh({ dong: xemDong, loai, khoa }), coTheHieuChinh(user)])
  const dem: Record<string, number> = {}
  for (const x of ds) dem[x.trangThaiHienThi] = (dem[x.trangThaiHienThi] ?? 0) + 1
  const loc = tt && !xemDong ? ds.filter((x) => x.trangThai === tt) : ds
  const soTrang = Math.max(1, Math.ceil(loc.length / MOI_TRANG))
  const hien = loc.slice((trang - 1) * MOI_TRANG, trang * MOI_TRANG)

  try {
    await db.auditLog.create({
      data: { userId: user.id, action: 'QLVT_XEM_HC', module: 'qlvt', targetType: 'qlvt_hc_giay', targetId: lanId,
        detail: JSON.stringify({ loai, coKhoa: !!khoa, xemDong, tt, trang, soDong: hien.length }) },
    })
  } catch (e) {
    ghiLoi('không ghi được nhật ký xem hiệu chỉnh', e)
    return <Khung><p className="text-destructive">Không ghi được nhật ký truy cập nên chưa hiển thị. Thử lại sau hoặc báo quản trị.</p></Khung>
  }
  const cauHinh = suaDuoc ? cauHinhHc() : null
  const url = (s: Record<string, string | null>) => {
    const p = new URLSearchParams()
    const x = { loai, khoa, xem: xemDong ? 'dong' : null, tt, ...s }
    for (const [k, v] of Object.entries(x)) if (v) p.set(k, v)
    return `${GOC}/hieu-chinh?${p.toString()}`
  }

  return (
    <Khung>
      <p className="text-sm text-muted-foreground">
        Hiệu chỉnh của lãnh đạo Phòng QLVT trên số liệu lấy từ QLVT: <b>sửa thông tin</b>, <b>loại khỏi thống kê</b>, <b>bổ sung giấy</b> QLVT
        thiếu, <b>ghi chú</b>. Ảnh chụp QLVT không bị sửa; hiệu chỉnh tự áp lại sau mỗi lần đồng bộ. Trạng thái so với lần đang công bố
        {lanId ? <> (#{lanId})</> : <> (chưa có lần công bố kèm danh sách)</>}: QLVT đổi khác số đã sửa → <b>xung đột</b>, hệ thống vẫn giữ số
        của lãnh đạo phòng cho tới khi xử lý.
        {!suaDuoc && <> Anh/chị chỉ có quyền xem.</>}
      </p>

      <div className="flex flex-wrap gap-1.5 text-sm">
        <Link href={url({ xem: null, tt: null, trang: null })} className={`rounded-md border px-3 py-1.5 ${!xemDong && !tt ? 'border-emerald-600 bg-emerald-600 text-white' : 'hover:bg-muted'}`}>
          Đang hiệu lực{!xemDong && <> ({so(ds.length)})</>}
        </Link>
        {!xemDong && THU_TU_TRANG_THAI.filter((k) => k !== 'MO_HO' || (dem[k] ?? 0) > 0).map((k) => (
          <Link key={k} href={url({ tt: k, trang: null })} className={`rounded-md border px-3 py-1.5 ${tt === k ? 'border-emerald-600 bg-emerald-600 text-white' : 'hover:bg-muted'}`}>
            {TEN_TRANG_THAI[k]} ({so(dem[k] ?? 0)})
          </Link>
        ))}
        <Link href={url({ xem: 'dong', tt: null, trang: null })} className={`rounded-md border px-3 py-1.5 ${xemDong ? 'border-emerald-600 bg-emerald-600 text-white' : 'hover:bg-muted'}`}>Đã đóng (200 gần nhất)</Link>
        <span className="ml-auto flex flex-wrap gap-1.5">
          <Link href={url({ loai: null, trang: null })} className={`rounded-md border px-2 py-1.5 ${!loai ? 'bg-muted font-medium' : ''}`}>Mọi loại</Link>
          {LOAI_GIAY.map((l) => <Link key={l} href={url({ loai: l, trang: null })} className={`rounded-md border px-2 py-1.5 ${loai === l ? 'bg-muted font-medium' : ''}`}>{l}</Link>)}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        {cauHinh && lanId && !xemDong && (
          <>
            <NutLoaiHangLoat lanId={lanId} homNay={homNay()} cauHinh={cauHinh}
              loaiGiay={LOAI_GIAY.map((l) => [l, TEN_LOAI_GIAY[l]] as [string, string])} />
            <span className="text-xs text-muted-foreground">Loại một lần nhiều giấy đã hết hạn hoặc bản sao trùng (xem trước rồi mới loại).</span>
          </>
        )}
        <a className="ml-auto inline-flex items-center gap-1 rounded-md border px-3 py-1.5 hover:bg-muted"
          href={`/api/qlvt/hieu-chinh/xuat?${new URLSearchParams(Object.entries({ loai, xem: xemDong ? 'dong' : null, tt }).filter((e): e is [string, string] => !!e[1])).toString()}`}>
          <FileSpreadsheet className="size-4" />Xuất Excel
        </a>
      </div>
      {khoa && <p className="text-sm">Đang xem hiệu chỉnh của một giấy. <Link className="underline" href={url({ khoa: null })}>Xem tất cả</Link></p>}

      <Card>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/50 text-left text-muted-foreground">
                <th className="px-2 py-2 font-medium">Trạng thái</th>
                <th className="px-2 py-2 font-medium">Giấy</th>
                <th className="px-2 py-2 font-medium">Nội dung hiệu chỉnh</th>
                <th className="px-2 py-2 font-medium">Lý do, căn cứ</th>
                <th className="px-2 py-2 font-medium">Người, thời điểm</th>
                {cauHinh && !xemDong && <th className="px-2 py-2 font-medium" />}
              </tr>
            </thead>
            <tbody>
              {hien.length === 0 && <tr><td colSpan={6} className="p-4 text-center text-muted-foreground">Chưa có hiệu chỉnh nào</td></tr>}
              {hien.map((x) => (
                <tr key={x.id} className="border-b align-top last:border-0">
                  <td className="px-2 py-2">
                    <span className={`rounded px-1.5 py-0.5 text-xs ${MAU[x.trangThaiHienThi]}`}>{x.trangThaiHienThi === 'DA_DONG' ? 'Đã đóng' : TEN_TRANG_THAI[x.trangThai]}</span>
                    {x.moHo && <span className="mt-1 block text-xs text-amber-700" title={x.trangThai === 'MO_HO' ? 'Khoá nhận diện khớp nhiều giấy KHÁC nhau: hiệu chỉnh không được áp, xem rồi đóng' : 'Khoá nhận diện khớp nhiều giấy giống hệt nhau'}>{x.kieu === 'LOAI' && x.loaiBanSao ? 'Có bản sao' : 'Khớp nhiều giấy'}</span>}
                    <span className="mt-1 block text-xs text-muted-foreground">{TEN_KIEU_HC[x.kieu]}</span>
                  </td>
                  <td className="px-2 py-2">
                    <span className="block text-xs text-muted-foreground">{TEN_LOAI_GIAY[x.loai]}{x.maLoai ? ` · ${luaChonMa(x.loai).find((m) => m.ma === x.maLoai)?.ten ?? x.maLoai}` : ''}</span>
                    {x.soGiay ?? '(không số)'}{x.bienSo ? <> · {x.bienSo}</> : null}
                    {x.qlvt?.tenDonVi && <span className="block text-xs text-muted-foreground">{x.qlvt.tenDonVi}</span>}
                  </td>
                  <td className="px-2 py-2"><NoiDung x={x} /></td>
                  <td className="max-w-72 px-2 py-2">
                    <span className="block text-xs text-muted-foreground">{TEN_LY_DO[x.lyDoMa]}</span>
                    {x.lyDo}
                    {x.canCu && <span className="block text-xs">Căn cứ: {x.canCu}</span>}
                    {x.lyDoDong && <span className="block text-xs">Lý do đóng: {x.lyDoDong}</span>}
                  </td>
                  <td className="whitespace-nowrap px-2 py-2 text-xs">
                    Tạo: {x.taoBoi}<br />{gio(x.taoLuc)}
                    {x.suaLuc && <><br />Sửa: {x.suaBoi}, {gio(x.suaLuc)}</>}
                    {x.dongLuc && <><br />Đóng: {x.dongBoi}, {gio(x.dongLuc)}</>}
                  </td>
                  {cauHinh && !xemDong && (
                    <td className="px-2 py-2">
                      <ThaoTacHc id={x.id} phienBan={x.phienBan} kieu={x.kieu} xungDot={x.trangThai === 'XUNG_DOT'} cauHinh={cauHinh}
                        truong={x.kieu === 'SUA' && x.truong ? Object.fromEntries(Object.entries(x.truong).map(([k, v]) => [k, v?.moi ?? ''])) : null} />
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {soTrang > 1 && (
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">{so(loc.length)} hiệu chỉnh · trang {trang}/{so(soTrang)}</span>
          <div className="flex gap-2">
            {trang > 1 && <Link className="rounded-md border px-3 py-1 hover:bg-muted" href={url({ trang: String(trang - 1) })}>← Trước</Link>}
            {trang < soTrang && <Link className="rounded-md border px-3 py-1 hover:bg-muted" href={url({ trang: String(trang + 1) })}>Sau →</Link>}
          </div>
        </div>
      )}
    </Khung>
  )
}

/** Nội dung: SUA → từng trường "QLVT hiện tại → số đã sửa" (xung đột: ghi cả giá trị QLVT lúc sửa); BO_SUNG → các trường. */
function NoiDung({ x }: { x: HcHienThi }) {
  if (x.kieu === 'SUA' && x.truong) {
    return (
      <ul className="space-y-0.5">
        {Object.entries(x.truong).map(([f, v]) => v && (
          <li key={f} className={x.truongXungDot.includes(f) ? 'text-red-700' : ''}>
            <span className="text-xs text-muted-foreground">{TEN_TRUONG[f as TruongSua] ?? f}: </span>
            QLVT {hienGiaTri(f, x.qlvt ? (x.qlvt as unknown as Record<string, string | null>)[f] : v.goc)} → <b>{hienGiaTri(f, v.moi)}</b>
            {x.truongXungDot.includes(f) && <span className="block text-xs">lúc sửa QLVT ghi {hienGiaTri(f, v.goc)}; nay QLVT đã đổi</span>}
          </li>
        ))}
      </ul>
    )
  }
  if (x.kieu === 'BO_SUNG' && x.giay) {
    return (
      <ul className="space-y-0.5 text-xs">
        {TRUONG_SO_SANH_BO_SUNG.filter((f) => x.giay![f]).map((f) => (
          <li key={f} className={x.truongXungDot.includes(f) ? 'text-red-700' : ''}>
            {TEN_TRUONG[f]}: <b>{hienGiaTri(f, x.giay![f])}</b>
            {x.qlvt && x.truongXungDot.includes(f) && <> (QLVT nay ghi {hienGiaTri(f, (x.qlvt as unknown as Record<string, string | null>)[f])})</>}
          </li>
        ))}
      </ul>
    )
  }
  if (x.kieu === 'LOAI') return <span>{x.loaiBanSao ? 'Loại các bản sao (giữ 1 dòng)' : 'Loại khỏi thống kê'}</span>
  return <span className="text-muted-foreground">Ghi chú</span>
}

function Khung({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <PencilLine className="size-6 text-emerald-600" />
        <div>
          <h1 className="text-xl font-semibold">Hiệu chỉnh số liệu QLVT</h1>
          <p className="text-sm text-muted-foreground">Sửa, loại, bổ sung, ghi chú trên danh sách giấy lấy từ QLVT — dùng chung cả phòng</p>
        </div>
        <span className="ml-auto flex gap-3 text-sm">
          <Link href={`${GOC}/danh-sach`} className="underline">Danh sách giấy</Link>
          <Link href={GOC} className="inline-flex items-center gap-1 underline"><ArrowLeft className="size-4" />Số liệu QLVT</Link>
        </span>
      </div>
      {children}
    </div>
  )
}
