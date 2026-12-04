import 'server-only'

/**
 * VT-08b: phía máy chủ của bảng tổng hợp tự lập QLVT (migration 064). Ghi: chỉ lãnh đạo Phòng QLVT (coTheHieuChinh; CSDL
 * kiểm lại bằng trigger). Xem: coTheXem (Phòng QLVT, lãnh đạo Sở, quản trị) — bảng chỉ có số tổng hợp, không có biển số / tên
 * đơn vị. Mỗi thao tác: khoá dòng bảng (FOR UPDATE), so phiên bản (khoá lạc quan), cập nhật bảng TRƯỚC (trigger cho phép ghi
 * dòng/ô của đúng bảng này trong giao dịch + tự ghi nhật ký qlvt_vt08_nhat_ky), rồi mới ghi dòng/ô.
 * Thiết kế: docs/qlvt/VT08_BANG_LAM_VIEC_THIET_KE.md §5, §14.
 */
import { db } from '@/lib/db'
import { Prisma } from '@/lib/generated/prisma'
import type { CurrentUser } from '@/lib/auth'
import { loiTrigger, ghiLoi } from '@/lib/qlvt/dong-bo-may-chu'
import { ngayVietNam } from '@/lib/qlvt/dong-bo'
import { docDsHienHanh, sqlNguon } from '@/lib/qlvt/danh-sach-may-chu'
import { congNgay } from '@/lib/qlvt/danh-sach'
import {
  CHI_TIEU, KHOA_TONG, GIOI_HAN_BANG, dongCuaChieu, ngayMoc, quyTacSuaO, doiThuTu,
  type MauBang, type ChiTieu, type BangVao, type NhanBanVao, type ThaoTacBang, type HangLuu, type OLuu,
} from '@/lib/qlvt/bang-tong-hop'

export const PHIEN_BAN_064 = '064_v1'

export async function daCai064(): Promise<boolean> {
  const r = await db.$queryRaw<{ ok: boolean }[]>`
    select to_regclass('public.qlvt_bang_th') is not null and to_regclass('public.qlvt_bang_th_hang') is not null
           and to_regclass('public.qlvt_bang_th_o') is not null and to_regprocedure('public.qlvt_064_phien_ban()') is not null as ok`
  if (!r[0]?.ok) return false
  const v = await db.$queryRaw<{ v: string }[]>`select public.qlvt_064_phien_ban() as v`
  return v[0]?.v === PHIEN_BAN_064
}

export class LoiBang extends Error {
  status: number
  constructor(status: number, msg: string) { super(msg); this.status = status }
}

function dichLoi(e: unknown): LoiBang {
  if (e instanceof LoiBang) return e
  const t = loiTrigger(e)
  if (t) return new LoiBang(409, t)
  ghiLoi('lỗi ghi bảng tổng hợp (đã hoàn tác)', e)
  return new LoiBang(500, 'Lỗi máy chủ khi ghi bảng tổng hợp; dữ liệu giữ nguyên')
}

type Tx = Prisma.TransactionClient

/** Cột chiều hàng trong nguồn dòng (danh mục cố định trong mã — không lấy từ người dùng). */
const COT_CHIEU: Record<MauBang['hang'], Prisma.Sql> = {
  LOAI_DON_VI: Prisma.raw('"loaiDonVi"'),
  KHU_VUC: Prisma.raw('"khuVuc"'),
  MA: Prisma.raw('"maLoai"'),
}

type SoTinh = Map<string, Record<ChiTieu, number>>

/**
 * Tính mọi chỉ tiêu theo chiều hàng + dòng tổng (grouping sets) trên DANH SÁCH ĐÃ HIỆU CHỈNH (sqlNguon apHc = true, bỏ giấy đã
 * loại) của lần `lanId`, mốc `moc`, kỳ từ `kyTu`. Định nghĩa: lib/qlvt/bang-tong-hop.ts CACH_TINH.
 */
