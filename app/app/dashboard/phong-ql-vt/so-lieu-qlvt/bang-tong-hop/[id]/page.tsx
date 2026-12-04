import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, Download, Table2 } from 'lucide-react'
import { requireDeptAccess } from '@/lib/auth'
import { daCai061, PHONG_QLVT } from '@/lib/qlvt/dong-bo-may-chu'
import { daCai062, docDsHienHanh } from '@/lib/qlvt/danh-sach-may-chu'
import { daCai063, coTheHieuChinh } from '@/lib/qlvt/hieu-chinh-may-chu'
import { daCai064, docBang, nhatKyBang } from '@/lib/qlvt/bang-tong-hop-may-chu'
import { dungBang, tenMau, tenChieuHang, TEN_CHI_TIEU, CACH_TINH, congDonDuoc, KHOA_TONG, type DongHienThi } from '@/lib/qlvt/bang-tong-hop'
import { ngayVn } from '@/lib/qlvt/danh-sach'
import { SuaO, ThaoTacDong, ThemDong, SuaTieuDe, NutBang, NhanBan } from '@/components/qlvt/bang-tong-hop'
import { Card, CardContent } from '@/components/ui/card'

export const dynamic = 'force-dynamic'

// VT-08b: một bảng tổng hợp QLVT. Xem: Phòng QLVT, lãnh đạo Sở, quản trị. Sửa (bảng nháp): lãnh đạo Phòng QLVT.

const GOC = '/dashboard/phong-ql-vt/so-lieu-qlvt'
const so = (n: number | null) => (n === null ? '' : n.toLocaleString('vi-VN'))
const gio = (s: string | null) => (s ? new Date(s).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour12: false }) : '')
const TEN_HD: Record<string, string> = {
  TAO_BANG: 'Lập bảng', TAO_BAN_SUA: 'Tạo bản sửa', TAO_KY_MOI: 'Lập kỳ mới', SUA_TIEU_DE: 'Sửa tên/kỳ/ghi chú', SUA_O: 'Sửa ô',
  THEM_HANG: 'Thêm dòng tự nhập', SUA_HANG: 'Sửa dòng', AN_HANG: 'Ẩn dòng', HIEN_HANG: 'Hiện dòng', DOI_THU_TU: 'Đổi thứ tự',
  TINH_LAI: 'Tính lại', CHOT_BANG: 'Chốt', XOA_BANG: 'Xoá',
}

