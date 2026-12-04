import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  coSoGiayToCaNhan, kiemTraHcMoi, kiemHangLoat, trangThaiHc, mocGiuCuaToi, dungTruongSua, giaTriSo, hienGiaTri, LY_DO_THEO_KIEU, loiThuTuNgay,
  type HcSoSanh,
} from './hieu-chinh'
import { docLoc, chuoiLoc, moTaLoc } from './danh-sach'

// Dữ liệu bịa.

test('coSoGiayToCaNhan: bắt dãy 9/12 số kể cả có phân cách; không bắt ngày, số văn bản, MST 10 số, điện thoại', () => {
  for (const s of ['CCCD 044076001234', 'số 044 076 001 234', 'cmnd 194.123.456', '194-123-456 ở dòng', '044_076_001_234']) assert.equal(coSoGiayToCaNhan(s), true, s)
  for (const s of ['Quyết định 12/2026/QĐ-SXD ngày 01/12/2026', 'MST 3100123456', 'ĐT 0912345678', 'phù hiệu 73H-12345', 'ngày 03.12.2026']) {
    assert.equal(coSoGiayToCaNhan(s), false, s)
  }
})

test('kiemTraHcMoi: SUA hợp lệ; trường khoá bị từ chối; lý do có CCCD bị từ chối', () => {
  const a = kiemTraHcMoi({ kieu: 'SUA', loai: 'LV', lanId: '6', stt: 12, lyDo: 'Liên vận thiếu tên đơn vị', moi: { tenDonVi: ' Công ty  Thử ', loaiDonVi: 'DN' } })
  assert.ok(a.ok)
  if (a.ok) {
    assert.deepEqual(a.hc.moi, { tenDonVi: 'Công ty Thử', loaiDonVi: 'DN' })
    assert.equal(a.hc.lyDoMa, 'SAI_THONG_TIN')
  }
  const b = kiemTraHcMoi({ kieu: 'SUA', loai: 'PH', lanId: '6', stt: 1, lyDo: 'Sửa số giấy', moi: { soGiay: 'X', mst: '1' } })
  assert.equal(b.ok, false)
  if (!b.ok) assert.ok(b.loi.some((x) => x.includes('"soGiay" không được sửa')) && b.loi.some((x) => x.includes('"mst"')))
  const c = kiemTraHcMoi({ kieu: 'LOAI', loai: 'PH', lanId: '6', stt: 1, lyDoMa: 'TRUNG', lyDo: 'Chủ xe CCCD 044076001234' })
  assert.equal(c.ok, false)
  const d = kiemTraHcMoi({ kieu: 'SUA', loai: 'PH', lanId: '6', stt: 1, lyDo: 'Sửa hạn', moi: { ngayHetHan: '2026-02-30' } })
  assert.equal(d.ok, false)
  const e = kiemTraHcMoi({ kieu: 'SUA', loai: 'PH', lanId: '6', stt: 1, lyDo: 'Sửa', moi: {} })
  assert.equal(e.ok, false) // lý do < 5 ký tự + chưa nhập trường
})

test('kiemTraHcMoi: LOAI lý do theo kiểu, thiếu stt/lanId; GHI_CHU; lý do sai kiểu', () => {
  const a = kiemTraHcMoi({ kieu: 'LOAI', loai: 'LV', lanId: '6', stt: 3, lyDoMa: 'QUA_HAN', lyDo: 'Giấy đã quá hạn từ tháng 6', loaiBanSao: false })
  assert.ok(a.ok)
  assert.equal(kiemTraHcMoi({ kieu: 'LOAI', loai: 'LV', lyDoMa: 'QUA_HAN', lyDo: 'Giấy đã quá hạn' }).ok, false)
  assert.equal(kiemTraHcMoi({ kieu: 'LOAI', loai: 'LV', lanId: '6', stt: 3, lyDoMa: 'THIEU_TREN_QLVT', lyDo: 'Lý do không hợp kiểu' }).ok, false)
  assert.equal(kiemTraHcMoi({ kieu: 'LOAI', loai: 'LV', lanId: "6' or 1=1", stt: 3, lyDo: 'Giấy đã quá hạn' }).ok, false)
  const g = kiemTraHcMoi({ kieu: 'GHI_CHU', loai: 'GPKD', lanId: '6', stt: 1, lyDo: 'Đơn vị đã giải thể, chờ thu hồi' })
  assert.ok(g.ok && g.hc.lyDoMa === 'KHAC')
  assert.equal(kiemTraHcMoi(null).ok, false)
  assert.equal(kiemTraHcMoi({ kieu: 'XOA', loai: 'PH' }).ok, false)
  assert.deepEqual([...LY_DO_THEO_KIEU.BO_SUNG], ['THIEU_TREN_QLVT'])
})

