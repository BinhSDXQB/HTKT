import { test } from 'node:test'
import assert from 'node:assert/strict'
import { congNgayLamViec, demNgayLamViec, parseNgay, type LichNghi } from '../form-thong-minh/ngay-lam-viec'
import { kiemTraForm, soTu, laMaSoDoanhNghiep, chuanHoaDuLieu, type DuLieuForm } from '../form-thong-minh/kiem-tra'
import { FORM_HO_SO_BCNCKT, xacDinhThamQuyen, thoiGianThamDinh, tinhLichTrinh, dieuKienXuat, laChuTriMau08 } from './nd217-bcnckt'
import { DANH_MUC_MAU_GOC } from './danh-muc'

const LICH_TRONG: LichNghi = { ngayNghi: [], namDaKhai: [2026, 2027] }

test('ngày làm việc: bỏ thứ Bảy, Chủ nhật, không tính ngày bắt đầu', () => {
  // 19/11/2026 là thứ Năm
  assert.equal(congNgayLamViec('2026-11-19', 1, LICH_TRONG)?.han, '2026-11-20')
  assert.equal(congNgayLamViec('2026-11-19', 2, LICH_TRONG)?.han, '2026-11-23')
  assert.equal(congNgayLamViec('2026-11-19', 5, LICH_TRONG)?.han, '2026-11-26')
  assert.equal(congNgayLamViec('2026-11-21', 1, LICH_TRONG)?.han, '2026-11-23') // bắt đầu thứ Bảy
})

test('ngày làm việc: trừ ngày nghỉ, cộng ngày làm bù, cờ thiếu lịch', () => {
  const lich: LichNghi = { ngayNghi: ['2026-11-20'], ngayLamBu: ['2026-11-21'], namDaKhai: [2026] }
  assert.equal(congNgayLamViec('2026-11-19', 1, lich)?.han, '2026-11-21')
  assert.equal(congNgayLamViec('2026-11-19', 1, lich)?.thieuLichNghi, false)
  assert.equal(congNgayLamViec('2026-12-30', 3, lich)?.thieuLichNghi, true) // tràn sang 2027 chưa khai
  assert.equal(congNgayLamViec('2026-02-30', 1, lich), null)
  assert.equal(parseNgay('2026-13-01'), null)
  assert.equal(demNgayLamViec('2026-11-19', '2026-11-26', LICH_TRONG), 5)
})

test('số kiểu Việt Nam và mã số doanh nghiệp', () => {
  assert.equal(soTu('1.234.567,5'), 1234567.5)
  assert.equal(soTu('12,5'), 12.5)
  assert.equal(soTu('1234567'), 1234567)
  assert.equal(soTu('1,2,3'), null)
  assert.equal(soTu('1.23'), null)
  assert.equal(soTu('1.234'), 1234)
  assert.equal(soTu('abc'), null)
  assert.ok(laMaSoDoanhNghiep('3200123456'))
  assert.ok(laMaSoDoanhNghiep('3200123456-001'))
  assert.ok(!laMaSoDoanhNghiep('320012345'))
})

test('thời gian thẩm định theo Điều 37 khoản 1', () => {
  assert.deepEqual([thoiGianThamDinh('A', true)?.so, thoiGianThamDinh('A', false)?.so], [25, 20])
  assert.deepEqual([thoiGianThamDinh('B', true)?.so, thoiGianThamDinh('B', false)?.so], [20, 16])
  assert.deepEqual([thoiGianThamDinh('C', true)?.so, thoiGianThamDinh('C', false)?.so], [15, 12])
  assert.equal(thoiGianThamDinh('qtqg', false)?.donVi, 'ngay')
  assert.equal(thoiGianThamDinh('', false), null)
})

const coBan: DuLieuForm = {
  loaiDuAn: 'dau_tu_cong', coQuanChuQuan: 'ubnd_tinh', capQuyetDinhDauTu: 'ubnd_tinh', chuyenNganh: 'dan_dung', capCongTrinh: 'II', nhomDuAn: 'B',
}

