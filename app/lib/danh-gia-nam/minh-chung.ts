// Phân tích tệp đính kèm (minh chứng) của hồ sơ đánh giá cuối năm — CHẠY CỤC BỘ, hàm thuần.
// Không gọi AI ngoài, không gửi dữ liệu nhân sự ra ngoài. Chỉ dùng quy tắc trên chữ trích được từ tệp:
//   nghiên cứu (đọc từng tệp) → phân tích (năm, họ tên, số hiệu văn bản, nhiệm vụ khớp) →
//   tổng hợp (nhiệm vụ có/thiếu minh chứng, ý tự đánh giá có/chưa có căn cứ, tệp trùng) →
//   kết luận ĐỀ XUẤT về mức đầy đủ của minh chứng. KHÔNG kết luận xếp loại; người có thẩm quyền quyết định.
// Mọi khớp là khớp từ khoá (không hiểu ngữ nghĩa) nên chỉ sinh CẢNH BÁO, không chặn trình phê duyệt.
import type { VanDe } from './kiem-tra'

export type LoaiTep = 'BAO_CAO_CA_NHAN' | 'MINH_CHUNG' | 'BAO_CAO_PHONG' | 'BIEN_BAN' | 'KHAC'
export const LOAI_TEP_LABEL: Record<LoaiTep, string> = {
  BAO_CAO_CA_NHAN: 'Báo cáo tự đánh giá của cá nhân',
  MINH_CHUNG: 'Minh chứng kết quả nhiệm vụ',
  BAO_CAO_PHONG: 'Báo cáo tổng kết của phòng/đơn vị',
  BIEN_BAN: 'Biên bản họp đã ký',
  KHAC: 'Tài liệu khác',
}
export const LOAI_TEP_CA_NHAN: LoaiTep[] = ['BAO_CAO_CA_NHAN', 'MINH_CHUNG', 'KHAC']
export const LOAI_TEP_PHONG: LoaiTep[] = ['BAO_CAO_PHONG', 'BIEN_BAN', 'MINH_CHUNG', 'KHAC']

export type TrangThaiDoc = 'DA_DOC' | 'KHONG_DOC_DUOC' | 'KHONG_HO_TRO'
export const DUOI_DOC_CHU = ['pdf', 'docx', 'xlsx', 'xls', 'txt'] as const
export const DUOI_CHO_PHEP = [...DUOI_DOC_CHU, 'jpg', 'jpeg', 'png'] as const
export const GIOI_HAN_TEP = { kichThuoc: 9 * 1024 * 1024, soTepMoiHoSo: 30, kyTuTrich: 200_000, soTrangPdf: 80, giaiNenZip: 60 * 1024 * 1024, soMucZip: 3000 }

/**
 * Kiểm thư mục trung tâm của tệp ZIP (DOCX/XLSX) TRƯỚC khi giải nén: tổng kích thước giải nén khai báo và số mục.
 * Chặn "bom nén" (tệp nhỏ giải nén ra hàng GB) làm cạn RAM máy chủ. Không đọc được cấu trúc → từ chối đọc chữ.
 */
export function kiemTraZip(buf: Uint8Array, gh = GIOI_HAN_TEP): { ok: true; tong: number; soMuc: number } | { ok: false; lyDo: string } {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength)
  // End of central directory: chữ ký 0x06054b50, nằm trong 22 + 65535 byte cuối
  let eocd = -1
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 65535); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break }
  if (eocd < 0) return { ok: false, lyDo: 'Tệp nén hỏng (không thấy thư mục ZIP).' }
  const soMuc = dv.getUint16(eocd + 10, true)
  let p = dv.getUint32(eocd + 16, true)
  if (soMuc === 0xffff || p === 0xffffffff) return { ok: false, lyDo: 'Tệp nén ZIP64: không đọc nội dung.' }
  if (soMuc > gh.soMucZip) return { ok: false, lyDo: `Tệp nén có quá nhiều mục (${soMuc}).` }
  let tong = 0
  for (let k = 0; k < soMuc; k++) {
    if (p + 46 > buf.length || dv.getUint32(p, true) !== 0x02014b50) return { ok: false, lyDo: 'Tệp nén hỏng (thư mục ZIP sai).' }
    tong += dv.getUint32(p + 24, true)
    if (tong > gh.giaiNenZip) return { ok: false, lyDo: `Nội dung giải nén quá lớn (> ${Math.round(gh.giaiNenZip / 1048576)} MB): không đọc để bảo vệ máy chủ.` }
    p += 46 + dv.getUint16(p + 28, true) + dv.getUint16(p + 30, true) + dv.getUint16(p + 32, true)
  }
  return { ok: true, tong, soMuc }
}

