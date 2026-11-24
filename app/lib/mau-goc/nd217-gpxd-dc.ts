// HỒ SƠ ĐIỀU CHỈNH / GIA HẠN / CẤP LẠI GIẤY PHÉP XÂY DỰNG tại Sở — đơn Mẫu số 02 Phụ lục II NĐ 217/2026/NĐ-CP.
// Đọc NGUYÊN VĂN ngày 24/11/2026 từ kho VBPL:
//   - NĐ 217: Đ49 k10 (thời hạn khởi công 12 tháng kể từ ngày cấp hoặc gia hạn), Đ53 k4 a, d (thẩm quyền),
//     Đ54 k1 b, k2, k3 (thời hạn, trình tự), Đ63 (điều chỉnh, gia hạn), Đ64 (cấp lại), Đ75 k1 (hiệu lực
//     01/7/2026), Đ76 k19 (hồ sơ nộp trước đó theo NĐ 175/2024), k22 (giấy phép do UBND cấp huyện cũ cấp →
//     UBND cấp xã điều chỉnh, gia hạn, cấp lại); Phụ lục II Mẫu số 02, khối "ĐIỀU CHỈNH/GIA HẠN GIẤY PHÉP" Mẫu 03.
// Kết quả điều chỉnh, gia hạn: ghi trực tiếp trên bản chính giấy phép HOẶC phụ lục bổ sung kèm giấy phép (Đ63
// k3 c) — hệ thống xuất phụ lục. Cấp lại: giấy phép cấp lại là BẢN SAO giấy phép đã cấp (Đ64 k1) — không lập phụ lục.
// Không lưu số định danh cá nhân của chủ đầu tư, người đại diện.

import {
  type DinhNghiaForm, type DuLieuForm, type PhatHien, type QuyTac, type LuaChon,
  chuoi, rong, soTu, kiemTraForm,
} from '@/lib/form-thong-minh/kiem-tra'
import { type LichNghi, type NgayISO, congNgayLamViec, parseNgay, isoNgay, LICH_NGHI_CO_DINH } from '@/lib/form-thong-minh/ngay-lam-viec'
import { CAN_CU_ND217, CAP_CONG_TRINH } from './nd217-bcnckt'
import { GIAY_TO_DAT, QUY_TAC_ND175, TRUONG_ND175, boSungKhongDatHieuLuc } from './nd217-gpxd'

const C = (s: string) => `${s} ${CAN_CU_ND217}`
const LC = (pairs: [string, string][]): LuaChon[] => pairs.map(([value, label]) => ({ value, label }))


export const LOAI_DE_NGHI = LC([['dieu_chinh', 'Điều chỉnh giấy phép'], ['gia_han', 'Gia hạn giấy phép'], ['cap_lai', 'Cấp lại giấy phép']])
export const CO_QUAN_CAP_GP = LC([
  ['so_xay_dung', 'Sở Xây dựng tỉnh Quảng Trị'],
  ['ubnd_huyen_cu', 'UBND cấp huyện (trước đây)'],
  ['ubnd_xa', 'UBND cấp xã'],
  ['bql_khu', 'Ban Quản lý KCN, KCX, khu công nghệ cao, khu kinh tế'],
  ['khac', 'Cơ quan khác'],
])
// Đ63 k1 a, b, c — chép sát câu chữ.
export const THAY_DOI_D63 = LC([
  ['a', 'a) Thay đổi hình thức kiến trúc mặt ngoài của công trình thuộc khu vực có yêu cầu về quản lý kiến trúc'],
  ['b', 'b) Thay đổi vị trí xây dựng công trình, diện tích xây dựng, số tầng, giải pháp kết cấu chính'],
  ['c', 'c) Điều chỉnh thiết kế bên trong làm thay đổi phân khu các chức năng sử dụng chính bên trong công trình'],
])

const co = (d: DuLieuForm, k: string) => d[k] === true
const la = (d: DuLieuForm, k: string, ...v: string[]) => v.includes(chuoi(d[k]))
export const laDieuChinh = (d: DuLieuForm) => la(d, 'loaiDeNghi', 'dieu_chinh')
export const laGiaHan = (d: DuLieuForm) => la(d, 'loaiDeNghi', 'gia_han')
export const laCapLai = (d: DuLieuForm) => la(d, 'loaiDeNghi', 'cap_lai')
const laToChuc = (d: DuLieuForm) => la(d, 'loaiChuDauTu', 'to_chuc')
const laGiayToDat = (d: DuLieuForm) => /^k\d+$/.test(chuoi(d.giayToDat))
const choBoSung = (d: DuLieuForm) => !rong(d.ngayThongBaoBoSung) && rong(d.ngayNhanBoSung)

/** Cộng tháng theo lịch; ngày không tồn tại ở tháng đích thì lấy ngày cuối tháng (31/1 + 1 tháng = 28 hoặc 29/2). */
export function congThang(iso: string, n: number): NgayISO | null {
  const d = parseNgay(iso || null)
  if (!d) return null
  const y = d.getUTCFullYear(); const m = d.getUTCMonth() + n; const ngay = d.getUTCDate()
  const cuoiThang = new Date(Date.UTC(y, m + 1, 0)).getUTCDate()
  return isoNgay(new Date(Date.UTC(y, m, Math.min(ngay, cuoiThang))))
}

/** Ngưỡng nội bộ (không phải quy định): giấy phép còn hơn số ngày này mà đề nghị gia hạn thì cảnh báo "gia hạn sớm". */
export const NGUONG_GIA_HAN_SOM = 30

/** Số ngày lịch từ `tu` đến `den` (âm nếu `den` trước `tu`). */
function soNgayGiua(tu: string, den: string): number | null {
  const a = parseNgay(tu); const b = parseNgay(den)
  return a && b ? Math.round((b.getTime() - a.getTime()) / 86400000) : null
}

// ───────────────────────── Thẩm quyền ─────────────────────────

export type CoQuanDc = 'so_xay_dung' | 'ubnd_xa' | 'bql_khu' | 'khac' | 'chua_du_thong_tin'