test('thẩm quyền: đầu tư công UBND tỉnh chủ quản, dân dụng → Sở Xây dựng (Đ33 k1 đ)', () => {
  const r = xacDinhThamQuyen(coBan)
  assert.equal(r.coQuan, 'so_xay_dung')
  assert.match(r.canCu, /Điều 33 khoản 1 điểm đ/)
})

test('thẩm quyền: các nhánh loại trừ', () => {
  assert.equal(xacDinhThamQuyen({ ...coBan, chuyenNganh: 'nong_nghiep_moi_truong' }).coQuan, 'so_khac')
  assert.equal(xacDinhThamQuyen({ ...coBan, chuyenNganh: 'cong_nghiep_khac' }).coQuan, 'so_khac')
  assert.equal(xacDinhThamQuyen({ ...coBan, linhVucRieng: ['duong_sat_qg'] }).coQuan, 'bo')
  assert.equal(xacDinhThamQuyen({ ...coBan, coQuanChuQuan: 'bo_chuyen_nganh' }).coQuan, 'bo')
  assert.equal(xacDinhThamQuyen({ ...coBan, ttgGiaoBo: true }).coQuan, 'bo')
  assert.equal(xacDinhThamQuyen({ loaiDuAn: 'kd_khac' }).coQuan, 'khong_thuoc_dien')
  assert.equal(xacDinhThamQuyen({ loaiDuAn: 'dau_tu_cong' }).coQuan, 'chua_du_thong_tin')
  // Kinh doanh Phụ lục IV: cấp đặc biệt → bộ (Đ32 k2); trong KKT → BQL; bình thường → Sở
  const kd = { loaiDuAn: 'kd_phu_luc_iv', coQuanChuQuan: 'khong_ap_dung', chuyenNganh: 'dan_dung', capCongTrinh: 'I' }
  assert.equal(xacDinhThamQuyen(kd).coQuan, 'so_xay_dung')
  assert.equal(xacDinhThamQuyen({ ...kd, capCongTrinh: 'dac_biet' }).coQuan, 'bo')
  assert.equal(xacDinhThamQuyen({ ...kd, lienTinh: true }).coQuan, 'bo')
  assert.equal(xacDinhThamQuyen({ ...kd, trongKhuKinhTe: true }).coQuan, 'bql_khu')
  // UBND tỉnh chủ quản + cấp đặc biệt: vẫn tỉnh (Đ33 k1 "không thực hiện theo Điều 32") nhưng có lưu ý
  const dacBiet = xacDinhThamQuyen({ ...coBan, capCongTrinh: 'dac_biet' })
  assert.equal(dacBiet.coQuan, 'so_xay_dung')
  assert.ok(dacBiet.luuY.some((s) => /cấp đặc biệt/.test(s)))
  // cấp xã quyết định đầu tư (đầu tư công) — Đ33 k1 đ không áp, Đ32 k4
  assert.equal(xacDinhThamQuyen({ ...coBan, coQuanChuQuan: 'ubnd_xa', capQuyetDinhDauTu: 'ubnd_xa' }).coQuan, 'ubnd_xa')
})

