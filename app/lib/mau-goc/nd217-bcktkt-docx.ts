import 'server-only'
import { Packer, Paragraph } from 'docx'
import { run, center, justify, buildHeading, wrap } from '@/lib/htkt/van-ban-docx'
import { chuoi, soTu, cacTruongHien, type DuLieuForm } from '@/lib/form-thong-minh/kiem-tra'
import { parseNgay } from '@/lib/form-thong-minh/ngay-lam-viec'
import { CAP_CONG_TRINH, NHOM_DU_AN } from './nd217-bcnckt'
import { FORM_HO_SO_BCKTKT, PHAM_VI_BCKTKT, type MauXuatBcktkt } from './nd217-bcktkt'
import { PH, CQ, v, nhan, ngayDate, soTien, muc, dong, doanTuDo, chuKy, KET_LUAN_CAU, NGUON_VON_NHAN, dongNoiDung } from './nd217-docx'

// Mẫu số 06 Phụ lục I NĐ 217/2026/NĐ-CP (tham khảo) — Thông báo kết quả thẩm định BCKTKT của cơ quan/đơn vị
// được người quyết định đầu tư giao thẩm định. Tiêu đề từng dòng chép nguyên văn bản Công báo trong kho VBPL
// (đọc 24/11/2026); phần sau dấu ':' là dữ liệu hồ sơ, thiếu thì in "…………" để cán bộ điền tay.

/** "ngày 15 tháng 11 năm 2026" — câu chữ của mẫu ("Văn bản số … ngày … tháng … năm …"). */
function ngayChu(iso: string): string {
  const d = parseNgay(iso || null)
  return d ? `ngày ${d.getUTCDate()} tháng ${d.getUTCMonth() + 1} năm ${d.getUTCFullYear()}` : 'ngày … tháng … năm …'
}

const nhaThau = (d: DuLieuForm, ten: string, mst: string) => chuoi(d[ten]) ? `${chuoi(d[ten])} (mã số doanh nghiệp: ${v(d, mst)})` : PH
const coTrong = (d: DuLieuForm, k: string) => (d[k] === true ? 'có trong hồ sơ.' : PH)

