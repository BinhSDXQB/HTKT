import 'server-only'
import { Packer, Paragraph, TextRun, TabStopType } from 'docx'
import { run, center, justify, buildSigning, wrap } from '@/lib/htkt/van-ban-docx'
import { chuoi, soTu, cacTruongHien, type DuLieuForm } from '@/lib/form-thong-minh/kiem-tra'
import { parseNgay } from '@/lib/form-thong-minh/ngay-lam-viec'
import { CAP_CONG_TRINH } from './nd217-bcnckt'
import { FORM_HO_SO_GPXD, laDiDoi, type MauXuatGpxd } from './nd217-gpxd'
import { FORM_HO_SO_GPXD_DC, laGiaHan, congThang, type MauXuatGpxdDc } from './nd217-gpxd-dc'
import { hienNgay } from '@/lib/form-thong-minh/ngay-lam-viec'

// Mẫu số 03 Phụ lục II NĐ 217/2026/NĐ-CP — GIẤY PHÉP XÂY DỰNG MỚI, phần 2.1 (không theo tuyến) và 2.3 (theo
// tuyến); Mẫu số 04 — GIẤY PHÉP SỬA CHỮA, CẢI TẠO, DI DỜI; phụ lục "ĐIỀU CHỈNH/GIA HẠN GIẤY PHÉP" (khối cuối
// Mẫu 03, Đ63 k3 c) cho hồ sơ Mẫu 02 (thêm 24/11/2026). Câu chữ từng dòng chép nguyên văn bản Công báo trong kho VBPL (đọc 24/11/2026); thiếu dữ liệu in
// "…………" để cán bộ điền tay. Bố cục theo mẫu: cơ quan cấp phép trái, quốc hiệu và ngày phải, "Số: …/GPXD"
// dưới tiêu đề. Số định danh cá nhân của chủ đầu tư là cá nhân KHÔNG lưu trong hệ thống → để trống.

const PH = '…………'
const FONT = 'Times New Roman'
const RIGHT_TAB = 9000
const v = (d: DuLieuForm, k: string) => chuoi(d[k]) || PH
const so = (d: DuLieuForm, k: string, donVi: string) => { const n = soTu(d[k]); return n == null ? `${PH} ${donVi}` : `${n.toLocaleString('vi-VN')} ${donVi}` }
const nhan = (ds: { value: string; label: string }[], val: string) => ds.find((x) => x.value === val)?.label ?? (val || PH)
const dong = (s: string) => justify([run(s)], 40, 0)
const muc = (s: string) => justify([run(s, { bold: true })], 60, 0)

function ngayChu(iso: string): string {
  const d = parseNgay(iso || null)
  return d ? `ngày ${d.getUTCDate()} tháng ${d.getUTCMonth() + 1} năm ${d.getUTCFullYear()}` : 'ngày … tháng … năm …'
}

function dauGiayPhep(d: DuLieuForm, tieuDe: string, hauToSo: string | null, loai?: string, phuDe?: string): Paragraph[] {
  const dongPhu = phuDe ?? (loai ? `(Sử dụng cho công trình: ${loai})` : '')
  const tab = (trai: TextRun, phai: TextRun, after = 0) => new Paragraph({ tabStops: [{ type: TabStopType.CENTER, position: RIGHT_TAB }], spacing: { after }, children: [trai, phai] })
  return [
    tab(run('UBND TỈNH QUẢNG TRỊ', { size: 24 }), new TextRun({ text: '\tCỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM', font: FONT, size: 24, bold: true })),
    tab(run('SỞ XÂY DỰNG', { bold: true, size: 24 }), new TextRun({ text: '\tĐộc lập - Tự do - Hạnh phúc', font: FONT, size: 26, bold: true })),
    tab(run('________', { size: 24 }), new TextRun({ text: '\t_______________________', font: FONT, size: 24 }), 60),
    tab(run(''), new TextRun({ text: `\tQuảng Trị, ${ngayChu(chuoi(d.ngayKetQua))}`, font: FONT, size: 26, italics: true }), 240),
    // Chưa có số hoặc ngày cấp → ghi rõ là dự thảo ngay trong tệp (Codex #4).
    ...((hauToSo && !chuoi(d.soGiayPhep)) || !chuoi(d.ngayKetQua) ? [center([run('DỰ THẢO', { bold: true, italics: true })], 120)] : []),
    center([run(tieuDe, { bold: true })], 60),
    ...(hauToSo ? [center([run(`Số: ${chuoi(d.soGiayPhep) || '…'}/${hauToSo}`)], dongPhu ? 60 : 240)] : []),
    ...(dongPhu ? [center([run(dongPhu, { italics: true })], 240)] : []),
  ]
}