test('lịch trình: hạn bổ sung 05 ngày, hạn thông báo tính từ ngày nhận đủ hồ sơ', () => {
  const d: DuLieuForm = { ...coBan, ngayTiepNhan: '2026-11-19' }
  const lt = tinhLichTrinh(d, LICH_TRONG)
  assert.equal(lt.moc.find((m) => m.ma === 'han_bo_sung')?.ngay, '2026-11-26')
  // nhóm B cấp II → 16 ngày làm việc từ 19/11 → 11/12/2026
  assert.equal(lt.moc.find((m) => m.ma === 'han_thong_bao')?.ngay, '2026-12-11')

  const coBoSung = tinhLichTrinh({ ...d, ngayYeuCauBoSung: '2026-11-24', ngayNhanBoSung: '2026-12-01' }, LICH_TRONG)
  assert.equal(coBoSung.mocThamDinhTu, '2026-12-01')
  assert.equal(coBoSung.moc.find((m) => m.ma === 'han_nop_bo_sung')?.ngay, '2026-12-22')
  // chờ bổ sung → chưa có hạn thông báo
  const choBS = tinhLichTrinh({ ...d, ngayYeuCauBoSung: '2026-11-24' }, LICH_TRONG)
  assert.equal(choBS.moc.find((m) => m.ma === 'han_thong_bao'), undefined)
  // tạm dừng → tính lại từ ngày nhận khắc phục
  const td = tinhLichTrinh({ ...d, ngayTamDung: '2026-11-30', ngayNhanKhacPhuc: '2026-12-10' }, LICH_TRONG)
  assert.equal(td.mocThamDinhTu, '2026-12-10')
  // gia hạn
  const gh = tinhLichTrinh({ ...d, coGiaHan: true, soNgayGiaHan: 5 }, LICH_TRONG)
  assert.equal(gh.moc.find((m) => m.ma === 'han_gia_han')?.ngay, '2026-12-18')
})

const day: DuLieuForm = {
  tenDuAn: 'Trường THPT A', coQuanChuanBi: 'Ban QLDA tỉnh', soToTrinh: '12/TTr-BQLDA', ngayToTrinh: '2026-11-15',
  ngayTiepNhan: '2026-11-19', hinhThucNop: 'truc_tiep', nguoiQuyetDinhDauTu: 'UBND tỉnh', vaiTroSo: 'co_quan_chuyen_mon',
  ...coBan, loaiCongTrinh: 'Công trình giáo dục', phamViTrinh: 'toan_bo', hinhThucThamDinh: 'co_quan',
  quyMo: '3 tầng, 24 phòng', diaDiem: 'Phường Đông Hà, tỉnh Quảng Trị', tongMucDauTu: '45.000.000.000', nguonVon: 'dau_tu_cong',
  quyChuan: 'QCVN 06:2022/BXD', nhaThauLapDuAn: 'Công ty TV X', mstNhaThauLapDuAn: '3200123456', thuocDienThamTra: 'khong',
  hs_toTrinh: true, hs_chuTruong: true, hs_quyHoach: true, hs_khaoSat: true, hs_bcnckt: true, hs_xacNhan: true, hs_tongMuc: true,
}

test('form đầy đủ: không có lỗi, thẩm quyền Sở', () => {
  const r = kiemTraForm(FORM_HO_SO_BCNCKT, day)
  assert.deepEqual(r.loi.map((x) => x.ma), [])
  assert.ok(r.thongTin.some((x) => x.ma === 'tham_quyen'))
})

test('form: bắt buộc có điều kiện + trường ẩn không bị kiểm', () => {
  // thẩm tra "có" → bắt buộc nhà thầu thẩm tra + cảnh báo thiếu Mẫu 02
  const r = kiemTraForm(FORM_HO_SO_BCNCKT, { ...day, thuocDienThamTra: 'co' })
  assert.ok(r.loi.some((x) => x.ma === 'bat_buoc:nhaThauThamTra'))
  assert.ok(r.canhBao.some((x) => x.ma === 'ho_so_thieu' && /Mẫu số 02/.test(x.noiDung)))
  // "không" → trường thẩm tra ẩn, MST sai cũng không bị kiểm
  const r2 = kiemTraForm(FORM_HO_SO_BCNCKT, { ...day, mstNhaThauThamTra: 'sai' })
  assert.ok(!r2.loi.some((x) => x.truong === 'mstNhaThauThamTra'))
  // MST sai ở trường đang hiện
  assert.ok(kiemTraForm(FORM_HO_SO_BCNCKT, { ...day, mstNhaThauLapDuAn: '12345' }).loi.some((x) => x.ma === 'mst:mstNhaThauLapDuAn'))
})

