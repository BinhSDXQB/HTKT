/* eslint-disable @typescript-eslint/no-explicit-any -- gói thử là JSON tự do, cố tình làm hỏng từng trường */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  taoToanCanh, kiemTraGoi, soSanhBatThuong, toanCanhTuGoi, laMaHienTai, laMaDonVi, ngayVietNam, chuanTen,
  taoToken, bamToken, docToken, BAT_BUOC_THONG_KE, type CauHinhPhienBan, type GoiChuan,
} from './dong-bo'

const PB: CauHinhPhienBan = { vba: ['VBA_t'], js: ['XH_t'], tuDien: ['DN_v2_20261201'] }
const NOW = new Date('2026-12-02T03:00:00Z') // 10:00 giờ Việt Nam

/** Gói hợp lệ tối thiểu: mỗi chỉ tiêu bắt buộc 1 giấy ngày 03/11/2026. */
function goiMau(): Record<string, any> {
  const phamVi = BAT_BUOC_THONG_KE.map((ma) => ({ ma, tuNgay: '2024-01-01', denNgay: '2026-12-02', tong: 1, soNgayTuongLai: 0, soKhongNgay: 0 }))
  return {
    phienBanGoi: 'QLVT_SYNC_v2',
    syncId: '3f2b8c1e-9a4d-4c6e-8f1a-2b3c4d5e6f70',
    nguon: { vba: 'VBA_t', js: 'XH_t', tuDien: 'DN_v2_20261201' },
    kiemTraNguon: { soTruyVan: 6, timedOut: false, shardLoi: 0, tongChinhXac: true },
    lucBatDau: '2026-12-02T09:50:00+07:00',
    lucKetThuc: '2026-12-02T09:52:00+07:00',
    thongKe: { phamVi, rows: BAT_BUOC_THONG_KE.map((ma) => ['2026-11-03', ma, 1]) },
    hoSo: {
      phamVi: [{ ma: 'QLVTQT_GIA_HAN', tuNgay: '2024-01-01', denNgay: '2026-12-02', tongNhan: 3, tongXong: 2, soNgayTuongLai: 0, soKhongNgay: 0 }],
      rows: [['2026-11-03', 'QLVTQT_GIA_HAN', 2, 1], ['2026-11-04', 'QLVTQT_GIA_HAN', 1, 1]],
    },
    hienTai: { DV_HL: 927, GPKD_HL: 532, LV_HL: 3000, PH_XT_HL: 5000, PH_HD_HL: 2000, PH_CD_HL: 300, PH_TX_HL: 100, HKD_SO_DON_VI: 40, HKD_PH_XT_HL: 60 },
    donVi: [{ mst: '3100123456', ten: '  Công ty  Vận tải A ', loai: 'DN', so: { PH_XT_HL: 5, PH_HD_HL: 2 } }],
  }
}

function loiCua(g: unknown): string[] {
  const r = kiemTraGoi(g, NOW, PB)
  return r.ok ? [] : r.loi
}

test('gói mẫu hợp lệ: chuẩn hoá tên, đủ dòng', () => {
  const r = kiemTraGoi(goiMau(), NOW, PB)
  assert.equal(r.ok, true)
  if (!r.ok) return
  assert.equal(r.goi.thongKe.length, BAT_BUOC_THONG_KE.length)
  assert.equal(r.goi.hoSo.length, 2)
  assert.equal(r.goi.phamVi.length, BAT_BUOC_THONG_KE.length + 1)
  assert.equal(r.goi.donVi.length, 2)
  assert.equal(r.goi.donVi[0].ten, 'Công ty Vận tải A')
  assert.equal(r.goi.hienTai.length, 9)
})

test('phiên bản VBA/JS ngoài danh sách mặc định bị từ chối (fail-closed)', () => {
  const r = kiemTraGoi(goiMau(), NOW)
  assert.equal(r.ok, false)
  if (!r.ok) assert.ok(r.loi.some((l) => l.includes('VBA')) && r.loi.some((l) => l.includes('JS')))
})

