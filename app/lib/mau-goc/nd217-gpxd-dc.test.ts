import { test } from 'node:test'
import assert from 'node:assert/strict'
import JSZip from 'jszip'
import { kiemTraForm, type DuLieuForm } from '../form-thong-minh/kiem-tra'
import type { LichNghi } from '../form-thong-minh/ngay-lam-viec'
import { FORM_HO_SO_GPXD_DC, xacDinhThamQuyenDc, tinhMocDc, dieuKienXuatDc, trangThaiGpxdDc, congThang, hanKhoiCongHienTai } from './nd217-gpxd-dc'
import { FORM_HO_SO_GPXD } from './nd217-gpxd'
import { xuatMauGpxdDc } from './nd217-gpxd-docx'

const LICH_TRONG: LichNghi = { ngayNghi: [], namDaKhai: [2026, 2027, 2028] }

// Dữ liệu giả — không có số định danh cá nhân.
const CHUNG: DuLieuForm = {
  tenCongTrinh: 'Khách sạn mẫu 9 tầng', loaiChuDauTu: 'to_chuc', chuDauTu: 'Công ty CP Mẫu', maSoDoanhNghiep: '3200123456',
  viTriXayDung: 'Phường B, tỉnh Quảng Trị', loDatSo: '5', ngayDon: '2026-11-16', ngayTiepNhan: '2026-11-17', hinhThucNop: 'truc_tuyen',
  soGpDaCap: '12/GPXD', ngayGpDaCap: '2026-07-20', coQuanCapGp: 'so_xay_dung', hs_don: true, ngayHoSoHopLe: '2026-11-17',
  ketQua: 'chap_thuan', ngayKetQua: '2026-11-24',
}
const DC: DuLieuForm = {
  ...CHUNG, loaiDeNghi: 'dieu_chinh', thayDoi: ['b'], noiDungDieuChinh: 'Tăng số tầng từ 9 lên 10\nĐiều chỉnh giải pháp kết cấu mái', thoiGianHoanThanh: 26,
  hs_gpVaBanVe: true, hs_banVeDieuChinh: true, hs_ketQuaThamDinhDc: true, dk_dcThietKe: true, dk_dcDieuKien: true,
}
const GH: DuLieuForm = { ...CHUNG, loaiDeNghi: 'gia_han', soLanDaGiaHan: '0', lyDoGiaHan: 'Chưa thu xếp xong vốn', thoiGianHoanThanh: 24, hs_banGp: true }
const CL: DuLieuForm = { ...CHUNG, loaiDeNghi: 'cap_lai', lyDoCapLai: 'bi_mat', daCapBanSao: true }

function xuat(d: DuLieuForm) {
  const kq = kiemTraForm(FORM_HO_SO_GPXD_DC, d)
  return dieuKienXuatDc('pl2-dc', d, kq.loi, kq.canhBao)
}

test('Điều chỉnh, gia hạn đủ hồ sơ: không lỗi, xuất được phụ lục, trạng thái hoàn thành', () => {
  for (const d of [DC, GH]) {
    assert.deepEqual(kiemTraForm(FORM_HO_SO_GPXD_DC, d).loi.map((l) => l.noiDung), [])
    assert.deepEqual(xuat(d), [])
    assert.equal(trangThaiGpxdDc(d), 'HOAN_THANH')
  }
})

test('Cấp lại: không lập phụ lục (bản sao giấy phép gốc, Đ64 k1) nhưng vẫn hoàn thành khi hồ sơ đủ; rách nát đòi bản giấy phép', () => {
  assert.ok(xuat(CL).some((s) => /bản sao giấy phép đã cấp/.test(s)))
  assert.equal(trangThaiGpxdDc(CL), 'HOAN_THANH')
  assert.ok(kiemTraForm(FORM_HO_SO_GPXD_DC, { ...CL, lyDoCapLai: 'rach_nat' }).canhBao.some((c) => c.ma === 'ho_so_thieu'))
})