test('kiemTraHcMoi: BO_SUNG cần căn cứ; PH cần biển số + mã; không nhận MST; GPKD cần số giấy', () => {
  const ok = kiemTraHcMoi({
    kieu: 'BO_SUNG', loai: 'PH', lyDo: 'QLVT chưa cập nhật phù hiệu cấp bản giấy', canCu: 'Sổ cấp phù hiệu tháng 11/2026',
    giay: { soGiay: 'PH-TEST-1', bienSo: '73H-99999', tenDonVi: 'HTX Thử', loaiDonVi: 'HTX', khuVuc: 'QB', maLoai: 'XT', ngayCap: '2026-11-01', ngayHetHan: '2033-11-01' },
  })
  assert.ok(ok.ok, ok.ok ? '' : ok.loi.join('; '))
  if (ok.ok) assert.equal(ok.hc.giay?.maLoai, 'XT')
  const thieuCanCu = kiemTraHcMoi({ kieu: 'BO_SUNG', loai: 'PH', lyDo: 'QLVT thiếu', giay: { soGiay: 'A', bienSo: 'B', tenDonVi: 'C', loaiDonVi: 'DN', khuVuc: 'QB', maLoai: 'XT' } })
  assert.equal(thieuCanCu.ok, false)
  const coMst = kiemTraHcMoi({ kieu: 'BO_SUNG', loai: 'GPKD', lyDo: 'QLVT thiếu', canCu: 'GP số 1', giay: { soGiay: 'GP1', mst: '3100000000', tenDonVi: 'C', loaiDonVi: 'DN', khuVuc: 'QB' } })
  assert.equal(coMst.ok, false)
  if (!coMst.ok) assert.ok(coMst.loi.some((x) => x.includes('"mst"')))
  const phThieuBien = kiemTraHcMoi({ kieu: 'BO_SUNG', loai: 'PH', lyDo: 'QLVT thiếu', canCu: 'x x x', giay: { soGiay: 'A', tenDonVi: 'C', loaiDonVi: 'DN', khuVuc: 'QB', maLoai: 'XT' } })
  assert.equal(phThieuBien.ok, false)
  const soCccd = kiemTraHcMoi({ kieu: 'BO_SUNG', loai: 'GPKD', lyDo: 'QLVT thiếu', canCu: 'GP', giay: { soGiay: '044076001234', tenDonVi: 'C', loaiDonVi: 'DN', khuVuc: 'QB' } })
  assert.equal(soCccd.ok, false)
  const hetTruocCap = kiemTraHcMoi({ kieu: 'BO_SUNG', loai: 'GPKD', lyDo: 'QLVT thiếu', canCu: 'GP', giay: { soGiay: 'GP2', tenDonVi: 'C', loaiDonVi: 'DN', khuVuc: 'QB', ngayCap: '2026-01-02', ngayHetHan: '2026-01-01' } })
  assert.equal(hetTruocCap.ok, false)
})

const sua = (truong: HcSoSanh['truong']): HcSoSanh => ({ kieu: 'SUA', truong, giay: null, gocQlvt: null, loaiBanSao: false })

