import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { LichNghi } from '../form-thong-minh/ngay-lam-viec'
import {
  TONG_GIO_HOC, TONG_GIO_TOI_THIEU, KHUNG_CHUONG_TRINH,
  kiemTraThongBaoKeHoach, kiemTraNhanDanhSach, duDieuKienKiemTra, diemHopLe, datYeuCau,
  ngaySomNhatKiemTraLai, duocKiemTraLai, giaTriDen, hanLuuTru, conTrongHanLuuTru, tinhTrangGcn,
  taoSoGcn, phanTichSoGcn, soGcnTiepTheo, cheSoDinhDanh, lapNoiDungDinhChinh, giaTriDenCapLai, type NhanThan,
} from './tap-huan'

const LICH_TRONG: LichNghi = { ngayNghi: [], namDaKhai: [2026, 2027] }

test('khung chương trình Đ12 k2 NĐ 158: 4 bài 22 giờ + 2 giờ kiểm tra = 24 giờ', () => {
  assert.equal(KHUNG_CHUONG_TRINH.length, 4)
  assert.equal(TONG_GIO_HOC, 22)
  assert.equal(TONG_GIO_TOI_THIEU, 24)
})

test('thông báo kế hoạch tối thiểu trước 30 ngày (ngày lịch)', () => {
  assert.deepEqual(kiemTraThongBaoKeHoach('2027-02-01', '2027-01-02'), { han: '2027-01-02', dungHan: true })
  assert.equal(kiemTraThongBaoKeHoach('2027-02-01', '2027-01-03')?.dungHan, false)
  assert.equal(kiemTraThongBaoKeHoach('2027-02-30', '2027-01-03'), null)
  assert.equal(kiemTraThongBaoKeHoach('2027-02-01', 'sai'), null)
})

test('đơn vị KDVT gửi danh sách trước 20 ngày', () => {
  assert.deepEqual(kiemTraNhanDanhSach('2027-02-01', '2027-01-12'), { han: '2027-01-12', dungHan: true })
  assert.equal(kiemTraNhanDanhSach('2027-02-01', '2027-01-13')?.dungHan, false)
})

test('phải dự đủ giờ học mới được kiểm tra', () => {
  assert.equal(duDieuKienKiemTra(22), true)
  assert.equal(duDieuKienKiemTra(21.5), false)
  assert.equal(duDieuKienKiemTra(Number.NaN), false)
  assert.equal(duDieuKienKiemTra(24, 24), true)
  assert.equal(duDieuKienKiemTra(24, 0), false)
})

test('điểm thang 10, từ 5 là đạt; điểm sai không suy ra kết quả', () => {
  assert.equal(datYeuCau(5), true)
  assert.equal(datYeuCau(10), true)
  assert.equal(datYeuCau(4.99), false)
  assert.equal(datYeuCau(0), false)
  assert.equal(datYeuCau(10.5), null)
  assert.equal(datYeuCau(-1), null)
  assert.equal(datYeuCau(Number.NaN), null)
  assert.equal(diemHopLe(7.125), false) // quá 2 chữ số thập phân
  assert.equal(diemHopLe(4.75), true)
})

test('kiểm tra lại: sau trọn 05 ngày làm việc kể từ ngày kết thúc đợt', () => {
  // 19/11/2026 thứ Năm; ngày làm việc thứ 5 sau đó là 26/11 → sớm nhất 27/11
  assert.deepEqual(ngaySomNhatKiemTraLai('2026-11-19', LICH_TRONG), { ngay: '2026-11-27', thieuLichNghi: false })
  assert.deepEqual(duocKiemTraLai('2026-11-19', '2026-11-26', LICH_TRONG), { duoc: false, thieuLichNghi: false })
  assert.deepEqual(duocKiemTraLai('2026-11-19', '2026-11-27', LICH_TRONG), { duoc: true, thieuLichNghi: false })
  // thiếu lịch nghỉ của năm → vẫn báo kèm cờ, bên gọi phải cảnh báo (Codex #11)
  assert.deepEqual(duocKiemTraLai('2028-01-03', '2028-01-11', { ngayNghi: [], namDaKhai: [2027] }), { duoc: true, thieuLichNghi: true })
  // ngày nghỉ lễ đẩy lùi
  const lich: LichNghi = { ngayNghi: ['2026-11-20'], namDaKhai: [2026] }
  assert.equal(ngaySomNhatKiemTraLai('2026-11-19', lich)?.ngay, '2026-11-28')
  // thiếu lịch nghỉ năm sau → cảnh báo
  assert.equal(ngaySomNhatKiemTraLai('2027-12-28', { ngayNghi: [], namDaKhai: [2027] })?.thieuLichNghi, true)
  assert.equal(duocKiemTraLai('2026-11-19', 'sai', LICH_TRONG), null)
})

