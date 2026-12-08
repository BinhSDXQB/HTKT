// Tập huấn nghiệp vụ vận tải cho lái xe kinh doanh vận tải — hàm thuần (không đọc CSDL, không gọi AI).
//
// Căn cứ (VERIFIED trên bản trong kho G:\My Drive\Tailieu_VBPL, 01/12/2026):
//   - NĐ 158/2024/NĐ-CP Điều 12 khoản 1–4: đối tượng, khung 04 bài, tối thiểu 24 giờ (gồm 02 giờ kiểm tra),
//     tập huấn định kỳ không quá 05 năm kể từ ngày cấp GCN.
//   - NĐ 218/2026/NĐ-CP Điều 4 (thay khoản 5, 6, 7 Điều 12 NĐ 158), hiệu lực 10/8/2026:
//     Sở Xây dựng tổ chức; thông báo kế hoạch tối thiểu trước 30 ngày; đơn vị KDVT gửi danh sách trước 20 ngày;
//     kiểm tra 120 phút, thang 10, từ 5 điểm là đạt; dưới 5 điểm kiểm tra lại sau tối thiểu 05 ngày làm việc
//     kể từ ngày kết thúc đợt; GCN giá trị 05 năm kể từ ngày cấp; hồ sơ lưu 05 năm tính từ ngày kết thúc.
//   - Mẫu GCN: Phụ lục VI NĐ 158 (NĐ 218 không thay Phụ lục VI).
// Thiết kế và quyết định của người dùng: docs/qlvt/QLVT_BUOC1_TAP_HUAN_THIET_KE.md.

import { congNgayLamViec, isoNgay, parseNgay, type LichNghi, type NgayISO } from '../form-thong-minh/ngay-lam-viec'

/** Khung chương trình Đ12 k2 NĐ 158: bài 1–4 (02 + 16 + 02 + 02 giờ) và 02 giờ kiểm tra. */
export const KHUNG_CHUONG_TRINH = [
  { bai: 1, gio: 2, noiDung: 'Kiến thức cơ bản về ngành vận tải ô tô Việt Nam và hệ thống văn bản quy phạm pháp luật quản lý hoạt động kinh doanh vận tải' },
  { bai: 2, gio: 16, noiDung: 'Bồi dưỡng nghiệp vụ vận tải cho người lái xe để nâng cao chất lượng dịch vụ vận tải và bảo đảm an toàn giao thông; kỹ năng điều khiển phương tiện tiết kiệm nhiên liệu; kỹ năng xếp hàng hóa trên xe ô tô' },
  { bai: 3, gio: 2, noiDung: 'Rèn luyện nâng cao đạo đức nghề nghiệp của người lái xe kinh doanh vận tải' },
  { bai: 4, gio: 2, noiDung: 'Trách nhiệm của tổ chức, cá nhân trong quản lý, sử dụng người lái xe kinh doanh vận tải' },
] as const
export const GIO_KIEM_TRA = 2
export const TONG_GIO_HOC = KHUNG_CHUONG_TRINH.reduce((s, b) => s + b.gio, 0) // 22
export const TONG_GIO_TOI_THIEU = TONG_GIO_HOC + GIO_KIEM_TRA // 24
export const THOI_GIAN_KIEM_TRA_PHUT = 120
export const DIEM_DAT = 5
export const DIEM_TOI_DA = 10
export const SO_NGAY_THONG_BAO_TRUOC = 30
export const SO_NGAY_NHAN_DANH_SACH_TRUOC = 20
export const SO_NGAY_LAM_VIEC_TRUOC_KIEM_TRA_LAI = 5
export const SO_NAM_GIA_TRI_GCN = 5
export const SO_NAM_LUU_TRU = 5

/** Chuẩn hoá về 'YYYY-MM-DD' (bỏ khoảng trắng) trước khi so sánh chuỗi; ngày sai → null. */
function chuanNgay(s: NgayISO | null | undefined): NgayISO | null {
  const d = parseNgay(s)
  return d ? isoNgay(d) : null
}

function truNgayLich(tu: NgayISO, n: number): NgayISO | null {
  const d = parseNgay(tu)
  if (!d || !Number.isInteger(n) || n < 0) return null
  d.setUTCDate(d.getUTCDate() - n)
  return isoNgay(d)
}

