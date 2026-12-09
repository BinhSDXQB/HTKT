import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  idHopLe, kiemBen, kiemMa, kiemChuThe, kiemQd, canhBaoQd, kiemHuy, kiemBienBan, kiemCamKet, kiemHoanThanh,
  trangThaiCamKet, hanNopBc, kiemBaoCao, soNgay, KIEU_THEO_LOAI,
} from './ben-xe'

const loi = (r: { ok: boolean; loi?: string[] }) => (r.ok ? [] : r.loi!)

test('idHopLe: chỉ số nguyên dương dạng chuỗi', () => {
  assert.ok(idHopLe('14'))
  for (const x of ['0', '01', '-1', '1.5', '1e3', 'abc', '', 14, null, '1234567890123456789']) assert.equal(idHopLe(x), false, String(x))
})

test('soNgay', () => {
  assert.equal(soNgay('2026-12-09', '2027-03-09'), 90)
  assert.throws(() => soNgay('2026-02-30', '2026-03-01'))
})

test('bến: bắt buộc loại + tên; mã và khai thác kèm theo được kiểm', () => {
  const r = kiemBen({ loaiBen: 'KHACH', ten: '  Bến xe   Hoàn Lão ', ma: { ma: '14', tuNgay: '2015-01-01', nguon: 'QĐ 1214/QĐ-SXD' } })
  assert.ok(r.ok)
  assert.equal(r.ok && r.v.ten, 'Bến xe Hoàn Lão')
  assert.equal(r.ok && r.v.ma?.ma, '14')
  assert.ok(loi(kiemBen({ loaiBen: 'TAXI', ten: 'X' })).length >= 2)
  assert.ok(loi(kiemBen({ loaiBen: 'KHACH', ten: 'Bến', khaiThac: { chuTheId: 'abc', tuNgay: '2025-01-01', nguon: 'x' } })).some((s) => s.includes('đơn vị khai thác')))
  assert.ok(loi(kiemBen({ loaiBen: 'KHACH', ten: 'Bến', ma: 'x' })).some((s) => s.includes('đối tượng')))
})

test('mã: ký tự hợp lệ, khoảng ngày đúng chiều, ngày có thật', () => {
  assert.ok(loi(kiemMa({ ma: '1 4', tuNgay: '2025-01-01', nguon: 'x' })).length)
  assert.ok(loi(kiemMa({ ma: '14', tuNgay: '2025-01-02', denNgay: '2025-01-01', nguon: 'x' })).some((s) => s.includes('trước')))
  assert.ok(loi(kiemMa({ ma: '14', tuNgay: '2025-02-30', nguon: 'x' })).length)
  assert.ok(kiemMa({ ma: '14', tuNgay: '2025-01-01', denNgay: '2025-01-01', nguon: 'x' }).ok)
})

test('chủ thể: một trong hai dạng; MST 10 hoặc 10-3 số', () => {
  assert.ok(kiemChuThe({ toChucId: 'tc1' }).ok)
  assert.ok(kiemChuThe({ ten: 'Công ty A', mst: '3100123456-001' }).ok)
  assert.ok(loi(kiemChuThe({ toChucId: 'tc1', ten: 'A B' })).length)
  assert.ok(loi(kiemChuThe({})).length)
  assert.ok(loi(kiemChuThe({ ten: 'Công ty A', mst: '12ab' })).length)
  assert.ok(loi(kiemChuThe({ toChucId: 'tc1', mst: '3100123456' })).length)
})

const QD = { kieu: 'CONG_BO', coQuanBanHanh: 'Sở Xây dựng tỉnh Quảng Trị', soQd: '1214/QĐ-SXD', ngayKy: '2026-10-12', ngayHieuLuc: '2026-10-12',
  chuTheId: '1', loaiBenQuyChuan: '4', dienTichTong: '10.839,7', dtBaiDoCho: '4200', dtBaiDoKhac: 1552, dtPhongCho: '127.8', thayTheQdId: '5' }

