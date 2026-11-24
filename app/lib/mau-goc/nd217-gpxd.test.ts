import { test } from 'node:test'
import assert from 'node:assert/strict'
import JSZip from 'jszip'
import { kiemTraForm, type DuLieuForm } from '../form-thong-minh/kiem-tra'
import type { LichNghi } from '../form-thong-minh/ngay-lam-viec'
import { FORM_HO_SO_GPXD, xacDinhThamQuyenGp, tinhMocGp, dieuKienXuatGpxd, dieuKienChuaDat, trangThaiGpxd, mauCuaHoSo, type MauXuatGpxd } from './nd217-gpxd'
import { xuatMauGpxd } from './nd217-gpxd-docx'

const LICH_TRONG: LichNghi = { ngayNghi: [], namDaKhai: [2026, 2027] }

// Hồ sơ đủ điều kiện cấp phép (dữ liệu giả, không có số định danh cá nhân).
const DU: DuLieuForm = {
  tenCongTrinh: 'Khách sạn mẫu 9 tầng', loaiChuDauTu: 'to_chuc', chuDauTu: 'Công ty CP Mẫu', maSoDoanhNghiep: '3200123456',
  diaChiChuDauTu: 'Số 1 đường A, phường B, tỉnh Quảng Trị', ngayDon: '2026-11-16', ngayTiepNhan: '2026-11-17', hinhThucNop: 'truc_tuyen',
  loaiCapPhep: 'moi', loaiCongTrinhGp: 'khong_theo_tuyen', nhomDacThu: 'thong_thuong', loaiCongTrinh: 'Công trình dân dụng - khách sạn', capCongTrinh: 'II', capCongTrinhGp: 'II',
  tenHoSoThietKe: 'Hồ sơ TKXD khách sạn mẫu', toChucThietKe: 'Công ty TV X', chuNhiemThietKe: 'Chủ nhiệm A (CCHN mẫu)',
  thuocDienThamTra: 'co', donViThamDinhThamTra: 'Công ty TT Y', chuTriThamTra: 'Chủ trì B (CCHN mẫu)',
  viTriXayDung: 'Lô 5, phường B, tỉnh Quảng Trị', dienTichLoDat: 1500, dienTichXayDung: 800, cotXayDung: '+0,45',
  matDoXayDung: '53%', heSoSuDungDat: '4,8', chiGioiDuongDo: 'Theo bản vẽ', chiGioiXayDung: 'Lùi 6 m',
  laDangNha: true, dienTichTang1: 800, tongDienTichSan: 7200, chieuCao: 36, soTang: '9 tầng nổi, 1 tầng hầm', thoiGianHoanThanh: 24,
  hs_don: true, giayToDat: 'k1', soGiayToDat: 'GCN số mẫu', hs_datDai: true, hs_qdPheDuyetDuAn: true, hs_baoCaoThamTra: true,
  yeuCauPccc: true, hs_pccc: true, hs_banVe: true, hs_chuKySo: true,
  ngayHoSoHopLe: '2026-11-17', loaiQuyHoach: 'i',
  dk_datDai: true, dk_quyHoach: true, dk_anToan: true, dk_thietKe: true, dk_doiChieuBanVe: true, dk_pccc: true, dk_thamTra: true,
  ketQua: 'cap', soGiayPhep: '12', ngayKetQua: '2026-11-27',
}

function xuat(d: DuLieuForm, mau: MauXuatGpxd = 'pl2-03') {
  const kq = kiemTraForm(FORM_HO_SO_GPXD, d)
  return dieuKienXuatGpxd(mau, d, kq.loi, kq.canhBao)
}

test('GPXD: hồ sơ đủ thì không lỗi, được xuất Mẫu 03 PL II, trạng thái hoàn thành', () => {
  assert.deepEqual(kiemTraForm(FORM_HO_SO_GPXD, DU).loi.map((l) => l.noiDung), [])
  assert.deepEqual(xuat(DU), [])
  assert.equal(trangThaiGpxd(DU), 'HOAN_THANH')
  assert.equal(trangThaiGpxd({ ...DU, ketQua: 'khong_cap', lyDoKhongCap: 'x' }), 'HUY')
})