/** Đuôi tệp hợp lệ (chữ thường) hoặc null. */
export function duoiHopLe(ten: string): (typeof DUOI_CHO_PHEP)[number] | null {
  const d = (ten.split('.').pop() ?? '').toLowerCase()
  return (DUOI_CHO_PHEP as readonly string[]).includes(d) && ten.includes('.') ? (d as (typeof DUOI_CHO_PHEP)[number]) : null
}

/** Nội dung đầu tệp có đúng loại đã khai theo đuôi không (chặn đổi đuôi tệp thực thi thành .pdf…). */
export function dauTepKhopDuoi(buf: Uint8Array, duoi: string): boolean {
  const b = (i: number) => buf[i]
  const bat = (sig: number[]) => sig.every((v, i) => b(i) === v)
  switch (duoi) {
    case 'pdf': return bat([0x25, 0x50, 0x44, 0x46]) // %PDF
    case 'docx': case 'xlsx': return bat([0x50, 0x4b, 0x03, 0x04]) // zip
    case 'xls': return bat([0xd0, 0xcf, 0x11, 0xe0])
    case 'png': return bat([0x89, 0x50, 0x4e, 0x47])
    case 'jpg': case 'jpeg': return bat([0xff, 0xd8, 0xff])
    case 'txt': { const n = Math.min(buf.length, 8192); for (let i = 0; i < n; i++) if (buf[i] === 0) return false; return true }
    default: return false
  }
}

export const boDau = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase()

const TU_DUNG = new Set(('va cua cac nhung mot la co duoc cho voi ve theo tai trong tren duoi den tu nay do khi da dang se '
  + 'viec nam thang ngay so ban bao cao phong nguoi cong tac thuc hien nhiem vu noi dung ket qua tren dia '
  + 'lam de nhu vao ra hon rat cung cap can phai').split(' '))

/** Từ khoá có nghĩa (bỏ dấu, bỏ hư từ, bỏ số ngắn) — dùng để khớp tên nhiệm vụ / ý tự đánh giá với chữ trong tệp. */
export function tuKhoa(s: string): string[] {
  const out = new Set<string>()
  for (const t of boDau(s).split(/[^a-z0-9]+/)) {
    if (t.length < 2 || TU_DUNG.has(t)) continue
    if (/^\d+$/.test(t) && t.length < 3) continue
    out.add(t)
  }
  return [...out]
}

export type PhanTichTep = {
  namNhac: number[]
  thuocNam: 'CO' | 'KHONG' | 'KHONG_RO'
  /** Tệp có nhắc họ tên người được đánh giá (hoặc tên phòng với hồ sơ tập thể); null = không có chữ để đọc */
  coTen: boolean | null
  soHieu: string[]
  trichYeu: string | null
  nhiemVuKhop: { id: string; tieuDe: string; tyLe: number }[]
  /** Tệp được gắn với một nhiệm vụ: chữ trong tệp có nhắc nhiệm vụ đó không (null = không gắn / không đọc được) */
  ganDungViec: boolean | null
  doTinCay: 'CAO' | 'TRUNG_BINH' | 'THAP'
  lyDo: string[]
}

export type TepDauVao = {
  id: string; tenTep: string; loai: LoaiTep; trangThaiDoc: TrangThaiDoc; ghiChuDoc?: string | null
  congViecId?: string | null; noiDung?: string | null
}
export type NguCanhPhanTich = {
  nam: number
  /** họ tên cán bộ (hồ sơ cá nhân) hoặc tên phòng (hồ sơ tập thể) */
  ten: string
  congViec: { id: string; tieuDe: string }[]
}

const NGUONG_KHOP = 0.6

function tachNam(text: string): number[] {
  const dem = new Map<number, number>()
  // Năm đứng riêng (không dính số khác: 1.2026.000, 12,2026) hoặc cuối ngày dạng 31.12.2026
  const them = (v: string) => { const n = Number(v); if (n >= 2000 && n <= 2100) dem.set(n, (dem.get(n) ?? 0) + 1) }
  for (const m of text.matchAll(/(?<!\d|\d[.,])(20\d{2})(?!\d|[.,]\d)/g)) them(m[1])
  for (const m of text.matchAll(/(?<![\d.])\d{1,2}\.\d{1,2}\.(20\d{2})(?!\d|[.,]\d)/g)) them(m[1])
  return [...dem.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]).slice(0, 5).map((x) => x[0])
}

