import 'server-only'

/**
 * QV-10 bến xe: phía máy chủ (migration 067, SQL thô, không model Prisma). Thiết kế: docs/qlvt/QV10_THIET_KE_BEN_XE.md.
 * CSDL kiểm mọi ràng buộc (FK tổng hợp, chồng khoảng, cột bất biến, phiên bản báo cáo…) và ghi nhật ký qlvt_bx_nhat_ky;
 * tầng này: phân quyền theo phiên đăng nhập, đặt người sửa (qlvt.nguoi_sua) trong MỌI giao dịch ghi, dịch lỗi CSDL.
 *
 * Quyền (người dùng chốt 09/12/2026: QLVT sở hữu dữ liệu, QLKCHT chỉ đọc):
 *   - Xem: lãnh đạo Sở, quản trị, cán bộ Phòng QLVT, cán bộ Phòng QLKCHT.
 *   - Ghi (bến, mã, khai thác, QĐ, biên bản, cam kết, báo cáo, huỷ nhập sai): cán bộ Phòng QLVT hoặc quản trị.
 *     Lãnh đạo Sở và Phòng QLKCHT chỉ xem.
 *   - Tệp gốc (tepGoc): KHÔNG trả về giao diện; chưa có đường phục vụ tệp (Codex 067 #23 — làm sau, qua API kiểm quyền).
 * AI không có đường ghi nào vào các bảng này.
 */
import { db } from '@/lib/db'
import { Prisma } from '@/lib/generated/prisma'
import { laThanhVienPhong, type CurrentUser } from '@/lib/auth'
import { logAction } from '@/lib/audit'
import { PHONG_QLVT, loiTrigger } from '@/lib/qlvt/dong-bo-may-chu'
import { homNayVietNam } from '@/lib/form-thong-minh/ngay-lam-viec'
import {
  MAU_BC, trangThaiCamKet,
  type BenVao, type MaVao, type KhaiThacVao, type ChuTheVao, type QdVao, type HuyVao, type BienBanVao, type CamKetVao,
  type HoanThanhVao, type BaoCaoVao, type TinhTrang, type LoaiBen, type KieuQd, type TrangThaiCamKet, type NgayISO,
} from '@/lib/qlvt/ben-xe'

export const PHIEN_BAN_067 = '067_v2'
export const PHONG_QLKCHT = 'PHONG_QLKCHT'
const BANG_067 = ['qlvt_bx_chu_the', 'qlvt_bx_ben', 'qlvt_bx_ma', 'qlvt_bx_khai_thac', 'qlvt_bx_qd', 'qlvt_bx_tieu_chi',
  'qlvt_bx_chuyen_tiep', 'qlvt_bx_bien_ban', 'qlvt_bx_bb_tieu_chi', 'qlvt_bx_bb_nhom', 'qlvt_bx_cam_ket', 'qlvt_bx_chi_tieu',
  'qlvt_bx_bc', 'qlvt_bx_bc_dong', 'qlvt_bx_nhat_ky']
/** Trung tâm trực thuộc Sở được chọn làm đơn vị khai thác (Codex 067 #12: không cho chọn phòng ban). */
const MA_TRUNG_TAM_BEN_XE = ['TT_BEN_XE_BAC', 'TT_BEN_XE_NAM']
export const QUY_CHUAN_MAC_DINH = 'QCVN45_2024'

export async function daCai067(): Promise<boolean> {
  const r = await db.$queryRaw<{ n: number; coHam: boolean }[]>`
    select (select count(*)::int from unnest(${BANG_067}::text[]) b where to_regclass('public.' || b) is not null) as n,
           to_regprocedure('public.qlvt_067_phien_ban()') is not null as "coHam"`
  if (r[0]?.n !== BANG_067.length || !r[0].coHam) return false
  const v = await db.$queryRaw<{ v: string }[]>`select public.qlvt_067_phien_ban() as v`
  return v[0]?.v === PHIEN_BAN_067
}

// ── Quyền ────────────────────────────────────────────────────────────────────────────────────────────────────
const laQuanTri = (u: CurrentUser) => u.role?.name === 'admin'

async function thuocPhongQlvt(u: CurrentUser): Promise<boolean> {
  if (!u.toChucId) return false
  const tc = await db.toChuc.findUnique({ where: { id: u.toChucId }, select: { ma: true } })
  return tc?.ma === PHONG_QLVT
}

/** Tài khoản xã/phường (wardId) không xem, kể cả khi lỡ gắn kèm phòng ban (Codex QV-10 API #7); quản trị luôn xem. */
export async function coTheXemBenXe(u: CurrentUser): Promise<boolean> {
  if (!u.isActive) return false
  if (u.wardId && !laQuanTri(u)) return false
  return laThanhVienPhong(u, PHONG_QLVT, PHONG_QLKCHT)
}

export async function coTheGhiBenXe(u: CurrentUser): Promise<boolean> {
  if (!u.isActive || u.wardId) return false
  return laQuanTri(u) || thuocPhongQlvt(u)
}

// ── Lỗi, giao dịch ──────────────────────────────────────────────────────────────────────────────────────────
export class LoiBx extends Error {
  status: number
  constructor(status: number, msg: string) { super(msg); this.status = status }
}

const TEN_RANG_BUOC: Record<string, string> = {
  qlvt_bxq_trung_uq: 'Đã có văn bản cùng cơ quan, số và ngày ký',
  qlvt_bxct_tochuc_uq: 'Trung tâm này đã có trong danh sách đơn vị khai thác',
  qlvt_bxct_mst_uq: 'Mã số thuế này đã có trong danh sách đơn vị khai thác',
  qlvt_bxbd_uq: 'Chỉ tiêu này đã nhập cho bến này trong báo cáo',
  qlvt_bxbc_pb_uq: 'Phiên bản báo cáo vừa được người khác tạo: tải lại trang',
  qlvt_bx_bb_tieu_chi_pkey: 'Tiêu chí nhập hai lần trong biên bản',
}