async function tinhSo(tx: Tx | typeof db, lanId: string, mau: MauBang, kyTu: string, moc: string): Promise<SoTinh> {
  const dim = COT_CHIEU[mau.hang]
  const conHan = Prisma.sql`("ngayHetHan" is null or "ngayHetHan" >= ${moc}::date)`
  const r = await tx.$queryRaw<(Record<ChiTieu, number> & { khoa: string | null; laTong: number })[]>`
    with g as (
      select * from (${sqlNguon(lanId, mau.loai, true)}) x
      where not x."biLoai" and (x."ngayCap" is null or x."ngayCap" <= ${moc}::date)
    )
    select ${dim}::text as khoa, grouping(${dim})::int as "laTong",
      count(*)::int as "TONG",
      count(*) filter (where ${conHan})::int as "CON_HAN",
      count(*) filter (where "ngayHetHan" is null)::int as "KHONG_HAN",
      count(*) filter (where "ngayHetHan" < ${moc}::date)::int as "QUA_HAN",
      count(*) filter (where "ngayHetHan" between ${moc}::date and ${congNgay(moc, 30)}::date)::int as "HET_30",
      count(*) filter (where "ngayHetHan" between ${moc}::date and ${congNgay(moc, 60)}::date)::int as "HET_60",
      count(*) filter (where "ngayHetHan" between ${moc}::date and ${congNgay(moc, 90)}::date)::int as "HET_90",
      count(*) filter (where "ngayCap" between ${kyTu}::date and ${moc}::date)::int as "CAP_MOI",
      count(distinct coalesce('M' || public.qlvt_chuan(mst), 'T' || nullif(lower(btrim("tenDonVi")), ''))) filter (where ${conHan})::int as "SO_DON_VI"
    from g group by grouping sets ((${dim}), ())`
  const ra: SoTinh = new Map()
  for (const x of r) {
    const k = x.laTong ? KHOA_TONG : x.khoa
    if (k === null) continue
    ra.set(k, Object.fromEntries(CHI_TIEU.map((c) => [c, Number(x[c] ?? 0)])) as Record<ChiTieu, number>)
  }
  return ra
}

/** Danh sách đang công bố + mốc tính; chưa có → 409. Giữ khoá chia sẻ dòng con trỏ công bố (như VT-08a). */
async function nguonHienHanh(tx: Tx, kyDen: string) {
  const { ds } = await docDsHienHanh(tx, true)
  if (!ds) throw new LoiBang(409, 'Chưa có lần đồng bộ đang công bố kèm danh sách giấy: chưa tính được bảng')
  const ngayLay = ngayVietNam(new Date(ds.lucLay))
  return { lanId: ds.lanId, moc: ngayMoc(kyDen, ngayLay), ngayLay }
}

async function datNhatKy(tx: Tx, hanhDong: string, chiTiet: Record<string, unknown> | null) {
  // trigger ép kiểu chi tiết sang jsonb: không cắt chuỗi JSON (cắt giữa chừng thành JSON hỏng → thao tác lỗi)
  let ct = chiTiet ? JSON.stringify(chiTiet) : ''
  // 20.000 ký tự: đủ cho mọi ô đổi khi tính lại (tối đa ~25 dòng × 9 cột); quá thì chỉ còn tên khoá (không bao giờ xảy ra
  // với GIOI_HAN_BANG hiện tại — dòng tính theo danh mục, dòng tự nhập không tính lại)
  if (ct.length > 20_000) ct = JSON.stringify({ catBot: true, khoa: Object.keys(chiTiet!) })
  await tx.$executeRaw`select set_config('qlvt.hanh_dong', ${hanhDong}, true), set_config('qlvt.chi_tiet', ${ct}, true)`
}