test('Thẩm quyền Đ53: cấp III/IV và nhà ở riêng lẻ hộ gia đình → UBND xã; trong khu → BQL; còn lại → Sở', () => {
  assert.equal(xacDinhThamQuyenGp(DU).coQuan, 'so_xay_dung')
  assert.equal(xacDinhThamQuyenGp({ ...DU, capCongTrinh: 'III' }).coQuan, 'ubnd_xa')
  assert.equal(xacDinhThamQuyenGp({ ...DU, capCongTrinh: 'IV' }).coQuan, 'ubnd_xa')
  assert.equal(xacDinhThamQuyenGp({ ...DU, laNhaORiengLe: true, loaiChuDauTu: 'ca_nhan' }).coQuan, 'ubnd_xa')
  assert.equal(xacDinhThamQuyenGp({ ...DU, laNhaORiengLe: true }).coQuan, 'so_xay_dung') // nhà ở riêng lẻ của tổ chức, cấp II
  assert.equal(xacDinhThamQuyenGp({ ...DU, trongKhuKinhTe: true }).coQuan, 'bql_khu')
  assert.equal(xacDinhThamQuyenGp({ ...DU, capCongTrinh: 'dac_biet' }).coQuan, 'so_xay_dung')
  assert.ok(xuat({ ...DU, capCongTrinh: 'III' }).some((s) => s.startsWith('Thẩm quyền')))
})

test('Luật Đ43 k2: công trình được miễn GPXD (vd dự án đã được CQCM thẩm định BCNCKT) → không cấp, nêu thông báo khởi công', () => {
  const r = xacDinhThamQuyenGp({ ...DU, mienGiayPhep: ['e'] })
  assert.equal(r.coQuan, 'mien')
  assert.match(r.noiDung, /thông báo khởi công/)
  assert.ok(xuat({ ...DU, mienGiayPhep: ['e'] }).length > 0)
})

test('Thời hạn Đ54: 05 ngày làm việc thẩm định, 10 ngày làm việc cấp; nhà ở riêng lẻ 03/07; bổ sung 02 ngày', () => {
  // 17/11/2026 là thứ Ba
  const m = tinhMocGp(DU, LICH_TRONG).moc
  assert.equal(m.find((x) => x.ma === 'han_tham_dinh')?.ngay, '2026-11-24')
  assert.equal(m.find((x) => x.ma === 'han_cap')?.ngay, '2026-12-01')
  const nhaO = tinhMocGp({ ...DU, laNhaORiengLe: true }, LICH_TRONG).moc
  assert.equal(nhaO.find((x) => x.ma === 'han_tham_dinh')?.ngay, '2026-11-20')
  assert.equal(nhaO.find((x) => x.ma === 'han_cap')?.ngay, '2026-11-26')
  const bs = tinhMocGp({ ...DU, ngayThongBaoBoSung: '2026-11-20', ngayCdtNhanThongBao: '2026-11-20' }, LICH_TRONG).moc
  assert.equal(bs.find((x) => x.ma === 'han_bo_sung')?.ngay, '2026-11-24')
})

test('Cấp phép khi chưa xác nhận đủ điều kiện Đ50/Đ54 k6 → lỗi, chặn xuất; PCCC, thẩm tra chỉ đòi khi áp dụng', () => {
  assert.deepEqual(dieuKienChuaDat({ ...DU, dk_quyHoach: false }), ['phù hợp quy hoạch'])
  assert.deepEqual(dieuKienChuaDat({ ...DU, yeuCauPccc: false, dk_pccc: false, thuocDienThamTra: 'khong', dk_thamTra: false }), [])
  assert.ok(xuat({ ...DU, dk_anToan: false }).some((s) => /Chưa xác nhận đủ điều kiện/.test(s)))
})