function tachSoHieu(text: string): string[] {
  const ra = new Set<string>()
  for (const m of text.matchAll(/(?<![\p{L}\d])(\d{1,5})\s*\/\s*(?:(20\d{2})\s*\/\s*)?([A-ZĐ]{1,8}(?:-[A-ZĐ0-9]{1,10}){0,4})(?![\p{L}\d])/gu)) {
    ra.add(`${m[1]}/${m[2] ? m[2] + '/' : ''}${m[3]}`)
    if (ra.size >= 10) break
  }
  return [...ra]
}

function tachTrichYeu(text: string): string | null {
  const dong = text.split(/\r?\n/).map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean)
  const vv = dong.find((d) => /^(v\/v|về việc)\b/i.test(d) || /\bV\/v\b/.test(d))
  const chon = vv ?? dong.find((d) => d.length >= 20 && !/^\[Trang \d+\]$/.test(d))
  return chon ? chon.slice(0, 200) : null
}

function tyLeKhop(tk: string[], tap: Set<string>): number {
  if (!tk.length) return 0
  return tk.filter((t) => tap.has(t)).length / tk.length
}

/** Nghiên cứu + phân tích MỘT tệp. */
export function phanTichTep(t: TepDauVao, ctx: NguCanhPhanTich): PhanTichTep {
  const lyDo: string[] = []
  const text = t.trangThaiDoc === 'DA_DOC' ? (t.noiDung ?? '') : ''
  if (!text.trim()) {
    lyDo.push(t.trangThaiDoc === 'KHONG_HO_TRO' ? 'Tệp ảnh/định dạng không đọc chữ: cần người xem trực tiếp.' : `Không đọc được chữ trong tệp${t.ghiChuDoc ? ` (${t.ghiChuDoc})` : ''}.`)
    return { namNhac: [], thuocNam: 'KHONG_RO', coTen: null, soHieu: [], trichYeu: null, nhiemVuKhop: [], ganDungViec: null, doTinCay: 'THAP', lyDo }
  }
  const namNhac = tachNam(text)
  const thuocNam = namNhac.includes(ctx.nam) ? 'CO' : namNhac.length ? 'KHONG' : 'KHONG_RO'
  if (thuocNam === 'KHONG') lyDo.push(`Tệp chỉ nhắc năm ${namNhac.join(', ')}, không nhắc năm ${ctx.nam}.`)
  if (thuocNam === 'KHONG_RO') lyDo.push('Không thấy năm trong tệp.')
  const textBo = boDau(text).replace(/\s+/g, ' ')
  const ten = boDau(ctx.ten).replace(/\s+/g, ' ').trim()
  const coTen = ten.length > 0 && textBo.includes(ten)
  if (!coTen) lyDo.push(`Tệp không nhắc "${ctx.ten}".`)
  const tap = new Set(tuKhoa(text))
  const nhiemVuKhop = ctx.congViec
    .map((c) => { const tk = tuKhoa(c.tieuDe); return { id: c.id, tieuDe: c.tieuDe, tyLe: tk.length >= 2 ? tyLeKhop(tk, tap) : 0 } })
    .filter((x) => x.tyLe >= NGUONG_KHOP)
    .sort((a, b) => b.tyLe - a.tyLe)
    .slice(0, 20)
    .map((x) => ({ ...x, tyLe: Math.round(x.tyLe * 100) / 100 }))
  let ganDungViec: boolean | null = null
  if (t.congViecId) {
    ganDungViec = nhiemVuKhop.some((x) => x.id === t.congViecId)
    if (!ganDungViec) lyDo.push('Tệp được gắn với một nhiệm vụ nhưng không nhắc nhiệm vụ đó.')
  }
  const soHieu = tachSoHieu(text)
  const coCanCu = nhiemVuKhop.length > 0 || soHieu.length > 0
  const doTinCay: PhanTichTep['doTinCay'] =
    thuocNam === 'KHONG' || ganDungViec === false ? 'THAP'
      : thuocNam === 'CO' && coTen && coCanCu ? 'CAO'
        : 'TRUNG_BINH'
  return { namNhac, thuocNam, coTen, soHieu, trichYeu: tachTrichYeu(text), nhiemVuKhop, ganDungViec, doTinCay, lyDo }
}

