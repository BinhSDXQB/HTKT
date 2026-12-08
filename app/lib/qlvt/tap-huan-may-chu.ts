import 'server-only'

/**
 * VT-02 / QV-02: phía máy chủ của tập huấn nghiệp vụ vận tải cho lái xe KDVT (migration 060, SQL thô, không model Prisma).
 * CSDL kiểm lại mọi ràng buộc bằng CHECK/trigger (khoá theo từng kết quả đã công nhận, giá trị đến của GCN, định dạng số
 * GCN…); tầng này: phân quyền theo phiên đăng nhập, che số định danh, cấp số GCN tuần tự trong giao dịch có khoá.
 *
 * Quyền (thiết kế §6, quyết định 8.6, người dùng chốt 01/12/2026):
 *   - Xem: cán bộ Phòng QLVT, lãnh đạo Sở, quản trị (laThanhVienPhong). Số định danh bị che (4 số cuối).
 *   - Ghi đợt, lớp, đơn vị đăng ký, học viên, kết quả: cán bộ thuộc Phòng QLVT hoặc quản trị (lãnh đạo Sở chỉ xem).
 *   - Công nhận kết quả (QĐ công nhận): lãnh đạo Phòng QLVT hoặc quản trị; KHÔNG công nhận kết quả do chính mình nhập.
 *   - Xem đủ số định danh, cấp và in GCN: người được giao trong tap_huan_phu_trach (còn hiệu lực) hoặc quản trị.
 *   - Giao/thu hồi phụ trách: lãnh đạo Phòng QLVT hoặc quản trị.
 * AI không có đường ghi nào vào các bảng này.
 */
import { randomUUID } from 'node:crypto'
import { db } from '@/lib/db'
import { Prisma } from '@/lib/generated/prisma'
import { laThanhVienPhong, type CurrentUser } from '@/lib/auth'
import { logAction } from '@/lib/audit'
import { PHONG_QLVT, loiTrigger } from '@/lib/qlvt/dong-bo-may-chu'
import { LICH_NGHI_CO_DINH, homNayVietNam, type NgayISO } from '@/lib/form-thong-minh/ngay-lam-viec'
import { cheSoDinhDanh, giaTriDen, soGcnTiepTheo, duDieuKienKiemTra, duocKiemTraLai, ngaySomNhatKiemTraLai, phanTichSoGcn } from '@/lib/qlvt/tap-huan'
import {
  trangThaiDot, type TrangThaiDot, type DotVao, type LopVao, type DangKyVao, type HocVienVao, type KetQuaKtVao, type QdVao, type GcnVao,
} from '@/lib/qlvt/tap-huan-vao'

export const PHIEN_BAN_060 = '060_v9'
const BANG_060 = ['tap_huan_dot', 'tap_huan_lop', 'tap_huan_don_vi_dang_ky', 'tap_huan_hoc_vien', 'tap_huan_qd_cong_nhan',
  'tap_huan_ket_qua', 'tap_huan_dinh_chinh', 'tap_huan_gcn', 'tap_huan_phu_trach']
/** Khoá tư vấn khi cấp số GCN: một luồng cấp số mỗi lúc (số tuần tự theo năm, không trùng, không nhảy do đua). */
const KHOA_SO_GCN = 'tap_huan_so_gcn'

export async function daCai060(): Promise<boolean> {
  const r = await db.$queryRaw<{ n: number; coHam: boolean }[]>`
    select (select count(*)::int from unnest(${BANG_060}::text[]) b where to_regclass('public.' || b) is not null) as n,
           to_regprocedure('public.tap_huan_060_phien_ban()') is not null as "coHam"`
  if (r[0]?.n !== BANG_060.length || !r[0].coHam) return false
  const v = await db.$queryRaw<{ v: string }[]>`select public.tap_huan_060_phien_ban() as v`
  return v[0]?.v === PHIEN_BAN_060
}

// ── Quyền ────────────────────────────────────────────────────────────────────────────────────────────────────
const laQuanTri = (u: CurrentUser) => u.role?.name === 'admin'

async function thuocPhongQlvt(u: CurrentUser): Promise<boolean> {
  if (!u.toChucId) return false
  const tc = await db.toChuc.findUnique({ where: { id: u.toChucId }, select: { ma: true } })
  return tc?.ma === PHONG_QLVT
}

export function coTheXemTapHuan(u: CurrentUser): Promise<boolean> {
  return laThanhVienPhong(u, PHONG_QLVT)
}

export async function coTheGhiTapHuan(u: CurrentUser): Promise<boolean> {
  if (!u.isActive || u.wardId) return false
  return laQuanTri(u) || thuocPhongQlvt(u)
}

export async function coTheCongNhan(u: CurrentUser): Promise<boolean> {
  if (!u.isActive || u.wardId) return false
  return laQuanTri(u) || (u.isDepartmentLeader && (await thuocPhongQlvt(u)))
}

export const coTheGiaoPhuTrach = coTheCongNhan

/** Phụ trách tập huấn (xem đủ số định danh, cấp/in GCN). Bảng chưa cài → chỉ quản trị. */
export async function laPhuTrach(u: CurrentUser): Promise<boolean> {
  if (!u.isActive || u.wardId) return false
  if (laQuanTri(u)) return true
  if (!(await thuocPhongQlvt(u))) return false
  const r = await db.$queryRaw<{ ok: boolean }[]>`
    select exists(select 1 from tap_huan_phu_trach where "userId" = ${u.id} and not "daKhoaMem") as ok`
  return !!r[0]?.ok
}

export type QuyenTapHuan = { xem: boolean; ghi: boolean; congNhan: boolean; phuTrach: boolean; giao: boolean }
export async function quyenTapHuan(u: CurrentUser): Promise<QuyenTapHuan> {
  const [xem, ghi, congNhan, phuTrach] = await Promise.all([coTheXemTapHuan(u), coTheGhiTapHuan(u), coTheCongNhan(u), laPhuTrach(u)])
  return { xem, ghi, congNhan, phuTrach, giao: congNhan }
}

// ── Lỗi, giao dịch ──────────────────────────────────────────────────────────────────────────────────────────
export class LoiTh extends Error {
  status: number
  /** Mã máy đọc được cho giao diện (VD: CAN_XAC_NHAN_LICH_NGHI → hỏi người dùng rồi gửi lại). */
  ma?: string
  constructor(status: number, msg: string, ma?: string) { super(msg); this.status = status; this.ma = ma }
}