type BangLuu = {
  id: string; ten: string; kyTu: string; kyDen: string; mau: MauBang; nguonLanId: string; ngayMoc: string; tinhLuc: string
  trangThai: 'NHAP' | 'DA_CHOT'; banTruocId: string | null; ghiChu: string | null; phienBan: number
  taoBoi: string; taoLuc: string; suaBoi: string | null; suaLuc: string | null; chotBoi: string | null; chotLuc: string | null
  daXoaLuc: string | null; daXoaBoi: string | null; lyDoXoa: string | null
}
const COT_BANG = Prisma.sql`b.id::text, b.ten, to_char(b."kyTu", 'YYYY-MM-DD') as "kyTu", to_char(b."kyDen", 'YYYY-MM-DD') as "kyDen",
  b.mau, b."nguonLanId"::text as "nguonLanId", to_char(b."ngayMoc", 'YYYY-MM-DD') as "ngayMoc", qlvt_iso(b."tinhLuc") as "tinhLuc",
  b."trangThai", b."banTruocId"::text as "banTruocId", b."ghiChu", b."phienBan",
  ut.name as "taoBoi", qlvt_iso(b."taoLuc") as "taoLuc", us.name as "suaBoi", qlvt_iso(b."suaLuc") as "suaLuc",
  uc.name as "chotBoi", qlvt_iso(b."chotLuc") as "chotLuc", qlvt_iso(b."daXoaLuc") as "daXoaLuc", ux.name as "daXoaBoi", b."lyDoXoa"`
const JOIN_NGUOI = Prisma.sql`left join users ut on ut.id = b."taoBoi" left join users us on us.id = b."suaBoi"
  left join users uc on uc.id = b."chotBoi" left join users ux on ux.id = b."daXoaBoi"`

async function hangCua(tx: Tx | typeof db, bangId: string): Promise<HangLuu[]> {
  return tx.$queryRaw<HangLuu[]>`
    select id::text, khoa, nhan, "thuTu", "tuNhap", an, nguon from qlvt_bang_th_hang where "bangId" = ${bangId}::bigint order by "thuTu", id`
}
async function oCua(tx: Tx | typeof db, bangId: string): Promise<OLuu[]> {
  return tx.$queryRaw<OLuu[]>`
    select o."hangId"::text as "hangId", o.cot, o."giaTriTinh", o."giaTriTinhLucSua", o."giaTriSua", o."lyDo", u.name as "suaBoi",
           qlvt_iso(o."suaLuc") as "suaLuc"
    from qlvt_bang_th_o o left join users u on u.id = o."suaBoi" where o."bangId" = ${bangId}::bigint`
}

/** Chèn dòng tính (chiều hàng + tổng) và ô số tính của một bảng mới. `boCuc`: nhãn/thứ tự/ẩn chép từ bảng cũ (kỳ mới). */
async function chenDongTinh(tx: Tx, bangId: string, mau: MauBang, so: SoTinh, boCuc: Map<string, { nhan: string; thuTu: number; an: boolean }> | null) {
  const dong = [...dongCuaChieu(mau), { khoa: KHOA_TONG, nhan: 'Tổng cộng' }]
  for (const [i, d] of dong.entries()) {
    const bc = boCuc?.get(d.khoa)
    const thuTu = d.khoa === KHOA_TONG ? 100_000 : bc?.thuTu ?? (i + 1) * 10
    const h = (await tx.$queryRaw<{ id: string }[]>`
      insert into qlvt_bang_th_hang ("bangId", khoa, nhan, "thuTu", "tuNhap", an)
      values (${bangId}::bigint, ${d.khoa}, ${bc?.nhan ?? d.nhan}, ${thuTu}, false, ${d.khoa === KHOA_TONG ? false : bc?.an ?? false})
      returning id::text`)[0]
    const v = so.get(d.khoa)
    await tx.$executeRaw`
      insert into qlvt_bang_th_o ("bangId", "hangId", cot, "giaTriTinh")
      select ${bangId}::bigint, ${h.id}::bigint, c, (${JSON.stringify(v ?? {})}::jsonb ->> c)::int
      from unnest(${mau.cot}::text[]) c`
  }
  // dòng chiều hàng không có giấy nào: số tính 0 (không để NULL — NULL chỉ dành cho dòng tự nhập)
  await tx.$executeRaw`update qlvt_bang_th_o set "giaTriTinh" = 0 where "bangId" = ${bangId}::bigint and "giaTriTinh" is null`
}