function maLoi(e: unknown): string {
  const o = (e ?? {}) as { code?: unknown; message?: unknown; meta?: { code?: unknown } }
  const s = String(o.message ?? '')
  return String(o.meta?.code ?? '') || (/\b(40P01|40001|23505|23503|23514|P0001)\b/.exec(s)?.[1] ?? '') || String(o.code ?? '')
}

function dichLoi(e: unknown): LoiBx {
  if (e instanceof LoiBx) return e
  const t = loiTrigger(e)
  if (t) return new LoiBx(409, t)
  const s = String((e as { message?: unknown })?.message ?? '')
  for (const [k, v] of Object.entries(TEN_RANG_BUOC)) if (s.includes(k)) return new LoiBx(409, v)
  const ma = maLoi(e)
  if (ma === '23505') return new LoiBx(409, 'Dữ liệu trùng với bản ghi đã có')
  if (ma === '23503') return new LoiBx(409, 'Dữ liệu tham chiếu không tồn tại hoặc không cùng bến')
  if (ma === '23514') return new LoiBx(422, 'Dữ liệu vi phạm ràng buộc của CSDL (kiểm tra lại các trường)')
  console.error('[qlvt/ben-xe] lỗi ghi (đã hoàn tác)', ma || (e as { name?: unknown })?.name || 'không rõ')
  return new LoiBx(500, 'Lỗi máy chủ; dữ liệu giữ nguyên')
}

type Tx = Prisma.TransactionClient

/** Giao dịch ghi: đặt người sửa cho nhật ký CSDL trước mọi câu lệnh; thử lại khi deadlock/xung đột tuần tự (≤ 3 lần). */
async function giaoDich<T>(u: CurrentUser, fn: (tx: Tx) => Promise<T>): Promise<T> {
  for (let lan = 1; ; lan++) {
    try {
      return await db.$transaction(async (tx) => {
        await tx.$queryRaw`select set_config('qlvt.nguoi_sua', ${u.id}, true)`
        return fn(tx)
      }, { timeout: 20000 })
    } catch (e) {
      const ma = maLoi(e)
      if ((ma === '40P01' || ma === '40001') && lan < 3) continue
      throw dichLoi(e)
    }
  }
}

async function ghiNhatKy(u: CurrentUser, action: string, targetId: string, detail: string) {
  await logAction({ userId: u.id, action, module: 'qlvt/ben-xe', targetId, targetType: 'qlvt_bx', detail })
}

async function benTonTai(tx: Tx, benId: string): Promise<LoaiBen> {
  const r = await tx.$queryRaw<{ loaiBen: LoaiBen }[]>`
    select "loaiBen" from qlvt_bx_ben where id = ${benId}::bigint and not "daHuy" for update`
  if (!r[0]) throw new LoiBx(404, 'Không có bến này (hoặc đã huỷ)')
  return r[0].loaiBen
}

// ── Đọc ─────────────────────────────────────────────────────────────────────────────────────────────────────
/** Loại của bến chưa huỷ (để kiểm kiểu QĐ trước khi ghi); không có → null. */
export async function loaiCuaBen(benId: string): Promise<LoaiBen | null> {
  const r = await db.$queryRaw<{ loaiBen: LoaiBen }[]>`select "loaiBen" from qlvt_bx_ben where id = ${benId}::bigint and not "daHuy"`
  return r[0]?.loaiBen ?? null
}

export type BenTom = {
  id: string; loaiBen: LoaiBen; ten: string; diaChiGoc: string | null; xa: string | null; ma: string | null
  donViKhaiThac: string | null; tinhTrang: TinhTrang; qdId: string | null; soQd: string | null; ngayHieuLuc: NgayISO | null
  loaiQuyChuan: number | null; ngaySapToi: NgayISO | null; camKetMo: number; camKetQuaHan: number
}

export async function dsBen(ngay: NgayISO = homNayVietNam()): Promise<BenTom[]> {
  return db.$queryRaw<BenTom[]>`
    select b.id::text id, b."loaiBen", b.ten, b."diaChiGoc", a.name xa,
           (select m.ma from qlvt_bx_ma m where m."benId" = b.id and not m."daHuy" and m."tuNgay" <= ${ngay}::date
              and (m."denNgay" is null or m."denNgay" >= ${ngay}::date) limit 1) ma,
           (select coalesce(tc.ten, c.ten) from qlvt_bx_khai_thac k join qlvt_bx_chu_the c on c.id = k."chuTheId"
              left join to_chuc tc on tc.id = c."toChucId"
              where k."benId" = b.id and not k."daHuy" and k."tuNgay" <= ${ngay}::date
                and (k."denNgay" is null or k."denNgay" >= ${ngay}::date) limit 1) "donViKhaiThac",
           t."tinhTrang", t."qdId"::text "qdId", q."soQd", to_char(t."ngayHieuLuc",'YYYY-MM-DD') "ngayHieuLuc",
           q."loaiBenQuyChuan"::int "loaiQuyChuan", to_char(t."ngaySapToi",'YYYY-MM-DD') "ngaySapToi",
           (select count(*)::int from qlvt_bx_cam_ket ck where ck."benId" = b.id and not ck."daHuy" and ck."ngayHoanThanh" is null) "camKetMo",
           (select count(*)::int from qlvt_bx_cam_ket ck where ck."benId" = b.id and not ck."daHuy" and ck."ngayHoanThanh" is null
              and ck."hanChot" < ${ngay}::date) "camKetQuaHan"
    from qlvt_bx_ben b
    join qlvt_bx_tinh_trang(${ngay}::date) t on t."benId" = b.id
    left join qlvt_bx_qd q on q.id = t."qdId"
    left join administrative_units a on a.id = b."xaId"
    where not b."daHuy"
    order by b."loaiBen", b.ten
    limit 1000`
}

