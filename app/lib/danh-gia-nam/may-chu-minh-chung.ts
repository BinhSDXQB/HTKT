// Tầng máy chủ: tệp đính kèm (minh chứng) của hồ sơ đánh giá cuối năm — bảng office_year_attachments (nháp 059).
// Tệp lưu trên đĩa máy chủ (DANH_GIA_MINH_CHUNG_DIR, mặc định C:\QLHTKT_MinhChung), đọc chữ và phân tích CỤC BỘ
// (lib/danh-gia-nam/minh-chung.ts). Không gửi tệp hay chữ trích ra dịch vụ AI ngoài.
// Quyền: hồ sơ cá nhân theo nap()/xacDinhVaiTro (chỉ hồ sơ CBCCVC); hồ sơ phòng theo quyenTapThe.
// Thêm/gỡ tệp: trong MỘT giao dịch khoá dòng hồ sơ (FOR UPDATE) → kiểm trạng thái + trần số tệp → ghi → nhật ký.
// Chuyển bước (may-chu.ts, may-chu-bieu-mau.ts) UPDATE cùng dòng nên hai việc tuần tự với nhau (sau phản biện Codex).
import 'server-only'
import { randomUUID, createHash } from 'node:crypto'
import { mkdir, writeFile, readFile, unlink } from 'node:fs/promises'
import path from 'node:path'
import * as XLSX from 'xlsx'
import { db } from '@/lib/db'
import { logAction } from '@/lib/audit'
import { MODULES } from '@/lib/permissions'
import type { CurrentUser } from '@/lib/auth'
import { nap, ghiLog, layDuKien, bangMinhChungSanSang, type HoSoDanhGia, type CanBoNgan } from './may-chu'
import { layHoSoTapThe, quyenTapThe } from './may-chu-bieu-mau'
import {
  duoiHopLe, dauTepKhopDuoi, kiemTraZip, phanTichTep, tongHopMinhChung, GIOI_HAN_TEP, LOAI_TEP_CA_NHAN, LOAI_TEP_PHONG, DUOI_DOC_CHU,
  type LoaiTep, type TrangThaiDoc, type PhanTichTep, type TepDaPhanTich, type KetQuaTongHop,
} from './minh-chung'

export function thuMucMinhChung(): string {
  return process.env.DANH_GIA_MINH_CHUNG_DIR || 'C:\\QLHTKT_MinhChung'
}

export { bangMinhChungSanSang }

export type TepMinhChung = {
  id: string; reviewId: string | null; deptReviewId: string | null; nam: number; loai: LoaiTep; congViecId: string | null; moTa: string | null
  tenTep: string; duoiTep: string; kichThuoc: number; sha256: string; trangThaiDoc: TrangThaiDoc; ghiChuDoc: string | null; soTrang: number | null
  phanTich: PhanTichTep; taiLenById: string | null; nguoiTaiLen: string | null; createdAt: Date
}

const COT = `a.id, a."reviewId", a."deptReviewId", a.nam, a.loai, a."congViecId", a."moTa", a."tenTep", a."duoiTep", a."kichThuoc", a.sha256,
  a."trangThaiDoc", a."ghiChuDoc", a."soTrang", a."phanTich", a."taiLenById", u.name "nguoiTaiLen", a."createdAt"`

function hang(r: Record<string, unknown>): TepMinhChung {
  return { ...(r as unknown as TepMinhChung), nam: Number(r.nam), kichThuoc: Number(r.kichThuoc), soTrang: r.soTrang === null ? null : Number(r.soTrang), phanTich: (r.phanTich as PhanTichTep) ?? ({} as PhanTichTep) }
}