export function xacDinhThamQuyenDc(d: DuLieuForm): { coQuan: CoQuanDc; noiDung: string; canCu: string } {
  if (rong(d.coQuanCapGp)) return { coQuan: 'chua_du_thong_tin', noiDung: 'Chưa chọn cơ quan đã cấp giấy phép.', canCu: C('Điều 53 khoản 4 điểm a') }
  // Điều chỉnh làm thay đổi cấp công trình: thẩm quyền theo cấp SAU điều chỉnh (Đ53 k4 d), xét cùng khoản 2 (khu) và
  // điểm c (dự án nhiều công trình) — kể cả giấy phép do xã cấp mà sau điều chỉnh lên cấp thuộc Sở (Codex Mẫu 02 #1).
  if (laDieuChinh(d) && co(d, 'thayDoiCap')) {
    if (rong(d.capSauDieuChinh)) return { coQuan: 'chua_du_thong_tin', noiDung: 'Điều chỉnh làm thay đổi cấp công trình: chọn cấp sau điều chỉnh.', canCu: C('Điều 53 khoản 4 điểm d') }
    if (co(d, 'trongKhuKinhTe')) return { coQuan: 'bql_khu', noiDung: 'Công trình trong khu được giao Ban Quản lý: Ban Quản lý giải quyết.', canCu: C('Điều 53 khoản 2, khoản 4 điểm d') }
    const THU_TU = ['IV', 'III', 'II', 'I', 'dac_biet']
    const iSau = THU_TU.indexOf(chuoi(d.capSauDieuChinh)); const iDuAn = THU_TU.indexOf(chuoi(d.capCaoNhatDuAn))
    const capXet = THU_TU[Math.max(iSau, iDuAn)]
    if (capXet === 'III' || capXet === 'IV') return { coQuan: 'ubnd_xa', noiDung: 'Sau điều chỉnh công trình (dự án) là cấp III/IV: thẩm quyền theo cấp sau điều chỉnh — UBND cấp xã.', canCu: C('Điều 53 khoản 1, khoản 4 điểm c, d') }
    // Giấy phép do UBND huyện cũ/UBND xã cấp, sau điều chỉnh lên cấp II trở lên: người dùng chốt 24/11/2026 "theo chính
    // quyền 2 cấp" — thẩm quyền theo cấp sau điều chỉnh (Đ53 k4 d): cấp II trở lên thuộc Sở (k3), không chuyển xã theo
    // Đ76 k22 (k22 áp cho điều chỉnh, gia hạn, cấp lại KHÔNG làm thay đổi cấp lên mức thuộc Sở).
    if (la(d, 'coQuanCapGp', 'ubnd_huyen_cu', 'ubnd_xa')) {
      return { coQuan: 'so_xay_dung', noiDung: 'Giấy phép do UBND cấp huyện (trước đây)/cấp xã cấp, sau điều chỉnh công trình lên cấp II trở lên: thẩm quyền theo cấp sau điều chỉnh — Sở Xây dựng giải quyết.', canCu: C('Điều 53 khoản 3, khoản 4 điểm d') }
    }
    if (la(d, 'coQuanCapGp', 'so_xay_dung')) return { coQuan: 'so_xay_dung', noiDung: 'Sau điều chỉnh công trình vẫn thuộc cấp do Sở cấp phép.', canCu: C('Điều 53 khoản 3, khoản 4 điểm d') }
  }
  if (la(d, 'coQuanCapGp', 'ubnd_huyen_cu')) return { coQuan: 'ubnd_xa', noiDung: 'Giấy phép do UBND cấp huyện (trước đây) cấp: UBND cấp xã điều chỉnh, gia hạn, cấp lại.', canCu: C('Điều 76 khoản 22') }
  if (la(d, 'coQuanCapGp', 'ubnd_xa')) return { coQuan: 'ubnd_xa', noiDung: 'Giấy phép do UBND cấp xã cấp: UBND cấp xã điều chỉnh, gia hạn, cấp lại.', canCu: C('Điều 53 khoản 4 điểm a') }
  if (la(d, 'coQuanCapGp', 'bql_khu')) return { coQuan: 'bql_khu', noiDung: 'Giấy phép do Ban Quản lý khu cấp: Ban Quản lý điều chỉnh, gia hạn, cấp lại.', canCu: C('Điều 53 khoản 4 điểm a') }
  if (la(d, 'coQuanCapGp', 'khac')) return { coQuan: 'khac', noiDung: 'Cơ quan có thẩm quyền cấp giấy phép là cơ quan điều chỉnh, gia hạn, cấp lại giấy phép do mình cấp.', canCu: C('Điều 53 khoản 4 điểm a') }
  return { coQuan: 'so_xay_dung', noiDung: 'Sở Xây dựng đã cấp giấy phép nên có thẩm quyền điều chỉnh, gia hạn, cấp lại.', canCu: C('Điều 53 khoản 4 điểm a') }
}

// ───────────────────────── Thời hạn (Đ54) ─────────────────────────

export type MocDc = { ma: string; nhan: string; ngay: NgayISO | null; canCu: string; ghiChu?: string }

const mocGiaHanGoc = (d: DuLieuForm) => ((soTu(d.soLanDaGiaHan) ?? 0) > 0 ? chuoi(d.ngayGiaHanGanNhat) : chuoi(d.ngayGpDaCap))

/** Giới hạn tối đa: 12 tháng kể từ ngày cấp hoặc gia hạn gần nhất (Đ49 k10 "không quá 12 tháng"). */
export function hanKhoiCongToiDa(d: DuLieuForm): NgayISO | null {
  const goc = mocGiaHanGoc(d)
  return goc ? congThang(goc, 12) : null
}

/**
 * Hạn hiệu lực khởi công hiện tại: lấy hạn GHI TRÊN giấy phép/lần gia hạn gần nhất nếu cán bộ nhập (giấy phép có thể
 * ghi ngắn hơn 12 tháng — Codex Mẫu 02 #2); chưa nhập thì TẠM lấy giới hạn tối đa 12 tháng.
 */
export function hanKhoiCongHienTai(d: DuLieuForm): NgayISO | null {
  return chuoi(d.hanKhoiCongTrenGp) || hanKhoiCongToiDa(d)
}

/**
 * Đ54 k1 b: điều chỉnh 09 ngày làm việc (nhà ở riêng lẻ 07); gia hạn, cấp lại 05 ngày làm việc — kể từ ngày
 * nhận đủ hồ sơ hợp lệ. Đ54 k2 (điều chỉnh): thẩm định 05 (nhà ở 03), bổ sung 02, báo không cấp 01, ý kiến 02.
 * Đ54 k3 (gia hạn, cấp lại): thẩm định 02, bổ sung 01, báo không gia hạn/cấp lại 01, ý kiến 02.
 */