test('Thẩm quyền: cơ quan đã cấp (Đ53 k4 a); giấy phép của UBND cấp huyện cũ → UBND xã (Đ76 k22); điều chỉnh làm công trình thành cấp III → xã (Đ53 k4 d)', () => {
  assert.equal(xacDinhThamQuyenDc(DC).coQuan, 'so_xay_dung')
  const huyen = xacDinhThamQuyenDc({ ...DC, coQuanCapGp: 'ubnd_huyen_cu' })
  assert.equal(huyen.coQuan, 'ubnd_xa')
  assert.match(huyen.canCu, /Điều 76 khoản 22/)
  assert.equal(xacDinhThamQuyenDc({ ...DC, thayDoiCap: true, capSauDieuChinh: 'III' }).coQuan, 'ubnd_xa')
  assert.equal(xacDinhThamQuyenDc({ ...DC, thayDoiCap: true, capSauDieuChinh: 'I' }).coQuan, 'so_xay_dung')
  assert.ok(xuat({ ...DC, coQuanCapGp: 'bql_khu' }).some((s) => s.startsWith('Thẩm quyền')))
})

test('Điều chỉnh: không chọn nội dung a, b, c khoản 1 Điều 63 thì không phải điều chỉnh; thay đổi đất đòi giấy tờ Điều 55; chưa đủ điều kiện thì chặn', () => {
  assert.ok(xuat({ ...DC, thayDoi: [] }).some((s) => /không phải điều chỉnh giấy phép/.test(s)))
  assert.ok(xuat({ ...DC, thayDoiDat: true }).some((s) => /giấy tờ về đất đai|Giấy tờ hợp pháp về đất đai/.test(s)))
  assert.deepEqual(xuat({ ...DC, thayDoiDat: true, giayToDat: 'k1', hs_datDai: true }), [])
  assert.ok(xuat({ ...DC, dk_dcDieuKien: false }).some((s) => /Chưa xác nhận đủ điều kiện điều chỉnh/.test(s)))
})

test('Gia hạn: tối đa 02 lần; chỉ khi chưa khởi công; cảnh báo khi nộp sau ngày hết hiệu lực khởi công', () => {
  assert.ok(xuat({ ...GH, soLanDaGiaHan: '2', ngayGiaHanGanNhat: '2026-08-01' }).some((s) => /tối đa 02 lần/.test(s)))
  assert.ok(xuat({ ...GH, daKhoiCong: true }).some((s) => /đã khởi công/.test(s)))
  assert.equal(hanKhoiCongHienTai(GH), '2027-07-20')
  assert.equal(hanKhoiCongHienTai({ ...GH, soLanDaGiaHan: '1', ngayGiaHanGanNhat: '2026-09-15' }), '2027-09-15')
  const tre = kiemTraForm(FORM_HO_SO_GPXD_DC, { ...GH, ngayGpDaCap: '2025-08-01', ngayDon: '2026-11-16' })
  assert.ok(tre.canhBao.some((c) => c.ma === 'gia_han_sau_het_hieu_luc'))
})

test('Cộng tháng: ngày cuối tháng không tồn tại thì lấy ngày cuối tháng đích', () => {
  assert.equal(congThang('2026-01-31', 1), '2026-02-28')
  assert.equal(congThang('2027-02-28', 12), '2028-02-28')
  assert.equal(congThang('2026-11-24', 12), '2027-11-24')
})

test('Thời hạn Đ54: điều chỉnh 05/09 ngày làm việc (nhà ở 03/07), bổ sung 02; gia hạn, cấp lại 02/05, bổ sung 01', () => {
  // 17/11/2026 là thứ Ba
  const dc = tinhMocDc(DC, LICH_TRONG).moc
  assert.equal(dc.find((x) => x.ma === 'han_tham_dinh')?.ngay, '2026-11-24')
  assert.equal(dc.find((x) => x.ma === 'han_ket_qua')?.ngay, '2026-11-30')
  const nhaO = tinhMocDc({ ...DC, laNhaORiengLe: true }, LICH_TRONG).moc
  assert.equal(nhaO.find((x) => x.ma === 'han_ket_qua')?.ngay, '2026-11-26')
  const gh = tinhMocDc({ ...GH, ngayThongBaoBoSung: '2026-11-18', ngayCdtNhanThongBao: '2026-11-18' }, LICH_TRONG).moc
  assert.equal(gh.find((x) => x.ma === 'han_tham_dinh')?.ngay, '2026-11-19')
  assert.equal(gh.find((x) => x.ma === 'han_ket_qua')?.ngay, '2026-11-24')
  assert.equal(gh.find((x) => x.ma === 'han_bo_sung')?.ngay, '2026-11-19')
})

