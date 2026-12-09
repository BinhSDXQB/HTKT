// QV-06: sơ đồ QLVT sinh từ mã phải còn khớp mã (mỗi cạnh tệp:dòng + đúng dòng bằng chứng), neo hỏng thì dừng.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sinh, lapJson, kiem, neo, lapHtml, khopRoute } from './qlvt/so-do-qlvt.mjs'

const json = lapJson(sinh(), 'test')

test('mọi cạnh có tệp:dòng, đọc lại đúng dòng bằng chứng, không cạnh treo', () => {
  assert.deepEqual(kiem(json), [])
  for (const v of Object.values(json.views)) for (const e of v.edges) assert.match(e.provenance, /^[\w./[\]-]+:\d+$/)
})

test('trạng thái lần đồng bộ: đủ 8 chuyển, chỉ OK/CHO_DUYET/BI_TU_CHOI là trạng thái', () => {
  const v = json.views.trang_thai_lan
  assert.equal(v.edges.length, 8)
  assert.deepEqual(v.nodes.filter((n) => n.type === 'trangthai').map((n) => n.id).sort(), ['tt:BI_TU_CHOI', 'tt:CHO_DUYET', 'tt:OK', 'tt:moi', 'tt:phien'])
  assert.ok(v.edges.some((e) => e.from === 'tt:CHO_DUYET' && e.to === 'tt:OK' && e.provenance.includes('duyet/route.ts')))
})

test('mọi route /api/qlvt có hàm kiểm quyền và nằm trong sơ đồ toàn phân hệ', () => {
  const r = json.views.toan_phan_he.nodes.filter((n) => n.type === 'route')
  assert.ok(r.length >= 20)
  // Theo TỪNG phương thức (Codex QV-06 #6), không chỉ "tệp có tên hàm".
  const thieu = r.flatMap((n) => Object.entries(n.quyen).filter(([, q]) => !q.length).map(([m]) => `${m} ${n.id}`))
  assert.deepEqual(thieu, [])
  assert.ok(r.every((n) => Object.keys(n.quyen).length >= 1))
})

// Từ 09/12/2026 thư mục migration có thêm 067 bến xe (15 bảng qlvt_bx_*, 32 FK): đếm tách theo tệp để 061–066 vẫn được kiểm chặt.
const theoTep = (v, re) => v.edges.filter((e) => re.test(e.provenance)).length
test('ERD: 16 bảng đồng bộ (061–066) + 15 bảng bến xe (067), khoá ngoại có tệp:dòng migration', () => {
  const v = json.views.erd
  const bang = v.nodes.filter((n) => n.type === 'bang')
  assert.equal(bang.filter((n) => !n.id.startsWith('bang:qlvt_bx_')).length, 16)
  assert.equal(bang.filter((n) => n.id.startsWith('bang:qlvt_bx_')).length, 15)
  assert.ok(v.edges.every((e) => /migrations_manual\/06\d_qlvt_/.test(e.provenance)))
})

test('neo khớp 0 hoặc nhiều dòng thì lỗi', () => {
  assert.throws(() => neo('app/lib/qlvt/nhan-goi.ts', /khong-the-co-dong-nay-xyz/))
  assert.throws(() => neo('app/lib/qlvt/nhan-goi.ts', /qlvt_lan_dong_bo/))
})

test('HTML tĩnh: không script, CSP chặn tải ngoài', () => {
  const h = lapHtml(json)
  assert.doesNotMatch(h, /<script/i)
  assert.match(h, /default-src 'none'/)
})

test('Codex QV-06 #1: route tĩnh thắng route động; URL lạ thì lỗi', () => {
  const ds = ['/api/qlvt/tap-huan', '/api/qlvt/tap-huan/[id]', '/api/qlvt/tap-huan/phu-trach']
    .map((u) => ({ u, id: u, re: new RegExp('^' + u.replace(/\[[^\]]+\]/g, '[^/]+') + '$') }))
  assert.equal(khopRoute(ds, '/api/qlvt/tap-huan/phu-trach').u, '/api/qlvt/tap-huan/phu-trach')
  assert.equal(khopRoute(ds, '/api/qlvt/tap-huan/X').u, '/api/qlvt/tap-huan/[id]')
  assert.throws(() => khopRoute(ds, '/api/qlvt/khong-co'))
  const e = json.views.toan_phan_he.edges.filter((x) => x.from === 'ui:components/qlvt/tap-huan.tsx' && x.kind === 'api' && /phu-trach/.test(x.evidence))
  assert.ok(e.length && e.every((x) => x.to === 'route:/api/qlvt/tap-huan/phu-trach'))
})

test('Codex QV-06 #2: ERD mỗi FK một cạnh, đủ 32 FK (061–066) + 32 FK (067), nhãn cột nguồn → đích', () => {
  const v = json.views.erd
  assert.equal(theoTep(v, /migrations_manual\/06[1-6]_/), 32)
  assert.equal(theoTep(v, /migrations_manual\/067_qlvt_ben_xe\.sql:/), 32)
  assert.equal(v.edges.length, 64)
  const tk = v.edges.filter((e) => e.from === 'bang:qlvt_token' && e.to === 'bang:users').map((e) => e.label).sort()
  assert.deepEqual(tk, ['(taoBoiId) → (id)', '(thuHoiBoiId) → (id)', '(userId) → (id)'])
  assert.ok(v.edges.some((e) => e.label === '(lanDongBoId, nhom, chiTieu) → (lanDongBoId, nhom, ma)' && e.rangBuoc === 'qlvt_tkn_phamvi_fk'))
  assert.ok(v.edges.every((e) => !/REFERENCES|^FK$|\?/.test(e.label)))
})

test('Codex QV-06 #3/#4: chuyển trạng thái có neo điều kiện, nêu nhánh không tạo lần', () => {
  const v = json.views.trang_thai_lan.edges
  const tc = v.find((e) => e.from === 'tt:moi' && e.to === 'tt:BI_TU_CHOI')
  assert.match(tc.chiTiet, /GOI_CU/)
  assert.match(tc.chiTiet, /401/)
  assert.ok(tc.dieuKien.some((d) => /GOI_CU/.test(d.evidence)))
  const ok = v.find((e) => e.from === 'tt:CHO_DUYET' && e.to === 'tt:OK')
  for (const ma of ['CU_HON_PHIEN', 'DS_DA_DON', 'daNiemPhong']) assert.ok(ok.dieuKien.some((d) => d.evidence.includes(ma)), ma)
  assert.match(v.find((e) => e.to === 'tt:QUA_CU').chiTiet, /066/)
})

test('Codex QV-06 #5: import type tách khỏi import chạy thật', () => {
  const e = json.views.toan_phan_he.edges.filter((x) => x.kind === 'kieu')
  assert.ok(e.some((x) => x.from === 'lib:hieu-chinh-may-chu' && x.to === 'lib:danh-sach'))
  assert.ok(e.every((x) => /import type/.test(x.evidence)))
})
