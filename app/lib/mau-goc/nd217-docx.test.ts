import { test } from 'node:test'
import assert from 'node:assert/strict'
import JSZip from 'jszip'
import { xuatMauNd217 } from './nd217-docx'
import type { DuLieuForm } from '../form-thong-minh/kiem-tra'

async function chu(buf: Buffer): Promise<string> {
  const z = await JSZip.loadAsync(buf)
  const xml = await z.file('word/document.xml')!.async('string')
  return xml.replace(/<[^>]+>/g, '')
}

const hs: DuLieuForm = {
  tenDuAn: 'Trường THPT Lê Lợi', coQuanChuanBi: 'Ban QLDA ĐTXD tỉnh', soToTrinh: '12/TTr-BQLDA', ngayToTrinh: '2026-11-15',
  nguoiQuyetDinhDauTu: 'UBND tỉnh Quảng Trị', loaiDuAn: 'dau_tu_cong', nhomDuAn: 'B', capCongTrinh: 'II', loaiCongTrinh: 'Công trình giáo dục',
  phamViTrinh: 'toan_bo', quyMo: 'Nhà 3 tầng 24 phòng học', diaDiem: 'Phường Đông Hà', tongMucDauTu: 45000000000, nguonVon: 'dau_tu_cong',
  nhaThauLapDuAn: 'Công ty TV X', mstNhaThauLapDuAn: '3200123456', thuocDienThamTra: 'khong', hs_chuTruong: true, hs_bcnckt: true,
  ngayYeuCauBoSung: '2026-11-24', noiDungBoSung: 'Bổ sung hồ sơ khảo sát địa chất\nBổ sung văn bản thỏa thuận đấu nối cấp điện',
  ngayTamDung: '2026-12-02', noiDungTamDung: 'Số liệu tải trọng sàn không thống nhất giữa thuyết minh và bản vẽ',
  ketLuan: 'du_sau_hoan_thien', yeuCauHoanThien: 'Hoàn thiện giải pháp thoát nạn', kq_tuanThuPhapLuat: 'Đáp ứng', kq_chiPhi: 'Phù hợp',
  soThongBao: '345/SXD-QLHĐXD', ngayThongBao: '2026-12-20', chucDanhKy: 'KT. GIÁM ĐỐC\nPHÓ GIÁM ĐỐC',
}

test('Mẫu 15: câu chữ mẫu gốc + nội dung đánh số + căn cứ khoản 5 Điều 36', async () => {
  const t = await chu(await xuatMauNd217('15', hs))
  assert.match(t, /PHIẾU THÔNG BÁO BỔ SUNG, HOÀN THIỆN HỒ SƠ/)
  assert.match(t, /Kính gửi: Ban QLDA ĐTXD tỉnh\./)
  assert.match(t, /Tờ trình số 12\/TTr-BQLDA ngày 15\/11\/2026/)
  assert.match(t, /1\. Bổ sung hồ sơ khảo sát địa chất/)
  assert.match(t, /2\. Bổ sung văn bản thỏa thuận/)
  assert.match(t, /khoản 5 Điều 36 Nghị định số 217\/2026\/NĐ-CP/)
  assert.match(t, /20 ngày làm việc/)
  assert.match(t, /ngày 24 tháng 11 năm 2026/)
})

test('Mẫu 16: tạm dừng theo khoản 4 Điều 36', async () => {
  const t = await chu(await xuatMauNd217('16', hs))
  assert.match(t, /PHIẾU THÔNG BÁO TẠM DỪNG THẨM ĐỊNH/)
  assert.match(t, /1\. Số liệu tải trọng sàn/)
  assert.match(t, /khoản 4 Điều 36/)
})

test('Mẫu 03: đủ 6 phần, kết luận đúng 3 mức, mục V.5 chỉ cho đầu tư công/PPP', async () => {
  const t = await chu(await xuatMauNd217('03', hs))
  for (const m of ['I. THÔNG TIN CHUNG VỀ DỰ ÁN', 'II. HỒ SƠ TRÌNH THẨM ĐỊNH', 'III. NỘI DUNG', 'IV. PHẠM VI VÀ NGUYÊN TẮC', 'V. KẾT QUẢ THẨM ĐỊNH', 'VI. KẾT LUẬN']) assert.ok(t.includes(m), m)
  assert.match(t, /chỉ đủ điều kiện sau khi hoàn thiện các nội dung yêu cầu để tổng hợp, trình phê duyệt/)
  assert.match(t, /Số: 345\/SXD-QLHĐXD/)
  assert.match(t, /45\.000\.000\.000 đồng/)
  assert.match(t, /Vốn đầu tư công/)
  assert.match(t, /quản lý chi phí đầu tư xây dựng/)
  assert.doesNotMatch(t, /chấp thuận BCNCKT/i)
  const kd = await chu(await xuatMauNd217('03', { ...hs, loaiDuAn: 'kd_phu_luc_iv' }))
  assert.doesNotMatch(kd, /5\. Sự tuân thủ các quy định của pháp luật về quản lý chi phí/)
  // thiếu dữ liệu → in chỗ trống để điền tay, không in "undefined"
  const rong = await chu(await xuatMauNd217('03', {}))
  assert.doesNotMatch(rong, /undefined|null/)
  assert.match(rong, /…………/)
})

test('Codex #9: trường đang ẩn không lọt vào Mẫu 03; #7: in công trình trình thẩm định và chi phí hạng mục', async () => {
  const t = await chu(await xuatMauNd217('03', { ...hs, coViPhamHanhChinh: false, hs_viPham: true, phamViTrinh: 'mot_so_cong_trinh', congTrinhTrinh: 'Nhà học A, cấp III, 50 năm', chiPhiHangMuc: 12000000000 }))
  assert.doesNotMatch(t, /xử lý vi phạm hành chính/)
  assert.match(t, /Nhà học A, cấp III, 50 năm/)
  assert.match(t, /12\.000\.000\.000 đồng/)
})