export type ChuThe = { id: string; ten: string; mst: string | null; laTrungTam: boolean }
export async function dsChuThe(): Promise<ChuThe[]> {
  return db.$queryRaw<ChuThe[]>`
    select c.id::text id, coalesce(tc.ten, c.ten) ten, c.mst, c."toChucId" is not null "laTrungTam"
    from qlvt_bx_chu_the c left join to_chuc tc on tc.id = c."toChucId"
    order by "laTrungTam" desc, ten`
}

/** Trung tâm bến xe trực thuộc Sở chưa có trong danh sách chủ thể. */
export async function dsTrungTamChuaCo(): Promise<{ id: string; ten: string }[]> {
  return db.$queryRaw<{ id: string; ten: string }[]>`
    select tc.id, tc.ten from to_chuc tc
    where tc.ma = any(${MA_TRUNG_TAM_BEN_XE}::text[]) and tc."isActive"
      and not exists (select 1 from qlvt_bx_chu_the c where c."toChucId" = tc.id)
    order by tc.ten`
}

export async function dsXa(): Promise<{ id: string; ten: string }[]> {
  return db.$queryRaw<{ id: string; ten: string }[]>`
    select id, name ten from administrative_units where type::text = 'PHUONG_XA' and "isActive" order by name`
}

export type TieuChi = { ma: number; ten: string; donVi: string | null; muc: (number | null)[]; yeuCau: string | null }
export async function dsTieuChi(quyChuan = QUY_CHUAN_MAC_DINH): Promise<TieuChi[]> {
  const r = await db.$queryRaw<(Omit<TieuChi, 'muc'> & { m1: number | null; m2: number | null; m3: number | null; m4: number | null; m5: number | null; m6: number | null })[]>`
    select ma::int ma, ten, "donVi", muc1::float8 m1, muc2::float8 m2, muc3::float8 m3, muc4::float8 m4, muc5::float8 m5, muc6::float8 m6, "yeuCau"
    from qlvt_bx_tieu_chi where "quyChuan" = ${quyChuan} order by ma`
  return r.map(({ m1, m2, m3, m4, m5, m6, ...x }) => ({ ...x, muc: [m1, m2, m3, m4, m5, m6] }))
}

export type ChiTieu = { ma: string; loaiBen: LoaiBen; stt: number; ten: string; donVi: string | null; ngoaiMau: boolean }
export async function dsChiTieu(): Promise<ChiTieu[]> {
  return db.$queryRaw<ChiTieu[]>`
    select ma, "loaiBen", stt::int stt, ten, "donVi", "ngoaiMau" from qlvt_bx_chi_tieu where mau = ${MAU_BC} order by "loaiBen" desc, stt`
}

export type Ma = { id: string; ma: string; tuNgay: NgayISO; denNgay: NgayISO | null; nguon: string; daHuy: boolean; lyDoHuy: string | null }
export type KhaiThac = { id: string; chuTheId: string; donVi: string; tuNgay: NgayISO; denNgay: NgayISO | null; nguon: string; daHuy: boolean; lyDoHuy: string | null }
export type Qd = {
  id: string; kieu: KieuQd; coQuanBanHanh: string; soQd: string; ngayKy: NgayISO; ngayHieuLuc: NgayISO; ngayHetHieuLuc: NgayISO | null
  canCuHetHieuLuc: string | null; donViKhaiThac: string | null; tenDonViTrongQd: string | null; diaChiTrongQd: string | null
  maBenTrongQd: string | null; loaiBenQuyChuan: number | null; dienTichTong: number | null; dtBaiDoCho: number | null
  dtBaiDoKhac: number | null; dtPhongCho: number | null; thayTheQdId: string | null; thayTheSo: string | null; biThayBoi: string | null
  kenhTiepNhan: string | null; maHoSoDvc: string | null; ngayTiepNhan: NgayISO | null; ngayGuiCuc: NgayISO | null
  ngayDangWeb: NgayISO | null; ghiChu: string | null; coTepGoc: boolean; daHuy: boolean; lyDoHuy: string | null
}
export type BienBan = {
  id: string; quyChuan: string; ngayKiemTra: NgayISO; qdThanhLapDoan: string | null; ngayQdThanhLap: NgayISO | null
  loaiDeNghi: number | null; ketLuanLoai: number | null; ketLuan: string | null; qdId: string | null; soQd: string | null
  goiYLoai: number | null; daHuy: boolean; lyDoHuy: string | null
  tieuChi: { maTieuChi: number; mucGhiTrenBb: string | null; thucTeSo: number | null; thucTeChu: string | null; danhGia: string | null }[]
  nhom: { stt: number; ten: string; nhanXet: string | null }[]
}
export type CamKet = {
  id: string; bienBanId: string | null; noiDung: string; soVanBan: string | null; ngayVanBan: NgayISO | null; hanChot: NgayISO
  canCuHan: string; ngayHoanThanh: NgayISO | null; minhChungHoanThanh: string | null; daHuy: boolean; lyDoHuy: string | null
  trangThai: TrangThaiCamKet | null
}
export type ChuyenTiep = { ma: string; noiDung: string; hanChot: NgayISO; canCu: string; maTieuChi: number | null }
export type DongBcBen = { ky: NgayISO; phienBan: number; maChiTieu: string; giaTri: number }
export type ChiTietBen = {
  ben: { id: string; loaiBen: LoaiBen; ten: string; diaChiGoc: string | null; xaId: string | null; xa: string | null; ghiChu: string | null }
  tinhTrang: { tinhTrang: TinhTrang; qdId: string | null; ngayHieuLuc: NgayISO | null; qdSapToiId: string | null; ngaySapToi: NgayISO | null }
  ma: Ma[]; khaiThac: KhaiThac[]; qd: Qd[]; bienBan: BienBan[]; camKet: CamKet[]
  /** Mốc chuyển tiếp QCVN 45 áp cho bến (có QĐ công bố chưa huỷ ký trước mốc); null = chưa đủ dữ liệu QĐ để kết luận. */
  chuyenTiep: ChuyenTiep[] | null
  baoCao: DongBcBen[]
}

