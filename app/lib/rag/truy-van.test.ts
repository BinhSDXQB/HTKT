import { test } from 'node:test'
import assert from 'node:assert/strict'
import { phamViTheoQuyen, gioiHanTopK, cauLenhTimKiem, nhanHieuLuc } from './truy-van'

test('phạm vi tra cứu: chỉ tài khoản thuộc Sở/admin được NỘI BỘ', () => {
  assert.deepEqual(phamViTheoQuyen(false), ['CONG_KHAI'])
  assert.deepEqual(phamViTheoQuyen(true), ['CONG_KHAI', 'NOI_BO_SO'])
})

test('topK kẹp trong [1, 20], số lẻ cắt về nguyên (không lọt vào LIMIT)', () => {
  assert.equal(gioiHanTopK(), 6)
  assert.equal(gioiHanTopK(0), 1)
  assert.equal(gioiHanTopK(-5), 1)
  assert.equal(gioiHanTopK(99), 20)
  assert.equal(gioiHanTopK(6.9), 6)
  assert.equal(gioiHanTopK(Number.NaN), 6)
})

test('SQL: phạm vi đi qua THAM SỐ ($2..), không nối chuỗi; lọc xoá mềm, san_sang, có véc-tơ; phạm vi rỗng → không truy vấn', () => {
  assert.equal(cauLenhTimKiem([]), null)
  const l = cauLenhTimKiem(['CONG_KHAI'], 3)!
  assert.equal(l.soThamSo, 2)
  assert.match(l.sql, /d\."phamVi" IN \(\$2\)/)
  assert.match(l.sql, /d\."deletedAt" IS NULL/)
  assert.match(l.sql, /d\."trangThai" = 'san_sang'/)
  assert.match(l.sql, /c\.embedding IS NOT NULL/)
  assert.match(l.sql, /LIMIT 3$/)
  assert.doesNotMatch(l.sql, /CONG_KHAI|NOI_BO_SO/) // giá trị phạm vi không nằm trong chuỗi SQL
  assert.match(cauLenhTimKiem(['CONG_KHAI', 'NOI_BO_SO'])!.sql, /IN \(\$2, \$3\)/)
})

test('nhãn hiệu lực: hết hiệu lực có văn bản thay thế; dự thảo; chưa xác minh; còn hiệu lực không nhãn', () => {
  assert.match(nhanHieuLuc({ tinhTrangHieuLuc: 'het_hieu_luc', thayTheBoi: 'QĐ 1077/QĐ-BXD ngày 29/6/2026' }), /ĐÃ HẾT HIỆU LỰC — thay thế bởi QĐ 1077\/QĐ-BXD.*KHÔNG dùng làm căn cứ/)
  assert.match(nhanHieuLuc({ tinhTrangHieuLuc: 'het_hieu_luc', thayTheBoi: null }), /^ ⛔ ĐÃ HẾT HIỆU LỰC\. KHÔNG/)
  assert.match(nhanHieuLuc({ tinhTrangHieuLuc: 'du_thao', thayTheBoi: null }), /DỰ THẢO/)
  assert.match(nhanHieuLuc({ tinhTrangHieuLuc: 'can_kiem_chung', thayTheBoi: null }), /CHƯA XÁC MINH/)
  assert.equal(nhanHieuLuc({ tinhTrangHieuLuc: 'con_hieu_luc', thayTheBoi: null }), '')
})
