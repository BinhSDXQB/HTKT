import 'server-only'
import { Packer, Paragraph } from 'docx'
import { run, center, justify, buildHeading, buildSigning, wrap } from '@/lib/htkt/van-ban-docx'
import { chuoi, soTu, cacTruongHien, type DuLieuForm } from '@/lib/form-thong-minh/kiem-tra'
import { hienNgay, parseNgay } from '@/lib/form-thong-minh/ngay-lam-viec'
import { CAP_CONG_TRINH, NHOM_DU_AN, PHAM_VI_TRINH, FORM_HO_SO_BCNCKT, type MauXuat } from './nd217-bcnckt'
import { ND217 } from '@/lib/htkt/tham-quyen-tham-dinh'

// Văn bản theo Mẫu số 03, 08, 15, 16 Phụ lục I NĐ 217/2026/NĐ-CP — bố cục và câu chữ chép từ bản Công báo
// trong kho VBPL (đọc 19/11/2026). Chỗ mẫu để "(...)" được thay bằng dữ liệu hồ sơ; thiếu dữ liệu thì in
// "…………" để cán bộ điền tay. Thể thức (quốc hiệu, số, ký) theo NĐ 30/2020 qua builder chung.

export const PH = '…………'
export const CQ = 'Sở Xây dựng'
export const v = (d: DuLieuForm, k: string) => chuoi(d[k]) || PH
export const nhan = (ds: { value: string; label: string }[], val: string) => ds.find((x) => x.value === val)?.label ?? (val || PH)
export const ngayDate = (s: string) => { const d = parseNgay(s); return d ? new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) : null }
export const dongNoiDung = (s: string) => s.split(/\r?\n/).map((x) => x.trim()).filter(Boolean)
export const soTien = (d: DuLieuForm, k: string) => { const n = soTu(d[k]); return n == null ? PH : `${n.toLocaleString('vi-VN')} đồng` }
export const NGHI_DINH = `Nghị định số ${ND217.so} ngày ${ND217.ngay} của Chính phủ`

function danhSachSo(dong: string[]): Paragraph[] {
  if (!dong.length) return [justify([run(`1. ${PH}`)], 60)]
  return dong.map((x, i) => justify([run(/^\d+[.)]\s/.test(x) ? x : `${i + 1}. ${x}`)], 60))
}

function tieuDeToTrinh(d: DuLieuForm): string {
  return `Tờ trình số ${v(d, 'soToTrinh')} ngày ${hienNgay(chuoi(d.ngayToTrinh))}`
}

export function chuKy(d: DuLieuForm, noiNhan: string[]): Paragraph[] {
  return buildSigning(chuoi(d.chucDanhKy) || 'GIÁM ĐỐC', chuoi(d.nguoiKy) || undefined, noiNhan)
}

// ── Mẫu số 15 — Phiếu thông báo bổ sung, hoàn thiện hồ sơ ──
function mau15(d: DuLieuForm): Paragraph[] {
  const cqcb = v(d, 'coQuanChuanBi')
  return [
    ...buildHeading(undefined, ngayDate(chuoi(d.ngayYeuCauBoSung)), undefined, true),
    center([run('PHIẾU THÔNG BÁO BỔ SUNG, HOÀN THIỆN HỒ SƠ', { bold: true })], 240),
    center([run(`Kính gửi: ${cqcb}.`)], 240),
    justify([run(`${CQ} đã tiếp nhận hồ sơ của ${cqcb} trình thẩm định Báo cáo nghiên cứu khả thi ${v(d, 'tenDuAn')} theo ${tieuDeToTrinh(d)}. Sau khi nghiên cứu, ${CQ} đề nghị ${cqcb} bổ sung một số nội dung sau:`)]),
    ...danhSachSo(dongNoiDung(chuoi(d.noiDungBoSung))),
    justify([run(`Hồ sơ của ${cqcb} sẽ được tiếp tục giải quyết theo quy định sau khi Bộ phận một cửa nhận được đầy đủ hồ sơ, tài liệu bổ sung, hoàn thiện theo Thông báo này và phù hợp với quy định của Luật Xây dựng năm 2025, ${NGHI_DINH} quy định chi tiết một số điều của Luật Xây dựng về quản lý hoạt động xây dựng.`)]),
    justify([run(`Căn cứ quy định tại khoản 5 Điều 36 ${NGHI_DINH}, sau thời hạn 20 ngày làm việc kể từ ngày nhận được Thông báo này mà ${cqcb} không thực hiện việc bổ sung hồ sơ thì ${CQ} sẽ dừng việc thẩm định. Đề nghị ${cqcb} liên hệ Bộ phận một cửa để nhận lại hồ sơ và trình thẩm định lại khi có yêu cầu.`)]),
    justify([run(`Trên đây là ý kiến của ${CQ}, đề nghị ${cqcb} nghiên cứu, thực hiện theo quy định./.`)]),
    ...chuKy(d, ['- Như trên;', '- Lưu: VT, QLHĐXD.']),
  ]
}