const TEN_RANG_BUOC: Record<string, string> = {
  tap_huan_gcn_so_uq: 'Số GCN đã được dùng',
  tap_huan_gcn_ketqua_goc_uq: 'Kết quả này đã được cấp GCN',
  tap_huan_gcn_ketqua_hieuluc_uq: 'Kết quả này đang có GCN còn hiệu lực',
  tap_huan_hoc_vien_dot_dinhdanh_uq: 'Số định danh này đã có trong đợt',
  tap_huan_qd_so_uq: 'Số QĐ công nhận đã được dùng',
  tap_huan_ket_qua_hv_lan_uq: 'Lần kiểm tra này vừa được nhập: tải lại trang',
}

function maLoi(e: unknown): string {
  const o = (e ?? {}) as { code?: unknown; message?: unknown; meta?: { code?: unknown } }
  const s = String(o.message ?? '')
  return String(o.meta?.code ?? '') || (/\b(40P01|40001|23505|23503|23514|P0001)\b/.exec(s)?.[1] ?? '') || String(o.code ?? '')
}

function dichLoi(e: unknown): LoiTh {
  if (e instanceof LoiTh) return e
  const t = loiTrigger(e)
  if (t) return new LoiTh(409, t)
  const s = String((e as { message?: unknown })?.message ?? '')
  const ma = maLoi(e)
  for (const [k, v] of Object.entries(TEN_RANG_BUOC)) if (s.includes(k)) return new LoiTh(409, v)
  if (ma === '23505') return new LoiTh(409, 'Dữ liệu trùng với bản ghi đã có')
  if (ma === '23503') return new LoiTh(409, 'Dữ liệu tham chiếu không tồn tại hoặc không cùng đợt')
  if (ma === '23514') return new LoiTh(422, 'Dữ liệu vi phạm ràng buộc của CSDL (kiểm tra lại các trường)')
  // Chỉ ghi mã lỗi: thông điệp CSDL có thể chứa dữ liệu dòng (họ tên, số định danh) — Codex QV-02 #8.
  console.error('[qlvt/tap-huan] lỗi ghi (đã hoàn tác)', ma || (e as { name?: unknown })?.name || 'không rõ')
  return new LoiTh(500, 'Lỗi máy chủ; dữ liệu giữ nguyên')
}

type Tx = Prisma.TransactionClient

/** Giao dịch có thử lại khi CSDL báo deadlock/xung đột tuần tự (40P01/40001), tối đa 3 lần (thiết kế §14, Codex v7 #2). */
async function giaoDich<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  for (let lan = 1; ; lan++) {
    try {
      return await db.$transaction(fn, { timeout: 20000 })
    } catch (e) {
      const ma = maLoi(e)
      if ((ma === '40P01' || ma === '40001') && lan < 3) continue
      throw dichLoi(e)
    }
  }
}

/** Vết nhập/sửa kết quả ghi TRONG giao dịch (không nuốt lỗi như logAction): dùng làm bằng chứng tách người nhập – người
 *  công nhận (Codex QV-02 #1). */
async function vetKetQua(tx: Tx, u: CurrentUser, action: 'TAP_HUAN_NHAP_KET_QUA' | 'TAP_HUAN_SUA_KET_QUA', ketQuaId: string, detail: string) {
  await tx.auditLog.create({ data: { userId: u.id, action, module: 'qlvt/tap-huan', targetId: ketQuaId, targetType: 'tap_huan_ket_qua', detail } })
}

/** Khoá các dòng học viên theo thứ tự id trong một câu lệnh RIÊNG; câu đọc sau đó lấy ảnh chụp mới. */
async function khoaHocVien(tx: Tx, ids: string[]) {
  if (!ids.length) return
  await tx.$queryRaw`select id from tap_huan_hoc_vien where id = any(${ids}::text[]) order by id for update`
}

const THIEU_LICH = 'CAN_XAC_NHAN_LICH_NGHI'
/** Kiểm mốc kiểm tra lại theo lịch nghỉ. Thiếu lịch nghỉ của năm (Tết, Giỗ Tổ, nghỉ bù chưa khai) → buộc người nhập xác
 *  nhận đã đối chiếu lịch nghỉ chính thức (Codex QV-02 #3); xác nhận được ghi vào nhật ký. */
function kiemMocKiemTraLai(ngayKetThuc: NgayISO, ngayKiemTra: NgayISO, xacNhanLichNghi: boolean): string | null {
  const k = duocKiemTraLai(ngayKetThuc, ngayKiemTra, LICH_NGHI_CO_DINH)
  const som = ngaySomNhatKiemTraLai(ngayKetThuc, LICH_NGHI_CO_DINH)
  if (!k || !som) throw new LoiTh(422, 'Ngày kiểm tra không hợp lệ')
  if (!k.duoc) throw new LoiTh(409, `Kiểm tra lại sớm nhất ngày ${som.ngay} (sau 05 ngày làm việc kể từ ngày kết thúc đợt)`)
  if (k.thieuLichNghi && !xacNhanLichNghi) {
    throw new LoiTh(409, `Hệ thống chưa có lịch nghỉ lễ, Tết, nghỉ bù chính thức của năm: mốc tính được là ${som.ngay} nhưng có thể sớm hơn thực tế. `
      + 'Đối chiếu lịch nghỉ chính thức rồi xác nhận để lưu.', THIEU_LICH)
  }
  return k.thieuLichNghi ? ' (người nhập xác nhận đã đối chiếu lịch nghỉ)' : ''
}

async function ghiNhatKy(u: CurrentUser, action: string, targetId: string, detail: string) {
  // Không ghi họ tên, số định danh vào nhật ký (dữ liệu cá nhân của lái xe).
  await logAction({ userId: u.id, action, module: 'qlvt/tap-huan', targetId, targetType: 'tap_huan', detail })
}

// ── Đọc ─────────────────────────────────────────────────────────────────────────────────────────────────────
export type DotTom = {
  id: string; ten: string; ngayBatDau: NgayISO; ngayKetThuc: NgayISO; diaDiem: string | null; donViPhoiHop: string | null
  soQdToChuc: string | null; soHocVien: number; soDat: number; soGcn: number; soQdCongNhan: number; trangThai: TrangThaiDot
}

