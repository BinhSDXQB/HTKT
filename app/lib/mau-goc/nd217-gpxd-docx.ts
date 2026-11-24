import 'server-only'
import { Packer, Paragraph, TextRun, TabStopType } from 'docx'
import { run, center, justify, buildSigning, wrap } from '@/lib/htkt/van-ban-docx'
import { chuoi, soTu, cacTruongHien, type DuLieuForm } from '@/lib/form-thong-minh/kiem-tra'
import { parseNgay } from '@/lib/form-thong-minh/ngay-lam-viec'
import { CAP_CONG_TRINH } from './nd217-bcnckt'
import { FORM_HO_SO_GPXD, type MauXuatGpxd } from './nd217-gpxd'

// Mẫu số 03 Phụ lục II NĐ 217/2026/NĐ-CP — GIẤY PHÉP XÂY DỰNG MỚI, phần 2.1 (không theo tuyến) và 2.3 (theo
// tuyến). Câu chữ từng dòng chép nguyên văn bản Công báo trong kho VBPL (đọc 24/11/2026); thiếu dữ liệu in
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

function dauGiayPhep(d: DuLieuForm, loai: string): Paragraph[] {
  const tab = (trai: TextRun, phai: TextRun, after = 0) => new Paragraph({ tabStops: [{ type: TabStopType.CENTER, position: RIGHT_TAB }], spacing: { after }, children: [trai, phai] })
  return [
    tab(run('UBND TỈNH QUẢNG TRỊ', { size: 24 }), new TextRun({ text: '\tCỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM', font: FONT, size: 24, bold: true })),
    tab(run('SỞ XÂY DỰNG', { bold: true, size: 24 }), new TextRun({ text: '\tĐộc lập - Tự do - Hạnh phúc', font: FONT, size: 26, bold: true })),
    tab(run('________', { size: 24 }), new TextRun({ text: '\t_______________________', font: FONT, size: 24 }), 60),
    tab(run(''), new TextRun({ text: `\tQuảng Trị, ${ngayChu(chuoi(d.ngayKetQua))}`, font: FONT, size: 26, italics: true }), 240),
    // Chưa có số hoặc ngày cấp → ghi rõ là dự thảo ngay trong tệp (Codex #4).
    ...(!chuoi(d.soGiayPhep) || !chuoi(d.ngayKetQua) ? [center([run('DỰ THẢO', { bold: true, italics: true })], 120)] : []),
    center([run('GIẤY PHÉP XÂY DỰNG MỚI', { bold: true })], 60),
    center([run(`Số: ${chuoi(d.soGiayPhep) || '…'}/GPXD`)], 60),
    center([run(`(Sử dụng cho công trình: ${loai})`, { italics: true })], 240),
  ]
}

