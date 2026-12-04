import 'server-only'

/**
 * VT-08a: phía máy chủ của hiệu chỉnh từng giấy QLVT (migration nháp 063). Ghi: chỉ lãnh đạo Phòng QLVT (cờ lãnh đạo phòng
 * + thuộc PHONG_QL_VT; CSDL kiểm lại bằng trigger). Xem: như danh sách (coTheXem). Mọi thêm/sửa/đóng tự ghi
 * qlvt_vt08_nhat_ky trong cùng giao dịch (trigger 063). Thiết kế: docs/qlvt/VT08_BANG_LAM_VIEC_THIET_KE.md.
 */
import { db } from '@/lib/db'
import { Prisma } from '@/lib/generated/prisma'
import type { CurrentUser } from '@/lib/auth'
import { PHONG_QLVT, loiTrigger, ghiLoi } from '@/lib/qlvt/dong-bo-may-chu'
import { docDsHienHanh, sqlVanTay, sqlNguon } from '@/lib/qlvt/danh-sach-may-chu'
import type { LoaiGiay } from '@/lib/qlvt/danh-sach'
import {
  trangThaiHc, mocGiuCuaToi, dungTruongSua, kiemGiayBoSung, giaTriSo, giongHetNhau, loiThuTuNgay,
  TRUONG_SUA, THU_TU_TRANG_THAI, LY_DO_THEO_KIEU, GIOI_HAN_HANG_LOAT,
  type ThaoTacHc,
  type HcVao, type YeuCauHangLoat, type KieuHc, type TruongHc, type TrangThaiHc, type KetQuaTrangThai, type LyDoMa,
} from '@/lib/qlvt/hieu-chinh'

export const PHIEN_BAN_063 = '063_v2'

export async function daCai063(): Promise<boolean> {
  const r = await db.$queryRaw<{ ok: boolean }[]>`
    select to_regclass('public.qlvt_hc_giay') is not null and to_regclass('public.qlvt_vt08_nhat_ky') is not null
           and to_regprocedure('public.qlvt_063_phien_ban()') is not null as ok`
  if (!r[0]?.ok) return false
  const v = await db.$queryRaw<{ v: string }[]>`select public.qlvt_063_phien_ban() as v`
  return v[0]?.v === PHIEN_BAN_063
}

/**
 * Thêm/sửa/đóng hiệu chỉnh: LÃNH ĐẠO PHÒNG QLVT theo chức vụ (users.isDepartmentLeader + thuộc tổ chức PHONG_QL_VT, tài
 * khoản hoạt động). KHÔNG dùng laThanhVienPhong (hàm đó cho lãnh đạo Sở/quản trị qua) — lãnh đạo Sở, quản trị chỉ xem
 * (người dùng chốt 03/12/2026).
 */
export async function coTheHieuChinh(u: CurrentUser): Promise<boolean> {
  if (!u.isActive || !u.isDepartmentLeader || !u.toChucId) return false
  const tc = await db.toChuc.findUnique({ where: { id: u.toChucId }, select: { ma: true } })
  return tc?.ma === PHONG_QLVT
}

const COT_GOC = Prisma.sql`g.stt, g."soGiay", g."bienSo", g."maLoai", g."tenDonVi", g."loaiDonVi", g."khuVuc",
  to_char(g."ngayCap", 'YYYY-MM-DD') as "ngayCap", to_char(g."ngayHetHan", 'YYYY-MM-DD') as "ngayHetHan", ${sqlVanTay('g')} as "vanTay"`
type DongGoc = { stt: number; soGiay: string | null; bienSo: string | null; maLoai: string | null; tenDonVi: string | null
  loaiDonVi: string; khuVuc: string; ngayCap: string | null; ngayHetHan: string | null; vanTay: string }