export async function dsDot(): Promise<DotTom[]> {
  const r = await db.$queryRaw<Omit<DotTom, 'trangThai'>[]>`
    select d.id, d.ten, to_char(d."ngayBatDau",'YYYY-MM-DD') "ngayBatDau", to_char(d."ngayKetThuc",'YYYY-MM-DD') "ngayKetThuc",
           d."diaDiem", d."donViPhoiHop", d."soQdToChuc",
           (select count(*)::int from tap_huan_hoc_vien h where h."dotId" = d.id) "soHocVien",
           (select count(distinct k."hocVienId")::int from tap_huan_ket_qua k join tap_huan_hoc_vien h on h.id = k."hocVienId"
              where h."dotId" = d.id and k.diem >= 5 and k."huyLuc" is null) "soDat",
           (select count(*)::int from tap_huan_gcn g join tap_huan_ket_qua k on k.id = g."ketQuaId"
              join tap_huan_hoc_vien h on h.id = k."hocVienId" where h."dotId" = d.id and not g."daThuHoi") "soGcn",
           (select count(*)::int from tap_huan_qd_cong_nhan q where q."dotId" = d.id) "soQdCongNhan"
    from tap_huan_dot d where not d."daKhoaMem"
    order by d."ngayBatDau" desc, d."createdAt" desc
    limit 500`
  const hn = homNayVietNam()
  return r.map((d) => ({ ...d, trangThai: trangThaiDot(d, hn) }))
}

export type Dot = DotVao & { id: string; trangThai: TrangThaiDot; daChot: boolean }
export type Lop = LopVao & { id: string; soHocVien: number }
export type DangKy = DangKyVao & { id: string }
export type KetQua = {
  id: string; hocVienId: string; lan: number; ngayKiemTra: NgayISO; diem: number; hinhThuc: string; qdCongNhanId: string | null
  soQd: string | null; nhapBoiId: string | null; daHuy: boolean; huyLyDo: string | null
}
export type Gcn = {
  id: string; ketQuaId: string; soGcn: string; ngayCap: NgayISO; giaTriDen: NgayISO; nguoiKy: string | null
  daThuHoi: boolean; lyDoThuHoi: string | null; capLaiTuId: string | null
}
export type HocVien = {
  id: string; hoTen: string; ngaySinh: NgayISO | null; diaChiThuongTru: string | null; soDinhDanh: string | null
  lopId: string | null; dangKyId: string | null; soGioDu: number | null; ghiChu: string | null; dinhChi: boolean
  /** Học viên có kết quả đã công nhận: bị khoá (sửa nhân thân chỉ qua đính chính). */
  daKhoa: boolean
}
export type QdCongNhan = { id: string; soQd: string; ngayQd: NgayISO; nguoiKy: string | null; soKetQua: number }
export type ChiTietDot = {
  dot: Dot; lop: Lop[]; dangKy: DangKy[]; hocVien: HocVien[]; ketQua: KetQua[]; qd: QdCongNhan[]; gcn: Gcn[]
  ngaySomNhatKiemTraLai: NgayISO | null; thieuLichNghi: boolean
}

export async function chiTietDot(id: string, xemDuDinhDanh: boolean): Promise<ChiTietDot | null> {
  const d = (await db.$queryRaw<(Omit<Dot, 'trangThai' | 'daChot'> & { soQdCongNhan: number; daChot: boolean })[]>`
    select d.id, d.ten, to_char(d."ngayBatDau",'YYYY-MM-DD') "ngayBatDau", to_char(d."ngayKetThuc",'YYYY-MM-DD') "ngayKetThuc",
           d."diaDiem", d."hinhThuc", d."kinhPhiHocVien"::float8 "kinhPhiHocVien", d."soVbThongBao",
           to_char(d."ngayThongBao",'YYYY-MM-DD') "ngayThongBao", d."soQdToChuc", to_char(d."ngayQdToChuc",'YYYY-MM-DD') "ngayQdToChuc",
           d."donViPhoiHop", d."soVbDeNghi", to_char(d."ngayVbDeNghi",'YYYY-MM-DD') "ngayVbDeNghi",
           to_char(d."ngayBienBanTongKet",'YYYY-MM-DD') "ngayBienBanTongKet", d."noiLuuHoSo", d."ghiChu",
           (select count(*)::int from tap_huan_qd_cong_nhan q where q."dotId" = d.id) "soQdCongNhan",
           public.tap_huan_dot_da_chot(d.id) "daChot"
    from tap_huan_dot d where d.id = ${id} and not d."daKhoaMem"`)[0]
  if (!d) return null
  const [lop, dangKy, hv, kq, qd, gcn] = await Promise.all([
    db.$queryRaw<Lop[]>`
      select l.id, l.ten, l."chuyenNganh", l."tongGioHoc"::float8 "tongGioHoc",
             coalesce((select array_agg(x) from jsonb_array_elements_text(l."canBoTapHuan") x), '{}') "canBoTapHuan",
             l."thoiKhoaBieu", (select count(*)::int from tap_huan_hoc_vien h where h."lopId" = l.id) "soHocVien"
      from tap_huan_lop l where l."dotId" = ${id} order by l."createdAt"`,
    db.$queryRaw<DangKy[]>`
      select r.id, r."tenDonVi", r."soGiayPhepKd", to_char(r."ngayNhanDanhSach",'YYYY-MM-DD') "ngayNhanDanhSach", r."ghiChu"
      from tap_huan_don_vi_dang_ky r where r."dotId" = ${id} order by r."createdAt"`,
    db.$queryRaw<(HocVien & { soDinhDanh: string | null })[]>`
      select h.id, h."hoTen", to_char(h."ngaySinh",'YYYY-MM-DD') "ngaySinh", h."diaChiThuongTru", h."soDinhDanh", h."lopId", h."dangKyId",
             h."soGioDu"::float8 "soGioDu", h."ghiChu", h."dinhChiLuc" is not null "dinhChi",
             exists(select 1 from tap_huan_ket_qua k where k."hocVienId" = h.id and k."qdCongNhanId" is not null) "daKhoa"
      from tap_huan_hoc_vien h where h."dotId" = ${id} order by h."hoTen", h."createdAt"`,
    db.$queryRaw<KetQua[]>`
      select k.id, k."hocVienId", k.lan, to_char(k."ngayKiemTra",'YYYY-MM-DD') "ngayKiemTra", k.diem::float8 diem, k."hinhThuc",
             k."qdCongNhanId", q."soQd", k."nhapBoiId", k."huyLuc" is not null "daHuy", k."huyLyDo"
      from tap_huan_ket_qua k join tap_huan_hoc_vien h on h.id = k."hocVienId"
      left join tap_huan_qd_cong_nhan q on q.id = k."qdCongNhanId"
      where h."dotId" = ${id} order by k."hocVienId", k.lan`,
    db.$queryRaw<QdCongNhan[]>`
      select q.id, q."soQd", to_char(q."ngayQd",'YYYY-MM-DD') "ngayQd", q."nguoiKy",
             (select count(*)::int from tap_huan_ket_qua k where k."qdCongNhanId" = q.id) "soKetQua"
      from tap_huan_qd_cong_nhan q where q."dotId" = ${id} order by q."ngayQd", q."createdAt"`,
    db.$queryRaw<Gcn[]>`
      select g.id, g."ketQuaId", g."soGcn", to_char(g."ngayCap",'YYYY-MM-DD') "ngayCap", to_char(g."giaTriDen",'YYYY-MM-DD') "giaTriDen",
             g."nguoiKy", g."daThuHoi", g."lyDoThuHoi", g."capLaiTuId"
      from tap_huan_gcn g join tap_huan_ket_qua k on k.id = g."ketQuaId" join tap_huan_hoc_vien h on h.id = k."hocVienId"
      where h."dotId" = ${id} order by g."soGcn"`,
  ])
  const som = ngaySomNhatKiemTraLai(d.ngayKetThuc, LICH_NGHI_CO_DINH)
  const { soQdCongNhan, ...dot } = d
  return {
    dot: { ...dot, trangThai: trangThaiDot({ ...d, soQdCongNhan }, homNayVietNam()) },
    lop, dangKy,
    hocVien: hv.map((h) => ({ ...h, soDinhDanh: h.soDinhDanh == null ? null : xemDuDinhDanh ? h.soDinhDanh : cheSoDinhDanh(h.soDinhDanh) })),
    ketQua: kq, qd, gcn, ngaySomNhatKiemTraLai: som?.ngay ?? null, thieuLichNghi: !!som?.thieuLichNghi,
  }
}