function thietKe(d: DuLieuForm, coChuTriThamTra = true, coMa = true): Paragraph[] {
  const coThamTra = !!chuoi(d.thuocDienThamTra) && chuoi(d.thuocDienThamTra) !== 'khong'
  return [
    ...(coMa ? [dong(`- Mã định danh công trình xây dựng (theo quy định của Chính phủ về điều kiện năng lực hoạt động xây dựng, Hệ thống thông tin, Cơ sở dữ liệu quốc gia về hoạt động xây dựng): ${v(d, 'maDinhDanhCongTrinh')}`)] : []),
    dong(`- Theo thiết kế: ${v(d, 'tenHoSoThietKe')}`),
    dong(`- Do: ${v(d, 'toChucThietKe')} lập`),
    dong(`- Chủ nhiệm, chủ trì thiết kế: ${v(d, 'chuNhiemThietKe')}`),
    dong(`- Đơn vị thẩm định, thẩm tra (nếu có): ${chuoi(d.donViThamDinhThamTra) || (coThamTra ? PH : 'Không có')}`),
    ...(coChuTriThamTra ? [dong(`- Chủ trì thẩm tra thiết kế: ${coThamTra ? v(d, 'chuTriThamTra') : 'Không có'}`)] : []),
  ]
}

// Cấp IN TRÊN GIẤY PHÉP là cấp của công trình xin phép (capCongTrinhGp), không phải cấp cao nhất của dự án
// dùng để xác định thẩm quyền (Codex 24/11/2026 #2).
const loaiCap = (d: DuLieuForm) => dong(`- Loại, cấp công trình: ${v(d, 'loaiCongTrinh')}, ${nhan(CAP_CONG_TRINH, chuoi(d.capCongTrinhGp))}`)

function noiDung21(d: DuLieuForm, so = '2.1', coMa = true): Paragraph[] {
  return [
    dong(`${so}. Đối với công trình không theo tuyến`),
    dong(`- Được phép xây dựng công trình: ${v(d, 'tenCongTrinh')}`),
    ...thietKe(d, true, coMa),
    loaiCap(d),
    dong('- Gồm các nội dung sau:'),
    ...chiTiet21(d),
  ]
}

/** Các dòng "+ ..." của mục 2.1 Mẫu 03 (dùng lại cho Mẫu 04 mục 3.1). */
function chiTiet21(d: DuLieuForm): Paragraph[] {
  const out: Paragraph[] = [
    dong(`+ Vị trí xây dựng (ghi rõ lô đất, địa chỉ): ${v(d, 'viTriXayDung')}`),
    dong(`+ Cốt xây dựng: ${v(d, 'cotXayDung')} m.`),
    dong(`+ Khoảng lùi (nếu có): ${chuoi(d.khoangLui) ? `${chuoi(d.khoangLui)} m` : PH}.`),
    dong(`+ Mật độ xây dựng: ${v(d, 'matDoXayDung')}, hệ số sử dụng đất: ${v(d, 'heSoSuDungDat')}`),
    dong(`+ Chỉ giới đường đỏ: ${v(d, 'chiGioiDuongDo')}, chỉ giới xây dựng: ${v(d, 'chiGioiXayDung')}`),
    dong(`+ Màu sắc công trình (nếu có): ${v(d, 'mauSac')}`),
    dong(`+ Chiều sâu công trình (đối với công trình có tầng hầm): ${v(d, 'chieuSau')}`),
  ]
  if (d.laDangNha === true) {
    out.push(
      dong('Đối với công trình dân dụng và công trình có kết cấu dạng nhà, bổ sung các nội dung sau:'),
      dong(`+ Diện tích xây dựng tầng 1 (tầng trệt): ${so(d, 'dienTichTang1', 'm2')}`),
      dong(`+ Tổng diện tích sàn (bao gồm cả tầng hầm và tầng lửng): ${so(d, 'tongDienTichSan', 'm2')}`),
      dong(`+ Chiều cao công trình: ${so(d, 'chieuCao', 'm')};`),
      dong(`+ Số tầng (trong đó ghi rõ số tầng hầm và tầng lửng): ${v(d, 'soTang')}`),
    )
  }
  return out
}