// ── Mẫu số 16 — Phiếu thông báo tạm dừng thẩm định ──
function mau16(d: DuLieuForm): Paragraph[] {
  const cqcb = v(d, 'coQuanChuanBi')
  return [
    ...buildHeading(undefined, ngayDate(chuoi(d.ngayTamDung)), undefined, true),
    center([run('PHIẾU THÔNG BÁO TẠM DỪNG THẨM ĐỊNH', { bold: true })], 240),
    center([run(`Kính gửi: ${cqcb}.`)], 240),
    justify([run(`${CQ} đang thực hiện thẩm định Báo cáo nghiên cứu khả thi ${v(d, 'tenDuAn')} theo nội dung ${tieuDeToTrinh(d)}. Trong quá trình thẩm định, ${CQ} có ý kiến như sau:`)]),
    ...danhSachSo(dongNoiDung(chuoi(d.noiDungTamDung))),
    justify([run(`Căn cứ quy định tại khoản 4 Điều 36 ${NGHI_DINH} quy định chi tiết một số điều của Luật Xây dựng về quản lý hoạt động xây dựng, ${CQ} thông báo tạm dừng thẩm định đối với Báo cáo nghiên cứu khả thi ${v(d, 'tenDuAn')}.`)]),
    justify([run(`Căn cứ quy định tại khoản 5 Điều 36 ${NGHI_DINH}, sau thời hạn 20 ngày làm việc kể từ ngày nhận được Thông báo này mà ${cqcb} không thực hiện việc bổ sung hồ sơ thì ${CQ} sẽ dừng việc thẩm định. Đề nghị ${cqcb} liên hệ Bộ phận một cửa để nhận lại hồ sơ và trình thẩm định lại khi có yêu cầu.`)]),
    justify([run(`Trên đây là ý kiến của ${CQ}, đề nghị ${cqcb} nghiên cứu, thực hiện theo quy định./.`)]),
    ...chuKy(d, ['- Như trên;', '- Lưu: VT, QLHĐXD.']),
  ]
}

// ── Mẫu số 03 — Thông báo kết quả thẩm định BCNCKT ──
export const KET_LUAN_CAU: Record<string, string> = {
  du: 'đủ điều kiện',
  chua_du: 'chưa đủ điều kiện',
  du_sau_hoan_thien: 'chỉ đủ điều kiện sau khi hoàn thiện các nội dung yêu cầu',
}

export function muc(tieuDe: string): Paragraph { return justify([run(tieuDe, { bold: true })], 60, 0) }
export function dong(nhanDong: string, giaTri: string): Paragraph { return justify([run(nhanDong), run(` ${giaTri}`)], 40) }
export function doanTuDo(s: string): Paragraph[] { const l = dongNoiDung(s); return (l.length ? l : [PH]).map((x) => justify([run(x)], 40)) }

function danhMucHoSo(d: DuLieuForm): string[] {
  const ds: [string, string][] = [
    ['hs_chuTruong', 'Văn bản chủ trương đầu tư / phê duyệt thông tin dự án'], ['hs_giayPhepDauTu', 'Giấy chứng nhận đăng ký đầu tư hoặc văn bản pháp lý tương đương'],
    ['hs_thiTuyen', 'Văn bản phê duyệt phương án kiến trúc thi tuyển'], ['hs_quyHoach', 'Văn bản phê duyệt và bản vẽ quy hoạch làm căn cứ lập dự án'],
    ['hs_dauNoi', 'Văn bản thỏa thuận đấu nối hạ tầng kỹ thuật; chấp thuận độ cao công trình'], ['hs_tieuChuanDuongSat', 'Văn bản chấp thuận danh mục tiêu chuẩn'],
    ['hs_viPham', 'Hồ sơ xử lý vi phạm hành chính, báo cáo kiểm định'],
  ]
  return ds.filter(([k]) => d[k] === true).map(([, t]) => `- ${t};`)
}