// ── Ghi: đợt, lớp, đơn vị, học viên ────────────────────────────────────────────────────────────────────────
async function idPhongQlvt(tx: Tx): Promise<string> {
  const r = await tx.$queryRaw<{ id: string }[]>`select id from to_chuc where ma = ${PHONG_QLVT} limit 1`
  if (!r[0]) throw new LoiTh(500, 'Không tìm thấy tổ chức Phòng QLVT')
  return r[0].id
}

export async function taoDot(u: CurrentUser, v: DotVao): Promise<{ id: string }> {
  const id = randomUUID()
  await giaoDich(async (tx) => {
    const tc = await idPhongQlvt(tx)
    await tx.$executeRaw`
      insert into tap_huan_dot(id, ten, "toChucId", "ngayBatDau", "ngayKetThuc", "diaDiem", "hinhThuc", "kinhPhiHocVien",
        "soVbThongBao", "ngayThongBao", "soQdToChuc", "ngayQdToChuc", "ngayBienBanTongKet", "noiLuuHoSo", "donViPhoiHop",
        "soVbDeNghi", "ngayVbDeNghi", "ghiChu", "createdById")
      values (${id}, ${v.ten}, ${tc}, ${v.ngayBatDau}::date, ${v.ngayKetThuc}::date, ${v.diaDiem}, ${v.hinhThuc}, ${v.kinhPhiHocVien}::numeric,
        ${v.soVbThongBao}, ${v.ngayThongBao}::date, ${v.soQdToChuc}, ${v.ngayQdToChuc}::date, ${v.ngayBienBanTongKet}::date, ${v.noiLuuHoSo},
        ${v.donViPhoiHop}, ${v.soVbDeNghi}, ${v.ngayVbDeNghi}::date, ${v.ghiChu}, ${u.id})`
  })
  await ghiNhatKy(u, 'TAP_HUAN_TAO_DOT', id, `ngày ${v.ngayBatDau}–${v.ngayKetThuc}`)
  return { id }
}

export async function suaDot(u: CurrentUser, id: string, v: DotVao): Promise<void> {
  await giaoDich(async (tx) => {
    const n = await tx.$executeRaw`
      update tap_huan_dot set ten = ${v.ten}, "ngayBatDau" = ${v.ngayBatDau}::date, "ngayKetThuc" = ${v.ngayKetThuc}::date,
        "diaDiem" = ${v.diaDiem}, "hinhThuc" = ${v.hinhThuc}, "kinhPhiHocVien" = ${v.kinhPhiHocVien}::numeric,
        "soVbThongBao" = ${v.soVbThongBao}, "ngayThongBao" = ${v.ngayThongBao}::date, "soQdToChuc" = ${v.soQdToChuc},
        "ngayQdToChuc" = ${v.ngayQdToChuc}::date, "ngayBienBanTongKet" = ${v.ngayBienBanTongKet}::date, "noiLuuHoSo" = ${v.noiLuuHoSo},
        "donViPhoiHop" = ${v.donViPhoiHop}, "soVbDeNghi" = ${v.soVbDeNghi}, "ngayVbDeNghi" = ${v.ngayVbDeNghi}::date,
        "ghiChu" = ${v.ghiChu}, "updatedAt" = now()
      where id = ${id} and not "daKhoaMem"`
    if (!n) throw new LoiTh(404, 'Không có đợt này')
  })
  await ghiNhatKy(u, 'TAP_HUAN_SUA_DOT', id, 'sửa thông tin đợt')
}

async function canDot(tx: Tx, dotId: string): Promise<{ ngayBatDau: NgayISO; ngayKetThuc: NgayISO }> {
  const r = await tx.$queryRaw<{ ngayBatDau: string; ngayKetThuc: string }[]>`
    select to_char("ngayBatDau",'YYYY-MM-DD') "ngayBatDau", to_char("ngayKetThuc",'YYYY-MM-DD') "ngayKetThuc"
    from tap_huan_dot where id = ${dotId} and not "daKhoaMem"`
  if (!r[0]) throw new LoiTh(404, 'Không có đợt này')
  return r[0]
}