test('QĐ Hoàn Lão: hợp lệ, số kiểu Việt Nam đọc đúng', () => {
  const r = kiemQd(QD, 'KHACH')
  assert.ok(r.ok, JSON.stringify(r))
  if (!r.ok) return
  assert.equal(r.v.dienTichTong, 10839.7)
  assert.equal(r.v.dtPhongCho, 127.8)
  assert.equal(r.v.loaiBenQuyChuan, 4)
  assert.deepEqual(r.canhBao, [])
})

test('QĐ: kiểu theo loại bến, công bố cần loại + đơn vị, HUY_BO cần QĐ bị huỷ, ngày', () => {
  assert.ok(loi(kiemQd(QD, 'HANG')).some((s) => /bến xe hàng/i.test(s)))
  assert.ok(loi(kiemQd({ ...QD, kieu: 'TIEP_NHAN_BXH' }, 'KHACH')).length)
  assert.ok(kiemQd({ ...QD, kieu: 'TIEP_NHAN_BXH', thayTheQdId: null }, 'HANG').ok)
  const thieu = loi(kiemQd({ ...QD, loaiBenQuyChuan: null, chuTheId: null }, 'KHACH'))
  assert.ok(thieu.some((s) => s.includes('loại bến')) && thieu.some((s) => s.includes('đơn vị khai thác')))
  assert.ok(loi(kiemQd({ ...QD, kieu: 'HUY_BO', thayTheQdId: null }, 'KHACH')).some((s) => s.includes('huỷ bỏ')))
  assert.ok(loi(kiemQd({ ...QD, ngayHieuLuc: '2026-10-11' }, 'KHACH')).some((s) => s.includes('trước ngày ký')))
  assert.ok(loi(kiemQd({ ...QD, ngayHetHieuLuc: '2030-01-01' }, 'KHACH')).some((s) => s.includes('căn cứ')))
  assert.ok(loi(kiemQd({ ...QD, loaiBenQuyChuan: 7 }, 'KHACH')).length)
  assert.ok(loi(kiemQd({ ...QD, kenhTiepNhan: 'FAX' }, 'KHACH')).length)
  assert.deepEqual(KIEU_THEO_LOAI.HANG, ['TIEP_NHAN_BXH'])
})

test('cảnh báo 90 ngày (TT 36 Đ37 k4a), QĐ công bố ghi ngày hết, công bố lại không thay', () => {
  const tn = { kieu: 'TAM_NGUNG' as const, ngayHieuLuc: '2027-03-15', ngayHetHieuLuc: null, thayTheQdId: null }
  assert.equal(canhBaoQd({ ...tn, ngayDangWeb: null, ngayGuiCuc: null }).length, 1)
  assert.match(canhBaoQd({ ...tn, ngayDangWeb: '2026-12-20', ngayGuiCuc: '2026-12-10' })[0], /Chỉ báo trước 85 ngày/)
  assert.deepEqual(canhBaoQd({ ...tn, ngayDangWeb: '2026-12-15', ngayGuiCuc: '2026-12-15' }), [])
  assert.equal(canhBaoQd({ kieu: 'CONG_BO', ngayHieuLuc: '2026-01-01', ngayHetHieuLuc: '2030-01-01', ngayDangWeb: null, ngayGuiCuc: null, thayTheQdId: null }).length, 1)
  assert.equal(canhBaoQd({ kieu: 'CONG_BO_LAI', ngayHieuLuc: '2026-01-01', ngayHetHieuLuc: null, ngayDangWeb: null, ngayGuiCuc: null, thayTheQdId: null }).length, 1)
  // Cảnh báo đi kèm kết quả hợp lệ, không chặn
  const r = kiemQd({ ...QD, kieu: 'TAM_NGUNG', loaiBenQuyChuan: null, chuTheId: null, thayTheQdId: null }, 'KHACH')
  assert.ok(r.ok && r.canhBao.length === 1)
})

