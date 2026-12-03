import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  kiemTraGoiDs, doiChieuDs, COT_DS, LOAI_GIAY, PHIEN_BAN_GOI_DS, cheMaSo, chuanChu, docLoc, chuoiLoc, congNgay,
  laGiayToCaNhan, oHienThi, moTaLoc,
} from './danh-sach'
import { MA_PHU_HIEU, LINH_VUC_QT, LOAI_DON_VI, KHU_VUC, MA_TONG_HOP } from './tong-hop-don-vi'

const NOW = new Date('2026-12-03T05:00:00.000Z')

/** Gói mẫu nhỏ, hợp lệ (dữ liệu bịa, không phải dữ liệu thật). */
function goiMau(): Record<string, unknown> {
  return {
    phienBanGoi: PHIEN_BAN_GOI_DS,
    verJs: 'DS_JS_v1_20261203',
    lucBatDau: '2026-12-03T04:50:00.000Z',
    lucKetThuc: '2026-12-03T04:52:00.000Z',
    cot: COT_DS,
    ds: {
      PH: [
        ['PH-001', '73H00001', '3100000001', 'Công ty A', 'DN', 'QB', 'XT', 'Mẫu 1', '2025-01-02', '2032-01-02'],
        ['PH-002', '74H00002', '3200000002', 'HTX B', 'HTX', 'QT', 'HD', null, '2026-11-01', null],
        ['PH-003', '73B00003', null, null, 'CPL', 'KXD', 'DL', null, null, null],
      ],
      GPKD: [['GP-1', '3100000001', 'Công ty A', 'DN', 'QB', '2', '2024-05-05', null]],
      QT: [['QT-1', '3100000001', 'Công ty A', 'DN', 'QB', 'LAO', 'Hành khách', '2026-01-01', '2027-01-01']],
      LV: [
        ['LV-1', '73H00001', '3100000001', 'Công ty A', 'DN', 'QB', 'LAO', 'Lao Bảo - Densavanh', null, '2026-06-01', '2026-12-20'],
        ['LV-2', '74H00009', null, 'Ông C', 'CPL', 'KXD', 'CPC', 'Tất cả cửa khẩu', null, '2026-06-01', '2027-06-01'],
      ],
    },
  }
}

/** Số tổng hợp khớp gói mẫu. */
function htMau(): Map<string, number> {
  const m = new Map<string, number>()
  for (const ma of MA_TONG_HOP) m.set(ma, 0)
  for (const p of MA_PHU_HIEU) m.set(`PH_${p}_HL`, 0)
  m.set('PH_XT_HL', 1); m.set('PH_HD_HL', 1); m.set('PH_DL_HL', 1); m.set('GPKD_HL', 1)
  m.set('TH_QT_LAO', 1); m.set('TH_LV_LAO', 1); m.set('TH_LV_CPC', 1)
  m.set('TH_PH_XT_DN', 1); m.set('TH_PH_HD_HTX', 1); m.set('TH_PH_DL_CPL', 1)
  m.set('TH_PH_XT_KV_QB', 1); m.set('TH_PH_HD_KV_QT', 1); m.set('TH_PH_DL_KV_KXD', 1)
  m.set('TH_GPKD_DN', 1); m.set('TH_QT_DN', 1)
  return m
}

test('cột của 4 loại giấy: không trùng, đủ trường chung', () => {
  assert.deepEqual([...LOAI_GIAY], ['PH', 'GPKD', 'QT', 'LV'])
  for (const l of LOAI_GIAY) {
    assert.equal(new Set(COT_DS[l]).size, COT_DS[l].length)
    for (const c of ['soGiay', 'mst', 'tenDonVi', 'loaiDonVi', 'khuVuc', 'ngayCap', 'ngayHetHan']) assert.ok(COT_DS[l].includes(c), `${l} thiếu ${c}`)
  }
})

test('mọi mã TH_ dùng để đối chiếu đều có trong 142 mã tổng hợp', () => {
  const ma = new Set(MA_TONG_HOP)
  for (const x of LINH_VUC_QT) { assert.ok(ma.has(`TH_QT_${x}`)); assert.ok(ma.has(`TH_LV_${x}`)) }
  for (const p of MA_PHU_HIEU) {
    for (const l of LOAI_DON_VI) assert.ok(ma.has(`TH_PH_${p}_${l}`), `TH_PH_${p}_${l}`)
    for (const k of KHU_VUC) assert.ok(ma.has(`TH_PH_${p}_KV_${k}`), `TH_PH_${p}_KV_${k}`)
  }
  for (const l of LOAI_DON_VI) { assert.ok(ma.has(`TH_GPKD_${l}`)); assert.ok(ma.has(`TH_QT_${l}`)) }
})