export async function ngayBatDauDot(dotId: string): Promise<NgayISO | null> {
  const r = await db.$queryRaw<{ n: string }[]>`select to_char("ngayBatDau",'YYYY-MM-DD') n from tap_huan_dot where id = ${dotId} and not "daKhoaMem"`
  return r[0]?.n ?? null
}

export async function taoLop(u: CurrentUser, dotId: string, v: LopVao): Promise<{ id: string }> {
  const id = randomUUID()
  await giaoDich(async (tx) => {
    await canDot(tx, dotId)
    await tx.$executeRaw`
      insert into tap_huan_lop(id, "dotId", ten, "chuyenNganh", "tongGioHoc", "canBoTapHuan", "thoiKhoaBieu")
      values (${id}, ${dotId}, ${v.ten}, ${v.chuyenNganh}, ${v.tongGioHoc}::numeric, ${JSON.stringify(v.canBoTapHuan)}::jsonb, ${v.thoiKhoaBieu})`
  })
  await ghiNhatKy(u, 'TAP_HUAN_TAO_LOP', id, `đợt ${dotId}`)
  return { id }
}

export async function taoDangKy(u: CurrentUser, dotId: string, v: DangKyVao): Promise<{ id: string }> {
  const id = randomUUID()
  await giaoDich(async (tx) => {
    await canDot(tx, dotId)
    await tx.$executeRaw`
      insert into tap_huan_don_vi_dang_ky(id, "dotId", "tenDonVi", "soGiayPhepKd", "ngayNhanDanhSach", "ghiChu")
      values (${id}, ${dotId}, ${v.tenDonVi}, ${v.soGiayPhepKd}, ${v.ngayNhanDanhSach}::date, ${v.ghiChu})`
  })
  await ghiNhatKy(u, 'TAP_HUAN_TAO_DANG_KY', id, `đợt ${dotId}`)
  return { id }
}

export async function taoHocVien(u: CurrentUser, dotId: string, v: HocVienVao): Promise<{ id: string }> {
  const id = randomUUID()
  await giaoDich(async (tx) => {
    await canDot(tx, dotId)
    await tx.$executeRaw`
      insert into tap_huan_hoc_vien(id, "dotId", "lopId", "dangKyId", "hoTen", "ngaySinh", "diaChiThuongTru", "soDinhDanh", "soGioDu", "ghiChu")
      values (${id}, ${dotId}, ${v.lopId}, ${v.dangKyId}, ${v.hoTen}, ${v.ngaySinh}::date, ${v.diaChiThuongTru}, ${v.soDinhDanh},
        ${v.soGioDu}::numeric, ${v.ghiChu})`
  })
  await ghiNhatKy(u, 'TAP_HUAN_TAO_HOC_VIEN', id, `đợt ${dotId}`)
  return { id }
}

/**
 * Sửa học viên chưa khoá. Số định danh trong form có thể là bản che (người không phụ trách): khi `giuDinhDanh` thì giữ
 * nguyên giá trị trong CSDL. Học viên đã có kết quả công nhận: trigger từ chối (sửa nhân thân chỉ qua đính chính).
 */
export async function suaHocVien(u: CurrentUser, dotId: string, id: string, v: HocVienVao, giuDinhDanh: boolean): Promise<void> {
  await giaoDich(async (tx) => {
    // Khoá học viên bằng câu riêng rồi mới đọc: truy vấn con trong câu FOR UPDATE phải chờ khoá vẫn đọc ảnh chụp cũ
    // (READ COMMITTED), không thấy kết quả vừa commit (Codex QV-02 vòng 2, tái hiện bằng hai kết nối).
    await khoaHocVien(tx, [id])
    const cu = (await tx.$queryRaw<{ lopId: string | null; coKq: boolean }[]>`
      select h."lopId", exists(select 1 from tap_huan_ket_qua k where k."hocVienId" = h.id) "coKq"
      from tap_huan_hoc_vien h where h.id = ${id} and h."dotId" = ${dotId}`)[0]
    if (!cu) throw new LoiTh(404, 'Không có học viên này')
    if (cu.coKq) {
      // Đã kiểm tra: không làm mất điều kiện dự kiểm tra (đủ giờ của lớp) — Codex QV-02 #7.
      if (v.lopId !== cu.lopId) throw new LoiTh(409, 'Học viên đã có kết quả kiểm tra: không đổi lớp')
      const gio = (await tx.$queryRaw<{ g: number }[]>`select "tongGioHoc"::float8 g from tap_huan_lop where id = ${cu.lopId}`)[0]?.g
      if (gio != null && (v.soGioDu == null || !duDieuKienKiemTra(v.soGioDu, gio))) {
        throw new LoiTh(409, `Học viên đã có kết quả kiểm tra: số giờ dự không được dưới ${gio} giờ của lớp`)
      }
    }
    const n = giuDinhDanh
      ? await tx.$executeRaw`
          update tap_huan_hoc_vien set "lopId" = ${v.lopId}, "dangKyId" = ${v.dangKyId}, "hoTen" = ${v.hoTen}, "ngaySinh" = ${v.ngaySinh}::date,
            "diaChiThuongTru" = ${v.diaChiThuongTru}, "soGioDu" = ${v.soGioDu}::numeric, "ghiChu" = ${v.ghiChu}, "updatedAt" = now()
          where id = ${id} and "dotId" = ${dotId}`
      : await tx.$executeRaw`
          update tap_huan_hoc_vien set "lopId" = ${v.lopId}, "dangKyId" = ${v.dangKyId}, "hoTen" = ${v.hoTen}, "ngaySinh" = ${v.ngaySinh}::date,
            "diaChiThuongTru" = ${v.diaChiThuongTru}, "soDinhDanh" = ${v.soDinhDanh}, "soGioDu" = ${v.soGioDu}::numeric, "ghiChu" = ${v.ghiChu},
            "updatedAt" = now()
          where id = ${id} and "dotId" = ${dotId}`
    if (!n) throw new LoiTh(404, 'Không có học viên này')
  })
  await ghiNhatKy(u, 'TAP_HUAN_SUA_HOC_VIEN', id, giuDinhDanh ? 'sửa (giữ số định danh)' : 'sửa')
}