export default async function ChiTietBangPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireDeptAccess(PHONG_QLVT)
  const { id } = await params
  if (!/^[1-9][0-9]{0,17}$/.test(id)) notFound()
  if (!(await daCai061()) || !(await daCai062()) || !(await daCai063()) || !(await daCai064())) {
    return <p className="text-muted-foreground">Chức năng bảng tổng hợp QLVT chưa được cài trên máy chủ (migration 064).</p>
  }
  const [b, suaDuoc, { ds }, nk] = await Promise.all([docBang(id), coTheHieuChinh(user), docDsHienHanh(), nhatKyBang(id)])
  if (!b || b.daXoaLuc) notFound()
  const nhap = b.trangThai === 'NHAP'
  const sua = suaDuoc && nhap
  const cot = b.mau.cot
  const { dong, tong, soXungDot, soSuaTay } = dungBang(b.hang, b.o, cot)
  const hien = sua ? dong : dong.filter((d) => !d.hang.an)
  const lanMoi = ds && ds.lanId !== b.nguonLanId ? ds.lanId : null

  const o = (d: DongHienThi, c: (typeof cot)[number]) => {
    const x = d.o[c]
    const laTong = d.hang.khoa === KHOA_TONG
    const mau = x.xungDot ? 'bg-red-50 text-red-800' : x.nguon === 'SUA' ? 'bg-amber-50' : ''
    const title = x.nguon === 'SUA'
      ? `Sửa tay (số tính ${so(x.tinh) || '—'}). Lý do: ${x.lyDo ?? ''}. ${x.suaBoi ?? ''} ${gio(x.suaLuc)}`
      : x.nguon === 'CONG' ? 'Tổng các dòng đang hiện' : undefined
    return (
      <td key={c} className={`whitespace-nowrap px-2 py-1.5 text-right tabular-nums ${mau}`} title={title}>
        {so(x.giaTri)}
        {x.xungDot && <span className="block text-xs">số tính nay {so(x.tinh)} (lúc sửa {so(x.tinhLucSua)})</span>}
        {sua && !(laTong && congDonDuoc(c)) && (
          <SuaO bangId={b.id} phienBan={b.phienBan} hangId={d.hang.id} cot={c} tenCot={TEN_CHI_TIEU[c]} nhanHang={d.hang.nhan}
            giaTri={x.giaTri} tinh={x.tinh} suaTay={x.nguon === 'SUA'} tuNhap={d.hang.tuNhap} lyDo={x.lyDo} />
        )}
      </td>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Table2 className="size-6 text-emerald-600" />
        <div>
          <h1 className="text-xl font-semibold">{b.ten}</h1>
          <p className="text-sm text-muted-foreground">{tenMau(b.mau)} · kỳ {ngayVn(b.kyTu)} – {ngayVn(b.kyDen)} · ngày mốc tính {ngayVn(b.ngayMoc)}</p>
        </div>
        <span className="ml-auto flex gap-3 text-sm">
          <Link href={`${GOC}/bang-tong-hop`} className="inline-flex items-center gap-1 underline"><ArrowLeft className="size-4" />Các bảng</Link>
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        {nhap
          ? <span className="rounded bg-amber-100 px-2 py-0.5 text-amber-800">Nháp — chưa chốt</span>
          : <span className="rounded bg-emerald-100 px-2 py-0.5 text-emerald-800">Đã chốt {gio(b.chotLuc)} · {b.chotBoi}</span>}
        {b.banTruocId && <Link className="underline" href={`${GOC}/bang-tong-hop/${b.banTruocId}`}>Bản sửa của bảng #{b.banTruocId}</Link>}
        {b.banSauId && <Link className="font-medium text-amber-700 underline" href={`${GOC}/bang-tong-hop/${b.banSauId}`}>Đã có bản sửa #{b.banSauId} — dùng bản sửa</Link>}
        <span className="text-muted-foreground">Nguồn: lần đồng bộ #{b.nguonLanId} (đã hiệu chỉnh), tính lúc {gio(b.tinhLuc)} · lập bởi {b.taoBoi}</span>
        {b.suaLuc && <span className="text-muted-foreground">· sửa gần nhất {gio(b.suaLuc)} ({b.suaBoi})</span>}
      </div>
      {b.ghiChu && <p className="text-sm">Ghi chú: {b.ghiChu}</p>}
      {nhap && lanMoi && <p className="rounded-md border border-amber-300 bg-amber-50 p-2 text-sm text-amber-900">Đã có lần đồng bộ mới hơn (#{lanMoi}) đang công bố: bấm <b>Tính lại</b> để cập nhật số trước khi chốt.</p>}
      {soXungDot > 0 && <p className="rounded-md border border-red-300 bg-red-50 p-2 text-sm text-red-900">{soXungDot} ô xung đột: số tính đã đổi sau khi sửa tay. Mở ô để lưu lại số sửa (giữ) hoặc bỏ số sửa — phải xử lý trước khi chốt.</p>}

      <div className="flex flex-wrap gap-2">
        {sua && <>
          <SuaTieuDe bangId={b.id} phienBan={b.phienBan} ten={b.ten} kyTu={b.kyTu} kyDen={b.kyDen} ghiChu={b.ghiChu} />
          <ThemDong bangId={b.id} phienBan={b.phienBan} />
          <NutBang bangId={b.id} phienBan={b.phienBan} thaoTac="TINH_LAI" nhan="Tính lại"
            xacNhan="Tính lại mọi số từ danh sách đã hiệu chỉnh của lần đồng bộ đang công bố. Số sửa tay giữ nguyên; ô có số tính đổi sẽ báo xung đột." />
          <NutBang bangId={b.id} phienBan={b.phienBan} thaoTac="CHOT" nhan="Chốt bảng" bienThe="default"
            xacNhan="Chốt bảng: cả phòng dùng chung bản này; sau khi chốt KHÔNG sửa được (muốn sửa thì tạo bản sửa)." />
          <NutBang bangId={b.id} phienBan={b.phienBan} thaoTac="XOA" nhan="Xoá bảng nháp" bienThe="destructive" canLyDo
            xacNhan="Xoá mềm bảng nháp (vẫn xem được ở mục Đã xoá, nhật ký giữ nguyên)." />
        </>}
        {suaDuoc && !nhap && !b.banSauId && <NhanBan tuBangId={b.id} cach="BAN_SUA" tenGoc={b.ten} />}
        {suaDuoc && <NhanBan tuBangId={b.id} cach="KY_MOI" tenGoc={b.ten} />}
        <a href={`/api/qlvt/bang-tong-hop/${b.id}/xuat`} className="inline-flex h-7 items-center gap-1 rounded-lg border px-2.5 text-[0.8rem] hover:bg-muted">
          <Download className="size-3.5" />Xuất Excel
        </a>
      </div>

      <Card>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/50 text-muted-foreground">
                <th className="px-2 py-2 text-left font-medium">{tenChieuHang(b.mau.hang, b.mau.loai)}</th>
                {cot.map((c) => <th key={c} className="px-2 py-2 text-right font-medium" title={CACH_TINH[c]}>{TEN_CHI_TIEU[c]}</th>)}
              </tr>
            </thead>
            <tbody>
              {hien.map((d) => (
                <tr key={d.hang.id} className={`border-b align-top ${d.hang.an ? 'text-muted-foreground line-through decoration-slate-400' : ''}`}>
                  <td className="px-2 py-1.5">
                    {d.hang.nhan}
                    {d.hang.tuNhap && <span className="block text-xs text-muted-foreground no-underline">Tự nhập — nguồn: {d.hang.nguon}</span>}
                    {d.hang.an && <span className="ml-1 text-xs">(đã ẩn)</span>}
                    {sua && <span className="ml-1"><ThaoTacDong bangId={b.id} phienBan={b.phienBan} hangId={d.hang.id} an={d.hang.an} laTong={false} tuNhap={d.hang.tuNhap} nhan={d.hang.nhan} nguon={d.hang.nguon} /></span>}
                  </td>
                  {cot.map((c) => o(d, c))}
                </tr>
              ))}
              {tong && (
                <tr className="border-t-2 bg-muted/30 font-semibold">
                  <td className="px-2 py-1.5">{tong.hang.nhan}{sua && <span className="ml-1 font-normal"><ThaoTacDong bangId={b.id} phienBan={b.phienBan} hangId={tong.hang.id} an={false} laTong tuNhap={false} nhan={tong.hang.nhan} nguon={null} /></span>}</td>
                  {cot.map((c) => o(tong, c))}
                </tr>
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
      <p className="text-xs text-muted-foreground">
        {soSuaTay > 0 && <>Ô nền vàng: số sửa tay ({soSuaTay} ô; rê chuột để xem số tính, lý do, người sửa). </>}
        Dòng tổng: các cột là tổng các dòng đang hiện (gồm dòng tự nhập){cot.includes('SO_DON_VI') && <>, riêng số đơn vị là đếm không trùng trên toàn bộ giấy</>}.
      </p>
      <details className="text-sm">
        <summary className="cursor-pointer text-muted-foreground">Cách tính các chỉ tiêu</summary>
        <ul className="mt-1 list-disc pl-5 text-muted-foreground">
          <li>Ngày mốc = ngày cuối kỳ, không quá ngày lấy danh sách. Ảnh chụp QLVT chỉ gồm giấy đang ghi hiệu lực lúc chụp: giấy đã thu hồi/hết hiệu lực trên QLVT trước lúc chụp không tính lại được.</li>
          {cot.map((c) => <li key={c}><b>{TEN_CHI_TIEU[c]}</b>: {CACH_TINH[c]}.</li>)}
        </ul>
      </details>
      <details className="text-sm">
        <summary className="cursor-pointer text-muted-foreground">Nhật ký thao tác ({nk.length})</summary>
        <ul className="mt-1 space-y-0.5 text-xs">
          {nk.map((x, i) => (
            <li key={i}>{gio(x.luc)} · {x.nguoi} · {TEN_HD[x.hanhDong] ?? x.hanhDong}
              {x.chiTiet ? <span className="text-muted-foreground"> · {JSON.stringify(x.chiTiet).slice(0, 200)}</span> : null}</li>
          ))}
        </ul>
      </details>
    </div>
  )
}