async function chenDongTuNhap(tx: Tx, bangId: string, cot: readonly ChiTieu[], nhan: string, nguon: string, thuTu: number, an = false): Promise<string> {
  const h = (await tx.$queryRaw<{ id: string }[]>`
    insert into qlvt_bang_th_hang ("bangId", khoa, nhan, "thuTu", "tuNhap", an, nguon)
    values (${bangId}::bigint, null, ${nhan}, ${thuTu}, true, ${an}, ${nguon}) returning id::text`)[0]
  await tx.$executeRaw`
    insert into qlvt_bang_th_o ("bangId", "hangId", cot) select ${bangId}::bigint, ${h.id}::bigint, c from unnest(${[...cot]}::text[]) c`
  return h.id
}

/** Tạo bảng mới, tính số từ danh sách đã hiệu chỉnh của lần đang công bố. */
export async function taoBang(u: CurrentUser, vao: BangVao, mau: MauBang): Promise<{ id: string }> {
  try {
    return await db.$transaction(async (tx) => {
      const n = await nguonHienHanh(tx, vao.kyDen)
      const so = await tinhSo(tx, n.lanId, mau, vao.kyTu, n.moc)
      await datNhatKy(tx, 'TAO_BANG', { lanId: n.lanId, ngayMoc: n.moc })
      const b = (await tx.$queryRaw<{ id: string }[]>`
        insert into qlvt_bang_th (ten, "kyTu", "kyDen", mau, "nguonLanId", "ngayMoc", "tinhLuc", "ghiChu", "taoBoi")
        values (${vao.ten}, ${vao.kyTu}::date, ${vao.kyDen}::date, ${JSON.stringify(mau)}::jsonb, ${n.lanId}::bigint, ${n.moc}::date,
          now(), ${vao.ghiChu}, ${u.id})
        returning id::text`)[0]
      await chenDongTinh(tx, b.id, mau, so, null)
      return { id: b.id }
    }, { maxWait: 5_000, timeout: 60_000 })
  } catch (e) {
    throw dichLoi(e)
  }
}

