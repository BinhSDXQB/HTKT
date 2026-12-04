import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dungSoQlvt, canhBaoHetHan, khoaMst, chuanBien, soNgay, congThang, type DongSo } from './so-qlvt'

const HN = '2026-12-04'
let stt = 0
function g(o: Partial<DongSo>): DongSo {
  return {
    stt: ++stt, soGiay: null, bienSo: null, mst: null, tenDonVi: null, loaiDonVi: 'DN', khuVuc: 'QT', maLoai: null, mauPhuHieu: null,
    capLanThu: null, loaiHinh: null, cuaKhau: null, hanNgach: null, ngayCap: '2024-01-01', ngayHetHan: '2028-01-01', ...o,
  }
}
const sheet = (r: ReturnType<typeof dungSoQlvt>, ten: string) => r.sheet.find((s) => s.ten === ten)!
const cot = (r: ReturnType<typeof dungSoQlvt>, ten: string, tenCot: string) => {
  const s = sheet(r, ten)
  const i = s.cot.indexOf(tenCot)
  assert.ok(i >= 0, `${ten} thiếu cột ${tenCot}`)
  return s.dong.map((d) => d[i])
}

test('hàm phụ: ngày, biển số, MST bị che', () => {
  assert.equal(soNgay('2026-12-04', '2026-12-31'), 27)
  assert.equal(soNgay('2026-12-04', '2026-11-04'), -30)
  assert.equal(chuanBien('73B-008.93'), '73B00893')
  assert.equal(chuanBien(' - '), null)
  assert.equal(khoaMst('3100-946-251'), '3100946251')
  assert.equal(khoaMst('194***596'), null) // CMND/CCCD đã che ở tiện ích → không dùng để ghép
  assert.equal(canhBaoHetHan(null, HN), 'Không ghi hạn')
  assert.equal(canhBaoHetHan('2026-11-04', HN), 'Quá hạn 30 ngày nhưng QLVT vẫn ghi còn hiệu lực')
  assert.equal(canhBaoHetHan('2027-02-02', HN), 'Còn 60 ngày hết hạn')
  assert.equal(canhBaoHetHan('2027-02-03', HN), '')
})

test('đủ sheet theo thứ tự tệp VBA, mỗi sheet dữ liệu một dòng mỗi giấy', () => {
  const ds = {
    PH: [g({ soGiay: 'XT1', bienSo: '73C01487', mst: '3100000001', tenDonVi: 'Công ty A', maLoai: 'XT' }),
      g({ soGiay: 'DL1', bienSo: '73F00080', mst: '3100000001', tenDonVi: 'Công ty A', maLoai: 'DL' })],
    GPKD: [g({ soGiay: 'GP1', mst: '3100000001', tenDonVi: 'Công ty A' })],
    QT: [g({ soGiay: 'QT1', mst: '3100000001', tenDonVi: 'Công ty A', maLoai: 'LAO', loaiHinh: 'Hành khách' })],
    LV: [g({ soGiay: 'LV1', bienSo: '74A06424, 74A09234', tenDonVi: null, maLoai: 'LAO', cuaKhau: 'TAT_CA' })],
  }
  const r = dungSoQlvt(ds, HN)
  assert.deepEqual(r.sheet.map((s) => s.ten), ['Phuhieu', 'GPKD', 'GPVTQT', 'GP_Lienvan', 'Bienhieu', 'Tonghop', 'GPKD_PhuongTien'])
  assert.equal(sheet(r, 'Phuhieu').dong.length, 2)
  assert.equal(sheet(r, 'Bienhieu').dong.length, 1, 'Bienhieu = mã DL')
  assert.deepEqual(cot(r, 'Phuhieu', 'Phù hiệu'), ['Xe tải', 'Biển hiệu xe du lịch'])
  assert.deepEqual(cot(r, 'GP_Lienvan', 'Cửa khẩu'), ['Tất cả cửa khẩu'])
  for (const s of r.sheet.filter((x) => x.cot.length)) {
    assert.equal(s.rong.length, s.cot.length, `${s.ten}: số độ rộng = số cột`)
    for (const d of s.dong) assert.equal(d.length, s.cot.length, `${s.ten}: dòng đủ cột`)
  }
  const th = sheet(r, 'Tonghop')
  for (const d of th.dong) assert.equal(d.length, th.rong.length, 'Tonghop: dòng đủ cột')
  assert.ok(!r.sheet.some((s) => s.cot.includes('Hiệu chỉnh')), 'không xuất cột hiệu chỉnh khi xuất số gốc')
  assert.ok(dungSoQlvt(ds, HN, true).sheet.find((s) => s.ten === 'Phuhieu')!.cot.includes('Hiệu chỉnh'))
})