/** Khoá của giấy QLVT để so với khoá hiệu chỉnh: GPKD bổ sung tay (không có MST) so theo SỐ GIẤY, mọi MST (Codex VT-08 #1). */
const KHOA_G = Prisma.sql`public.qlvt_khoa_giay(g.loai, g."maLoai", g."soGiay", g."bienSo", g.mst, g."ngayCap")`
function khoaSoSanh(loai: LoaiGiay, kieu: KieuHc): Prisma.Sql {
  return loai === 'GPKD' && kieu === 'BO_SUNG' ? Prisma.sql`(split_part(${KHOA_G}, '|M', 1) || '|M')` : KHOA_G
}

type Tx = Prisma.TransactionClient

/** Giấy QLVT GỐC (chưa áp hiệu chỉnh) khớp khoá của một hiệu chỉnh trong một danh sách. */
async function dongTheoKhoa(tx: Tx | typeof db, lanId: string, loai: LoaiGiay, kieu: KieuHc, khoa: string): Promise<DongGoc[]> {
  return tx.$queryRaw<DongGoc[]>`
    select ${COT_GOC} from qlvt_ds_giay g
    where g."lanDongBoId" = ${lanId}::bigint and g.loai = ${loai} and ${khoaSoSanh(loai, kieu)} = ${khoa}
    order by g.stt`
}

export class LoiHc extends Error {
  status: number
  constructor(status: number, msg: string) { super(msg); this.status = status }
}

/** Lỗi trigger (P0001) / trùng chỉ mục duy nhất → thông điệp an toàn; lỗi khác ném tiếp. */
function dichLoi(e: unknown): LoiHc {
  if (e instanceof LoiHc) return e
  const t = loiTrigger(e)
  if (t) return new LoiHc(409, t)
  const s = String((e as { message?: unknown })?.message ?? '') + String((e as { code?: unknown })?.code ?? '')
  if (/23505|qlvt_hc_mot_idx/.test(s)) return new LoiHc(409, 'Giấy này đã có hiệu chỉnh cùng kiểu đang hiệu lực: sửa bản đang có')
  ghiLoi('lỗi ghi hiệu chỉnh (đã hoàn tác)', e)
  return new LoiHc(500, 'Lỗi máy chủ khi ghi hiệu chỉnh; dữ liệu giữ nguyên')
}