function thietKe(d: DuLieuForm, coChuTriThamTra = true): Paragraph[] {
  const coThamTra = !!chuoi(d.thuocDienThamTra) && chuoi(d.thuocDienThamTra) !== 'khong'
  return [
    dong(`- Mã định danh công trình xây dựng (theo quy định của Chính phủ về điều kiện năng lực hoạt động xây dựng, Hệ thống thông tin, Cơ sở dữ liệu quốc gia về hoạt động xây dựng): ${v(d, 'maDinhDanhCongTrinh')}`),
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

function noiDung21(d: DuLieuForm): Paragraph[] {
  const out: Paragraph[] = [
    dong('2.1. Đối với công trình không theo tuyến'),
    dong(`- Được phép xây dựng công trình: ${v(d, 'tenCongTrinh')}`),
    ...thietKe(d),
    loaiCap(d),
    dong('- Gồm các nội dung sau:'),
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

function noiDung23(d: DuLieuForm): Paragraph[] {
  return [
    dong('2.3. Đối với công trình theo tuyến'),
    dong(`Được phép xây dựng công trình: ${v(d, 'tenCongTrinh')}`),
    ...thietKe(d),
    // Mục 2.3 của mẫu không có dòng loại, cấp; bổ sung vì Điều 49 khoản 4 bắt buộc nội dung này (Codex #3).
    loaiCap(d),
    dong('- Gồm các nội dung sau:'),
    dong(`+ Vị trí xây dựng (ghi rõ vị trí, địa chỉ): ${v(d, 'viTriXayDung')}`),
    dong(`+ Hướng tuyến công trình: ${v(d, 'huongTuyen')}`),
    dong(`+ Cốt xây dựng: ${v(d, 'cotXayDung')}`),
    dong(`+ Chiều sâu công trình (đối với công trình ngầm theo tuyến): ${v(d, 'chieuSau')}`),
  ]
}

const LOAI_SU_DUNG: Record<string, string> = { khong_theo_tuyen: 'Không theo tuyến', theo_tuyen: 'Theo tuyến' }
const NHOM_SU_DUNG: Record<string, string> = { ton_giao: 'Tín ngưỡng, tôn giáo', tuong_dai: 'Tượng đài, tranh hoành tráng' }

function mau03(d: DuLieuForm): Paragraph[] {
  const theoTuyen = chuoi(d.loaiCongTrinhGp) === 'theo_tuyen'
  const loai = NHOM_SU_DUNG[chuoi(d.nhomDacThu)] ?? LOAI_SU_DUNG[chuoi(d.loaiCongTrinhGp)] ?? PH
  const laToChuc = chuoi(d.loaiChuDauTu) === 'to_chuc'
  const tg = soTu(d.thoiGianHoanThanh)
  return [
    ...dauGiayPhep(d, loai),
    dong(`1. Cấp cho: ${v(d, 'chuDauTu')}; Số định danh cá nhân/Mã số doanh nghiệp: ${laToChuc ? v(d, 'maSoDoanhNghiep') : PH}`),
    dong(`Địa chỉ: ${v(d, 'diaChiChuDauTu')}`),
    dong('2. Nội dung cấp phép:'),
    ...(theoTuyen ? noiDung23(d) : noiDung21(d)),
    dong(`3. Giấy tờ về đất đai (nếu có): ${chuoi(d.soGiayToDat) || PH}`),
    dong(`4. Dự kiến thời gian hoàn thành công trình: ${tg == null ? PH : tg} tháng`),
    dong('5. Giấy phép này có hiệu lực khởi công xây dựng trong thời hạn 12 tháng kể từ ngày cấp; quá thời hạn trên thì phải đề nghị gia hạn giấy phép xây dựng.'),
    ...buildSigning(chuoi(d.chucDanhKy) || 'GIÁM ĐỐC', chuoi(d.nguoiKy) || undefined, ['- Chủ đầu tư;', '- Lưu: VT, QLHĐXD.']),
    muc('CHỦ ĐẦU TƯ PHẢI THỰC HIỆN CÁC NỘI DUNG SAU ĐÂY:'),
    dong('1. Phải hoàn toàn chịu trách nhiệm trước pháp luật nếu xâm phạm các quyền hợp pháp của các chủ sở hữu liền kề.'),
    dong('2. Phải thực hiện đúng các quy định của pháp luật về đất đai, về đầu tư xây dựng và Giấy phép xây dựng này.'),
    dong('3. Thực hiện thông báo khởi công xây dựng công trình theo quy định.'),
    dong('4. Xuất trình Giấy phép xây dựng cho cơ quan có thẩm quyền khi được yêu cầu theo quy định của pháp luật và treo biển báo tại địa điểm xây dựng theo quy định.'),
    dong('5. Khi điều chỉnh thiết kế làm thay đổi một trong các nội dung quy định tại khoản 1 Điều 63 Nghị định này thì phải đề nghị điều chỉnh giấy phép xây dựng và chờ quyết định của cơ quan cấp giấy phép.'),
    muc('ĐIỀU CHỈNH/GIA HẠN GIẤY PHÉP'),
    dong(`1. Nội dung điều chỉnh/gia hạn: ${PH}`),
    // Khối ký trống của phần điều chỉnh/gia hạn theo mẫu (Codex #10).
    new Paragraph({ tabStops: [{ type: TabStopType.CENTER, position: RIGHT_TAB }], spacing: { before: 200, after: 0 }, children: [new TextRun({ text: '\t…, ngày … tháng … năm …', font: FONT, size: 26, italics: true })] }),
    new Paragraph({ tabStops: [{ type: TabStopType.CENTER, position: RIGHT_TAB }], spacing: { after: 0 }, children: [new TextRun({ text: '\tCƠ QUAN CẤP GIẤY PHÉP XÂY DỰNG', font: FONT, size: 26, bold: true })] }),
    new Paragraph({ tabStops: [{ type: TabStopType.CENTER, position: RIGHT_TAB }], spacing: { after: 0 }, children: [new TextRun({ text: '\t(Ký tên, đóng dấu)', font: FONT, size: 26, italics: true })] }),
  ]
}

export const TEN_TEP_MAU_GPXD: Record<MauXuatGpxd, string> = { 'pl2-03': 'PL2_Mau03_Giay_phep_xay_dung_moi' }

export async function xuatMauGpxd(mau: MauXuatGpxd, duLieu: DuLieuForm): Promise<Buffer> {
  if (mau !== 'pl2-03') throw new Error('Mẫu không hỗ trợ')
  // Chỉ in trường đang áp dụng (trường bị ẩn vẫn giữ trong dữ liệu nhưng không lọt vào văn bản).
  const hien = new Set(cacTruongHien(FORM_HO_SO_GPXD, duLieu).map((t) => t.key))
  const d: DuLieuForm = Object.fromEntries(Object.entries(duLieu).filter(([k]) => hien.has(k)))
  return Buffer.from(await Packer.toBuffer(wrap(mau03(d))))
}