function noiDung23(d: DuLieuForm, so = '2.3', coMa = true): Paragraph[] {
  return [
    dong(`${so}. Đối với công trình theo tuyến`),
    dong(`Được phép xây dựng công trình: ${v(d, 'tenCongTrinh')}`),
    ...thietKe(d, true, coMa),
    // Mục 2.3 của mẫu không có dòng loại, cấp; bổ sung vì Điều 49 khoản 4 bắt buộc nội dung này (Codex #3).
    loaiCap(d),
    dong('- Gồm các nội dung sau:'),
    ...chiTiet23(d),
  ]
}

/** Các dòng "+ ..." của mục 2.3 Mẫu 03 (dùng lại cho Mẫu 04 mục 3.1). */
function chiTiet23(d: DuLieuForm): Paragraph[] {
  return [
    dong(`+ Vị trí xây dựng (ghi rõ vị trí, địa chỉ): ${v(d, 'viTriXayDung')}`),
    dong(`+ Hướng tuyến công trình: ${v(d, 'huongTuyen')}`),
    dong(`+ Cốt xây dựng: ${v(d, 'cotXayDung')}`),
    dong(`+ Chiều sâu công trình (đối với công trình ngầm theo tuyến): ${v(d, 'chieuSau')}`),
  ]
}

const LOAI_SU_DUNG: Record<string, string> = { khong_theo_tuyen: 'Không theo tuyến', theo_tuyen: 'Theo tuyến' }
const NHOM_SU_DUNG: Record<string, string> = { ton_giao: 'Tín ngưỡng, tôn giáo', tuong_dai: 'Tượng đài, tranh hoành tráng' }

/** Mục 1–4 của Mẫu 03. `p` là tiền tố đánh số khi lồng vào mục 1 Mẫu 05 ("1." → 1.1, 1.2, 1.2.1…). */
function than03(d: DuLieuForm, p = ''): Paragraph[] {
  const theoTuyen = chuoi(d.loaiCongTrinhGp) === 'theo_tuyen'
  const laToChuc = chuoi(d.loaiChuDauTu) === 'to_chuc'
  const tg = soTu(d.thoiGianHoanThanh)
  return [
    dong(`${p}1. Cấp cho: ${v(d, 'chuDauTu')}; Số định danh cá nhân/Mã số doanh nghiệp: ${laToChuc ? v(d, 'maSoDoanhNghiep') : PH}`),
    dong(`Địa chỉ: ${v(d, 'diaChiChuDauTu')}`),
    dong(`${p}2. Nội dung cấp phép:`),
    // Mẫu 05 in mã định danh ở mục 2 → không in lặp trong phần lồng (Codex Mẫu 05 #9).
    ...(theoTuyen ? noiDung23(d, `${p}2.3`, !p) : noiDung21(d, `${p}2.1`, !p)),
    dong(`${p}3. Giấy tờ về đất đai (nếu có): ${chuoi(d.soGiayToDat) || PH}`),
    dong(`${p}4. Dự kiến thời gian hoàn thành công trình: ${tg == null ? PH : tg} tháng`),
  ]
}

const kyGiayPhep = (d: DuLieuForm) => buildSigning(chuoi(d.chucDanhKy) || 'GIÁM ĐỐC', chuoi(d.nguoiKy) || undefined, ['- Chủ đầu tư;', '- Lưu: VT, QLHĐXD.'])

