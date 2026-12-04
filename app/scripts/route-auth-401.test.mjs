// Kiểm TĨNH mọi route API (app/api/**/route.ts) bằng CÂY CÚ PHÁP TypeScript (Codex AI-10 #1: bản regex sót/nhầm).
// Hàm chặn quyền requireXxx() dùng redirect() của Next → gọi BÊN TRONG khối `try` có `catch` thì lệnh chuyển hướng bị
// bắt và đổi thành 500 (AI-10, 26/11/2026: 7 route trả 500 cho khách); gọi NGOÀI try thì khách nhận chuyển hướng
// 307 tới /login (trang HTML) thay vì lỗi JSON (Codex AI-10 #2); bọc riêng `try { await requireXxx() } catch { 401 }`
// thì gộp lỗi CSDL thành 401 và lẫn 401/403 (Codex AI-10 vòng 2 #3). Từ 26/11/2026 mọi route API đã chuyển sang
// xacThucApi() / xacThucApiQuyen() (lib/auth.ts: 401/403/500 JSON) → CẤM MỌI lời gọi requireXxx() trong route API.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, dirname, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

const APP = dirname(dirname(fileURLToPath(import.meta.url)))
const ts = createRequire(join(APP, 'package.json'))('typescript')
const LA_GUARD = /^require[A-Z]\w*$/

function cacTep(dir) {
  const out = []
  for (const ten of readdirSync(dir)) {
    const p = join(dir, ten)
    if (statSync(p).isDirectory()) out.push(...cacTep(p))
    else if (ten === 'route.ts') out.push(p)
  }
  return out
}

/** Tên hàm được gọi (định danh hoặc a.b → b), kể cả qua alias import `{ requireAuth as ra }`. */
function tenGoi(call, alias) {
  const e = call.expression
  const ten = ts.isIdentifier(e) ? e.text : ts.isPropertyAccessExpression(e) ? e.name.text : null
  return ten ? alias.get(ten) ?? ten : null
}

/** Vi phạm "guard trong try có catch" của một tệp nguồn. */
export function viPham(src, tenTep = 'route.ts') {
  const sf = ts.createSourceFile(tenTep, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  const alias = new Map()
  for (const st of sf.statements) {
    const nb = ts.isImportDeclaration(st) ? st.importClause?.namedBindings : null
    if (nb && ts.isNamedImports(nb)) for (const el of nb.elements) if (el.propertyName) alias.set(el.name.text, el.propertyName.text)
  }
  const out = []
  const di = (node, tryBaoQuanh) => {
    if (ts.isTryStatement(node)) {
      ts.forEachChild(node.tryBlock, (c) => di(c, node))
      if (node.catchClause) di(node.catchClause, tryBaoQuanh)
      if (node.finallyBlock) di(node.finallyBlock, tryBaoQuanh)
      return
    }
    // Hàm lồng (arrow/function) có phạm vi riêng: try bên ngoài không bắt được lỗi ném khi hàm lồng chạy sau
    if (ts.isFunctionLike(node) && tryBaoQuanh) { ts.forEachChild(node, (c) => di(c, null)); return }
    if (ts.isCallExpression(node)) {
      const ten = tenGoi(node, alias)
      if (ten && LA_GUARD.test(ten)) {
        const dong = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1
        if (!tryBaoQuanh?.catchClause) {
          out.push({ dong, guard: ten, loai: 'chuyển hướng 307 (guard ngoài try)' })
        } else {
          const khoi = tryBaoQuanh.tryBlock.statements
          const motLenh = khoi.length === 1 && khoi[0].getStart(sf) <= node.getStart(sf) && node.getEnd() <= khoi[0].getEnd()
          out.push({ dong, guard: ten, loai: motLenh ? 'gộp lỗi (try bọc riêng guard — dùng xacThucApi)' : '500 (guard trong try dùng chung)' })
        }
      }
    }
    ts.forEachChild(node, (c) => di(c, tryBaoQuanh))
  }
  di(sf, null)
  return out
}

test('viPham (AST): bắt guard trong try dùng chung, kể cả không await / alias / try lồng / arrow export; chấp nhận mẫu hợp lệ', () => {
  const sai = [
    `export async function GET() {\n  try {\n    const u = await requireAuth()\n    return x\n  } catch (e) {\n    return Response.json({}, { status: 500 })\n  }\n}`,
    `export const GET = async () => { try { const u = await requireAuth(); return 1 } catch { return 2 } }`,
    `export async function GET() { try { requireAuth().then(() => 1); return 1 } catch { return 2 } }`,
    `import { requireAuth as ra } from '@/lib/auth'\nexport async function GET() { try { await ra(); return 1 } catch { return Response.json({}, { status: 500 }) } }`,
    // try lồng: try trong có catch trả 401 nhưng còn lệnh khác → sai
    `export async function GET() { try { try { const u = await requireAuth(); doX() } catch { return Response.json({}, { status: 401 }) } } catch { return 500 } }`,
  ]
  for (const s of sai) assert.equal(viPham(s).length, 1, s)
  // Guard ngoài try (kể cả sau try đã đóng, try chỉ có finally, trong hàm lồng) → khách nhận chuyển hướng 307
  const chuyenHuong = [
    `export async function GET() {\n  const u = await requireAuth()\n  try {\n    return 1\n  } catch { return 2 }\n}`,
    `export async function GET() { try { x() } catch { return 1 } ; const u = await requireAuth() }`,
    `export async function GET() { try { await requireAuth() } finally { done() } }`,
    `export async function GET() { try { const f = async () => { await requireAuth() }; return f } catch { return 2 } }`,
  ]
  for (const s of chuyenHuong) assert.deepEqual(viPham(s).map((v) => v.loai), ['chuyển hướng 307 (guard ngoài try)'], s)
  // Try bọc riêng guard: không 500 nhưng gộp lỗi CSDL thành 401, lẫn 401/403 → cũng cấm trong route API
  const bocRieng = [
    `export async function GET() {\n  let u\n  try {\n    u = await requireOfficeAccess()\n  } catch {\n    return NextResponse.json({ error: 'x' }, { status: 401 })\n  }\n}`,
    `async function nguoiDung() { try { return await requireHtktAccess() } catch { return null } }`,
  ]
  for (const s of bocRieng) assert.deepEqual(viPham(s).map((v) => v.loai), ['gộp lỗi (try bọc riêng guard — dùng xacThucApi)'], s)
  const dung = [
    `export async function GET() { const xt = await xacThucApi('x'); if (xt.phanHoi) return xt.phanHoi; return 1 }`,
    `export async function GET() { const xt = await xacThucApiQuyen('x', canAccessOffice); if (xt.phanHoi) return xt.phanHoi; return 1 }`,
  ]
  for (const s of dung) assert.equal(viPham(s).length, 0, s)
})

test('mọi route API: không gọi requireXxx() (redirect) — khách nhận 401 JSON, thiếu quyền 403, lỗi hạ tầng 500', () => {
  const loi = []
  for (const f of cacTep(join(APP, 'app', 'api'))) {
    for (const v of viPham(readFileSync(f, 'utf8'), f)) loi.push(`${relative(APP, f)}:${v.dong} ${v.guard}() → ${v.loai}`)
  }
  assert.deepEqual(loi, [], `Route gọi guard trong try dùng chung:\n${loi.join('\n')}`)
})