test('GCN có giá trị đến = ngày cấp + 05 năm − 01 ngày', () => {
  assert.equal(giaTriDen('2026-12-15'), '2031-12-14')
  assert.equal(giaTriDen('2027-01-01'), '2031-12-31')
  assert.equal(giaTriDen('2028-02-29'), '2033-02-28')
  assert.equal(giaTriDen('2031-03-01'), '2036-02-29') // 2036 nhuận
  assert.equal(giaTriDen('2026-02-30'), null)
})

test('lưu trữ hồ sơ 05 năm tính từ ngày kết thúc', () => {
  assert.equal(hanLuuTru('2026-12-20'), '2031-12-20')
  assert.equal(conTrongHanLuuTru('2026-12-20', '2031-12-19'), true)
  assert.equal(conTrongHanLuuTru('2026-12-20', '2031-12-20'), false)
  // kết thúc 29/02 → hạn 01/03 năm thứ 5 (khớp trigger 060, Codex #12)
  assert.equal(hanLuuTru('2028-02-29'), '2033-03-01')
  assert.equal(conTrongHanLuuTru('2028-02-29', '2033-02-28'), true)
})

test('tình trạng GCN để nhắc tập huấn định kỳ', () => {
  assert.equal(tinhTrangGcn('2031-12-14', '2031-12-15'), 'het_gia_tri')
  assert.equal(tinhTrangGcn('2031-12-14', '2031-12-14'), 'sap_het')
  assert.equal(tinhTrangGcn('2031-12-14', '2031-09-15'), 'sap_het')
  assert.equal(tinhTrangGcn('2031-12-14', '2031-09-14'), 'con_gia_tri')
  assert.equal(tinhTrangGcn('2031-12-14', '2031-09-14', -1), null)
})

test('ngày có khoảng trắng được chuẩn hoá trước khi so sánh (Codex #14)', () => {
  assert.equal(kiemTraThongBaoKeHoach('2027-02-01', ' 2027-01-03')?.dungHan, false)
  assert.equal(kiemTraThongBaoKeHoach('2027-02-01', '2027-01-02 ')?.dungHan, true)
  assert.equal(kiemTraNhanDanhSach('2027-02-01', '2027-01-12 ')?.dungHan, true)
  assert.equal(duocKiemTraLai('2026-11-19', ' 2026-11-26', LICH_TRONG)?.duoc, false)
  assert.equal(conTrongHanLuuTru('2026-12-20', '2031-12-20 '), false)
  assert.equal(tinhTrangGcn('2031-12-14 ', ' 2031-12-14'), 'sap_het')
})

test('số GCN đề xuất <stt>/<năm>/GCNTH-SXD', () => {
  assert.equal(taoSoGcn(1, 2026), '0001/2026/GCNTH-SXD')
  assert.equal(taoSoGcn(9999, 2027), '9999/2027/GCNTH-SXD')
  assert.equal(taoSoGcn(0, 2026), null)
  assert.equal(taoSoGcn(10000, 2026), null)
  assert.equal(taoSoGcn(1, 2025), null)
  assert.deepEqual(phanTichSoGcn(' 0042/2026/GCNTH-SXD '), { soThuTu: 42, namCap: 2026 })
  assert.equal(phanTichSoGcn('0000/2026/GCNTH-SXD'), null)
  assert.equal(phanTichSoGcn('42/2026/GCNTH-SXD'), null)
  // năm ngoài miền, như taoSoGcn (Codex vòng 2 #11)
  assert.equal(phanTichSoGcn('0001/2025/GCNTH-SXD'), null)
  assert.equal(phanTichSoGcn('0001/0000/GCNTH-SXD'), null)
})

