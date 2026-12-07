import 'server-only'
import { Prisma } from '@/lib/generated/prisma'
import { db } from '@/lib/db'
import { type Ky } from './ky-bao-cao'
import { hamTong, dungBangTheoKy, type PhamVi, type BangTheoKy } from './theo-ky'

/**
 * VT-11: đọc số theo ngày của LẦN ĐANG CÔNG BỐ cho trang "Số liệu theo kỳ" và tệp Excel.
 * Con trỏ công bố, phạm vi và số theo ngày đọc trong MỘT giao dịch REPEATABLE READ chỉ đọc (Codex GĐ3 #15), nên không ghép
 * số của hai lần khi có lần mới được công bố giữa chừng. Ngày lấy số = ngày Việt Nam của lúc lấy xong.
 */
export type TheoKy = {
  lanId: string; lucBatDau: string | null; lucLay: string; ngayLay: string; nguoiDay: string
  bang: BangTheoKy; dongNgay: { khoa: string; ngay: string; so: number }[]
}

export async function docTheoKyHienHanh(ky: [Ky, Ky | null, Ky | null]): Promise<TheoKy | null> {
  const ds = ky.filter((k): k is Ky => k !== null)
  const tu = ds.reduce((a, k) => (k.tu < a ? k.tu : a), ky[0].tu)
  const den = ds.reduce((a, k) => (k.den > a ? k.den : a), ky[0].den)
  return db.$transaction(async (tx) => {
    await tx.$executeRaw`set transaction read only`
    const p = (await tx.$queryRaw<{ lanId: string; lucBatDau: string | null; lucLay: string; ngayLay: string; nguoiDay: string }[]>`
      select p."lanDongBoId"::text as "lanId", qlvt_iso(l."lucBatDauLay") as "lucBatDau", qlvt_iso(l."lucKetThucLay") as "lucLay",
             to_char(l."lucKetThucLay" at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD') as "ngayLay", u.name as "nguoiDay"
      from qlvt_phien_hien_hanh p join qlvt_lan_dong_bo l on l.id = p."lanDongBoId" join users u on u.id = l."userId"
      where p.id = 1`)[0]
    if (!p) return null
    const [pvRows, dong] = await Promise.all([
      tx.$queryRaw<{ khoa: string; denNgay: string; soKhongNgay: number; soNgayTuongLai: number }[]>`
        select (case when nhom = 'THONG_KE' then 'TK:' else 'HS:' end) || ma as khoa, to_char("denNgay", 'YYYY-MM-DD') as "denNgay",
               "soKhongNgay", "soNgayTuongLai"
        from qlvt_pham_vi where "lanDongBoId" = ${p.lanId}::bigint`,
      tx.$queryRaw<{ khoa: string; ngay: string; so: number }[]>(Prisma.sql`
        select 'TK:' || "chiTieu" as khoa, to_char(ngay, 'YYYY-MM-DD') as ngay, "soCap" as so
        from qlvt_thong_ke_ngay where "lanDongBoId" = ${p.lanId}::bigint and ngay between ${tu}::date and ${den}::date
        union all
        select 'HSN:' || "maThuTuc", to_char(ngay, 'YYYY-MM-DD'), nhan from qlvt_ho_so_ngay
        where "lanDongBoId" = ${p.lanId}::bigint and ngay between ${tu}::date and ${den}::date and nhan > 0
        union all
        select 'HSX:' || "maThuTuc", to_char(ngay, 'YYYY-MM-DD'), xong from qlvt_ho_so_ngay
        where "lanDongBoId" = ${p.lanId}::bigint and ngay between ${tu}::date and ${den}::date and xong > 0`),
    ])
    const pv = new Map<string, PhamVi>(pvRows.map((r) => [r.khoa, r]))
    const bang = dungBangTheoKy(ky, p.ngayLay, pv, hamTong(dong))
    return { ...p, bang, dongNgay: dong }
  }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead })
}