test('trangThaiHc SUA: đang áp / QLVT đã khớp / xung đột (giữ số của lãnh đạo) / không tìm thấy', () => {
  const hc = sua({ tenDonVi: { goc: null, moi: 'Công ty A' }, ngayHetHan: { goc: '2026-01-01', moi: '2025-06-30' } })
  assert.equal(trangThaiHc(hc, [{ tenDonVi: null, ngayHetHan: '2026-01-01' }]).trangThai, 'DANG_AP')
  assert.equal(trangThaiHc(hc, [{ tenDonVi: 'Công ty A', ngayHetHan: '2025-06-30' }]).trangThai, 'DA_KHOP')
  // một trường đã khớp, một trường QLVT chưa đổi → vẫn đang áp
  assert.equal(trangThaiHc(hc, [{ tenDonVi: 'Công ty A', ngayHetHan: '2026-01-01' }]).trangThai, 'DANG_AP')
  const xd = trangThaiHc(hc, [{ tenDonVi: 'Công ty B', ngayHetHan: '2026-01-01' }])
  assert.equal(xd.trangThai, 'XUNG_DOT')
  assert.deepEqual(xd.truongXungDot, ['tenDonVi'])
  assert.equal(trangThaiHc(hc, []).trangThai, 'KHONG_TIM_THAY')
  assert.equal(trangThaiHc(hc, [{ tenDonVi: null, ngayHetHan: '2026-01-01' }, { tenDonVi: null, ngayHetHan: '2026-01-01' }]).moHo, true)
  assert.equal(trangThaiHc(hc, [{ tenDonVi: null, ngayHetHan: '2026-01-01' }, { tenDonVi: null, ngayHetHan: '2026-01-01' }]).trangThai, 'DANG_AP')
  assert.equal(trangThaiHc(hc, [{ stt: 1, tenDonVi: null, ngayHetHan: '2026-01-01' }, { stt: 2, tenDonVi: 'X', ngayHetHan: '2026-01-01' }]).trangThai, 'MO_HO')
})

test('trangThaiHc LOAI / GHI_CHU / BO_SUNG', () => {
  const loai: HcSoSanh = { kieu: 'LOAI', truong: null, giay: null, gocQlvt: null, loaiBanSao: false }
  assert.equal(trangThaiHc(loai, [{}]).trangThai, 'DANG_AP')
  assert.equal(trangThaiHc(loai, []).trangThai, 'KHONG_TIM_THAY')
  // khoá khớp 2 giấy KHÁC nhau → mơ hồ, không áp
  assert.equal(trangThaiHc(loai, [{ tenDonVi: 'A' }, { tenDonVi: 'B' }]).trangThai, 'MO_HO')
  assert.equal(trangThaiHc(loai, [{ vanTay: 'x', stt: 1 }, { vanTay: 'x', stt: 2 }]).trangThai, 'DANG_AP')
  const banSao = { ...loai, loaiBanSao: true }
  assert.equal(trangThaiHc(banSao, [{}, {}]).trangThai, 'DANG_AP')
  assert.equal(trangThaiHc(banSao, [{}]).trangThai, 'DA_KHOP')
  const gc: HcSoSanh = { ...loai, kieu: 'GHI_CHU' }
  assert.equal(trangThaiHc(gc, [{}]).trangThai, 'DANG_AP')
  assert.equal(trangThaiHc(gc, []).trangThai, 'KHONG_TIM_THAY')
  const bs: HcSoSanh = { kieu: 'BO_SUNG', truong: null, giay: { soGiay: 'X', tenDonVi: 'HTX A', loaiDonVi: 'HTX', khuVuc: 'QB', ngayHetHan: '2030-01-01' }, gocQlvt: null, loaiBanSao: false }
  assert.equal(trangThaiHc(bs, []).trangThai, 'DANG_AP')
  assert.equal(trangThaiHc(bs, [{ tenDonVi: 'HTX A', loaiDonVi: 'HTX', khuVuc: 'QB', ngayHetHan: '2030-01-01', ngayCap: '2020-01-01' }]).trangThai, 'DA_KHOP')
  const x = trangThaiHc(bs, [{ tenDonVi: 'HTX A', loaiDonVi: 'HTX', khuVuc: 'QB', ngayHetHan: '2029-01-01' }])
  assert.equal(x.trangThai, 'XUNG_DOT')
  assert.deepEqual(x.truongXungDot, ['ngayHetHan'])
})