/** Cộng `n` năm theo lịch. 29/02 sang năm không nhuận được tính là 01/03 (Date.UTC tự tràn). */
function congNam(tu: NgayISO, n: number): Date | null {
  const d = parseNgay(tu)
  if (!d || !Number.isInteger(n) || n < 1) return null
  return new Date(Date.UTC(d.getUTCFullYear() + n, d.getUTCMonth(), d.getUTCDate()))
}

export type KetQuaMoc = { han: NgayISO; dungHan: boolean }

/**
 * Hạn chậm nhất Sở thông báo kế hoạch: "tối thiểu trước 30 ngày (tính đến ngày bắt đầu tổ chức tập huấn)".
 * Đếm theo NGÀY LỊCH vì văn bản không ghi "ngày làm việc" (INFERRED). Thông báo đúng ngày hạn là đạt.
 */
export function kiemTraThongBaoKeHoach(ngayBatDau: NgayISO, ngayThongBao: NgayISO): KetQuaMoc | null {
  const han = truNgayLich(ngayBatDau, SO_NGAY_THONG_BAO_TRUOC)
  const tb = chuanNgay(ngayThongBao)
  if (!han || !tb) return null
  return { han, dungHan: tb <= han }
}

/**
 * Hạn đơn vị KDVT gửi danh sách: "trước 20 ngày (tính đến ngày bắt đầu tập huấn)", ngày lịch (INFERRED).
 * Nhận muộn chỉ đánh dấu, không chặn: Sở quyết định có nhận hay không.
 */
export function kiemTraNhanDanhSach(ngayBatDau: NgayISO, ngayNhan: NgayISO): KetQuaMoc | null {
  const han = truNgayLich(ngayBatDau, SO_NGAY_NHAN_DANH_SACH_TRUOC)
  const nhan = chuanNgay(ngayNhan)
  if (!han || !nhan) return null
  return { han, dungHan: nhan <= han }
}

/** Phải dự đủ thời gian học mới được kiểm tra (Đ12 k7 điểm a). Mặc định 22 giờ học theo khung. */
export function duDieuKienKiemTra(soGioDu: number, tongGioHoc: number = TONG_GIO_HOC): boolean {
  if (!Number.isFinite(soGioDu) || !Number.isFinite(tongGioHoc) || tongGioHoc <= 0) return false
  return soGioDu >= tongGioHoc
}

/** Điểm hợp lệ: số trong [0, 10], tối đa 2 chữ số thập phân (khớp numeric(4,2) của CSDL). */
export function diemHopLe(diem: number): boolean {
  if (typeof diem !== 'number' || !Number.isFinite(diem)) return false
  if (diem < 0 || diem > DIEM_TOI_DA) return false
  return Math.abs(Math.round(diem * 100) - diem * 100) < 1e-6
}

/** Đạt khi điểm từ 5 trở lên. Điểm không hợp lệ → null (không suy ra đạt/không đạt). */
export function datYeuCau(diem: number): boolean | null {
  if (!diemHopLe(diem)) return null
  return diem >= DIEM_DAT
}

/**
 * Ngày sớm nhất được kiểm tra lại: "sau tối thiểu 05 ngày làm việc kể từ ngày kết thúc của mỗi đợt".
 * Cách đếm (INFERRED, chọn phía an toàn): ngày kết thúc không tính; phải qua TRỌN 05 ngày làm việc,
 * nên sớm nhất là ngày lịch liền sau ngày làm việc thứ 5. Thiếu lịch nghỉ của năm → cờ `thieuLichNghi`.
 */
export function ngaySomNhatKiemTraLai(ngayKetThucDot: NgayISO, lich: LichNghi): { ngay: NgayISO; thieuLichNghi: boolean } | null {
  const kq = congNgayLamViec(ngayKetThucDot, SO_NGAY_LAM_VIEC_TRUOC_KIEM_TRA_LAI, lich)
  if (!kq) return null
  const d = parseNgay(kq.han)!
  d.setUTCDate(d.getUTCDate() + 1)
  return { ngay: isoNgay(d), thieuLichNghi: kq.thieuLichNghi }
}

/**
 * Có được kiểm tra lại vào `ngayKiemTraLai` không. Trả kèm `thieuLichNghi`: khi true, mốc có thể sớm hơn thực tế
 * (chưa trừ ngày lễ của năm chưa khai) → giao diện phải cảnh báo, không coi `duoc` là chắc chắn.
 */