test('form: sai thẩm quyền là lỗi; ngày ngược là lỗi; gia hạn vượt là lỗi', () => {
  assert.ok(kiemTraForm(FORM_HO_SO_BCNCKT, { ...day, chuyenNganh: 'cong_nghiep_khac' }).loi.some((x) => x.ma === 'tham_quyen'))
  // Ngày ngược thứ tự: lỗi nghiệp vụ `thu_tu_ngay:` (không chặn lưu), KHÔNG dùng mã định dạng `ngay:` (MG-06 c)
  const nguoc = kiemTraForm(FORM_HO_SO_BCNCKT, { ...day, ngayTiepNhan: '2026-11-10' }).loi
  assert.ok(nguoc.some((x) => x.ma === 'thu_tu_ngay:ngayTiepNhan'))
  assert.ok(!nguoc.some((x) => /^ngay:/.test(x.ma)))
  // …nhưng vẫn chặn XUẤT mọi mẫu (Codex GM-07 #1): Mẫu 15 với ngày yêu cầu bổ sung trước ngày tiếp nhận
  const d15 = { ...day, ngayTiepNhan: '2026-11-20', ngayYeuCauBoSung: '2026-11-18', noiDungBoSung: 'x' }
  const l15 = kiemTraForm(FORM_HO_SO_BCNCKT, d15).loi
  assert.ok(l15.some((x) => x.ma === 'thu_tu_ngay:ngayYeuCauBoSung'))
  assert.ok(dieuKienXuat('15', d15, l15).some((x) => /Ngày yêu cầu bổ sung/.test(x)))
  assert.ok(kiemTraForm(FORM_HO_SO_BCNCKT, { ...day, coGiaHan: true, soNgayGiaHan: 30, lyDoGiaHan: 'x' }).loi.some((x) => x.ma === 'gia_han_vuot'))
  assert.ok(!kiemTraForm(FORM_HO_SO_BCNCKT, { ...day, coGiaHan: true, soNgayGiaHan: 16, lyDoGiaHan: 'x' }).loi.some((x) => x.ma === 'gia_han_vuot'))
})

test('kết luận: chặn khi đang chờ bổ sung, khi thiếu đánh giá từng nội dung', () => {
  const r = kiemTraForm(FORM_HO_SO_BCNCKT, { ...day, ketLuan: 'du', ngayYeuCauBoSung: '2026-11-24', noiDungBoSung: 'x' })
  assert.ok(r.loi.some((x) => x.ma === 'ket_luan_chua_bo_sung'))
  assert.ok(r.loi.some((x) => x.ma === 'ket_luan_thieu_danh_gia'))
  const du = { ...day, ketLuan: 'du', kq_tuanThuPhapLuat: 'a', kq_phuHopQuyHoach: 'b', kq_ketNoiHaTang: 'c', kq_quyChuanAnToan: 'd', kq_chiPhi: 'e' }
  assert.deepEqual(kiemTraForm(FORM_HO_SO_BCNCKT, du).loi, [])
  // chỉ đủ sau hoàn thiện → bắt buộc ghi yêu cầu hoàn thiện
  assert.ok(kiemTraForm(FORM_HO_SO_BCNCKT, { ...du, ketLuan: 'du_sau_hoan_thien' }).loi.some((x) => x.ma === 'bat_buoc:yeuCauHoanThien'))
  // tạm dừng khi còn chờ bổ sung → lỗi
  assert.ok(kiemTraForm(FORM_HO_SO_BCNCKT, { ...day, ngayYeuCauBoSung: '2026-11-24', noiDungBoSung: 'x', ngayTamDung: '2026-11-25', noiDungTamDung: 'y' }).loi.some((x) => x.ma === 'tam_dung_khi_cho_bo_sung'))
})

test('điều kiện xuất mẫu', () => {
  assert.ok(dieuKienXuat('15', day, []).some((s) => /yêu cầu bổ sung/.test(s)))
  assert.deepEqual(dieuKienXuat('15', { ...day, ngayYeuCauBoSung: '2026-11-24', noiDungBoSung: 'Bổ sung khảo sát' }, []), [])
  assert.ok(dieuKienXuat('16', { ...day, ngayYeuCauBoSung: '2026-11-24', noiDungBoSung: 'x', ngayTamDung: '2026-11-25', noiDungTamDung: 'y' }, []).some((s) => /chờ hồ sơ bổ sung/.test(s)))
  assert.ok(dieuKienXuat('03', { ...day, chuyenNganh: 'cong_nghiep_khac', ketLuan: 'du' }, []).some((s) => /Thẩm quyền/.test(s)))
})