test('Đ76 k19: hồ sơ tiếp nhận trước 01/7/2026 xử lý theo NĐ 175/2024 — cả hồ sơ điều chỉnh và hồ sơ cấp mới', () => {
  const cu = { ...DC, ngayGpDaCap: '2026-01-10', ngayDon: '2026-06-20', ngayTiepNhan: '2026-06-25', ngayHoSoHopLe: '2026-06-25' }
  // Chỉ cảnh báo để cán bộ kiểm tra; cán bộ xác nhận thì chặn (Codex Mẫu 02 #9)
  assert.ok(kiemTraForm(FORM_HO_SO_GPXD_DC, cu).canhBao.some((c) => c.ma === 'nd175_kiem_tra'))
  assert.ok(xuat({ ...cu, apDungNd175: true }).some((s) => /NĐ 175\/2024/.test(s)))
  assert.ok(kiemTraForm(FORM_HO_SO_GPXD, { ngayTiepNhan: '2026-06-30', apDungNd175: true }).loi.some((l) => l.ma === 'nd175'))
  assert.ok(!kiemTraForm(FORM_HO_SO_GPXD, { ngayTiepNhan: '2026-07-01', apDungNd175: true }).loi.some((l) => l.ma === 'nd175'))
})

async function chu(buf: Buffer): Promise<string> {
  const z = await JSZip.loadAsync(buf)
  return (await z.file('word/document.xml')!.async('string')).replace(/<[^>]+>/g, '')
}

test('Phụ lục điều chỉnh: tiêu đề, kèm theo giấy phép, từng nội dung điều chỉnh, không có dòng Số', async () => {
  const t = await chu(await xuatMauGpxdDc('pl2-dc', DC))
  assert.match(t, /ĐIỀU CHỈNH GIẤY PHÉP/)
  assert.match(t, /\(Phụ lục kèm theo Giấy phép xây dựng số 12\/GPXD ngày 20\/07\/2026 cấp cho Công ty CP Mẫu\)/)
  assert.match(t, /1\. Nội dung điều chỉnh\/gia hạn:/)
  assert.match(t, /- Tăng số tầng từ 9 lên 10/)
  assert.match(t, /- Điều chỉnh giải pháp kết cấu mái/)
  assert.match(t, /theo thiết kế điều chỉnh\/gia hạn: 26 tháng/)
  assert.doesNotMatch(t, /Số: /)
  assert.doesNotMatch(t, /DỰ THẢO/)
})

