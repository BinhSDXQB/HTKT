import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  kiemTaoBang, kiemMau, kiemNhanBan, kiemThaoTacBang, quyTacSuaO, dungBang, doiThuTu, dongCuaChieu, ngayMoc, KHOA_TONG,
  type HangLuu, type OLuu,
} from './bang-tong-hop'

// Dữ liệu bịa.

test('kiemMau: giữ thứ tự chuẩn của chỉ tiêu; GPKD không có chiều MA; cột trùng/lạ/rỗng bị từ chối', () => {
  const loi: string[] = []
  assert.deepEqual(kiemMau(loi, { loai: 'PH', hang: 'MA', cot: ['SO_DON_VI', 'TONG', 'HET_30'] }), { loai: 'PH', hang: 'MA', cot: ['TONG', 'HET_30', 'SO_DON_VI'] })
  assert.equal(loi.length, 0)
  for (const m of [
    { loai: 'GPKD', hang: 'MA', cot: ['TONG'] }, { loai: 'PH', hang: 'MA', cot: ['TONG', 'TONG'] }, { loai: 'PH', hang: 'MA', cot: [] },
    { loai: 'PH', hang: 'MA', cot: ['XYZ'] }, { loai: 'XX', hang: 'MA', cot: ['TONG'] }, { loai: 'PH', hang: 'TINH', cot: ['TONG'] }, null, [],
  ]) {
    const l: string[] = []
    assert.equal(kiemMau(l, m), null, JSON.stringify(m))
    assert.ok(l.length > 0)
  }
})

test('kiemTaoBang: hợp lệ; kỳ ngược, ngày sai, tên ngắn, ghi chú có CCCD bị từ chối', () => {
  const a = kiemTaoBang({ ten: '  Báo cáo phù hiệu tháng 11 ', kyTu: '2026-11-01', kyDen: '2026-11-30', mau: { loai: 'LV', hang: 'MA', cot: ['TONG'] } })
  assert.ok(a.ok)
  if (a.ok) { assert.equal(a.vao.ten, 'Báo cáo phù hiệu tháng 11'); assert.equal(a.vao.ghiChu, null) }
  const sai = [
    { ten: 'Bảng', kyTu: '2026-12-01', kyDen: '2026-11-30', mau: { loai: 'LV', hang: 'MA', cot: ['TONG'] } },
    { ten: 'Bảng', kyTu: '2026-02-30', kyDen: '2026-03-01', mau: { loai: 'LV', hang: 'MA', cot: ['TONG'] } },
    { ten: 'B', kyTu: '2026-11-01', kyDen: '2026-11-30', mau: { loai: 'LV', hang: 'MA', cot: ['TONG'] } },
    { ten: 'Bảng thử', kyTu: '2026-11-01', kyDen: '2026-11-30', ghiChu: 'chủ xe CCCD 044076001234', mau: { loai: 'LV', hang: 'MA', cot: ['TONG'] } },
    { ten: 'Bảng thử', kyTu: '2010-01-01', kyDen: '2026-11-30', mau: { loai: 'LV', hang: 'MA', cot: ['TONG'] } },
  ]
  for (const s of sai) assert.equal(kiemTaoBang(s).ok, false, JSON.stringify(s))
})

test('kiemNhanBan: bản sửa không đổi kỳ; kỳ mới phải có kỳ', () => {
  assert.ok(kiemNhanBan({ tuBangId: '5', cach: 'BAN_SUA' }).ok)
  assert.equal(kiemNhanBan({ tuBangId: '5', cach: 'BAN_SUA', kyTu: '2026-01-01', kyDen: '2026-01-31' }).ok, false)
  assert.equal(kiemNhanBan({ tuBangId: '5', cach: 'KY_MOI' }).ok, false)
  assert.ok(kiemNhanBan({ tuBangId: '5', cach: 'KY_MOI', kyTu: '2026-12-01', kyDen: '2026-12-31', ten: 'Tháng 12' }).ok)
  assert.equal(kiemNhanBan({ tuBangId: '0', cach: 'KY_MOI', kyTu: '2026-12-01', kyDen: '2026-12-31' }).ok, false)
})