test('che số định danh, chỉ để 4 số cuối (số giả, không phải CCCD thật)', () => {
  assert.equal(cheSoDinhDanh('000000001234'), '********1234')
  assert.equal(cheSoDinhDanh('0000 0000 1234'), '********1234')
  assert.equal(cheSoDinhDanh('123'), '***')
  assert.equal(cheSoDinhDanh(null), '')
})

test('đính chính: chỉ 4 trường nhân thân, chuẩn hoá, chỉ gửi trường thực sự đổi (số giả)', () => {
  const ht: NhanThan = { hoTen: 'Người Thử', ngaySinh: '1990-01-01', diaChiThuongTru: 'Xã thử', soDinhDanh: '000000000001' }
  assert.deepEqual(lapNoiDungDinhChinh(ht, { hoTen: ' Người Thử Đúng ', ngaySinh: '1990-01-01' }),
    { ok: true, thayDoi: { hoTen: 'Người Thử Đúng' } })
  assert.deepEqual(lapNoiDungDinhChinh(ht, { ngaySinh: ' 1990-01-02', soDinhDanh: '0000 0000 0002' }),
    { ok: true, thayDoi: { ngaySinh: '1990-01-02', soDinhDanh: '000000000002' } })
  const r1 = lapNoiDungDinhChinh(ht, { diem: '9', soGioDu: '24' })
  assert.equal(r1.ok, false)
  assert.equal(r1.ok ? 0 : r1.loi.length, 2)
  assert.equal(lapNoiDungDinhChinh(ht, { ngaySinh: '1990-02-30' }).ok, false)
  assert.equal(lapNoiDungDinhChinh(ht, { soDinhDanh: '1234' }).ok, false)
  assert.equal(lapNoiDungDinhChinh(ht, { hoTen: '   ' }).ok, false)
  assert.equal(lapNoiDungDinhChinh(ht, { hoTen: null }).ok, false)
  assert.deepEqual(lapNoiDungDinhChinh(ht, { hoTen: 'Người Thử' }), { ok: false, loi: ['Nội dung đính chính không khác thông tin hiện có'] })
  // học viên còn thiếu ngày sinh: điền qua đính chính được
  assert.deepEqual(lapNoiDungDinhChinh({ ...ht, ngaySinh: null }, { ngaySinh: '1990-01-01' }), { ok: true, thayDoi: { ngaySinh: '1990-01-01' } })
})

test('GCN cấp lại giữ giá trị đến của GCN gốc', () => {
  assert.equal(giaTriDenCapLai({ giaTriDen: '2031-12-07' }), '2031-12-07')
  assert.equal(giaTriDenCapLai({ giaTriDen: 'sai' }), null)
})

test('số GCN tiếp theo: lớn nhất cùng năm + 1, đếm lại mỗi năm, không dùng lại số', () => {
  assert.equal(soGcnTiepTheo([], 2026), '0001/2026/GCNTH-SXD')
  assert.equal(soGcnTiepTheo(['0001/2026/GCNTH-SXD', '0007/2026/GCNTH-SXD', '0003/2026/GCNTH-SXD'], 2026), '0008/2026/GCNTH-SXD')
  assert.equal(soGcnTiepTheo(['0042/2026/GCNTH-SXD'], 2027), '0001/2027/GCNTH-SXD')
  assert.equal(soGcnTiepTheo(['rác', '0000/2026/GCNTH-SXD', '0002/2026/GCN-SXD'], 2026), '0001/2026/GCNTH-SXD')
  assert.equal(soGcnTiepTheo(['9999/2026/GCNTH-SXD'], 2026), null)
  assert.equal(soGcnTiepTheo([], 2025), null)
})