/** Khối "CHỦ ĐẦU TƯ PHẢI THỰC HIỆN…" và "ĐIỀU CHỈNH/GIA HẠN GIẤY PHÉP" (Mẫu 03; Mẫu 05 thêm mục 2 thời gian hiệu lực). */
function khoiCuoi(coMucHieuLuc: boolean): Paragraph[] {
  return [
    muc('CHỦ ĐẦU TƯ PHẢI THỰC HIỆN CÁC NỘI DUNG SAU ĐÂY:'),
    dong('1. Phải hoàn toàn chịu trách nhiệm trước pháp luật nếu xâm phạm các quyền hợp pháp của các chủ sở hữu liền kề.'),
    dong('2. Phải thực hiện đúng các quy định của pháp luật về đất đai, về đầu tư xây dựng và Giấy phép xây dựng này.'),
    dong('3. Thực hiện thông báo khởi công xây dựng công trình theo quy định.'),
    dong('4. Xuất trình Giấy phép xây dựng cho cơ quan có thẩm quyền khi được yêu cầu theo quy định của pháp luật và treo biển báo tại địa điểm xây dựng theo quy định.'),
    dong('5. Khi điều chỉnh thiết kế làm thay đổi một trong các nội dung quy định tại khoản 1 Điều 63 Nghị định này thì phải đề nghị điều chỉnh giấy phép xây dựng và chờ quyết định của cơ quan cấp giấy phép.'),
    muc('ĐIỀU CHỈNH/GIA HẠN GIẤY PHÉP'),
    dong(`1. Nội dung điều chỉnh/gia hạn: ${PH}`),
    ...(coMucHieuLuc ? [dong(`2. Thời gian có hiệu lực của giấy phép: ${PH}`)] : []),
    // Khối ký trống của phần điều chỉnh/gia hạn theo mẫu (Codex #10).
    new Paragraph({ tabStops: [{ type: TabStopType.CENTER, position: RIGHT_TAB }], spacing: { before: 200, after: 0 }, children: [new TextRun({ text: '\t…, ngày … tháng … năm …', font: FONT, size: 26, italics: true })] }),
    new Paragraph({ tabStops: [{ type: TabStopType.CENTER, position: RIGHT_TAB }], spacing: { after: 0 }, children: [new TextRun({ text: '\tCƠ QUAN CẤP GIẤY PHÉP XÂY DỰNG', font: FONT, size: 26, bold: true })] }),
    new Paragraph({ tabStops: [{ type: TabStopType.CENTER, position: RIGHT_TAB }], spacing: { after: 0 }, children: [new TextRun({ text: '\t(Ký tên, đóng dấu)', font: FONT, size: 26, italics: true })] }),
  ]
}

function mau03(d: DuLieuForm): Paragraph[] {
  const loai = NHOM_SU_DUNG[chuoi(d.nhomDacThu)] ?? LOAI_SU_DUNG[chuoi(d.loaiCongTrinhGp)] ?? PH
  return [
    ...dauGiayPhep(d, 'GIẤY PHÉP XÂY DỰNG MỚI', 'GPXD', loai),
    ...than03(d),
    dong('5. Giấy phép này có hiệu lực khởi công xây dựng trong thời hạn 12 tháng kể từ ngày cấp; quá thời hạn trên thì phải đề nghị gia hạn giấy phép xây dựng.'),
    ...kyGiayPhep(d),
    ...khoiCuoi(false),
  ]
}

// ── Mẫu số 04 — Giấy phép sửa chữa, cải tạo, di dời công trình ──
// Tiêu đề in nguyên văn phần đầu tiêu đề mẫu ("GIẤY PHÉP SỬA CHỮA, CẢI TẠO, DI DỜI"; phần "/GIẤY PHÉP XÂY DỰNG
// ĐIỀU CHỈNH/GIA HẠN" là biến thể khác, chưa dựng). Số: GPSC (sửa chữa), GPCT (cải tạo), GPDD (di dời).
// Mã căn cước của người đại diện KHÔNG lưu trong hệ thống → để trống.
const HAU_TO_04: Record<string, string> = { sua_chua: 'GPSC', cai_tao: 'GPCT', di_doi: 'GPDD' }