test('danh sách mặc định nhận đúng phiên bản Excel, tiện ích và JS đã chạy thật (mở nhận 02/12/2026)', () => {
  for (const vba of ['DB_VBA_v1_20261202', 'EXT_v1_20261202']) {
    const g = goiMau(); g.nguon.vba = vba; g.nguon.js = 'DB_JS_v1_20261202'
    const r = kiemTraGoi(g, NOW)
    assert.ok(r.ok, vba + ': ' + (r.ok ? '' : r.loi.join('; ')))
  }
  const g = goiMau(); g.nguon.vba = 'DB_VBA_v0'; g.nguon.js = 'DB_JS_v1_20261202'
  assert.equal(kiemTraGoi(g, NOW).ok, false)
})

test('khoá lạ, sai phiên bản gói, syncId sai bị từ chối', () => {
  const g = goiMau(); g.thua = 1; g.phienBanGoi = 'v1'; g.syncId = 'abc'
  const l = loiCua(g)
  assert.ok(l.some((x) => x.includes('Khoá không nhận')))
  assert.ok(l.some((x) => x.includes('phienBanGoi')))
  assert.ok(l.some((x) => x.includes('syncId')))
})

test('thời điểm: tương lai, quá 24 giờ, ngày không tồn tại, thiếu múi giờ', () => {
  let g = goiMau(); g.lucKetThuc = '2026-12-02T10:30:00+07:00'
  assert.ok(loiCua(g).some((x) => x.includes('tương lai')))
  g = goiMau(); g.lucBatDau = '2026-11-30T09:00:00+07:00'; g.lucKetThuc = '2026-11-30T09:10:00+07:00'
  assert.ok(loiCua(g).some((x) => x.includes('24 giờ')))
  g = goiMau(); g.lucBatDau = '2026-02-30T09:00:00+07:00'
  assert.ok(loiCua(g).some((x) => x.includes('ISO')))
  g = goiMau(); g.lucBatDau = '2026-12-02T09:00:00'
  assert.ok(loiCua(g).some((x) => x.includes('ISO')))
})

test('thống kê: tổng các ngày phải bằng tổng khai, không tin cờ máy khách', () => {
  const g = goiMau(); g.thongKe.phamVi[0].tong = 2
  assert.ok(loiCua(g).some((x) => x.includes('cộng các ngày 1') && x.includes('tổng 2')))
})

test('thống kê: ngày ngoài phạm vi, sau ngày lấy, trùng dòng, số 0, chỉ tiêu lạ', () => {
  let g = goiMau(); g.thongKe.rows[0][0] = '2023-12-31'
  assert.ok(loiCua(g).some((x) => x.includes('ngoài phạm vi')))
  g = goiMau(); g.thongKe.phamVi[0].denNgay = '2026-12-01'
  assert.ok(loiCua(g).some((x) => x.includes('phải là ngày lấy 2026-12-02')))
  g = goiMau(); g.thongKe.phamVi[0].tuNgay = '2024-01-02'
  assert.ok(loiCua(g).some((x) => x.includes('tuNgay phải ≤ 2024-01-01')))
  g = goiMau(); g.thongKe.rows.push([...g.thongKe.rows[0]]); g.thongKe.phamVi[0].tong = 2
  assert.ok(loiCua(g).some((x) => x.includes('trùng')))
  g = goiMau(); g.thongKe.rows[0][2] = 0
  assert.ok(loiCua(g).some((x) => x.includes('nguyên dương')))
  g = goiMau(); g.thongKe.phamVi.push({ ma: 'PH_ZZ', tuNgay: '2024-01-01', denNgay: '2026-12-01', tong: 0, soNgayTuongLai: 0, soKhongNgay: 0 })
  assert.ok(loiCua(g).some((x) => x.includes('mã không nhận PH_ZZ')))
})