/** Nhân bản: BAN_SUA (chỉ từ bảng đã chốt, chép nguyên số) / KY_MOI (chép bố cục, tính lại). */
export async function nhanBan(u: CurrentUser, nb: NhanBanVao): Promise<{ id: string }> {
  try {
    return await db.$transaction(async (tx) => {
      // FOR SHARE: chặn sửa/xoá bảng nguồn tới khi nhân bản xong → chép thông tin + bố cục cùng một thời điểm (Codex VT-08b #3;
      // mọi ghi dòng/ô đều phải cập nhật bảng cha trước — trigger 064 — nên khoá dòng cha là đủ)
      const g = (await tx.$queryRaw<BangLuu[]>`select ${COT_BANG} from qlvt_bang_th b ${JOIN_NGUOI} where b.id = ${nb.tuBangId}::bigint for share of b`)[0]
      if (!g || g.daXoaLuc) throw new LoiBang(404, 'Không có bảng nguồn (hoặc đã xoá)')
      const hang = await hangCua(tx, g.id)
      if (nb.cach === 'BAN_SUA') {
        if (g.trangThai !== 'DA_CHOT') throw new LoiBang(409, 'Chỉ tạo bản sửa từ bảng đã chốt (bảng nháp thì sửa trực tiếp)')
        await datNhatKy(tx, 'TAO_BAN_SUA', { tuBangId: g.id })
        const ten = (nb.ten ?? `${g.ten} (bản sửa)`).slice(0, 200)
        const b = (await tx.$queryRaw<{ id: string }[]>`
          insert into qlvt_bang_th (ten, "kyTu", "kyDen", mau, "nguonLanId", "ngayMoc", "tinhLuc", "banTruocId", "ghiChu", "taoBoi")
          select ${ten}, "kyTu", "kyDen", mau, "nguonLanId", "ngayMoc", "tinhLuc", id, "ghiChu", ${u.id}
          from qlvt_bang_th where id = ${g.id}::bigint returning id::text`)[0]
        for (const h of hang) {
          const m = (await tx.$queryRaw<{ id: string }[]>`
            insert into qlvt_bang_th_hang ("bangId", khoa, nhan, "thuTu", "tuNhap", an, nguon)
            values (${b.id}::bigint, ${h.khoa}, ${h.nhan}, ${h.thuTu}, ${h.tuNhap}, ${h.an}, ${h.nguon}) returning id::text`)[0]
          // Số sửa tay chép nguyên (giá trị, lý do, lúc sửa); người sửa ghi là người tạo bản sửa — người sửa ban đầu xem ở bảng
          // đã chốt (trigger đòi người sửa là lãnh đạo phòng đang hoạt động; người cũ có thể đã chuyển công tác).
          await tx.$executeRaw`
            insert into qlvt_bang_th_o ("bangId", "hangId", cot, "giaTriTinh", "giaTriTinhLucSua", "giaTriSua", "lyDo", "suaBoi", "suaLuc")
            select ${b.id}::bigint, ${m.id}::bigint, cot, "giaTriTinh", "giaTriTinhLucSua", "giaTriSua", "lyDo",
              case when "giaTriSua" is null then null else ${u.id} end, "suaLuc"
            from qlvt_bang_th_o where "hangId" = ${h.id}::bigint`
        }
        return { id: b.id }
      }
      // KY_MOI
      const kyTu = nb.kyTu!, kyDen = nb.kyDen!
      const n = await nguonHienHanh(tx, kyDen)
      const so = await tinhSo(tx, n.lanId, g.mau, kyTu, n.moc)
      await datNhatKy(tx, 'TAO_KY_MOI', { tuBangId: g.id, lanId: n.lanId, ngayMoc: n.moc })
      const b = (await tx.$queryRaw<{ id: string }[]>`
        insert into qlvt_bang_th (ten, "kyTu", "kyDen", mau, "nguonLanId", "ngayMoc", "tinhLuc", "ghiChu", "taoBoi")
        values (${(nb.ten ?? g.ten).slice(0, 200)}, ${kyTu}::date, ${kyDen}::date, ${JSON.stringify(g.mau)}::jsonb, ${n.lanId}::bigint,
          ${n.moc}::date, now(), null, ${u.id})
        returning id::text`)[0]
      const boCuc = new Map(hang.filter((h) => h.khoa !== null).map((h) => [h.khoa!, { nhan: h.nhan, thuTu: h.thuTu, an: h.an }]))
      await chenDongTinh(tx, b.id, g.mau, so, boCuc)
      for (const h of hang.filter((x) => x.tuNhap)) await chenDongTuNhap(tx, b.id, g.mau.cot, h.nhan, h.nguon ?? 'Chép từ bảng cũ', h.thuTu, h.an)
      return { id: b.id }
    }, { maxWait: 5_000, timeout: 60_000 })
  } catch (e) {
    throw dichLoi(e)
  }
}

/**
 * Một thao tác trên bảng NHÁP. Khoá dòng bảng, so phiên bản; cập nhật bảng (phiên bản + người sửa + nhật ký) TRƯỚC khi ghi
 * dòng/ô (trigger 064 đòi thứ tự này). Trả phiên bản mới.
 */