// ── Ghi: kết quả kiểm tra ──────────────────────────────────────────────────────────────────────────────────
/**
 * Nhập một lần kiểm tra. Lần = lần trước + 1 (tính trong giao dịch sau khi khoá học viên). Lần 1: phải dự đủ số giờ học
 * của lớp (NĐ 218 Đ4 k3 a). Lần 2+: không sớm hơn ngày làm việc thứ 5 sau ngày kết thúc đợt theo lịch nghỉ (CSDL chỉ chặn
 * sàn +6 ngày lịch). Trả cảnh báo nếu thiếu lịch nghỉ của năm.
 */
export async function nhapKetQua(u: CurrentUser, dotId: string, v: KetQuaKtVao, xacNhanLichNghi = false): Promise<{ id: string; lan: number }> {
  const id = randomUUID()
  let lanGhi = 0
  await giaoDich(async (tx) => {
    await khoaHocVien(tx, [v.hocVienId])
    const hv = (await tx.$queryRaw<{ dotId: string; soGioDu: number | null; tongGioHoc: number | null; ngayKetThuc: string; lanCuoi: number }[]>`
      select h."dotId", h."soGioDu"::float8 "soGioDu", l."tongGioHoc"::float8 "tongGioHoc", to_char(d."ngayKetThuc",'YYYY-MM-DD') "ngayKetThuc",
             coalesce((select max(k.lan) from tap_huan_ket_qua k where k."hocVienId" = h.id), 0)::int "lanCuoi"
      from tap_huan_hoc_vien h join tap_huan_dot d on d.id = h."dotId" left join tap_huan_lop l on l.id = h."lopId"
      where h.id = ${v.hocVienId} and h."dotId" = ${dotId} and not d."daKhoaMem"`)[0]
    if (!hv) throw new LoiTh(404, 'Không có học viên này')
    const lan = hv.lanCuoi + 1
    if (lan === 1) {
      if (hv.tongGioHoc == null) throw new LoiTh(409, 'Học viên chưa được xếp lớp: chưa kiểm tra được')
      if (hv.soGioDu == null || !duDieuKienKiemTra(hv.soGioDu, hv.tongGioHoc)) {
        throw new LoiTh(409, `Học viên chưa dự đủ ${hv.tongGioHoc} giờ học: chưa đủ điều kiện kiểm tra (NĐ 218/2026 Đ4 k3)`)
      }
    }
    const ghiChuLich = lan > 1 ? kiemMocKiemTraLai(hv.ngayKetThuc, v.ngayKiemTra, xacNhanLichNghi) : ''
    await tx.$executeRaw`
      insert into tap_huan_ket_qua(id, "hocVienId", lan, "ngayKiemTra", diem, "hinhThuc", "nhapBoiId")
      values (${id}, ${v.hocVienId}, ${lan}, ${v.ngayKiemTra}::date, ${v.diem}::numeric, ${v.hinhThuc}, ${u.id})`
    await vetKetQua(tx, u, 'TAP_HUAN_NHAP_KET_QUA', id, `lần ${lan}${ghiChuLich}`)
    lanGhi = lan
  })
  return { id, lan: lanGhi }
}

/**
 * Sửa điểm/ngày của kết quả chưa công nhận (trigger chặn khi đã công nhận, đã chốt đợt…). `nhapBoiId` giữ người nhập ban
 * đầu; người sửa được ghi vết trong giao dịch và cũng không được công nhận kết quả này (Codex QV-02 #1). Lần 2+: kiểm lại
 * mốc 05 ngày làm việc như khi nhập (Codex QV-02 #2). Không có thay đổi thực chất → từ chối, không ghi vết.
 */
export async function suaKetQua(u: CurrentUser, dotId: string, id: string, v: Pick<KetQuaKtVao, 'ngayKiemTra' | 'diem' | 'hinhThuc'>, xacNhanLichNghi = false): Promise<void> {
  await giaoDich(async (tx) => {
    const k = (await tx.$queryRaw<{ lan: number; ngayKetThuc: string; trung: boolean }[]>`
      select k.lan, to_char(d."ngayKetThuc",'YYYY-MM-DD') "ngayKetThuc",
             (k."ngayKiemTra", k.diem, k."hinhThuc") = (${v.ngayKiemTra}::date, ${v.diem}::numeric, ${v.hinhThuc}) trung
      from tap_huan_ket_qua k join tap_huan_hoc_vien h on h.id = k."hocVienId" join tap_huan_dot d on d.id = h."dotId"
      where k.id = ${id} and h."dotId" = ${dotId}
      for update of h, k`)[0]
    if (!k) throw new LoiTh(404, 'Không có kết quả này')
    if (k.trung) throw new LoiTh(422, 'Không có gì thay đổi')
    const ghiChuLich = k.lan > 1 ? kiemMocKiemTraLai(k.ngayKetThuc, v.ngayKiemTra, xacNhanLichNghi) : ''
    await tx.$executeRaw`
      update tap_huan_ket_qua set "ngayKiemTra" = ${v.ngayKiemTra}::date, diem = ${v.diem}::numeric, "hinhThuc" = ${v.hinhThuc}, "updatedAt" = now()
      where id = ${id}`
    await vetKetQua(tx, u, 'TAP_HUAN_SUA_KET_QUA', id, `sửa điểm/ngày${ghiChuLich}`)
  })
}

// ── Ghi: QĐ công nhận ──────────────────────────────────────────────────────────────────────────────────────
/**
 * Tạo QĐ công nhận và gắn các kết quả. Mọi kết quả phải cùng đợt, chưa công nhận, chưa huỷ, là lần cuối của học viên và
 * KHÔNG do chính người công nhận nhập (tách người nhập – người công nhận). Trigger kiểm tiếp: đủ nhân thân, đủ giờ, ngày QĐ.
 */