function mau03(d: DuLieuForm): Paragraph[] {
  const cqcb = v(d, 'coQuanChuanBi')
  const ten = v(d, 'tenDuAn')
  const kl = KET_LUAN_CAU[chuoi(d.ketLuan)] ?? 'đủ điều kiện/chưa đủ điều kiện/chỉ đủ điều kiện sau khi hoàn thiện các nội dung yêu cầu'
  const phapLy = danhMucHoSo(d)
  const taiLieu = [
    d.hs_khaoSat === true ? '- Hồ sơ khảo sát xây dựng được phê duyệt;' : '',
    d.hs_bcnckt === true ? '- Báo cáo nghiên cứu khả thi (thuyết minh và hồ sơ thiết kế xây dựng);' : '',
    d.hs_suaChua === true ? '- Hồ sơ khảo sát hiện trạng, báo cáo kiểm định khả năng chịu lực;' : '',
    d.hs_tongMuc === true ? '- Hồ sơ tổng mức đầu tư;' : '',
  ].filter(Boolean)
  const coThamTra = chuoi(d.thuocDienThamTra) !== 'khong'
  const out: Paragraph[] = [
    ...buildHeading(chuoi(d.soThongBao) || undefined, ngayDate(chuoi(d.ngayThongBao)), `thông báo kết quả thẩm định Báo cáo nghiên cứu khả thi ${ten}`, true),
    center([run(`Kính gửi: ${cqcb}.`)], 240),
    justify([run(`${CQ} đã nhận ${tieuDeToTrinh(d)} của ${cqcb} trình thẩm định Báo cáo nghiên cứu khả thi ${ten}.`)]),
    justify([run(`Căn cứ Luật Xây dựng năm 2025; ${NGHI_DINH} quy định chi tiết một số điều của Luật Xây dựng về quản lý hoạt động xây dựng;`)], 60),
    justify([run(`Sau khi xem xét, ${CQ} thông báo kết quả thẩm định Báo cáo nghiên cứu khả thi ${ten} như sau:`)]),
    muc('I. THÔNG TIN CHUNG VỀ DỰ ÁN'),
    dong('1. Tên dự án:', ten),
    dong('2. Nhóm dự án, loại và cấp công trình chính của dự án, thời hạn sử dụng của công trình chính theo thiết kế:',
      `${nhan(NHOM_DU_AN, chuoi(d.nhomDuAn))}; ${v(d, 'loaiCongTrinh')}, ${nhan(CAP_CONG_TRINH, chuoi(d.capCongTrinh))}; thời hạn sử dụng: ${v(d, 'thoiHanSuDung')}.`),
    dong('3. Mã định danh:', v(d, 'maDinhDanh')),
    dong('4. Phạm vi, quy mô các công trình thẩm định; loại, cấp và thời hạn sử dụng của công trình trình thẩm định:',
      `${nhan(PHAM_VI_TRINH, chuoi(d.phamViTrinh))}. ${v(d, 'quyMo')}${chuoi(d.phamViTrinh) === 'toan_bo' || !chuoi(d.phamViTrinh) ? '' : ` Công trình trình thẩm định: ${v(d, 'congTrinhTrinh')}`}`),
    dong('5. Người quyết định đầu tư:', v(d, 'nguoiQuyetDinhDauTu')),
    dong('6. Tên cơ quan chuẩn bị dự án và thông tin liên hệ:', `${cqcb}${chuoi(d.lienHe) ? '; ' + chuoi(d.lienHe) : ''}`),
    dong('7. Địa điểm xây dựng dự án; vị trí xây dựng, hướng tuyến công trình trình thẩm định; diện tích sử dụng đất:',
      `${v(d, 'diaDiem')}; ${chuoi(d.viTriHuongTuyen) ? chuoi(d.viTriHuongTuyen) + '; ' : ''}${soTu(d.dienTichDat) != null ? `${soTu(d.dienTichDat)!.toLocaleString('vi-VN')} ha` : PH}`),
    dong('8. Giá trị tổng mức đầu tư xây dựng của dự án; chi phí đầu tư hạng mục công trình trình thẩm định:',
      `${soTien(d, 'tongMucDauTu')}${chuoi(d.phamViTrinh) === 'mot_so_cong_trinh' ? `; chi phí hạng mục trình thẩm định: ${soTien(d, 'chiPhiHangMuc')}` : ''}`),
    dong('9. Nguồn vốn đầu tư:', v(d, 'nguonVonNhan')),
    dong('10. Thời gian thực hiện dự án; phân kỳ đầu tư:', v(d, 'thoiGianThucHien')),
    dong('11. Quy chuẩn kỹ thuật, tiêu chuẩn áp dụng:', v(d, 'quyChuan')),
    dong('12. Nhà thầu tư vấn lập Báo cáo nghiên cứu khả thi:', `${v(d, 'nhaThauLapDuAn')} (mã số doanh nghiệp: ${v(d, 'mstNhaThauLapDuAn')})`),
    dong('13. Nhà thầu khảo sát xây dựng:', chuoi(d.nhaThauKhaoSat) ? `${chuoi(d.nhaThauKhaoSat)} (mã số doanh nghiệp: ${v(d, 'mstNhaThauKhaoSat')})` : PH),
    dong('14. Nhà thầu thẩm tra thiết kế:', coThamTra ? `${v(d, 'nhaThauThamTra')} (mã số doanh nghiệp: ${v(d, 'mstNhaThauThamTra')})` : 'Không có'),
    muc('II. HỒ SƠ TRÌNH THẨM ĐỊNH'),
    justify([run('1. Văn bản pháp lý:')], 40),
    ...(phapLy.length ? phapLy : [PH]).map((x) => justify([run(x)], 20)),
    justify([run('2. Hồ sơ, tài liệu dự án, khảo sát xây dựng, thiết kế xây dựng:')], 40),
    ...(taiLieu.length ? taiLieu : [PH]).map((x) => justify([run(x)], 20)),
    justify([run(`3. Báo cáo kết quả thẩm tra: ${coThamTra ? (d.hs_baoCaoThamTra === true ? 'Có (Mẫu số 02).' : PH) : 'Không có.'}`)], 40),
    muc('III. NỘI DUNG HỒ SƠ TRÌNH THẨM ĐỊNH'),
    ...doanTuDo(chuoi(d.tomTatNoiDung) || chuoi(d.quyMo)),
    ...(chuoi(d.thongSoNha) ? [justify([run('Thông số chủ yếu của công trình có kết cấu dạng nhà:')], 40), ...doanTuDo(chuoi(d.thongSoNha))] : []),
    muc('IV. PHẠM VI VÀ NGUYÊN TẮC THẨM ĐỊNH'),
    justify([run(`1. ${CQ} thẩm định các nội dung quy định tại khoản 4 Điều 27 Luật Xây dựng năm 2025 và Điều 38 ${NGHI_DINH}.`)], 40),
    justify([run(`2. Nguyên tắc thẩm định theo quy định tại khoản 5 Điều 7 ${NGHI_DINH}.`)], 40),
  ]
  if (d.coViPhamHanhChinh === true) out.push(justify([run('3. Thẩm định sau khi khắc phục xử phạt vi phạm hành chính: căn cứ biên bản, quyết định xử phạt và báo cáo kiểm định trong hồ sơ.')], 40))
  out.push(
    muc('V. KẾT QUẢ THẨM ĐỊNH'),
    justify([run('1. Sự tuân thủ quy định của pháp luật về lập dự án đầu tư xây dựng, thiết kế xây dựng; điều kiện năng lực hành nghề hoạt động xây dựng của các cá nhân tham gia dự án:')], 40),
    ...doanTuDo(chuoi(d.kq_tuanThuPhapLuat)),
    justify([run('2. Sự phù hợp của thiết kế xây dựng với quy hoạch làm cơ sở lập dự án:')], 40),
    ...doanTuDo(chuoi(d.kq_phuHopQuyHoach)),
    justify([run('3. Khả năng kết nối với hạ tầng kỹ thuật khu vực:')], 40),
    ...doanTuDo(chuoi(d.kq_ketNoiHaTang)),
    justify([run('4. Sự tuân thủ quy chuẩn kỹ thuật và việc áp dụng tiêu chuẩn; các yếu tố bảo đảm an toàn xây dựng; giải pháp thiết kế về phòng cháy và chữa cháy:')], 40),
    ...doanTuDo(chuoi(d.kq_quyChuanAnToan)),
  )
  if (['dau_tu_cong', 'ppp'].includes(chuoi(d.loaiDuAn))) {
    out.push(justify([run('5. Sự tuân thủ các quy định của pháp luật về quản lý chi phí đầu tư xây dựng:')], 40), ...doanTuDo(chuoi(d.kq_chiPhi)))
  }
  out.push(
    muc('VI. KẾT LUẬN VÀ KIẾN NGHỊ'),
    justify([run(`Báo cáo nghiên cứu khả thi ${ten} ${kl} để tổng hợp, trình phê duyệt và triển khai các bước tiếp theo.`)]),
    justify([run('- Các kiến nghị:')], 40), ...doanTuDo(chuoi(d.kienNghi)),
  )
  if (chuoi(d.yeuCauHoanThien)) out.push(justify([run('- Yêu cầu sửa đổi, bổ sung, hoàn thiện:')], 40), ...doanTuDo(chuoi(d.yeuCauHoanThien)))
  out.push(
    justify([run(`Trên đây là thông báo của ${CQ} về kết quả thẩm định Báo cáo nghiên cứu khả thi ${ten}. Đề nghị ${cqcb} nghiên cứu thực hiện theo quy định./.`)]),
    ...chuKy(d, ['- Như trên;', `- ${v(d, 'nguoiQuyetDinhDauTu')} (người quyết định đầu tư);`, '- Cơ quan quản lý nhà nước về xây dựng tại địa phương xây dựng dự án;', '- Lưu: VT, QLHĐXD.']),
  )
  return out
}