export async function danhSachTep(theo: { reviewId: string } | { deptReviewId: string }): Promise<TepMinhChung[]> {
  if (!(await bangMinhChungSanSang())) return []
  const r = 'reviewId' in theo
    ? await db.$queryRawUnsafe<Record<string, unknown>[]>(`select ${COT} from office_year_attachments a left join users u on u.id = a."taiLenById" where a."reviewId" = $1 and a."deletedAt" is null order by a."createdAt"`, theo.reviewId)
    : await db.$queryRawUnsafe<Record<string, unknown>[]>(`select ${COT} from office_year_attachments a left join users u on u.id = a."taiLenById" where a."deptReviewId" = $1 and a."deletedAt" is null order by a."createdAt"`, theo.deptReviewId)
  return r.map(hang)
}

async function noiDungTrich(ids: string[]): Promise<Map<string, string>> {
  if (!ids.length) return new Map()
  const r = await db.$queryRaw<{ id: string; t: string | null }[]>`select id, "noiDungTrich" t from office_year_attachments where id = any(${ids}::text[])`
  return new Map(r.map((x) => [x.id, x.t ?? '']))
}

// ── Đọc chữ ─────────────────────────────────────────────────────────────────
// Máy chủ 6 GB RAM: chặn tệp nén "bom" (kích thước giải nén khai trong thư mục ZIP) và giới hạn số trang PDF đọc.
type PdfTrang = { getTextContent: () => Promise<{ items: { str?: unknown }[] }>; cleanup: () => void }
type PdfDoc = { numPages: number; getPage: (i: number) => Promise<PdfTrang>; cleanup: () => Promise<void> }

async function docPdf(buf: Buffer): Promise<{ text: string; soTrang: number }> {
  const pdfjs = (await import('pdfjs-dist/legacy/build/pdf.mjs')) as unknown as { getDocument: (o: unknown) => { promise: Promise<PdfDoc> } }
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buf), isEvalSupported: false, useSystemFonts: true }).promise
  const parts: string[] = []
  let tong = 0
  try {
    for (let i = 1; i <= Math.min(doc.numPages, GIOI_HAN_TEP.soTrangPdf) && tong < GIOI_HAN_TEP.kyTuTrich; i++) {
      const page = await doc.getPage(i)
      const c = await page.getTextContent()
      const dong = c.items.map((it) => (typeof it.str === 'string' ? it.str : '')).join(' ').trim()
      // Chỉ thêm nhãn trang khi trang CÓ chữ: PDF scan phải ra chuỗi rỗng (lib/rag/extract.ts luôn thêm nhãn nên không dùng)
      if (dong) { parts.push(`[Trang ${i}]\n${dong}`); tong += dong.length }
      page.cleanup()
    }
  } finally { await doc.cleanup() }
  return { text: parts.join('\n\n'), soTrang: doc.numPages }
}

async function docChu(buf: Buffer, duoi: string): Promise<{ trangThai: TrangThaiDoc; text: string; soTrang: number | null; ghiChu: string | null }> {
  if (!(DUOI_DOC_CHU as readonly string[]).includes(duoi)) return { trangThai: 'KHONG_HO_TRO', text: '', soTrang: null, ghiChu: 'Tệp ảnh: hệ thống chưa nhận dạng chữ (OCR).' }
  if (duoi === 'docx' || duoi === 'xlsx') {
    const z = kiemTraZip(buf)
    if (!z.ok) return { trangThai: 'KHONG_DOC_DUOC', text: '', soTrang: null, ghiChu: z.lyDo }
  }
  try {
    let text = ''; let soTrang: number | null = null
    if (duoi === 'xlsx' || duoi === 'xls') {
      const wb = XLSX.read(buf, { type: 'buffer', cellFormula: false, cellNF: false, sheetStubs: false, sheetRows: 5000 })
      text = wb.SheetNames.slice(0, 20).map((s) => `[Sheet ${s}]\n${XLSX.utils.sheet_to_csv(wb.Sheets[s], { blankrows: false, strip: true })}`).join('\n')
    } else if (duoi === 'txt') {
      text = buf.toString('utf8')
    } else if (duoi === 'pdf') {
      const r = await docPdf(buf); text = r.text; soTrang = r.soTrang
      if (r.soTrang > GIOI_HAN_TEP.soTrangPdf && text.trim()) text += `\n[Chỉ đọc ${GIOI_HAN_TEP.soTrangPdf}/${r.soTrang} trang đầu]`
    } else {
      const mammoth = (await import('mammoth')) as unknown as { extractRawText: (o: { buffer: Buffer }) => Promise<{ value?: string }> }
      text = (await mammoth.extractRawText({ buffer: buf })).value ?? ''
    }
    text = text.replace(/\u0000/g, '').slice(0, GIOI_HAN_TEP.kyTuTrich)
    if (!text.replace(/\[(Trang|Sheet) [^\]]*\]/g, '').trim()) return { trangThai: 'KHONG_DOC_DUOC', text: '', soTrang, ghiChu: 'Không có lớp chữ (nhiều khả năng là bản scan).' }
    return { trangThai: 'DA_DOC', text, soTrang, ghiChu: null }
  } catch (e) {
    const m = e instanceof Error ? e.message : String(e)
    return { trangThai: 'KHONG_DOC_DUOC', text: '', soTrang: null, ghiChu: `Lỗi đọc tệp: ${m.slice(0, 120)}` }
  }
}