export async function chiTietBen(id: string, ngay: NgayISO = homNayVietNam()): Promise<ChiTietBen | null> {
  const ben = (await db.$queryRaw<ChiTietBen['ben'][]>`
    select b.id::text id, b."loaiBen", b.ten, b."diaChiGoc", b."xaId", a.name xa, b."ghiChu"
    from qlvt_bx_ben b left join administrative_units a on a.id = b."xaId" where b.id = ${id}::bigint and not b."daHuy"`)[0]
  if (!ben) return null
  const [tt, ma, kt, qd, bb, tc, nh, ck, ct, bc] = await Promise.all([
    db.$queryRaw<ChiTietBen['tinhTrang'][]>`
      select "tinhTrang", "qdId"::text "qdId", to_char("ngayHieuLuc",'YYYY-MM-DD') "ngayHieuLuc", "qdSapToiId"::text "qdSapToiId",
             to_char("ngaySapToi",'YYYY-MM-DD') "ngaySapToi"
      from qlvt_bx_tinh_trang(${ngay}::date) where "benId" = ${id}::bigint`,
    db.$queryRaw<Ma[]>`
      select id::text id, ma, to_char("tuNgay",'YYYY-MM-DD') "tuNgay", to_char("denNgay",'YYYY-MM-DD') "denNgay", nguon, "daHuy", "lyDoHuy"
      from qlvt_bx_ma where "benId" = ${id}::bigint order by "daHuy", "tuNgay" desc`,
    db.$queryRaw<KhaiThac[]>`
      select k.id::text id, k."chuTheId"::text "chuTheId", coalesce(tc.ten, c.ten) "donVi", to_char(k."tuNgay",'YYYY-MM-DD') "tuNgay",
             to_char(k."denNgay",'YYYY-MM-DD') "denNgay", k.nguon, k."daHuy", k."lyDoHuy"
      from qlvt_bx_khai_thac k join qlvt_bx_chu_the c on c.id = k."chuTheId" left join to_chuc tc on tc.id = c."toChucId"
      where k."benId" = ${id}::bigint order by k."daHuy", k."tuNgay" desc`,
    db.$queryRaw<Qd[]>`
      select q.id::text id, q.kieu, q."coQuanBanHanh", q."soQd", to_char(q."ngayKy",'YYYY-MM-DD') "ngayKy",
             to_char(q."ngayHieuLuc",'YYYY-MM-DD') "ngayHieuLuc", to_char(q."ngayHetHieuLuc",'YYYY-MM-DD') "ngayHetHieuLuc",
             q."canCuHetHieuLuc", coalesce(tc.ten, c.ten) "donViKhaiThac", q."tenDonViTrongQd", q."diaChiTrongQd", q."maBenTrongQd",
             q."loaiBenQuyChuan"::int "loaiBenQuyChuan", q."dienTichTong"::float8 "dienTichTong", q."dtBaiDoCho"::float8 "dtBaiDoCho",
             q."dtBaiDoKhac"::float8 "dtBaiDoKhac", q."dtPhongCho"::float8 "dtPhongCho", q."thayTheQdId"::text "thayTheQdId",
             tt."soQd" "thayTheSo",
             (select string_agg(x."soQd", ', ' order by x."ngayHieuLuc") from qlvt_bx_qd x where x."thayTheQdId" = q.id and not x."daHuy") "biThayBoi",
             q."kenhTiepNhan", q."maHoSoDvc", to_char(q."ngayTiepNhan",'YYYY-MM-DD') "ngayTiepNhan",
             to_char(q."ngayGuiCuc",'YYYY-MM-DD') "ngayGuiCuc", to_char(q."ngayDangWeb",'YYYY-MM-DD') "ngayDangWeb", q."ghiChu",
             q."tepGoc" is not null "coTepGoc", q."daHuy", q."lyDoHuy"
      from qlvt_bx_qd q left join qlvt_bx_chu_the c on c.id = q."chuTheId" left join to_chuc tc on tc.id = c."toChucId"
      left join qlvt_bx_qd tt on tt.id = q."thayTheQdId"
      where q."benId" = ${id}::bigint order by q."daHuy", q."ngayHieuLuc" desc, q.id desc`,
    db.$queryRaw<(Omit<BienBan, 'tieuChi' | 'nhom'>)[]>`
      select bb.id::text id, bb."quyChuan", to_char(bb."ngayKiemTra",'YYYY-MM-DD') "ngayKiemTra", bb."qdThanhLapDoan",
             to_char(bb."ngayQdThanhLap",'YYYY-MM-DD') "ngayQdThanhLap", bb."loaiDeNghi"::int "loaiDeNghi", bb."ketLuanLoai"::int "ketLuanLoai",
             bb."ketLuan", bb."qdId"::text "qdId", q."soQd",
             public.qlvt_bx_goi_y_loai(bb."quyChuan",
               (select x."thucTeSo" from qlvt_bx_bb_tieu_chi x where x."bienBanId" = bb.id and x."maTieuChi" = 1 and not x."daHuy"),
               (select x."thucTeSo" from qlvt_bx_bb_tieu_chi x where x."bienBanId" = bb.id and x."maTieuChi" = 2 and not x."daHuy"),
               (select x."thucTeSo" from qlvt_bx_bb_tieu_chi x where x."bienBanId" = bb.id and x."maTieuChi" = 3 and not x."daHuy"),
               (select x."thucTeSo" from qlvt_bx_bb_tieu_chi x where x."bienBanId" = bb.id and x."maTieuChi" = 4 and not x."daHuy"),
               (select x."thucTeSo" from qlvt_bx_bb_tieu_chi x where x."bienBanId" = bb.id and x."maTieuChi" = 5 and not x."daHuy"),
               (select x."thucTeSo" from qlvt_bx_bb_tieu_chi x where x."bienBanId" = bb.id and x."maTieuChi" = 6 and not x."daHuy"))::int "goiYLoai",
             bb."daHuy", bb."lyDoHuy"
      from qlvt_bx_bien_ban bb left join qlvt_bx_qd q on q.id = bb."qdId"
      where bb."benId" = ${id}::bigint order by bb."daHuy", bb."ngayKiemTra" desc`,
    db.$queryRaw<(BienBan['tieuChi'][number] & { bienBanId: string })[]>`
      select x."bienBanId"::text "bienBanId", x."maTieuChi"::int "maTieuChi", x."mucGhiTrenBb", x."thucTeSo"::float8 "thucTeSo", x."thucTeChu", x."danhGia"
      from qlvt_bx_bb_tieu_chi x join qlvt_bx_bien_ban bb on bb.id = x."bienBanId"
      where bb."benId" = ${id}::bigint and not x."daHuy" order by x."maTieuChi"`,
    db.$queryRaw<(BienBan['nhom'][number] & { bienBanId: string })[]>`
      select x."bienBanId"::text "bienBanId", x.stt::int stt, x.ten, x."nhanXet"
      from qlvt_bx_bb_nhom x join qlvt_bx_bien_ban bb on bb.id = x."bienBanId"
      where bb."benId" = ${id}::bigint and not x."daHuy" order by x.stt`,
    db.$queryRaw<Omit<CamKet, 'trangThai'>[]>`
      select id::text id, "bienBanId"::text "bienBanId", "noiDung", "soVanBan", to_char("ngayVanBan",'YYYY-MM-DD') "ngayVanBan",
             to_char("hanChot",'YYYY-MM-DD') "hanChot", "canCuHan", to_char("ngayHoanThanh",'YYYY-MM-DD') "ngayHoanThanh",
             "minhChungHoanThanh", "daHuy", "lyDoHuy"
      from qlvt_bx_cam_ket where "benId" = ${id}::bigint order by "daHuy", "hanChot"`,
    db.$queryRaw<(ChuyenTiep & { apDung: boolean; coQd: boolean })[]>`
      select ct.ma, ct."noiDung", to_char(ct."hanChot",'YYYY-MM-DD') "hanChot", ct."canCu", ct."maTieuChi"::int "maTieuChi",
             exists(select 1 from qlvt_bx_qd q where q."benId" = ${id}::bigint and not q."daHuy" and q.kieu in ('CONG_BO','CONG_BO_LAI')
                      and q."ngayKy" < ct."apDungBenCongBoTruoc") "apDung",
             exists(select 1 from qlvt_bx_qd q where q."benId" = ${id}::bigint and not q."daHuy" and q.kieu in ('CONG_BO','CONG_BO_LAI')) "coQd"
      from qlvt_bx_chuyen_tiep ct where ct."quyChuan" = ${QUY_CHUAN_MAC_DINH} order by ct."hanChot"`,
    // Báo cáo: phiên bản lớn nhất chưa huỷ của mỗi (chủ thể, kỳ), 24 kỳ gần nhất.
    db.$queryRaw<DongBcBen[]>`
      with bc as (
        select distinct on (b."chuTheId", b.ky) b.id, b.ky, b."phienBan" from qlvt_bx_bc b where not b."daHuy"
        order by b."chuTheId", b.ky, b."phienBan" desc
      )
      select to_char(bc.ky,'YYYY-MM-DD') ky, bc."phienBan"::int "phienBan", d."maChiTieu", d."giaTri"::float8 "giaTri"
      from bc join qlvt_bx_bc_dong d on d."bcId" = bc.id
      where d."benId" = ${id}::bigint and not d."daHuy" and bc.ky >= (date_trunc('month', ${ngay}::date) - interval '24 months')
      order by bc.ky desc, d."maChiTieu"`,
  ])
  const hn = homNayVietNam()
  const coQd = ct.some((x) => x.coQd)
  return {
    ben,
    tinhTrang: tt[0] ?? { tinhTrang: 'CHUA_CO_DU_LIEU_QD', qdId: null, ngayHieuLuc: null, qdSapToiId: null, ngaySapToi: null },
    ma, khaiThac: kt, qd,
    bienBan: bb.map((b) => ({ ...b, tieuChi: tc.filter((x) => x.bienBanId === b.id).map(({ bienBanId: _b, ...x }) => x), nhom: nh.filter((x) => x.bienBanId === b.id).map(({ bienBanId: _b, ...x }) => x) })),
    camKet: ck.map((c) => ({ ...c, trangThai: c.daHuy ? null : trangThaiCamKet(c, hn) })),
    chuyenTiep: ben.loaiBen === 'KHACH' && coQd ? ct.filter((x) => x.apDung).map(({ apDung: _a, coQd: _c, ...x }) => x) : null,
    baoCao: bc,
  }
}