/** Tạo hiệu chỉnh. SUA/LOAI/GHI_CHU chỉ trên giấy của LẦN ĐANG CÔNG BỐ (người khác vừa công bố lần mới → 409, tải lại). */
export async function taoHc(u: CurrentUser, hc: HcVao): Promise<{ id: string }> {
  try {
    return await db.$transaction(async (tx) => {
      let khoa: string | null
      let hienThi: { soGiay: string | null; bienSo: string | null; maLoai: string | null }
      let truong: TruongHc | null = null
      if (hc.kieu === 'BO_SUNG') {
        const g = hc.giay!
        khoa = (await tx.$queryRaw<{ k: string | null }[]>`
          select public.qlvt_khoa_giay(${hc.loai}, ${g.maLoai ?? null}, ${g.soGiay ?? null}, ${g.bienSo ?? null}, null, ${g.ngayCap ?? null}::date) as k`)[0]?.k ?? null
        hienThi = { soGiay: g.soGiay ?? null, bienSo: g.bienSo ?? null, maLoai: g.maLoai ?? null }
        if (!khoa) throw new LoiHc(422, 'Giấy bổ sung thiếu thông tin nhận diện (số giấy, hoặc biển số + ngày cấp)')
        const { ds } = await docDsHienHanh(tx, true)
        if (ds && (await dongTheoKhoa(tx, ds.lanId, hc.loai, 'BO_SUNG', khoa)).length) {
          throw new LoiHc(409, hc.loai === 'GPKD'
            ? 'QLVT đã có GPKD cùng số giấy trong lần đang công bố: dùng "Sửa" trên giấy đó thay vì bổ sung'
            : 'QLVT đã có giấy này trong lần đang công bố: dùng "Sửa" trên giấy đó thay vì bổ sung')
        }
      } else {
        const { ds } = await docDsHienHanh(tx, true)
        if (!ds || ds.lanId !== hc.lanId) throw new LoiHc(409, 'Danh sách đang công bố đã đổi: tải lại trang rồi làm lại')
        const d = (await tx.$queryRaw<(DongGoc & { khoa: string | null })[]>`
          select ${COT_GOC}, public.qlvt_khoa_giay(g.loai, g."maLoai", g."soGiay", g."bienSo", g.mst, g."ngayCap") as khoa
          from qlvt_ds_giay g where g."lanDongBoId" = ${hc.lanId}::bigint and g.loai = ${hc.loai} and g.stt = ${hc.stt}`)[0]
        if (!d) throw new LoiHc(404, 'Không có giấy này trong lần đang công bố')
        if (!d.khoa) throw new LoiHc(422, 'Giấy thiếu thông tin nhận diện (số giấy, hoặc biển số + ngày cấp): không hiệu chỉnh theo khoá được')
        khoa = d.khoa
        hienThi = { soGiay: d.soGiay, bienSo: d.bienSo, maLoai: d.maLoai }
        // khoá khớp nhiều giấy KHÁC nhau → hiệu chỉnh theo khoá sẽ không áp được (Codex VT-08 #2): từ chối ngay
        const cung = await dongTheoKhoa(tx, hc.lanId!, hc.loai, hc.kieu, khoa)
        if (hc.kieu !== 'GHI_CHU' && !giongHetNhau(cung)) {
          throw new LoiHc(422, `Khoá nhận diện của giấy này khớp ${cung.length} giấy khác nhau trên QLVT: không hiệu chỉnh theo khoá được (chỉ ghi chú)`)
        }
        if (hc.kieu === 'SUA') {
          truong = dungTruongSua(d, hc.moi ?? {})
          if (!Object.keys(truong).length) throw new LoiHc(422, 'Giá trị mới trùng giá trị QLVT: không có gì để sửa')
          const ln = loiThuTuNgay(truong, d)
          if (ln) throw new LoiHc(422, ln)
        }
        if (hc.kieu === 'LOAI' && hc.loaiBanSao && cung.length < 2) {
          throw new LoiHc(422, 'Giấy này không có bản sao cùng khoá: chọn "loại giấy" thay vì "loại bản sao"')
        }
      }
      const r = await tx.$queryRaw<{ id: string }[]>`
        insert into qlvt_hc_giay (kieu, loai, khoa, "soGiay", "bienSo", "maLoai", truong, giay, "loaiBanSao", "lyDoMa", "lyDo", "canCu", "taoBoi")
        values (${hc.kieu}, ${hc.loai}, ${khoa}, ${hienThi.soGiay}, ${hienThi.bienSo}, ${hienThi.maLoai},
          ${truong ? JSON.stringify(truong) : null}::jsonb, ${hc.giay ? JSON.stringify(hc.giay) : null}::jsonb,
          ${hc.loaiBanSao}, ${hc.lyDoMa}, ${hc.lyDo}, ${hc.canCu}, ${u.id})
        returning id::text`
      return { id: r[0].id }
    })
  } catch (e) {
    throw dichLoi(e)
  }
}

type DongHc = {
  id: string; kieu: KieuHc; loai: LoaiGiay; khoa: string; soGiay: string | null; bienSo: string | null; maLoai: string | null
  truong: TruongHc | null; giay: Record<string, string | null> | null; gocQlvt: Record<string, string | null> | null
  loaiBanSao: boolean; lyDoMa: LyDoMa; lyDo: string; canCu: string | null; trangThaiLuu: 'HIEU_LUC' | 'DA_DONG'; lyDoDong: string | null
  phienBan: number; taoBoi: string; taoLuc: string; suaBoi: string | null; suaLuc: string | null; dongBoi: string | null; dongLuc: string | null
}

const COT_HC = Prisma.sql`h.id::text, h.kieu, h.loai, h.khoa, h."soGiay", h."bienSo", h."maLoai", h.truong, h.giay, h."gocQlvt",
  h."loaiBanSao", h."lyDoMa", h."lyDo", h."canCu", h."trangThai" as "trangThaiLuu", h."lyDoDong", h."phienBan",
  ut.name as "taoBoi", qlvt_iso(h."taoLuc") as "taoLuc", us.name as "suaBoi", qlvt_iso(h."suaLuc") as "suaLuc",
  ud.name as "dongBoi", qlvt_iso(h."dongLuc") as "dongLuc"`
