import 'server-only'
import { db } from '@/lib/db'
import { MA_DON_VI_V3, type DongDonVi } from './tong-hop-don-vi'

/**
 * VT-06: đọc số tổng hợp theo đơn vị của LẦN ĐANG CÔNG BỐ (qlvt_phien_hien_hanh) cho trang "Tổng hợp đơn vị" và tệp Excel.
 * Lần công bố lập bằng gói v2 thì không có mã TH_* → `coTongHop = false` (trang báo cần đồng bộ bằng tiện ích bản mới).
 */
export async function docTongHopHienHanh() {
  const p = (await db.$queryRaw<{ lanId: string; lucLay: string; nguoiDay: string }[]>`
    select p."lanDongBoId"::text as "lanId", qlvt_iso(l."lucKetThucLay") as "lucLay", u.name as "nguoiDay"
    from qlvt_phien_hien_hanh p join qlvt_lan_dong_bo l on l.id = p."lanDongBoId" join users u on u.id = l."userId"
    where p.id = 1`)[0]
  if (!p) return null
  const [hienTai, dong] = await Promise.all([
    db.$queryRaw<{ chiTieu: string; giaTri: number }[]>`
      select "chiTieu", "giaTri" from qlvt_so_hien_tai where "lanDongBoId" = ${p.lanId}::bigint`,
    db.$queryRaw<{ mst: string; ten: string; loai: string; chiTieu: string; giaTri: number }[]>`
      select mst, "tenDonVi" as ten, "loaiDonVi" as loai, "chiTieu", "giaTri"
      from qlvt_so_theo_don_vi where "lanDongBoId" = ${p.lanId}::bigint`,
  ])
  const ht = new Map(hienTai.map((h) => [h.chiTieu, h.giaTri]))
  const theoMst = new Map<string, DongDonVi>()
  for (const d of dong) {
    if (!MA_DON_VI_V3.includes(d.chiTieu) || (d.loai !== 'DN' && d.loai !== 'HTX')) continue
    let x = theoMst.get(d.mst)
    if (!x) theoMst.set(d.mst, (x = { mst: d.mst, ten: d.ten, loai: d.loai, so: {} }))
    x.so[d.chiTieu] = d.giaTri
  }
  return { ...p, ht, donVi: [...theoMst.values()], coTongHop: ht.has('TH_XE') }
}