export type BaoCaoTom = {
  id: string; chuTheId: string; donVi: string; ky: NgayISO; phienBan: number; soVanBan: string | null; ngayNhan: NgayISO
  soDong: number; laMoiNhat: boolean; daHuy: boolean; lyDoHuy: string | null
}
export async function dsBaoCao(): Promise<BaoCaoTom[]> {
  return db.$queryRaw<BaoCaoTom[]>`
    select b.id::text id, b."chuTheId"::text "chuTheId", coalesce(tc.ten, c.ten) "donVi", to_char(b.ky,'YYYY-MM-DD') ky,
           b."phienBan"::int "phienBan", b."soVanBan", to_char(b."ngayNhan",'YYYY-MM-DD') "ngayNhan",
           (select count(*)::int from qlvt_bx_bc_dong d where d."bcId" = b.id and not d."daHuy") "soDong",
           not b."daHuy" and b."phienBan" = (select max(x."phienBan") from qlvt_bx_bc x where x."chuTheId" = b."chuTheId" and x.ky = b.ky and not x."daHuy") "laMoiNhat",
           b."daHuy", b."lyDoHuy"
    from qlvt_bx_bc b join qlvt_bx_chu_the c on c.id = b."chuTheId" left join to_chuc tc on tc.id = c."toChucId"
    order by b.ky desc, "donVi", b."phienBan" desc
    limit 500`
}