test('chuẩn hoá dữ liệu: bỏ khoá lạ, ép kiểu', () => {
  const r = chuanHoaDuLieu(FORM_HO_SO_BCNCKT, { tenDuAn: 'X', hs_bcnckt: 'true', tongMucDauTu: '1.000', khoaLa: 'x', linhVucRieng: ['hang_hai'] })
  assert.deepEqual(r, { tenDuAn: 'X', hs_bcnckt: true, tongMucDauTu: 1000, linhVucRieng: ['hang_hai'] })
})

test('danh mục mẫu gốc: mã duy nhất; mẫu có form trỏ tới trang', () => {
  const ma = DANH_MUC_MAU_GOC.map((m) => m.ma)
  assert.equal(new Set(ma).size, ma.length)
  for (const m of DANH_MUC_MAU_GOC) if (m.trangThai !== 'chua') assert.ok(m.duongDan, m.ma)
})

// ── Ca kiểm cho các phát hiện Codex 20/11/2026 ──

test('Codex #3: Thủ tướng chấp thuận chủ trương KHÔNG kéo lên bộ; Quốc hội thì có', () => {
  const kd = { loaiDuAn: 'kd_quy_mo_lon', coQuanChuQuan: 'khong_ap_dung', capQuyetDinhDauTu: 'doanh_nghiep', chuyenNganh: 'dan_dung', capCongTrinh: 'I' }
  assert.equal(xacDinhThamQuyen(kd).coQuan, 'so_xay_dung')
  assert.equal(xacDinhThamQuyen({ ...kd, qhChuTruong: true }).coQuan, 'bo')
  assert.equal(xacDinhThamQuyen({ ...kd, qhTtgChuTruong: true }).coQuan, 'so_xay_dung') // khoá cũ không còn tác dụng
})

test('Codex #8: UBND tỉnh chủ quản nhưng xã quyết định đầu tư → Đ33 k1 đ (tỉnh) áp trước Đ32 k4', () => {
  assert.equal(xacDinhThamQuyen({ ...coBan, capQuyetDinhDauTu: 'ubnd_xa' }).coQuan, 'so_xay_dung')
  const kdXa = { loaiDuAn: 'kd_phu_luc_iv', coQuanChuQuan: 'khong_ap_dung', capQuyetDinhDauTu: 'ubnd_xa', chuyenNganh: 'dan_dung', capCongTrinh: 'II' }
  assert.equal(xacDinhThamQuyen(kdXa).coQuan, 'ubnd_xa')
})

test('Codex #4: hạn 20 ngày tính từ ngày cơ quan chuẩn bị dự án NHẬN yêu cầu', () => {
  const base = { ...coBan, ngayTiepNhan: '2026-11-19', ngayYeuCauBoSung: '2026-11-24' }
  const tam = tinhLichTrinh(base, LICH_TRONG).moc.find((m) => m.ma === 'han_nop_bo_sung')!
  assert.equal(tam.ngay, '2026-12-22')
  assert.match(tam.ghiChu ?? '', /TẠM tính/)
  const that = tinhLichTrinh({ ...base, ngayCqcbNhanYcBoSung: '2026-11-27' }, LICH_TRONG).moc.find((m) => m.ma === 'han_nop_bo_sung')!
  assert.equal(that.ngay, '2026-12-25')
  const td = tinhLichTrinh({ ...coBan, ngayTiepNhan: '2026-11-19', ngayTamDung: '2026-11-30', ngayCqcbNhanTamDung: '2026-12-02' }, LICH_TRONG).moc.find((m) => m.ma === 'han_khac_phuc')!
  assert.equal(td.ngay, '2026-12-30')
})