test('Đang chờ bổ sung hoặc bổ sung không đạt thì không được cấp', () => {
  assert.ok(xuat({ ...DU, ngayThongBaoBoSung: '2026-11-20', noiDungBoSung: 'Thiếu bản vẽ móng' }).some((s) => /chờ hồ sơ bổ sung/.test(s)))
  const kd = { ...DU, ngayThongBaoBoSung: '2026-11-20', noiDungBoSung: 'x', ngayNhanBoSung: '2026-11-23', boSungKhongDat: true }
  assert.ok(xuat(kd).some((s) => /không đáp ứng/.test(s)))
  assert.ok(kiemTraForm(FORM_HO_SO_GPXD, { ...kd, ketQua: undefined }).canhBao.some((c) => c.ma === 'phai_bao_khong_cap'))
})

test('Hồ sơ Đ57: thiếu tài liệu chặn xuất; giấy tờ đất có trên CSDL quốc gia thì không đòi nộp (Đ56 k2); tôn giáo đòi văn bản chấp thuận', () => {
  assert.ok(xuat({ ...DU, hs_banVe: false }).some((s) => /bộ bản vẽ/.test(s)))
  assert.deepEqual(xuat({ ...DU, hs_datDai: false, datTrenCsdlQg: true }), [])
  assert.ok(xuat({ ...DU, nhomDacThu: 'ton_giao' }).some((s) => /tín ngưỡng, tôn giáo/.test(s)))
  assert.deepEqual(xuat({ ...DU, nhomDacThu: 'ton_giao', hs_tonGiao: true }), [])
})

test('Ngày ngược thứ tự là lỗi nghiệp vụ (mã thu_tu_ngay), không trùng mã lỗi định dạng; nộp trực tiếp phải ghi sự cố', () => {
  const kq = kiemTraForm(FORM_HO_SO_GPXD, { ...DU, ngayTiepNhan: '2026-11-10' })
  assert.ok(kq.loi.some((l) => l.ma.startsWith('thu_tu_ngay:')))
  assert.ok(!kq.loi.some((l) => /^ngay:/.test(l.ma)))
  assert.ok(kiemTraForm(FORM_HO_SO_GPXD, { ...DU, hinhThucNop: 'truc_tiep' }).loi.some((l) => l.truong === 'lyDoKhongTrucTuyen'))
})

async function chu(buf: Buffer): Promise<string> {
  const z = await JSZip.loadAsync(buf)
  return (await z.file('word/document.xml')!.async('string')).replace(/<[^>]+>/g, '')
}

test('Mẫu 03 PL II (không theo tuyến): tiêu đề, số /GPXD, mục 2.1, dạng nhà, hiệu lực 12 tháng, nghĩa vụ chủ đầu tư', async () => {
  const t = await chu(await xuatMauGpxd('pl2-03', DU))
  assert.match(t, /GIẤY PHÉP XÂY DỰNG MỚI/)
  assert.match(t, /Số: 12\/GPXD/)
  assert.match(t, /\(Sử dụng cho công trình: Không theo tuyến\)/)
  assert.match(t, /Quảng Trị, ngày 27 tháng 11 năm 2026/)
  assert.match(t, /1\. Cấp cho: Công ty CP Mẫu; Số định danh cá nhân\/Mã số doanh nghiệp: 3200123456/)
  assert.match(t, /2\.1\. Đối với công trình không theo tuyến/)
  assert.match(t, /\+ Tổng diện tích sàn \(bao gồm cả tầng hầm và tầng lửng\): 7\.200 m2/)
  assert.match(t, /- Chủ trì thẩm tra thiết kế: Chủ trì B/)
  assert.match(t, /4\. Dự kiến thời gian hoàn thành công trình: 24 tháng/)
  assert.match(t, /hiệu lực khởi công xây dựng trong thời hạn 12 tháng/)
  assert.match(t, /CHỦ ĐẦU TƯ PHẢI THỰC HIỆN CÁC NỘI DUNG SAU ĐÂY:/)
  assert.doesNotMatch(t, /2\.3\. Đối với công trình theo tuyến/)
})