/** Bến do chủ thể khai thác trong kỳ (để dựng bảng nhập báo cáo). */
export async function benCuaChuThe(chuTheId: string, ky: NgayISO): Promise<{ id: string; ten: string; loaiBen: LoaiBen }[]> {
  return db.$queryRaw<{ id: string; ten: string; loaiBen: LoaiBen }[]>`
    select distinct b.id::text id, b.ten, b."loaiBen" from qlvt_bx_khai_thac k join qlvt_bx_ben b on b.id = k."benId"
    where k."chuTheId" = ${chuTheId}::bigint and not k."daHuy" and not b."daHuy"
      and k."tuNgay" <= (${ky}::date + interval '1 month' - interval '1 day')::date
      and (k."denNgay" is null or k."denNgay" >= ${ky}::date)
    order by b.ten`
}

// ── Ghi ─────────────────────────────────────────────────────────────────────────────────────────────────────
async function chenMa(tx: Tx, u: CurrentUser, benId: string, loaiBen: LoaiBen, v: MaVao) {
  await tx.$executeRaw`
    insert into qlvt_bx_ma ("benId","loaiBen",ma,"tuNgay","denNgay",nguon,"taoBoi")
    values (${benId}::bigint, ${loaiBen}, ${v.ma}, ${v.tuNgay}::date, ${v.denNgay}::date, ${v.nguon}, ${u.id})`
}
async function chenKhaiThac(tx: Tx, u: CurrentUser, benId: string, v: KhaiThacVao) {
  await tx.$executeRaw`
    insert into qlvt_bx_khai_thac ("benId","chuTheId","tuNgay","denNgay",nguon,"taoBoi")
    values (${benId}::bigint, ${v.chuTheId}::bigint, ${v.tuNgay}::date, ${v.denNgay}::date, ${v.nguon}, ${u.id})`
}

export async function taoBen(u: CurrentUser, v: BenVao): Promise<{ id: string }> {
  const id = await giaoDich(u, async (tx) => {
    if (v.xaId) {
      const xa = await tx.$queryRaw<{ ok: boolean }[]>`select exists(select 1 from administrative_units where id = ${v.xaId} and type::text = 'PHUONG_XA') ok`
      if (!xa[0]?.ok) throw new LoiBx(422, 'Xã/phường không có trong danh mục')
    }
    const r = await tx.$queryRaw<{ id: string }[]>`
      insert into qlvt_bx_ben ("loaiBen",ten,"diaChiGoc","xaId","ghiChu","taoBoi")
      values (${v.loaiBen}, ${v.ten}, ${v.diaChiGoc}, ${v.xaId}, ${v.ghiChu}, ${u.id}) returning id::text id`
    const id = r[0].id
    if (v.ma) await chenMa(tx, u, id, v.loaiBen, v.ma)
    if (v.khaiThac) await chenKhaiThac(tx, u, id, v.khaiThac)
    return id
  })
  await ghiNhatKy(u, 'QLVT_BX_TAO_BEN', id, v.loaiBen)
  return { id }
}

export async function suaBen(u: CurrentUser, benId: string, v: Pick<BenVao, 'ten' | 'diaChiGoc' | 'xaId' | 'ghiChu'>) {
  await giaoDich(u, async (tx) => {
    await benTonTai(tx, benId)
    await tx.$executeRaw`
      update qlvt_bx_ben set ten = ${v.ten}, "diaChiGoc" = ${v.diaChiGoc}, "xaId" = ${v.xaId}, "ghiChu" = ${v.ghiChu},
             "suaBoi" = ${u.id}, "suaLuc" = now()
      where id = ${benId}::bigint`
  })
  await ghiNhatKy(u, 'QLVT_BX_SUA_BEN', benId, '')
}

export async function themMa(u: CurrentUser, benId: string, v: MaVao) {
  await giaoDich(u, async (tx) => chenMa(tx, u, benId, await benTonTai(tx, benId), v))
  await ghiNhatKy(u, 'QLVT_BX_THEM_MA', benId, v.ma)
}

export async function themKhaiThac(u: CurrentUser, benId: string, v: KhaiThacVao) {
  await giaoDich(u, async (tx) => { await benTonTai(tx, benId); await chenKhaiThac(tx, u, benId, v) })
  await ghiNhatKy(u, 'QLVT_BX_THEM_KHAI_THAC', benId, '')
}

/** Đóng khoảng (mã / khai thác) đang mở: ghi ngày kết thúc. Trigger CSDL chặn nếu bỏ rơi dòng báo cáo đã nhập. */
export async function dongKhoang(u: CurrentUser, benId: string, bang: 'ma' | 'khai_thac', id: string, denNgay: NgayISO) {
  const n = await giaoDich(u, async (tx) => {
    await benTonTai(tx, benId)
    return bang === 'ma'
      ? tx.$executeRaw`update qlvt_bx_ma set "denNgay" = ${denNgay}::date where id = ${id}::bigint and "benId" = ${benId}::bigint
                       and not "daHuy" and "denNgay" is null and "tuNgay" <= ${denNgay}::date`
      : tx.$executeRaw`update qlvt_bx_khai_thac set "denNgay" = ${denNgay}::date where id = ${id}::bigint and "benId" = ${benId}::bigint
                       and not "daHuy" and "denNgay" is null and "tuNgay" <= ${denNgay}::date`
  })
  if (n !== 1) throw new LoiBx(409, 'Không đóng được: khoảng không còn mở, không thuộc bến này, hoặc ngày kết thúc trước ngày bắt đầu')
  await ghiNhatKy(u, 'QLVT_BX_DONG_KHOANG', id, bang)
}