test('huỷ: bảng trong danh sách, lý do ≥ 3 ký tự', () => {
  assert.ok(kiemHuy({ bang: 'qd', id: '3', lyDo: 'Nhập nhầm bến' }).ok)
  assert.ok(loi(kiemHuy({ bang: 'users', id: '3', lyDo: 'abc' })).length)
  assert.ok(loi(kiemHuy({ bang: 'qd', id: '3', lyDo: ' a ' })).length)
})

test('biên bản: bỏ dòng tiêu chí trống, chặn trùng tiêu chí, ngày QĐ đoàn', () => {
  const r = kiemBienBan({
    quyChuan: 'QCVN45_2024', ngayKiemTra: '2026-10-09', qdThanhLapDoan: '1186/QĐ-SXD', ngayQdThanhLap: '2026-10-06',
    loaiDeNghi: '4', ketLuanLoai: '4',
    tieuChi: [{ maTieuChi: 1, thucTeSo: '10.839,7' }, { maTieuChi: 2 }, { maTieuChi: 17, thucTeChu: 'Đang triển khai thực hiện', danhGia: 'DANG_THUC_HIEN' }],
    nhom: [{ ten: 'Khu vực bán vé', nhanXet: 'Đạt yêu cầu' }, { ten: '', nhanXet: '' }],
  })
  assert.ok(r.ok, JSON.stringify(r))
  if (r.ok) { assert.equal(r.v.tieuChi.length, 2); assert.equal(r.v.tieuChi[0].thucTeSo, 10839.7); assert.equal(r.v.nhom.length, 1) }
  assert.ok(loi(kiemBienBan({ quyChuan: 'Q', ngayKiemTra: '2026-10-09', tieuChi: [{ maTieuChi: 1, thucTeSo: 1 }, { maTieuChi: 1, thucTeSo: 2 }] })).some((s) => s.includes('hai lần')))
  assert.ok(loi(kiemBienBan({ quyChuan: 'Q', ngayKiemTra: '2026-10-09', ngayQdThanhLap: '2026-10-10' })).length)
  assert.ok(loi(kiemBienBan({ quyChuan: 'Q', ngayKiemTra: '2026-10-09', nhom: [{ ten: '', nhanXet: 'Đạt' }] })).length)
})

test('cam kết: hạn + căn cứ bắt buộc; trạng thái suy ra từ ngày', () => {
  assert.ok(kiemCamKet({ noiDung: 'Lắp trạm sạc', hanChot: '2026-12-31', canCuHan: '197/CV-TTBX' }).ok)
  assert.ok(loi(kiemCamKet({ noiDung: 'Lắp trạm sạc', hanChot: '2026-12-31' })).length)
  assert.ok(loi(kiemHoanThanh({ id: '1', ngayHoanThanh: '2026-12-20' })).length)
  assert.equal(trangThaiCamKet({ hanChot: '2026-12-31', ngayHoanThanh: null }, '2026-12-09'), 'SAP_HAN')
  assert.equal(trangThaiCamKet({ hanChot: '2027-03-31', ngayHoanThanh: null }, '2026-12-09'), 'CON_HAN')
  assert.equal(trangThaiCamKet({ hanChot: '2026-12-31', ngayHoanThanh: null }, '2027-01-01'), 'QUA_HAN')
  assert.equal(trangThaiCamKet({ hanChot: '2026-12-31', ngayHoanThanh: '2027-01-05' }, '2027-02-01'), 'XONG')
})