export function duocKiemTraLai(ngayKetThucDot: NgayISO, ngayKiemTraLai: NgayISO, lich: LichNghi): { duoc: boolean; thieuLichNghi: boolean } | null {
  const som = ngaySomNhatKiemTraLai(ngayKetThucDot, lich)
  const ngay = chuanNgay(ngayKiemTraLai)
  if (!som || !ngay) return null
  return { duoc: ngay >= som.ngay, thieuLichNghi: som.thieuLichNghi }
}

/**
 * "GCN có giá trị đến" = ngày cấp + 05 năm − 01 ngày (người dùng chốt 01/12/2026).
 * Cấp 15/12/2026 → 14/12/2031. Cấp 29/02/2028 → mốc 01/03/2033 → 28/02/2033.
 */
export function giaTriDen(ngayCap: NgayISO): NgayISO | null {
  const d = congNam(ngayCap, SO_NAM_GIA_TRI_GCN)
  if (!d) return null
  d.setUTCDate(d.getUTCDate() - 1)
  return isoNgay(d)
}

/**
 * Hồ sơ đợt tập huấn được lưu 05 năm tính từ ngày kết thúc; trước ngày này không được xoá.
 * Kết thúc 29/02 → hạn 01/03 năm thứ 5 (phía an toàn; trigger tap_huan_dot_kiem của migration 060 dùng cùng quy ước).
 */
export function hanLuuTru(ngayKetThuc: NgayISO): NgayISO | null {
  const d = congNam(ngayKetThuc, SO_NAM_LUU_TRU)
  return d ? isoNgay(d) : null
}

export function conTrongHanLuuTru(ngayKetThuc: NgayISO, homNay: NgayISO): boolean | null {
  const han = hanLuuTru(ngayKetThuc)
  const hn = chuanNgay(homNay)
  if (!han || !hn) return null
  return hn < han
}

export type TinhTrangGcn = 'con_gia_tri' | 'sap_het' | 'het_gia_tri'

/** Tình trạng GCN để nhắc tập huấn định kỳ. `soNgayNhac` mặc định 90 (quy ước nội bộ, không phải quy định). */
export function tinhTrangGcn(giaTriDenNgay: NgayISO, homNay: NgayISO, soNgayNhac = 90): TinhTrangGcn | null {
  const den = chuanNgay(giaTriDenNgay)
  const hn = chuanNgay(homNay)
  if (!den || !hn || !Number.isInteger(soNgayNhac) || soNgayNhac < 0) return null
  if (hn > den) return 'het_gia_tri'
  const moc = truNgayLich(den, soNgayNhac)!
  return hn >= moc ? 'sap_het' : 'con_gia_tri'
}

// Số GCN — NGƯỜI DÙNG DUYỆT 08/12/2026 (Phụ lục VI không quy định cách đánh số):
//   <số thứ tự 4 chữ số>/<năm cấp>/GCNTH-SXD, đếm lại từ 0001 mỗi năm, duy nhất toàn Sở; năm = năm của ngày cấp.
//   Khoá 01-2026 chưa cấp GCN tay nên bắt đầu từ 0001. CSDL ép cùng quy tắc (CHECK tap_huan_gcn_so_chk, mig 060 v8).
export const HAU_TO_SO_GCN = 'GCNTH-SXD'
const RE_SO_GCN = /^(\d{4})\/(\d{4})\/GCNTH-SXD$/

const NAM_CAP_DAU_TIEN = 2026 // Sở có thẩm quyền cấp từ 10/8/2026 (NĐ 218/2026)
function soGcnHopLe(soThuTu: number, namCap: number): boolean {
  return Number.isInteger(soThuTu) && soThuTu >= 1 && soThuTu <= 9999
    && Number.isInteger(namCap) && namCap >= NAM_CAP_DAU_TIEN && namCap <= 9999
}

export function taoSoGcn(soThuTu: number, namCap: number): string | null {
  if (!soGcnHopLe(soThuTu, namCap)) return null
  return `${String(soThuTu).padStart(4, '0')}/${namCap}/${HAU_TO_SO_GCN}`
}

export function phanTichSoGcn(so: string): { soThuTu: number; namCap: number } | null {
  const m = RE_SO_GCN.exec(so.trim())
  if (!m) return null
  const soThuTu = Number(m[1])
  const namCap = Number(m[2])
  return soGcnHopLe(soThuTu, namCap) ? { soThuTu, namCap } : null
}