test('Mẫu 03 PL II (theo tuyến, chủ đầu tư cá nhân): mục 2.3, không in số định danh, trường ẩn không lọt', async () => {
  const tuyen = { ...DU, loaiCongTrinhGp: 'theo_tuyen', huongTuyen: 'Từ nút A đến nút B', tongChieuDai: '1200', loaiChuDauTu: 'ca_nhan', maSoDoanhNghiep: 'AN_MST', matDoXayDung: 'AN_MATDO', ngayKetQua: '' }
  const t = await chu(await xuatMauGpxd('pl2-03', tuyen))
  assert.match(t, /\(Sử dụng cho công trình: Theo tuyến\)/)
  assert.match(t, /2\.3\. Đối với công trình theo tuyến/)
  assert.match(t, /\+ Hướng tuyến công trình: Từ nút A đến nút B/)
  assert.match(t, /Mã số doanh nghiệp: …………/)
  assert.doesNotMatch(t, /AN_MST|AN_MATDO/)
  assert.match(t, /Quảng Trị, ngày … tháng … năm …/)
})

// ── Ca kiểm cho các phát hiện Codex 24/11/2026 (GPXD) ──

test('Codex #1: trạng thái "Đã cấp" chỉ khi hồ sơ đủ điều kiện; "Không cấp" phải có lý do', () => {
  assert.equal(trangThaiGpxd({ ...DU, dk_anToan: false }), 'DANG_XU_LY')
  assert.equal(trangThaiGpxd({ ...DU, capCongTrinh: 'III', capCongTrinhGp: 'III' }), 'DANG_XU_LY')
  assert.equal(trangThaiGpxd({ ...DU, ketQua: 'khong_cap' }), 'DANG_XU_LY')
})

test('Codex #2: thẩm quyền theo cấp cao nhất của dự án, giấy phép in cấp của công trình xin phép; cấp xin phép không được vượt', async () => {
  const d = { ...DU, capCongTrinh: 'II', capCongTrinhGp: 'III' }
  assert.equal(xacDinhThamQuyenGp(d).coQuan, 'so_xay_dung')
  assert.deepEqual(xuat(d), [])
  const t = await chu(await xuatMauGpxd('pl2-03', d))
  assert.match(t, /- Loại, cấp công trình: Công trình dân dụng - khách sạn, Cấp III/)
  assert.ok(kiemTraForm(FORM_HO_SO_GPXD, { ...DU, capCongTrinh: 'III', capCongTrinhGp: 'II' }).loi.some((l) => l.ma === 'cap_vuot_cao_nhat'))
})

test('Codex #3, #4, #10: theo tuyến có loại, cấp; thiếu số/ngày in DỰ THẢO; phần điều chỉnh có khối ký', async () => {
  const t = await chu(await xuatMauGpxd('pl2-03', { ...DU, loaiCongTrinhGp: 'theo_tuyen', huongTuyen: 'A-B', tongChieuDai: '500', soGiayPhep: '' }))
  assert.match(t, /2\.3\. Đối với công trình theo tuyến[\s\S]*- Loại, cấp công trình:/)
  assert.match(t, /DỰ THẢO/)
  assert.match(t, /ĐIỀU CHỈNH\/GIA HẠN GIẤY PHÉP[\s\S]*CƠ QUAN CẤP GIẤY PHÉP XÂY DỰNG[\s\S]*\(Ký tên, đóng dấu\)/)
  assert.doesNotMatch(await chu(await xuatMauGpxd('pl2-03', DU)), /DỰ THẢO/)
})

test('Codex #5: nhà ở riêng lẻ của tổ chức (Điều 60) chặn xuất', () => {
  assert.ok(xuat({ ...DU, laNhaORiengLe: true }).some((s) => /Nhà ở riêng lẻ/.test(s)))
})