export type KqTep = { ok: true; id: string } | { ok: false; loi: string }
const KHONG_DUOC = 'Không tìm thấy tệp hoặc bạn không được thao tác trên tệp này ở bước này.'
const DA_KHOA = 'Hồ sơ đã khoá, đổi trạng thái, hoặc đã đủ số tệp tối đa; tải lại trang.'

type DauVaoTai = { file: File; loai: string; congViecId?: string | null; moTa?: string | null }
type Tx = Parameters<Parameters<typeof db.$transaction>[0]>[0]
type HangChen = { id: string; loai: LoaiTep; congViecId: string | null; moTa: string | null; ten: string; duoi: string; kichThuoc: number; sha: string; duongDan: string; doc: Awaited<ReturnType<typeof docChu>>; phanTich: PhanTichTep }

/** Kiểm tệp, đọc chữ, phân tích, ghi đĩa; rồi gọi `chen` trong một giao dịch (trả false nếu hồ sơ đã khoá/đủ tệp → xoá tệp vừa ghi). */
async function luuTep(
  user: CurrentUser, nam: number, v: DauVaoTai, loaiChoPhep: LoaiTep[], ctx: { ten: string; congViec: { id: string; tieuDe: string }[] },
  chen: (p: HangChen, tx: Tx) => Promise<boolean>,
): Promise<KqTep> {
  const f = v.file
  if (!f || typeof f === 'string' || !f.size) return { ok: false, loi: 'Chưa chọn tệp.' }
  if (f.size > GIOI_HAN_TEP.kichThuoc) return { ok: false, loi: `Tệp quá ${Math.round(GIOI_HAN_TEP.kichThuoc / 1048576)} MB.` }
  const ten = path.basename(f.name || 'tep').replace(/[\u0000-\u001f<>:"/\\|?*]/g, '_').slice(0, 200)
  const duoi = duoiHopLe(ten)
  if (!duoi) return { ok: false, loi: 'Chỉ nhận PDF, DOCX, XLSX/XLS, TXT, JPG, PNG.' }
  const loai = v.loai as LoaiTep
  if (!loaiChoPhep.includes(loai)) return { ok: false, loi: 'Loại tài liệu không hợp lệ.' }
  const congViecId = v.congViecId?.trim() || null
  if (congViecId && !ctx.congViec.some((c) => c.id === congViecId)) return { ok: false, loi: 'Nhiệm vụ được chọn không thuộc hồ sơ này.' }
  const buf = Buffer.from(await f.arrayBuffer())
  if (!dauTepKhopDuoi(buf, duoi)) return { ok: false, loi: 'Nội dung tệp không đúng định dạng theo đuôi tệp.' }
  const sha = createHash('sha256').update(buf).digest('hex')
  const id = randomUUID()
  const doc = await docChu(buf, duoi)
  const phanTich = phanTichTep({ id, tenTep: ten, loai, trangThaiDoc: doc.trangThai, ghiChuDoc: doc.ghiChu, congViecId, noiDung: doc.text }, { nam, ...ctx })
  const duongDan = path.posix.join(String(nam), `${id}.${duoi}`)
  const day = path.join(thuMucMinhChung(), String(nam))
  await mkdir(day, { recursive: true })
  const dich = path.join(day, `${id}.${duoi}`)
  let duoc = false
  try {
    await writeFile(dich, buf, { flag: 'wx' })
    duoc = await db.$transaction((tx) => chen({ id, loai, congViecId, moTa: v.moTa?.trim().slice(0, 500) || null, ten, duoi, kichThuoc: buf.length, sha, duongDan, doc, phanTich }, tx))
  } finally {
    if (!duoc) await unlink(dich).catch(() => {})
  }
  if (!duoc) return { ok: false, loi: DA_KHOA }
  // Nhật ký hệ thống chỉ ghi loại tài liệu (không ghi tên tệp tự do); nhật ký nghiệp vụ đã ghi trong giao dịch
  await logAction({ userId: user.id, action: 'DANH_GIA_NAM_TAI_MINH_CHUNG', module: MODULES.OFFICE, targetId: id, targetType: 'office_year_attachments', detail: loai })
  return { ok: true, id }
}

const MO_CA_NHAN_CHINH_CHU = ['DU_THAO', 'TU_DANH_GIA']
const MO_CA_NHAN_QUAN_LY = ['DU_THAO', 'TU_DANH_GIA', 'GUI_NHAN_XET', 'TONG_HOP', 'HOP_DANH_GIA']
const MO_PHONG = ['DU_THAO', 'TU_DANH_GIA', 'GUI_NHAN_XET', 'TONG_HOP', 'HOP_DANH_GIA']

/** Trạng thái hồ sơ cá nhân mà người này còn được thêm/xoá tệp (rỗng = không được). */
export function trangThaiDuocSuaTep(vaiTro: string[]): string[] {
  if (vaiTro.includes('NGUOI_NHAN_XET') || vaiTro.includes('THU_KY_TONG_HOP')) return MO_CA_NHAN_QUAN_LY
  if (vaiTro.includes('CHINH_CHU')) return MO_CA_NHAN_CHINH_CHU
  return []
}

export async function quyenTepCaNhan(user: CurrentUser, reviewId: string) {
  const n = await nap(user, reviewId)
  if (!n || !n.xem) return null
  const mo = n.hs.loaiHoSo === 'CBCCVC' ? trangThaiDuocSuaTep(n.vaiTro) : []
  return { ...n, moTrangThai: mo, duocThem: mo.includes(n.hs.trangThai), laQuanLy: n.vaiTro.includes('THU_KY_TONG_HOP') }
}

/** Khoá dòng hồ sơ (cá nhân hoặc phòng) trong giao dịch; trả trạng thái mới nhất + số tệp đang có, null nếu không còn. */
async function khoaHoSo(tx: Tx, theo: { reviewId: string } | { deptReviewId: string }): Promise<{ trangThai: string; soTep: number } | null> {
  const r = 'reviewId' in theo
    ? await tx.$queryRaw<{ trangThai: string }[]>`select "trangThai" from office_year_reviews where id = ${theo.reviewId} for update`
    : await tx.$queryRaw<{ trangThai: string }[]>`select "trangThai" from office_year_dept_reviews where id = ${theo.deptReviewId} for update`
  if (!r[0]) return null
  const n = 'reviewId' in theo
    ? await tx.$queryRaw<{ n: number }[]>`select count(*)::int n from office_year_attachments where "reviewId" = ${theo.reviewId} and "deletedAt" is null`
    : await tx.$queryRaw<{ n: number }[]>`select count(*)::int n from office_year_attachments where "deptReviewId" = ${theo.deptReviewId} and "deletedAt" is null`
  return { trangThai: r[0].trangThai, soTep: n[0]?.n ?? 0 }
}

export async function taiLenCaNhan(user: CurrentUser, reviewId: string, v: DauVaoTai): Promise<KqTep> {
  if (!(await bangMinhChungSanSang())) return { ok: false, loi: 'Chưa áp migration 059 (tệp minh chứng).' }
  const q = await quyenTepCaNhan(user, reviewId)
  if (!q) return { ok: false, loi: 'Không có hồ sơ hoặc không có quyền.' }
  if (q.hs.loaiHoSo !== 'CBCCVC') return { ok: false, loi: 'Chỉ đính kèm minh chứng cho hồ sơ đánh giá công chức, viên chức.' }
  if (!q.duocThem) return { ok: false, loi: 'Bạn không được thêm tệp ở bước này.' }
  const du = await layDuKien(q.cb, q.hs.nam)
  const mo = q.moTrangThai, hsId = q.hs.id, nam = q.hs.nam
  return luuTep(user, nam, v, LOAI_TEP_CA_NHAN, { ten: q.cb.hoTen, congViec: du.congViec }, async (p, tx) => {
    const k = await khoaHoSo(tx, { reviewId: hsId })
    if (!k || !mo.includes(k.trangThai) || k.soTep >= GIOI_HAN_TEP.soTepMoiHoSo) return false
    await tx.$executeRaw`
      insert into office_year_attachments (id, "reviewId", nam, loai, "congViecId", "moTa", "tenTep", "duoiTep", "kichThuoc", sha256, "duongDan", "trangThaiDoc", "ghiChuDoc", "soTrang", "noiDungTrich", "phanTich", "taiLenById")
      values (${p.id}, ${hsId}, ${nam}, ${p.loai}, ${p.congViecId}, ${p.moTa}, ${p.ten}, ${p.duoi}, ${p.kichThuoc}, ${p.sha}, ${p.duongDan}, ${p.doc.trangThai}, ${p.doc.ghiChu}, ${p.doc.soTrang}, ${p.doc.text || null}, ${JSON.stringify(p.phanTich)}::jsonb, ${user.id})`
    await ghiLog(hsId, 'SUA_NOI_DUNG', user.id, { chiTiet: { themMinhChung: p.id } }, tx)
    return true
  })
}

export async function taiLenPhong(user: CurrentUser, toChucId: string, nam: number, v: DauVaoTai): Promise<KqTep> {
  if (!(await bangMinhChungSanSang())) return { ok: false, loi: 'Chưa áp migration 059 (tệp minh chứng).' }
  const quyen = await quyenTapThe(user, toChucId)
  if (!quyen.soan) return { ok: false, loi: 'Chỉ Trưởng phòng của phòng này hoặc Văn phòng Sở được đính kèm tài liệu của phòng.' }
  const h = await layHoSoTapThe(toChucId, nam)
  if (!h) return { ok: false, loi: 'Chưa lập hồ sơ tập thể (Mẫu 01) của phòng năm này.' }
  const tc = await db.toChuc.findUnique({ where: { id: toChucId }, select: { ten: true } })
  const cv = await congViecPhong(toChucId, nam)
  return luuTep(user, nam, v, LOAI_TEP_PHONG, { ten: tc?.ten ?? '', congViec: cv }, async (p, tx) => {
    const k = await khoaHoSo(tx, { deptReviewId: h.id })
    if (!k || !MO_PHONG.includes(k.trangThai) || k.soTep >= GIOI_HAN_TEP.soTepMoiHoSo) return false
    await tx.$executeRaw`
      insert into office_year_attachments (id, "deptReviewId", nam, loai, "congViecId", "moTa", "tenTep", "duoiTep", "kichThuoc", sha256, "duongDan", "trangThaiDoc", "ghiChuDoc", "soTrang", "noiDungTrich", "phanTich", "taiLenById")
      values (${p.id}, ${h.id}, ${nam}, ${p.loai}, ${p.congViecId}, ${p.moTa}, ${p.ten}, ${p.duoi}, ${p.kichThuoc}, ${p.sha}, ${p.duongDan}, ${p.doc.trangThai}, ${p.doc.ghiChu}, ${p.doc.soTrang}, ${p.doc.text || null}, ${JSON.stringify(p.phanTich)}::jsonb, ${user.id})`
    return true
  })
}

async function congViecPhong(toChucId: string, nam: number) {
  const GIO_VN = 7 * 3600 * 1000
  const dau = new Date(Date.UTC(nam, 0, 1)); const cuoi = new Date(Date.UTC(nam + 1, 0, 1))
  return db.congViec.findMany({
    where: { toChucId, deletedAt: null, OR: [{ ngayHetHan: { gte: dau, lt: cuoi } }, { createdAt: { gte: new Date(dau.getTime() - GIO_VN), lt: new Date(cuoi.getTime() - GIO_VN) } }] },
    select: { id: true, tieuDe: true, trangThai: true, dinhKem: true, ngayHoanThanh: true },
  })
}

type HangQuyen = { id: string; reviewId: string | null; deptReviewId: string | null; taiLenById: string | null; duongDan: string; tenTep: string; duoiTep: string }
async function layHangQuyen(id: string): Promise<HangQuyen | null> {
  const r = await db.$queryRaw<HangQuyen[]>`select id, "reviewId", "deptReviewId", "taiLenById", "duongDan", "tenTep", "duoiTep" from office_year_attachments where id = ${id} and "deletedAt" is null`
  return r[0] ?? null
}

/**
 * Xoá mềm: người tải lên (khi còn quyền thêm tệp) hoặc thư ký tổng hợp / người soạn của phòng; bắt buộc lý do.
 * Không có tệp và không có quyền trả CÙNG một thông báo (không lộ id tệp có tồn tại).
 */
export async function xoaTep(user: CurrentUser, id: string, lyDo: string): Promise<KqTep> {
  if (!(await bangMinhChungSanSang())) return { ok: false, loi: 'Chưa áp migration 059.' }
  if (!lyDo.trim()) return { ok: false, loi: 'Cần ghi lý do gỡ tệp.' }
  const ly = lyDo.trim().slice(0, 500)
  const t = await layHangQuyen(id)
  if (!t) return { ok: false, loi: KHONG_DUOC }
  let mo: string[] = []
  if (t.reviewId) {
    const q = await quyenTepCaNhan(user, t.reviewId)
    if (!q || !q.duocThem || !(q.laQuanLy || t.taiLenById === user.id)) return { ok: false, loi: KHONG_DUOC }
    mo = q.moTrangThai
  } else if (t.deptReviewId) {
    const d = await db.$queryRaw<{ toChucId: string }[]>`select "toChucId" from office_year_dept_reviews where id = ${t.deptReviewId}`
    if (!d[0] || !(await quyenTapThe(user, d[0].toChucId)).soan) return { ok: false, loi: KHONG_DUOC }
    mo = MO_PHONG
  }
  const duoc = await db.$transaction(async (tx) => {
    const k = await khoaHoSo(tx, t.reviewId ? { reviewId: t.reviewId } : { deptReviewId: t.deptReviewId! })
    if (!k || !mo.includes(k.trangThai)) return false
    const so = await tx.$executeRaw`update office_year_attachments set "deletedAt" = now(), "deletedById" = ${user.id}, "lyDoXoa" = ${ly} where id = ${id} and "deletedAt" is null`
    if (so !== 1) return false
    if (t.reviewId) await ghiLog(t.reviewId, 'SUA_NOI_DUNG', user.id, { chiTiet: { goMinhChung: id }, lyDo: ly }, tx)
    return true
  })
  if (!duoc) return { ok: false, loi: 'Hồ sơ đã khoá hoặc tệp vừa được gỡ; tải lại trang.' }
  await logAction({ userId: user.id, action: 'DANH_GIA_NAM_GO_MINH_CHUNG', module: MODULES.OFFICE, targetId: id, targetType: 'office_year_attachments' })
  return { ok: true, id }
}

const MIME: Record<string, string> = {
  pdf: 'application/pdf', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', xls: 'application/vnd.ms-excel',
  txt: 'text/plain; charset=utf-8', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png',
}

/** Đọc tệp để tải về: quyền xem hồ sơ cá nhân (nap().xem) hoặc quyền xem hồ sơ phòng. Không có quyền = 404. */
export async function docTepTaiVe(user: CurrentUser, id: string): Promise<{ ok: true; buf: Buffer; ten: string; mime: string } | { ok: false; ma: number }> {
  if (!(await bangMinhChungSanSang())) return { ok: false, ma: 503 }
  const t = await layHangQuyen(id)
  if (!t) return { ok: false, ma: 404 }
  if (t.reviewId) {
    const n = await nap(user, t.reviewId)
    if (!n || !n.xem) return { ok: false, ma: 404 }
  } else {
    const d = await db.$queryRaw<{ toChucId: string }[]>`select "toChucId" from office_year_dept_reviews where id = ${t.deptReviewId}`
    if (!d[0] || !(await quyenTapThe(user, d[0].toChucId)).xem) return { ok: false, ma: 404 }
  }
  const goc = path.resolve(thuMucMinhChung())
  const dich = path.resolve(goc, t.duongDan)
  if (!dich.startsWith(goc + path.sep)) return { ok: false, ma: 404 }
  try {
    const buf = await readFile(dich)
    await logAction({ userId: user.id, action: 'DANH_GIA_NAM_TAI_VE_MINH_CHUNG', module: MODULES.OFFICE, targetId: id, targetType: 'office_year_attachments' })
    return { ok: true, buf, ten: t.tenTep, mime: MIME[t.duoiTep] ?? 'application/octet-stream' }
  } catch { return { ok: false, ma: 410 } }
}

// ── Tổng hợp, kết luận ─────────────────────────────────────────────────────
async function demTrungHoSoKhac(tep: TepMinhChung[], nam: number, theo: { reviewId?: string; deptReviewId?: string }): Promise<Record<string, number>> {
  if (!tep.length) return {}
  const sha = [...new Set(tep.map((t) => t.sha256))]
  const r = await db.$queryRaw<{ sha256: string; n: number }[]>`
    select sha256, count(distinct coalesce("reviewId", "deptReviewId"))::int n from office_year_attachments
    where nam = ${nam} and "deletedAt" is null and sha256 = any(${sha}::text[])
      and not ("reviewId" is not distinct from ${theo.reviewId ?? null}::text and "deptReviewId" is not distinct from ${theo.deptReviewId ?? null}::text)
    group by sha256`
  return Object.fromEntries(r.map((x) => [x.sha256, x.n]))
}

async function tepDaPhanTich(tep: TepMinhChung[], nam: number, ten: string, congViec: { id: string; tieuDe: string }[]): Promise<TepDaPhanTich[]> {
  const nd = await noiDungTrich(tep.map((t) => t.id))
  // Phân tích lại theo danh sách nhiệm vụ HIỆN TẠI (nhiệm vụ có thể thêm sau lúc tải tệp)
  return tep.map((t) => {
    const dv = { id: t.id, tenTep: t.tenTep, loai: t.loai, trangThaiDoc: t.trangThaiDoc, ghiChuDoc: t.ghiChuDoc, congViecId: t.congViecId, noiDung: nd.get(t.id) ?? '' }
    return { ...dv, sha256: t.sha256, phanTich: phanTichTep(dv, { nam, ten, congViec }) }
  })
}

/**
 * Nghiên cứu, phân tích, tổng hợp, kết luận đề xuất cho hồ sơ cá nhân. Gọi sau khi đã kiểm quyền xem.
 * kiemTrung: đối chiếu trùng tệp với hồ sơ khác — chỉ bật cho người nhận xét/quản lý (chính chủ không dò được tệp có ở hồ sơ người khác).
 */
export async function phanTichCaNhan(hs: HoSoDanhGia, cb: CanBoNgan, o: { kiemTrung: boolean }): Promise<{ tep: TepMinhChung[]; kq: KetQuaTongHop; phanTichMoi: Map<string, PhanTichTep> } | null> {
  if (hs.loaiHoSo !== 'CBCCVC' || !(await bangMinhChungSanSang())) return null
  const tep = await danhSachTep({ reviewId: hs.id })
  const du = await layDuKien(cb, hs.nam)
  const daPt = await tepDaPhanTich(tep, hs.nam, cb.hoTen, du.congViec)
  const kq = tongHopMinhChung({
    nam: hs.nam, doiTuong: 'CA_NHAN', ten: cb.hoTen, tep: daPt,
    congViec: du.congViec.map((c) => ({ id: c.id, tieuDe: c.tieuDe, trangThai: c.trangThai, soTepCongViec: c.soTepCongViec ?? 0 })),
    tuDanhGia: [hs.tuDanhGia.noiDung, ...Object.values(hs.bieuMau.phanA ?? {})].filter(Boolean).join('\n'),
    trungHoSoKhac: o.kiemTrung ? await demTrungHoSoKhac(tep, hs.nam, { reviewId: hs.id }) : {},
  })
  return { tep, kq, phanTichMoi: new Map(daPt.map((t) => [t.id, t.phanTich])) }
}

/**
 * Hồ sơ phòng: phân tích tệp của phòng + số đếm tệp của các hồ sơ cá nhân trong phòng (không lộ nội dung).
 * kiemTrung: đối chiếu trùng tệp với hồ sơ khác — chỉ bật cho người soạn/duyệt (Phó phòng chỉ xem thì không).
 */
export async function phanTichPhong(toChucId: string, nam: number, o: { kiemTrung: boolean }): Promise<{
  tep: TepMinhChung[]; kq: KetQuaTongHop; phanTichMoi: Map<string, PhanTichTep>; congViec: { id: string; tieuDe: string }[]; caNhan: { soHoSo: number; coTep: number; tongTep: number; khongDoc: number }
} | null> {
  if (!(await bangMinhChungSanSang())) return null
  const h = await layHoSoTapThe(toChucId, nam)
  if (!h) return null
  const tc = await db.toChuc.findUnique({ where: { id: toChucId }, select: { ten: true } })
  const tep = await danhSachTep({ deptReviewId: h.id })
  const cv = await congViecPhong(toChucId, nam)
  const daPt = await tepDaPhanTich(tep, nam, tc?.ten ?? '', cv)
  const cuoi = Date.UTC(nam + 1, 0, 1) - 7 * 3600 * 1000
  const kq = tongHopMinhChung({
    nam, doiTuong: 'PHONG', ten: tc?.ten ?? '', tep: daPt,
    congViec: cv.map((c) => ({ id: c.id, tieuDe: c.tieuDe, trangThai: c.trangThai === 'HOAN_THANH' && c.ngayHoanThanh && c.ngayHoanThanh.getTime() >= cuoi ? 'DANG_LAM' : c.trangThai, soTepCongViec: c.dinhKem.length })),
    trungHoSoKhac: o.kiemTrung ? await demTrungHoSoKhac(tep, nam, { deptReviewId: h.id }) : {},
  })
  const cn = await db.$queryRaw<{ soHoSo: number; coTep: number; tongTep: number; khongDoc: number }[]>`
    select count(distinct r.id)::int "soHoSo", count(distinct a."reviewId")::int "coTep", count(a.id)::int "tongTep",
      count(a.id) filter (where a."trangThaiDoc" <> 'DA_DOC')::int "khongDoc"
    from office_year_reviews r left join office_year_attachments a on a."reviewId" = r.id and a."deletedAt" is null
    where r.nam = ${nam} and r."toChucId" = ${toChucId} and r."loaiHoSo" = 'CBCCVC'`
  return { tep, kq, phanTichMoi: new Map(daPt.map((t) => [t.id, t.phanTich])), congViec: cv.map((c) => ({ id: c.id, tieuDe: c.tieuDe })), caNhan: cn[0] ?? { soHoSo: 0, coTep: 0, tongTep: 0, khongDoc: 0 } }
}