const JOIN_NGUOI = Prisma.sql`left join users ut on ut.id = h."taoBoi" left join users us on us.id = h."suaBoi" left join users ud on ud.id = h."dongBoi"`

/** Cập nhật một hiệu chỉnh còn hiệu lực theo khoá lạc quan (phienBan); người khác vừa sửa → 409. */
export async function capNhatHc(u: CurrentUser, id: string, phienBan: number, tt: ThaoTacHc): Promise<{ phienBan: number }> {
  try {
    return await db.$transaction(async (tx) => {
      const h = (await tx.$queryRaw<DongHc[]>`select ${COT_HC} from qlvt_hc_giay h ${JOIN_NGUOI} where h.id = ${id}::bigint for update of h`)[0]
      if (!h) throw new LoiHc(404, 'Không có hiệu chỉnh này')
      if (h.trangThaiLuu !== 'HIEU_LUC') throw new LoiHc(409, 'Hiệu chỉnh đã đóng')
      if (h.phienBan !== phienBan) throw new LoiHc(409, 'Người khác vừa sửa hiệu chỉnh này: tải lại để xem bản mới')
      const { ds } = await docDsHienHanh(tx, true)
      const khop = ds ? await dongTheoKhoa(tx, ds.lanId, h.loai, h.kieu, h.khoa) : []
      await tx.$executeRaw`select set_config('qlvt.hanh_dong', ${tt.thaoTac}, true)`

      if (tt.thaoTac === 'DONG') {
        await tx.$executeRaw`
          update qlvt_hc_giay set "trangThai" = 'DA_DONG', "dongBoi" = ${u.id}, "dongLuc" = now(), "lyDoDong" = ${tt.lyDoDong},
            "phienBan" = "phienBan" + 1
          where id = ${id}::bigint and "phienBan" = ${phienBan}`
        return { phienBan: phienBan + 1 }
      }
      if (tt.thaoTac === 'GIU_CUA_TOI') {
        // khoá đang khớp nhiều giấy khác nhau → không có "giá trị QLVT hiện tại" duy nhất để ghi mốc (Codex VT-08 vòng 2 #4)
        if (trangThaiHc(h, khop).trangThai === 'MO_HO') throw new LoiHc(409, 'Giấy đang khớp nhiều giấy khác nhau trên QLVT: đóng hiệu chỉnh hoặc chờ QLVT sửa')
        const m = mocGiuCuaToi(h, khop[0])
        if (!m) throw new LoiHc(409, 'Hiệu chỉnh không ở trạng thái xung đột: không cần "giữ của tôi"')
        await tx.$executeRaw`
          update qlvt_hc_giay set truong = coalesce(${m.truong ? JSON.stringify(m.truong) : null}::jsonb, truong),
            "gocQlvt" = coalesce(${m.gocQlvt ? JSON.stringify(m.gocQlvt) : null}::jsonb, "gocQlvt"),
            "suaBoi" = ${u.id}, "phienBan" = "phienBan" + 1
          where id = ${id}::bigint and "phienBan" = ${phienBan}`
        return { phienBan: phienBan + 1 }
      }
      // SUA_LAI
      const loi: string[] = []
      let truong = h.truong
      let giay = h.giay
      if (tt.moi !== undefined) {
        if (h.kieu !== 'SUA') throw new LoiHc(422, 'Chỉ hiệu chỉnh "Sửa thông tin" mới có giá trị mới')
        // Vá từng trường (trường không gửi giữ nguyên — Codex VT-08 #10). Trường gửi lại đúng giá trị đang sửa: bỏ qua (giữ goc,
        // không âm thầm "chấp nhận" xung đột). Trường đổi giá trị: goc = giá trị QLVT HIỆN TẠI (lãnh đạo đang xem nó khi sửa);
        // trùng giá trị QLVT hiện tại → bỏ trường đó.
        const motGiay = khop.length > 0 && giongHetNhau(khop)
        const t: TruongHc = structuredClone(h.truong ?? {})
        for (const f of TRUONG_SUA) {
          const v = tt.moi[f]
          if (v === undefined || t[f]?.moi === v) continue
          const goc = motGiay ? giaTriSo(khop[0][f]) : (t[f]?.goc ?? null)
          if (goc === v) delete t[f]
          else t[f] = { goc, moi: v }
        }
        if (!Object.keys(t).length) throw new LoiHc(422, 'Không còn trường nào khác QLVT: đóng hiệu chỉnh thay vì sửa')
        if (motGiay) {
          const ln = loiThuTuNgay(t, khop[0])
          if (ln) throw new LoiHc(422, ln)
        }
        truong = t
      }
      if (tt.giay !== undefined) {
        if (h.kieu !== 'BO_SUNG') throw new LoiHc(422, 'Chỉ hiệu chỉnh "Bổ sung" mới có thông tin giấy')
        const g = kiemGiayBoSung(loi, h.loai, tt.giay)
        if (loi.length) throw new LoiHc(422, loi.slice(0, 5).join('; '))
        const k = (await tx.$queryRaw<{ k: string | null }[]>`
          select public.qlvt_khoa_giay(${h.loai}, ${g.maLoai ?? null}, ${g.soGiay ?? null}, ${g.bienSo ?? null}, null, ${g.ngayCap ?? null}::date) as k`)[0]?.k
        if (k !== h.khoa) throw new LoiHc(422, 'Đổi số giấy / biển số / loại / ngày cấp làm đổi giấy: đóng bản này và bổ sung bản mới')
        giay = g as Record<string, string | null>
      }
      if (tt.lyDoMa !== undefined && !(LY_DO_THEO_KIEU[h.kieu] as readonly string[]).includes(tt.lyDoMa)) {
        throw new LoiHc(422, 'Lý do không hợp với kiểu hiệu chỉnh')
      }
      await tx.$executeRaw`
        update qlvt_hc_giay set truong = ${truong ? JSON.stringify(truong) : null}::jsonb, giay = ${giay ? JSON.stringify(giay) : null}::jsonb,
          "lyDo" = coalesce(${tt.lyDo ?? null}, "lyDo"), "lyDoMa" = coalesce(${tt.lyDoMa ?? null}, "lyDoMa"),
          "canCu" = case when ${tt.canCu !== undefined} then ${tt.canCu ?? null} else "canCu" end,
          "suaBoi" = ${u.id}, "phienBan" = "phienBan" + 1
        where id = ${id}::bigint and "phienBan" = ${phienBan}`
      return { phienBan: phienBan + 1 }
    })
  } catch (e) {
    throw dichLoi(e)
  }
}