test('mocGiuCuaToi: SUA đặt lại goc trường xung đột → lần sau đang áp; QLVT đổi tiếp → xung đột lại', () => {
  const hc = sua({ tenDonVi: { goc: null, moi: 'Công ty A' }, khuVuc: { goc: 'KXD', moi: 'QB' } })
  const d1 = { tenDonVi: 'Công ty B', khuVuc: 'KXD' }
  const m = mocGiuCuaToi(hc, d1)
  assert.deepEqual(m?.truong, { tenDonVi: { goc: 'Công ty B', moi: 'Công ty A' }, khuVuc: { goc: 'KXD', moi: 'QB' } })
  assert.equal(hc.truong?.tenDonVi?.goc, null) // không sửa đối tượng gốc
  const sau = sua(m!.truong!)
  assert.equal(trangThaiHc(sau, [d1]).trangThai, 'DANG_AP')
  assert.equal(trangThaiHc(sau, [{ tenDonVi: 'Công ty C', khuVuc: 'KXD' }]).trangThai, 'XUNG_DOT')
  assert.equal(mocGiuCuaToi(hc, { tenDonVi: null, khuVuc: 'KXD' }), null) // không xung đột → không có gì để ghi nhận
  const bs: HcSoSanh = { kieu: 'BO_SUNG', truong: null, giay: { tenDonVi: 'HTX A', khuVuc: 'QB' }, gocQlvt: null, loaiBanSao: false }
  const d2 = { tenDonVi: 'HTX A (QLVT)', loaiDonVi: 'HTX', khuVuc: 'QB', ngayCap: null, ngayHetHan: null }
  const g = mocGiuCuaToi(bs, d2)
  assert.equal(g?.gocQlvt?.tenDonVi, 'HTX A (QLVT)')
  assert.equal(trangThaiHc({ ...bs, gocQlvt: g!.gocQlvt! }, [d2]).trangThai, 'DANG_AP')
})

test('dungTruongSua bỏ trường không đổi; giaTriSo; hienGiaTri', () => {
  assert.deepEqual(dungTruongSua({ tenDonVi: 'A', ngayHetHan: '2026-01-01' }, { tenDonVi: 'A', ngayHetHan: '2025-01-01' }),
    { ngayHetHan: { goc: '2026-01-01', moi: '2025-01-01' } })
  assert.equal(giaTriSo('  '), null)
  assert.equal(giaTriSo(new Date('2026-12-03T00:00:00Z')), '2026-12-03')
  assert.equal(hienGiaTri('ngayHetHan', '2026-12-03'), '03/12/2026')
  assert.equal(hienGiaTri('loaiDonVi', 'HKD'), 'Hộ kinh doanh')
  assert.equal(hienGiaTri('tenDonVi', null), '(trống)')
})

test('bộ lọc VT-08: cd=goc / hc đi-về; xem số gốc thì bỏ lọc hiệu chỉnh; moTaLoc ghi lọc hiệu chỉnh', () => {
  const a = docLoc({ loai: 'LV', hc: 'LOAI' })
  assert.equal(a.goc, false); assert.equal(a.hc, 'LOAI')
  assert.deepEqual(docLoc(Object.fromEntries(new URLSearchParams(chuoiLoc(a)))), a)
  const b = docLoc({ loai: 'LV', cd: 'goc', hc: 'LOAI' })
  assert.equal(b.goc, true); assert.equal(b.hc, null)
  assert.deepEqual(docLoc(Object.fromEntries(new URLSearchParams(chuoiLoc(b)))), b)
  assert.equal(docLoc({ loai: 'PH', hc: 'XYZ' }).hc, null)
  assert.ok(moTaLoc(a).includes('Hiệu chỉnh: Đã loại khỏi thống kê'))
})