/** Mục 1–5 của Mẫu 04 (tiền tố `p` như than03). */
function than04(d: DuLieuForm, p = ''): Paragraph[] {
  const laToChuc = chuoi(d.loaiChuDauTu) === 'to_chuc'
  const tg = soTu(d.thoiGianHoanThanh)
  const out: Paragraph[] = [
    dong(`${p}1. Cấp cho: ${v(d, 'chuDauTu')}; Số định danh cá nhân/Mã số doanh nghiệp: ${laToChuc ? v(d, 'maSoDoanhNghiep') : PH}`),
    dong(`- Người đại diện: ${laToChuc ? v(d, 'nguoiDaiDien') : PH}; Chức vụ: ${laToChuc ? v(d, 'chucVuDaiDien') : PH}; Mã căn cước: ${PH}`),
    dong(`- Số điện thoại: ${v(d, 'dienThoai')}`),
    dong(`${p}2. Hiện trạng công trình: ${v(d, 'hienTrang')}`),
    dong(`- Lô đất số: ${v(d, 'loDatSo')} Diện tích ${so(d, 'dienTichLoDat', 'm2')}.`),
    dong(`Địa chỉ: ${v(d, 'viTriXayDung')}`),
    dong(`- Loại công trình: ${v(d, 'loaiCongTrinh')} Cấp công trình: ${nhan(CAP_CONG_TRINH, chuoi(d.htCapCongTrinh))}`),
    dong(`- Diện tích xây dựng: ${so(d, 'htDienTichXayDung', 'm2')}.`),
    dong(`- Tổng diện tích sàn: ${so(d, 'htTongDienTichSan', 'm2')}${chuoi(d.htChiTietSan) ? ` (${chuoi(d.htChiTietSan)})` : ''}`),
    dong(`- Chiều cao công trình: ${so(d, 'htChieuCao', 'm')}${chuoi(d.htChiTietChieuCao) ? ` (${chuoi(d.htChiTietChieuCao)})` : ''}`),
    dong(`- Số tầng: ${v(d, 'htSoTang')}`),
    dong(`- Các thông tin về chiều dài công trình, cốt xây dựng, chiều cao tĩnh không, chiều sâu công trình,… tương ứng với loại công trình sửa chữa cải tạo: ${v(d, 'htThongTinKhac')}`),
    dong(`${p}3. Nội dung cấp phép`),
  ]
  if (laDiDoi(d)) {
    const tu = chuoi(d.thoiGianDiDoiTu); const den = chuoi(d.thoiGianDiDoiDen)
    out.push(
      dong(`${p}3.2. Được phép di dời công trình:`),
      dong(`- Tên công trình: ${v(d, 'tenCongTrinh')}`),
      dong(`- Mã định danh công trình xây dựng (theo quy định của Chính phủ về điều kiện năng lực hoạt động xây dựng, Hệ thống thông tin, Cơ sở dữ liệu quốc gia về hoạt động xây dựng): ${v(d, 'maDinhDanhCongTrinh')}`),
      dong(`- Từ địa điểm: ${v(d, 'viTriXayDung')}`),
      dong(`- Quy mô công trình: ${v(d, 'quyMoDiDoi')}`),
      dong(`- Tới địa điểm: ${v(d, 'diaDiemDiDoiDen')}`),
      dong(`- Lô đất di dời đến: ${v(d, 'loDatDiDoiDen')}`),
      dong(`+ Cốt xây dựng (của công trình di dời): ${v(d, 'cotXayDung')}`),
      dong(`+ Khoảng lùi (nếu có): ${chuoi(d.khoangLui) ? `${chuoi(d.khoangLui)} m` : PH}.`),
      dong(`- Cốt xây dựng (công trình di dời đến): ${v(d, 'cotNoiDen')}`),
      dong(`- Chỉ giới đường đỏ, chỉ giới xây dựng: ${v(d, 'chiGioiDuongDo')}, ${v(d, 'chiGioiXayDung')}`),
      dong(`- Thời gian di dời: Từ ${tu ? ngayChu(tu) : PH} đến ${den ? ngayChu(den) : PH}`),
    )
  } else {
    out.push(
      dong(`${p}3.1. Được phép sửa chữa, cải tạo công trình với nội dung sau: ${v(d, 'noiDungSuaChua')}`),
      ...(p ? [] : [dong(`- Mã định danh công trình xây dựng (theo quy định của Chính phủ về điều kiện năng lực hoạt động xây dựng, Hệ thống thông tin, Cơ sở dữ liệu quốc gia về hoạt động xây dựng): ${v(d, 'maDinhDanhCongTrinh')}`)]),
      dong(`- Loại công trình: ${v(d, 'loaiCongTrinh')} Cấp công trình: ${nhan(CAP_CONG_TRINH, chuoi(d.capCongTrinhGp))}`),
      dong('- Các thông tin về công trình tương ứng với loại công trình sửa chữa cải tạo theo quy định tại Mẫu số 03, 04,…. tương ứng với loại công trình:'),
      ...(chuoi(d.loaiCongTrinhGp) === 'theo_tuyen' ? chiTiet23(d) : chiTiet21(d)),
    )
  }
  out.push(
    dong(`${p}4. Giấy tờ về quyền sử dụng đất và sở hữu công trình (nếu có): ${chuoi(d.soGiayToDat) || PH}`),
    dong(`${p}5. Dự kiến thời gian hoàn thành công trình: ${tg == null ? PH : `${tg} tháng`}`),
  )
  return out
}