export function tinhMocDc(d: DuLieuForm, lich: LichNghi = LICH_NGHI_CO_DINH): { moc: MocDc[]; thieuLichNghi: boolean } {
  const moc: MocDc[] = []
  let thieu = false
  const cong = (tu: string, n: number) => { const r = congNgayLamViec(tu, n, lich); if (r?.thieuLichNghi) thieu = true; return r?.han ?? null }
  const dc = laDieuChinh(d); const nhaO = co(d, 'laNhaORiengLe')
  const k = dc ? 'khoản 2' : 'khoản 3'
  const hopLe = chuoi(d.ngayHoSoHopLe) || null
  const goc = hopLe || chuoi(d.ngayTiepNhan) || null
  if (goc && !rong(d.loaiDeNghi)) {
    const tam = hopLe ? undefined : 'TẠM tính từ ngày tiếp nhận — nhập ngày nhận đủ hồ sơ hợp lệ để tính đúng.'
    const td = dc ? (nhaO ? 3 : 5) : 2
    const kq = dc ? (nhaO ? 7 : 9) : 5
    // Đ54 k2 a (điều chỉnh): từ ngày nhận đủ hồ sơ hợp lệ; k3 a (gia hạn, cấp lại): từ ngày NHẬN ĐƯỢC hồ sơ (Codex Mẫu 02 #6).
    const gocTd = dc ? goc : (chuoi(d.ngayTiepNhan) || goc)
    moc.push({ ma: 'han_tham_dinh', nhan: `Hạn thẩm định hồ sơ, thông báo bổ sung một lần (${String(td).padStart(2, '0')} ngày làm việc)`, ngay: cong(gocTd, td), canCu: C(`Điều 54 ${k} điểm a, b`), ghiChu: dc ? tam : 'Tính từ ngày nhận được hồ sơ.' })
    moc.push({ ma: 'han_ket_qua', nhan: `Hạn trả kết quả (${String(kq).padStart(2, '0')} ngày làm việc)`, ngay: cong(goc, kq), canCu: C('Điều 54 khoản 1 điểm b'), ghiChu: tam })
  }
  const tb = chuoi(d.ngayThongBaoBoSung) || null
  if (tb) {
    const nhan = chuoi(d.ngayCdtNhanThongBao) || null
    moc.push({ ma: 'han_bo_sung', nhan: `Hạn chủ đầu tư bổ sung hồ sơ (${dc ? '02' : '01'} ngày làm việc)`, ngay: cong(nhan || tb, dc ? 2 : 1), canCu: C(`Điều 54 ${k} điểm b`),
      ghiChu: nhan ? 'Tính từ ngày nhận thông báo.' : 'TẠM tính từ ngày gửi thông báo.' })
  }
  if (boSungKhongDatHieuLuc(d)) {
    moc.push({ ma: 'han_bao_khong', nhan: 'Hạn thông báo lý do không chấp thuận (01 ngày làm việc)', ngay: cong(chuoi(d.ngayNhanBoSung), 1), canCu: C(`Điều 54 ${k} điểm b`) })
  }
  if (co(d, 'coLayYKien') && !rong(d.ngayGuiLayYKien)) {
    const nhanYK = chuoi(d.ngayCoQuanNhanYKien) || null
    moc.push({ ma: 'han_y_kien', nhan: 'Hạn cơ quan được hỏi trả lời (02 ngày làm việc, trừ khi pháp luật quy định khác)', ngay: cong(nhanYK || chuoi(d.ngayGuiLayYKien), 2), canCu: C(`Điều 54 ${k} điểm c`),
      ghiChu: nhanYK ? 'Tính từ ngày cơ quan được hỏi nhận hồ sơ.' : 'TẠM tính từ ngày gửi — luật tính từ ngày cơ quan đó nhận hồ sơ.' })
  }
  if (laGiaHan(d)) {
    const h = hanKhoiCongHienTai(d)
    if (h) moc.push({ ma: 'han_hieu_luc_gp', nhan: 'Giấy phép hết hiệu lực khởi công', ngay: h, canCu: C('Điều 49 khoản 10; Điều 63 khoản 3 điểm a'),
      ghiChu: chuoi(d.hanKhoiCongTrenGp) ? 'Theo hạn ghi trên giấy phép/lần gia hạn gần nhất.' : 'TẠM tính tối đa 12 tháng — nhập hạn ghi trên giấy phép để tính đúng.' })
  }
  return { moc, thieuLichNghi: thieu }
}

// ───────────────────────── Định nghĩa form ─────────────────────────

const coNhanBoSung = (d: DuLieuForm) => !rong(d.ngayThongBaoBoSung)