// ── Mẫu số 08 (tham khảo) — Thông báo kết quả thẩm định BCNCKT của cơ quan được người quyết định đầu tư
// giao thẩm định đồng thời là cơ quan chuyên môn về xây dựng trực thuộc người quyết định đầu tư ──
// Tiêu đề từng dòng chép nguyên văn Mẫu 08 (Công báo, đọc 20/11/2026); phần sau dấu ':' là dữ liệu hồ sơ.
// Khác Mẫu 03: thêm căn cứ văn bản về quản lý chi phí; mục I có 16 dòng
// (quy mô và phạm vi tách 4/5, tổng mức không kèm chi phí hạng mục, thêm "thông tin khác"); II.3 là hồ sơ
// pháp lý/năng lực nhà thầu; IV nêu phạm vi theo khoản 2/3/4 Điều 26 Luật Xây dựng 2025; V có 12 nội dung.
const KHOAN_DIEU_26: Record<string, [string, string]> = {
  ppp: ['khoản 2', 'dự án đầu tư theo phương thức đối tác công tư'],
  dau_tu_cong: ['khoản 3', 'dự án đầu tư công'],
  kd_quy_mo_lon: ['khoản 4', 'dự án đầu tư kinh doanh'],
  kd_phu_luc_iv: ['khoản 4', 'dự án đầu tư kinh doanh'],
  kd_khac: ['khoản 4', 'dự án đầu tư kinh doanh'],
}