test('thiếu chỉ tiêu bắt buộc', () => {
  const g = goiMau()
  g.thongKe.phamVi = g.thongKe.phamVi.filter((p: any) => p.ma !== 'LV')
  g.thongKe.rows = g.thongKe.rows.filter((r: any) => r[1] !== 'LV')
  delete g.hienTai.LV_HL
  g.hoSo = { phamVi: [{ ma: 'KHAC', tuNgay: '2024-01-01', denNgay: '2026-12-01', tongNhan: 0, tongXong: 0, soNgayTuongLai: 0, soKhongNgay: 0 }], rows: [] }
  const l = loiCua(g)
  assert.ok(l.some((x) => x.includes('thiếu chỉ tiêu bắt buộc LV')))
  assert.ok(l.some((x) => x.includes('hienTai thiếu LV_HL')))
  assert.ok(l.some((x) => x.includes('QLVTQT_GIA_HAN')))
})

test('hồ sơ: tổng nhận/xong phải khớp; dòng 0/0 bị từ chối', () => {
  let g = goiMau(); g.hoSo.phamVi[0].tongXong = 5
  assert.ok(loiCua(g).some((x) => x.includes('2/5') === false && x.includes('≠ tổng 3/5')))
  g = goiMau(); g.hoSo.rows[0] = ['2026-11-03', 'QLVTQT_GIA_HAN', 0, 0]
  assert.ok(loiCua(g).some((x) => x.includes('không cùng bằng 0')))
})

test('mã số hiện tại và theo đơn vị', () => {
  assert.equal(laMaHienTai('PH_XT_HL'), true)
  assert.equal(laMaHienTai('LV_QUA_HAN_CON_HL'), true)
  assert.equal(laMaHienTai('GPKD_HH30'), true)
  assert.equal(laMaHienTai('DV_HL'), true)
  assert.equal(laMaHienTai('HKD_SO_DON_VI'), true)
  assert.equal(laMaHienTai('HKD_PH_XT_HL'), true)
  assert.equal(laMaHienTai('HKD_DV_HL'), false)
  assert.equal(laMaHienTai('HKD_PH_XT_HH30'), false)
  assert.equal(laMaHienTai('LV_KHAC_HL'), false)
  assert.equal(laMaHienTai('PH_ZZ_HL'), false)
  assert.equal(laMaHienTai('BIEN_SO'), false)
  assert.equal(laMaDonVi('PH_XT_HL'), true)
  assert.equal(laMaDonVi('DV_HL'), false)
  assert.equal(laMaDonVi('PH_XT_HH30'), false)
})

test('đơn vị: MST sai, trùng MST, loại lạ (hộ kinh doanh), tên có ký tự điều khiển, khoá thừa', () => {
  let g = goiMau(); g.donVi[0].mst = '12345'
  assert.ok(loiCua(g).some((x) => x.includes('MST sai')))
  g = goiMau(); g.donVi.push({ ...g.donVi[0] })
  assert.ok(loiCua(g).some((x) => x.includes('trùng MST')))
  g = goiMau(); g.donVi[0].loai = 'HKD'
  assert.ok(loiCua(g).some((x) => x.includes('DN hoặc HTX')))
  g = goiMau(); g.donVi[0].ten = 'A\u0007B'
  assert.ok(loiCua(g).some((x) => x.includes('ký tự điều khiển')))
  g = goiMau(); g.donVi[0].bienSo = ['74A-00000']
  assert.ok(loiCua(g).some((x) => x.includes('đúng mst, ten, loai, so')))
  assert.equal(chuanTen('x'.repeat(301)), null)
})

test('ngày Việt Nam của thời điểm UTC', () => {
  assert.equal(ngayVietNam(new Date('2026-12-01T17:00:00Z')), '2026-12-02')
  assert.equal(ngayVietNam(new Date('2026-12-01T16:59:59Z')), '2026-12-01')
})

function toanCanh(g: Record<string, any>): ReturnType<typeof toanCanhTuGoi> {
  const r = kiemTraGoi(g, NOW, PB)
  assert.equal(r.ok, true, r.ok ? '' : r.loi.join('; '))
  return toanCanhTuGoi((r as { goi: GoiChuan }).goi)
}