test('kiemThaoTacBang: SUA_O số nguyên 0..1e9 hoặc null; thiếu phienBan; thao tác lạ; xoá cần lý do', () => {
  assert.ok(kiemThaoTacBang({ phienBan: 3, thaoTac: 'SUA_O', hangId: '7', cot: 'TONG', giaTri: 12, lyDo: 'Theo sổ cấp' }).ok)
  assert.ok(kiemThaoTacBang({ phienBan: 3, thaoTac: 'SUA_O', hangId: '7', cot: 'TONG', giaTri: null }).ok)
  for (const b of [
    { phienBan: 3, thaoTac: 'SUA_O', hangId: '7', cot: 'TONG', giaTri: -1 },
    { phienBan: 3, thaoTac: 'SUA_O', hangId: '7', cot: 'TONG', giaTri: 1.5 },
    { phienBan: 3, thaoTac: 'SUA_O', hangId: '7', cot: 'TONG', giaTri: '12' },
    { phienBan: 3, thaoTac: 'SUA_O', hangId: '7', cot: 'TONG' },
    { phienBan: 3, thaoTac: 'SUA_O', hangId: '7', cot: 'ABC', giaTri: 1 },
    { phienBan: 3, thaoTac: 'SUA_O', hangId: 'x', cot: 'TONG', giaTri: 1 },
    { phienBan: 3, thaoTac: 'SUA_O', hangId: '7', cot: 'TONG', giaTri: 1, lyDo: 'CCCD 044 076 001 234' },
    { thaoTac: 'CHOT' }, { phienBan: 0, thaoTac: 'CHOT' }, { phienBan: 1, thaoTac: 'LAM_GI' },
    { phienBan: 1, thaoTac: 'XOA' }, { phienBan: 1, thaoTac: 'XOA', lyDo: 'x' },
    { phienBan: 1, thaoTac: 'THEM_HANG', nhan: 'Địa phương báo', nguon: '' },
    { phienBan: 1, thaoTac: 'SUA_TIEU_DE' }, { phienBan: 1, thaoTac: 'AN_HANG', hangId: '2', an: 'co' },
  ]) assert.equal(kiemThaoTacBang(b).ok, false, JSON.stringify(b))
  assert.ok(kiemThaoTacBang({ phienBan: 1, thaoTac: 'THEM_HANG', nhan: 'Xe buýt do xã báo', nguon: 'Công văn UBND xã 11/2026' }).ok)
  assert.ok(kiemThaoTacBang({ phienBan: 1, thaoTac: 'XOA', lyDo: 'Lập nhầm kỳ' }).ok)
})

test('quyTacSuaO: dòng tổng chỉ sửa cột số đơn vị; số tính cần lý do; bằng số tính = bỏ sửa; dòng tự nhập tự do', () => {
  const thuong = { khoa: 'DN', tuNhap: false }
  assert.deepEqual(quyTacSuaO({ khoa: KHOA_TONG, tuNhap: false }, 'TONG', 10, 12, 'x lý do'), { loi: 'Dòng tổng của cột này là tổng các dòng đang hiện: sửa ở từng dòng' })
  assert.deepEqual(quyTacSuaO({ khoa: KHOA_TONG, tuNhap: false }, 'SO_DON_VI', 10, 12, 'Đếm lại tay'), { giaTriSua: 12, lyDo: 'Đếm lại tay' })
  assert.ok('loi' in quyTacSuaO(thuong, 'TONG', 10, 12, null))
  assert.deepEqual(quyTacSuaO(thuong, 'TONG', 10, 10, 'trùng số tính'), { xoaSua: true })
  assert.deepEqual(quyTacSuaO(thuong, 'TONG', 10, null, null), { xoaSua: true })
  assert.deepEqual(quyTacSuaO({ khoa: null, tuNhap: true }, 'TONG', null, 5, null), { giaTriSua: 5, lyDo: null })
  assert.deepEqual(quyTacSuaO({ khoa: null, tuNhap: true }, 'TONG', null, null, null), { xoaSua: true })
})

const H = (id: string, khoa: string | null, thuTu: number, x: Partial<HangLuu> = {}): HangLuu =>
  ({ id, khoa, nhan: khoa ?? 'Tự nhập', thuTu, tuNhap: khoa === null, an: false, nguon: khoa === null ? 'Xã báo' : null, ...x })
const O = (hangId: string, cot: string, tinh: number | null, x: Partial<OLuu> = {}): OLuu =>
  ({ hangId, cot, giaTriTinh: tinh, giaTriTinhLucSua: null, giaTriSua: null, lyDo: null, suaBoi: null, suaLuc: null, ...x })

