// QV-02: lưới phụ TĨNH cho quyền của API tập huấn (hành vi thật thử trên bản sao: tools/qlvt/thu-tap-huan-may-chu.mjs).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const APP = join(import.meta.dirname, '..', '..')
const doc = (p: string) => readFileSync(join(APP, p), 'utf8')
const ROUTE = ['app/api/qlvt/tap-huan/route.ts', 'app/api/qlvt/tap-huan/[id]/route.ts', 'app/api/qlvt/tap-huan/phu-trach/route.ts']

test('mọi handler API tập huấn kiểm quyền bằng xacThucApiQuyen', () => {
  for (const p of ROUTE) {
    const s = doc(p)
    const handler = [...s.matchAll(/export async function (GET|POST|PUT|DELETE|PATCH)\b/g)].length
    const kiem = [...s.matchAll(/await xacThucApiQuyen\(/g)].length
    assert.ok(handler > 0 && kiem >= handler, `${p}: ${handler} handler, ${kiem} lần kiểm quyền`)
  }
})

test('thao tác công nhận chỉ lãnh đạo phòng; cấp/thu hồi GCN chỉ người phụ trách', () => {
  const s = doc('app/api/qlvt/tap-huan/[id]/route.ts')
  assert.match(s, /cong_nhan: \{ kiem: coTheCongNhan,/)
  assert.match(s, /cap_gcn: \{ kiem: laPhuTrach,/)
  assert.match(s, /thu_hoi_gcn: \{ kiem: laPhuTrach,/)
  // Người không phụ trách sửa học viên: không được đổi số định danh
  assert.match(s, /const vao = phuTrach \? b : \{ \.\.\.b, soDinhDanh: undefined \}/)
})

test('API, trang tập huấn không ghi CSDL trực tiếp (mọi ghi qua lib/qlvt/tap-huan-may-chu)', () => {
  for (const p of [...ROUTE, 'app/dashboard/phong-ql-vt/tap-huan/page.tsx', 'app/dashboard/phong-ql-vt/tap-huan/[id]/page.tsx',
    'app/dashboard/phong-ql-vt/tap-huan/[id]/in-gcn/page.tsx', 'app/dashboard/phong-ql-vt/tap-huan/phu-trach/page.tsx']) {
    assert.doesNotMatch(doc(p), /\bdb\.|\$executeRaw|\$queryRaw/, p)
  }
})

test('lớp máy chủ: không tự công nhận, cấp số GCN trong khoá, nhật ký không chứa họ tên/số định danh', () => {
  const s = doc('lib/qlvt/tap-huan-may-chu.ts')
  assert.match(s, /if \(k\.nhapBoiId === u\.id\) throw new LoiTh\(403/)
  assert.match(s, /pg_advisory_xact_lock\(hashtext\(\$\{KHOA_SO_GCN\}\)\)/)
  for (const m of s.matchAll(/ghiNhatKy\(u, '[A-Z_]+', [^,]+, ([^)]*)\)/g)) {
    assert.doesNotMatch(m[1], /hoTen|soDinhDanh|ngaySinh|diaChi/, m[0])
  }
  // Trang in chỉ cho người phụ trách
  assert.match(doc('app/dashboard/phong-ql-vt/tap-huan/[id]/in-gcn/page.tsx'), /if \(!\(await laPhuTrach\(user\)\)\) redirect\('\/forbidden'\)/)
})