// ── Tổng hợp + kết luận ─────────────────────────────────────────────────────
export type TepDaPhanTich = TepDauVao & { sha256: string; phanTich: PhanTichTep }
export type DauVaoTongHop = {
  nam: number
  doiTuong: 'CA_NHAN' | 'PHONG'
  ten: string
  tep: TepDaPhanTich[]
  /** soTepCongViec: số tệp đính kèm sẵn ở mục Công việc (hệ thống KHÔNG đọc nội dung các tệp đó) */
  congViec: { id: string; tieuDe: string; trangThai: string; soTepCongViec: number }[]
  tuDanhGia?: string | null
  /** sha256 → số hồ sơ KHÁC (cùng năm) cũng dùng tệp này */
  trungHoSoKhac?: Record<string, number>
}
export type MucDayDu = 'DAY_DU' | 'TUONG_DOI' | 'CHUA_DU' | 'CHUA_CO'
export const MUC_DAY_DU_LABEL: Record<MucDayDu, string> = {
  DAY_DU: 'Minh chứng tương đối đầy đủ, khớp với nhiệm vụ',
  TUONG_DOI: 'Có minh chứng nhưng còn thiếu hoặc chưa rõ một phần',
  CHUA_DU: 'Minh chứng chưa đủ hoặc có điểm cần làm rõ',
  CHUA_CO: 'Chưa có minh chứng để phân tích',
}
export type KetQuaTongHop = {
  soTep: number; soDaDoc: number; soKhongDoc: number; soNgoaiNam: number; soTinCayCao: number
  nhiemVuCoMinhChung: { id: string; tieuDe: string; tep: string[]; chiCoTepCongViec: boolean }[]
  nhiemVuXongChuaMinhChung: { id: string; tieuDe: string }[]
  yCoCanCu: { cau: string; tep: string }[]
  yChuaCanCu: string[]
  tepTrung: { tenTep: string; soHoSoKhac: number }[]
  ketLuan: { muc: MucDayDu; noiDung: string[] }
  vanDe: VanDe[]
}

const TU_KHANG_DINH = new Set('toi hoan thanh chu tri dung han tot xuat sac kip thoi dam bao luon nghiem tuc hieu qua'.split(' '))
const TIN_HIEU_KHANG_DINH = /(hoan thanh|chu tri|tham muu|tham dinh|ban hanh|dat|xu ly|giai quyet|trien khai|to chuc|thuc hien|\d{2,})/

/** Tách các ý có tính khẳng định trong tự đánh giá (đủ dài, có động từ kết quả hoặc con số). */
export function tachYKhangDinh(tuDanhGia: string): string[] {
  return tuDanhGia.split(/(?<=[.;!?])\s+|\n+|^\s*[-•+*]\s+/m)
    .map((c) => c.replace(/^\s*[-•+*\d.)]+\s*/, '').trim())
    .filter((c) => c.length >= 25 && tuKhoa(c).length >= 4 && TIN_HIEU_KHANG_DINH.test(boDau(c)))
    .slice(0, 40)
}