test('Phuhieu: trùng BKS, trùng số, cảnh báo đơn vị theo MST GPKD', () => {
  const ds = {
    PH: [
      g({ soGiay: 'A', bienSo: '74B-003.63', mst: '3100000001', maLoai: 'CD' }),
      g({ soGiay: 'B', bienSo: '74B00363', mst: '3100000002', maLoai: 'HD' }), // cùng xe, MST không có GPKD
      g({ soGiay: 'B', bienSo: '74B00999', mst: '194***596', maLoai: 'XT' }), // MST bị che
      g({ soGiay: 'C', bienSo: null, mst: null, maLoai: 'XT' }),
    ],
    GPKD: [g({ soGiay: 'GP1', mst: '3100-000-001' })], QT: [], LV: [],
  }
  const r = dungSoQlvt(ds, HN)
  assert.deepEqual(cot(r, 'Phuhieu', 'Trùng BKS'), [2, 2, 1, null])
  assert.deepEqual(cot(r, 'Phuhieu', 'Trùng số PH'), [1, 2, 2, 1])
  const cb = cot(r, 'Phuhieu', 'Cảnh báo đơn vị (GPKD)') as string[]
  assert.equal(cb[0], '')
  assert.match(cb[1], /Không thấy GPKD/)
  assert.match(cb[2], /CMND\/CCCD/)
  assert.match(cb[3], /Không có MST/)
})

test('GPKD_PhuongTien: ghép MST hoặc tên trùng; không thấy xe chỉ là sàng lọc', () => {
  const ds = {
    PH: [
      g({ bienSo: '73B1', mst: '3100000001', tenDonVi: 'Công ty A', maLoai: 'XT' }),
      g({ bienSo: '73B2', mst: '3100000001', tenDonVi: 'CÔNG TY  A ', maLoai: 'XT' }),
      g({ bienSo: '73B3', mst: null, tenDonVi: 'HTX  Vận tải  B', maLoai: 'XT' }),
    ],
    GPKD: [
      g({ soGiay: 'G1', mst: '3100000001', tenDonVi: 'Công ty A' }), // theo MST: 2 PH
      g({ soGiay: 'G2', mst: '3100000009', tenDonVi: 'htx vận tải b' }), // theo tên: 1 PH
      g({ soGiay: 'G3', mst: '3100000008', tenDonVi: 'Công ty C', ngayCap: '2020-01-01' }), // không xe → CAO
      g({ soGiay: 'G4', mst: '3100000007', tenDonVi: 'Công ty D', ngayCap: '2026-10-01' }), // < 6 tháng
      g({ soGiay: 'G5', mst: '3100000006', tenDonVi: 'Công ty E', ngayHetHan: '2026-01-01' }), // GPKD quá hạn
      g({ soGiay: 'G6', mst: '123***789', tenDonVi: 'HKD F' }), // MST bị che
    ],
    QT: [], LV: [],
  }
  const r = dungSoQlvt(ds, HN)
  const s = sheet(r, 'GPKD_PhuongTien')
  assert.deepEqual(cot(r, 'GPKD_PhuongTien', 'Số phù hiệu còn hiệu lực'), [2, 1, 0, 0, 0, 0])
  assert.deepEqual(cot(r, 'GPKD_PhuongTien', 'Số xe (BKS)'), [2, 1, 0, 0, 0, 0])
  assert.deepEqual(s.mucDo, [null, null, 'CAO', 'THEO_DOI', 'TRUNG_BINH', 'TRUNG_BINH'])
  const kl = cot(r, 'GPKD_PhuongTien', 'Kết luận sàng lọc') as string[]
  assert.match(kl[2], /cần xác minh trước khi đề xuất thu hồi/)
  assert.ok(!kl.some((x) => /đề nghị thu hồi/.test(x)), 'không kết luận thu hồi')
  assert.deepEqual(cot(r, 'GPKD', 'Số lượng xe (theo MST)'), [2, 0, 0, 0, 0, null])
  const so = Object.fromEntries(r.soLieu)
  assert.equal(so['GPKD không thấy phù hiệu (mức CAO — cần xác minh)'], 1)
  assert.equal(so['GPKD cần xác minh / theo dõi'], 3)
})

