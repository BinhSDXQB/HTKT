import { test } from 'node:test'
import assert from 'node:assert/strict'
import JSZip from 'jszip'
import { kiemTraForm, type DuLieuForm } from '../form-thong-minh/kiem-tra'
import { FORM_HO_SO_BCKTKT, xetDienBcktkt, xacDinhThamQuyenBcktkt, dieuKienXuatBcktkt, mucThieuDanhGia } from './nd217-bcktkt'
import { xuatMauBcktkt } from './nd217-bcktkt-docx'

const TY = 1_000_000_000

// Hồ sơ đủ điều kiện xuất Mẫu 06 (dữ liệu giả).
const DU: DuLieuForm = {
  tenDuAn: 'Cải tạo Trường THCS A', coQuanChuanBi: 'Ban QLDA ĐTXD tỉnh', soVanBanDeNghi: '45/BQLDA-KT', ngayVanBanDeNghi: '2026-11-16',
  ngayTiepNhan: '2026-11-18', nguoiQuyetDinhDauTu: 'UBND tỉnh Quảng Trị',
  loaiDuAn: 'dau_tu_cong', capQuyetDinhDauTu: 'ubnd_tinh', vanBanGiaoChuTri: 'Văn bản số 100/UBND-KT ngày 01/11/2026 của UBND tỉnh', daDoiChieuVanBanGiao: true,
  truongHopBcktkt: ['duoi_40_ty'], tongMucKhongGpmb: 12 * TY, nhomDuAn: 'C', loaiCongTrinh: 'Công trình giáo dục', capCongTrinh: 'III',
  phamViTrinh: 'toan_bo', quyMo: 'Nhà 2 tầng 8 phòng học', diaDiem: 'Xã B, tỉnh Quảng Trị', tongMucDauTu: 14 * TY, nguonVon: 'dau_tu_cong',
  quyChuan: 'QCVN 06:2022/BXD', nhaThauLap: 'Công ty TV X', mstNhaThauLap: '3200123456', nhaThauKhaoSat: 'Công ty KS Y', mstNhaThauKhaoSat: '3200654321',
  thuocDienThamTra: 'khong',
  hs_vanBanDeNghi: true, hs_chuTruong: true, hs_quyHoach: true, hs_khaoSat: true, hs_thuyetMinh: true, hs_danhMucQc: true, hs_tkbvtc: true,
  hs_phapLyNhaThau: true, hs_cchn: true,
  kq06_chuTruong: 'Phù hợp', kq06_khaThi: 'Khả thi', kq06_nhiemVuTk: 'Phù hợp', kq06_tuanThu: 'Tuân thủ', kq06_quyHoach: 'Phù hợp',
  kq06_quyChuan: 'Tuân thủ', nguonKqAnToan: 'chu_dau_tu', vanBanKqChuDauTu: 'Báo cáo số 5/BQLDA ngày 20/11/2026', kq06_anToanPccc: 'Đáp ứng', thietKeCongNghe: 'khong',
  kq06_moiTruong: 'Đã thực hiện', kq06_hinhThucQlda: 'Ban QLDA chuyên ngành', kq06_khac: 'Không có',
  ketLuan: 'du', soThongBao: '400/SXD-QLHĐXD', ngayThongBao: '2026-11-30',
}

function xuat(d: DuLieuForm) {
  const kq = kiemTraForm(FORM_HO_SO_BCKTKT, d)
  return dieuKienXuatBcktkt('06', d, kq.loi, kq.canhBao)
}

test('BCKTKT: hồ sơ đủ thì được xuất Mẫu 06, không lỗi', () => {
  const kq = kiemTraForm(FORM_HO_SO_BCKTKT, DU)
  assert.deepEqual(kq.loi.map((l) => l.noiDung), [])
  assert.deepEqual(xuat(DU), [])
})

test('Thẩm quyền: chỉ khi UBND tỉnh quyết định đầu tư VÀ có văn bản giao Sở chủ trì', () => {
  assert.equal(xacDinhThamQuyenBcktkt(DU).coQuan, 'so_duoc_giao')
  assert.equal(xacDinhThamQuyenBcktkt({ ...DU, vanBanGiaoChuTri: '' }).coQuan, 'chua_du_thong_tin')
  assert.equal(xacDinhThamQuyenBcktkt({ ...DU, capQuyetDinhDauTu: 'ubnd_xa' }).coQuan, 'khong_phai_so')
  assert.equal(xacDinhThamQuyenBcktkt({ ...DU, loaiDuAn: 'ppp' }).coQuan, 'khong_phai_so')
  assert.equal(xacDinhThamQuyenBcktkt({ ...DU, loaiDuAn: 'kinh_doanh' }).coQuan, 'khong_phai_so')
  assert.equal(xacDinhThamQuyenBcktkt({ ...DU, loaiDuAn: 'von_nsnn_khac' }).coQuan, 'so_duoc_giao')
  assert.ok(xuat({ ...DU, capQuyetDinhDauTu: 'ubnd_xa' }).some((s) => s.startsWith('Thẩm quyền')))
})