/** Số GCN tiếp theo của năm cấp: lớn nhất trong các số đã cấp cùng năm + 1 (kể cả GCN đã thu hồi: số không dùng lại).
 *  Số sai dạng hoặc khác năm bị bỏ qua. Hết 9999 → null. Tầng API gọi trong giao dịch đã khoá để không cấp trùng. */
export function soGcnTiepTheo(soDaCap: readonly string[], namCap: number): string | null {
  let lonNhat = 0
  for (const so of soDaCap) {
    const t = phanTichSoGcn(so)
    if (t && t.namCap === namCap && t.soThuTu > lonNhat) lonNhat = t.soThuTu
  }
  return taoSoGcn(lonNhat + 1, namCap)
}

/**
 * Che số định danh (CCCD) của lái xe: chỉ để lại 4 số cuối. Người được xem đầy đủ: cán bộ có tên trong
 * `tap_huan_phu_trach` và quản trị (quyết định 8.6). Chuỗi rỗng hoặc quá ngắn → che toàn bộ.
 */
export function cheSoDinhDanh(so: string | null | undefined): string {
  const s = (so ?? '').replace(/\s+/g, '')
  if (s.length <= 4) return s ? '*'.repeat(s.length) : ''
  return '*'.repeat(s.length - 4) + s.slice(-4)
}

// ---------------------------------------------------------------------------
// Đính chính thông tin nhân thân học viên (người dùng duyệt 01/12/2026; migration 060 v4).
// Chỉ 4 trường in trên GCN. Điểm, số giờ dự, lớp, kết quả KHÔNG sửa qua đường này.
// ---------------------------------------------------------------------------

export const TRUONG_DINH_CHINH = ['hoTen', 'ngaySinh', 'diaChiThuongTru', 'soDinhDanh'] as const
export type TruongDinhChinh = (typeof TRUONG_DINH_CHINH)[number]
export type NhanThan = Record<TruongDinhChinh, string | null>

const RE_SO_DINH_DANH = /^([0-9]{9}|[0-9]{12})$/

/**
 * Kiểm nội dung đính chính trước khi gọi hàm CSDL `tap_huan_dinh_chinh_hoc_vien`. Trả các trường THỰC SỰ đổi
 * (đã chuẩn hoá) để gửi đi, hoặc danh sách lỗi. CSDL vẫn kiểm lại; hàm này để báo lỗi sớm cho cán bộ.
 */
export function lapNoiDungDinhChinh(
  hienTai: NhanThan,
  deNghi: Record<string, unknown>,
): { ok: true; thayDoi: Partial<Record<TruongDinhChinh, string>> } | { ok: false; loi: string[] } {
  const loi: string[] = []
  const thayDoi: Partial<Record<TruongDinhChinh, string>> = {}
  for (const [k, v] of Object.entries(deNghi)) {
    if (!(TRUONG_DINH_CHINH as readonly string[]).includes(k)) {
      loi.push(`Trường ${k} không đính chính được qua đường này`)
      continue
    }
    const truong = k as TruongDinhChinh
    if (typeof v !== 'string' || v.trim() === '') {
      loi.push(`Giá trị mới của ${k} phải là chuỗi không rỗng`)
      continue
    }
    let gt = v.trim()
    if (truong === 'ngaySinh') {
      const n = chuanNgay(gt)
      if (!n) { loi.push('Ngày sinh phải dạng YYYY-MM-DD hợp lệ'); continue }
      gt = n
    }
    if (truong === 'soDinhDanh') {
      gt = gt.replace(/\s+/g, '')
      if (!RE_SO_DINH_DANH.test(gt)) { loi.push('Số định danh phải gồm 9 hoặc 12 chữ số'); continue }
    }
    if (gt !== hienTai[truong]) thayDoi[truong] = gt
  }
  if (loi.length) return { ok: false, loi }
  if (Object.keys(thayDoi).length === 0) return { ok: false, loi: ['Nội dung đính chính không khác thông tin hiện có'] }
  return { ok: true, thayDoi }
}

/** GCN cấp lại do đính chính giữ "giá trị đến" của GCN gốc (người dùng chốt 01/12/2026; trigger 060 kiểm). */
export function giaTriDenCapLai(gcnGoc: { giaTriDen: NgayISO }): NgayISO | null {
  return chuanNgay(gcnGoc.giaTriDen)
}