test('báo cáo tháng: hạn nộp, kỳ, dòng trống, trùng, cảnh báo muộn', () => {
  assert.equal(hanNopBc('2026-10-01'), '2026-11-19')
  assert.equal(hanNopBc('2026-12-01'), '2027-01-19')
  const r = kiemBaoCao({ chuTheId: '1', ky: '2026-10', ngayNhan: '2026-11-25',
    dong: [{ benId: '3', maChiTieu: 'K_HANH_KHACH', giaTri: '1.234,0' }, { benId: '3', maChiTieu: 'K_XE_NT', giaTri: '' }, { benId: null, maChiTieu: 'K_DON_VI', giaTri: 42 }] })
  assert.ok(r.ok, JSON.stringify(r))
  if (r.ok) { assert.equal(r.v.ky, '2026-10-01'); assert.equal(r.v.dong.length, 2); assert.equal(r.v.dong[0].giaTri, 1234); assert.equal(r.canhBao.length, 1) }
  assert.ok(loi(kiemBaoCao({ chuTheId: '1', ky: '2024-12', ngayNhan: '2025-01-10', dong: [{ maChiTieu: 'K_DON_VI', giaTri: 1 }] })).length)
  assert.ok(loi(kiemBaoCao({ chuTheId: '1', ky: '2026-13', ngayNhan: '2026-11-10', dong: [{ maChiTieu: 'K_DON_VI', giaTri: 1 }] })).length)
  assert.ok(loi(kiemBaoCao({ chuTheId: '1', ky: '2026-10', ngayNhan: '2026-11-10', dong: [{ maChiTieu: 'K_DON_VI', giaTri: '' }] })).some((s) => s.includes('Chưa nhập')))
  assert.ok(loi(kiemBaoCao({ chuTheId: '1', ky: '2026-10', ngayNhan: '2026-11-10', dong: [{ maChiTieu: 'K_DON_VI', giaTri: 1 }, { maChiTieu: 'K_DON_VI', giaTri: 2 }] })).some((s) => s.includes('hai lần')))
  assert.ok(loi(kiemBaoCao({ chuTheId: '1', ky: '2026-10', ngayNhan: '2026-11-10', dong: [{ maChiTieu: 'K_DON_VI', giaTri: -1 }] })).length)
})

test('docSo: quy ước Việt Nam, số mơ hồ bị từ chối (Codex QV-10 API #3)', async () => {
  const { docSo, ngayHopLe } = await import('./ben-xe')
  assert.deepEqual(docSo('10.839,7'), { n: 10839.7 })
  assert.deepEqual(docSo('127.8'), { n: 127.8 })
  assert.deepEqual(docSo('4200'), { n: 4200 })
  assert.deepEqual(docSo('1,234'), { n: 1.234 })
  assert.ok('moHo' in docSo('1.234'))
  assert.ok('moHo' in docSo('4.200.000'))
  for (const x of ['1.23,4', '12.34.5', ' ', 'abc', '1,2,3', '-5']) assert.ok(Number.isNaN((docSo(x) as { n: number }).n), x)
  const r = kiemQd({ ...QD, dtBaiDoCho: '4.200' }, 'KHACH')
  assert.ok(!r.ok && r.loi.some((s) => s.includes('không rõ')))
  assert.ok(ngayHopLe('2026-12-09') && !ngayHopLe('2026-02-30') && !ngayHopLe('2026-12-9') && !ngayHopLe(20261209))
})

test('báo cáo: cảnh báo dựa ngày văn bản trước, ngày nhận chỉ để đối chiếu (Codex QV-10 API #5)', () => {
  const co = (o: Record<string, unknown>) => { const r = kiemBaoCao({ chuTheId: '1', ky: '2026-10', ngayNhan: '2026-11-21', dong: [{ maChiTieu: 'K_DON_VI', giaTri: 1 }], ...o }); assert.ok(r.ok); return r.ok ? r.canhBao : [] }
  assert.match(co({ ngayVanBan: '2026-11-18' })[0] ?? '', /đối chiếu ngày gửi/)
  assert.match(co({ ngayVanBan: '2026-11-20' })[0] ?? '', /Văn bản đề ngày/)
  assert.deepEqual(co({ ngayNhan: '2026-11-19' }), [])
})