function mau04(d: DuLieuForm): Paragraph[] {
  return [
    ...dauGiayPhep(d, 'GIẤY PHÉP SỬA CHỮA, CẢI TẠO, DI DỜI', HAU_TO_04[chuoi(d.loaiCapPhep)] ?? 'GPSC'),
    ...than04(d),
    dong('6. Giấy phép này có hiệu lực khởi công xây dựng trong thời hạn 12 tháng kể từ ngày cấp; quá thời hạn trên thì phải đề nghị gia hạn giấy phép xây dựng.'),
    ...kyGiayPhep(d),
  ]
}

// ── Mẫu số 05 — Giấy phép xây dựng có thời hạn ──
// Mục 1 của mẫu ghi "Nội dung tương ứng với nội dung của giấy phép xây dựng đối với các loại công trình…" → in nội
// dung Mẫu 03 (xây dựng mới) hoặc Mẫu 04 (sửa chữa, cải tạo) đánh số lồng 1.1, 1.2… (cách trình bày do hệ thống
// chọn — lãnh đạo duyệt thể thức). Mục 2–4 và hai khối cuối chép nguyên văn Mẫu 05.
function mau05(d: DuLieuForm): Paragraph[] {
  const den = chuoi(d.thoiHanTonTaiDen)
  const suaCaiTao = ['sua_chua', 'cai_tao'].includes(chuoi(d.loaiCapPhep))
  return [
    ...dauGiayPhep(d, 'GIẤY PHÉP XÂY DỰNG CÓ THỜI HẠN', 'GPXD', undefined, '(Sử dụng cho công trình, công trình nhà ở riêng lẻ)'),
    dong(`1. Nội dung giấy phép${suaCaiTao ? ' (sửa chữa, cải tạo công trình)' : ''}:`),
    ...(suaCaiTao ? than04(d, '1.') : than03(d, '1.')),
    dong(`2. Công trình được tồn tại đến: ${den ? ngayChu(den) : PH}`),
    dong(`Mã định danh công trình xây dựng (theo quy định của Chính phủ về điều kiện năng lực hoạt động xây dựng, Hệ thống thông tin, Cơ sở dữ liệu quốc gia về hoạt động xây dựng): ${v(d, 'maDinhDanhCongTrinh')}`),
    dong('3. Chủ đầu tư phải tự dỡ bỏ công trình, không được đòi hỏi bồi thường phần công trình xây dựng theo giấy phép xây dựng có thời hạn khi Nhà nước thực hiện quy hoạch theo thời hạn ghi trong giấy phép được cấp.'),
    dong('4. Giấy phép này có hiệu lực khởi công xây dựng trong thời hạn 12 tháng kể từ ngày cấp; quá thời hạn trên thì phải đề nghị gia hạn giấy phép xây dựng.'),
    ...kyGiayPhep(d),
    ...khoiCuoi(true),
  ]
}

export const TEN_TEP_MAU_GPXD: Record<MauXuatGpxd, string> = {
  'pl2-03': 'PL2_Mau03_Giay_phep_xay_dung_moi',
  'pl2-04': 'PL2_Mau04_Giay_phep_sua_chua_cai_tao_di_doi',
  'pl2-05': 'PL2_Mau05_Giay_phep_xay_dung_co_thoi_han',
}