function mau06(d: DuLieuForm): Paragraph[] {
  const cqcb = v(d, 'coQuanChuanBi')
  const ten = v(d, 'tenDuAn')
  const kl = KET_LUAN_CAU[chuoi(d.ketLuan)] ?? 'đủ điều kiện/chưa đủ điều kiện/chỉ đủ điều kiện sau khi hoàn thiện các nội dung yêu cầu'
  const phamVi = chuoi(d.phamViTrinh)
  const coThamTra = !!chuoi(d.thuocDienThamTra) && chuoi(d.thuocDienThamTra) !== 'khong'

  const phapLy = [
    d.hs_chuTruong === true ? '- Văn bản quyết định/chấp thuận chủ trương đầu tư;' : '',
    d.hs_quyHoach === true ? '- Văn bản phê duyệt/chấp thuận và bản vẽ của quy hoạch (căn cứ) làm cơ sở lập dự án theo khoản 1 Điều 26 Nghị định số 217/2026/NĐ-CP;' : '',
    ...dongNoiDung(chuoi(d.vanBanPhapLyKhac)).map((x) => `- ${x.replace(/^[-–•]\s*/, '').replace(/[;.]$/, '')};`),
  ].filter(Boolean)
  const taiLieu = [
    d.hs_khaoSat === true ? '- Hồ sơ khảo sát xây dựng phục vụ lập dự án;' : '',
    d.hs_thuyetMinh === true ? '- Thuyết minh Báo cáo kinh tế - kỹ thuật;' : '',
    d.hs_danhMucQc === true ? '- Danh mục quy chuẩn kỹ thuật, tiêu chuẩn áp dụng;' : '',
    d.hs_tkbvtc === true ? '- Thiết kế bản vẽ thi công (bao gồm bản vẽ và thuyết minh), thiết kế công nghệ (nếu có);' : '',
    coThamTra ? `- Báo cáo kết quả thẩm tra: ${d.hs_baoCaoThamTra === true ? 'có.' : PH}` : '',
  ].filter(Boolean)

  const dienTich = soTu(d.dienTichDat)
  const out: Paragraph[] = [
    ...buildHeading(chuoi(d.soThongBao) || undefined, ngayDate(chuoi(d.ngayThongBao)), `thông báo kết quả thẩm định Báo cáo kinh tế - kỹ thuật ${ten}`, true),
    center([run(`Kính gửi: ${cqcb}.`)], 240),
    justify([run(`${CQ} đã nhận Văn bản số ${v(d, 'soVanBanDeNghi')} ${ngayChu(chuoi(d.ngayVanBanDeNghi))} của ${cqcb} đề nghị thẩm định Báo cáo kinh tế - kỹ thuật ${ten}.`)]),
    justify([run('Căn cứ Luật Xây dựng ngày 10 tháng 12 năm 2025;')], 40),
    justify([run('Căn cứ Nghị định số 217/2026/NĐ-CP ngày 19 tháng 6 năm 2026 của Chính phủ quy định chi tiết một số điều của Luật Xây dựng về quản lý hoạt động xây dựng;')], 40),
    justify([run(`Căn cứ ${chuoi(d.canCuChiPhi) || PH};`)], 40),
    ...(chuoi(d.vanBanGiaoChuTri) ? [justify([run(`Căn cứ ${chuoi(d.vanBanGiaoChuTri)} giao ${CQ} chủ trì thẩm định;`)], 40)] : []),
    justify([run('Các căn cứ pháp lý khác có liên quan;')], 60),
    justify([run(`Sau khi xem xét, ${CQ} thông báo kết quả thẩm định Báo cáo kinh tế - kỹ thuật ${ten} như sau:`)]),

    muc('I. THÔNG TIN CHUNG VỀ DỰ ÁN'),
    dong('1. Tên dự án:', ten),
    dong('2. Nhóm dự án, loại và cấp công trình chính của dự án, thời hạn sử dụng của công trình chính theo thiết kế:',
      `${nhan(NHOM_DU_AN, chuoi(d.nhomDuAn))}; ${v(d, 'loaiCongTrinh')}, ${nhan(CAP_CONG_TRINH, chuoi(d.capCongTrinh))}; thời hạn sử dụng: ${v(d, 'thoiHanSuDung')}.`),
    dong('3. Mã định danh (nếu có):', v(d, 'maDinhDanh')),
    dong('4. Người quyết định đầu tư:', v(d, 'nguoiQuyetDinhDauTu')),
    dong('5. Tên cơ quan chuẩn bị dự án và các thông tin để liên hệ (địa chỉ, điện thoại,…):', `${cqcb}${chuoi(d.lienHe) ? '; ' + chuoi(d.lienHe) : ''}`),
    dong('6. Địa điểm xây dựng dự án; vị trí xây dựng công trình trình thẩm định; điểm đầu, điểm cuối và tóm tắt hướng tuyến công trình, một số điểm khống chế; diện tích sử dụng đất của dự án:',
      `${v(d, 'diaDiem')}; ${phamVi && phamVi !== 'toan_bo' ? `${nhan(PHAM_VI_BCKTKT, phamVi)}: ${v(d, 'congTrinhTrinh')}; ` : ''}${chuoi(d.viTriHuongTuyen) ? chuoi(d.viTriHuongTuyen) + '; ' : ''}${dienTich != null ? `${dienTich.toLocaleString('vi-VN')} ha` : PH}`),
    dong('7. Giá trị tổng mức đầu tư xây dựng của dự án:', soTien(d, 'tongMucDauTu')),
    dong('8. Nguồn vốn đầu tư:', v(d, 'nguonVonNhan')),
    dong('9. Thời gian thực hiện dự án:', v(d, 'thoiGianThucHien')),
    dong('10. Quy chuẩn kỹ thuật, tiêu chuẩn áp dụng:', v(d, 'quyChuan')),
    dong('11. Nhà thầu tư vấn lập Báo cáo kinh tế - kỹ thuật, thiết kế bản vẽ thi công:', nhaThau(d, 'nhaThauLap', 'mstNhaThauLap')),
    dong('12. Nhà thầu khảo sát xây dựng:', nhaThau(d, 'nhaThauKhaoSat', 'mstNhaThauKhaoSat')),
    dong('13. Nhà thầu thẩm tra thiết kế (nếu có):', coThamTra ? nhaThau(d, 'nhaThauThamTra', 'mstNhaThauThamTra') : 'Không có'),
    dong('14. Các thông tin khác (nếu có):', chuoi(d.thongTinKhac) || PH),

    muc('II. HỒ SƠ TRÌNH THẨM ĐỊNH'),
    justify([run('1. Văn bản pháp lý:')], 40),
    ...(phapLy.length ? phapLy : [PH]).map((x) => justify([run(x)], 20)),
    justify([run('2. Hồ sơ, tài liệu dự án, khảo sát xây dựng, thiết kế xây dựng, thẩm tra (nếu có):')], 40),
    ...(taiLieu.length ? taiLieu : [PH]).map((x) => justify([run(x)], 20)),
    justify([run('3. Hồ sơ pháp lý của các nhà thầu tư vấn và hồ sơ năng lực của các cá nhân tham gia thực hiện dự án:')], 40),
    justify([run(`- Hồ sơ pháp lý: Giấy chứng nhận đăng ký kinh doanh (hoặc tương đương); Mã số chứng chỉ năng lực hoạt động xây dựng (nếu có) của nhà thầu khảo sát xây dựng, nhà thầu tư vấn lập thiết kế bản vẽ thi công, nhà thầu thẩm tra thiết kế (nếu có): ${coTrong(d, 'hs_phapLyNhaThau')}`)], 20),
    justify([run(`- Hồ sơ năng lực: Mã số chứng chỉ hành nghề hoạt động xây dựng của các chức danh chủ nhiệm khảo sát xây dựng; chủ nhiệm, chủ trì các bộ môn thiết kế; chủ nhiệm, chủ trì các bộ môn thẩm tra (nếu có): ${coTrong(d, 'hs_cchn')}`)], 20),
    justify([run(`- Giấy phép hoạt động xây dựng của nhà thầu tư vấn nước ngoài (nếu có): ${coTrong(d, 'hs_gpNhaThauNN')}`)], 20),

    muc('III. NỘI DUNG HỒ SƠ TRÌNH THẨM ĐỊNH'),
    ...doanTuDo(chuoi(d.tomTatNoiDung) || chuoi(d.quyMo)),
    ...(chuoi(d.thongSoNha) ? [justify([run('Thông số chủ yếu của công trình có kết cấu dạng nhà:')], 40), ...doanTuDo(chuoi(d.thongSoNha))] : []),

    muc('IV. KẾT QUẢ THẨM ĐỊNH'),
  ]
  const nd = (so: number, tieuDe: string, k: string) => out.push(justify([run(`${so}. ${tieuDe}`)], 40), ...doanTuDo(chuoi(d[k])))
  nd(1, 'Sự phù hợp của Báo cáo kinh tế - kỹ thuật với chủ trương đầu tư (nếu có):', 'kq06_chuTruong')
  nd(2, 'Các yếu tố bảo đảm tính khả thi, hiệu quả của dự án; xác định tổng mức đầu tư xây dựng:', 'kq06_khaThi')
  nd(3, 'Sự phù hợp của thiết kế xây dựng với nhiệm vụ thiết kế xây dựng:', 'kq06_nhiemVuTk')
  nd(4, 'Sự tuân thủ quy định của pháp luật về lập dự án đầu tư xây dựng, thiết kế bản vẽ thi công; điều kiện năng lực hành nghề hoạt động xây dựng của các cá nhân tham gia dự án:', 'kq06_tuanThu')
  nd(5, 'Sự phù hợp của thiết kế bản vẽ thi công với quy hoạch làm cơ sở lập dự án theo quy định tại khoản 1 Điều 26 Nghị định số 217/2026/NĐ-CP:', 'kq06_quyHoach')
  nd(6, 'Khả năng kết nối với hạ tầng kỹ thuật khu vực (nếu có):', 'kq06_haTang')
  nd(7, 'Sự tuân thủ quy chuẩn kỹ thuật và việc áp dụng tiêu chuẩn theo quy định của pháp luật về tiêu chuẩn, quy chuẩn kỹ thuật:', 'kq06_quyChuan')
  // IV.8 nêu rõ nguồn kết quả (Codex #2): Đ31 k7 b giao chủ đầu tư thẩm định nội dung này, Sở tổng hợp (k8).
  out.push(justify([run('8. Sự đáp ứng yêu cầu của thiết kế bản vẽ thi công về bảo đảm an toàn công trình và biện pháp bảo đảm an toàn công trình lân cận; đánh giá giải pháp thiết kế về phòng cháy và chữa cháy theo quy định của pháp luật về phòng cháy, chữa cháy và cứu nạn, cứu hộ (nếu có):')], 40))
  const nguon = chuoi(d.nguonKqAnToan)
  if (nguon === 'chu_dau_tu') out.push(justify([run(`Theo kết quả thẩm định của chủ đầu tư tại ${v(d, 'vanBanKqChuDauTu')} (điểm b khoản 7 Điều 31 Nghị định số 217/2026/NĐ-CP):`)], 40))
  else if (nguon === 'khac') out.push(justify([run(`Căn cứ ${v(d, 'canCuKqAnToanKhac')}:`)], 40))
  out.push(...doanTuDo(chuoi(d.kq06_anToanPccc)))
  // Ba trạng thái: để trống ≠ "không có" — chỉ khẳng định "không có" khi cán bộ chọn rõ.
  if (chuoi(d.thietKeCongNghe) === 'khong') out.push(justify([run('9. Sự phù hợp của thiết kế công nghệ với các yêu cầu của dự án (đối với dự án có thiết kế công nghệ): dự án không có thiết kế công nghệ.')], 40))
  else nd(9, 'Sự phù hợp của thiết kế công nghệ với các yêu cầu của dự án (đối với dự án có thiết kế công nghệ):', 'kq06_congNghe')
  nd(10, 'Việc thực hiện thủ tục về môi trường theo pháp luật về bảo vệ môi trường:', 'kq06_moiTruong')
  nd(11, 'Hình thức quản lý dự án:', 'kq06_hinhThucQlda')
  nd(12, 'Các nội dung khác theo quy định của pháp luật có liên quan và yêu cầu của người quyết định đầu tư:', 'kq06_khac')

  out.push(
    muc('V. KẾT LUẬN'),
    justify([run('1. Kết luận')], 40),
    justify([run(`Báo cáo kinh tế - kỹ thuật ${ten} ${kl} để tổng hợp, trình phê duyệt và triển khai các bước tiếp theo.`)]),
    justify([run('2. Kiến nghị')], 40),
    justify([run('- Các kiến nghị:')], 40), ...doanTuDo(chuoi(d.kienNghi)),
  )
  if (chuoi(d.yeuCauHoanThien)) out.push(justify([run('- Yêu cầu sửa đổi, bổ sung, hoàn thiện:')], 40), ...doanTuDo(chuoi(d.yeuCauHoanThien)))
  out.push(
    justify([run(`Trên đây là thông báo của ${CQ} về kết quả thẩm định Báo cáo kinh tế - kỹ thuật ${ten}. Đề nghị ${cqcb} nghiên cứu thực hiện theo quy định./.`)]),
    ...chuKy(d, ['- Như trên;', `- ${v(d, 'nguoiQuyetDinhDauTu')} (người quyết định đầu tư);`, '- Lưu: VT, QLHĐXD.']),
  )
  return out
}

export const TEN_TEP_MAU_BCKTKT: Record<MauXuatBcktkt, string> = {
  '06': 'Mau06_Thong_bao_KQ_tham_dinh_BCKTKT',
}

export async function xuatMauBcktkt(mau: MauXuatBcktkt, duLieu: DuLieuForm): Promise<Buffer> {
  if (mau !== '06') throw new Error('Mẫu không hỗ trợ')
  // Chỉ in trường đang áp dụng (trường bị ẩn vẫn giữ trong dữ liệu nhưng không lọt vào văn bản).
  const hien = new Set(cacTruongHien(FORM_HO_SO_BCKTKT, duLieu).map((t) => t.key))
  const loc: DuLieuForm = Object.fromEntries(Object.entries(duLieu).filter(([k]) => hien.has(k)))
  const d: DuLieuForm = { ...loc, nguonVonNhan: NGUON_VON_NHAN[chuoi(loc.nguonVon)] ?? chuoi(loc.nguonVon) }
  return Buffer.from(await Packer.toBuffer(wrap(mau06(d))))
}