test('Codex #5: mốc Đ37 = ngày xác nhận hồ sơ hợp lệ; chưa xác nhận thì ghi tạm tính', () => {
  const base = { ...coBan, ngayTiepNhan: '2026-11-19' }
  assert.match(tinhLichTrinh(base, LICH_TRONG).moc.find((m) => m.ma === 'han_thong_bao')!.ghiChu ?? '', /TẠM tính/)
  const lt = tinhLichTrinh({ ...base, ngayHoSoHopLe: '2026-11-25' }, LICH_TRONG)
  assert.equal(lt.mocThamDinhTu, '2026-11-25')
  assert.equal(lt.moc.find((m) => m.ma === 'han_thong_bao')!.ngay, '2026-12-17')
})

test('Codex #6: điểm b chỉ thay điểm a khi dự án chuyển tiếp; thiếu hồ sơ chặn xuất Mẫu 03', () => {
  const kd: DuLieuForm = { ...day, loaiDuAn: 'kd_phu_luc_iv', coQuanChuQuan: 'khong_ap_dung', capQuyetDinhDauTu: 'doanh_nghiep', hs_chuTruong: false, hs_giayPhepDauTu: true }
  assert.ok(kiemTraForm(FORM_HO_SO_BCNCKT, kd).canhBao.some((x) => x.ma === 'ho_so_thieu'))
  assert.ok(!kiemTraForm(FORM_HO_SO_BCNCKT, { ...kd, chuyenTiepKhongChuTruong: true }).canhBao.some((x) => x.ma === 'ho_so_thieu'))
  const du = { ...day, ketLuan: 'du', kq_tuanThuPhapLuat: 'a', kq_phuHopQuyHoach: 'b', kq_ketNoiHaTang: 'c', kq_quyChuanAnToan: 'd', kq_chiPhi: 'e' }
  const thieu = { ...du, hs_khaoSat: false }
  const k = kiemTraForm(FORM_HO_SO_BCNCKT, thieu)
  assert.ok(dieuKienXuat('03', thieu, k.loi, k.canhBao).some((s) => /khảo sát/.test(s)))
  const k2 = kiemTraForm(FORM_HO_SO_BCNCKT, du)
  assert.deepEqual(dieuKienXuat('03', du, k2.loi, k2.canhBao), [])
})

test('Codex #10, #11: ngày không tồn tại và số ngày gia hạn lẻ bị từ chối', () => {
  assert.ok(kiemTraForm(FORM_HO_SO_BCNCKT, { ...day, ngayTiepNhan: '2026-02-30' }).loi.some((x) => x.ma === 'ngay:ngayTiepNhan'))
  assert.ok(kiemTraForm(FORM_HO_SO_BCNCKT, { ...day, coGiaHan: true, soNgayGiaHan: '1,5', lyDoGiaHan: 'x' }).loi.some((x) => x.ma === 'so:soNgayGiaHan'))
})

test('Codex #12: hồ sơ đã dừng thẩm định không xuất Mẫu 15/16', () => {
  const dung = { ...day, ngayYeuCauBoSung: '2026-11-24', noiDungBoSung: 'x', dungThamDinh: true }
  assert.ok(dieuKienXuat('15', dung, []).some((s) => /đã dừng/.test(s)))
})

test('Mẫu 08: vai trò Sở chỉ hiện/bắt buộc khi UBND tỉnh quyết định đầu tư (Đ31 k3)', () => {
  const ten = (d: DuLieuForm) => kiemTraForm(FORM_HO_SO_BCNCKT, d).loi.map((x) => x.ma)
  assert.ok(ten({ ...day, vaiTroSo: undefined }).includes('bat_buoc:vaiTroSo'))
  const dn = { ...day, loaiDuAn: 'kd_phu_luc_iv', coQuanChuQuan: 'khong_ap_dung', capQuyetDinhDauTu: 'doanh_nghiep', vaiTroSo: 'duoc_giao_chu_tri' }
  assert.ok(!ten({ ...dn, vaiTroSo: undefined }).includes('bat_buoc:vaiTroSo'))
  // Đổi cấp quyết định đầu tư sau khi đã chọn Mẫu 08 → giá trị cũ không còn hiệu lực
  assert.equal(laChuTriMau08(dn), false)
  assert.equal(laChuTriMau08({ ...day, vaiTroSo: 'duoc_giao_chu_tri' }), true)
})

