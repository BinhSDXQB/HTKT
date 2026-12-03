import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  MA_TONG_HOP, MA_PHU_HIEU, LOAI_DON_VI, KHU_VUC, TINH_TRANG, LINH_VUC_QT, CUA_KHAU, kiemTongHop, laMaTongHop,
  tenTongHop, maTongCuaDonVi, MA_DON_VI_V3, dungBangTongHop, dungBangDonVi,
} from './tong-hop-don-vi'
import { tenChiTieu } from './dong-bo'

test('142 mã tổng hợp, không trùng, đúng dạng mã CSDL (CHECK 061)', () => {
  assert.equal(MA_TONG_HOP.length, 142)
  assert.equal(new Set(MA_TONG_HOP).size, 142)
  for (const m of MA_TONG_HOP) assert.match(m, /^[A-Z][A-Z0-9_]{0,63}$/)
  assert.equal(laMaTongHop('TH_XE'), true)
  assert.equal(laMaTongHop('TH_ZZ'), false)
  assert.equal(tenChiTieu('TH_XE_HKD'), 'Phương tiện có phù hiệu/biển hiệu còn hiệu lực – Hộ kinh doanh')
  assert.equal(tenTongHop('TH_LV_CK_LAO_BAO'), 'Giấy phép liên vận còn hiệu lực – cửa khẩu Lao Bảo – Densavanh')
  assert.equal(tenTongHop('PH_XT_HL'), null)
})

/** Ảnh chụp nhất quán: mỗi loại đơn vị a đơn vị, mỗi loại phù hiệu p giấy... */
function anhHopLe(): Map<string, number> {
  const m = new Map<string, number>()
  const dat = (k: string, v: number) => m.set(k, v)
  let dv = 0
  LOAI_DON_VI.forEach((l, i) => {
    const n = 10 + i
    dv += n
    dat(`TH_DV_${l}`, n)
    TINH_TRANG.forEach((t, j) => dat(`TH_DV_${l}_TT_${t}`, j === 0 ? n : 0))
    KHU_VUC.forEach((k, j) => dat(`TH_DV_${l}_KV_${k}`, j === 1 ? n : 0))
    dat(`TH_GPKD_${l}`, 5)
    dat(`TH_XE_${l}`, 3)
    dat(`TH_QT_${l}`, i === 0 ? 4 : 0)
  })
  dat('DV_HL', dv); dat('GPKD_HL', 20)
  for (const p of MA_PHU_HIEU) {
    dat(`PH_${p}_HL`, 8)
    LOAI_DON_VI.forEach((l) => dat(`TH_PH_${p}_${l}`, 2))
    KHU_VUC.forEach((k, j) => dat(`TH_PH_${p}_KV_${k}`, j === 0 ? 8 : 0))
  }
  dat('TH_XE', 12)
  KHU_VUC.forEach((k, j) => dat(`TH_XE_KV_${k}`, j === 2 ? 12 : 0))
  LINH_VUC_QT.forEach((q, j) => dat(`TH_QT_${q}`, j === 0 ? 4 : 0))
  LINH_VUC_QT.forEach((q, j) => dat(`TH_LV_${q}`, j === 0 ? 30 : 1))
  dat('LV_HL', 30)
  CUA_KHAU.forEach((c, j) => dat(`TH_LV_CK_${c}`, j === 0 ? 33 : 0))
  return m
}

test('kiemTongHop: ảnh nhất quán đạt; mỗi kiểu lệch đều bị bắt', () => {
  const dv = [{ loai: 'DN' as const, chiTieu: 'XE_HL', giaTri: 3 }, { loai: 'HTX' as const, chiTieu: 'PH_XT_HL', giaTri: 2 }]
  assert.deepEqual(kiemTongHop(anhHopLe(), dv), [])
  const hong = (f: (m: Map<string, number>) => void, d = dv) => { const m = anhHopLe(); f(m); return kiemTongHop(m, d) }
  assert.ok(hong((m) => m.delete('TH_LV_CK_KXD'))[0].includes('thiếu 1 mã'))
  assert.ok(hong((m) => m.set('TH_DV_DN', 11)).length > 0)            // theo loại ≠ DV_HL
  assert.ok(hong((m) => m.set('TH_DV_HTX_TT_HD', 1)).length > 0)      // tình trạng ≠ tổng loại
  assert.ok(hong((m) => m.set('TH_PH_XT_KV_QB', 7)).length > 0)       // khu vực ≠ PH_XT_HL
  assert.ok(hong((m) => m.set('TH_GPKD_CPL', 6)).length > 0)
  assert.ok(hong((m) => m.set('TH_XE_KV_KXD', 11)).length > 0)
  assert.ok(hong((m) => { m.set('TH_XE', 100); m.set('TH_XE_CPL', 91); m.set('TH_XE_KV_KXD', 100) }).some((l) => l.includes('Số phương tiện')))
  assert.ok(hong((m) => m.set('TH_QT_LAO', 5)).length > 0)
  assert.ok(hong((m) => m.set('LV_HL', 29)).length > 0)
  assert.ok(hong((m) => m.set('TH_LV_CK_TAT_CA', 2)).some((l) => l.includes('cửa khẩu')))
  assert.ok(hong(() => {}, [{ loai: 'DN', chiTieu: 'XE_HL', giaTri: 4 }]).some((l) => l.includes('TH_XE_DN')))
  assert.ok(hong(() => {}, [{ loai: 'DN', chiTieu: 'LV_HL', giaTri: 1 }]).some((l) => l.includes('LV_HL')))
})