test('gói mẫu hợp lệ: chuẩn hoá đúng trường, maLinhVuc vào maLoai', () => {
  const k = kiemTraGoiDs(goiMau(), NOW)
  assert.ok(k.ok, JSON.stringify(!k.ok && k.loi))
  if (!k.ok) return
  assert.equal(k.goi.dong.PH.length, 3)
  assert.equal(k.goi.dong.PH[0].bienSo, '73H00001')
  assert.equal(k.goi.dong.PH[0].maLoai, 'XT')
  assert.equal(k.goi.dong.PH[1].ngayHetHan, null)
  assert.equal(k.goi.dong.LV[1].maLoai, 'CPC')
  assert.equal(k.goi.dong.LV[0].cuaKhau, 'Lao Bảo - Densavanh')
  assert.equal(k.goi.dong.GPKD[0].capLanThu, '2')
  assert.equal(k.goi.dong.QT[0].loaiHinh, 'Hành khách')
})

test('từ chối: sai phiên bản, khoá lạ, cột lệch, thiếu loại', () => {
  const a = goiMau(); a.verJs = 'DS_JS_v0'
  assert.equal(kiemTraGoiDs(a, NOW).ok, false)
  const b = goiMau(); b.them = 1
  assert.equal(kiemTraGoiDs(b, NOW).ok, false)
  const c = goiMau(); c.cot = { ...COT_DS, PH: [...COT_DS.PH].reverse() }
  assert.equal(kiemTraGoiDs(c, NOW).ok, false)
  const d = goiMau(); delete (d.ds as Record<string, unknown>).LV
  assert.equal(kiemTraGoiDs(d, NOW).ok, false)
  assert.equal(kiemTraGoiDs(null, NOW).ok, false)
  assert.equal(kiemTraGoiDs([], NOW).ok, false)
})

test('từ chối: thời điểm tương lai, quá cũ, lấy quá lâu', () => {
  const a = goiMau(); a.lucKetThuc = '2026-12-03T06:00:00.000Z'
  assert.equal(kiemTraGoiDs(a, NOW).ok, false)
  const b = goiMau(); b.lucBatDau = '2026-12-01T04:00:00.000Z'; b.lucKetThuc = '2026-12-01T04:05:00.000Z'
  assert.equal(kiemTraGoiDs(b, NOW).ok, false)
  const c = goiMau(); c.lucBatDau = '2026-12-03T03:00:00.000Z'
  assert.equal(kiemTraGoiDs(c, NOW).ok, false)
})

test('từ chối dòng sai: số cột, mã lạ, ngày sai, chuỗi quá dài, kiểu sai', () => {
  const sua = (f: (ds: Record<string, unknown[][]>) => void) => { const g = goiMau(); f(g.ds as Record<string, unknown[][]>); return kiemTraGoiDs(g, NOW) }
  assert.equal(sua((ds) => { ds.PH[0] = ds.PH[0].slice(1) }).ok, false)
  assert.equal(sua((ds) => { ds.PH[0][6] = 'ZZ' }).ok, false)
  assert.equal(sua((ds) => { ds.PH[0][4] = 'XYZ' }).ok, false)
  assert.equal(sua((ds) => { ds.PH[0][5] = 'HN' }).ok, false)
  assert.equal(sua((ds) => { ds.LV[0][6] = 'THAI' }).ok, false)
  assert.equal(sua((ds) => { ds.PH[0][8] = '2025-02-30' }).ok, false)
  assert.equal(sua((ds) => { ds.PH[0][8] = '02/01/2025' }).ok, false)
  assert.equal(sua((ds) => { ds.PH[0][3] = 'x'.repeat(301) }).ok, false)
  assert.equal(sua((ds) => { ds.PH[0][1] = 73 }).ok, false)
  assert.equal(sua((ds) => { ds.GPKD[0] = 'GP-1' as unknown as unknown[] }).ok, false)
})