test('Codex #6: miễn phép nêu ngoại lệ không phải thông báo khởi công', () => {
  assert.match(xacDinhThamQuyenGp({ ...DU, mienGiayPhep: ['a'] }).noiDung, /TRỪ công trình bí mật nhà nước/)
})

test('Codex #7: văn bản chấp thuận tuyến không có lối tắt CSDL đất; thẩm tra tự nguyện vẫn phải có báo cáo; đối chiếu bản vẽ có thể không áp dụng khi ghi căn cứ', () => {
  assert.ok(xuat({ ...DU, giayToDat: 'chap_thuan_tuyen', hs_datDai: false, datTrenCsdlQg: true }).some((s) => /giấy tờ về đất đai/.test(s)))
  const tuNguyen = { ...DU, thuocDienThamTra: 'khong_bat_buoc_co_tham_tra', dk_thamTra: false }
  assert.deepEqual(xuat(tuNguyen), [])
  assert.ok(xuat({ ...tuNguyen, hs_baoCaoThamTra: false }).some((s) => /báo cáo kết quả thẩm tra/.test(s)))
  assert.ok(xuat({ ...DU, dk_doiChieuBanVe: false, doiChieuKhongApDung: true }).length > 0) // thiếu căn cứ
  assert.deepEqual(xuat({ ...DU, dk_doiChieuBanVe: false, doiChieuKhongApDung: true, lyDoKhongDoiChieu: 'Chủ đầu tư tự thẩm định, không có hồ sơ CQCM' }), [])
})

test('Codex #8: hạn trả lời ý kiến tính từ ngày cơ quan được hỏi nhận hồ sơ khi đã có', () => {
  const m = tinhMocGp({ ...DU, coLayYKien: true, coQuanLayYKien: 'PC07', ngayGuiLayYKien: '2026-11-18', ngayCoQuanNhanYKien: '2026-11-20' }, LICH_TRONG).moc
  assert.equal(m.find((x) => x.ma === 'han_y_kien')?.ngay, '2026-11-24')
})

// ── Mẫu số 04 PL II: sửa chữa, cải tạo, di dời (Điều 51, 54 khoản 1 điểm b, 61) ──

const SC: DuLieuForm = {
  ...DU, loaiCapPhep: 'cai_tao', giuNguyenQuyMo: true, dk_quyHoach: false, loaiQuyHoach: undefined,
  hienTrang: 'Khách sạn 7 tầng xây năm 2010', loDatSo: '5', htCapCongTrinh: 'II', htDienTichXayDung: 800, htTongDienTichSan: 5600, htChieuCao: 28, htSoTang: '7 tầng nổi',
  noiDungSuaChua: 'Cải tạo mặt đứng, thay hệ thống thang máy', hs_banVeHienTrang: true, hs_anhHienTrang: true,
  nguoiDaiDien: 'Nguyễn Văn Mẫu', chucVuDaiDien: 'Giám đốc', dienThoai: '0233 000 000',
}
const DD: DuLieuForm = {
  ...DU, loaiCapPhep: 'di_doi', hienTrang: 'Nhà kho 1 tầng', htCapCongTrinh: 'II', diaDiemDiDoiDen: 'Lô 9, phường C', quyMoDiDoi: 'Mặt bằng 300 m2, cao 9 m',
  thoiGianDiDoiTu: '2026-12-10', thoiGianDiDoiDen: '2027-01-20', cotNoiDen: '+0,30',
  hs_soHuuCongTrinh: true, hs_banVeHoanCong: true, hs_khaoSatChatLuong: true, hs_phuongAnDiDoi: true, dk_diDoiAnToan: true,
  hs_qdPheDuyetDuAn: false, hs_banVe: false, tenHoSoThietKe: '', chuNhiemThietKe: '',
}

