import 'server-only'

/**
 * QV-08: phần đọc CSDL của tool chatbot QLVT (lib/chatbot/qlvt-tools.ts). CHỈ ĐỌC: không có câu lệnh ghi nào ngoài một dòng
 * nhật ký truy cập (audit_logs) khi tra biển số — cùng quy định với trang Danh sách giấy.
 * Cùng nguồn với trang Số liệu QLVT: qlvt_phien_hien_hanh → qlvt_so_hien_tai; hạn tính bằng demHetHan (đã hiệu chỉnh nếu đã
 * cài 063), danh sách đọc bằng sqlNguon — không tự viết lại định nghĩa.
 */
import { Prisma } from '@/lib/generated/prisma'
import { db } from '@/lib/db'
import type { CurrentUser } from '@/lib/auth'
import { coTheXem, daCai061 } from '@/lib/qlvt/dong-bo-may-chu'
import { daCai062, docDsHienHanh, demHetHan, sqlNguon, homNay } from '@/lib/qlvt/danh-sach-may-chu'
import { daCai063 } from '@/lib/qlvt/hieu-chinh-may-chu'
import { LOAI_GIAY, type LoaiGiay } from '@/lib/qlvt/danh-sach'
import type { NguonQlvt, PhienCongBo, SoHetHan, DongBienSo } from '@/lib/chatbot/qlvt-tools'

/** Số giấy tối đa trả cho một biển số (một xe thường có 1–4 giấy; nhiều hơn là trùng, xem trên trang). */
export const TOI_DA_DONG_BIEN_SO = 20

async function docPhien(): Promise<PhienCongBo | null> {
  return (await db.$queryRaw<PhienCongBo[]>`
    select p."lanDongBoId"::text as "lanId", qlvt_iso(l."lucKetThucLay") as "lucLay", u.name as "nguoiDay",
           floor(extract(epoch from now() - l."lucKetThucLay") / 86400)::int as "soNgay"
    from qlvt_phien_hien_hanh p join qlvt_lan_dong_bo l on l.id = p."lanDongBoId" join users u on u.id = l."userId"
    where p.id = 1`)[0] ?? null
}

async function demChoDuyet(): Promise<number> {
  return (await db.$queryRaw<{ n: number }[]>`select count(*)::int as n from qlvt_lan_dong_bo where "trangThai" = 'CHO_DUYET'`)[0]?.n ?? 0
}

async function docSo(lanId: string): Promise<Record<string, number>> {
  const r = await db.$queryRaw<{ chiTieu: string; giaTri: number }[]>`
    select "chiTieu", "giaTri" from qlvt_so_hien_tai where "lanDongBoId" = ${lanId}::bigint`
  return Object.fromEntries(r.map((x) => [x.chiTieu, x.giaTri]))
}

function boMap(m: Map<LoaiGiay, SoHetHan & { loai?: LoaiGiay }>): Partial<Record<LoaiGiay, SoHetHan>> {
  const ra: Partial<Record<LoaiGiay, SoHetHan>> = {}
  for (const [l, x] of m) ra[l] = { tong: x.tong, con: x.con, khong: x.khong, qua: x.qua, d30: x.d30, d60: x.d60, d90: x.d90, trung: x.trung, daLoai: x.daLoai, boSung: x.boSung }
  return ra
}

export function nguonQlvt(user: CurrentUser): NguonQlvt {
  return {
    coQuyen: () => coTheXem(user),

    async tongQuan() {
      if (!(await daCai061())) return { trangThai: 'CHUA_CAI' }
      const [phien, choDuyet] = await Promise.all([docPhien(), demChoDuyet()])
      if (!phien) return { trangThai: 'CHUA_CONG_BO', choDuyet }
      return { trangThai: 'OK', phien, choDuyet, so: await docSo(phien.lanId) }
    },

    async hetHan() {
      if (!(await daCai061())) return { trangThai: 'CHUA_CAI' }
      const phien = await docPhien()
      if (!phien) return { trangThai: 'CHUA_CONG_BO', choDuyet: await demChoDuyet() }
      const so = await docSo(phien.lanId)
      // Như trang: chỉ dùng danh sách của CHÍNH lần đang công bố (Codex VT-07 #14).
      const dsHH = (await daCai062()) ? (await docDsHienHanh()).ds : null
      if (!dsHH || dsHH.lanId !== phien.lanId) return { trangThai: 'OK', phien, so, ds: null }
      const apHc = await daCai063()
      const [goc, hc] = await Promise.all([demHetHan(dsHH.lanId), apHc ? demHetHan(dsHH.lanId, true) : null])
      const chinh = hc ?? goc
      return { trangThai: 'OK', phien, so, ds: { homNay: chinh.homNay, apHc, theoLoai: boMap(chinh.theoLoai), goc: hc ? boMap(goc.theoLoai) : null } }
    },

    async timBienSo(bienChuan) {
      if (!(await daCai061()) || !(await daCai062())) return { trangThai: 'CHUA_CAI' }
      const { ds, lanCongBo } = await docDsHienHanh()
      if (!ds) return { trangThai: 'KHONG_CO_DS', lanCongBo }
      // Mặc định như trang Danh sách giấy: số đã hiệu chỉnh khi đã cài 063, bỏ giấy lãnh đạo phòng đã loại.
      const apHc = await daCai063()
      const tatCa = Prisma.join(LOAI_GIAY.map((l) => Prisma.sql`(${sqlNguon(ds.lanId, l, apHc)})`), ' union all ')
      // Tên đơn vị CHỈ lấy cho doanh nghiệp, hợp tác xã (không đưa tên hộ kinh doanh/cá nhân ra dịch vụ AI); không lấy MST.
      const dong = await db.$queryRaw<DongBienSo[]>`
        select loai, "maLoai", "soGiay", "bienSo", "loaiDonVi", "khuVuc",
               case when "loaiDonVi" in ('DN', 'HTX') then "tenDonVi" end as "tenDonVi",
               "cuaKhau", to_char("ngayCap", 'YYYY-MM-DD') as "ngayCap", to_char("ngayHetHan", 'YYYY-MM-DD') as "ngayHetHan", nguon
        from (${tatCa}) g
        where not "biLoai" and regexp_replace(upper(coalesce("bienSo", '')), '[^A-Z0-9]', '', 'g') = ${bienChuan}
        order by array_position(array['PH', 'GPKD', 'QT', 'LV'], loai), "ngayHetHan" desc nulls last, stt
        limit ${TOI_DA_DONG_BIEN_SO + 1}`
      return {
        trangThai: 'OK', lanId: ds.lanId, lucLay: ds.lucLay, homNay: homNay(), apHc,
        dong: dong.slice(0, TOI_DA_DONG_BIEN_SO), quaNhieu: dong.length > TOI_DA_DONG_BIEN_SO,
      }
    },

    async ghiNhatKyTra(lanId, soDong) {
      try {
        // Không ghi biển số (như trang Danh sách giấy chỉ ghi coTim) — nhật ký là dấu vết "ai đã xem", không lưu nội dung tra.
        await db.auditLog.create({
          data: {
            userId: user.id, action: 'QLVT_XEM_DS', module: 'qlvt', targetId: lanId, targetType: 'qlvt_ds_lan',
            detail: JSON.stringify({ nguon: 'chatbot', tool: 'tra_cuu_bien_so_qlvt', coTim: true, soDong }),
          },
        })
        return true
      } catch (e) {
        console.error('QV-08: không ghi được nhật ký tra biển số QLVT:', (e as Error)?.message)
        return false
      }
    },
  }
}