test('biến động: lần đầu luôn chờ duyệt; giống hệt thì OK', () => {
  const a = toanCanh(goiMau())
  assert.equal(soSanhBatThuong(a, null).length, 1)
  assert.deepEqual(soSanhBatThuong(a, a), [])
})

test('biến động: giảm quá 5%, tăng quá 20%, mất mã, số nhỏ', () => {
  const cu = toanCanh(goiMau())
  let g = goiMau(); g.hienTai.PH_XT_HL = 4700 // -6%
  assert.ok(soSanhBatThuong(toanCanh(g), cu).some((x) => x.startsWith('PH_XT_HL: giảm')))
  g = goiMau(); g.hienTai.PH_XT_HL = 4800 // -4%
  assert.deepEqual(soSanhBatThuong(toanCanh(g), cu), [])
  g = goiMau(); g.hienTai.PH_CD_HL = 361 // +20,3%
  assert.ok(soSanhBatThuong(toanCanh(g), cu).some((x) => x.startsWith('PH_CD_HL: tăng')))
  g = goiMau(); g.hienTai.HKD_PH_XT_HL = 60; delete g.hienTai.HKD_PH_XT_HL
  assert.ok(soSanhBatThuong(toanCanh(g), cu).some((x) => x.includes('HKD_PH_XT_HL')))
  g = goiMau(); g.hienTai.PH_TX_HL = 100; cu.hienTai.set('PH_TX_HL', 15); g.hienTai.PH_TX_HL = 26
  assert.ok(soSanhBatThuong(toanCanh(g), cu).some((x) => x.startsWith('PH_TX_HL: đổi')))
})

test('biến động: số cấp quá khứ đổi nhiều thì chờ duyệt; 2 ngày cuối được phép đổi', () => {
  const g0 = goiMau()
  g0.thongKe.rows.push(['2025-06-01', 'PH_XT', 100]); g0.thongKe.phamVi.find((p: any) => p.ma === 'PH_XT').tong = 101
  const cu = toanCanh(g0)
  // Quá khứ: 100 → 90 (lệch 10 > max(5, 2%)).
  const g1 = goiMau()
  g1.thongKe.rows.push(['2025-06-01', 'PH_XT', 90]); g1.thongKe.phamVi.find((p: any) => p.ma === 'PH_XT').tong = 91
  assert.ok(soSanhBatThuong(toanCanh(g1), cu).some((x) => x.startsWith('TK:PH_XT:')))
  // Ngày gần đây (01/12, trong 2 ngày cuối của phạm vi cũ) thêm 50: không tính.
  const g2 = structuredClone(g0)
  g2.thongKe.rows.push(['2026-12-01', 'PH_XT', 50]); g2.thongKe.phamVi.find((p: any) => p.ma === 'PH_XT').tong = 151
  assert.deepEqual(soSanhBatThuong(toanCanh(g2), cu), [])
})

test('biến động: số doanh nghiệp giảm quá 10%', () => {
  const g0 = goiMau()
  for (let i = 0; i < 9; i++) g0.donVi.push({ mst: '320012345' + i, ten: 'Công ty ' + i, loai: 'DN', so: { PH_XT_HL: 1 } })
  const cu = toanCanh(g0)
  const g1 = goiMau() // còn 1/10
  assert.ok(soSanhBatThuong(toanCanh(g1), cu).some((x) => x.includes('doanh nghiệp/HTX giảm')))
})

test('token: dạng, băm, đọc header', () => {
  const t = taoToken()
  assert.match(t.token, /^qvt_[A-Za-z0-9_-]{43}$/)
  assert.match(t.tienTo, /^qvt_[A-Za-z0-9_-]{4}$/)
  assert.equal(t.hash, bamToken(t.token))
  assert.match(t.hash, /^[0-9a-f]{64}$/)
  assert.notEqual(taoToken().token, t.token)
  assert.equal(docToken('Bearer ' + t.token), t.token)
  assert.equal(docToken('  Bearer ' + t.token + ' '), t.token)
  assert.equal(docToken('Bearer ' + t.token + 'x'), null)
  assert.equal(docToken('Basic ' + t.token), null)
  assert.equal(docToken(null), null)
})