export const FORM_HO_SO_GPXD_DC: DinhNghiaForm = {
  ma: 'nd217-ho-so-gpxd-dc',
  ten: 'Hồ sơ điều chỉnh, gia hạn, cấp lại giấy phép xây dựng',
  nhom: [
    {
      key: 'tiep_nhan', tieuDe: '1. Tiếp nhận đơn (Mẫu số 02 Phụ lục II)',
      moTa: 'Hồ sơ nộp trực tuyến tại Cổng Dịch vụ công quốc gia; chỉ nhận trực tiếp/bưu chính khi có sự cố khách quan, đột xuất (Điều 54 khoản 1).',
      truong: [
        { key: 'loaiDeNghi', label: 'Đề nghị', kieu: 'radio', batBuoc: true, luaChon: LOAI_DE_NGHI, canCu: C('Điều 63; Điều 64') },
        { key: 'laNhaORiengLe', label: 'Công trình nhà ở riêng lẻ', kieu: 'checkbox', canCu: C('Điều 54 khoản 1 điểm b'), viTriMau: 'Mẫu 02 "Sử dụng cho"' },
        { key: 'tenCongTrinh', label: 'Tên công trình', kieu: 'text', batBuoc: true, doDaiToiDa: 500 },
        { key: 'loaiChuDauTu', label: 'Chủ đầu tư là', kieu: 'radio', batBuoc: true, luaChon: LC([['to_chuc', 'Tổ chức'], ['ca_nhan', 'Hộ gia đình, cá nhân']]) },
        { key: 'chuDauTu', label: 'Tên chủ đầu tư (chủ hộ)', kieu: 'text', batBuoc: true, doDaiToiDa: 300, viTriMau: 'Mẫu 02 mục 1' },
        { key: 'maSoDoanhNghiep', label: 'Mã số doanh nghiệp', kieu: 'mst', viTriMau: 'Mẫu 02 mục 1', hienKhi: laToChuc, batBuocKhi: laToChuc },
        { key: 'diaChiChuDauTu', label: 'Địa chỉ chủ đầu tư', kieu: 'text', doDaiToiDa: 300 },
        { key: 'nguoiDaiDien', label: 'Người đại diện', kieu: 'text', doDaiToiDa: 200, viTriMau: 'Mẫu 02 mục 1', hienKhi: laToChuc, goiY: 'Không nhập số định danh cá nhân vào hệ thống.' },
        { key: 'chucVuDaiDien', label: 'Chức vụ người đại diện', kieu: 'text', doDaiToiDa: 120, viTriMau: 'Mẫu 02 mục 1', hienKhi: laToChuc },
        { key: 'dienThoai', label: 'Số điện thoại', kieu: 'text', doDaiToiDa: 30, viTriMau: 'Mẫu 02 mục 1' },
        { key: 'loDatSo', label: 'Lô đất số', kieu: 'text', doDaiToiDa: 100, viTriMau: 'Mẫu 02 mục 2' },
        { key: 'dienTichLoDat', label: 'Diện tích lô đất', kieu: 'number', min: 0, donVi: 'm2', viTriMau: 'Mẫu 02 mục 2' },
        { key: 'viTriXayDung', label: 'Địa điểm xây dựng (đường/phố, phường/xã, tỉnh)', kieu: 'textarea', batBuoc: true, doDaiToiDa: 1000, viTriMau: 'Mẫu 02 mục 2' },
        { key: 'ngayDon', label: 'Ngày đơn', kieu: 'date', batBuoc: true },
        { key: 'ngayTiepNhan', label: 'Ngày tiếp nhận hồ sơ', kieu: 'date', batBuoc: true, canCu: C('Điều 54 khoản 1 điểm a, khoản 3 điểm a') },
        TRUONG_ND175,
        { key: 'hinhThucNop', label: 'Hình thức nộp', kieu: 'radio', batBuoc: true, canCu: C('Điều 54 khoản 1'),
          luaChon: LC([['truc_tuyen', 'Trực tuyến (Cổng DVC quốc gia)'], ['truc_tiep', 'Trực tiếp tại Bộ phận Một cửa'], ['buu_chinh', 'Bưu chính công ích']]) },
        { key: 'lyDoKhongTrucTuyen', label: 'Sự cố khách quan, đột xuất khiến không thực hiện được trực tuyến', kieu: 'text', doDaiToiDa: 300,
          hienKhi: (d) => !rong(d.hinhThucNop) && !la(d, 'hinhThucNop', 'truc_tuyen'), batBuocKhi: (d) => !rong(d.hinhThucNop) && !la(d, 'hinhThucNop', 'truc_tuyen') },
      ],
    },
    {
      key: 'gp_da_cap', tieuDe: '2. Giấy phép xây dựng đã được cấp (Mẫu số 02 mục 3)',
      truong: [
        { key: 'soGpDaCap', label: 'Số giấy phép (gồm ký hiệu, vd 12/GPXD)', kieu: 'text', batBuoc: true, doDaiToiDa: 60, viTriMau: 'Mẫu 02 mục 3' },
        { key: 'ngayGpDaCap', label: 'Ngày cấp giấy phép', kieu: 'date', batBuoc: true, viTriMau: 'Mẫu 02 mục 3' },
        { key: 'coQuanCapGp', label: 'Cơ quan đã cấp giấy phép', kieu: 'select', batBuoc: true, luaChon: CO_QUAN_CAP_GP, canCu: C('Điều 53 khoản 4 điểm a; Điều 76 khoản 22') },
        { key: 'noiDungGpDaCap', label: 'Nội dung giấy phép đã cấp (tóm tắt)', kieu: 'textarea', doDaiToiDa: 3000, viTriMau: 'Mẫu 02 mục 3' },
        { key: 'capCongTrinhGp', label: 'Cấp công trình theo giấy phép đã cấp', kieu: 'select', luaChon: CAP_CONG_TRINH },
      ],
    },
    {
      key: 'noi_dung', tieuDe: '3. Nội dung đề nghị (Mẫu số 02 mục 4, 5)',
      truong: [
        // Điều chỉnh — Đ63 k1, k2
        { key: 'thayDoi', label: 'Nội dung thiết kế thay đổi (Điều 63 khoản 1)', kieu: 'multiselect', luaChon: THAY_DOI_D63, canCu: C('Điều 63 khoản 1'), hienKhi: laDieuChinh,
          goiY: 'Không thay đổi nội dung nào tại điểm a, b, c thì chủ đầu tư không phải điều chỉnh giấy phép (điểm d).' },
        { key: 'noiDungDieuChinh', label: 'Nội dung đề nghị điều chỉnh so với giấy phép đã cấp (mỗi dòng một nội dung)', kieu: 'textarea', doDaiToiDa: 5000, viTriMau: 'Mẫu 02 mục 4', hienKhi: laDieuChinh, batBuocKhi: laDieuChinh },
        { key: 'thayDoiCap', label: 'Điều chỉnh thiết kế làm thay đổi cấp công trình', kieu: 'checkbox', canCu: C('Điều 53 khoản 4 điểm d'), hienKhi: laDieuChinh },
        { key: 'capSauDieuChinh', label: 'Cấp công trình sau điều chỉnh', kieu: 'select', luaChon: CAP_CONG_TRINH, canCu: C('Điều 53 khoản 4 điểm d'),
          hienKhi: (d) => laDieuChinh(d) && co(d, 'thayDoiCap'), batBuocKhi: (d) => laDieuChinh(d) && co(d, 'thayDoiCap') },
        { key: 'trongKhuKinhTe', label: 'Công trình nằm trong KCN, KCX, khu công nghệ cao, khu kinh tế được giao Ban Quản lý', kieu: 'checkbox', canCu: C('Điều 53 khoản 2'),
          hienKhi: (d) => laDieuChinh(d) && co(d, 'thayDoiCap') },
        { key: 'capCaoNhatDuAn', label: 'Dự án nhiều công trình: cấp công trình cao nhất của dự án (nếu có)', kieu: 'select', luaChon: CAP_CONG_TRINH, canCu: C('Điều 53 khoản 4 điểm c'),
          hienKhi: (d) => laDieuChinh(d) && co(d, 'thayDoiCap') },
        { key: 'thayDoiDat', label: 'Điều chỉnh có thay đổi diện tích sử dụng đất hoặc chức năng sử dụng đất', kieu: 'checkbox', canCu: C('Điều 63 khoản 2 điểm đ'), hienKhi: laDieuChinh },
        // Gia hạn — Đ63 k3
        { key: 'soLanDaGiaHan', label: 'Số lần giấy phép đã được gia hạn trước đây', kieu: 'select', luaChon: LC([['0', 'Chưa gia hạn lần nào'], ['1', 'Đã gia hạn 01 lần'], ['2', 'Đã gia hạn 02 lần']]),
          canCu: C('Điều 63 khoản 3 điểm a'), hienKhi: laGiaHan, batBuocKhi: laGiaHan },
        { key: 'ngayGiaHanGanNhat', label: 'Ngày gia hạn gần nhất', kieu: 'date', canCu: C('Điều 49 khoản 10'),
          hienKhi: (d) => laGiaHan(d) && (soTu(d.soLanDaGiaHan) ?? 0) > 0, batBuocKhi: (d) => laGiaHan(d) && (soTu(d.soLanDaGiaHan) ?? 0) > 0 },
        { key: 'hanKhoiCongTrenGp', label: 'Thời hạn khởi công ghi trên giấy phép (hoặc trên lần gia hạn gần nhất)', kieu: 'date', canCu: C('Điều 49 khoản 10'), hienKhi: laGiaHan,
          goiY: 'Giấy phép có thể ghi ngắn hơn 12 tháng. Để trống thì hệ thống tạm lấy tối đa 12 tháng.' },
        { key: 'daKhoiCong', label: 'Công trình đã khởi công', kieu: 'checkbox', canCu: C('Điều 63 khoản 3 điểm a'), hienKhi: laGiaHan },
        { key: 'lyDoGiaHan', label: 'Lý do đề nghị gia hạn', kieu: 'textarea', doDaiToiDa: 3000, viTriMau: 'Mẫu 02 mục 4', hienKhi: laGiaHan, batBuocKhi: laGiaHan },
        // Cấp lại — Đ64
        { key: 'lyDoCapLai', label: 'Lý do đề nghị cấp lại', kieu: 'radio', luaChon: LC([['rach_nat', 'Giấy phép bị rách, nát'], ['bi_mat', 'Giấy phép bị mất']]), canCu: C('Điều 64 khoản 1, 3'), hienKhi: laCapLai, batBuocKhi: laCapLai },
        { key: 'ghiChuCapLai', label: 'Trình bày lý do cấp lại (theo đơn)', kieu: 'textarea', doDaiToiDa: 2000, viTriMau: 'Mẫu 02 mục 4', hienKhi: laCapLai },
        { key: 'thoiGianHoanThanh', label: 'Dự kiến thời gian hoàn thành công trình theo thiết kế điều chỉnh/gia hạn', kieu: 'number', min: 1, soNguyen: true, donVi: 'tháng', viTriMau: 'Mẫu 02 mục 5',
          hienKhi: (d) => laDieuChinh(d) || laGiaHan(d), batBuocKhi: (d) => laDieuChinh(d) || laGiaHan(d) },
      ],
    },
    {
      key: 'ho_so', tieuDe: '4. Thành phần hồ sơ (Điều 63 khoản 2, 3; Điều 64 khoản 2)',
      truong: [
        { key: 'hs_don', label: 'Đơn đề nghị theo Mẫu số 02 Phụ lục II', kieu: 'checkbox', canCu: C('Điều 63 khoản 2 điểm a, khoản 3 điểm b; Điều 64 khoản 2 điểm a') },
        { key: 'hs_gpVaBanVe', label: 'b) Giấy phép xây dựng kèm hồ sơ bản vẽ đã được cấp kèm theo giấy phép', kieu: 'checkbox', canCu: C('Điều 63 khoản 2 điểm b'), hienKhi: laDieuChinh },
        { key: 'hs_banVeDieuChinh', label: 'c) Bộ bản vẽ thiết kế xây dựng điều chỉnh (có điều chỉnh dự án thì gồm thiết kế điều chỉnh tại BCNCKT)', kieu: 'checkbox', canCu: C('Điều 63 khoản 2 điểm c'), hienKhi: laDieuChinh },
        { key: 'hs_ketQuaThamDinhDc', label: 'd) Báo cáo kết quả thẩm định và văn bản phê duyệt thiết kế điều chỉnh (có nội dung an toàn chịu lực, PCCC, môi trường) kèm bản vẽ theo điểm d khoản 1 Điều 57 cho phần điều chỉnh', kieu: 'checkbox', canCu: C('Điều 63 khoản 2 điểm d'), hienKhi: laDieuChinh },
        { key: 'giayToDat', label: 'đ) Giấy tờ hợp pháp về đất đai (Điều 55)', kieu: 'select', luaChon: GIAY_TO_DAT.filter((x) => /^k\d+$/.test(x.value)), canCu: C('Điều 55; Điều 63 khoản 2 điểm đ'),
          hienKhi: (d) => laDieuChinh(d) && co(d, 'thayDoiDat'), batBuocKhi: (d) => laDieuChinh(d) && co(d, 'thayDoiDat') },
        { key: 'hs_datDai', label: 'đ) Đã có giấy tờ về đất đai trong hồ sơ', kieu: 'checkbox', canCu: C('Điều 63 khoản 2 điểm đ'), hienKhi: (d) => laDieuChinh(d) && co(d, 'thayDoiDat') },
        { key: 'hs_banGp', label: 'b) Bản chính hoặc bản sao có chứng thực giấy phép xây dựng, hoặc giấy phép dưới dạng điện tử đã được cấp', kieu: 'checkbox', canCu: C('Điều 63 khoản 3 điểm b'), hienKhi: laGiaHan },
        { key: 'hs_banGpRachNat', label: 'b) Bản chính hoặc bản sao có chứng thực giấy phép đã cấp (trường hợp rách, nát)', kieu: 'checkbox', canCu: C('Điều 64 khoản 2 điểm b'),
          hienKhi: (d) => laCapLai(d) && la(d, 'lyDoCapLai', 'rach_nat') },
      ],
    },
    {
      key: 'xu_ly', tieuDe: '5. Thẩm định hồ sơ (Điều 54 khoản 2, 3)',
      moTa: 'Thông báo bổ sung chỉ một lần (thư điện tử hoặc tin nhắn).',
      truong: [
        { key: 'ngayHoSoHopLe', label: 'Ngày nhận đủ hồ sơ hợp lệ', kieu: 'date', canCu: C('Điều 54 khoản 1 điểm b'), goiY: 'Để trống thì hệ thống tạm tính từ ngày tiếp nhận.' },
        { key: 'ngayThongBaoBoSung', label: 'Ngày gửi thông báo bổ sung, hoàn chỉnh hồ sơ', kieu: 'date', canCu: C('Điều 54 khoản 2 điểm b, khoản 3 điểm b') },
        { key: 'noiDungBoSung', label: 'Tài liệu còn thiếu / không đúng (mỗi dòng một nội dung)', kieu: 'textarea', doDaiToiDa: 5000, hienKhi: coNhanBoSung, batBuocKhi: coNhanBoSung },
        { key: 'ngayCdtNhanThongBao', label: 'Ngày chủ đầu tư nhận thông báo', kieu: 'date', hienKhi: coNhanBoSung },
        { key: 'ngayNhanBoSung', label: 'Ngày nhận hồ sơ bổ sung', kieu: 'date', hienKhi: coNhanBoSung },
        { key: 'boSungKhongDat', label: 'Hồ sơ bổ sung không đáp ứng nội dung thông báo', kieu: 'checkbox', hienKhi: (d) => !rong(d.ngayNhanBoSung) },
        { key: 'coLayYKien', label: 'Có lấy ý kiến cơ quan quản lý nhà nước về lĩnh vực liên quan', kieu: 'checkbox', canCu: C('Điều 54 khoản 2 điểm a, c; khoản 3 điểm a, c') },
        { key: 'coQuanLayYKien', label: 'Cơ quan được hỏi ý kiến, nội dung', kieu: 'text', doDaiToiDa: 300, hienKhi: (d) => co(d, 'coLayYKien'), batBuocKhi: (d) => co(d, 'coLayYKien') },
        { key: 'ngayGuiLayYKien', label: 'Ngày gửi văn bản lấy ý kiến', kieu: 'date', hienKhi: (d) => co(d, 'coLayYKien'), batBuocKhi: (d) => co(d, 'coLayYKien') },
        { key: 'ngayCoQuanNhanYKien', label: 'Ngày cơ quan được hỏi nhận hồ sơ', kieu: 'date', hienKhi: (d) => co(d, 'coLayYKien') },
        { key: 'dk_dcThietKe', label: 'Đạt: thiết kế điều chỉnh đã được thẩm định, phê duyệt, có nội dung bảo đảm an toàn chịu lực, PCCC, bảo vệ môi trường', kieu: 'checkbox', canCu: C('Điều 63 khoản 2 điểm d'), hienKhi: laDieuChinh },
        { key: 'dk_dcDieuKien', label: 'Đạt: phần điều chỉnh đáp ứng điều kiện cấp phép (Điều 50/51) — đất đai, quy hoạch, an toàn, môi trường, PCCC, hạ tầng', kieu: 'checkbox', canCu: C('Điều 50; Điều 51; Điều 54 khoản 2 điểm a'), hienKhi: laDieuChinh },
      ],
    },
    {
      key: 'ket_qua', tieuDe: '6. Kết quả (phụ lục điều chỉnh/gia hạn kèm giấy phép — Điều 63 khoản 3 điểm c)',
      moTa: 'Điều chỉnh, gia hạn: ghi trực tiếp trên bản chính giấy phép hoặc lập phụ lục bổ sung kèm giấy phép. Cấp lại: giấy phép cấp lại là bản sao giấy phép đã cấp.',
      truong: [
        { key: 'ketQua', label: 'Kết quả', kieu: 'radio', luaChon: LC([['chap_thuan', 'Chấp thuận (điều chỉnh / gia hạn / cấp lại)'], ['khong', 'Không chấp thuận (thông báo lý do)']]) },
        { key: 'lyDoKhong', label: 'Lý do không chấp thuận', kieu: 'textarea', doDaiToiDa: 5000, hienKhi: (d) => la(d, 'ketQua', 'khong'), batBuocKhi: (d) => la(d, 'ketQua', 'khong') },
        { key: 'ngayKetQua', label: 'Ngày ký (phụ lục điều chỉnh/gia hạn; bản sao cấp lại; thông báo không chấp thuận)', kieu: 'date', hienKhi: (d) => !rong(d.ketQua) },
        { key: 'daCapBanSao', label: 'Đã lập và cấp bản sao giấy phép cho chủ đầu tư (cấp lại)', kieu: 'checkbox', canCu: C('Điều 64 khoản 1'),
          hienKhi: (d) => laCapLai(d) && la(d, 'ketQua', 'chap_thuan') },
        { key: 'chucDanhKy', label: 'Chức danh người ký', kieu: 'text', doDaiToiDa: 120, goiY: 'vd: KT. GIÁM ĐỐC / PHÓ GIÁM ĐỐC', hienKhi: (d) => la(d, 'ketQua', 'chap_thuan') },
        { key: 'nguoiKy', label: 'Họ tên người ký', kieu: 'text', doDaiToiDa: 120, hienKhi: (d) => la(d, 'ketQua', 'chap_thuan') },
      ],
    },
  ],
  quyTac: [] as QuyTac[],
}