test('Tonghop: số phù hiệu theo loại từng đơn vị (gộp theo MST), dòng cộng; liên vận theo tổ chức', () => {
  const ds = {
    PH: [
      g({ bienSo: '1', mst: '3100000001', tenDonVi: 'Công ty A', maLoai: 'XT' }),
      g({ bienSo: '2', mst: '3100000001', tenDonVi: 'Cty A', maLoai: 'HD' }),
      g({ bienSo: '2', mst: '3100000001', tenDonVi: 'Công ty A', maLoai: 'XT' }),
      g({ bienSo: '3', mst: null, tenDonVi: 'HKD B', maLoai: 'TX', loaiDonVi: 'HKD' }),
    ],
    GPKD: [], QT: [],
    LV: [
      g({ bienSo: '74A1, 74A2', tenDonVi: 'Công ty A', maLoai: 'LAO', ngayHetHan: '2026-01-01' }),
      g({ bienSo: '74A2', tenDonVi: 'công ty a', maLoai: 'CPC' }),
      g({ bienSo: '74A3', tenDonVi: null, maLoai: 'LAO' }),
    ],
  }
  const r = dungSoQlvt(ds, HN)
  const th = sheet(r, 'Tonghop')
  const dau = th.dong[1] as string[]
  const iXT = dau.indexOf('Xe Tải'), iHD = dau.indexOf('Xe Hợp đồng'), iCong = dau.indexOf('Cộng'), iXe = dau.indexOf('Số xe (BKS khác nhau)')
  const a = th.dong[2]
  assert.equal(a[1], 'Công ty A', 'tên hiển thị = cách ghi nhiều nhất')
  assert.deepEqual([a[iXT], a[iHD], a[iCong], a[iXe]], [2, 1, 3, 2])
  const cong = th.dong[4]
  assert.match(String(cong[1]), /Cộng \(2 đơn vị\)/)
  assert.equal(cong[iCong], 4)
  assert.ok(th.dam!.includes(4))
  const i2 = th.dong.findIndex((d) => d[0] === 'II')
  const dauLv = th.dong[i2 + 1] as string[]
  const lvA = th.dong[i2 + 2]
  assert.equal(lvA[1], 'Công ty A', 'gộp tên tổ chức không phân biệt hoa thường')
  assert.equal(lvA[dauLv.indexOf('Số xe (BKS)')], 2)
  assert.equal(lvA[dauLv.indexOf('Trong đó GP đã quá hạn')], 1)
  assert.equal(lvA[dauLv.indexOf('Cộng (số GP)')], 2)
  assert.equal(th.dong[i2 + 3][1], '(Không ghi tổ chức trên GP liên vận)')
})

test('Codex VT-09: cùng tên khác MST bị loại trừ; 6 tháng theo lịch; ngày cấp tương lai; có PH mà không có biển', () => {
  assert.equal(congThang('2026-06-05', 6), '2026-12-05')
  const ds = {
    PH: [
      g({ bienSo: '73X1', mst: '3100000002', tenDonVi: 'Công ty Trùng Tên', maLoai: 'XT' }), // khác MST với G1
      g({ bienSo: null, mst: '3100000005', tenDonVi: 'Công ty Không Biển', maLoai: 'XT' }),
    ],
    GPKD: [
      g({ soGiay: 'G1', mst: '3100000001', tenDonVi: 'Công ty Trùng Tên', ngayCap: '2020-01-01' }),
      g({ soGiay: 'G2', mst: '3100000003', tenDonVi: 'Công ty Mới', ngayCap: '2026-06-05' }), // 182 ngày: làm tròn 6,0 nhưng CHƯA đủ 6 tháng lịch
      g({ soGiay: 'G3', mst: '3100000004', tenDonVi: 'Công ty Tương Lai', ngayCap: '2027-01-01' }),
      g({ soGiay: 'G4', mst: '3100000005', tenDonVi: 'Công ty Không Biển', ngayCap: '2020-01-01' }),
    ],
    QT: [], LV: [],
  }
  const r = dungSoQlvt(ds, HN)
  const s = sheet(r, 'GPKD_PhuongTien')
  assert.deepEqual(cot(r, 'GPKD_PhuongTien', 'Số phù hiệu còn hiệu lực'), [0, 0, 0, 1])
  assert.match(String(cot(r, 'GPKD_PhuongTien', 'Cách ghép')[0]), /loại trừ 1 PH cùng tên khác MST/)
  assert.deepEqual(s.mucDo, ['CAO', 'THEO_DOI', 'TRUNG_BINH', 'TRUNG_BINH'])
  const kl = cot(r, 'GPKD_PhuongTien', 'Kết luận sàng lọc') as string[]
  assert.match(kl[2], /sau ngày tải/)
  assert.match(kl[3], /không ghi biển số/)
})

test('Codex VT-09: giấy không MST, không tên không tính là một đơn vị / tổ chức', () => {
  const ds = {
    PH: [g({ bienSo: '1', mst: null, tenDonVi: null, maLoai: 'XT' }), g({ bienSo: '2', mst: null, tenDonVi: '  ', maLoai: 'XT' }),
      g({ bienSo: '3', mst: '3100000001', tenDonVi: 'Công ty A', maLoai: 'XT' })],
    GPKD: [], QT: [],
    LV: [g({ bienSo: 'A', tenDonVi: null, maLoai: 'LAO' }), g({ bienSo: 'B', tenDonVi: 'Công ty A', maLoai: 'LAO' })],
  }
  const r = dungSoQlvt(ds, HN)
  assert.equal(Object.fromEntries(r.soLieu)['Đơn vị có phù hiệu (theo MST, thiếu MST thì theo tên; không tính giấy không xác định đơn vị)'], 1)
  const th = sheet(r, 'Tonghop')
  const kxd = th.dong.find((d) => String(d[1]).startsWith('(Không xác định đơn vị'))!
  assert.equal(kxd[0], '', 'không đánh số')
  const iCong = (th.dong[1] as string[]).indexOf('Cộng')
  assert.equal(kxd[iCong], 2)
  const cong1 = th.dong.find((d) => String(d[1]).startsWith('Cộng (1 đơn vị'))!
  assert.equal(cong1[iCong], 3, 'dòng cộng vẫn đủ mọi phù hiệu')
  assert.ok(th.dong.some((d) => String(d[1]).startsWith('Cộng (1 tổ chức + giấy không ghi tổ chức)')))
})