function mau08(d: DuLieuForm): Paragraph[] {
  const cqcb = v(d, 'coQuanChuanBi')
  const ten = v(d, 'tenDuAn')
  const kl = KET_LUAN_CAU[chuoi(d.ketLuan)] ?? 'đủ điều kiện/chưa đủ điều kiện/chỉ đủ điều kiện sau khi hoàn thiện các nội dung yêu cầu'
  const phapLy = danhMucHoSo(d)
  const taiLieu = [
    d.hs_khaoSat === true ? '- Hồ sơ khảo sát xây dựng được phê duyệt;' : '',
    d.hs_bcnckt === true ? '- Báo cáo nghiên cứu khả thi (thuyết minh và hồ sơ thiết kế xây dựng);' : '',
    d.hs_suaChua === true ? '- Hồ sơ khảo sát hiện trạng, báo cáo kiểm định khả năng chịu lực;' : '',
    d.hs_tongMuc === true ? '- Hồ sơ tổng mức đầu tư;' : '',
  ].filter(Boolean)
  const coThamTra = chuoi(d.thuocDienThamTra) !== 'khong'
  if (coThamTra) taiLieu.push(`- Báo cáo kết quả thẩm tra thiết kế xây dựng: ${d.hs_baoCaoThamTra === true ? 'có (Mẫu số 02).' : PH}`)
  const phamVi = chuoi(d.phamViTrinh)
  const k26 = KHOAN_DIEU_26[chuoi(d.loaiDuAn)]
  const canCuKhac = chuoi(d.vanBanGiaoChuTri)
  const out: Paragraph[] = [
    ...buildHeading(chuoi(d.soThongBao) || undefined, ngayDate(chuoi(d.ngayThongBao)), `thông báo kết quả thẩm định Báo cáo nghiên cứu khả thi ${ten}`, true),
    center([run(`Kính gửi: ${cqcb}.`)], 240),
    justify([run(`${CQ} đã nhận ${tieuDeToTrinh(d)} của ${cqcb} đề nghị thẩm định Báo cáo nghiên cứu khả thi ${ten}.`)]),
    justify([run('Căn cứ Luật Xây dựng năm 2025;')], 40),
    justify([run(`Căn cứ ${NGHI_DINH} quy định chi tiết một số điều của Luật Xây dựng về quản lý hoạt động xây dựng;`)], 40),
    justify([run(`Căn cứ ${chuoi(d.canCuChiPhi) || '…………'};`)], 40),
    justify([run(canCuKhac ? `Căn cứ ${canCuKhac} giao ${CQ} chủ trì thẩm định dự án;` : 'Các căn cứ pháp lý khác có liên quan;')], 60),
    justify([run(`Sau khi xem xét, ${CQ} thông báo kết quả thẩm định Báo cáo nghiên cứu khả thi ${ten} như sau:`)]),
    muc('I. THÔNG TIN CHUNG VỀ DỰ ÁN'),
    dong('1. Tên dự án:', ten),
    dong('2. Nhóm dự án, loại và cấp công trình chính của dự án, thời hạn sử dụng của công trình chính theo thiết kế:',
      `${nhan(NHOM_DU_AN, chuoi(d.nhomDuAn))}; ${v(d, 'loaiCongTrinh')}, ${nhan(CAP_CONG_TRINH, chuoi(d.capCongTrinh))}; thời hạn sử dụng: ${v(d, 'thoiHanSuDung')}.`),
    dong('3. Mã định danh:', v(d, 'maDinhDanh')),
    dong('4. Quy mô đầu tư xây dựng: Quy mô công suất, khả năng phục vụ, một số chỉ tiêu, thông số chính thể hiện quy mô kết cấu, giải pháp kỹ thuật của công trình chính, các hạng mục công trình khác (nếu có) của dự án:', v(d, 'quyMo')),
    dong('5. Phạm vi trình thẩm định (toàn bộ dự án hoặc từng dự án thành phần hoặc theo phân kỳ đầu tư theo giai đoạn thực hiện đối với một hoặc một số công trình của dự án); loại và cấp công trình trình thẩm định, thời hạn sử dụng của công trình trình thẩm định theo thiết kế:',
      `${nhan(PHAM_VI_TRINH, phamVi)}.${phamVi === 'toan_bo' || !phamVi ? '' : ` ${v(d, 'congTrinhTrinh')}`}`),
    dong('6. Người quyết định đầu tư:', v(d, 'nguoiQuyetDinhDauTu')),
    dong('7. Tên cơ quan chuẩn bị dự án và các thông tin để liên hệ (địa chỉ, điện thoại,…):', `${cqcb}${chuoi(d.lienHe) ? '; ' + chuoi(d.lienHe) : ''}`),
    dong('8. Địa điểm xây dựng dự án; vị trí xây dựng công trình trình thẩm định; điểm đầu, điểm cuối và tóm tắt hướng tuyến công trình, một số điểm khống chế; diện tích sử dụng đất của dự án:',
      `${v(d, 'diaDiem')}; ${chuoi(d.viTriHuongTuyen) ? chuoi(d.viTriHuongTuyen) + '; ' : ''}${soTu(d.dienTichDat) != null ? `${soTu(d.dienTichDat)!.toLocaleString('vi-VN')} ha` : PH}`),
    dong('9. Giá trị tổng mức đầu tư xây dựng của dự án:', soTien(d, 'tongMucDauTu')),
    dong('10. Nguồn vốn đầu tư:', v(d, 'nguonVonNhan')),
    dong('11. Thời gian thực hiện dự án:', v(d, 'thoiGianThucHien')),
    dong('12. Quy chuẩn kỹ thuật, tiêu chuẩn áp dụng:', v(d, 'quyChuan')),
    dong('13. Nhà thầu tư vấn lập Báo cáo nghiên cứu khả thi; nhà thầu tư vấn lập thiết kế cơ sở/thiết kế FEED/thiết kế kỹ thuật trong Báo cáo nghiên cứu khả thi:', `${v(d, 'nhaThauLapDuAn')} (mã số doanh nghiệp: ${v(d, 'mstNhaThauLapDuAn')})`),
    dong('14. Nhà thầu khảo sát xây dựng:', chuoi(d.nhaThauKhaoSat) ? `${chuoi(d.nhaThauKhaoSat)} (mã số doanh nghiệp: ${v(d, 'mstNhaThauKhaoSat')})` : PH),
    dong('15. Nhà thầu thẩm tra thiết kế (nếu có):', coThamTra ? `${v(d, 'nhaThauThamTra')} (mã số doanh nghiệp: ${v(d, 'mstNhaThauThamTra')})` : 'Không có'),
    dong('16. Các thông tin khác (nếu có):', PH),
    muc('II. HỒ SƠ TRÌNH THẨM ĐỊNH'),
    justify([run('1. Văn bản pháp lý:')], 40),
    ...(phapLy.length ? phapLy : [PH]).map((x) => justify([run(x)], 20)),
    justify([run('2. Hồ sơ, tài liệu dự án, khảo sát xây dựng, thiết kế xây dựng, thẩm tra (nếu có):')], 40),
    ...(taiLieu.length ? taiLieu : [PH]).map((x) => justify([run(x)], 20)),
    justify([run('3. Hồ sơ pháp lý của các nhà thầu tư vấn và hồ sơ năng lực của các cá nhân tham gia thực hiện dự án:')], 40),
    // Ba gạch đầu dòng nguyên văn mẫu; chưa đánh dấu thì để "…………" cho cán bộ điền — không tự khẳng định "không có".
    justify([run(`- Hồ sơ pháp lý: Giấy chứng nhận đăng ký kinh doanh (hoặc tương đương); Mã số chứng chỉ năng lực hoạt động xây dựng (nếu có) của nhà thầu khảo sát xây dựng, nhà thầu tư vấn lập thiết kế cơ sở/thiết kế FEED/thiết kế kỹ thuật, nhà thầu thẩm tra thiết kế xây dựng (nếu có): ${d.hs_phapLyNhaThau === true ? 'có trong hồ sơ.' : PH}`)], 20),
    justify([run(`- Hồ sơ năng lực: Mã số chứng chỉ hành nghề hoạt động xây dựng của các chức danh chủ nhiệm khảo sát xây dựng; chủ nhiệm, chủ trì các bộ môn thiết kế; chủ nhiệm, chủ trì các bộ môn thẩm tra (nếu có): ${d.hs_cchn === true ? 'có trong hồ sơ.' : PH}`)], 20),
    justify([run(`- Giấy phép hoạt động xây dựng của nhà thầu tư vấn nước ngoài (nếu có): ${d.hs_gpNhaThauNN === true ? 'có trong hồ sơ.' : PH}`)], 20),
    muc('III. NỘI DUNG HỒ SƠ TRÌNH THẨM ĐỊNH'),
    ...doanTuDo(chuoi(d.tomTatNoiDung) || chuoi(d.quyMo)),
    ...(chuoi(d.thongSoNha) ? [justify([run('Thông số chủ yếu của công trình có kết cấu dạng nhà:')], 40), ...doanTuDo(chuoi(d.thongSoNha))] : []),
    muc('IV. PHẠM VI VÀ NGUYÊN TẮC THẨM ĐỊNH'),
    justify([run(k26
      ? `${CQ} thẩm định Báo cáo nghiên cứu khả thi theo quy định tại ${k26[0]} Điều 26 của Luật Xây dựng năm 2025 (đối với ${k26[1]}).`
      : `${CQ} thẩm định Báo cáo nghiên cứu khả thi theo quy định tại khoản ${PH} Điều 26 của Luật Xây dựng năm 2025.`)], 40),
    muc('V. KẾT QUẢ THẨM ĐỊNH'),
  ]
  const nd = (so: number, tieuDe: string, k: string) => out.push(justify([run(`${so}. ${tieuDe}`)], 40), ...doanTuDo(chuoi(d[k])))
  const congPpp = ['dau_tu_cong', 'ppp'].includes(chuoi(d.loaiDuAn))
  nd(1, 'Sự phù hợp của Báo cáo nghiên cứu khả thi với chủ trương đầu tư (nếu có):', 'kq08_chuTruong')
  nd(2, 'Nguồn vốn đầu tư; các yếu tố bảo đảm tính khả thi, hiệu quả của dự án; xác định tổng mức đầu tư xây dựng:', 'kq08_nguonVonHieuQua')
  nd(3, 'Sự phù hợp của thiết kế xây dựng với nhiệm vụ thiết kế xây dựng:', 'kq08_nhiemVuThietKe')
  nd(4, 'Sự tuân thủ quy định của pháp luật về lập dự án đầu tư xây dựng, thiết kế xây dựng; điều kiện năng lực hành nghề hoạt động xây dựng của các cá nhân tham gia dự án:', 'kq_tuanThuPhapLuat')
  nd(5, `Sự phù hợp của thiết kế cơ sở/thiết kế FEED/thiết kế kỹ thuật với quy hoạch làm cơ sở lập dự án theo quy định tại khoản 1 Điều 26 ${NGHI_DINH}:`, 'kq_phuHopQuyHoach')
  nd(6, 'Khả năng kết nối với hạ tầng kỹ thuật khu vực:', 'kq_ketNoiHaTang')
  nd(7, 'Sự tuân thủ quy chuẩn kỹ thuật và việc áp dụng tiêu chuẩn theo quy định của pháp luật về tiêu chuẩn, quy chuẩn kỹ thuật; các yếu tố bảo đảm an toàn xây dựng của thiết kế xây dựng; đánh giá giải pháp thiết kế về phòng cháy và chữa cháy theo quy định của pháp luật về phòng cháy, chữa cháy và cứu nạn, cứu hộ (nếu có):', 'kq_quyChuanAnToan')
  if (congPpp) nd(8, 'Sự tuân thủ các quy định của pháp luật về quản lý chi phí đầu tư xây dựng (đối với dự án đầu tư công và dự án PPP):', 'kq_chiPhi')
  else out.push(justify([run('8. Sự tuân thủ các quy định của pháp luật về quản lý chi phí đầu tư xây dựng: không áp dụng (không phải dự án đầu tư công, dự án PPP).')], 40))
  const cn = chuoi(d.thietKeCongNghe)
  if (cn === 'khong') out.push(justify([run('9. Sự phù hợp của thiết kế công nghệ với các yêu cầu của dự án (đối với dự án có thiết kế công nghệ): dự án không có thiết kế công nghệ.')], 40))
  else nd(9, 'Sự phù hợp của thiết kế công nghệ với các yêu cầu của dự án (đối với dự án có thiết kế công nghệ):', 'kq08_congNghe')
  nd(10, 'Việc thực hiện thủ tục về môi trường theo pháp luật về bảo vệ môi trường:', 'kq08_moiTruong')
  nd(11, 'Hình thức quản lý dự án:', 'kq08_hinhThucQlda')
  nd(12, 'Các nội dung khác theo quy định của pháp luật có liên quan và yêu cầu của người quyết định đầu tư:', 'kq08_khac')
  out.push(
    muc('VI. KẾT LUẬN'),
    justify([run('1. Kết luận')], 40),
    justify([run(`Báo cáo nghiên cứu khả thi ${ten} ${kl} để tổng hợp, trình phê duyệt và triển khai các bước tiếp theo.`)]),
    justify([run('2. Kiến nghị')], 40),
    ...doanTuDo(chuoi(d.kienNghi)),
  )
  if (chuoi(d.yeuCauHoanThien)) out.push(justify([run('Yêu cầu sửa đổi, bổ sung, hoàn thiện:')], 40), ...doanTuDo(chuoi(d.yeuCauHoanThien)))
  out.push(
    justify([run(`Trên đây là thông báo của ${CQ} về kết quả thẩm định Báo cáo nghiên cứu khả thi ${ten}. Đề nghị ${cqcb} nghiên cứu thực hiện theo quy định./.`)]),
    ...chuKy(d, ['- Như trên;', `- ${v(d, 'nguoiQuyetDinhDauTu')} (người quyết định đầu tư);`, '- Lưu: VT, QLHĐXD.']),
  )
  return out
}