test('Mẫu 04: hồ sơ cải tạo giữ nguyên quy mô không xét quy hoạch (Đ51 k1); hạn cấp 09 ngày làm việc; xuất đúng Mẫu 04', () => {
  assert.equal(mauCuaHoSo(SC), 'pl2-04')
  assert.deepEqual(kiemTraForm(FORM_HO_SO_GPXD, SC).loi.map((l) => l.noiDung), [])
  assert.deepEqual(xuat(SC, 'pl2-04'), [])
  assert.ok(xuat(SC, 'pl2-03').some((s) => /Mẫu số 04/.test(s)))
  assert.ok(xuat(DU, 'pl2-04').some((s) => /Mẫu số 03/.test(s)))
  assert.deepEqual(dieuKienChuaDat({ ...SC, giuNguyenQuyMo: false }), ['phù hợp quy hoạch'])
  // 17/11/2026 + 9 ngày làm việc = 30/11/2026
  assert.equal(tinhMocGp(SC, LICH_TRONG).moc.find((x) => x.ma === 'han_cap')?.ngay, '2026-11-30')
  assert.equal(trangThaiGpxd(SC), 'HOAN_THANH')
})

test('Mẫu 04: sửa chữa, cải tạo đòi bản vẽ hiện trạng và ảnh chụp (Đ61 k2 b)', () => {
  assert.ok(xuat({ ...SC, hs_anhHienTrang: false }, 'pl2-04').some((s) => /ảnh chụp hiện trạng/.test(s)))
  assert.ok(xuat({ ...SC, noiDungSuaChua: '' }, 'pl2-04').length > 0)
})

test('Mẫu 04 di dời: hồ sơ Đ61 k3, điều kiện Đ51 k2, không đòi bản vẽ thiết kế mới; hạn 10 ngày; ngày di dời đúng thứ tự', () => {
  assert.deepEqual(kiemTraForm(FORM_HO_SO_GPXD, DD).loi.map((l) => l.noiDung), [])
  assert.deepEqual(xuat(DD, 'pl2-04'), [])
  assert.ok(xuat({ ...DD, hs_phuongAnDiDoi: false }, 'pl2-04').some((s) => /phương án di dời/.test(s)))
  assert.ok(xuat({ ...DD, dk_diDoiAnToan: false }, 'pl2-04').some((s) => /di dời bảo đảm an toàn/.test(s)))
  assert.equal(tinhMocGp(DD, LICH_TRONG).moc.find((x) => x.ma === 'han_cap')?.ngay, '2026-12-01')
  assert.ok(kiemTraForm(FORM_HO_SO_GPXD, { ...DD, thoiGianDiDoiDen: '2026-12-01' }).loi.some((l) => l.ma.startsWith('thu_tu_ngay:')))
})

test('Mẫu 04 văn bản (cải tạo): tiêu đề, số /GPCT, hiện trạng, mục 3.1 kèm chi tiết 2.1, mã căn cước để trống', async () => {
  const t = await chu(await xuatMauGpxd('pl2-04', SC))
  assert.match(t, /GIẤY PHÉP SỬA CHỮA, CẢI TẠO, DI DỜI/)
  assert.match(t, /Số: 12\/GPCT/)
  assert.match(t, /- Người đại diện: Nguyễn Văn Mẫu; Chức vụ: Giám đốc; Mã căn cước: …………/)
  assert.match(t, /2\. Hiện trạng công trình: Khách sạn 7 tầng xây năm 2010/)
  assert.match(t, /- Tổng diện tích sàn: 5\.600 m2/)
  assert.match(t, /3\.1\. Được phép sửa chữa, cải tạo công trình với nội dung sau: Cải tạo mặt đứng/)
  assert.match(t, /\+ Tổng diện tích sàn \(bao gồm cả tầng hầm và tầng lửng\): 7\.200 m2/)
  assert.match(t, /6\. Giấy phép này có hiệu lực khởi công xây dựng trong thời hạn 12 tháng/)
  assert.doesNotMatch(t, /3\.2\. Được phép di dời|GIẤY PHÉP XÂY DỰNG MỚI|CHỦ ĐẦU TƯ PHẢI THỰC HIỆN/)
})