export function tongHopMinhChung(d: DauVaoTongHop): KetQuaTongHop {
  const vanDe: VanDe[] = []
  const tenViTri = (t: TepDaPhanTich) => `Minh chứng › ${t.tenTep}`
  const docDuoc = d.tep.filter((t) => t.trangThaiDoc === 'DA_DOC' && (t.noiDung ?? '').trim())
  for (const t of d.tep) {
    if (t.trangThaiDoc !== 'DA_DOC' || !(t.noiDung ?? '').trim()) {
      vanDe.push({ ma: 'MINH_CHUNG_KHONG_DOC_DUOC', mucDo: 'CANH_BAO', viTri: tenViTri(t), thongDiep: `${t.phanTich.lyDo[0] ?? 'Không đọc được chữ.'} Hệ thống không phân tích được tệp này; người nhận xét cần xem trực tiếp hoặc thay bằng bản PDF có lớp chữ.`, duLieu: { tepId: t.id } })
    }
    if (t.phanTich.thuocNam === 'KHONG') vanDe.push({ ma: 'MINH_CHUNG_NGOAI_NAM', mucDo: 'CANH_BAO', viTri: tenViTri(t), thongDiep: `Tệp không nhắc năm ${d.nam} (chỉ thấy ${t.phanTich.namNhac.join(', ')}): kiểm tra có đúng kỳ đánh giá không.`, duLieu: { tepId: t.id } })
    if (t.phanTich.ganDungViec === false) vanDe.push({ ma: 'MINH_CHUNG_GAN_SAI_VIEC', mucDo: 'CANH_BAO', viTri: tenViTri(t), thongDiep: 'Tệp được gắn với một nhiệm vụ nhưng nội dung không nhắc nhiệm vụ đó: kiểm tra lại việc gắn.', duLieu: { tepId: t.id, congViecId: t.congViecId } })
  }
  const tepTrung = d.tep.filter((t) => (d.trungHoSoKhac?.[t.sha256] ?? 0) > 0).map((t) => ({ tenTep: t.tenTep, soHoSoKhac: d.trungHoSoKhac![t.sha256] }))
  for (const x of tepTrung) vanDe.push({ ma: 'MINH_CHUNG_TRUNG_NGUOI', mucDo: 'CANH_BAO', viTri: `Minh chứng › ${x.tenTep}`, thongDiep: `Cùng một tệp (trùng nội dung byte) đang dùng làm minh chứng ở ${x.soHoSoKhac} hồ sơ khác năm ${d.nam}: làm rõ phần đóng góp riêng của từng người.` })

  // Nhiệm vụ ↔ minh chứng: chỉ tính tệp đọc được, không bị đánh giá tin cậy THẤP, và KHÔNG phải báo cáo tự viết
  // (báo cáo tự đánh giá của cá nhân / báo cáo tổng kết của chính phòng là lời tự khai, không tự chứng minh)
  const tuKhai: LoaiTep = d.doiTuong === 'CA_NHAN' ? 'BAO_CAO_CA_NHAN' : 'BAO_CAO_PHONG'
  const tepTot = docDuoc.filter((t) => t.phanTich.doTinCay !== 'THAP' && t.loai !== tuKhai)
  const nhiemVuCoMinhChung: KetQuaTongHop['nhiemVuCoMinhChung'] = []
  const nhiemVuXongChuaMinhChung: KetQuaTongHop['nhiemVuXongChuaMinhChung'] = []
  for (const c of d.congViec) {
    const tep = tepTot.filter((t) => t.phanTich.nhiemVuKhop.some((k) => k.id === c.id)).map((t) => t.tenTep)
    if (tep.length || c.soTepCongViec > 0) nhiemVuCoMinhChung.push({ id: c.id, tieuDe: c.tieuDe, tep, chiCoTepCongViec: tep.length === 0 })
    else if (c.trangThai === 'HOAN_THANH') nhiemVuXongChuaMinhChung.push({ id: c.id, tieuDe: c.tieuDe })
  }

  // Ý tự đánh giá ↔ căn cứ trong tệp
  const yCoCanCu: KetQuaTongHop['yCoCanCu'] = []
  const yChuaCanCu: string[] = []
  if (d.tuDanhGia?.trim()) {
    const tapTep = docDuoc.map((t) => ({ ten: t.tenTep, tap: new Set(tuKhoa(t.noiDung ?? '')), laTuBaoCao: t.loai === tuKhai }))
    // Báo cáo tự đánh giá do chính người đó viết không làm căn cứ cho chính nó: chỉ đối chiếu với minh chứng khác
    const nguonDoiChieu = tapTep.filter((x) => !x.laTuBaoCao)
    for (const cau of tachYKhangDinh(d.tuDanhGia)) {
      // Bỏ từ tự khen/khẳng định (hoàn thành, đúng hạn…): minh chứng thường không chứa chúng
      const tk = tuKhoa(cau).filter((t) => !TU_KHANG_DINH.has(t))
      if (tk.length < 3) continue
      let tot: { ten: string; tl: number } | null = null
      for (const x of nguonDoiChieu) { const tl = tyLeKhop(tk, x.tap); if (tl >= NGUONG_KHOP && (!tot || tl > tot.tl)) tot = { ten: x.ten, tl } }
      if (tot) yCoCanCu.push({ cau: cau.slice(0, 200), tep: tot.ten }); else yChuaCanCu.push(cau.slice(0, 200))
    }
    if (yChuaCanCu.length) vanDe.push({ ma: 'TU_DANH_GIA_KHONG_CO_CAN_CU', mucDo: 'CANH_BAO', viTri: 'Tự đánh giá', thongDiep: `${yChuaCanCu.length} ý trong tự đánh giá chưa tìm thấy căn cứ trong tệp minh chứng đã đính kèm (khớp từ khoá): bổ sung minh chứng hoặc người nhận xét xác nhận.`, duLieu: { cau: yChuaCanCu.slice(0, 5) } })
  }

  const soNgoaiNam = d.tep.filter((t) => t.phanTich.thuocNam === 'KHONG').length
  const soTinCayCao = d.tep.filter((t) => t.phanTich.doTinCay === 'CAO').length
  const xong = d.congViec.filter((c) => c.trangThai === 'HOAN_THANH')
  const xongCo = xong.length - nhiemVuXongChuaMinhChung.length
  const tyLePhu = xong.length ? xongCo / xong.length : null
  const tongY = yCoCanCu.length + yChuaCanCu.length

  let muc: MucDayDu
  if (!d.tep.length && !d.congViec.some((c) => c.soTepCongViec > 0)) muc = 'CHUA_CO'
  // Có tệp nhưng không có nguồn ĐỘC LẬP đọc được (chỉ báo cáo tự khai / scan / tệp tin cậy thấp) → chưa đủ
  else if ((tyLePhu !== null && tyLePhu < 0.5) || tepTrung.length > 0 || (tongY > 0 && yChuaCanCu.length * 2 > tongY) || (d.tep.length > 0 && tepTot.length === 0)) muc = 'CHUA_DU'
  // "Đầy đủ" chỉ khi có nguồn độc lập VÀ có cơ sở đối chiếu (nhiệm vụ hoàn thành hoặc ý tự đánh giá đã nhận diện)
  else if ((tyLePhu === null || tyLePhu === 1) && (xong.length > 0 || tongY > 0) && yChuaCanCu.length === 0 && soNgoaiNam === 0 && docDuoc.length === d.tep.length && tepTot.length > 0) muc = 'DAY_DU'
  else muc = 'TUONG_DOI'

  const nd: string[] = []
  nd.push(`Đã nghiên cứu ${d.tep.length} tệp đính kèm: đọc được chữ ${docDuoc.length}, không đọc được ${d.tep.length - docDuoc.length}, tin cậy cao ${soTinCayCao}${soNgoaiNam ? `, ${soNgoaiNam} tệp không nhắc năm ${d.nam}` : ''}.`)
  if (xong.length) nd.push(`Nhiệm vụ hoàn thành trong năm: ${xong.length}; có minh chứng ${xongCo} (${Math.round((tyLePhu ?? 0) * 100)}%), chưa có ${nhiemVuXongChuaMinhChung.length}.`)
  else nd.push(`Chưa có nhiệm vụ hoàn thành nào ghi trong mục Công việc năm ${d.nam} để đối chiếu.`)
  const chiCV = nhiemVuCoMinhChung.filter((x) => x.chiCoTepCongViec).length
  if (chiCV) nd.push(`${chiCV} nhiệm vụ chỉ có tệp gắn ở mục Công việc (hệ thống chưa đọc nội dung các tệp đó).`)
  if (tongY) nd.push(`Tự đánh giá: ${tongY} ý khẳng định kết quả, có căn cứ trong tệp ${yCoCanCu.length}, chưa thấy căn cứ ${yChuaCanCu.length}.`)
  if (tepTrung.length) nd.push(`${tepTrung.length} tệp trùng với minh chứng của hồ sơ khác cùng năm.`)
  nd.push(`Kết luận đề xuất: ${MUC_DAY_DU_LABEL[muc]}.`)
  nd.push('Đây là kết quả đối chiếu tự động bằng từ khoá trên máy chủ (không dùng AI ngoài), chỉ đánh giá mức đầy đủ của minh chứng, KHÔNG phải kết luận xếp loại; người có thẩm quyền xem tệp gốc và quyết định.')

  return {
    soTep: d.tep.length, soDaDoc: docDuoc.length, soKhongDoc: d.tep.length - docDuoc.length, soNgoaiNam, soTinCayCao,
    nhiemVuCoMinhChung, nhiemVuXongChuaMinhChung, yCoCanCu, yChuaCanCu, tepTrung, ketLuan: { muc, noiDung: nd }, vanDe,
  }
}
