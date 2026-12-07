import Link from 'next/link'
import { BarChart3, AlertTriangle, History, KeyRound, Clock, Building2, ListChecks, Table2, CalendarRange } from 'lucide-react'
import { db } from '@/lib/db'
import { requireDeptAccess } from '@/lib/auth'
import { daCai061, PHONG_QLVT } from '@/lib/qlvt/dong-bo-may-chu'
import { tenChiTieu } from '@/lib/qlvt/dong-bo'
import {
  laMaTongHop, MA_PHU_HIEU, TEN_PHU_HIEU, LOAI_DON_VI, TEN_LOAI, KHU_VUC, TEN_KHU_VUC, LINH_VUC_QT, TEN_LINH_VUC, CUA_KHAU,
  TEN_CUA_KHAU,
} from '@/lib/qlvt/tong-hop-don-vi'
import { daCai062, docDsHienHanh, demHetHan, type DsHienHanh } from '@/lib/qlvt/danh-sach-may-chu'
import { LOAI_GIAY, TEN_LOAI_GIAY, ngayVn, type LoaiGiay } from '@/lib/qlvt/danh-sach'
import { daCai063, demHieuChinh } from '@/lib/qlvt/hieu-chinh-may-chu'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { LayTuQlvt } from '@/components/qlvt/lay-tu-qlvt'
import { CotNgang, CotThang } from '@/components/qlvt/bieu-do-qlvt'

export const dynamic = 'force-dynamic'

// VT-07 (03/12/2026): trang chính thành dashboard — thẻ số tổng, cơ cấu, sắp hết hạn, cấp mới theo tháng. Số đơn vị, xe,
// cơ cấu lấy từ mã TH_* (gói v3); sắp hết hạn lấy từ danh sách giấy (migration 062) nếu có, không thì từ số HH30/60/90 của gói.

const so = (n: number) => n.toLocaleString('vi-VN')
/** Thời điểm đọc dạng chuỗi ISO UTC (qlvt_iso), hiện theo giờ Việt Nam. */
const gio = (s: string) => new Date(s).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour12: false })
const GOC = '/dashboard/phong-ql-vt/so-lieu-qlvt'
const DS = `${GOC}/danh-sach`