export type HcHienThi = DongHc & KetQuaTrangThai & { qlvt: DongGoc | null; trangThaiHienThi: TrangThaiHc | 'DA_DONG' }

/**
 * Danh sách hiệu chỉnh kèm trạng thái so với LẦN ĐANG CÔNG BỐ (tính động). Hiệu lực: mọi bản (xung đột lên đầu);
 * đã đóng: 200 bản mới nhất.
 */
export async function docHieuChinh(opt: { dong?: boolean; loai?: LoaiGiay | null; khoa?: string | null } = {}): Promise<{ lanId: string | null; ds: HcHienThi[] }> {
  const { ds: dsCb } = await docDsHienHanh()
  const lanId = dsCb?.lanId ?? null
  const trangThai = opt.dong ? 'DA_DONG' : 'HIEU_LUC'
  const h = await db.$queryRaw<DongHc[]>`
    select ${COT_HC} from qlvt_hc_giay h ${JOIN_NGUOI}
    where h."trangThai" = ${trangThai} and (${opt.loai ?? null}::text is null or h.loai = ${opt.loai ?? null})
      and (${opt.khoa ?? null}::text is null or h.khoa = ${opt.khoa ?? null})
    order by h.id desc limit ${opt.dong ? 200 : 50_000}`
  const theoKhoa = new Map<string, DongGoc[]>()
  const theoKhoaBs = new Map<string, DongGoc[]>() // GPKD bổ sung tay: theo số giấy
  if (lanId && h.length) {
    const loaiCo = [...new Set(h.map((x) => x.loai))]
    const khoaCo = [...new Set(h.map((x) => x.khoa))]
    const g = await db.$queryRaw<(DongGoc & { loai: string; khoa: string; khoaBs: string })[]>`
      select * from (
        select y.*, case when y.loai = 'GPKD' then split_part(y.khoa, '|M', 1) || '|M' else y.khoa end as "khoaBs" from (
          select g.loai, ${COT_GOC}, ${KHOA_G} as khoa
          from qlvt_ds_giay g where g."lanDongBoId" = ${lanId}::bigint and g.loai = any(${loaiCo}::text[])) y) x
      where x.khoa = any(${khoaCo}::text[]) or x."khoaBs" = any(${khoaCo}::text[]) order by x.stt`
    const them = (m: Map<string, DongGoc[]>, k: string, d: DongGoc) => { const a = m.get(k) ?? []; a.push(d); m.set(k, a) }
    for (const d of g) {
      them(theoKhoa, d.loai + '\u0001' + d.khoa, d)
      if (d.loai === 'GPKD') them(theoKhoaBs, d.khoaBs, d)
    }
  }
  const ra: HcHienThi[] = h.map((x) => {
    const khop = !lanId ? [] : x.loai === 'GPKD' && x.kieu === 'BO_SUNG'
      ? theoKhoaBs.get(x.khoa) ?? []
      : theoKhoa.get(x.loai + '\u0001' + x.khoa) ?? []
    const t = lanId ? trangThaiHc(x, khop) : { trangThai: 'DANG_AP' as TrangThaiHc, moHo: false, truongXungDot: [] }
    return { ...x, ...t, qlvt: khop[0] ?? null, trangThaiHienThi: x.trangThaiLuu === 'DA_DONG' ? 'DA_DONG' : t.trangThai }
  })
  const UU_TIEN: Record<string, number> = Object.fromEntries([...THU_TU_TRANG_THAI, 'DA_DONG'].map((k, i) => [k, i]))
  ra.sort((a, b) => (UU_TIEN[a.trangThaiHienThi] - UU_TIEN[b.trangThaiHienThi]) || Number(b.id) - Number(a.id))
  return { lanId, ds: ra }
}