const ph = (ma: string, mucDo: PhatHien['mucDo'], noiDung: string, canCu?: string, truong?: string): PhatHien => ({ ma, mucDo, noiDung, canCu, truong })

FORM_HO_SO_GPXD_DC.quyTac.push(
  {
    ma: 'tham_quyen',
    kiem: (d) => {
      const r = xacDinhThamQuyenDc(d)
      if (r.coQuan === 'so_xay_dung') return ph('tham_quyen', 'thong_tin', r.noiDung, r.canCu)
      if (r.coQuan === 'chua_du_thong_tin') return ph('tham_quyen', 'canh_bao', r.noiDung, r.canCu)
      return ph('tham_quyen', 'loi', `${r.noiDung} Sở không giải quyết hồ sơ này — hướng dẫn chủ đầu tư, nêu rõ lý do.`, r.canCu, 'coQuanCapGp')
    },
  },
  QUY_TAC_ND175,
  {
    ma: 'dieu_chinh',
    kiem: (d) => {
      if (!laDieuChinh(d)) return null
      const ds = Array.isArray(d.thayDoi) ? d.thayDoi : []
      return ds.length ? null : ph('khong_phai_dieu_chinh', 'loi', 'Chưa chọn nội dung thay đổi theo điểm a, b, c khoản 1 Điều 63. Không thay đổi các nội dung này thì chủ đầu tư không phải điều chỉnh giấy phép (điểm d).', C('Điều 63 khoản 1'), 'thayDoi')
    },
  },
  {
    ma: 'gia_han',
    kiem: (d) => {
      if (!laGiaHan(d)) return null
      const out: PhatHien[] = []
      if ((soTu(d.soLanDaGiaHan) ?? 0) >= 2) out.push(ph('gia_han_toi_da', 'loi', 'Giấy phép đã được gia hạn 02 lần — mỗi giấy phép chỉ được gia hạn tối đa 02 lần.', C('Điều 63 khoản 3 điểm a'), 'soLanDaGiaHan'))
      if (co(d, 'daKhoiCong')) out.push(ph('gia_han_da_khoi_cong', 'loi', 'Công trình đã khởi công: chỉ gia hạn khi đến thời điểm giấy phép hết hiệu lực khởi công mà công trình chưa khởi công.', C('Điều 63 khoản 3 điểm a'), 'daKhoiCong'))
      const max = hanKhoiCongToiDa(d); const tren = chuoi(d.hanKhoiCongTrenGp)
      if (tren && max && tren > max) out.push(ph('han_gp_qua_12_thang', 'canh_bao', `Hạn khởi công ghi ${tren} vượt 12 tháng kể từ ngày cấp/gia hạn (${max}) — kiểm tra lại.`, C('Điều 49 khoản 10'), 'hanKhoiCongTrenGp'))
      const h = hanKhoiCongHienTai(d); const tn = chuoi(d.ngayTiepNhan)
      if (h && tn && tn > h) out.push(ph('gia_han_sau_het_hieu_luc', 'canh_bao', `Đề nghị gia hạn tiếp nhận ngày ${tn}, sau ngày giấy phép hết hiệu lực khởi công (${h}) — đối chiếu khoản 3 Điều 63 trước khi giải quyết.`, C('Điều 49 khoản 10; Điều 63 khoản 3 điểm a'), 'ngayTiepNhan'))
      // Gia hạn SỚM (người dùng chốt 24/11/2026: chỉ cảnh báo, không chặn). Luật không cấm đề nghị trước hạn, nhưng
      // hạn mới tính 12 tháng từ ngày gia hạn (Đ49 k10) nên phần hiệu lực còn lại bị "mất" và vẫn tính một lần gia hạn.
      // Ngưỡng 30 ngày là quy ước nội bộ để tránh cảnh báo thừa, KHÔNG phải quy định pháp luật.
      const conLai = h && tn ? soNgayGiua(tn, h) : null
      if (conLai != null && conLai > NGUONG_GIA_HAN_SOM) {
        out.push(ph('gia_han_som', 'canh_bao', `Giấy phép còn ${conLai} ngày hiệu lực khởi công (đến ${h}). Gia hạn bây giờ thì hạn mới chỉ tính 12 tháng kể từ ngày gia hạn — thực tế chỉ kéo dài thêm khoảng ${365 - conLai} ngày, và vẫn tính là một trong 02 lần gia hạn tối đa. Trao đổi với chủ đầu tư trước khi giải quyết.`, C('Điều 49 khoản 10; Điều 63 khoản 3 điểm a'), 'ngayTiepNhan'))
      }
      return out
    },
  },
  {
    ma: 'ngay_hop_ly',
    kiem: (d) => {
      const out: PhatHien[] = []
      const truoc = (a: string, b: string, nhanA: string, nhanB: string) => {
        const x = chuoi(d[a]); const y = chuoi(d[b])
        if (x && y && y < x) out.push(ph(`thu_tu_ngay:${b}`, 'loi', `${nhanB} (${y}) không thể trước ${nhanA} (${x}).`, undefined, b))
      }
      truoc('ngayGpDaCap', 'ngayDon', 'ngày cấp giấy phép', 'Ngày đơn')
      truoc('ngayDon', 'ngayTiepNhan', 'ngày đơn', 'Ngày tiếp nhận')
      truoc('ngayTiepNhan', 'ngayHoSoHopLe', 'ngày tiếp nhận', 'Ngày nhận đủ hồ sơ hợp lệ')
      truoc('ngayTiepNhan', 'ngayThongBaoBoSung', 'ngày tiếp nhận', 'Ngày thông báo bổ sung')
      truoc('ngayThongBaoBoSung', 'ngayNhanBoSung', 'ngày thông báo bổ sung', 'Ngày nhận hồ sơ bổ sung')
      truoc('ngayTiepNhan', 'ngayKetQua', 'ngày tiếp nhận', 'Ngày ký phụ lục/thông báo')
      if (laGiaHan(d) && (soTu(d.soLanDaGiaHan) ?? 0) > 0) {
        truoc('ngayGpDaCap', 'ngayGiaHanGanNhat', 'ngày cấp giấy phép', 'Ngày gia hạn gần nhất')
        // Lần gia hạn trước phải xảy ra trước hồ sơ đang xử lý (Codex Mẫu 02 #3).
        truoc('ngayGiaHanGanNhat', 'ngayTiepNhan', 'ngày gia hạn gần nhất', 'Ngày tiếp nhận')
      }
      return out
    },
  },
  {
    ma: 'thoi_han',
    kiem: (d) => {
      const out: PhatHien[] = []
      const m = tinhMocDc(d)
      const get = (ma: string) => m.moc.find((x) => x.ma === ma)?.ngay ?? null
      const tb = chuoi(d.ngayThongBaoBoSung); const hanTd = get('han_tham_dinh')
      if (tb && hanTd && tb > hanTd) out.push(ph('qua_han_tham_dinh', 'canh_bao', `Thông báo bổ sung ngày ${tb} muộn hơn hạn thẩm định (${hanTd}).`, C('Điều 54'), 'ngayThongBaoBoSung'))
      const kq = chuoi(d.ngayKetQua); const hanKq = get('han_ket_qua')
      if (kq && hanKq && kq > hanKq) out.push(ph('qua_han_ket_qua', 'canh_bao', `Ngày trả kết quả ${kq} muộn hơn hạn ${hanKq}.`, C('Điều 54 khoản 1 điểm b'), 'ngayKetQua'))
      if (m.thieuLichNghi) out.push(ph('lich_nghi', 'canh_bao', 'Lịch nghỉ lễ, Tết và nghỉ bù của năm liên quan chưa khai đủ: hạn tính được có thể SỚM hơn hạn thật.'))
      return out
    },
  },
  {
    ma: 'ho_so_du',
    kiem: (d) => {
      const thieu: string[] = []
      const can = (k: string, ten: string, dk = true) => { if (dk && !co(d, k)) thieu.push(ten) }
      can('hs_don', 'đơn Mẫu số 02', !rong(d.loaiDeNghi))
      can('hs_gpVaBanVe', 'giấy phép và hồ sơ bản vẽ đã cấp', laDieuChinh(d))
      can('hs_banVeDieuChinh', 'bộ bản vẽ thiết kế điều chỉnh', laDieuChinh(d))
      can('hs_ketQuaThamDinhDc', 'báo cáo kết quả thẩm định và văn bản phê duyệt thiết kế điều chỉnh', laDieuChinh(d))
      can('hs_datDai', 'giấy tờ về đất đai', laDieuChinh(d) && co(d, 'thayDoiDat'))
      can('hs_banGp', 'bản chính/bản sao chứng thực/bản điện tử giấy phép', laGiaHan(d))
      can('hs_banGpRachNat', 'bản chính/bản sao chứng thực giấy phép bị rách, nát', laCapLai(d) && la(d, 'lyDoCapLai', 'rach_nat'))
      const out: PhatHien[] = []
      if (thieu.length) out.push(ph('ho_so_thieu', 'canh_bao', `Hồ sơ còn thiếu: ${thieu.join('; ')}. Thông báo MỘT lần để bổ sung, hoàn chỉnh.`, C('Điều 54; Điều 63; Điều 64')))
      if (laDieuChinh(d) && co(d, 'thayDoiDat') && !rong(d.giayToDat) && !laGiayToDat(d)) out.push(ph('giay_to_dat', 'loi', 'Cần giấy tờ hợp pháp về đất đai theo Điều 55.', C('Điều 63 khoản 2 điểm đ'), 'giayToDat'))
      return out
    },
  },
  {
    ma: 'ket_qua',
    kiem: (d) => {
      const out: PhatHien[] = []
      if (la(d, 'ketQua', 'chap_thuan')) {
        if (choBoSung(d)) out.push(ph('kq_cho_bo_sung', 'loi', 'Đang chờ hồ sơ bổ sung — chưa đủ căn cứ chấp thuận.', C('Điều 54'), 'ketQua'))
        if (boSungKhongDatHieuLuc(d)) out.push(ph('kq_bo_sung_khong_dat', 'loi', 'Hồ sơ bổ sung không đáp ứng: phải thông báo lý do không chấp thuận.', C('Điều 54 khoản 2 điểm b, khoản 3 điểm b'), 'ketQua'))
        if (laDieuChinh(d) && (!co(d, 'dk_dcThietKe') || !co(d, 'dk_dcDieuKien'))) out.push(ph('kq_dc_chua_du_dieu_kien', 'loi', 'Chưa xác nhận đủ điều kiện điều chỉnh (thiết kế điều chỉnh đã thẩm định, phê duyệt; phần điều chỉnh đáp ứng điều kiện cấp phép).', C('Điều 63 khoản 2 điểm d; Điều 50; Điều 51'), 'dk_dcThietKe'))
      }
      if (boSungKhongDatHieuLuc(d) && !la(d, 'ketQua', 'khong')) out.push(ph('phai_bao_khong', 'canh_bao', 'Hồ sơ bổ sung không đáp ứng: thông báo lý do không chấp thuận trong 01 ngày làm việc.', C('Điều 54 khoản 2 điểm b, khoản 3 điểm b'), 'ketQua'))
      return out
    },
  },
)