test('kiemTraNguon: thiếu hoặc khai truy vấn không sạch thì từ chối', () => {
  let g = goiMau(); delete g.kiemTraNguon
  assert.ok(loiCua(g).some((x) => x.startsWith('kiemTraNguon')))
  g = goiMau(); g.kiemTraNguon.timedOut = true
  assert.ok(loiCua(g).some((x) => x.startsWith('kiemTraNguon')))
})

test('nhất quán: DN/HTX + hộ kinh doanh không vượt tổng; đơn vị có mã mà tổng thiếu', () => {
  let g = goiMau(); g.donVi[0].so.PH_XT_HL = 4950 // 4950 + 60 > 5000
  assert.ok(loiCua(g).some((x) => x.startsWith('PH_XT_HL: DN/HTX 4950 + hộ kinh doanh 60 > tổng 5000')))
  g = goiMau(); g.donVi[0].so.PH_DL_HL = 1
  assert.ok(loiCua(g).some((x) => x.includes('hienTai thiếu PH_DL_HL')))
  g = goiMau(); g.hienTai.HKD_PH_XT_HL = 5001
  assert.ok(loiCua(g).some((x) => x.startsWith('HKD_PH_XT_HL')))
})

test('tên phải cho thấy là DN/HTX (chặn tên cá nhân gắn nhãn DN)', () => {
  let g = goiMau(); g.donVi[0].ten = 'Nguyễn Văn A'
  assert.ok(loiCua(g).some((x) => x.includes('tên không cho thấy')))
  g = goiMau(); g.donVi[0] = { mst: '3100123457', ten: 'Hợp tác xã vận tải B', loai: 'HTX', so: { PH_XT_HL: 1 } }
  assert.deepEqual(loiCua(g), [])
  g = goiMau(); g.donVi[0].ten = 'CÔNG TY TNHH VẬN TẢI A'
  assert.deepEqual(loiCua(g), [])
})

test('mã thủ tục ngoài danh sách bị từ chối', () => {
  const g = goiMau()
  g.hoSo.phamVi.push({ ma: 'ABC', tuNgay: '2024-01-01', denNgay: '2026-12-02', tongNhan: 0, tongXong: 0, soNgayTuongLai: 0, soKhongNgay: 0 })
  assert.ok(loiCua(g).some((x) => x.includes('mã không nhận ABC')))
})

test('JSON dị dạng không làm hàm kiểm ném lỗi; không phản chiếu ký tự lạ', () => {
  const g = goiMau(); g.syncId = { toString: 1 }; g.nguon.vba = { toString: 1 }; g.thongKe.phamVi[0].ma = { valueOf: 1 }
  const r = kiemTraGoi(g, NOW, PB)
  assert.equal(r.ok, false)
  const g2 = goiMau(); g2['<script>'] = 1
  assert.ok(loiCua(g2).some((x) => x.includes('?script?') && !x.includes('<')))
  assert.equal(kiemTraGoi(null, NOW, PB).ok, false)
  assert.equal(kiemTraGoi([], NOW, PB).ok, false)
})

const TC = (o: Partial<{ tk: [string, string, number][]; hs: [string, string, number, number][]; pv: [string, string, string][]; dv: [string, string, number][]; ht: [string, number][] }>) =>
  taoToanCanh((o.ht ?? []).map(([chiTieu, giaTri]) => ({ chiTieu, giaTri })),
    (o.pv ?? [['THONG_KE', 'PH_XT', '2024-01-01']]).map(([nhom, ma, tuNgay]) => ({ nhom, ma, tuNgay, denNgay: '2026-12-02' })),
    (o.tk ?? []).map(([ngay, chiTieu, soCap]) => ({ ngay, chiTieu, soCap })),
    (o.hs ?? []).map(([ngay, maThuTuc, nhan, xong]) => ({ ngay, maThuTuc, nhan, xong })),
    (o.dv ?? []).map(([mst, chiTieu, giaTri]) => ({ mst, chiTieu, giaTri })))