test('loiThuTuNgay: ngày hết hạn sau khi áp phải ≥ ngày cấp (trộn giá trị sửa với QLVT)', () => {
  assert.equal(loiThuTuNgay({ ngayHetHan: { goc: '2030-01-01', moi: '2019-12-31' } }, { ngayCap: '2020-01-01' }) !== null, true)
  assert.equal(loiThuTuNgay({ ngayHetHan: { goc: '2030-01-01', moi: '2020-01-01' } }, { ngayCap: '2020-01-01' }), null)
  assert.equal(loiThuTuNgay({ tenDonVi: { goc: null, moi: 'A' } }, { ngayCap: null, ngayHetHan: '2020-01-01' }), null)
})

test('trangThaiHc SUA: QLVT lần sau đổi ngày cấp làm ngày hết hạn đã sửa thành ngược → XUNG_DOT (không áp phần ngày)', () => {
  const hc = sua({ ngayHetHan: { goc: '2026-12-31', moi: '2026-06-30' } })
  assert.equal(trangThaiHc(hc, [{ ngayCap: '2026-01-01', ngayHetHan: '2026-12-31' }]).trangThai, 'DANG_AP')
  const x = trangThaiHc(hc, [{ ngayCap: '2026-07-01', ngayHetHan: '2026-12-31' }])
  assert.equal(x.trangThai, 'XUNG_DOT')
  assert.deepEqual(x.truongXungDot, ['ngayHetHan'])
})

test('kiemHangLoat: mặc định chỉ xem trước; ghi thật cần dấu vân tay xem trước; ngày không quá hôm nay; mã theo loại; chặn số CCCD', () => {
  const hn = '2026-12-04'
  const goc = { kieu: 'QUA_HAN', loai: 'PH', lanId: '12', hetHanTruoc: '2026-12-01', lyDo: 'QLVT chưa cập nhật hết hạn' }
  const a = kiemHangLoat(goc, hn)
  assert.ok(a.ok)
  assert.equal(a.ok && a.yc.xemTruoc, true)
  assert.equal(a.ok && a.yc.dauVan, null)
  // ghi thật thiếu / sai dấu vân tay xem trước
  assert.equal(kiemHangLoat({ ...goc, xemTruoc: false }, hn).ok, false)
  assert.equal(kiemHangLoat({ ...goc, xemTruoc: false, dauVan: 37 }, hn).ok, false)
  assert.equal(kiemHangLoat({ ...goc, xemTruoc: false, dauVan: 'ABC' }, hn).ok, false)
  const dv = '0123456789abcdef0123456789abcdef'
  const b = kiemHangLoat({ ...goc, xemTruoc: false, dauVan: dv }, hn)
  assert.ok(b.ok && b.yc.dauVan === dv && !b.yc.xemTruoc)
  // ngày sau hôm nay, ngày sai
  assert.equal(kiemHangLoat({ ...goc, hetHanTruoc: '2026-12-05' }, hn).ok, false)
  assert.equal(kiemHangLoat({ ...goc, hetHanTruoc: '2026-02-30' }, hn).ok, false)
  assert.equal(kiemHangLoat({ ...goc, hetHanTruoc: undefined }, hn).ok, false)
  // BAN_SAO không cần ngày, bỏ ngày gửi kèm
  const c = kiemHangLoat({ ...goc, kieu: 'BAN_SAO', hetHanTruoc: '2030-01-01' }, hn)
  assert.ok(c.ok && c.yc.hetHanTruoc === null)
  // mã: GPKD không có mã; mã lạ bị chặn
  assert.equal(kiemHangLoat({ ...goc, loai: 'GPKD', ma: 'X' }, hn).ok, false)
  assert.equal(kiemHangLoat({ ...goc, ma: 'KHONG_CO' }, hn).ok, false)
  // lý do: ngắn, có dãy số CCCD
  assert.equal(kiemHangLoat({ ...goc, lyDo: 'abc' }, hn).ok, false)
  assert.equal(kiemHangLoat({ ...goc, lyDo: 'theo CCCD 044076001234' }, hn).ok, false)
  // lanId, kiểu sai
  assert.equal(kiemHangLoat({ ...goc, lanId: 12 }, hn).ok, false)
  assert.equal(kiemHangLoat({ ...goc, kieu: 'TAT_CA' }, hn).ok, false)
  assert.equal(kiemHangLoat([], hn).ok, false)
})