export async function thaoTacBang(u: CurrentUser, id: string, phienBan: number, tt: ThaoTacBang): Promise<{ phienBan: number }> {
  try {
    return await db.$transaction(async (tx) => {
      const b = (await tx.$queryRaw<BangLuu[]>`select ${COT_BANG} from qlvt_bang_th b ${JOIN_NGUOI} where b.id = ${id}::bigint for update of b`)[0]
      if (!b || b.daXoaLuc) throw new LoiBang(404, 'Không có bảng này (hoặc đã xoá)')
      if (b.trangThai === 'DA_CHOT') throw new LoiBang(409, 'Bảng đã chốt: không sửa. Dùng "Tạo bản sửa"')
      if (b.phienBan !== phienBan) throw new LoiBang(409, 'Người khác vừa sửa bảng này: tải lại để xem bản mới')
      const pbMoi = phienBan + 1
      const hang = await hangCua(tx, id)
      const timHang = (hid: string) => { const h = hang.find((x) => x.id === hid); if (!h) throw new LoiBang(404, 'Không có dòng này trong bảng'); return h }
      /** cập nhật bảng: phiên bản + người sửa (+ các cột đổi) — PHẢI chạy trước khi ghi dòng/ô */
      const nangBang = async (hanhDong: string, chiTiet: Record<string, unknown> | null, them: Prisma.Sql = Prisma.empty) => {
        await datNhatKy(tx, hanhDong, chiTiet)
        const n = await tx.$executeRaw`
          update qlvt_bang_th b set "suaBoi" = ${u.id}, "phienBan" = "phienBan" + 1 ${them}
          where b.id = ${id}::bigint and b."phienBan" = ${phienBan}`
        if (n !== 1) throw new LoiBang(409, 'Người khác vừa sửa bảng này: tải lại để xem bản mới')
      }
      /**
       * tính lại số của mọi dòng tính theo danh sách đang công bố + kỳ (kyTu, kyDen). Nhật ký ghi MỌI ô số tính đổi (trước →
       * sau): cùng lần đồng bộ vẫn có thể ra số khác do hiệu chỉnh đổi (Codex VT-08b #6, vòng 2).
       */
      const tinhLai = async (kyTu: string, kyDen: string, hanhDong: string, them: Prisma.Sql = Prisma.empty, chiTietThem: Record<string, unknown> = {}) => {
        const n = await nguonHienHanh(tx, kyDen)
        const so = await tinhSo(tx, n.lanId, b.mau, kyTu, n.moc)
        const oCu = await oCua(tx, id)
        const doi: { k: string; c: string; t: number | null; s: number }[] = []
        for (const h of hang.filter((x) => !x.tuNhap)) {
          for (const c of b.mau.cot) {
            const moi = so.get(h.khoa!)?.[c] ?? 0
            const cu = oCu.find((x) => x.hangId === h.id && x.cot === c)?.giaTriTinh ?? null
            if (cu !== moi) doi.push({ k: h.khoa!, c, t: cu, s: moi })
          }
        }
        await nangBang(hanhDong, { ...chiTietThem, lanId: n.lanId, ngayMoc: n.moc, lanCu: b.nguonLanId, mocCu: b.ngayMoc, soODoi: doi.length, doi },
          Prisma.sql`, "nguonLanId" = ${n.lanId}::bigint, "ngayMoc" = ${n.moc}::date, "tinhLuc" = now() ${them}`)
        for (const h of hang.filter((x) => !x.tuNhap)) {
          await tx.$executeRaw`
            update qlvt_bang_th_o o set "giaTriTinh" = coalesce((${JSON.stringify(so.get(h.khoa!) ?? {})}::jsonb ->> o.cot)::int, 0)
            where o."hangId" = ${h.id}::bigint`
        }
      }

      switch (tt.thaoTac) {
        case 'TINH_LAI':
          await tinhLai(b.kyTu, b.kyDen, 'TINH_LAI')
          break
        case 'SUA_TIEU_DE': {
          const kyTu = tt.kyTu ?? b.kyTu, kyDen = tt.kyDen ?? b.kyDen
          const them = Prisma.sql`, ten = ${tt.ten ?? b.ten}, "kyTu" = ${kyTu}::date, "kyDen" = ${kyDen}::date,
            "ghiChu" = ${tt.ghiChu !== undefined ? tt.ghiChu : b.ghiChu}`
          const chiTiet = { ten: tt.ten, kyTu: tt.kyTu, kyDen: tt.kyDen, doiGhiChu: tt.ghiChu !== undefined }
          // đổi kỳ → số theo kỳ (cấp mới, mốc) đổi: tính lại luôn trong cùng thao tác
          if (kyTu !== b.kyTu || kyDen !== b.kyDen) await tinhLai(kyTu, kyDen, 'SUA_TIEU_DE', them, chiTiet)
          else await nangBang('SUA_TIEU_DE', chiTiet, them)
          break
        }
        case 'SUA_O': {
          const h = timHang(tt.hangId)
          if (!b.mau.cot.includes(tt.cot)) throw new LoiBang(422, 'Bảng không có cột này')
          const o = (await tx.$queryRaw<{ giaTriTinh: number | null; giaTriSua: number | null }[]>`
            select "giaTriTinh", "giaTriSua" from qlvt_bang_th_o where "hangId" = ${h.id}::bigint and cot = ${tt.cot}`)[0]
          if (!o) throw new LoiBang(404, 'Không có ô này')
          const q = quyTacSuaO(h, tt.cot, o.giaTriTinh, tt.giaTri, tt.lyDo)
          if ('loi' in q) throw new LoiBang(422, q.loi)
          if ('xoaSua' in q && o.giaTriSua === null) throw new LoiBang(422, 'Ô đang là số tính: không có gì để đổi')
          await nangBang('SUA_O', { hangId: h.id, khoa: h.khoa, nhan: h.nhan, cot: tt.cot, truoc: o.giaTriSua, sau: 'xoaSua' in q ? null : q.giaTriSua, tinh: o.giaTriTinh, lyDo: tt.lyDo })
          if ('xoaSua' in q) {
            await tx.$executeRaw`
              update qlvt_bang_th_o set "giaTriSua" = null, "giaTriTinhLucSua" = null, "lyDo" = null, "suaBoi" = null, "suaLuc" = null
              where "hangId" = ${h.id}::bigint and cot = ${tt.cot}`
          } else {
            // ghi lại số tính hiện tại làm mốc: sửa lại ô đang xung đột = "giữ số sửa tay", hết xung đột
            await tx.$executeRaw`
              update qlvt_bang_th_o set "giaTriSua" = ${q.giaTriSua}, "giaTriTinhLucSua" = "giaTriTinh", "lyDo" = ${q.lyDo},
                "suaBoi" = ${u.id}, "suaLuc" = now()
              where "hangId" = ${h.id}::bigint and cot = ${tt.cot}`
          }
          break
        }
        case 'THEM_HANG': {
          if (hang.filter((x) => x.tuNhap).length >= GIOI_HAN_BANG.hangTuNhapMax) throw new LoiBang(422, `Tối đa ${GIOI_HAN_BANG.hangTuNhapMax} dòng tự nhập`)
          await nangBang('THEM_HANG', { nhan: tt.nhan, nguon: tt.nguon })
          const thuTu = Math.max(0, ...hang.filter((x) => x.khoa !== KHOA_TONG).map((x) => x.thuTu)) + 10
          await chenDongTuNhap(tx, id, b.mau.cot, tt.nhan, tt.nguon, Math.min(thuTu, 99_990))
          break
        }
        case 'SUA_HANG': {
          const h = timHang(tt.hangId)
          if (tt.nguon !== undefined && !h.tuNhap) throw new LoiBang(422, 'Chỉ dòng tự nhập có nguồn số liệu')
          await nangBang('SUA_HANG', { hangId: h.id, nhanCu: h.nhan, nhan: tt.nhan, nguon: tt.nguon })
          await tx.$executeRaw`
            update qlvt_bang_th_hang set nhan = ${tt.nhan ?? h.nhan}, nguon = ${tt.nguon ?? h.nguon} where id = ${h.id}::bigint`
          break
        }
        case 'AN_HANG': {
          const h = timHang(tt.hangId)
          if (h.khoa === KHOA_TONG) throw new LoiBang(422, 'Không ẩn dòng tổng')
          if (h.an === tt.an) throw new LoiBang(422, tt.an ? 'Dòng đã ẩn' : 'Dòng đang hiện')
          await nangBang(tt.an ? 'AN_HANG' : 'HIEN_HANG', { hangId: h.id, nhan: h.nhan })
          await tx.$executeRaw`update qlvt_bang_th_hang set an = ${tt.an} where id = ${h.id}::bigint`
          break
        }
        case 'DOI_THU_TU': {
          timHang(tt.hangId)
          const doi = doiThuTu(hang, tt.hangId, tt.huong)
          if (!doi.length) throw new LoiBang(422, 'Dòng đã ở đầu/cuối')
          await nangBang('DOI_THU_TU', { hangId: tt.hangId, huong: tt.huong })
          for (const [hid, t] of doi) await tx.$executeRaw`update qlvt_bang_th_hang set "thuTu" = ${t} where id = ${hid}::bigint`
          break
        }
        case 'CHOT': {
          const o = await oCua(tx, id)
          const xd = o.filter((x) => x.giaTriSua !== null && x.giaTriTinh !== null && x.giaTriTinhLucSua !== x.giaTriTinh)
          if (xd.length) throw new LoiBang(409, `Còn ${xd.length} ô xung đột (số tính đã đổi sau khi sửa tay): xem lại rồi lưu lại hoặc bỏ số sửa trước khi chốt`)
          await datNhatKy(tx, 'CHOT_BANG', { nguonLanId: b.nguonLanId, ngayMoc: b.ngayMoc })
          const n = await tx.$executeRaw`
            update qlvt_bang_th set "trangThai" = 'DA_CHOT', "chotBoi" = ${u.id}, "chotLuc" = now(), "phienBan" = "phienBan" + 1
            where id = ${id}::bigint and "phienBan" = ${phienBan}`
          if (n !== 1) throw new LoiBang(409, 'Người khác vừa sửa bảng này: tải lại để xem bản mới')
          break
        }
        case 'XOA': {
          await datNhatKy(tx, 'XOA_BANG', null)
          const n = await tx.$executeRaw`
            update qlvt_bang_th set "daXoaLuc" = now(), "daXoaBoi" = ${u.id}, "lyDoXoa" = ${tt.lyDo}, "phienBan" = "phienBan" + 1
            where id = ${id}::bigint and "phienBan" = ${phienBan}`
          if (n !== 1) throw new LoiBang(409, 'Người khác vừa sửa bảng này: tải lại để xem bản mới')
          break
        }
      }
      return { phienBan: pbMoi }
    }, { maxWait: 5_000, timeout: 60_000 })
  } catch (e) {
    throw dichLoi(e)
  }
}

