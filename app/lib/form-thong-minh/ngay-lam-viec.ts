// Tính NGÀY LÀM VIỆC cho thời hạn thủ tục hành chính (hàm thuần, không phụ thuộc máy chủ).
//
// Quy ước (cần nêu rõ vì pháp luật không có hàm "cộng ngày làm việc" chính thức):
//   - Ngày làm việc = thứ Hai → thứ Sáu, trừ ngày nghỉ lễ, Tết và ngày nghỉ bù/hoán đổi.
//   - "Trong thời hạn N ngày làm việc kể từ ngày X": ngày X KHÔNG tính; hạn là ngày làm việc thứ N
//     sau X. Đây là cách tính phổ biến ở bộ phận một cửa (INFERRED, không có điều khoản định nghĩa
//     trong NĐ 217/2026) — hiển thị kèm nhãn "dự kiến" để cán bộ đối chiếu.
//   - Danh sách ngày nghỉ lễ KHÔNG tự suy ra được (Tết âm lịch, giỗ Tổ, ngày nghỉ bù do Thủ tướng
//     quyết định từng năm). Hệ thống chỉ trừ các ngày có trong `ngayNghi` truyền vào; thiếu danh sách
//     của năm nào thì kết quả có thể sớm hơn hạn thật → trả cờ `thieuLichNghi` để giao diện cảnh báo.

export type NgayISO = string // 'YYYY-MM-DD'

const RE_ISO = /^(\d{4})-(\d{2})-(\d{2})$/

export function parseNgay(s: string | null | undefined): Date | null {
  if (!s) return null
  const m = RE_ISO.exec(s.trim())
  if (!m) return null
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]))
  // chặn 2026-02-30 → tràn sang tháng sau
  if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) return null
  return d
}

export function isoNgay(d: Date): NgayISO {
  return d.toISOString().slice(0, 10)
}

/** Ngày hôm nay theo giờ Việt Nam (UTC+7). `new Date().toISOString()` là ngày UTC, trước 07:00 sẽ lệch một ngày. */
export function homNayVietNam(now: number = Date.now()): NgayISO {
  return new Date(now + 7 * 3600 * 1000).toISOString().slice(0, 10)
}

export function hienNgay(s: NgayISO | null | undefined): string {
  const d = parseNgay(s ?? null)
  if (!d) return '…/…/…'
  return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`
}

export type LichNghi = {
  /** Ngày nghỉ lễ/Tết/nghỉ bù (không làm việc) dù rơi vào ngày thường. */
  ngayNghi: NgayISO[]
  /** Ngày làm bù (thứ Bảy/Chủ nhật đi làm theo quyết định hoán đổi). */
  ngayLamBu?: NgayISO[]
  /** Các năm mà danh sách trên đã khai đầy đủ (để biết khi nào phải cảnh báo). */
  namDaKhai: number[]
}

export function laNgayLamViec(d: Date, lich: LichNghi): boolean {
  const iso = isoNgay(d)
  if (lich.ngayLamBu?.includes(iso)) return true
  if (lich.ngayNghi.includes(iso)) return false
  const t = d.getUTCDay()
  return t !== 0 && t !== 6
}

export type KetQuaHan = { han: NgayISO; thieuLichNghi: boolean }

/** Ngày làm việc thứ `n` sau ngày `tu` (không tính chính ngày `tu`). n ≥ 1. */
export function congNgayLamViec(tu: NgayISO, n: number, lich: LichNghi): KetQuaHan | null {
  const d0 = parseNgay(tu)
  if (!d0 || !Number.isInteger(n) || n < 1 || n > 400) return null
  const d = new Date(d0)
  let dem = 0
  const namGap = new Set<number>()
  while (dem < n) {
    d.setUTCDate(d.getUTCDate() + 1)
    namGap.add(d.getUTCFullYear())
    if (laNgayLamViec(d, lich)) dem++
  }
  const thieuLichNghi = [...namGap].some((y) => !lich.namDaKhai.includes(y))
  return { han: isoNgay(d), thieuLichNghi }
}

/** Số ngày làm việc từ sau `tu` đến hết `den` (bao gồm `den`). `den` ≤ `tu` → 0. */
export function demNgayLamViec(tu: NgayISO, den: NgayISO, lich: LichNghi): number | null {
  const a = parseNgay(tu)
  const b = parseNgay(den)
  if (!a || !b) return null
  if (b <= a) return 0
  let dem = 0
  const d = new Date(a)
  while (d < b) {
    d.setUTCDate(d.getUTCDate() + 1)
    if (laNgayLamViec(d, lich)) dem++
  }
  return dem
}

/** Cộng ngày theo lịch (dùng cho thời hạn tính bằng "ngày", vd 60 ngày dự án quan trọng quốc gia). */
export function congNgayLich(tu: NgayISO, n: number): NgayISO | null {
  const d = parseNgay(tu)
  if (!d || !Number.isInteger(n) || n < 1) return null
  d.setUTCDate(d.getUTCDate() + n)
  return isoNgay(d)
}

// Lịch nghỉ đã khai. CHỈ ghi ngày nghỉ CỐ ĐỊNH theo dương lịch của Điều 112 Bộ luật Lao động 2019
// (1/1, 30/4, 1/5, 2/9 và 01 ngày liền kề 2/9). Tết Âm lịch, Giỗ Tổ 10/3 âm lịch và nghỉ bù/hoán đổi
// thay đổi từng năm theo thông báo của Bộ Nội vụ → CHƯA khai (UNKNOWN), nên `namDaKhai` để trống:
// mọi kết quả đều kèm cảnh báo cho đến khi Văn phòng Sở nhập lịch nghỉ chính thức của năm.
export const LICH_NGHI_CO_DINH: LichNghi = {
  ngayNghi: [2026, 2027].flatMap((y) => [`${y}-01-01`, `${y}-04-30`, `${y}-05-01`, `${y}-09-02`]),
  ngayLamBu: [],
  namDaKhai: [],
}