test('Phụ lục gia hạn: lần thứ mấy, 12 tháng kể từ ngày gia hạn; thiếu ngày ký thì DỰ THẢO', async () => {
  const t = await chu(await xuatMauGpxdDc('pl2-dc', { ...GH, soLanDaGiaHan: '1', ngayGiaHanGanNhat: '2026-08-01' }))
  assert.match(t, /GIA HẠN GIẤY PHÉP/)
  assert.match(t, /Gia hạn lần thứ 2 Giấy phép xây dựng nêu trên\. Thời hạn khởi công xây dựng đến ngày 24\/11\/2027 \(12 tháng kể từ ngày gia hạn/)
  const nhap = await chu(await xuatMauGpxdDc('pl2-dc', { ...GH, ngayKetQua: '' }))
  assert.match(nhap, /DỰ THẢO/)
})

// ── Ca kiểm cho phát hiện Codex 24/11/2026 (Mẫu 02) ──

test('Codex M02 #1: đổi cấp — trong khu → BQL; dự án nhiều công trình xét cấp cao nhất', () => {
  const doi = { ...DC, thayDoiCap: true, capSauDieuChinh: 'III' }
  assert.equal(xacDinhThamQuyenDc({ ...doi, trongKhuKinhTe: true }).coQuan, 'bql_khu')
  assert.equal(xacDinhThamQuyenDc({ ...doi, capCaoNhatDuAn: 'II' }).coQuan, 'so_xay_dung')
})

test('Chính quyền 2 cấp (người dùng chốt 24/11/2026): giấy phép của huyện cũ/xã, điều chỉnh lên cấp II+ → Sở; không đổi cấp → xã', () => {
  const len = { ...DC, thayDoiCap: true, capSauDieuChinh: 'II' }
  for (const cq of ['ubnd_xa', 'ubnd_huyen_cu']) {
    const r = xacDinhThamQuyenDc({ ...len, coQuanCapGp: cq })
    assert.equal(r.coQuan, 'so_xay_dung')
    assert.match(r.canCu, /khoản 4 điểm d/)
  }
  assert.equal(xacDinhThamQuyenDc({ ...len, coQuanCapGp: 'ubnd_huyen_cu', capSauDieuChinh: 'III' }).coQuan, 'ubnd_xa')
  assert.equal(xacDinhThamQuyenDc({ ...DC, coQuanCapGp: 'ubnd_huyen_cu' }).coQuan, 'ubnd_xa')
  assert.deepEqual(xuat({ ...len, coQuanCapGp: 'ubnd_huyen_cu' }), [])
})

test('Codex M02 #2: hạn khởi công lấy theo giấy phép nếu có; vượt 12 tháng thì cảnh báo', () => {
  assert.equal(hanKhoiCongHienTai({ ...GH, hanKhoiCongTrenGp: '2027-01-20' }), '2027-01-20')
  assert.ok(kiemTraForm(FORM_HO_SO_GPXD_DC, { ...GH, hanKhoiCongTrenGp: '2027-09-01' }).canhBao.some((c) => c.ma === 'han_gp_qua_12_thang'))
  const som = kiemTraForm(FORM_HO_SO_GPXD_DC, { ...GH, hanKhoiCongTrenGp: '2026-10-20' })
  assert.ok(som.canhBao.some((c) => c.ma === 'gia_han_sau_het_hieu_luc'))
})

test('Codex M02 #3: ngày gia hạn gần nhất không được sau ngày tiếp nhận', () => {
  const kq = kiemTraForm(FORM_HO_SO_GPXD_DC, { ...GH, soLanDaGiaHan: '1', ngayGiaHanGanNhat: '2026-11-20' })
  assert.ok(kq.loi.some((l) => l.ma === 'thu_tu_ngay:ngayTiepNhan'))
})

test('Codex M02 #4, #5: cấp lại chỉ hoàn thành khi đã cấp bản sao; không chấp thuận không đóng hồ sơ khi ngày sai thứ tự', () => {
  assert.equal(trangThaiGpxdDc({ ...CL, daCapBanSao: false }), 'DANG_XU_LY')
  const tuChoi = { ...GH, ketQua: 'khong', lyDoKhong: 'Đã khởi công' }
  assert.equal(trangThaiGpxdDc(tuChoi), 'HUY')
  assert.equal(trangThaiGpxdDc({ ...tuChoi, ngayKetQua: '2026-11-10' }), 'DANG_XU_LY')
})

test('Codex M02 #6: thẩm định gia hạn tính từ ngày nhận hồ sơ, không từ ngày đủ hợp lệ', () => {
  const m = tinhMocDc({ ...GH, ngayHoSoHopLe: '2026-11-20' }, LICH_TRONG).moc
  assert.equal(m.find((x) => x.ma === 'han_tham_dinh')?.ngay, '2026-11-19')
  assert.equal(m.find((x) => x.ma === 'han_ket_qua')?.ngay, '2026-11-27')
})

test('Codex M02 #7: "bổ sung không đạt" bị ẩn (đã xoá ngày nhận bổ sung) thì không chặn', () => {
  assert.deepEqual(xuat({ ...DC, boSungKhongDat: true }), [])
})

test('Gia hạn sớm (người dùng chốt 24/11/2026): chỉ cảnh báo, không chặn; còn ≤ 30 ngày thì không cảnh báo', () => {
  // GH: cấp 20/07/2026 → hết hiệu lực khởi công 20/07/2027; tiếp nhận 17/11/2026 còn 245 ngày
  const kq = kiemTraForm(FORM_HO_SO_GPXD_DC, GH)
  const cb = kq.canhBao.find((c) => c.ma === 'gia_han_som')
  assert.ok(cb)
  assert.match(cb!.noiDung, /còn 245 ngày/)
  assert.deepEqual(xuat(GH), [])
  const sat = kiemTraForm(FORM_HO_SO_GPXD_DC, { ...GH, hanKhoiCongTrenGp: '2026-12-10' })
  assert.ok(!sat.canhBao.some((c) => c.ma === 'gia_han_som'))
})
