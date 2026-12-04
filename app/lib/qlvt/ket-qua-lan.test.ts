import { test } from 'node:test'
import assert from 'node:assert/strict'
import { tomTatLan, chenhLech, coSo, CHI_TIEU_KET_QUA } from './ket-qua-lan'

const m = (o: Record<string, number>) => new Map(Object.entries(o))

const PH_DU = { PH_XT_HL: 4774, PH_HD_HL: 2625, PH_CD_HL: 408, PH_TX_HL: 933, PH_TC_HL: 6, PH_XB_HL: 42, PH_DK_HL: 398, PH_CO_HL: 233,
  PH_DL_HL: 31, PH_CH_HL: 2, PH_KHONGMA_HL: 5 }

test('tomTatLan: cộng đủ 11 mã PH (gồm DL), QT/LV = tổng TH_* đủ 4 lĩnh vực; thiếu mã → null', () => {
  const t = tomTatLan(m({ ...PH_DU, GPKD_HL: 534, DV_HL: 926, TH_XE: 9403,
    TH_QT_LAO: 20, TH_QT_CPC: 6, TH_QT_LAO_CPC: 0, TH_QT_KHAC: 0,
    TH_LV_LAO: 6208, TH_LV_CPC: 20, TH_LV_LAO_CPC: 0, TH_LV_KHAC: 0, LV_HL: 6208 }))
  assert.equal(t.phuHieu, 9457) // khớp CSDL thật lần #10
  assert.equal(t.phTheoLoai.XT, 4774)
  assert.equal(t.qt, 26)
  assert.equal(t.lv, 6228) // tổng mọi lĩnh vực, không phải LV_HL (chỉ Việt–Lào)
  assert.equal(t.xe, 9403)
  // Gói cũ (v2): không có TH_* → QT/LV/xe null, KHÔNG lấy LV_HL thay (Codex VT-10 #3)
  const cu = tomTatLan(m({ ...PH_DU, LV_HL: 6187, GPKD_HL: 534 }))
  assert.equal(cu.lv, null)
  assert.equal(cu.qt, null)
  assert.equal(cu.xe, null)
  assert.equal(cu.phuHieu, 9457)
  assert.equal(coSo(cu), true)
  // Thiếu một mã thành phần → không hiện tổng một phần (Codex VT-10 #4)
  const thieu = tomTatLan(m({ PH_XT_HL: 1, PH_HD_HL: 2, TH_LV_LAO: 5 }))
  assert.equal(thieu.phuHieu, null)
  assert.equal(thieu.phTheoLoai.XT, 1)
  assert.equal(thieu.lv, null)
  assert.equal(coSo(tomTatLan(m({}))), false)
  for (const k of ['PH_KHONGMA_HL', 'TH_LV_KHAC', 'GPKD_HL']) assert.ok(CHI_TIEU_KET_QUA.includes(k))
  assert.ok(!CHI_TIEU_KET_QUA.includes('LV_HL'))
})

test('chenhLech: so với lần hợp lệ liền trước, bỏ qua lần bị từ chối và lần không có số', () => {
  const lans = [
    { id: '10', trangThai: 'CHO_DUYET', tt: tomTatLan(m({ ...PH_DU, PH_XT_HL: 4779, GPKD_HL: 50 })) },
    { id: '4', trangThai: 'BI_TU_CHOI', tt: tomTatLan(m({})) },
    { id: '9', trangThai: 'BI_TU_CHOI', tt: tomTatLan(m({ GPKD_HL: 1 })) }, // bị từ chối dù có số → không làm mốc
    { id: '3', trangThai: 'CHO_DUYET', tt: tomTatLan(m({ ...PH_DU, GPKD_HL: 52, TH_XE: 7 })) },
  ]
  const d = chenhLech(lans)
  assert.equal(d.get('3')!.truoc, null)
  assert.equal(d.get('3')!.d.phuHieu, null)
  assert.equal(d.get('4')!.truoc, '3')
  assert.equal(d.get('9')!.truoc, '3')
  assert.equal(d.get('10')!.truoc, '3')
  assert.equal(d.get('10')!.d.phuHieu, 5)
  assert.equal(d.get('10')!.d.gpkd, -2)
  assert.equal(d.get('10')!.d.xe, null) // lần 10 không có TH_XE
})