/** Đếm hiệu chỉnh còn hiệu lực theo trạng thái (cho dashboard). */
export async function demHieuChinh(): Promise<Record<TrangThaiHc, number> & { tong: number }> {
  const { ds } = await docHieuChinh()
  const d = { DANG_AP: 0, DA_KHOP: 0, XUNG_DOT: 0, KHONG_TIM_THAY: 0, MO_HO: 0, tong: ds.length }
  for (const x of ds) d[x.trangThai]++
  return d
}

/** Nhật ký thay đổi của một hiệu chỉnh (mới nhất trước). */
export async function nhatKyHc(id: string) {
  return db.$queryRaw<{ luc: string; nguoi: string; hanhDong: string; truoc: unknown; sau: unknown }[]>`
    select qlvt_iso(n.luc) as luc, u.name as nguoi, n."hanhDong", n.truoc, n.sau
    from qlvt_vt08_nhat_ky n left join users u on u.id = n."userId"
    where n."doiTuong" = 'HC' and n."doiTuongId" = ${id}::bigint order by n.id desc limit 100`
}

export type MauHangLoat = { soGiay: string | null; bienSo: string | null; maLoai: string | null; tenDonVi: string | null; ngayHetHan: string | null; soDong: number }
export type KetQuaHangLoat = {
  /** số hiệu chỉnh LOAI thoả điều kiện (mỗi khoá một) */
  soKhoa: number
  /** md5 của tập khoá lượt này (tối đa GIOI_HAN_HANG_LOAT, theo thứ tự khoá) + số dòng mỗi khoá; gửi lại khi ghi */
  dauVan: string
  /** số dòng giấy sẽ ra khỏi thống kê (BAN_SAO: trừ dòng giữ lại); ghi thật: 0 (không tính) */
  soGiay: number
  /** khoá thoả điều kiện nhưng khớp nhiều giấy KHÁC nhau → bỏ qua (hiệu chỉnh theo khoá không áp được) */
  boQuaMoHo: number
  daLoai: number
  conLai: number
  /** xem trước: các giấy sẽ loại ở lượt này (tối đa GIOI_HAN_HANG_LOAT); ghi thật: rỗng */
  mau: MauHangLoat[]
}