test('Mẫu 08: bắt buộc văn bản giao chủ trì, các mục V riêng; Mẫu 03 vẫn xuất được (Codex #2–#4)', () => {
  const kq4 = { kq_tuanThuPhapLuat: 'a', kq_phuHopQuyHoach: 'b', kq_ketNoiHaTang: 'c', kq_quyChuanAnToan: 'd', kq_chiPhi: 'e' }
  const ct = { ...day, ...kq4, ketLuan: 'du', vaiTroSo: 'duoc_giao_chu_tri' }
  let k = kiemTraForm(FORM_HO_SO_BCNCKT, ct)
  const chan08 = dieuKienXuat('08', ct, k.loi, k.canhBao)
  assert.ok(chan08.some((s) => /Văn bản giao Sở chủ trì/.test(s)))
  assert.ok(chan08.some((s) => /thiết kế công nghệ/.test(s)))
  // hs_chuTruong = true trong fixture → V.1 bắt buộc; V.12 luôn bắt buộc → 4 + 2 = 6 mục trống
  assert.ok(chan08.some((s) => /còn trống 6 mục/.test(s)), chan08.join(' | '))
  const du = { ...ct, vanBanGiaoChuTri: 'Văn bản số 100/UBND-KT ngày 10/11/2026 của UBND tỉnh', thietKeCongNghe: 'khong',
    kq08_chuTruong: 'x', kq08_nguonVonHieuQua: 'x', kq08_nhiemVuThietKe: 'x', kq08_moiTruong: 'x', kq08_hinhThucQlda: 'x', kq08_khac: 'Không có' }
  k = kiemTraForm(FORM_HO_SO_BCNCKT, du)
  assert.deepEqual(dieuKienXuat('08', du, k.loi, k.canhBao), [])
  // Codex #2: không chặn Mẫu 03 khi Sở được giao chủ trì (Đ38 k6 bắt buộc Mẫu 03; Mẫu 08 chỉ tham khảo)
  assert.deepEqual(dieuKienXuat('03', du, k.loi, k.canhBao), [])
  const cn = { ...du, thietKeCongNghe: 'co' }
  k = kiemTraForm(FORM_HO_SO_BCNCKT, cn)
  assert.ok(dieuKienXuat('08', cn, k.loi, k.canhBao).some((s) => /còn trống 1 mục/.test(s)))
  // Codex #1: Hội đồng thẩm định + Sở chủ trì là mâu thuẫn → chặn Mẫu 08
  const hd = { ...du, hinhThucThamDinh: 'hoi_dong' }
  k = kiemTraForm(FORM_HO_SO_BCNCKT, hd)
  assert.ok(k.loi.some((x) => x.ma === 'vai_tro_so_hoi_dong'))
  assert.ok(dieuKienXuat('08', hd, k.loi, k.canhBao).some((s) => /Hội đồng thẩm định/.test(s)))
  // Vai trò cơ quan chuyên môn không xuất được Mẫu 08
  const cm = { ...day, ...kq4, ketLuan: 'du' }
  k = kiemTraForm(FORM_HO_SO_BCNCKT, cm)
  assert.ok(dieuKienXuat('08', cm, k.loi, k.canhBao).some((s) => /chỉ dùng khi UBND tỉnh/.test(s)))
  assert.deepEqual(dieuKienXuat('03', cm, k.loi, k.canhBao), [])
  const ppp = kiemTraForm(FORM_HO_SO_BCNCKT, { ...du, loaiDuAn: 'ppp', nguonVon: 'ppp' })
  assert.ok(ppp.canhBao.some((x) => x.ma === 'vai_tro_so_ppp'))
})