export type BangTomTat = Pick<BangLuu, 'id' | 'ten' | 'kyTu' | 'kyDen' | 'mau' | 'nguonLanId' | 'ngayMoc' | 'trangThai' | 'banTruocId' | 'taoBoi' | 'taoLuc' | 'chotBoi' | 'chotLuc' | 'daXoaLuc' | 'daXoaBoi' | 'lyDoXoa' | 'suaLuc'> & { banSauId: string | null }

/** Danh sách bảng (mới nhất trước). daXoa = true: 100 bảng đã xoá gần nhất. */
export async function docDanhSachBang(daXoa = false): Promise<BangTomTat[]> {
  return db.$queryRaw<BangTomTat[]>`
    select ${COT_BANG}, (select max(s.id)::text from qlvt_bang_th s where s."banTruocId" = b.id and s."daXoaLuc" is null) as "banSauId"
    from qlvt_bang_th b ${JOIN_NGUOI}
    where (b."daXoaLuc" is not null) = ${daXoa}
    order by b."kyDen" desc, b.id desc limit ${daXoa ? 100 : 500}`
}

export type BangDayDu = BangLuu & { hang: HangLuu[]; o: OLuu[]; banSauId: string | null }

/** Đọc bảng + dòng + ô trong MỘT ảnh chụp (REPEATABLE READ): trang/Excel không lẫn phiên bản bảng cũ với ô mới (Codex VT-08b #2). */
export async function docBang(id: string): Promise<BangDayDu | null> {
  return db.$transaction(async (tx) => {
    const b = (await tx.$queryRaw<(BangLuu & { banSauId: string | null })[]>`
      select ${COT_BANG}, (select max(s.id)::text from qlvt_bang_th s where s."banTruocId" = b.id and s."daXoaLuc" is null) as "banSauId"
      from qlvt_bang_th b ${JOIN_NGUOI} where b.id = ${id}::bigint`)[0]
    if (!b) return null
    const hang = await hangCua(tx, id)
    const o = await oCua(tx, id)
    return { ...b, hang, o }
  }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead, maxWait: 5_000, timeout: 20_000 })
}

/** Nhật ký thao tác của một bảng (mới nhất trước). */
export async function nhatKyBang(id: string) {
  return db.$queryRaw<{ luc: string; nguoi: string; hanhDong: string; chiTiet: unknown }[]>`
    select qlvt_iso(n.luc) as luc, u.name as nguoi, n."hanhDong", n.sau -> 'chiTiet' as "chiTiet"
    from qlvt_vt08_nhat_ky n left join users u on u.id = n."userId"
    where n."doiTuong" = 'BANG' and n."doiTuongId" = ${id}::bigint order by n.id desc limit 200`
}