test('biến động: thu hẹp phạm vi; lệch ngược chiều từng ngày không che nhau', () => {
  const cu = TC({ pv: [['THONG_KE', 'PH_XT', '2023-01-01']], tk: [['2025-01-01', 'PH_XT', 100], ['2025-01-02', 'PH_XT', 100]] })
  assert.ok(soSanhBatThuong(TC({ tk: [['2025-01-01', 'PH_XT', 100], ['2025-01-02', 'PH_XT', 100]] }), cu).some((x) => x.includes('thu hẹp')))
  const cu2 = TC({ tk: [['2025-01-01', 'PH_XT', 100], ['2025-01-02', 'PH_XT', 100]] })
  assert.ok(soSanhBatThuong(TC({ tk: [['2025-01-01', 'PH_XT', 150], ['2025-01-02', 'PH_XT', 50]] }), cu2).some((x) => x.includes('lệch tổng 100')))
})

test('biến động: hồ sơ quá khứ đổi; phân bổ theo đơn vị đổi dù số MST giữ nguyên', () => {
  const pv: [string, string, string][] = [['THONG_KE', 'PH_XT', '2024-01-01'], ['HO_SO', 'QLVTQT_GIA_HAN', '2024-01-01']]
  const cu = TC({ pv, hs: [['2025-03-01', 'QLVTQT_GIA_HAN', 20, 20]] })
  const l = soSanhBatThuong(TC({ pv, hs: [['2025-03-01', 'QLVTQT_GIA_HAN', 20, 2]] }), cu)
  assert.ok(l.some((x) => x.startsWith('HSX:QLVTQT_GIA_HAN')))
  assert.ok(!l.some((x) => x.startsWith('HSN:')))
  const dv0 = TC({ dv: [['3100000001', 'PH_XT_HL', 50], ['3100000002', 'PH_XT_HL', 50]] })
  const dv1 = TC({ dv: [['3100000001', 'PH_XT_HL', 90], ['3100000002', 'PH_XT_HL', 10]] })
  assert.ok(soSanhBatThuong(dv1, dv0).some((x) => x.startsWith('Phân bổ theo doanh nghiệp')))
  assert.deepEqual(soSanhBatThuong(dv0, dv0), [])
})

test('vòng 2: tuNgay trước 2015 bị bộ kiểm từ chối (khớp CHECK CSDL); thủ tục QLVT bịa bị từ chối', () => {
  let g = goiMau(); g.thongKe.phamVi[0].tuNgay = '2014-12-31'
  assert.ok(loiCua(g).some((x) => x.includes('tuNgay/denNgay sai')))
  g = goiMau(); g.hoSo.phamVi.push({ ma: 'QLVTQT_BIA', tuNgay: '2024-01-01', denNgay: '2026-12-02', tongNhan: 0, tongXong: 0, soNgayTuongLai: 0, soKhongNgay: 0 })
  assert.ok(loiCua(g).some((x) => x.includes('mã không nhận QLVTQT_BIA')))
  g = goiMau(); g.donVi[0].mst = '12345'
  assert.ok(loiCua(g).some((x) => x === 'donVi[0]: MST sai dạng'))
})

test('vòng 2: phiên cũ chưa có đơn vị, phiên mới có phân bổ lớn → chờ duyệt', () => {
  const rong = TC({})
  const co = TC({ dv: [['3100000001', 'PH_XT_HL', 500]] })
  assert.ok(soSanhBatThuong(co, rong).some((x) => x.startsWith('Phân bổ theo doanh nghiệp')))
  assert.deepEqual(soSanhBatThuong(TC({ dv: [['3100000001', 'PH_XT_HL', 5]] }), rong), [])
})

