import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  kiemTraDotVao, kiemTraLopVao, kiemTraDangKyVao, kiemTraHocVienVao, kiemTraKetQuaVao, kiemTraQdVao, kiemTraGcnVao,
  maHopLe, trangThaiDot,
} from './tap-huan-vao'

const ID = '11111111-2222-4333-8444-555555555555'

test('đợt: bắt buộc tên + ngày, kết thúc không trước bắt đầu', () => {
  const r = kiemTraDotVao({ ten: '  Khoá 02-2026 ', ngayBatDau: '2026-12-20', ngayKetThuc: '2026-12-22' })
  assert.ok(r.ok)
  if (r.ok) { assert.equal(r.v.ten, 'Khoá 02-2026'); assert.equal(r.v.hinhThuc, 'TRUC_TIEP') }
  const s = kiemTraDotVao({ ten: '', ngayBatDau: '2026-12-22', ngayKetThuc: '2026-12-20' })
  assert.ok(!s.ok)
  if (!s.ok) { assert.ok(s.loi.some((l) => l.includes('tên đợt'))); assert.ok(s.loi.some((l) => l.includes('kết thúc'))) }
  assert.ok(!kiemTraDotVao({ ten: 'x', ngayBatDau: '2026-02-30', ngayKetThuc: '2026-03-01' }).ok)
})

test('đợt: số và ngày văn bản đi cặp; thông báo muộn chỉ cảnh báo', () => {
  const r = kiemTraDotVao({ ten: 'x', ngayBatDau: '2026-12-20', ngayKetThuc: '2026-12-22', soQdToChuc: '1351/QĐ-SXD' })
  assert.ok(!r.ok && r.loi.some((l) => l.includes('QĐ tổ chức')))
  const m = kiemTraDotVao({ ten: 'x', ngayBatDau: '2026-12-20', ngayKetThuc: '2026-12-22', soVbThongBao: '1/TB', ngayThongBao: '2026-11-25' })
  assert.ok(m.ok && m.canhBao.length === 1 && m.canhBao[0].includes('2026-11-20'))
  const d = kiemTraDotVao({ ten: 'x', ngayBatDau: '2026-12-20', ngayKetThuc: '2026-12-22', soVbThongBao: '1/TB', ngayThongBao: '2026-11-20' })
  assert.ok(d.ok && d.canhBao.length === 0)
})

test('lớp: tổng giờ học tối thiểu 22 (khung Đ12 k2)', () => {
  assert.ok(!kiemTraLopVao({ ten: 'L1', tongGioHoc: 21 }).ok)
  const r = kiemTraLopVao({ ten: 'L1', chuyenNganh: 'HANG_HOA', canBoTapHuan: [' A ', ''] })
  assert.ok(r.ok && r.v.tongGioHoc === 22 && r.v.canBoTapHuan.length === 1 && r.v.chuyenNganh === 'HANG_HOA')
  assert.ok(!kiemTraLopVao({ ten: 'L1', chuyenNganh: 'XE_MAY' }).ok)
})

test('đơn vị đăng ký: nhận muộn chỉ cảnh báo', () => {
  const r = kiemTraDangKyVao({ tenDonVi: 'HTX thử', ngayNhanDanhSach: '2026-12-05' }, '2026-12-20')
  assert.ok(r.ok && r.canhBao.length === 1)
})

test('học viên: số định danh bỏ khoảng trắng, 9 hoặc 12 số; mã lớp phải là UUID', () => {
  const r = kiemTraHocVienVao({ hoTen: 'Người thử', soDinhDanh: '000 000 000 001', lopId: ID })
  assert.ok(r.ok && r.v.soDinhDanh === '000000000001')
  assert.ok(!kiemTraHocVienVao({ hoTen: 'x', soDinhDanh: '12345' }).ok)
  assert.ok(!kiemTraHocVienVao({ hoTen: 'x', lopId: "1' or '1'='1" }).ok)
  assert.ok(!kiemTraHocVienVao({ hoTen: '   ' }).ok)
})

test('kết quả: điểm 0–10, tối đa 2 chữ số thập phân, chấp nhận dấu phẩy', () => {
  const r = kiemTraKetQuaVao({ hocVienId: ID, ngayKiemTra: '2026-12-22', diem: '7,5' })
  assert.ok(r.ok && r.v.diem === 7.5)
  assert.ok(!kiemTraKetQuaVao({ hocVienId: ID, ngayKiemTra: '2026-12-22', diem: 10.5 }).ok)
  assert.ok(!kiemTraKetQuaVao({ hocVienId: ID, ngayKiemTra: '2026-12-22', diem: 7.125 }).ok)
  assert.ok(!kiemTraKetQuaVao({ hocVienId: ID, ngayKiemTra: '2026-12-22', diem: '' }).ok)
})

test('QĐ công nhận / GCN: ngày từ 10/8/2026, danh sách kết quả không rỗng, bỏ trùng', () => {
  assert.ok(!kiemTraQdVao({ soQd: '1/QĐ', ngayQd: '2026-08-09', ketQuaIds: [ID] }).ok)
  const r = kiemTraQdVao({ soQd: '1/QĐ', ngayQd: '2026-12-23', ketQuaIds: [ID, ID] })
  assert.ok(r.ok && r.v.ketQuaIds.length === 1)
  assert.ok(!kiemTraGcnVao({ ngayCap: '2026-12-23', ketQuaIds: [] }).ok)
  assert.ok(!kiemTraGcnVao({ ngayCap: '2026-12-23', ketQuaIds: ['x'] }).ok)
})

test('mã hợp lệ và trạng thái đợt suy ra từ dữ liệu', () => {
  assert.ok(maHopLe(ID) && !maHopLe('abc') && !maHopLe(1))
  const d = { ngayBatDau: '2026-12-20', ngayKetThuc: '2026-12-22', soQdToChuc: null, soQdCongNhan: 0 }
  assert.equal(trangThaiDot(d, '2026-12-01'), 'KE_HOACH')
  assert.equal(trangThaiDot({ ...d, soQdToChuc: '1/QĐ' }, '2026-12-01'), 'DA_CO_QD_TO_CHUC')
  assert.equal(trangThaiDot(d, '2026-12-21'), 'DANG_HOC')
  assert.equal(trangThaiDot(d, '2026-12-23'), 'DA_KET_THUC')
  assert.equal(trangThaiDot({ ...d, soQdCongNhan: 1 }, '2026-12-23'), 'DA_CONG_NHAN')
})