// ───────────────────────── Xuất phụ lục điều chỉnh/gia hạn ─────────────────────────

export type MauXuatGpxdDc = 'pl2-dc'

export function dieuKienXuatDc(mau: MauXuatGpxdDc, d: DuLieuForm, loiForm: PhatHien[], canhBao: PhatHien[] = []): string[] {
  if (mau !== 'pl2-dc') return ['Mẫu không hỗ trợ.']
  const chan: string[] = []
  const tq = xacDinhThamQuyenDc(d)
  if (tq.coQuan !== 'so_xay_dung') chan.push(`Thẩm quyền: ${tq.noiDung}`)
  if (laCapLai(d)) chan.push('Cấp lại: giấy phép cấp lại là bản sao giấy phép đã cấp (khoản 1 Điều 64) — sao từ hồ sơ gốc, không lập phụ lục.')
  if (!laDieuChinh(d) && !laGiaHan(d) && !laCapLai(d)) chan.push('Chưa chọn đề nghị điều chỉnh / gia hạn / cấp lại.')
  if (!la(d, 'ketQua', 'chap_thuan')) chan.push('Chỉ lập phụ lục khi kết quả là "Chấp thuận".')
  for (const l of loiForm) chan.push(l.noiDung)
  for (const c of canhBao) if (c.ma === 'ho_so_thieu') chan.push(c.noiDung)
  return [...new Set(chan)]
}