test('mã số dạng CMND/CCCD chưa che → từ chối; đã che → nhận', () => {
  const a = goiMau(); (a.ds as Record<string, unknown[][]>).GPKD[0][1] = '044' + '0'.repeat(6) + '123'
  const k = kiemTraGoiDs(a, NOW)
  assert.equal(k.ok, false)
  assert.ok(!k.ok && k.loi.some((x) => x.includes('CMND/CCCD')))
  const b = goiMau(); (b.ds as Record<string, unknown[][]>).GPKD[0][1] = cheMaSo('044' + '0'.repeat(6) + '123')
  assert.ok(kiemTraGoiDs(b, NOW).ok)
  assert.equal(cheMaSo('123456789'), '123***789')
  assert.equal(cheMaSo('3100000001'), '3100000001')
})

test('CMND/CCCD có dấu phân cách cũng bị nhận diện, che; MST 10 số và 10-3 số không bị bắt nhầm (Codex #1)', () => {
  for (const x of ['044-000000-123', '044 000 000 123', '044.000.000.123', '123/456/789', '123_456_789']) {
    assert.ok(laGiayToCaNhan(x), x)
    const a = goiMau(); (a.ds as Record<string, unknown[][]>).GPKD[0][1] = x
    assert.equal(kiemTraGoiDs(a, NOW).ok, false, x)
  }
  assert.equal(cheMaSo('044-000000-123'), '044******123')
  assert.equal(cheMaSo('123.456.789'), '123***789')
  assert.ok(!laGiayToCaNhan('3100000001'))
  assert.ok(!laGiayToCaNhan('3100000001-001'))
  assert.equal(cheMaSo('3100000001-001'), '3100000001-001')
})

test('ngày hết hạn trống hiển thị "Không ghi hạn", không suy ra vô thời hạn (Codex #13)', () => {
  assert.equal(oHienThi('GPKD', { ngayHetHan: null }, 'ngayHetHan'), 'Không ghi hạn')
  assert.equal(oHienThi('GPKD', { ngayHetHan: '2027-01-02' }, 'ngayHetHan'), '02/01/2027')
})

test('chuanChu: bỏ ký tự điều khiển, gộp khoảng trắng, rỗng → null', () => {
  assert.equal(chuanChu('  a\t\u0001 b  ', 10), 'a b')
  assert.equal(chuanChu('   ', 10), null)
  assert.equal(chuanChu(null, 10), null)
  assert.equal(chuanChu(5, 10), undefined)
  assert.equal(chuanChu('abc', 2), undefined)
})

test('đối chiếu: khớp → không lỗi, không cảnh báo', () => {
  const k = kiemTraGoiDs(goiMau(), NOW)
  assert.ok(k.ok)
  if (!k.ok) return
  const r = doiChieuDs(k.goi, htMau())
  assert.deepEqual(r, { loi: [], canhBao: [] })
})

test('đối chiếu: lệch tổng phù hiệu/GPKD/lĩnh vực → lỗi; lệch phân bổ → chỉ cảnh báo', () => {
  const k = kiemTraGoiDs(goiMau(), NOW)
  assert.ok(k.ok)
  if (!k.ok) return
  const a = htMau(); a.set('PH_XT_HL', 2)
  assert.ok(doiChieuDs(k.goi, a).loi.some((x) => x.startsWith('Phù hiệu XT')))
  const b = htMau(); b.set('GPKD_HL', 0)
  assert.equal(doiChieuDs(k.goi, b).loi.length, 1)
  const c = htMau(); c.set('TH_LV_CPC', 0)
  assert.equal(doiChieuDs(k.goi, c).loi.length, 1)
  const d = htMau(); d.delete('TH_QT_LAO')
  assert.ok(doiChieuDs(k.goi, d).loi.some((x) => x.includes('thiếu số TH_QT_LAO')))
  const e = htMau(); e.set('TH_PH_XT_DN', 0); e.set('TH_PH_XT_HTX', 1)
  const r = doiChieuDs(k.goi, e)
  assert.equal(r.loi.length, 0)
  assert.equal(r.canhBao.length, 2)
})