test('tên hiển thị chỉ tiêu; mã chưa rõ nghĩa giữ nguyên mã', async () => {
  const { tenChiTieu } = await import('./dong-bo')
  assert.equal(tenChiTieu('PH_XT_HL'), 'Phù hiệu xe tải còn hiệu lực')
  assert.equal(tenChiTieu('LV_QUA_HAN_CON_HL'), 'Giấy phép liên vận Việt – Lào đã quá ngày hết hạn nhưng QLVT vẫn ghi còn hiệu lực')
  assert.equal(tenChiTieu('HKD_PH_XT_HL'), 'Phù hiệu xe tải còn hiệu lực (của hộ kinh doanh, gộp)')
  assert.equal(tenChiTieu('PH_TC_HL'), 'PH_TC còn hiệu lực')
  assert.equal(tenChiTieu('GPKD'), 'Giấy phép kinh doanh vận tải')
})

/** Gói v3 nhất quán dựng từ gói mẫu: mọi đơn vị, xe, phù hiệu thuộc doanh nghiệp ở Quảng Bình cũ. */
async function goiV3(): Promise<Record<string, any>> {
  const { MA_TONG_HOP, MA_PHU_HIEU } = await import('./tong-hop-don-vi')
  const g = goiMau()
  g.phienBanGoi = 'QLVT_SYNC_v3'
  const ht: Record<string, number> = { DV_HL: 927, GPKD_HL: 532, LV_HL: 3000 }
  for (const k of MA_TONG_HOP) ht[k] = 0
  const ph: Record<string, number> = { XT: 5000, HD: 2000, CD: 300, TX: 100 }
  for (const m of MA_PHU_HIEU) {
    ht[`PH_${m}_HL`] = ph[m] ?? 0
    ht[`TH_PH_${m}_DN`] = ph[m] ?? 0
    ht[`TH_PH_${m}_KV_QB`] = ph[m] ?? 0
  }
  Object.assign(ht, { TH_DV_DN: 927, TH_DV_DN_TT_HD: 927, TH_DV_DN_KV_QB: 927, TH_GPKD_DN: 532, TH_XE: 7000, TH_XE_DN: 7000,
    TH_XE_KV_QB: 7000, TH_LV_LAO: 3000, TH_LV_CK_TAT_CA: 3000 })
  g.hienTai = ht
  g.donVi = [{ mst: '3100123456', ten: 'Công ty vận tải A', loai: 'DN', so: { PH_XT_HL: 5, XE_HL: 3, GPKD_HL: 1 } }]
  return g
}

test('v3 (VT-06): gói nhất quán đạt; mã HKD_* cũ bị từ chối; tổng hợp lệch bị từ chối', async () => {
  assert.deepEqual(loiCua(await goiV3()), [])
  let g = await goiV3(); g.hienTai.HKD_SO_DON_VI = 40
  assert.ok(loiCua(g).some((x) => x.includes('gói v3 không dùng mã HKD_SO_DON_VI')))
  g = await goiV3(); g.hienTai.TH_XE_HTX = 1
  assert.ok(loiCua(g).some((x) => x.startsWith('Phương tiện theo loại đơn vị')))
  g = await goiV3(); g.donVi[0].so.LV_HL = 1
  assert.ok(loiCua(g).some((x) => x.includes('mã không nhận LV_HL')))
  g = goiMau(); g.hienTai.TH_XE = 1
  assert.ok(loiCua(g).some((x) => x.includes('mã không nhận TH_XE')), 'gói v2 không nhận mã TH_')
})

test('v3 (VT-06): lần đầu có số tổng hợp thì chờ duyệt; chuyển xe giữa loại đơn vị dù tổng giữ nguyên thì chờ duyệt', async () => {
  const v3 = toanCanh(await goiV3())
  assert.ok(soSanhBatThuong(v3, toanCanh(goiMau())).some((x) => x.startsWith('Lần đầu có số tổng hợp')))
  assert.deepEqual(soSanhBatThuong(v3, v3), [])
  const g = await goiV3(); g.hienTai.TH_XE_DN = 4000; g.hienTai.TH_XE_HTX = 3000
  const l = soSanhBatThuong(toanCanh(g), v3)
  assert.ok(l.some((x) => x.startsWith('TH_XE_DN: giảm')) && l.some((x) => x.startsWith('TH_XE_HTX: đổi')), l.join('; '))
  assert.ok(!l.some((x) => x.startsWith('TH_XE:')), 'tổng TH_XE không đổi')
})