test('dungBang: số sửa tay thắng; xung đột khi tính lại khác số lúc sửa; dòng tổng = tổng dòng đang hiện; số đơn vị không cộng dồn', () => {
  const hang = [H('1', 'DN', 10), H('2', 'HTX', 20), H('3', 'HKD', 30, { an: true }), H('4', null, 40), H('9', KHOA_TONG, 1000)]
  const o = [
    O('1', 'TONG', 100), O('1', 'SO_DON_VI', 40),
    O('2', 'TONG', 50, { giaTriSua: 45, giaTriTinhLucSua: 48, lyDo: 'Loại 5 giấy trùng', suaBoi: 'A', suaLuc: 'x' }), O('2', 'SO_DON_VI', 9),
    O('3', 'TONG', 7), O('3', 'SO_DON_VI', 7),
    O('4', 'TONG', null, { giaTriSua: 3, suaBoi: 'A', suaLuc: 'x' }),
    O('9', 'TONG', 157), O('9', 'SO_DON_VI', 52, { giaTriSua: 50, giaTriTinhLucSua: 52, lyDo: 'Gộp 2 đơn vị đổi tên', suaBoi: 'A', suaLuc: 'x' }),
  ]
  const b = dungBang(hang, o, ['TONG', 'SO_DON_VI'])
  assert.deepEqual(b.dong.map((d) => d.hang.id), ['1', '2', '3', '4'])
  const htx = b.dong[1].o.TONG
  assert.equal(htx.giaTri, 45); assert.equal(htx.nguon, 'SUA'); assert.equal(htx.xungDot, true); assert.equal(htx.tinhLucSua, 48)
  assert.equal(b.dong[3].o.TONG.nguon, 'TU_NHAP'); assert.equal(b.dong[3].o.SO_DON_VI.giaTri, null)
  // tổng = 100 + 45 + 3 (HKD ẩn không tính; dòng tự nhập SO_DON_VI trống tính 0)
  assert.equal(b.tong!.o.TONG.giaTri, 148); assert.equal(b.tong!.o.TONG.nguon, 'CONG')
  assert.equal(b.tong!.o.SO_DON_VI.giaTri, 50); assert.equal(b.tong!.o.SO_DON_VI.nguon, 'SUA'); assert.equal(b.tong!.o.SO_DON_VI.xungDot, false)
  assert.equal(b.soXungDot, 1); assert.equal(b.soSuaTay, 2) // HTX TONG + tổng SO_DON_VI (dòng tự nhập không tính là sửa tay)
  // thiếu ô → số tính 0 (dòng chiều hàng không có giấy)
  assert.equal(dungBang([H('5', 'CPL', 10)], [], ['TONG']).dong[0].o.TONG.giaTri, 0)
})

test('doiThuTu: đổi chỗ, đánh lại 10/20/30, dòng tổng giữ cuối, ở mép không đổi', () => {
  const hang = [H('1', 'DN', 10), H('2', 'HTX', 10), H('3', 'HKD', 30), H('9', KHOA_TONG, 1000)]
  assert.deepEqual(doiThuTu(hang, '3', 'LEN'), [['3', 20], ['2', 30]])
  assert.deepEqual(doiThuTu(hang, '1', 'LEN'), [])
  assert.deepEqual(doiThuTu(hang, '3', 'XUONG'), [])
  assert.deepEqual(doiThuTu(hang, '9', 'LEN'), [])
})

test('dongCuaChieu + ngayMoc', () => {
  assert.equal(dongCuaChieu({ loai: 'PH', hang: 'MA' }).length, 11)
  assert.deepEqual(dongCuaChieu({ loai: 'LV', hang: 'MA' }).map((x) => x.khoa), ['LAO', 'CPC', 'LAO_CPC', 'KHAC'])
  assert.deepEqual(dongCuaChieu({ loai: 'GPKD', hang: 'KHU_VUC' }).map((x) => x.khoa), ['QB', 'QT', 'KXD'])
  assert.equal(dongCuaChieu({ loai: 'GPKD', hang: 'MA' }).length, 0)
  assert.equal(ngayMoc('2026-11-30', '2026-12-04'), '2026-11-30')
  assert.equal(ngayMoc('2026-12-31', '2026-12-04'), '2026-12-04')
})