export async function taoChuThe(u: CurrentUser, v: ChuTheVao): Promise<{ id: string }> {
  const id = await giaoDich(u, async (tx) => {
    if (v.toChucId) {
      const ok = await tx.$queryRaw<{ ok: boolean }[]>`
        select exists(select 1 from to_chuc where id = ${v.toChucId} and ma = any(${MA_TRUNG_TAM_BEN_XE}::text[])) ok`
      if (!ok[0]?.ok) throw new LoiBx(422, 'Chỉ chọn trung tâm bến xe trực thuộc Sở')
    }
    const r = await tx.$queryRaw<{ id: string }[]>`
      insert into qlvt_bx_chu_the ("toChucId",ten,mst,"taoBoi") values (${v.toChucId}, ${v.ten}, ${v.mst}, ${u.id}) returning id::text id`
    return r[0].id
  })
  await ghiNhatKy(u, 'QLVT_BX_TAO_CHU_THE', id, '')
  return { id }
}

export async function taoQd(u: CurrentUser, benId: string, v: QdVao): Promise<{ id: string }> {
  const id = await giaoDich(u, async (tx) => {
    await benTonTai(tx, benId)
    const r = await tx.$queryRaw<{ id: string }[]>`
      insert into qlvt_bx_qd ("benId",kieu,"coQuanBanHanh","soQd","ngayKy","ngayHieuLuc","ngayHetHieuLuc","canCuHetHieuLuc","chuTheId",
        "tenDonViTrongQd","diaChiTrongQd","maBenTrongQd","loaiBenQuyChuan","dienTichTong","dtBaiDoCho","dtBaiDoKhac","dtPhongCho",
        "thayTheQdId","kenhTiepNhan","maHoSoDvc","ngayTiepNhan","ngayGuiCuc","ngayDangWeb","ghiChu","taoBoi")
      values (${benId}::bigint, ${v.kieu}, ${v.coQuanBanHanh}, ${v.soQd}, ${v.ngayKy}::date, ${v.ngayHieuLuc}::date,
        ${v.ngayHetHieuLuc}::date, ${v.canCuHetHieuLuc}, ${v.chuTheId}::bigint, ${v.tenDonViTrongQd}, ${v.diaChiTrongQd},
        ${v.maBenTrongQd}, ${v.loaiBenQuyChuan}::smallint, ${v.dienTichTong}::numeric, ${v.dtBaiDoCho}::numeric,
        ${v.dtBaiDoKhac}::numeric, ${v.dtPhongCho}::numeric, ${v.thayTheQdId}::bigint, ${v.kenhTiepNhan}, ${v.maHoSoDvc},
        ${v.ngayTiepNhan}::date, ${v.ngayGuiCuc}::date, ${v.ngayDangWeb}::date, ${v.ghiChu}, ${u.id})
      returning id::text id`
    return r[0].id
  })
  await ghiNhatKy(u, 'QLVT_BX_TAO_QD', id, `${v.kieu} ${v.soQd}`)
  return { id }
}

export async function taoBienBan(u: CurrentUser, benId: string, v: BienBanVao): Promise<{ id: string }> {
  const id = await giaoDich(u, async (tx) => {
    await benTonTai(tx, benId)
    const r = await tx.$queryRaw<{ id: string }[]>`
      insert into qlvt_bx_bien_ban ("benId","quyChuan","ngayKiemTra","qdThanhLapDoan","ngayQdThanhLap","loaiDeNghi","ketLuanLoai","ketLuan","qdId","taoBoi")
      values (${benId}::bigint, ${v.quyChuan}, ${v.ngayKiemTra}::date, ${v.qdThanhLapDoan}, ${v.ngayQdThanhLap}::date,
        ${v.loaiDeNghi}::smallint, ${v.ketLuanLoai}::smallint, ${v.ketLuan}, ${v.qdId}::bigint, ${u.id})
      returning id::text id`
    const id = r[0].id
    for (const t of v.tieuChi) {
      await tx.$executeRaw`
        insert into qlvt_bx_bb_tieu_chi ("bienBanId","quyChuan","maTieuChi","mucGhiTrenBb","thucTeSo","thucTeChu","danhGia")
        values (${id}::bigint, ${v.quyChuan}, ${t.maTieuChi}::smallint, ${t.mucGhiTrenBb}, ${t.thucTeSo}::numeric, ${t.thucTeChu}, ${t.danhGia})`
    }
    for (const n of v.nhom) {
      await tx.$executeRaw`
        insert into qlvt_bx_bb_nhom ("bienBanId",stt,ten,"nhanXet") values (${id}::bigint, ${n.stt}::smallint, ${n.ten}, ${n.nhanXet})`
    }
    return id
  })
  await ghiNhatKy(u, 'QLVT_BX_TAO_BIEN_BAN', id, v.ngayKiemTra)
  return { id }
}

export async function taoCamKet(u: CurrentUser, benId: string, v: CamKetVao): Promise<{ id: string }> {
  const id = await giaoDich(u, async (tx) => {
    await benTonTai(tx, benId)
    const r = await tx.$queryRaw<{ id: string }[]>`
      insert into qlvt_bx_cam_ket ("benId","bienBanId","noiDung","soVanBan","ngayVanBan","hanChot","canCuHan","taoBoi")
      values (${benId}::bigint, ${v.bienBanId}::bigint, ${v.noiDung}, ${v.soVanBan}, ${v.ngayVanBan}::date, ${v.hanChot}::date, ${v.canCuHan}, ${u.id})
      returning id::text id`
    return r[0].id
  })
  await ghiNhatKy(u, 'QLVT_BX_TAO_CAM_KET', id, v.hanChot)
  return { id }
}

