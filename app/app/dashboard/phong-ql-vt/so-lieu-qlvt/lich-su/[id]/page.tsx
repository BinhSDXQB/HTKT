import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, FileSearch, FileSpreadsheet } from 'lucide-react'
import { db } from '@/lib/db'
import { requireDeptAccess } from '@/lib/auth'
import { daCai061, coTheDuyet, coTheXem, PHONG_QLVT } from '@/lib/qlvt/dong-bo-may-chu'
import { daCai062 } from '@/lib/qlvt/danh-sach-may-chu'
import { daCai063 } from '@/lib/qlvt/hieu-chinh-may-chu'
import { tenChiTieu } from '@/lib/qlvt/dong-bo'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { DuyetDongBo } from '@/components/qlvt/duyet-dong-bo'

export const dynamic = 'force-dynamic'

const gio = (s: string | null) => (s ? new Date(s).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour12: false }) : '—')
const so = (n: number | null) => (n === null ? '—' : n.toLocaleString('vi-VN'))
const TEN_TT: Record<string, string> = { OK: 'Hợp lệ', CHO_DUYET: 'Chờ duyệt', BI_TU_CHOI: 'Bị từ chối' }

/** Chi tiết một lần đồng bộ: để người duyệt đối chiếu số của lần đang chờ với lần đang công bố (Codex v3 #3). */
export default async function ChiTietLanPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireDeptAccess(PHONG_QLVT)
  const { id } = await params
  if (!/^[1-9][0-9]{0,17}$/.test(id)) notFound()
  if (!(await daCai061())) {
    return <p className="text-muted-foreground">Chức năng đồng bộ số liệu QLVT chưa được cài trên máy chủ (migration 061).</p>
  }
  const l = (await db.$queryRaw<{
    trangThai: string; daNiemPhong: boolean; userId: string; nguoiDay: string; lucNhan: string; lucBatDau: string | null; lucLay: string | null
    lyDo: string | null; verVba: string | null; verJs: string | null; verTuDien: string | null; sha: string; nguoiDuyet: string | null
    duyetLuc: string | null; ghiChuDuyet: string | null
  }[]>`
    select l."trangThai", l."daNiemPhong", l."userId", u.name as "nguoiDay", qlvt_iso(l."lucNhan") as "lucNhan",
           qlvt_iso(l."lucBatDauLay") as "lucBatDau", qlvt_iso(l."lucKetThucLay") as "lucLay", l."lyDo", l."verVba", l."verJs",
           l."verTuDien", left(l."goiSha256", 12) as sha, ud.name as "nguoiDuyet", qlvt_iso(l."duyetLuc") as "duyetLuc", l."ghiChuDuyet"
    from qlvt_lan_dong_bo l join users u on u.id = l."userId" left join users ud on ud.id = l."duyetBoiId"
    where l.id = ${id}::bigint`)[0]
  if (!l) notFound()
  const hh = (await db.$queryRaw<{ lanId: string }[]>`select "lanDongBoId"::text as "lanId" from qlvt_phien_hien_hanh where id = 1`)[0]?.lanId ?? null
  const soSanh = hh !== id
  const [hienTai, phamVi, donVi] = await Promise.all([
    db.$queryRaw<{ chiTieu: string; lanNay: number | null; congBo: number | null }[]>`
      select coalesce(a."chiTieu", b."chiTieu") as "chiTieu", a."giaTri" as "lanNay", b."giaTri" as "congBo"
      from (select "chiTieu", "giaTri" from qlvt_so_hien_tai where "lanDongBoId" = ${id}::bigint) a
      full join (select "chiTieu", "giaTri" from qlvt_so_hien_tai where "lanDongBoId" = ${hh ?? '0'}::bigint) b on b."chiTieu" = a."chiTieu"
      order by 1`,
    db.$queryRaw<{ nhom: string; ma: string; tuNgay: string; denNgay: string; tong: number; tongXong: number | null; tuongLai: number; khongNgay: number }[]>`
      select nhom, ma, to_char("tuNgay", 'DD/MM/YYYY') as "tuNgay", to_char("denNgay", 'DD/MM/YYYY') as "denNgay", tong, "tongXong",
             "soNgayTuongLai" as "tuongLai", "soKhongNgay" as "khongNgay"
      from qlvt_pham_vi where "lanDongBoId" = ${id}::bigint order by nhom desc, ma`,
    db.$queryRaw<{ lan: string; dn: number; htx: number }[]>`
      select "lanDongBoId"::text as lan, count(distinct mst) filter (where "loaiDonVi" = 'DN')::int as dn,
             count(distinct mst) filter (where "loaiDonVi" = 'HTX')::int as htx
      from qlvt_so_theo_don_vi where "lanDongBoId" in (${id}::bigint, ${hh ?? '0'}::bigint) group by 1`,
  ])
  const dvNay = donVi.find((d) => d.lan === id), dvCb = donVi.find((d) => d.lan === hh)
  const duocDuyet = l.trangThai === 'CHO_DUYET' && l.daNiemPhong && l.userId !== user.id && (await coTheDuyet(user))
  // VT-09: tải "Sổ QLVT" nhiều sheet (như tệp Phuhieu_VBA) — mọi lần còn danh sách giấy, kể cả chờ duyệt.
  const coDs = (await coTheXem(user)) && (await daCai062())
    && !!(await db.$queryRaw<{ ok: boolean }[]>`select true as ok from qlvt_ds_lan where "lanDongBoId" = ${id}::bigint and not "daDonDong"`)[0]
  // Hiệu chỉnh là trạng thái hiện tại, không có lịch sử theo lần → chỉ lần đang công bố hoặc lần chờ duyệt (Codex VT-09 #2).
  const coHc = coDs && (hh === id || l.trangThai === 'CHO_DUYET') && (await daCai063())
  // VT-12 B2: lần chờ duyệt đã bị dọn danh sách (ngoài 3 lần mới nhất) thì chỉ còn từ chối; API duyệt cũng chặn.
  const dsDaDon = duocDuyet && (await daCai062())
    && !!(await db.$queryRaw<{ ok: boolean }[]>`select true as ok from qlvt_ds_lan where "lanDongBoId" = ${id}::bigint and "daDonDong"`)[0]
  const lienKetSo = `/api/qlvt/dong-bo/${id}/xuat`

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <FileSearch className="size-6 text-emerald-600" />
        <div>
          <h1 className="text-xl font-semibold">Lần đồng bộ #{id} — {TEN_TT[l.trangThai] ?? l.trangThai}{hh === id ? ' (đang công bố)' : ''}</h1>
          <p className="text-sm text-muted-foreground">
            {l.nguoiDay} đẩy lúc {gio(l.lucNhan)}; ảnh chụp QLVT {gio(l.lucBatDau)} – {gio(l.lucLay)}.
            {l.verJs && <> Phiên bản: VBA {l.verVba}, JS {l.verJs}, từ điển {l.verTuDien}. Mã gói {l.sha}…</>}
          </p>
        </div>
        <Link href="/dashboard/phong-ql-vt/so-lieu-qlvt/lich-su" className="ml-auto inline-flex items-center gap-1 text-sm underline"><ArrowLeft className="size-4" />Lịch sử</Link>
      </div>

      {coDs && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <a href={lienKetSo} className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 hover:bg-muted"
            title="Tệp Excel nhiều sheet như Phuhieu_VBA: TrangChu, Phuhieu, GPKD, GPVTQT, GP_Lienvan, Bienhieu, Tonghop, GPKD_PhuongTien">
            <FileSpreadsheet className="size-4 text-emerald-700" />Tải sổ Excel (từng sheet) — số QLVT gốc
          </a>
          {coHc && (
            <a href={`${lienKetSo}?hc=1`} className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 hover:bg-muted">
              <FileSpreadsheet className="size-4 text-emerald-700" />Theo số đã hiệu chỉnh
            </a>
          )}
          {l.trangThai !== 'OK' && <span className="text-muted-foreground">Lần này chưa được công bố: tệp ghi rõ trạng thái duyệt.</span>}
        </div>
      )}

      {(l.lyDo || l.nguoiDuyet) && (
        <Card>
          <CardHeader><CardTitle className="text-base">{l.trangThai === 'BI_TU_CHOI' && !l.nguoiDuyet ? 'Lý do từ chối' : 'Lý do chờ duyệt'}</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {l.lyDo && <ul className="list-disc space-y-0.5 pl-5">{l.lyDo.split('; ').map((x, i) => <li key={i}>{x}</li>)}</ul>}
            {l.nguoiDuyet && <p className="text-muted-foreground">Duyệt: {l.nguoiDuyet}, {gio(l.duyetLuc)} — {l.ghiChuDuyet}</p>}
            {duocDuyet && <div className="pt-2"><DuyetDongBo lanId={id} chiTuChoi={dsDaDon
              ? 'Danh sách giấy của lần này đã được dọn (máy chủ chỉ giữ 3 lần chờ duyệt mới nhất) nên không công bố được. Hãy từ chối và duyệt lần mới hơn.'
              : undefined} /></div>}
          </CardContent>
        </Card>
      )}

      {hienTai.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Số hiện tại theo ảnh chụp</CardTitle>
            <CardDescription>{soSanh ? (hh ? `So với lần đang công bố #${hh}.` : 'Chưa có lần nào được công bố để so.') : 'Đây là lần đang công bố.'}</CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="py-1.5 pr-3 font-medium">Chỉ tiêu</th>
                  <th className="py-1.5 text-right font-medium">Lần #{id}</th>
                  {soSanh && hh && <><th className="py-1.5 text-right font-medium">Đang công bố #{hh}</th><th className="py-1.5 text-right font-medium">Chênh lệch</th></>}
                </tr>
              </thead>
              <tbody>
                {hienTai.map((h) => {
                  const lech = h.lanNay !== null && h.congBo !== null ? h.lanNay - h.congBo : null
                  return (
                    <tr key={h.chiTieu} className="border-b last:border-0">
                      <td className="py-1.5 pr-3">{tenChiTieu(h.chiTieu)}</td>
                      <td className="py-1.5 text-right tabular-nums">{so(h.lanNay)}</td>
                      {soSanh && hh && <>
                        <td className="py-1.5 text-right tabular-nums">{so(h.congBo)}</td>
                        <td className={`py-1.5 text-right tabular-nums ${lech ? (lech < 0 ? 'text-red-700' : 'text-emerald-700') : ''}`}>
                          {lech === null ? 'thiếu' : (lech > 0 ? '+' : '') + so(lech)}
                        </td>
                      </>}
                    </tr>
                  )
                })}
                <tr>
                  <td className="py-1.5 pr-3">Doanh nghiệp / HTX có số theo MST</td>
                  <td className="py-1.5 text-right tabular-nums">{so(dvNay?.dn ?? 0)} / {so(dvNay?.htx ?? 0)}</td>
                  {soSanh && hh && <><td className="py-1.5 text-right tabular-nums">{so(dvCb?.dn ?? 0)} / {so(dvCb?.htx ?? 0)}</td><td /></>}
                </tr>
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {phamVi.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Phạm vi và tổng từng chỉ tiêu (máy khách khai, CSDL đã đối chiếu tổng các ngày)</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="py-1.5 pr-3 font-medium">Chỉ tiêu / thủ tục</th>
                  <th className="py-1.5 pr-3 font-medium">Từ – đến</th>
                  <th className="py-1.5 text-right font-medium">Số cấp / nhận</th>
                  <th className="py-1.5 text-right font-medium">Xong</th>
                  <th className="py-1.5 text-right font-medium">Ngày tương lai (bị loại)</th>
                  <th className="py-1.5 text-right font-medium">Không có ngày</th>
                </tr>
              </thead>
              <tbody>
                {phamVi.map((p) => (
                  <tr key={p.nhom + p.ma} className="border-b last:border-0">
                    <td className="py-1.5 pr-3">{p.nhom === 'HO_SO' ? `Hồ sơ ${p.ma}` : tenChiTieu(p.ma)}</td>
                    <td className="py-1.5 pr-3 whitespace-nowrap">{p.tuNgay} – {p.denNgay}</td>
                    <td className="py-1.5 text-right tabular-nums">{so(p.tong)}</td>
                    <td className="py-1.5 text-right tabular-nums">{so(p.tongXong)}</td>
                    <td className="py-1.5 text-right tabular-nums">{so(p.tuongLai)}</td>
                    <td className="py-1.5 text-right tabular-nums">{so(p.khongNgay)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