test('đối chiếu: số giấy/biển số trống — lẻ tẻ cảnh báo, gần hết (cấu trúc QLVT đổi) từ chối (Codex #17)', () => {
  const a = goiMau(); (a.ds as Record<string, unknown[][]>).PH[0][0] = null
  const k = kiemTraGoiDs(a, NOW)
  assert.ok(k.ok)
  if (!k.ok) return
  const r = doiChieuDs(k.goi, htMau())
  assert.equal(r.loi.length, 0)
  assert.ok(r.canhBao.some((x) => x.startsWith('Số giấy PH: 1/3')))
  // cảnh báo thiếu trường đứng đầu, trước cảnh báo phân bổ (không bị cắt khi lưu/hiển thị)
  const e = htMau(); e.set('TH_PH_XT_DN', 0); e.set('TH_PH_XT_HTX', 1)
  assert.ok(doiChieuDs(k.goi, e).canhBao[0].startsWith('Số giấy PH'))
  // 20 dòng GPKD đều không có số giấy → từ chối
  const b = goiMau(); (b.ds as Record<string, unknown[][]>).GPKD = Array.from({ length: 20 }, () => [null, '3100000001', 'Công ty A', 'DN', 'QB', '1', null, null])
  const kb = kiemTraGoiDs(b, NOW)
  assert.ok(kb.ok)
  if (!kb.ok) return
  const ht = htMau(); ht.set('GPKD_HL', 20); ht.set('TH_GPKD_DN', 20)
  assert.ok(doiChieuDs(kb.goi, ht).loi.some((x) => x.startsWith('Số giấy GPKD: 20/20')))
})

test('bộ lọc trang danh sách: giá trị lạ bị bỏ, chuỗi lọc đi-về', () => {
  const l = docLoc({ loai: 'LV', ma: 'CPC', ldv: 'HKD', kv: 'QB', hh: '30', tim: ' 73H\u0000 ', trang: '3' })
  assert.deepEqual(l, { loai: 'LV', tim: '73H', ma: 'CPC', ldv: 'HKD', kv: 'QB', hh: 30, trung: false, goc: false, hc: null, trang: 3 })
  const x = docLoc({ loai: 'ABC', ma: 'XT', hh: '45', trung: 'co', trang: '-1' })
  assert.deepEqual(x, { loai: 'PH', tim: '', ma: 'XT', ldv: null, kv: null, hh: null, trung: false, goc: false, hc: null, trang: 1 })
  assert.equal(docLoc({ loai: 'GPKD', ma: 'XT' }).ma, null)
  assert.deepEqual(docLoc(Object.fromEntries(new URLSearchParams(chuoiLoc(l)))), l)
  // không chọn hạn (thiếu hoặc rỗng, như form gửi "Tất cả") → KHÔNG lọc, không bị hiểu thành hh=0
  assert.equal(docLoc({ loai: 'PH' }).hh, null)
  assert.equal(docLoc({ loai: 'PH', hh: '' }).hh, null)
  assert.equal(docLoc({ loai: 'PH', hh: ' ' }).hh, null)
  // còn hạn theo ngày (hh=0) và nghi trùng đi-về qua chuỗi lọc
  const y = docLoc({ loai: 'LV', hh: '0', trung: '1' })
  assert.equal(y.hh, 0)
  assert.equal(y.trung, true)
  assert.deepEqual(docLoc(Object.fromEntries(new URLSearchParams(chuoiLoc(y)))), y)
  assert.equal(chuoiLoc(l, { trang: 1 }).includes('trang'), false)
})

test('moTaLoc: ghi đủ mọi bộ lọc cho đầu tệp Excel; không lọc thì nói rõ', () => {
  assert.equal(moTaLoc(docLoc({ loai: 'PH' })), 'Không lọc: toàn bộ danh sách loại giấy này.')
  const m = moTaLoc(docLoc({ loai: 'LV', ma: 'CPC', ldv: 'HKD', kv: 'QB', hh: '0', trung: '1', tim: '73H' }))
  for (const x of ['Lĩnh vực:', 'Loại đơn vị: Hộ kinh doanh', 'Khu vực: Quảng Bình cũ', 'còn hạn theo ngày', 'Nghi trùng giữa các giấy còn hạn', 'Tìm: "73H"']) {
    assert.ok(m.includes(x), x)
  }
  assert.ok(moTaLoc(docLoc({ loai: 'PH', hh: '-1' })).includes('đã quá ngày hết hạn'))
  assert.ok(moTaLoc(docLoc({ loai: 'PH', hh: '30' })).includes('hết hạn trong 30 ngày'))
})

test('congNgay qua tháng, năm', () => {
  assert.equal(congNgay('2026-12-03', 30), '2027-01-02')
  assert.equal(congNgay('2026-03-01', -1), '2026-02-28')
})