test('Mẫu 04 văn bản (di dời): số /GPDD, mục 3.2, thời gian di dời; trường thiết kế bị ẩn không lọt', async () => {
  const t = await chu(await xuatMauGpxd('pl2-04', { ...DD, matDoXayDung: 'AN_MATDO', noiDungSuaChua: 'AN_SUACHUA' }))
  assert.match(t, /Số: 12\/GPDD/)
  assert.match(t, /3\.2\. Được phép di dời công trình:/)
  assert.match(t, /- Tới địa điểm: Lô 9, phường C/)
  assert.match(t, /- Thời gian di dời: Từ ngày 10 tháng 12 năm 2026 đến ngày 20 tháng 1 năm 2027/)
  assert.doesNotMatch(t, /AN_MATDO|AN_SUACHUA|3\.1\. Được phép sửa chữa/)
})

// ── Ca kiểm cho phát hiện Codex 24/11/2026 (Mẫu 04) ──

test('Codex M04 #1: hồ sơ cũ KHÔNG có khoá loaiCapPhep vẫn là cấp mới, xuất Mẫu 03, trạng thái hoàn thành', () => {
  const cu: DuLieuForm = { ...DU }
  delete cu.loaiCapPhep
  assert.ok(!('loaiCapPhep' in cu))
  assert.equal(mauCuaHoSo(cu), 'pl2-03')
  assert.deepEqual(xuat(cu, 'pl2-03'), [])
  assert.equal(trangThaiGpxd(cu), 'HOAN_THANH')
})

test('Codex M04 #2, #5: chuyển sang di dời thì điều kiện PCCC và quy tắc ẩn không còn chặn', () => {
  assert.deepEqual(xuat({ ...DD, yeuCauPccc: true, dk_pccc: false }, 'pl2-04'), [])
  assert.deepEqual(xuat({ ...SC, thoiGianDiDoiTu: '2026-12-10', thoiGianDiDoiDen: '2026-12-01' }, 'pl2-04'), [])
})

test('Codex M04 #3: sửa chữa, di dời không nhận văn bản chấp thuận tuyến / quyết định thu hồi đất thay giấy tờ Điều 55', () => {
  assert.ok(xuat({ ...SC, giayToDat: 'chap_thuan_tuyen' }, 'pl2-04').some((s) => /Điều 55/.test(s)))
  assert.ok(xuat({ ...DD, giayToDat: 'thu_hoi_dat' }, 'pl2-04').some((s) => /nơi công trình di dời đến/.test(s)))
  assert.deepEqual(xuat({ ...DU, giayToDat: 'chap_thuan_tuyen' }), [])
})

test('Codex M04 #4: sửa chữa, cải tạo xác định thẩm quyền theo cấp của chính công trình (Đ53 k4 d)', () => {
  const r = xacDinhThamQuyenGp({ ...SC, capCongTrinh: 'II', capCongTrinhGp: 'III' })
  assert.equal(r.coQuan, 'ubnd_xa')
  assert.equal(xacDinhThamQuyenGp({ ...SC, capCongTrinh: 'III', capCongTrinhGp: 'II' }).coQuan, 'so_xay_dung')
  assert.match(xacDinhThamQuyenGp(SC).canCu, /điểm d/)
})

test('Codex M04 #6: Mẫu 04 in chi tiết diện tích sàn, chiều cao theo tầng', async () => {
  const t = await chu(await xuatMauGpxd('pl2-04', { ...SC, htChiTietSan: 'tầng 1: 800 m2; tầng 2-7: 800 m2/tầng', htChiTietChieuCao: 'tầng 1 cao 4,5 m' }))
  assert.match(t, /- Tổng diện tích sàn: 5\.600 m2 \(tầng 1: 800 m2; tầng 2-7: 800 m2\/tầng\)/)
  assert.match(t, /- Chiều cao công trình: 28 m \(tầng 1 cao 4,5 m\)/)
})