test('Diện BCKTKT điểm b: ngưỡng 40 tỷ không gồm bồi thường, GPMB, tiền SDĐ', () => {
  assert.equal(xetDienBcktkt(DU).hopLe, true)
  assert.equal(xetDienBcktkt({ ...DU, tongMucKhongGpmb: 40 * TY }).hopLe, true) // "không quá" = được bằng
  assert.equal(xetDienBcktkt({ ...DU, tongMucKhongGpmb: 40 * TY + 1, tongMucDauTu: 50 * TY }).hopLe, false)
  assert.equal(xetDienBcktkt({ ...DU, tongMucKhongGpmb: undefined }).hopLe, null)
  // Không gồm GPMB lớn hơn tổng mức → lỗi số liệu
  assert.ok(kiemTraForm(FORM_HO_SO_BCKTKT, { ...DU, tongMucKhongGpmb: 15 * TY }).loi.some((l) => l.ma === 'so_lieu_gpmb'))
})

test('Diện BCKTKT điểm c: sửa chữa bảo trì chỉ nhóm C', () => {
  assert.equal(xetDienBcktkt({ ...DU, truongHopBcktkt: ['sua_chua_bao_tri'], nhomDuAn: 'C' }).hopLe, true)
  assert.equal(xetDienBcktkt({ ...DU, truongHopBcktkt: ['sua_chua_bao_tri'], nhomDuAn: 'B' }).hopLe, false)
})

test('Diện BCKTKT điểm đ: chi phí xây dựng dưới 10% TMĐT và không quá 20 tỷ; loại trừ PPP, nhóm A', () => {
  const ms = { ...DU, truongHopBcktkt: ['mua_sam'], tongMucDauTu: 100 * TY }
  assert.equal(xetDienBcktkt({ ...ms, chiPhiXayDung: 9 * TY }).hopLe, true)
  assert.equal(xetDienBcktkt({ ...ms, chiPhiXayDung: 10 * TY }).hopLe, false) // "dưới 10%" — bằng là không đạt
  assert.equal(xetDienBcktkt({ ...ms, tongMucDauTu: 300 * TY, chiPhiXayDung: 21 * TY }).hopLe, false)
  assert.equal(xetDienBcktkt({ ...ms, chiPhiXayDung: 5 * TY, nhomDuAn: 'A' }).hopLe, false)
  assert.equal(xetDienBcktkt({ ...ms, chiPhiXayDung: undefined }).hopLe, null)
})

test('Đ28 k3 c: dự án thành phần độc lập không được lập BCKTKT', () => {
  const r = xetDienBcktkt({ ...DU, phamViTrinh: 'thanh_phan_doc_lap' })
  assert.equal(r.hopLe, false)
  assert.match(r.canCu, /Điều 28 khoản 3 điểm c/)
  assert.ok(xuat({ ...DU, phamViTrinh: 'thanh_phan_doc_lap', congTrinhTrinh: 'x' }).some((s) => s.startsWith('Diện lập BCKTKT')))
})

test('Kết luận: thiếu đánh giá mục IV bắt buộc thì chặn; IV.1 chỉ bắt buộc khi có chủ trương; IV.9 khi có công nghệ', () => {
  assert.deepEqual(mucThieuDanhGia(DU), [])
  assert.deepEqual(mucThieuDanhGia({ ...DU, kq06_khac: '' }), ['kq06_khac'])
  assert.deepEqual(mucThieuDanhGia({ ...DU, hs_chuTruong: false, kq06_chuTruong: '' }), [])
  assert.deepEqual(mucThieuDanhGia({ ...DU, thietKeCongNghe: 'co' }), ['kq06_congNghe'])
  assert.ok(xuat({ ...DU, kq06_moiTruong: '' }).length > 0)
})

test('Hồ sơ thiếu chặn xuất; cải tạo giữ nguyên quy mô thì không đòi quy hoạch (Đ26 k2)', () => {
  assert.ok(xuat({ ...DU, hs_tkbvtc: false }).some((s) => /thiết kế bản vẽ thi công/.test(s)))
  assert.deepEqual(xuat({ ...DU, hs_quyHoach: false, laCaiTaoGiuNguyen: true }), [])
  assert.ok(xuat({ ...DU, thuocDienThamTra: 'co', nhaThauThamTra: 'Công ty TT Z', mstNhaThauThamTra: '3200111222' }).some((s) => /thẩm tra/.test(s)))
})