export async function congNhan(u: CurrentUser, dotId: string, v: QdVao): Promise<{ id: string }> {
  const id = randomUUID()
  await giaoDich(async (tx) => {
    await canDot(tx, dotId)
    // Khoá học viên (thứ tự id, trước khoá đợt của trigger QĐ — cùng thứ tự với nhập kết quả) rồi mới đọc "lần cuối":
    // kết quả lần sau vừa commit phải được thấy (Codex QV-02 vòng 2).
    await khoaHocVien(tx, (await tx.$queryRaw<{ h: string }[]>`
      select distinct "hocVienId" h from tap_huan_ket_qua where id = any(${v.ketQuaIds}::text[])`).map((r) => r.h))
    const kq = await tx.$queryRaw<{ id: string; dotId: string; nhapBoiId: string | null; qd: string | null; daHuy: boolean; laCuoi: boolean }[]>`
      select k.id, h."dotId", k."nhapBoiId", k."qdCongNhanId" qd, k."huyLuc" is not null "daHuy",
             not exists(select 1 from tap_huan_ket_qua k2 where k2."hocVienId" = k."hocVienId" and k2.lan > k.lan) "laCuoi"
      from tap_huan_ket_qua k join tap_huan_hoc_vien h on h.id = k."hocVienId"
      where k.id = any(${v.ketQuaIds}::text[])
      for update of k`
    if (kq.length !== v.ketQuaIds.length) throw new LoiTh(404, 'Có kết quả không tồn tại')
    for (const k of kq) {
      if (k.dotId !== dotId) throw new LoiTh(409, 'Có kết quả không thuộc đợt này')
      if (k.qd) throw new LoiTh(409, 'Có kết quả đã được công nhận')
      if (k.daHuy) throw new LoiTh(409, 'Có kết quả đã bị huỷ')
      if (!k.laCuoi) throw new LoiTh(409, 'Chỉ công nhận lần kiểm tra cuối của mỗi học viên')
      if (k.nhapBoiId === u.id) throw new LoiTh(403, 'Không công nhận kết quả do chính mình nhập: nhờ người khác nhập hoặc công nhận')
    }
    const daDung = (await tx.$queryRaw<{ n: number }[]>`
      select count(*)::int n from audit_logs where "userId" = ${u.id} and module = 'qlvt/tap-huan'
        and action in ('TAP_HUAN_NHAP_KET_QUA', 'TAP_HUAN_SUA_KET_QUA') and "targetId" = any(${v.ketQuaIds}::text[])`)[0]?.n ?? 0
    if (daDung) throw new LoiTh(403, 'Không công nhận kết quả mình đã nhập hoặc sửa: nhờ lãnh đạo khác công nhận')
    // Lần kiểm tra lại: kiểm lại mốc 05 ngày làm việc (phòng khi ngày bị sửa) — chỉ chặn khi chắc chắn sớm.
    const lai = await tx.$queryRaw<{ ngayKiemTra: string; ngayKetThuc: string }[]>`
      select to_char(k."ngayKiemTra",'YYYY-MM-DD') "ngayKiemTra", to_char(d."ngayKetThuc",'YYYY-MM-DD') "ngayKetThuc"
      from tap_huan_ket_qua k join tap_huan_hoc_vien h on h.id = k."hocVienId" join tap_huan_dot d on d.id = h."dotId"
      where k.id = any(${v.ketQuaIds}::text[]) and k.lan > 1`
    for (const r of lai) {
      const kq = duocKiemTraLai(r.ngayKetThuc, r.ngayKiemTra, LICH_NGHI_CO_DINH)
      if (kq && !kq.duoc) throw new LoiTh(409, `Có lần kiểm tra lại ngày ${r.ngayKiemTra} sớm hơn 05 ngày làm việc sau khi kết thúc đợt`)
    }
    await tx.$executeRaw`
      insert into tap_huan_qd_cong_nhan(id, "dotId", "soQd", "ngayQd", "nguoiKy", "createdById")
      values (${id}, ${dotId}, ${v.soQd}, ${v.ngayQd}::date, ${v.nguoiKy}, ${u.id})`
    await tx.$executeRaw`update tap_huan_ket_qua set "qdCongNhanId" = ${id}, "updatedAt" = now() where id = any(${v.ketQuaIds}::text[])`
  })
  await ghiNhatKy(u, 'TAP_HUAN_CONG_NHAN', id, `đợt ${dotId}, ${v.ketQuaIds.length} kết quả`)
  return { id }
}

// ── Ghi: GCN ───────────────────────────────────────────────────────────────────────────────────────────────
/**
 * Cấp GCN gốc cho các kết quả ĐẠT đã công nhận. Số tuần tự theo năm của ngày cấp, cấp trong khoá tư vấn (không trùng,
 * không nhảy số do đua). Giá trị đến = ngày cấp + 05 năm − 01 ngày; nhân thân trên GCN do trigger chụp từ học viên.
 */
export async function capGcn(u: CurrentUser, dotId: string, v: GcnVao): Promise<{ so: string[] }> {
  const den = giaTriDen(v.ngayCap)
  if (!den) throw new LoiTh(422, 'Ngày cấp không hợp lệ')
  const nam = Number(v.ngayCap.slice(0, 4))
  const so = await giaoDich(async (tx) => {
    await tx.$executeRaw`select pg_advisory_xact_lock(hashtext(${KHOA_SO_GCN}))`
    const kq = await tx.$queryRaw<{ id: string; dotId: string; diem: number; qd: string | null; daCo: boolean }[]>`
      select k.id, h."dotId", k.diem::float8 diem, k."qdCongNhanId" qd,
             exists(select 1 from tap_huan_gcn g where g."ketQuaId" = k.id and g."capLaiTuId" is null) "daCo"
      from tap_huan_ket_qua k join tap_huan_hoc_vien h on h.id = k."hocVienId"
      where k.id = any(${v.ketQuaIds}::text[])
      order by h."hoTen", k.id`
    if (kq.length !== v.ketQuaIds.length) throw new LoiTh(404, 'Có kết quả không tồn tại')
    for (const k of kq) {
      if (k.dotId !== dotId) throw new LoiTh(409, 'Có kết quả không thuộc đợt này')
      if (!k.qd) throw new LoiTh(409, 'Có kết quả chưa có QĐ công nhận')
      if (k.diem < 5) throw new LoiTh(409, 'Có kết quả không đạt (dưới 5 điểm)')
      if (k.daCo) throw new LoiTh(409, 'Có kết quả đã được cấp GCN')
    }
    const daCap = (await tx.$queryRaw<{ s: string }[]>`
      select "soGcn" s from tap_huan_gcn where "soGcn" like ${'%/' + nam + '/%'}`).map((r) => r.s)
    const ra: string[] = []
    for (const k of kq) {
      const s = soGcnTiepTheo(daCap, nam)
      if (!s) throw new LoiTh(409, `Hết số GCN của năm ${nam}`)
      await tx.$executeRaw`
        insert into tap_huan_gcn(id, "ketQuaId", "soGcn", "ngayCap", "giaTriDen", "nguoiKy", "createdById")
        values (${randomUUID()}, ${k.id}, ${s}, ${v.ngayCap}::date, ${den}::date, ${v.nguoiKy}, ${u.id})`
      daCap.push(s); ra.push(s)
    }
    return ra
  })
  await ghiNhatKy(u, 'TAP_HUAN_CAP_GCN', dotId, `${so.length} GCN: ${so[0]}…${so[so.length - 1]}`)
  return { so }
}