/**
 * VT-08b: loại hàng loạt trên danh sách ĐÃ ÁP hiệu chỉnh của lần đang công bố — mỗi khoá nhận diện một hiệu chỉnh LOAI
 * (QUA_HAN: mọi dòng cùng khoá có ngày hết hạn < hetHanTruoc, lý do QUA_HAN; BAN_SAO: khoá có ≥ 2 dòng giống hệt nhau,
 * loaiBanSao, lý do TRUNG). Bỏ qua: giấy bổ sung tay, giấy thiếu khoá, khoá đã có LOAI hiệu lực, khoá khớp nhiều giấy khác
 * nhau (MO_HO). Ghi tối đa GIOI_HAN_HANG_LOAT mỗi lần, trong một giao dịch; trigger 063 kiểm quyền + ghi nhật ký từng dòng
 * (hành động LOAI_HANG_LOAT). Ghi thật phải kèm dauVan của bước xem trước; kiểm dấu vân tay và INSERT trong CÙNG một câu SQL
 * (một ảnh chụp) — tập đổi thì không ghi gì, trả 409 (Codex VT-08b #1).
 */
export async function loaiHangLoat(u: CurrentUser, yc: YeuCauHangLoat): Promise<KetQuaHangLoat> {
  try {
    return await db.$transaction(async (tx) => {
      const { ds } = await docDsHienHanh(tx, !yc.xemTruoc)
      if (!ds || ds.lanId !== yc.lanId) throw new LoiHc(409, 'Danh sách đang công bố đã đổi: tải lại trang rồi làm lại')
      const dieuKien = yc.kieu === 'QUA_HAN'
        ? Prisma.sql`bool_and(n."ngayHetHan" is not null and n."ngayHetHan" < ${yc.hetHanTruoc}::date)`
        : Prisma.sql`count(*) > 1`
      const ungVien = Prisma.sql`
        n as (${sqlNguon(yc.lanId, yc.loai, true)}),
        uv0 as (
          select n.khoa, n.nd, count(*)::int as so,
            (array_agg(n."soGiay" order by n.stt))[1] as "soGiay", (array_agg(n."bienSo" order by n.stt))[1] as "bienSo",
            (array_agg(n."maLoai" order by n.stt))[1] as "maLoai", (array_agg(n."tenDonVi" order by n.stt))[1] as "tenDonVi",
            to_char(max(n."ngayHetHan"), 'YYYY-MM-DD') as "ngayHetHan"
          from n
          where n.khoa is not null and n.nguon = 'QLVT' and not n."biLoai"
            and (${yc.ma}::text is null or n."maLoai" = ${yc.ma}::text)
            and not exists (select 1 from qlvt_hc_giay h where h.loai = ${yc.loai} and h.khoa = n.khoa and h.kieu = 'LOAI'
                            and h."trangThai" = 'HIEU_LUC')
          group by n.khoa, n.nd
          having ${dieuKien}
        ),
        uv as (select * from uv0 where nd = 1),
        lo as (select * from uv order by khoa limit ${GIOI_HAN_HANG_LOAT}),
        -- dấu vân tay: THAM SỐ lượt loại (kiểu, loại, mã, ngày, lần) + từng giấy đúng như người duyệt thấy (khoá, số dòng, số giấy,
        -- biển số, đơn vị, hết hạn) — Codex VT-08b vòng 2: chỉ khoá + số dòng thì đổi kiểu / đổi tên đơn vị vẫn khớp.
        -- Phân cách chr(9)/chr(10): khoá gồm [A-Z0-9|] (qlvt_chuan) + mã danh mục; trường chữ đổi tab/xuống dòng thành khoảng trắng.
        dv as (select md5(${[yc.kieu, yc.loai, yc.ma ?? '', yc.hetHanTruoc ?? '', yc.lanId].join(String.fromCharCode(9))}::text || chr(10) || coalesce(string_agg(
          concat_ws(chr(9), khoa, so, translate(coalesce("soGiay", ''), chr(9) || chr(10), '  '),
            translate(coalesce("bienSo", ''), chr(9) || chr(10), '  '), translate(coalesce("tenDonVi", ''), chr(9) || chr(10), '  '),
            coalesce("ngayHetHan", '')), chr(10) order by khoa), '')) as d from lo)`
      const banSao = yc.kieu === 'BAN_SAO'
      if (!yc.xemTruoc) {
        await tx.$executeRaw`select set_config('qlvt.hanh_dong', 'LOAI_HANG_LOAT', true)`
        const r = (await tx.$queryRaw<{ dauVan: string; soKhoa: number; n: number }[]>`
          with ${ungVien}, them as (
            insert into qlvt_hc_giay (kieu, loai, khoa, "soGiay", "bienSo", "maLoai", truong, giay, "loaiBanSao", "lyDoMa", "lyDo", "canCu", "taoBoi")
            select 'LOAI', ${yc.loai}, lo.khoa, lo."soGiay", lo."bienSo", lo."maLoai", null, null, ${banSao},
                   ${banSao ? 'TRUNG' : 'QUA_HAN'}, ${yc.lyDo}, ${yc.canCu}, ${u.id}
            from lo where (select d from dv) = ${yc.dauVan}
            on conflict (loai, khoa, kieu) where "trangThai" = 'HIEU_LUC' and kieu <> 'GHI_CHU' do nothing
            returning 1
          )
          select (select d from dv) as "dauVan", (select count(*)::int from uv) as "soKhoa", (select count(*)::int from them) as n`)[0]
        if (r.dauVan !== yc.dauVan) throw new LoiHc(409, 'Danh sách giấy thoả điều kiện đã đổi từ lúc xem trước: xem trước lại rồi mới loại')
        return { soKhoa: r.soKhoa, dauVan: r.dauVan, soGiay: 0, boQuaMoHo: 0, daLoai: r.n, conLai: Math.max(0, r.soKhoa - r.n), mau: [] }
      }
      const tk = (await tx.$queryRaw<{ soKhoa: number; soGiay: number; boQuaMoHo: number; dauVan: string }[]>`
        with ${ungVien}
        select (select count(*)::int from uv) as "soKhoa",
               (select coalesce(sum(${banSao ? Prisma.sql`so - 1` : Prisma.sql`so`}), 0)::int from uv) as "soGiay",
               (select count(*)::int from uv0 where nd > 1) as "boQuaMoHo",
               (select d from dv) as "dauVan"`)[0]
      // bước xem trước trả ĐỦ danh sách lượt này (cùng tập/thứ tự với lệnh ghi) để lãnh đạo xem toàn bộ trước khi loại (§4.5)
      const mau = await tx.$queryRaw<MauHangLoat[]>`
        with ${ungVien}
        select "soGiay", "bienSo", "maLoai", "tenDonVi", "ngayHetHan", so as "soDong" from lo order by khoa`
      return { ...tk, daLoai: 0, conLai: tk.soKhoa, mau }
      // xem trước = hai câu (đếm + danh sách) → REPEATABLE READ để cùng một ảnh chụp với dấu vân tay; ghi thật là MỘT câu nên
      // giữ READ COMMITTED (REPEATABLE READ + ON CONFLICT dễ lỗi tuần tự hoá khi hai lãnh đạo cùng loại).
    }, { timeout: 60_000, ...(yc.xemTruoc ? { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead } : {}) })
  } catch (e) {
    throw dichLoi(e)
  }
}