// ── Phụ lục điều chỉnh / gia hạn giấy phép (Đ63 k3 c) ──
// Nội dung lấy khối "ĐIỀU CHỈNH/GIA HẠN GIẤY PHÉP" cuối Mẫu 03 (và tiêu đề biến thể "GIẤY PHÉP XÂY DỰNG ĐIỀU
// CHỈNH/GIA HẠN"); dòng "Kèm theo Giấy phép…" thêm vào vì đây là bản phụ lục rời (Đ63 k3 c: "cấp dưới dạng bản phụ
// lục bổ sung kèm theo giấy phép xây dựng đã cấp"). Gia hạn: thời hạn khởi công 12 tháng kể từ ngày gia hạn (Đ49 k10).
// Các dòng "Kèm theo…", "Công trình", "Địa điểm", thời gian hoàn thành, "Các nội dung khác… giữ nguyên" là nội dung
// BỔ SUNG ngoài khối mẫu để phụ lục rời nhận diện được giấy phép — người ký duyệt lại trước khi phát hành.
function phuLucDc(d: DuLieuForm): Paragraph[] {
  const giaHan = laGiaHan(d)
  const tg = soTu(d.thoiGianHoanThanh)
  const out: Paragraph[] = [
    ...dauGiayPhep(d, giaHan ? 'GIA HẠN GIẤY PHÉP' : 'ĐIỀU CHỈNH GIẤY PHÉP', null),
    center([run(`(Phụ lục kèm theo Giấy phép xây dựng số ${v(d, 'soGpDaCap')} ngày ${hienNgay(chuoi(d.ngayGpDaCap))} cấp cho ${v(d, 'chuDauTu')})`, { italics: true })], 240),
    dong(`Công trình: ${v(d, 'tenCongTrinh')}`),
    dong(`Địa điểm xây dựng: ${chuoi(d.loDatSo) ? `Lô đất số ${chuoi(d.loDatSo)}, ` : ''}${v(d, 'viTriXayDung')}`),
  ]
  if (giaHan) {
    const lan = (soTu(d.soLanDaGiaHan) ?? 0) + 1
    const hanMoi = chuoi(d.ngayKetQua) ? congThang(chuoi(d.ngayKetQua), 12) : null
    out.push(dong(`1. Nội dung điều chỉnh/gia hạn: Gia hạn lần thứ ${lan} Giấy phép xây dựng nêu trên. Thời hạn khởi công xây dựng đến ngày ${hanMoi ? hienNgay(hanMoi) : PH} (12 tháng kể từ ngày gia hạn — khoản 10 Điều 49, điểm a khoản 3 Điều 63 Nghị định số 217/2026/NĐ-CP).`))
  } else {
    const dongDc = chuoi(d.noiDungDieuChinh).split(/\r?\n/).map((x) => x.trim()).filter(Boolean)
    out.push(dong('1. Nội dung điều chỉnh/gia hạn:'))
    for (const x of dongDc.length ? dongDc : [PH]) out.push(dong(`- ${x.replace(/^[-–•]\s*/, '')}`))
  }
  out.push(
    dong(`Dự kiến thời gian hoàn thành công trình theo thiết kế điều chỉnh/gia hạn: ${tg == null ? PH : tg} tháng.`),
    dong('Các nội dung khác của Giấy phép xây dựng nêu trên giữ nguyên.'),
    ...buildSigning(chuoi(d.chucDanhKy) || 'GIÁM ĐỐC', chuoi(d.nguoiKy) || undefined, ['- Chủ đầu tư;', '- Lưu: VT, QLHĐXD.']),
  )
  return out
}

export const TEN_TEP_MAU_GPXD_DC: Record<MauXuatGpxdDc, string> = { 'pl2-dc': 'PL2_Phu_luc_dieu_chinh_gia_han_GPXD' }

export async function xuatMauGpxdDc(mau: MauXuatGpxdDc, duLieu: DuLieuForm): Promise<Buffer> {
  if (mau !== 'pl2-dc') throw new Error('Mẫu không hỗ trợ')
  const hien = new Set(cacTruongHien(FORM_HO_SO_GPXD_DC, duLieu).map((t) => t.key))
  const d: DuLieuForm = Object.fromEntries(Object.entries(duLieu).filter(([k]) => hien.has(k)))
  return Buffer.from(await Packer.toBuffer(wrap(phuLucDc(d))))
}

export async function xuatMauGpxd(mau: MauXuatGpxd, duLieu: DuLieuForm): Promise<Buffer> {
  const DUNG: Record<MauXuatGpxd, (d: DuLieuForm) => Paragraph[]> = { 'pl2-03': mau03, 'pl2-04': mau04, 'pl2-05': mau05 }
  if (!Object.hasOwn(DUNG, mau)) throw new Error('Mẫu không hỗ trợ')
  // Chỉ in trường đang áp dụng (trường bị ẩn vẫn giữ trong dữ liệu nhưng không lọt vào văn bản).
  const hien = new Set(cacTruongHien(FORM_HO_SO_GPXD, duLieu).map((t) => t.key))
  const d: DuLieuForm = Object.fromEntries(Object.entries(duLieu).filter(([k]) => hien.has(k)))
  return Buffer.from(await Packer.toBuffer(wrap(DUNG[mau](d))))
}