test('mã theo đơn vị v3 và mã tổng tương ứng', () => {
  assert.equal(MA_DON_VI_V3.length, MA_PHU_HIEU.length + 3)
  assert.equal(maTongCuaDonVi('PH_HD_HL', 'HTX'), 'TH_PH_HD_HTX')
  assert.equal(maTongCuaDonVi('QT_HL', 'DN'), 'TH_QT_DN')
  assert.equal(maTongCuaDonVi('PH_ZZ_HL', 'DN'), null)
  assert.equal(maTongCuaDonVi('LV_HL', 'DN'), null)
})

test('dungBangTongHop: dòng tổng cộng đúng, bảng phù hiệu bỏ loại không có số', () => {
  const m = anhHopLe()
  m.set('PH_KHONGMA_HL', 0); LOAI_DON_VI.forEach((l) => m.set(`TH_PH_KHONGMA_${l}`, 0)); KHU_VUC.forEach((k) => m.set(`TH_PH_KHONGMA_KV_${k}`, 0))
  const b = new Map(dungBangTongHop(m).map((x) => [x.ma, x]))
  const tt = b.get('DV_TT')!
  assert.equal(tt.dong.length, LOAI_DON_VI.length + 1)
  assert.deepEqual(tt.dong.at(-1)!.so.slice(0, 2), [10 + 11 + 12 + 13, 10 + 11 + 12 + 13])
  for (const x of b.values()) for (const r of x.dong) assert.equal(r.so.length, x.cot.length - 1, x.ma)
  const ph = b.get('PH')!
  assert.equal(ph.dong.length, MA_PHU_HIEU.length - 1 + 1)
  assert.ok(!ph.dong.some((r) => r.ten.includes('không ghi loại')))
  assert.deepEqual(ph.dong.at(-1)!.so.slice(0, 5), [80, 20, 20, 20, 20])
  assert.deepEqual(b.get('QT')!.dong.at(-1)!.so, [4, 33])
  assert.equal(b.get('XE_GP')!.dong.at(-1)!.so[0], 12)
})

test('dungBangDonVi: DN trước HTX, phần không liệt kê = tổng loại − cộng đơn vị, tổng cộng = 4 loại', () => {
  const m = anhHopLe()
  const dv = [
    { mst: '0000000002', ten: 'B', loai: 'HTX' as const, so: { XE_HL: 3, PH_XT_HL: 2 } },
    { mst: '0000000001', ten: 'A', loai: 'DN' as const, so: { XE_HL: 1, GPKD_HL: 1 } },
    { mst: '0000000003', ten: 'C', loai: 'DN' as const, so: { XE_HL: 2 } },
  ]
  const r = dungBangDonVi(m, dv)
  assert.deepEqual(r.maCot.slice(0, 3), ['XE_HL', 'GPKD_HL', 'QT_HL'])
  assert.equal(r.cot.length, r.maCot.length)
  assert.deepEqual(r.dong.map((d) => d.mst), ['0000000003', '0000000001', '0000000002'])
  const iXT = r.maCot.indexOf('PH_XT_HL')
  const dnCon = r.gop.find((g) => g.ten.startsWith('Doanh nghiệp'))!
  assert.deepEqual(dnCon.so.slice(0, 3), [0, 4, 4])
  assert.equal(dnCon.so[iXT], 2)
  const htxCon = r.gop.find((g) => g.ten.startsWith('Hợp tác xã'))!
  assert.deepEqual([htxCon.so[0], htxCon.so[1], htxCon.so[iXT]], [0, 5, 0])
  assert.equal(r.tong.so[0], 12)
  assert.equal(r.tong.so[iXT], 8)
  assert.ok(r.gop.some((g) => g.ten.startsWith('Hộ kinh doanh')))
})