export async function hoanThanhCamKet(u: CurrentUser, benId: string, v: HoanThanhVao) {
  const n = await giaoDich(u, async (tx) => {
    await benTonTai(tx, benId)
    return tx.$executeRaw`
      update qlvt_bx_cam_ket set "ngayHoanThanh" = ${v.ngayHoanThanh}::date, "minhChungHoanThanh" = ${v.minhChung},
             "suaBoi" = ${u.id}, "suaLuc" = now()
      where id = ${v.id}::bigint and "benId" = ${benId}::bigint and not "daHuy" and "ngayHoanThanh" is null`
  })
  if (n !== 1) throw new LoiBx(409, 'Cam kết không còn mở hoặc không thuộc bến này')
  await ghiNhatKy(u, 'QLVT_BX_HOAN_THANH_CAM_KET', v.id, v.ngayHoanThanh)
}

/**
 * Huỷ = NHẬP SAI (daHuy). Bản ghi thuộc bến (ma, khai_thac, qd, bien_ban, cam_ket) phải đúng bến của trang; báo cáo
 * (bc) không thuộc bến (benId = null). Huỷ bến: mọi bản ghi con vẫn giữ, bến biến khỏi danh sách.
 */
export async function huy(u: CurrentUser, benId: string | null, v: HuyVao) {
  const n = await giaoDich(u, async (tx) => {
    if (v.bang === 'bc') {
      if (benId !== null) throw new LoiBx(400, 'Báo cáo không huỷ từ trang bến')
      return tx.$executeRaw`update qlvt_bx_bc set "daHuy" = true, "lyDoHuy" = ${v.lyDo} where id = ${v.id}::bigint and not "daHuy"`
    }
    if (benId === null) throw new LoiBx(400, 'Thiếu bến')
    if (v.bang === 'ben') {
      if (v.id !== benId) throw new LoiBx(400, 'Mã bến không khớp')
      await benTonTai(tx, benId)
      return tx.$executeRaw`update qlvt_bx_ben set "daHuy" = true, "lyDoHuy" = ${v.lyDo}, "suaBoi" = ${u.id}, "suaLuc" = now() where id = ${benId}::bigint`
    }
    await benTonTai(tx, benId)
    switch (v.bang) {
      case 'ma': return tx.$executeRaw`update qlvt_bx_ma set "daHuy" = true, "lyDoHuy" = ${v.lyDo} where id = ${v.id}::bigint and "benId" = ${benId}::bigint and not "daHuy"`
      case 'khai_thac': return tx.$executeRaw`update qlvt_bx_khai_thac set "daHuy" = true, "lyDoHuy" = ${v.lyDo} where id = ${v.id}::bigint and "benId" = ${benId}::bigint and not "daHuy"`
      case 'qd': return tx.$executeRaw`update qlvt_bx_qd set "daHuy" = true, "lyDoHuy" = ${v.lyDo}, "suaBoi" = ${u.id}, "suaLuc" = now() where id = ${v.id}::bigint and "benId" = ${benId}::bigint and not "daHuy"`
      case 'bien_ban': return tx.$executeRaw`update qlvt_bx_bien_ban set "daHuy" = true, "lyDoHuy" = ${v.lyDo}, "suaBoi" = ${u.id}, "suaLuc" = now() where id = ${v.id}::bigint and "benId" = ${benId}::bigint and not "daHuy"`
      case 'cam_ket': return tx.$executeRaw`update qlvt_bx_cam_ket set "daHuy" = true, "lyDoHuy" = ${v.lyDo}, "suaBoi" = ${u.id}, "suaLuc" = now() where id = ${v.id}::bigint and "benId" = ${benId}::bigint and not "daHuy"`
    }
  })
  if (n !== 1) throw new LoiBx(409, 'Bản ghi không tồn tại, đã huỷ, hoặc không thuộc bến này')
  await ghiNhatKy(u, 'QLVT_BX_HUY', v.id, v.bang)
}

/** Báo cáo tháng: phiên bản = lớn nhất + 1 theo (chủ thể, kỳ) (trigger kiểm lại dưới khoá). */
export async function taoBaoCao(u: CurrentUser, v: BaoCaoVao): Promise<{ id: string; phienBan: number }> {
  const kq = await giaoDich(u, async (tx) => {
    // Giữ CÙNG khoá tư vấn với trigger qlvt_bx_bc_bv TRƯỚC khi tính max + 1 (Codex QV-10 API #4): hai người nộp cùng
    // lúc thì người sau chờ rồi nhận phiên bản kế tiếp, không bị từ chối. Biểu thức khoá phải giống hệt trigger.
    await tx.$executeRaw`select pg_advisory_xact_lock(hashtext('qlvt_bx_bc|' || ${v.chuTheId}::bigint || '|' || ${v.ky}::date))`
    const pb = await tx.$queryRaw<{ p: number }[]>`
      select coalesce(max("phienBan"), 0)::int + 1 p from qlvt_bx_bc where "chuTheId" = ${v.chuTheId}::bigint and ky = ${v.ky}::date`
    const phienBan = pb[0].p
    const r = await tx.$queryRaw<{ id: string }[]>`
      insert into qlvt_bx_bc ("chuTheId",ky,"phienBan",mau,"soVanBan","ngayVanBan","ngayNhan","thuanLoiKhoKhan","deXuat","taoBoi")
      values (${v.chuTheId}::bigint, ${v.ky}::date, ${phienBan}::smallint, ${MAU_BC}, ${v.soVanBan}, ${v.ngayVanBan}::date,
        ${v.ngayNhan}::date, ${v.thuanLoiKhoKhan}, ${v.deXuat}, ${u.id})
      returning id::text id`
    const id = r[0].id
    for (const d of v.dong) {
      await tx.$executeRaw`
        insert into qlvt_bx_bc_dong ("bcId","benId",mau,"maChiTieu","giaTri")
        values (${id}::bigint, ${d.benId}::bigint, ${MAU_BC}, ${d.maChiTieu}, ${d.giaTri}::numeric)`
    }
    return { id, phienBan }
  })
  await ghiNhatKy(u, 'QLVT_BX_TAO_BAO_CAO', kq.id, `${v.ky} v${kq.phienBan}`)
  return kq
}