export async function thuHoiGcn(u: CurrentUser, dotId: string, id: string, lyDo: string): Promise<void> {
  await giaoDich(async (tx) => {
    const n = await tx.$executeRaw`update tap_huan_gcn set "daThuHoi" = true, "lyDoThuHoi" = ${lyDo} where id = ${id} and not "daThuHoi"
      and "ketQuaId" in (select k.id from tap_huan_ket_qua k join tap_huan_hoc_vien h on h.id = k."hocVienId" where h."dotId" = ${dotId})`
    if (!n) throw new LoiTh(409, 'Không có GCN đang hiệu lực này')
  })
  await ghiNhatKy(u, 'TAP_HUAN_THU_HOI_GCN', id, 'thu hồi')
}

/** Dữ liệu in GCN (đủ số định danh): chỉ gọi sau khi đã kiểm laPhuTrach. Nhân thân lấy từ ảnh chụp trên GCN. */
export type GcnIn = {
  id: string; soGcn: string; hoTen: string; ngaySinh: NgayISO; diaChiThuongTru: string; soDinhDanh: string
  noiTapHuan: string | null; tuNgay: NgayISO; denNgay: NgayISO; ngayCap: NgayISO; giaTriDen: NgayISO; nguoiKy: string | null; daThuHoi: boolean
}
export async function gcnDeIn(u: CurrentUser, ids: string[]): Promise<GcnIn[]> {
  const r = await db.$queryRaw<GcnIn[]>`
    select g.id, g."soGcn", g."hoTen", to_char(g."ngaySinh",'YYYY-MM-DD') "ngaySinh", g."diaChiThuongTru", g."soDinhDanh",
           coalesce(d."diaDiem", d."donViPhoiHop") "noiTapHuan", to_char(d."ngayBatDau",'YYYY-MM-DD') "tuNgay",
           to_char(d."ngayKetThuc",'YYYY-MM-DD') "denNgay", to_char(g."ngayCap",'YYYY-MM-DD') "ngayCap",
           to_char(g."giaTriDen",'YYYY-MM-DD') "giaTriDen", g."nguoiKy", g."daThuHoi"
    from tap_huan_gcn g join tap_huan_ket_qua k on k.id = g."ketQuaId" join tap_huan_hoc_vien h on h.id = k."hocVienId"
    join tap_huan_dot d on d.id = h."dotId"
    where g.id = any(${ids}::text[])
    order by g."soGcn"`
  r.sort((a, b) => {
    const x = phanTichSoGcn(a.soGcn), y = phanTichSoGcn(b.soGcn)
    return x && y ? x.namCap - y.namCap || x.soThuTu - y.soThuTu : a.soGcn.localeCompare(b.soGcn)
  })
  await ghiNhatKy(u, 'TAP_HUAN_IN_GCN', ids[0] ?? '', `${r.length} GCN`)
  return r
}

// ── Phụ trách ──────────────────────────────────────────────────────────────────────────────────────────────
export type PhuTrach = { userId: string; ten: string; email: string; giaoLuc: string; daKhoaMem: boolean }
export async function dsPhuTrach(): Promise<PhuTrach[]> {
  return db.$queryRaw<PhuTrach[]>`
    select p."userId", u.name ten, u.email, to_char(p."giaoLuc" at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD HH24:MI') "giaoLuc", p."daKhoaMem"
    from tap_huan_phu_trach p join users u on u.id = p."userId" order by p."daKhoaMem", u.name`
}

/** Ứng viên phụ trách: tài khoản đang hoạt động thuộc Phòng QLVT. */
export async function ungVienPhuTrach(): Promise<{ id: string; ten: string; email: string }[]> {
  return db.$queryRaw<{ id: string; ten: string; email: string }[]>`
    select u.id, u.name ten, u.email from users u join to_chuc t on t.id = u."toChucId"
    where t.ma = ${PHONG_QLVT} and u."isActive" order by u.name`
}

export async function giaoPhuTrach(u: CurrentUser, userId: string, giao: boolean): Promise<void> {
  await giaoDich(async (tx) => {
    if (giao) {
      const ok = (await tx.$queryRaw<{ ok: boolean }[]>`
        select exists(select 1 from users x join to_chuc t on t.id = x."toChucId" where x.id = ${userId} and x."isActive" and t.ma = ${PHONG_QLVT}) ok`)[0]?.ok
      if (!ok) throw new LoiTh(422, 'Chỉ giao cho tài khoản đang hoạt động của Phòng QLVT')
      await tx.$executeRaw`
        insert into tap_huan_phu_trach("userId", "giaoBoiId") values (${userId}, ${u.id})
        on conflict ("userId") do update set "daKhoaMem" = false, "khoaLuc" = null, "giaoBoiId" = ${u.id}, "giaoLuc" = now()`
    } else {
      const n = await tx.$executeRaw`update tap_huan_phu_trach set "daKhoaMem" = true, "khoaLuc" = now() where "userId" = ${userId} and not "daKhoaMem"`
      if (!n) throw new LoiTh(404, 'Người này không đang phụ trách')
    }
  })
  await ghiNhatKy(u, giao ? 'TAP_HUAN_GIAO_PHU_TRACH' : 'TAP_HUAN_THOI_PHU_TRACH', userId, giao ? 'giao' : 'thôi giao')
}

export { dichLoi as dichLoiTapHuan }
