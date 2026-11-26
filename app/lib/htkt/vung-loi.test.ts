import { test } from 'node:test'
import assert from 'node:assert/strict'
import { laVungLoi, nghiSaiDonViDuong, VUNG_LOI_DO_THI } from './vung-loi'

test('Vùng lõi (dự phòng khi cột vungLoi trống): phường; xã có thị trấn/thị xã cũ ở trụ sở hoặc danh sách trước sắp xếp; xã khác thì không', () => {
  assert.equal(laVungLoi({ name: 'Phường Đông Hà' }), true)
  assert.equal(laVungLoi({ name: 'Xã Bến Quan', trungTamHc: 'UBND thị trấn Bến Quan (cũ)' }), true)
  assert.equal(laVungLoi({ name: 'Xã Cam Lộ', truocSapNhap: 'Thị trấn Cam Lộ, Xã Cam Thành' }), true)
  assert.equal(laVungLoi({ name: 'Xã Mẫu', trungTamHc: 'UBND xã Mẫu (cũ)', truocSapNhap: 'Xã A, Xã B' }), false)
  assert.equal(laVungLoi({ name: 'Xã Mẫu', trungTamHc: null, truocSapNhap: null }), false)
})

test('Đường ≥ 20 km ngoài phường đô thị lớn: chỉ đánh dấu nghi sai đơn vị', () => {
  assert.equal(nghiSaiDonViDuong('Xã Mẫu', 260), true)
  assert.equal(nghiSaiDonViDuong('Phường Đồng Hới', 25), false)
  assert.equal(nghiSaiDonViDuong('Xã Mẫu', 19.9), false)
  assert.equal(nghiSaiDonViDuong('Xã Mẫu', null), false)
})

test('Vùng lõi theo cột vungLoi (mig 032) được ưu tiên hơn mô tả — xã ngoại thị Ba Đồn cũ là vùng lõi', () => {
  assert.equal(VUNG_LOI_DO_THI.length, 3)
  // Nam Ba Đồn / Nam Gianh: mô tả không có "thị trấn/thị xã" nhưng mig 032 xếp "Thuộc đô thị (phần xã)"
  assert.equal(laVungLoi({ name: 'Xã Nam Gianh', vungLoi: 'Thuộc đô thị (phần xã)', trungTamHc: 'UBND xã Mẫu (cũ)' }), true)
  assert.equal(laVungLoi({ name: 'Phường Mẫu', vungLoi: 'Lõi đô thị' }), true)
  assert.equal(laVungLoi({ name: 'Xã Mẫu', vungLoi: 'Bán đô thị (thị trấn)' }), true)
  // Cột có giá trị khác nhóm đô thị → không, kể cả khi mô tả nhắc "thị trấn"
  assert.equal(laVungLoi({ name: 'Xã Mẫu', vungLoi: 'Nông thôn', truocSapNhap: 'Thị trấn A, Xã B' }), false)
  assert.equal(laVungLoi({ name: 'Đặc khu Cồn Cỏ', vungLoi: 'Đặc khu' }), false)
  // Cột trống/khoảng trắng → dùng mô tả
  assert.equal(laVungLoi({ name: 'Xã Mẫu', vungLoi: '  ', truocSapNhap: 'Thị trấn A' }), true)
  assert.equal(laVungLoi({ name: 'Xã Mẫu', vungLoi: null }), false)
})
