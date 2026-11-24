import { test } from 'node:test'
import assert from 'node:assert/strict'
import { laVungLoi, nghiSaiDonViDuong } from './vung-loi'

test('Vùng lõi: phường; xã có thị trấn/thị xã cũ ở trụ sở hoặc danh sách trước sắp xếp; xã khác thì không', () => {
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