test('Ngày, dừng thẩm định, chờ bổ sung đều chặn xuất', () => {
  assert.ok(xuat({ ...DU, ngayTiepNhan: '2026-11-10' }).some((s) => /không thể trước/.test(s)))
  assert.ok(xuat({ ...DU, dungThamDinh: true }).length > 0)
  assert.ok(xuat({ ...DU, ngayYeuCauBoSung: '2026-11-20', noiDungBoSung: 'Bổ sung khảo sát' }).some((s) => /bổ sung/.test(s)))
})

test('Hạn theo quy trình UBND tỉnh: cảnh báo khi thông báo muộn, không tự tính hạn', () => {
  const kq = kiemTraForm(FORM_HO_SO_BCKTKT, { ...DU, hanTheoQuyTrinh: '2026-11-25' })
  assert.ok(kq.canhBao.some((c) => c.ma === 'qua_han_thong_bao'))
  assert.ok(kiemTraForm(FORM_HO_SO_BCKTKT, DU).thongTin.some((c) => c.ma === 'chua_co_han'))
})

async function chu(buf: Buffer): Promise<string> {
  const z = await JSZip.loadAsync(buf)
  return (await z.file('word/document.xml')!.async('string')).replace(/<[^>]+>/g, '')
}

test('Mẫu 06: câu chữ mẫu gốc, căn cứ, văn bản giao, 12 nội dung mục IV', async () => {
  const t = await chu(await xuatMauBcktkt('06', { ...DU, kienNghi: 'Hoàn thiện hồ sơ trước khi trình phê duyệt' }))
  assert.match(t, /Kính gửi: Ban QLDA ĐTXD tỉnh\./)
  assert.match(t, /đã nhận Văn bản số 45\/BQLDA-KT ngày 16 tháng 11 năm 2026 của Ban QLDA ĐTXD tỉnh đề nghị thẩm định Báo cáo kinh tế - kỹ thuật Cải tạo Trường THCS A/)
  assert.match(t, /Căn cứ Luật Xây dựng ngày 10 tháng 12 năm 2025;/)
  assert.match(t, /Nghị định số 217\/2026\/NĐ-CP ngày 19 tháng 6 năm 2026/)
  assert.match(t, /Căn cứ Văn bản số 100\/UBND-KT ngày 01\/11\/2026 của UBND tỉnh giao Sở Xây dựng chủ trì thẩm định;/)
  assert.match(t, /11\. Nhà thầu tư vấn lập Báo cáo kinh tế - kỹ thuật, thiết kế bản vẽ thi công: Công ty TV X \(mã số doanh nghiệp: 3200123456\)/)
  assert.match(t, /13\. Nhà thầu thẩm tra thiết kế \(nếu có\): Không có/)
  assert.match(t, /IV\. KẾT QUẢ THẨM ĐỊNH/)
  assert.match(t, /12\. Các nội dung khác theo quy định của pháp luật có liên quan và yêu cầu của người quyết định đầu tư:/)
  assert.match(t, /9\. .*dự án không có thiết kế công nghệ\./)
  assert.match(t, /Báo cáo kinh tế - kỹ thuật Cải tạo Trường THCS A đủ điều kiện để tổng hợp, trình phê duyệt/)
  assert.match(t, /Hoàn thiện hồ sơ trước khi trình phê duyệt/)
  assert.doesNotMatch(t, /Báo cáo nghiên cứu khả thi/)
})

test('Mẫu 06: trường bị ẩn không lọt vào văn bản; công nghệ để trống không tự khẳng định "không có"', async () => {
  const t = await chu(await xuatMauBcktkt('06', { ...DU, thietKeCongNghe: undefined, tongMucKhongGpmb: 12 * TY, congTrinhTrinh: 'BÍ_MẬT_ẨN' }))
  assert.doesNotMatch(t, /BÍ_MẬT_ẨN/) // phạm vi toàn bộ → trường công trình trình thẩm định ẩn
  assert.doesNotMatch(t, /không có thiết kế công nghệ/)
})

// ── Ca kiểm cho các phát hiện Codex 24/11/2026 ──