test('Mẫu 08: câu chữ mẫu gốc, 16 dòng mục I, khoản 3 Điều 26 cho đầu tư công, 12 nội dung mục V', async () => {
  const d = { ...hs, capQuyetDinhDauTu: 'ubnd_tinh', vaiTroSo: 'duoc_giao_chu_tri', vanBanGiaoChuTri: 'Văn bản số 100/UBND-KT ngày 10/11/2026 của UBND tỉnh',
    kq08_nguonVonHieuQua: 'Khả thi', kq08_moiTruong: 'Đã có ĐTM', kq08_hinhThucQlda: 'Ban QLDA chuyên ngành', hs_cchn: true }
  const t = await chu(await xuatMauNd217('08', d))
  assert.match(t, /V\/v thông báo kết quả thẩm định Báo cáo nghiên cứu khả thi Trường THPT Lê Lợi/)
  assert.match(t, /đề nghị thẩm định Báo cáo nghiên cứu khả thi Trường THPT Lê Lợi/)
  assert.match(t, /Căn cứ Văn bản số 100\/UBND-KT ngày 10\/11\/2026 của UBND tỉnh giao Sở Xây dựng chủ trì thẩm định/)
  assert.match(t, /16\. Các thông tin khác/)
  assert.match(t, /khoản 3 Điều 26 của Luật Xây dựng năm 2025 \(đối với dự án đầu tư công\)/)
  assert.match(t, /2\. Nguồn vốn đầu tư; các yếu tố bảo đảm tính khả thi[^]*Khả thi/)
  // Codex #3: chưa chọn → không tự khẳng định "không có"; chọn "khong" mới in
  assert.doesNotMatch(t, /không có thiết kế công nghệ/)
  const tk = await chu(await xuatMauNd217('08', { ...d, thietKeCongNghe: 'khong' }))
  assert.match(tk, /9\. Sự phù hợp của thiết kế công nghệ[^]*không có thiết kế công nghệ/)
  // Codex #5, #6: II.3 đủ ba nhóm nguyên văn; V.5, V.7 nguyên văn
  assert.match(t, /Hồ sơ pháp lý: Giấy chứng nhận đăng ký kinh doanh/)
  assert.match(t, /Hồ sơ năng lực: Mã số chứng chỉ hành nghề[^]*có trong hồ sơ/)
  assert.match(t, /Giấy phép hoạt động xây dựng của nhà thầu tư vấn nước ngoài \(nếu có\)/)
  assert.match(t, /theo quy định tại khoản 1 Điều 26 Nghị định số 217\/2026/)
  assert.match(t, /cứu nạn, cứu hộ \(nếu có\)/)
  // Mục III dùng tóm tắt riêng nếu có
  assert.match(await chu(await xuatMauNd217('08', { ...d, tomTatNoiDung: 'Tóm tắt BCNCKT riêng' })), /III\. NỘI DUNG HỒ SƠ TRÌNH THẨM ĐỊNH[^]*Tóm tắt BCNCKT riêng/)
  // Trường Mẫu 08 đang ẩn (thiết kế công nghệ = không) không lọt vào văn bản
  assert.doesNotMatch(await chu(await xuatMauNd217('08', { ...d, thietKeCongNghe: 'khong', kq08_congNghe: 'NOI_DUNG_AN' })), /NOI_DUNG_AN/)
  assert.match(t, /11\. Hình thức quản lý dự án:Ban QLDA chuyên ngành/)
  assert.match(t, /12\. Các nội dung khác/)
  assert.match(t, /VI\. KẾT LUẬN/)
  assert.doesNotMatch(t, /VI\. KẾT LUẬN VÀ KIẾN NGHỊ/)
  assert.match(t, /chỉ đủ điều kiện sau khi hoàn thiện/)
  assert.match(t, /UBND tỉnh Quảng Trị \(người quyết định đầu tư\)/)
  // Trường Mẫu 08 không lọt vào Mẫu 03; trường đang ẩn không lọt vào Mẫu 08
  const t3 = await chu(await xuatMauNd217('03', { ...d, vaiTroSo: 'co_quan_chuyen_mon' }))
  assert.doesNotMatch(t3, /Khả thi|Đã có ĐTM|100\/UBND-KT/)
  const kd = await chu(await xuatMauNd217('08', { ...d, loaiDuAn: 'kd_phu_luc_iv' }))
  assert.match(kd, /khoản 4 Điều 26 của Luật Xây dựng năm 2025 \(đối với dự án đầu tư kinh doanh\)/)
  assert.match(kd, /8\. Sự tuân thủ[^]*không áp dụng/)
})

test('MG-04 b: thiếu ngày thì Mẫu 03, 08, 15, 16 in "ngày … tháng … năm …", không tự lấy ngày hôm nay', async () => {
  const homNay = new Date()
  const chuoiHomNay = `ngày ${homNay.getDate()} tháng ${homNay.getMonth() + 1} năm ${homNay.getFullYear()}`
  const thieu = { ...hs, ngayThongBao: '', ngayYeuCauBoSung: '', ngayTamDung: '', vaiTroSo: 'duoc_giao_chu_tri' }
  for (const m of ['03', '08', '15', '16'] as const) {
    const t = await chu(await xuatMauNd217(m, thieu))
    assert.match(t, /ngày … tháng … năm …/, m)
    assert.ok(!t.includes(chuoiHomNay), m)
  }
  assert.match(await chu(await xuatMauNd217('03', hs)), /ngày 20 tháng 12 năm 2026/)
})