/** Thẻ của gói cũ (v2, không có TH_*). */
const THE_CU = ['DV_HL', 'GPKD_HL', 'PH_XT_HL', 'PH_HD_HL', 'PH_CD_HL', 'PH_TX_HL', 'PH_DL_HL', 'LV_HL', 'TB_HL']
/** Nhóm chuỗi cấp mới theo tháng. */
const NHOM_THANG: { ma: string; ten: string; mau: string; gom: (ct: string) => boolean }[] = [
  { ma: 'PH', ten: 'Phù hiệu cấp mới', mau: 'bg-emerald-500', gom: (c) => c.startsWith('PH_') && c !== 'PH_DL' },
  { ma: 'GPKD', ten: 'Giấy phép kinh doanh vận tải cấp', mau: 'bg-sky-500', gom: (c) => c === 'GPKD' },
  { ma: 'LV', ten: 'Giấy phép liên vận cấp', mau: 'bg-amber-500', gom: (c) => c === 'LV' || c === 'LV_KHAC' },
  { ma: 'TB', ten: 'Thông báo khai thác tuyến', mau: 'bg-violet-500', gom: (c) => c === 'TB' },
  { ma: 'DL', ten: 'Biển hiệu xe du lịch cấp', mau: 'bg-rose-500', gom: (c) => c === 'PH_DL' },
]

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

  const co062 = await daCai062()
  const [hienTai, giaHan, thang, dsHH] = await Promise.all([
    db.$queryRaw<{ chiTieu: string; giaTri: number }[]>`
      select "chiTieu", "giaTri" from qlvt_so_hien_tai where "lanDongBoId" = ${p.lanId}::bigint order by "chiTieu"`,
    db.$queryRaw<{ xong: number }[]>`
      select coalesce(sum(xong), 0)::int as xong from qlvt_ho_so_ngay
      where "lanDongBoId" = ${p.lanId}::bigint and "maThuTuc" = 'QLVTQT_GIA_HAN'
        and ngay >= date_trunc('month', ${p.ngayLay}::date) and ngay <= ${p.ngayLay}::date`,
    db.$queryRaw<{ thang: string; chiTieu: string; n: number }[]>`
      select to_char(date_trunc('month', ngay), 'YYYY-MM') as thang, "chiTieu", sum("soCap")::int as n
      from qlvt_thong_ke_ngay
      where "lanDongBoId" = ${p.lanId}::bigint and ngay >= (date_trunc('month', ${p.ngayLay}::date) - interval '11 months')::date
      group by 1, 2`,
    co062 ? docDsHienHanh() : Promise.resolve({ ds: null as DsHienHanh | null, lanCongBo: null }),
  ])
  const m = new Map(hienTai.map((h) => [h.chiTieu, h.giaTri]))
  const v = (k: string) => m.get(k) ?? 0
  const coTH = m.has('TH_XE')
  // Chỉ dùng danh sách của CHÍNH lần đang hiển thị: nếu giữa hai truy vấn có lần khác được công bố thì bỏ, không ghép số
  // lần này với hạn của lần kia (Codex VT-07 #14).
  const ds = dsHH.ds && dsHH.ds.lanId === p.lanId ? dsHH.ds : null
  // VT-08a: số mặc định là số ĐÃ HIỆU CHỈNH (bỏ giấy lãnh đạo phòng đã loại, cộng giấy bổ sung tay), luôn kèm số QLVT gốc.
  const co063 = ds ? await daCai063() : false
  const [hetHanGoc, hetHanHc, demHc] = ds
    ? await Promise.all([demHetHan(ds.lanId), co063 ? demHetHan(ds.lanId, true) : null, co063 ? demHieuChinh() : null])
    : [null, null, null]
  const hetHan = hetHanHc ?? hetHanGoc

  const soNgay = p.soNgay
  const mau = soNgay > 30 ? 'border-red-300 bg-red-50 text-red-800' : soNgay > 7 ? 'border-amber-300 bg-amber-50 text-amber-800' : 'border-emerald-300 bg-emerald-50 text-emerald-800'
  const khac = hienTai.filter((h) => !THE_CU.includes(h.chiTieu) && !laMaTongHop(h.chiTieu))

  // 12 tháng tính tới tháng lấy số.
  const dsThang: string[] = []
  {
    const [y, mo] = p.ngayLay.split('-').map(Number)
    for (let i = 11; i >= 0; i--) dsThang.push(new Date(Date.UTC(y, mo - 1 - i, 1)).toISOString().slice(0, 7))
  }
  const chuoiThang = NHOM_THANG.map((g) => ({
    ...g, so: dsThang.map((t) => thang.filter((r) => r.thang === t && g.gom(r.chiTieu)).reduce((a, r) => a + r.n, 0)),
  }))

  // Gồm cả biển hiệu xe du lịch (DL) để thẻ khớp đúng tab PH của danh sách khi bấm vào (Codex VT-07 #15).
  const phuHieu = MA_PHU_HIEU.reduce((a, x) => a + v(`PH_${x}_HL`), 0)
  const tongQT = LINH_VUC_QT.reduce((a, x) => a + v(`TH_QT_${x}`), 0)
  const tongLV = LINH_VUC_QT.reduce((a, x) => a + v(`TH_LV_${x}`), 0)
  // Số còn hạn theo ngày (từ danh sách): QLVT không tự chuyển giấy quá hạn sang hết hiệu lực.
  const conHan = (l: LoaiGiay) => { const r = hetHan?.theoLoai.get(l); return r ? ` · còn hạn theo ngày: ${so(r.con)}${r.khong ? ` (gồm ${so(r.khong)} không ghi hạn)` : ''}` : '' }

  return (
    <KhungTrang coTheDay={coTheDay} coDs={!!ds}>
      <div className={`flex items-start gap-2 rounded-md border p-3 text-sm ${mau}`}>
        <Clock className="mt-0.5 size-4 shrink-0" />
        <div>
          <b>Số theo ảnh chụp QLVT lúc {gio(p.lucLay)}</b> (cách đây {soNgay} ngày), do {p.nguoiDay} đồng bộ từ phiên đăng nhập QLVT,
          lần #{p.lanId}. Đây không phải số trực tiếp của hệ thống QLVT; số &quot;còn hiệu lực&quot; đứng yên tới lần đồng bộ sau.
          {!ds && co062 && <> Lần này <b>chưa kèm danh sách từng giấy</b>: đồng bộ lại bằng tiện ích bản 1.2.0 để có danh sách và hạn chính xác.</>}
        </div>
      </div>
      {choDuyet > 0 && <BaoChoDuyet n={choDuyet} />}

      {coTH ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <The ten="Đơn vị kinh doanh vận tải" so={v('DV_HL')} href={`${GOC}/tong-hop`}
            phu={`DN ${so(v('TH_DV_DN'))} · HTX ${so(v('TH_DV_HTX'))} · Hộ KD ${so(v('TH_DV_HKD'))}${v('TH_DV_CPL') ? ` · chưa phân loại ${so(v('TH_DV_CPL'))}` : ''}`} />
          <The ten="Phương tiện (xe có phù hiệu/biển hiệu)" so={v('TH_XE')} href={`${GOC}/tong-hop`}
            phu={`DN ${so(v('TH_XE_DN'))} · HTX ${so(v('TH_XE_HTX'))} · Hộ KD ${so(v('TH_XE_HKD'))}`} />
          <The ten="Phù hiệu, biển hiệu còn hiệu lực" so={phuHieu} href={ds ? `${DS}?loai=PH` : undefined} phu={`trong đó biển hiệu xe du lịch: ${so(v('PH_DL_HL'))}${conHan('PH')}`} />
          <The ten="Giấy phép kinh doanh vận tải" so={v('GPKD_HL')} href={ds ? `${DS}?loai=GPKD` : undefined}
            phu={`DN ${so(v('TH_GPKD_DN'))} · HTX ${so(v('TH_GPKD_HTX'))} · Hộ KD ${so(v('TH_GPKD_HKD'))}`} />
          <The ten="Giấy phép vận tải quốc tế" so={tongQT} href={ds ? `${DS}?loai=QT` : undefined}
            phu={LINH_VUC_QT.filter((x) => v(`TH_QT_${x}`)).map((x) => `${TEN_LINH_VUC[x]} ${so(v(`TH_QT_${x}`))}`).join(' · ')} />
          <The ten="Giấy phép liên vận" so={tongLV} href={ds ? `${DS}?loai=LV` : undefined}
            phu={LINH_VUC_QT.filter((x) => v(`TH_LV_${x}`)).map((x) => `${TEN_LINH_VUC[x]} ${so(v(`TH_LV_${x}`))}`).join(' · ') + conHan('LV')} />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {THE_CU.filter((k) => m.has(k)).map((k) => <The key={k} ten={tenChiTieu(k)} so={m.get(k)!} />)}
        </div>
      )}

      {coTH && (
        <div className="grid gap-3 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle className="text-base">Phù hiệu, biển hiệu còn hiệu lực theo loại</CardTitle></CardHeader>
            <CardContent>
              <CotNgang muc={MA_PHU_HIEU.map((x) => ({ ten: TEN_PHU_HIEU[x] ?? x, n: v(`PH_${x}_HL`), href: ds ? `${DS}?loai=PH&ma=${x}` : undefined }))} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Phương tiện theo loại đơn vị và khu vực</CardTitle>
              <CardDescription>Một biển số tính một xe; trùng giữa phù hiệu và biển hiệu thì tính theo phù hiệu</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <CotNgang muc={LOAI_DON_VI.map((x) => ({ ten: TEN_LOAI[x], n: v(`TH_XE_${x}`) }))} mau="bg-sky-500" />
              <CotNgang muc={KHU_VUC.map((x) => ({ ten: TEN_KHU_VUC[x], n: v(`TH_XE_KV_${x}`) }))} mau="bg-indigo-500" />
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-base">Đơn vị kinh doanh vận tải theo loại</CardTitle></CardHeader>
            <CardContent>
              <CotNgang muc={LOAI_DON_VI.map((x) => ({ ten: TEN_LOAI[x], n: v(`TH_DV_${x}`) }))} mau="bg-teal-500" />
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-base">Giấy phép liên vận theo cửa khẩu</CardTitle></CardHeader>
            <CardContent>
              <CotNgang muc={CUA_KHAU.map((x) => ({ ten: TEN_CUA_KHAU[x] ?? x, n: v(`TH_LV_CK_${x}`) }))} mau="bg-amber-500" />
            </CardContent>
          </Card>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Hạn và trùng lặp</CardTitle>
          <CardDescription>
            {hetHan
              ? <>Tính từ hôm nay ({ngayVn(hetHan.homNay)}) trên danh sách giấy QLVT ghi còn hiệu lực lúc chụp. QLVT không tự chuyển giấy
                  đã quá ngày hết hạn sang hết hiệu lực, nên cần xem &quot;còn hạn theo ngày&quot; (chưa quá ngày hết hạn; gồm cả giấy QLVT không ghi hạn — số này ghi riêng trong ngoặc). &quot;Nghi trùng&quot;: cùng số giấy,
                  hoặc cùng biển số và cùng loại phù hiệu/lĩnh vực. Bấm số để xem danh sách.</>
              : <>Tính tại lúc chụp ({gio(p.lucLay)}) từ số tổng hợp; chưa có danh sách từng giấy.</>}
          </CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {demHc && (
            <p className="mb-2 text-xs text-muted-foreground">
              Số trong bảng là số <b>đã hiệu chỉnh</b> ({so(demHc.tong)} hiệu chỉnh đang hiệu lực của lãnh đạo Phòng QLVT); số QLVT gốc ghi nhỏ khi khác.{' '}
              {(() => {
                const canXem = [
                  demHc.XUNG_DOT > 0 && `${so(demHc.XUNG_DOT)} xung đột với QLVT`,
                  demHc.MO_HO > 0 && `${so(demHc.MO_HO)} khớp nhiều giấy khác nhau (chưa áp)`,
                  demHc.KHONG_TIM_THAY > 0 && `${so(demHc.KHONG_TIM_THAY)} giấy không còn trên QLVT`,
                ].filter(Boolean)
                return canXem.length
                  ? <Link href={`${GOC}/hieu-chinh`} className="font-semibold text-red-700 underline">{canXem.join(', ')} — cần xem</Link>
                  : <Link href={`${GOC}/hieu-chinh`} className="underline">Xem hiệu chỉnh</Link>
              })()}
            </p>
          )}
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="py-1.5 pr-3 font-medium">Loại giấy</th>
                <th className="py-1.5 text-right font-medium">QLVT ghi còn hiệu lực</th>
                <th className="py-1.5 text-right font-medium">Còn hạn theo ngày</th>
                <th className="py-1.5 text-right font-medium">Đã quá hạn, còn ghi hiệu lực</th>
                <th className="py-1.5 text-right font-medium">Trong 30 ngày</th>
                <th className="py-1.5 text-right font-medium">Trong 60 ngày</th>
                <th className="py-1.5 text-right font-medium">Trong 90 ngày</th>
                <th className="py-1.5 text-right font-medium">Nghi trùng</th>
              </tr>
            </thead>
            <tbody>
              {LOAI_GIAY.map((l) => {
                const r = hetHan?.theoLoai.get(l)
                const g = hetHanHc ? hetHanGoc?.theoLoai.get(l) : undefined
                const tuGoi = hetHanTuGoi(l, v)
                // số gốc QLVT khi khác số đã hiệu chỉnh
                const gocKhac = (k: 'con' | 'qua' | 'd30' | 'd60' | 'd90' | 'trung') => g && r && g[k] !== r[k] ? <span className="block text-xs text-muted-foreground">gốc {so(g[k])}</span> : null
                const o = (hh: number, n: number | null, k: 'qua' | 'd30' | 'd60' | 'd90') => (n === null ? <span className="text-muted-foreground">—</span>
                  : hetHan && n > 0 ? <><Link className={`underline ${hh === -1 || hh === 30 ? 'font-semibold text-red-700' : ''}`} href={`${DS}?loai=${l}&hh=${hh}`}>{so(n)}</Link>{gocKhac(k)}</>
                    : <>{so(n)}{gocKhac(k)}</>)
                return (
                  <tr key={l} className="border-b last:border-0">
                    <td className="py-1.5 pr-3">{TEN_LOAI_GIAY[l]}</td>
                    {/* Số chính = ĐÃ HIỆU CHỈNH (người dùng chốt Q2, Codex VT-08 #4); số QLVT gốc ghi nhỏ, bấm xem danh sách gốc. */}
                    <td className="py-1.5 text-right tabular-nums">{r ? <><Link className="underline" href={`${DS}?loai=${l}`}>{so(r.tong)}</Link>
                      {g && (g.tong !== r.tong || r.daLoai > 0 || r.boSung > 0) && (
                        <Link href={`${DS}?loai=${l}&cd=goc`} className="block text-xs text-muted-foreground underline">
                          gốc {so(g.tong)}{[r.daLoai > 0 && `loại ${so(r.daLoai)}`, r.boSung > 0 && `bổ sung ${so(r.boSung)}`].filter(Boolean).length
                            ? ` (${[r.daLoai > 0 && `loại ${so(r.daLoai)}`, r.boSung > 0 && `bổ sung ${so(r.boSung)}`].filter(Boolean).join(', ')})` : ''}
                        </Link>)}</>
                      : <span className="text-muted-foreground">—</span>}</td>
                    <td className="py-1.5 text-right tabular-nums">{r ? <><Link className="font-semibold text-emerald-700 underline" href={`${DS}?loai=${l}&hh=0`}>{so(r.con)}</Link>
                      {r.khong > 0 && <span className="block text-xs text-muted-foreground">gồm {so(r.khong)} không ghi hạn</span>}{gocKhac('con')}</> : <span className="text-muted-foreground">—</span>}</td>
                    <td className="py-1.5 text-right tabular-nums">{o(-1, hetHan ? r?.qua ?? 0 : tuGoi.qua, 'qua')}</td>
                    <td className="py-1.5 text-right tabular-nums">{o(30, hetHan ? r?.d30 ?? 0 : tuGoi.d30, 'd30')}</td>
                    <td className="py-1.5 text-right tabular-nums">{o(60, hetHan ? r?.d60 ?? 0 : tuGoi.d60, 'd60')}</td>
                    <td className="py-1.5 text-right tabular-nums">{o(90, hetHan ? r?.d90 ?? 0 : tuGoi.d90, 'd90')}</td>
                    <td className="py-1.5 text-right tabular-nums">{!r ? <span className="text-muted-foreground">—</span>
                      : r.trung > 0 ? <><Link className="font-semibold text-amber-700 underline" href={`${DS}?loai=${l}&trung=1`}>{so(r.trung)}</Link>{gocKhac('trung')}</> : <>{so(0)}{gocKhac('trung')}</>}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Cấp mới theo tháng (12 tháng gần nhất)</CardTitle>
          <CardDescription>Theo ngày cấp ghi trên QLVT, gồm cả giấy đã hết hiệu lực sau đó. Tháng {dsThang[11].slice(5)}/{dsThang[11].slice(0, 4)} tính tới ngày {p.ngayLay.slice(8, 10)}.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-6 md:grid-cols-2">
          {chuoiThang.map((c) => <CotThang key={c.ma} ten={c.ten} thang={dsThang} so={c.so} mau={c.mau} />)}
          <div className="text-sm">
            <span className="font-medium">Hồ sơ gia hạn liên vận Việt – Lào hoàn tất tháng {p.ngayLay.slice(5, 7)}/{p.ngayLay.slice(0, 4)}</span>
            <p className="text-2xl font-semibold tabular-nums">{so(giaHan[0]?.xong ?? 0)}</p>
            <p className="text-xs text-muted-foreground">Từ ngày 01 đến {p.ngayLay.slice(8, 10)}/{p.ngayLay.slice(5, 7)}, theo ngày hoàn tất.</p>
          </div>
        </CardContent>
      </Card>

      {khac.length > 0 && (
        <details className="rounded-lg border p-3">
          <summary className="cursor-pointer text-sm font-medium">Số khác trong ảnh chụp ({khac.length})</summary>
          <table className="mt-2 w-full text-sm">
            <tbody>
              {khac.map((h) => (
                <tr key={h.chiTieu} className="border-b last:border-0">
                  <td className="py-1.5 pr-3">{tenChiTieu(h.chiTieu)}</td>
                  <td className="py-1.5 text-right tabular-nums">{so(h.giaTri)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
    </KhungTrang>
  )
}

/** Sắp hết hạn tính tại lúc chụp từ số của gói (khi chưa có danh sách). QT không có số này trong gói. */
function hetHanTuGoi(l: LoaiGiay, v: (k: string) => number): { qua: number | null; d30: number | null; d60: number | null; d90: number | null } {
  const coSo = l === 'PH' ? MA_PHU_HIEU.map((x) => `PH_${x}`) : l === 'GPKD' ? ['GPKD'] : l === 'LV' ? ['LV'] : []
  if (!coSo.length) return { qua: null, d30: null, d60: null, d90: null }
  const c = (h: string) => coSo.reduce((a, x) => a + v(`${x}_${h}`), 0)
  return { qua: c('QUA_HAN_CON_HL'), d30: c('HH30'), d60: c('HH60'), d90: c('HH90') }
}

function The({ ten, so: n, phu, href }: { ten: string; so: number; phu?: string; href?: string }) {
  const noiDung = (
    <Card size="sm" className={href ? 'h-full transition-colors hover:bg-muted/50' : 'h-full'}>
      <CardHeader>
        <CardDescription>{ten}</CardDescription>
        <CardTitle className="text-2xl tabular-nums">{so(n)}</CardTitle>
        {phu && <p className="text-xs text-muted-foreground">{phu}</p>}
      </CardHeader>
    </Card>
  )
  return href ? <Link href={href} className="block">{noiDung}</Link> : noiDung
}

function BaoChoDuyet({ n }: { n: number }) {
  return (
    <div className="flex items-center gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">
      <AlertTriangle className="size-4 shrink-0" />
      Có {n} lần đồng bộ đang chờ duyệt (biến động lớn hoặc lần đầu) — chưa được công bố. Người gửi không tự duyệt.{' '}
      <Link href={`${GOC}/lich-su`} className="underline">Xem kết quả từng lần</Link>
    </div>
  )
}

function KhungTrang({ children, coTheDay = false, coDs = false }: { children: React.ReactNode; coTheDay?: boolean; coDs?: boolean }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BarChart3 className="size-6 text-emerald-600" />
          <div>
            <h1 className="text-xl font-semibold">Số liệu QLVT</h1>
            <p className="text-sm text-muted-foreground">Bảng điều khiển số liệu từ hệ thống QLVT do cán bộ Phòng QLVT đồng bộ</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-3 text-sm">
          {coDs && <Link href={DS} className="inline-flex items-center gap-1 underline"><ListChecks className="size-4" />Danh sách giấy</Link>}
          {coDs && <Link href={`${GOC}/bang-tong-hop`} className="inline-flex items-center gap-1 underline"><Table2 className="size-4" />Bảng tổng hợp</Link>}
          <Link href={`${GOC}/theo-ky`} className="inline-flex items-center gap-1 underline"><CalendarRange className="size-4" />Theo kỳ báo cáo</Link>
          <Link href={`${GOC}/tong-hop`} className="inline-flex items-center gap-1 underline"><Building2 className="size-4" />Tổng hợp đơn vị</Link>
          <Link href={`${GOC}/lich-su`} className="inline-flex items-center gap-1 underline"><History className="size-4" />Kết quả từng lần</Link>
          <Link href={`${GOC}/token`} className="inline-flex items-center gap-1 underline"><KeyRound className="size-4" />Token đồng bộ</Link>
        </div>
      </div>
      {coTheDay && <div className="flex justify-end"><LayTuQlvt /></div>}
      {children}
    </div>
  )
}