test('Codex #3: chọn nhiều điểm — tôn giáo trên 40 tỷ vẫn thuộc điểm a; không đạt điểm b không tự kết luận phải lập BCNCKT', () => {
  const tg = { ...DU, truongHopBcktkt: ['ton_giao', 'duoi_40_ty'], tongMucKhongGpmb: 60 * TY, tongMucDauTu: 70 * TY }
  assert.equal(xetDienBcktkt(tg).hopLe, true)
  const chiB = xetDienBcktkt({ ...tg, truongHopBcktkt: ['duoi_40_ty'] })
  assert.equal(chiB.hopLe, false)
  assert.match(chiB.noiDung, /không thuộc điểm b\./)
  assert.match(chiB.noiDung, /Nếu dự án không thuộc điểm nào khác/)
  // sửa chữa không đạt điểm c (nhóm B) nhưng vẫn đạt điểm b
  assert.equal(xetDienBcktkt({ ...DU, truongHopBcktkt: ['sua_chua_bao_tri', 'duoi_40_ty'], nhomDuAn: 'B' }).hopLe, true)
})

test('Codex #5: bảo trì trên thiết kế hiện hữu → không phải lập dự án (Đ27 k4); ô ẩn khi bỏ chọn điểm c thì không chặn', () => {
  const bt = { ...DU, truongHopBcktkt: ['sua_chua_bao_tri'], baoTriKhongLapDuAn: true }
  const r = xetDienBcktkt(bt)
  assert.equal(r.hopLe, false)
  assert.match(r.canCu, /Điều 27 khoản 4/)
  assert.equal(xetDienBcktkt({ ...bt, truongHopBcktkt: ['duoi_40_ty'] }).hopLe, true)
})

test('Codex #1: phải xác nhận đã đối chiếu văn bản giao; cảnh báo khi người QĐĐT không phải UBND tỉnh', () => {
  assert.equal(xacDinhThamQuyenBcktkt({ ...DU, daDoiChieuVanBanGiao: false }).coQuan, 'chua_du_thong_tin')
  assert.ok(xuat({ ...DU, daDoiChieuVanBanGiao: false }).some((s) => s.startsWith('Thẩm quyền')))
  assert.ok(kiemTraForm(FORM_HO_SO_BCKTKT, { ...DU, nguoiQuyetDinhDauTu: 'Công ty CP ABC' }).canhBao.some((c) => c.ma === 'nguoi_qddt_khop'))
  assert.ok(!kiemTraForm(FORM_HO_SO_BCKTKT, { ...DU, nguoiQuyetDinhDauTu: 'Chủ tịch Ủy ban nhân dân tỉnh Quảng Trị' }).canhBao.some((c) => c.ma === 'nguoi_qddt_khop'))
})

test('Codex #2: thiếu nguồn kết quả IV.8 hoặc thiếu văn bản của chủ đầu tư thì chặn xuất', () => {
  assert.ok(xuat({ ...DU, nguonKqAnToan: undefined }).some((s) => /nguồn kết quả/.test(s)))
  assert.ok(xuat({ ...DU, vanBanKqChuDauTu: '' }).some((s) => /văn bản kết quả thẩm định của chủ đầu tư/.test(s)))
  assert.ok(xuat({ ...DU, nguonKqAnToan: 'khac' }).some((s) => /căn cứ của trường hợp khác/.test(s)))
  assert.deepEqual(xuat({ ...DU, nguonKqAnToan: 'khac', canCuKqAnToanKhac: 'Văn bản giao số 100/UBND-KT' }), [])
})

test('Codex #4: hồ sơ thiếu vẫn cho thông báo "chưa đủ điều kiện"; kết luận "đủ" thì chặn', () => {
  const thieu = { ...DU, hs_khaoSat: false, yeuCauHoanThien: 'Bổ sung hồ sơ khảo sát' }
  assert.ok(xuat({ ...thieu, ketLuan: 'du' }).some((s) => /Hồ sơ còn thiếu/.test(s)))
  assert.deepEqual(xuat({ ...thieu, ketLuan: 'chua_du' }), [])
})

test('Codex #11: ngày ngược thứ tự là lỗi nghiệp vụ (mã thu_tu_ngay), không trùng mã lỗi định dạng ngay:', () => {
  const kq = kiemTraForm(FORM_HO_SO_BCKTKT, { ...DU, ngayTiepNhan: '2026-11-10' })
  const l = kq.loi.find((x) => x.truong === 'ngayTiepNhan')
  assert.ok(l)
  assert.ok(l.ma.startsWith('thu_tu_ngay:'))
  assert.ok(!kq.loi.some((x) => /^ngay:/.test(x.ma)))
})

test('Codex #8 + #2: Mẫu 06 chưa có ngày thì để trống; IV.8 nêu nguồn kết quả của chủ đầu tư', async () => {
  const t = await chu(await xuatMauBcktkt('06', { ...DU, ngayThongBao: '' }))
  assert.match(t, /ngày … tháng … năm …/)
  assert.match(t, /Theo kết quả thẩm định của chủ đầu tư tại Báo cáo số 5\/BQLDA ngày 20\/11\/2026 \(điểm b khoản 7 Điều 31/)
})