export const NGUON_VON_NHAN: Record<string, string> = {
  dau_tu_cong: 'Vốn đầu tư công', chi_thuong_xuyen: 'Vốn chi thường xuyên từ ngân sách nhà nước', nsnn_khac: 'Vốn ngân sách nhà nước khác', von_khac: 'Vốn khác', ppp: 'Thực hiện theo phương thức PPP',
}

export const TEN_TEP_MAU: Record<MauXuat, string> = {
  '03': 'Mau03_Thong_bao_KQ_tham_dinh_BCNCKT',
  '08': 'Mau08_Thong_bao_KQ_tham_dinh_BCNCKT_chu_tri',
  '15': 'Mau15_Phieu_bo_sung_ho_so',
  '16': 'Mau16_Phieu_tam_dung_tham_dinh',
}

export async function xuatMauNd217(mau: MauXuat, duLieu: DuLieuForm): Promise<Buffer> {
  // Chỉ in trường ĐANG ÁP DỤNG: giá trị của trường bị ẩn (vd đã đánh dấu hồ sơ vi phạm rồi bỏ chọn
  // "có vi phạm") vẫn còn trong dữ liệu để không mất khi đổi lại, nhưng không được lọt vào văn bản.
  const hien = new Set(cacTruongHien(FORM_HO_SO_BCNCKT, duLieu).map((t) => t.key))
  const loc: DuLieuForm = Object.fromEntries(Object.entries(duLieu).filter(([k]) => hien.has(k)))
  const d: DuLieuForm = { ...loc, nguonVonNhan: NGUON_VON_NHAN[chuoi(loc.nguonVon)] ?? chuoi(loc.nguonVon) }
  const body = mau === '03' ? mau03(d) : mau === '08' ? mau08(d) : mau === '15' ? mau15(d) : mau16(d)
  return Buffer.from(await Packer.toBuffer(wrap(body)))
}