export function trangThaiGpxdDc(d: DuLieuForm): 'MOI' | 'DANG_XU_LY' | 'HOAN_THANH' | 'HUY' {
  const kq = kiemTraForm(FORM_HO_SO_GPXD_DC, d)
  // Không chấp thuận chỉ đóng hồ sơ khi đã chọn loại đề nghị và ngày tháng hợp lệ, đúng thứ tự (Codex Mẫu 02 #5).
  const ngaySai = kq.loi.some((l) => /^(ngay|thu_tu_ngay):/.test(l.ma))
  if (la(d, 'ketQua', 'khong') && !rong(d.loaiDeNghi) && !rong(d.ngayKetQua) && !rong(d.lyDoKhong) && !ngaySai) return 'HUY'
  if (la(d, 'ketQua', 'chap_thuan') && !rong(d.ngayKetQua)) {
    // Cấp lại: hoàn thành khi đã xác nhận cấp bản sao giấy phép (Codex Mẫu 02 #4).
    const chan = laCapLai(d)
      ? kq.loi.length > 0 || kq.canhBao.some((c) => c.ma === 'ho_so_thieu') || !co(d, 'daCapBanSao')
      : dieuKienXuatDc('pl2-dc', d, kq.loi, kq.canhBao).length > 0
    if (!chan) return 'HOAN_THANH'
  }
  if (!rong(d.ngayThongBaoBoSung) || co(d, 'coLayYKien') || !rong(d.ketQua)) return 'DANG_XU_LY'
  return 'MOI'
}
