// QV-06: sinh sơ đồ phân hệ QLVT TỪ MÃ → docs/qlvt/so-do/qlvt-graph.json (nguồn, có version) + so-do-qlvt.html (SVG tĩnh,
// không script, không tải gì ngoài: mở được không cần mạng). Mỗi cạnh mang `provenance` = tệp:dòng và `evidence` = đoạn
// của chính dòng đó; sau khi sinh, script đọc lại từng tệp:dòng để kiểm (sai → mã thoát 1, không ghi tệp).
//
// Nguồn trích TỰ ĐỘNG: route app/app/api/qlvt/**/route.ts (phương thức, hàm kiểm quyền, import lib/qlvt, SQL trực tiếp);
// lib/qlvt/*.ts (import lẫn nhau, câu SQL đọc/ghi bảng qlvt_* | tap_huan_*); trang + component gọi /api/qlvt/... hoặc import
// lib/qlvt; ERD từ migration 061–066 (REFERENCES). Sơ đồ trạng thái + biên ngoài (tiện ích, Excel, qlvt.moc.gov.vn) dùng NEO:
// mỗi cạnh khai một mẫu phải khớp đúng một dòng mã; mã đổi làm neo hỏng → dừng, không vẽ sơ đồ sai.
//
// Chạy (từ thư mục gốc kho hoặc app):  node tools/qlvt/so-do-qlvt.mjs [--kiem]   (--kiem: chỉ sinh + kiểm, không ghi tệp)
import fs from 'node:fs'
import path from 'node:path'
import { execSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { moHinhTuMigration, docMigration } from './doi-chieu-danh-muc-qlvt.mjs'

const GOC = 'C:/Troly/HTKT'
const RA = path.join(GOC, 'docs/qlvt/so-do')
export const PHIEN_BAN = '1.0.0'

const rel = (p) => path.relative(GOC, p).split(path.sep).join('/')
const dong = new Map()
const docDong = (f) => { if (!dong.has(f)) dong.set(f, fs.readFileSync(path.join(GOC, f), 'utf8').split(/\r?\n/)); return dong.get(f) }
const lietKe = (thuMuc, loc) => {
  const kq = []
  const di = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) di(p); else if (loc(p)) kq.push(p) } }
  di(path.join(GOC, thuMuc)); return kq.map(rel).sort()
}
const laChuThich = (s) => /^\s*(\/\/|\*|\/\*)/.test(s)
const chuan = (s) => s.trim().replace(/\s+/g, ' ')
/** Trích ≤140 ký tự của dòng, quanh vị trí `vt` (phần khớp) để bằng chứng không bị cắt mất đoạn quyết định; "…" = có cắt. */
const cat = (s, vt = 0) => {
  const t = chuan(s); if (t.length <= 140) return t
  const v = chuan(s.slice(0, vt) + 'x').length - 1
  const a = Math.max(0, Math.min(v - 40, t.length - 140))
  return (a > 0 ? '…' : '') + t.slice(a, a + 140) + (a + 140 < t.length ? '…' : '')
}
/** Bằng chứng còn khớp dòng mã hiện tại (đoạn trích phải nằm nguyên trong dòng). */
const conKhop = (s, ev) => s != null && chuan(s).includes(ev.replace(/^…/, '').replace(/…$/, ''))

/** Neo: tìm đúng MỘT dòng khớp mẫu trong tệp; không có hoặc nhiều dòng → lỗi (mã đổi, phải xem lại sơ đồ). */
export function neo(f, mau) {
  const l = docDong(f), tim = []
  l.forEach((s, i) => { if (mau.test(s)) tim.push(i) })
  if (tim.length !== 1) throw new Error(`Neo ${f} ${mau}: khớp ${tim.length} dòng (cần đúng 1)`)
  return { provenance: `${f}:${tim[0] + 1}`, evidence: cat(l[tim[0]], l[tim[0]].search(mau)) }
}

function doThi() {
  const nodes = new Map(), edges = []
  const nut = (id, o) => { if (!nodes.has(id)) nodes.set(id, { id, ...o }); return id }
  const canh = (from, to, kind, label, f, i, extra = {}) => {
    // Gộp cạnh trùng (cùng nguồn, đích, loại); FK chỉ gộp khi cùng bộ cột — không giấu FK khác cột (Codex QV-06 #2).
    const cu = edges.find((e) => e.from === from && e.to === to && e.kind === kind && (kind !== 'fk' || e.label === label))
    const pv = `${f}:${i + 1}`
    if (cu) { if (!cu.them.includes(pv)) cu.them.push(pv); return }
    const { _vt = 0, ...them } = extra
    edges.push({ from, to, kind, label, provenance: pv, evidence: cat(docDong(f)[i], _vt), them: [], ...them })
  }
  return { nodes, edges, nut, canh }
}

const RE_BANG = /\b(insert\s+into|update|delete\s+from|from|join)\s+(?:public\.)?"?((?:qlvt|tap_huan)_[a-z0-9_]+)"?/gi
const laGhi = (k) => /insert|update|delete/i.test(k)
// Bảng chỉ có trong NHÁP (chưa áp CSDL thật): 060 tập huấn (tap_huan_*), 065 lịch sử giấy (qlvt_ls_*).
const NHAP_BANG = [['tap_huan_', 'nháp 060, chưa áp CSDL thật'], ['qlvt_ls_', 'nháp 065, chưa áp CSDL thật']]
const nhapCua = (t) => NHAP_BANG.find(([p]) => t.startsWith(p))?.[1]
const nhanBang = (t) => (nhapCua(t) ? 'proposed' : 'verified')

/** Quét SQL đọc/ghi bảng trong một tệp → cạnh nguon → bảng. */
function quetBang(g, f, nguon) {
  docDong(f).forEach((s, i) => {
    if (laChuThich(s)) return
    for (const m of s.matchAll(RE_BANG)) {
      if (/^update$/i.test(m[1]) && /\bfor\s+update\b/i.test(s.slice(Math.max(0, m.index - 4), m.index + 6))) continue
      const t = m[2]
      if (/_(idx|uq|chk|pkey|fkey|trg)$/.test(t)) continue
      g.nut(`bang:${t}`, { type: 'bang', label: t, status: nhanBang(t), note: nhapCua(t) })
      g.canh(nguon, `bang:${t}`, laGhi(m[1]) ? 'ghi' : 'doc', laGhi(m[1]) ? 'ghi' : 'đọc', f, i, { _vt: m.index })
    }
  })
}

const urlRoute = (f) => '/' + path.posix.dirname(f.replace(/^app\/app\//, ''))
const reRoute = (u) => new RegExp('^' + u.replace(/\[[^\]]+\]/g, '[^/]+') + '$')
const soDong = (u) => (u.match(/\[[^\]]+\]/g) ?? []).length

/** URL → route theo quy tắc Next: đoạn tĩnh thắng đoạn động; không khớp route nào → lỗi (không đoán). (Codex QV-06 #1) */
export function khopRoute(dsRoute, u) {
  const ung = dsRoute.filter((x) => x.re.test(u)).sort((a, b) => soDong(a.u) - soDong(b.u) || a.u.localeCompare(b.u))
  if (!ung.length) throw new Error(`URL ${u} không khớp route /api/qlvt nào`)
  if (ung.length > 1 && soDong(ung[0].u) === soDong(ung[1].u)) throw new Error(`URL ${u} nhập nhằng: ${ung.map((x) => x.u).join(', ')}`)
  return ung[0]
}

/** Import trong một tệp (cả nhiều dòng): trả {ten, kieu: 'type'|'runtime', i: dòng chứa đường dẫn}. (Codex QV-06 #5) */
function quetImport(f, reDich) {
  const van = docDong(f).join('\n'), kq = []
  const re = /^[ \t]*(import|export)\s+(type\s+)?(?:[^;'"]*?\s+from\s+)?'([^']+)'/gm
  for (const m of van.matchAll(re)) {
    const d = reDich.exec(m[3]); if (!d) continue
    const i = van.slice(0, m.index + m[0].length).split('\n').length - 1
    kq.push({ ten: d[1], kieu: m[2] ? 'type' : 'runtime', i })
  }
  if (/\bimport\s*\(\s*['"`](@\/lib\/qlvt|\.\/)/.test(van)) throw new Error(`${f}: có import động — bộ sinh chưa xử lý, xem lại`)
  return kq
}
const RE_LIB = /^@\/lib\/qlvt\/([\w-]+)$/
const RE_LIB_TRONG = /^(?:\.\/|@\/lib\/qlvt\/)([\w-]+)$/

export function sinh() {
  const g = doThi()
  // ── Route ──
  const route = lietKe('app/app/api/qlvt', (p) => p.endsWith('route.ts'))
  const dsRoute = []
  for (const f of route) {
    const u = urlRoute(f), id = `route:${u}`, l = docDong(f)
    const pt = [], quyen = []
    l.forEach((s, i) => {
      const m = /^export\s+async\s+function\s+(GET|POST|PUT|PATCH|DELETE)\b/.exec(s); if (m) pt.push({ m: m[1], i })
      const q = /\b(xacThucApi\w*|requireDeptAccess|laThanhVienPhong|kiemToken)\s*\(/.exec(s); if (q && !laChuThich(s)) quyen.push({ ham: q[1], i })
    })
    // Quyền theo TỪNG handler: lời gọi hàm kiểm quyền nằm trong thân phương thức (từ dòng export tới export kế) hoặc
    // trong hàm cục bộ cấp tệp được phương thức đó gọi (Codex QV-06 #6: trước chỉ thấy "có tên hàm trong tệp").
    const thanPt = pt.map((p, k) => ({ ...p, het: pt[k + 1]?.i ?? l.length }))
    const hamCucBo = new Map()
    l.forEach((s, i) => { const h = /^(?:async\s+)?function\s+(\w+)\s*\(/.exec(s); if (h) hamCucBo.set(h[1], i) })
    const quyenCua = (a, b, tham = new Set()) => {
      const kq = quyen.filter((q) => q.i >= a && q.i < b).map((q) => `${q.ham}@${q.i + 1}`)
      for (const [ten, i0] of hamCucBo) {
        if (tham.has(ten) || !l.slice(a, b).some((s) => new RegExp(`\\b${ten}\\s*\\(`).test(s))) continue
        tham.add(ten)
        const het = [...hamCucBo.values(), ...pt.map((p) => p.i), l.length].filter((x) => x > i0).sort((x, y) => x - y)[0]
        kq.push(...quyenCua(i0, het, tham))
      }
      return kq
    }
    const quyenPt = Object.fromEntries(thanPt.map((p) => [p.m, [...new Set(quyenCua(p.i, p.het))]]))
    g.nut(id, { type: 'route', label: `${pt.map((x) => x.m).join(',')} ${u}`, status: 'verified', provenance: `${f}:${(pt[0]?.i ?? 0) + 1}`, quyen: quyenPt })
    dsRoute.push({ u, id, re: reRoute(u) })
    for (const k of quetImport(f, RE_LIB)) g.canh(id, `lib:${k.ten}`, k.kieu === 'type' ? 'kieu' : 'goi', k.kieu === 'type' ? 'import type' : 'import', f, k.i)
    quetBang(g, f, id)
  }
  // ── lib/qlvt ──
  for (const f of lietKe('app/lib/qlvt', (p) => p.endsWith('.ts') && !p.endsWith('.test.ts'))) {
    const ten = path.basename(f, '.ts'), id = `lib:${ten}`
    g.nut(id, { type: 'lib', label: ten, status: 'verified', provenance: `${f}:1` })
    for (const k of quetImport(f, RE_LIB_TRONG)) g.canh(id, `lib:${k.ten}`, k.kieu === 'type' ? 'kieu' : 'goi', k.kieu === 'type' ? 'import type' : 'import', f, k.i)
    quetBang(g, f, id)
  }
  // ── Trang + component gọi API / import lib ──
  const ui = [...lietKe('app/app/dashboard/phong-ql-vt', (p) => /\.tsx?$/.test(p)), ...lietKe('app/components/qlvt', (p) => /\.tsx?$/.test(p))]
  for (const f of ui) {
    const l = docDong(f), id = `ui:${f.replace(/^app\//, '')}`
    const nutUi = () => g.nut(id, { type: 'ui', label: f.replace(/^app\/(app\/dashboard\/|components\/)/, ''), status: 'verified', provenance: `${f}:1` })
    l.forEach((s, i) => {
      if (laChuThich(s)) return
      for (const m of s.matchAll(/[`'"](\/api\/qlvt\/[^`'"?\s]*)/g)) {
        const u = m[1].replace(/\$\{[^}]+\}/g, 'X').replace(/\/$/, '')
        const r = khopRoute(dsRoute, u)
        nutUi(); g.canh(id, r.id, 'api', 'gọi API', f, i, { _vt: m.index })
      }
    })
    for (const k of quetImport(f, RE_LIB)) { nutUi(); g.canh(id, `lib:${k.ten}`, k.kieu === 'type' ? 'kieu' : 'goi', k.kieu === 'type' ? 'import type' : 'import', f, k.i) }
  }
  // ── Biên ngoài (neo) ──
  const ngoai = [
    ['ngoai:qlvt', { type: 'ngoai', label: 'qlvt.moc.gov.vn (Bộ XD)', status: 'verified' }],
    ['ngoai:tien-ich', { type: 'ngoai', label: 'Tiện ích Chrome (tools/qlvt-tien-ich)', status: 'verified' }],
    ['ngoai:excel', { type: 'ngoai', label: 'Excel ModDongBoHTKT (ngoài kho)', status: 'inferred' }],
  ]
  for (const [id, o] of ngoai) g.nut(id, o)
  const bien = [
    ['ui:components/qlvt/lay-tu-qlvt.tsx', 'ngoai:tien-ich', 'lenh', 'ra lệnh lấy số', 'app/components/qlvt/lay-tu-qlvt.tsx', /c\.runtime\.sendMessage\(MA_TIEN_ICH_QLVT/],
    ['ngoai:tien-ich', 'ngoai:qlvt', 'doc', 'đọc tab đã đăng nhập', 'tools/qlvt-tien-ich/tien-ich/background.js', /^const TRANG_QLVT = /],
    ['ngoai:tien-ich', 'ui:components/qlvt/lay-tu-qlvt.tsx', 'tra', 'trả gói (chỉ trang Sở gọi được)', 'tools/qlvt-tien-ich/tien-ich/background.js', /onMessageExternal\.addListener/],
    ['ngoai:excel', 'route:/api/qlvt/dong-bo', 'api', 'gửi gói kèm token (kênh TOKEN)', 'app/app/api/qlvt/dong-bo/route.ts', /Xác thực token TRƯỚC khi đọc body/, { status: 'inferred' }],
  ]
  for (const [a, b, k, nh, f, mau, ex] of bien) { const n = neo(f, mau); const i = +n.provenance.split(':').pop() - 1; g.canh(a, b, k, nh, f, i, { ...ex, _vt: docDong(f)[i].search(mau) }) }

  // ── Trạng thái lần đồng bộ (neo) ──
  const st = doThi()
  const TT = [
    ['tt:moi', 'Gói mới nhận', 'nhan-goi'],
    ['tt:CHO_DUYET', 'CHO_DUYET'], ['tt:OK', 'OK (công bố)'], ['tt:BI_TU_CHOI', 'BI_TU_CHOI'],
    ['tt:phien', 'Phiên hiện hành = lần này'], ['tt:QUA_CU', 'Danh sách: QUA_CU (từ chối gắn)'],
  ]
  for (const [id, label] of TT) st.nut(id, { type: id === 'tt:QUA_CU' ? 'ghichu' : 'trangthai', label, status: 'verified' })
  const ttNeo = neo('app/prisma/migrations_manual/061_qlvt_dong_bo.sql', /CONSTRAINT qlvt_lan_trangthai_chk CHECK/)
  // Mỗi cạnh: neo thao tác ghi + các neo ĐIỀU KIỆN (vào `them`) — một dòng khớp không đủ chứng minh chuyển trạng thái (Codex QV-06 #3/#4).
  const NG = 'app/lib/qlvt/nhan-goi.ts', DU = 'app/app/api/qlvt/dong-bo/[id]/duyet/route.ts', DS = 'app/lib/qlvt/danh-sach-may-chu.ts'
  const C = [
    ['tt:moi', 'tt:BI_TU_CHOI', 'gói hỏng/GOI_CU/lỗi ghi|ghi lần BI_TU_CHOI khi: body không phải JSON, gói không hợp lệ, GOI_CU (không mới hơn phiên), lỗi ghi. Token sai (401), 413/415/429/503 trả lỗi, KHÔNG tạo lần', NG,
      /values \(\$\{nd\.kenh\}, \$\{nd\.tokenId\}, \$\{nd\.userId\}, \$\{sha\}, \$\{bytes\}, 'BI_TU_CHOI'/,
      [[NG, /await ghiTuChoi\(nd, sha, body\.length, \['Body không phải JSON hợp lệ'\]\)/], [NG, /await ghiTuChoi\(nd, sha, body\.length, kq\.loi\)/],
        [NG, /'GOI_CU', true\)/], [NG, /if \(e\.ghiNhatKy\) await ghiTuChoi/], [NG, /await ghiTuChoi\(nd, sha, body\.length, \['Lỗi máy chủ khi ghi/],
        ['app/app/api/qlvt/dong-bo/route.ts', /if \(!nd\) return traLoi\(401/]]],
    ['tt:moi', 'tt:CHO_DUYET', 'có số bất thường so với phiên hiện hành', NG, /const trangThai = lyDo\.length \? 'CHO_DUYET' : 'OK'/],
    ['tt:moi', 'tt:OK', 'không bất thường → OK ngay', NG, /const trangThai = lyDo\.length \? 'CHO_DUYET' : 'OK'/],
    ['tt:OK', 'tt:phien', 'đồng bộ OK: chuyển con trỏ (DONG_BO_OK)', NG, /values \(1, \$\{id\}::bigint, \$\{nd\.userId\}, 'DONG_BO_OK'\)/],
    ['tt:CHO_DUYET', 'tt:OK', 'lãnh đạo duyệt OK (có điều kiện)|duyệt OK khi: đã niêm phong, người duyệt ≠ người đẩy, mới hơn phiên (không CU_HON_PHIEN), danh sách chưa dọn (không DS_DA_DON)', DU,
      /update qlvt_lan_dong_bo set "trangThai" = \$\{quyetDinh\}/,
      [[DU, /if \(l\[0\]\.trangThai !== 'CHO_DUYET' \|\| !l\[0\]\.daNiemPhong\)/], [DU, /if \(l\[0\]\.userId === xt\.user\.id\)/], [DU, /ma: 'CU_HON_PHIEN'/], [DU, /ma: 'DS_DA_DON'/]]],
    ['tt:CHO_DUYET', 'tt:BI_TU_CHOI', 'lãnh đạo từ chối|lãnh đạo từ chối (đã niêm phong, người duyệt ≠ người đẩy)', 'app/prisma/migrations_manual/061_qlvt_dong_bo.sql', /IF NEW\."trangThai" NOT IN \('OK', 'BI_TU_CHOI'\) OR NEW\."duyetBoiId" IS NULL/,
      [[DU, /update qlvt_lan_dong_bo set "trangThai" = \$\{quyetDinh\}/]]],
    ['tt:OK', 'tt:phien', 'duyệt OK: chuyển con trỏ (DUYET)', DU, /values \(1, \$\{id\}::bigint, \$\{xt\.user\.id\}, 'DUYET'\)/],
    ['tt:CHO_DUYET', 'tt:QUA_CU', 'DS đến muộn (≥3 lần mới hơn)|danh sách đến muộn (khi đã cài 066): đã có ≥3 lần chờ duyệt mới hơn còn danh sách chưa dọn → từ chối gắn, lần giữ nguyên', DS, /'QUA_CU'\)/,
      [[DS, /if \(co066 && lan\.trangThai === 'CHO_DUYET'\)/], [DS, /where d\."lanDongBoId" > \$\{lan\.id\}::bigint and not d\."daDonDong" and l\."trangThai" = 'CHO_DUYET'/]]],
  ]
  C.forEach(([a, b, nh, f, mau, dk = []], k) => {
    const n = neo(f, mau)
    const [ngan, dai] = nh.split('|')
    st.canh(a, b, `chuyen${k}`, ngan, f, +n.provenance.split(':').pop() - 1, { _vt: docDong(f)[+n.provenance.split(':').pop() - 1].search(mau) })
    if (dai) st.edges.at(-1).chiTiet = dai
    st.edges.at(-1).dieuKien = dk.map(([f2, m2]) => neo(f2, m2))
  })
  const khoa = neo('app/prisma/migrations_manual/061_qlvt_dong_bo.sql', /IF OLD\."trangThai" <> 'CHO_DUYET' THEN/)

  // ── ERD từ migration ──
  const erd = doThi()
  const mh = moHinhTuMigration(docMigration())
  for (const { file } of docMigration()) {
    const f = `app/prisma/migrations_manual/${file}`, l = docDong(f)
    // Tách thành MỤC (một cột/ràng buộc của CREATE TABLE, hoặc cả câu ALTER TABLE) theo độ sâu ngoặc, kể cả mục nhiều dòng;
    // mỗi FK một cạnh, nhãn = cột nguồn → cột đích (Codex QV-06 #2).
    const sau = (s) => s.replace(/--.*$/, '').replace(/'[^']*'/g, "''")
    let bang = null, sauNgoac = 0, muc = null, moi = false
    const dongMuc = () => {
      if (!muc) return
      const t = muc.van.replace(/\s+/g, ' ')
      const re = /(?:CONSTRAINT\s+(\w+)\s+)?(?:FOREIGN KEY\s*\(([^)]+)\)\s*)?REFERENCES\s+public\.(\w+)\s*\(([^)]+)\)/gi
      for (const m of t.matchAll(re)) {
        const cotNguon = (m[2] ?? /^\s*"?(\w+)"?\s/.exec(t)?.[1] ?? '?').replace(/"/g, '').replace(/\s*,\s*/g, ', ')
        const cotDich = m[4].replace(/"/g, '').replace(/\s*,\s*/g, ', ')
        if (!m[3].startsWith('qlvt_')) erd.nut(`bang:${m[3]}`, { type: 'bang-ngoai', label: m[3], status: 'verified' })
        erd.canh(`bang:${muc.bang}`, `bang:${m[3]}`, 'fk', `(${cotNguon}) → (${cotDich})`, f, muc.i, m[1] ? { rangBuoc: m[1] } : {})
      }
      muc = null
    }
    l.forEach((s, i) => {
      if (/^\s*--/.test(s)) return
      const c = /^\s*CREATE TABLE (?:IF NOT EXISTS )?public\.(\w+)\s*\(/i.exec(s)
      if (c) { bang = c[1]; sauNgoac = 0; moi = true; erd.nut(`bang:${bang}`, { type: 'bang', label: bang, status: 'verified', provenance: `${f}:${i + 1}`, mig: file.slice(0, 3), soCot: mh.bang[bang]?.cot.length, moTa: mh.bang[bang]?.moTa ?? null }); return }
      const a = /^\s*ALTER TABLE (?:ONLY |IF EXISTS )*public\.(\w+)\b/i.exec(s)
      if (a) { dongMuc(); muc = { bang: a[1], i, van: '', alter: true } }
      if (bang && !muc?.alter) {
        if (sauNgoac === 0 && /^\s*\);/.test(s)) { dongMuc(); bang = null; return }
        if (sauNgoac === 0 && moi) { dongMuc(); muc = { bang, i, van: '' } }
      }
      if (muc) {
        muc.van += ' ' + sau(s)
        if (sau(s).trim()) moi = /,$/.test(sau(s).trimEnd()) // mục mới chỉ bắt đầu sau dấu phẩy cuối dòng ở độ sâu 0
        if (!muc.alter) sauNgoac += (sau(s).match(/\(/g) ?? []).length - (sau(s).match(/\)/g) ?? []).length
        if (muc.alter && /;\s*$/.test(sau(s))) dongMuc()
        else if (!muc.alter && sauNgoac < 0) { dongMuc(); bang = null; sauNgoac = 0 }
      }
    })
    dongMuc()
  }
  return {
    luong: g, trangThai: st, erd,
    ghiChuTrangThai: [{ text: 'Trạng thái hợp lệ (CHECK)', ...ttNeo }, { text: 'OK và BI_TU_CHOI là trạng thái cuối: không đổi nữa', ...khoa }],
  }
}

// ── Kiểm tệp:dòng ──
export function kiem(json) {
  const loi = []
  for (const [ten, v] of Object.entries(json.views)) {
    const ids = new Set(v.nodes.map((n) => n.id))
    for (const e of v.edges) {
      if (!ids.has(e.from) || !ids.has(e.to)) loi.push(`${ten}: cạnh treo ${e.from} → ${e.to}`)
      for (const pv of [e.provenance, ...(e.them ?? [])]) {
        const m = /^(.+):(\d+)$/.exec(pv)
        if (!m) { loi.push(`${ten}: provenance sai dạng ${pv}`); continue }
        const s = docDong(m[1])[+m[2] - 1]
        if (s == null) loi.push(`${ten}: ${pv} không tồn tại`)
        else if (pv === e.provenance && !conKhop(s, e.evidence)) loi.push(`${ten}: ${pv} không còn khớp bằng chứng`)
      }
      for (const dk of e.dieuKien ?? []) {
        const m = /^(.+):(\d+)$/.exec(dk.provenance), s = m && docDong(m[1])[+m[2] - 1]
        if (!conKhop(s, dk.evidence)) loi.push(`${ten}: điều kiện ${dk.provenance} không còn khớp bằng chứng`)
      }
    }
  }
  return loi
}

// ── Xuất JSON ──
const xuatView = (g) => ({ nodes: [...g.nodes.values()], edges: g.edges })
export function lapJson(d, commit) {
  // Bỏ nút không có cạnh nào (trang không gọi API / không import lib) — trừ ERD (bảng không FK vẫn là bảng).
  const gon = (g) => { const co = new Set(g.edges.flatMap((e) => [e.from, e.to])); return { nodes: [...g.nodes.values()].filter((n) => co.has(n.id)), edges: g.edges } }
  const toan = gon(d.luong)
  // Luồng đồng bộ: từ biên ngoài + route dong-bo/danh-sach/phien/token, đi xuôi qua lib tới bảng.
  const goc = new Set(toan.nodes.filter((n) => n.type === 'ngoai' || /^route:\/api\/qlvt\/(dong-bo|danh-sach\/phien|token)/.test(n.id) || n.id === 'ui:components/qlvt/lay-tu-qlvt.tsx' || n.id === 'ui:components/qlvt/duyet-dong-bo.tsx').map((n) => n.id))
  const den = new Set(goc), hang = [...goc]
  while (hang.length) { const x = hang.pop(); for (const e of toan.edges) if (e.from === x && !den.has(e.to) && (e.to.startsWith('lib:') || e.to.startsWith('bang:') || e.to.startsWith('route:') || e.to.startsWith('ngoai:') || e.to.startsWith('ui:'))) { den.add(e.to); hang.push(e.to) } }
  const dongBo = { nodes: toan.nodes.filter((n) => den.has(n.id)), edges: toan.edges.filter((e) => den.has(e.from) && den.has(e.to)) }
  return {
    schema: 'qlvt-graph', version: PHIEN_BAN, generated: new Date().toISOString().slice(0, 10), commit,
    generator: 'tools/qlvt/so-do-qlvt.mjs (trích tự động từ mã; trạng thái + biên ngoài theo neo khớp đúng một dòng)',
    status_legend: { verified: 'thấy trong mã ở tệp:dòng', inferred: 'suy luận (thành phần ngoài kho)', proposed: 'chưa áp CSDL thật (nháp)' },
    notes: d.ghiChuTrangThai,
    views: { luong_dong_bo: dongBo, toan_phan_he: toan, trang_thai_lan: xuatView(d.trangThai), erd: xuatView(d.erd) },
  }
}

// ── Vẽ SVG ──
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const LOP = { ngoai: 'bx', ui: 'bg', route: 'bv', lib: 'bl', bang: 'bd', 'bang-ngoai': 'bx', trangthai: 'bv', ghichu: 'bp' }
const MAU = { ghi: '#b91c1c', doc: '#64748b', goi: '#0369a1', kieu: '#94a3b8', api: '#15803d', lenh: '#7c3aed', tra: '#7c3aed', fk: '#475569', chuyen: '#0f172a' }

function veCot(v, cot, tieuDe) {
  const W = 230, H = 24, GAP = 6, X0 = 10, DX = 300, Y0 = 40
  const cols = cot.map((loc) => v.nodes.filter(loc))
  // Thứ tự trong cột: trọng tâm theo cột trước (giảm cắt chéo), một lượt.
  const vt = new Map()
  cols.forEach((c, ci) => {
    if (ci > 0) {
      const tt = (n) => { const ys = v.edges.filter((e) => e.to === n.id && vt.has(e.from)).map((e) => vt.get(e.from).y); return ys.length ? ys.reduce((a, b) => a + b, 0) / ys.length : 1e9 }
      c.sort((a, b) => tt(a) - tt(b) || a.label.localeCompare(b.label))
    } else c.sort((a, b) => a.label.localeCompare(b.label))
    c.forEach((n, i) => vt.set(n.id, { x: X0 + ci * DX, y: Y0 + i * (H + GAP) }))
  })
  const cao = Y0 + Math.max(...cols.map((c) => c.length)) * (H + GAP) + 10
  const rong = X0 + cot.length * DX
  const o = [`<svg viewBox="0 0 ${rong} ${cao}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(tieuDe)}">`, MARKER]
  tieuDe.split('|').forEach((t, i) => o.push(`<text x="${X0 + i * DX}" y="22" class="t">${esc(t)}</text>`))
  for (const e of v.edges) {
    const a = vt.get(e.from), b = vt.get(e.to); if (!a || !b) continue
    const x1 = a.x + W, y1 = a.y + H / 2, x2 = b.x, y2 = b.y + H / 2
    const lui = x2 <= x1 // cạnh cùng cột/ngược chiều: vòng ra ngoài
    const d = lui ? `M${x1},${y1} C${x1 + 40},${y1} ${x1 + 40},${y2} ${b.x + W},${y2}` : `M${x1},${y1} C${(x1 + x2) / 2},${y1} ${(x1 + x2) / 2},${y2} ${x2},${y2}`
    o.push(`<path d="${d}" class="ln${e.status === 'inferred' ? ' lni' : ''}" stroke="${MAU[e.kind] ?? '#475569'}"><title>${esc(`${e.label}: ${e.provenance}${e.them?.length ? ` (+${e.them.length} chỗ)` : ''}`)}</title></path>`)
  }
  for (const n of v.nodes) {
    const p = vt.get(n.id); if (!p) continue
    o.push(`<g><title>${esc([n.id, n.provenance, n.note, n.quyen ? 'quyền: ' + Object.entries(n.quyen).map(([k, q]) => `${k}=${q.join('+') || 'KHÔNG'}`).join('; ') : ''].filter(Boolean).join(' · '))}</title><rect x="${p.x}" y="${p.y}" width="${W}" height="${H}" rx="4" class="${LOP[n.type] ?? 'bx'}${n.status !== 'verified' ? ' bp' : ''}"/><text x="${p.x + 6}" y="${p.y + 16}">${esc(n.label.length > 34 ? n.label.slice(0, 33) + '…' : n.label)}</text></g>`)
  }
  o.push('</svg>')
  return o.join('\n')
}

const MARKER = '<defs><marker id="a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#475569"/></marker></defs>'

function veTrangThai(v) {
  // Bố cục cố định (trình bày); cạnh và nhãn lấy từ neo. Đường nối cắt tại viền hộp; nhãn có viền trắng, xuống dòng.
  const VT = { 'tt:moi': [20, 190], 'tt:CHO_DUYET': [330, 40], 'tt:OK': [330, 340], 'tt:BI_TU_CHOI': [660, 40], 'tt:QUA_CU': [660, 190], 'tt:phien': [660, 340] }
  const W = 220, H = 34
  const o = ['<svg viewBox="0 0 900 400" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Trạng thái lần đồng bộ">', MARKER]
  const vien = (p, dx, dy) => { const t = Math.min((W / 2) / Math.abs(dx || 1e-9), (H / 2) / Math.abs(dy || 1e-9)); return [p[0] + W / 2 + dx * t, p[1] + H / 2 + dy * t] }
  const gom = new Map()
  for (const e of v.edges) { const k = `${e.from}|${e.to}`; gom.set(k, [...(gom.get(k) ?? []), e]) }
  const nhan = []
  for (const [k, es] of gom) {
    const [a, b] = k.split('|').map((x) => VT[x]); if (!a || !b) continue
    const dx = b[0] - a[0], dy = b[1] - a[1]
    const p1 = vien(a, dx, dy), p2 = vien(b, -dx, -dy)
    o.push(`<path d="M${p1[0].toFixed(1)},${p1[1].toFixed(1)} L${p2[0].toFixed(1)},${p2[1].toFixed(1)}" class="ln" stroke="#0f172a"><title>${esc(es.map((e) => `${e.chiTiet ?? e.label}: ${e.provenance}`).join('\n'))}</title></path>`)
    const dong = es.flatMap((e) => e.label.match(/.{1,34}(\s|$)/g) ?? [e.label]).map((s) => s.trim())
    const t = k === 'tt:moi|tt:BI_TU_CHOI' ? 0.3 : k === 'tt:CHO_DUYET|tt:QUA_CU' ? 0.62 : 0.5 // tách hai nhãn giữa sơ đồ
    const mx = p1[0] + (p2[0] - p1[0]) * t + (dx === 0 ? 8 : 0), my = p1[1] + (p2[1] - p1[1]) * t - (dong.length - 1) * 6
    nhan.push(`<text x="${mx.toFixed(1)}" y="${my.toFixed(1)}" class="s" text-anchor="${dx === 0 ? 'start' : 'middle'}" style="paint-order:stroke;stroke:#fff;stroke-width:3px">${dong.map((s, i) => `<tspan x="${mx.toFixed(1)}" dy="${i ? 12 : 0}">${esc(s)}</tspan>`).join('')}</text>`)
  }
  for (const n of v.nodes) {
    const p = VT[n.id]; if (!p) continue
    o.push(`<g><title>${esc(n.id)}</title><rect x="${p[0]}" y="${p[1]}" width="${W}" height="${H}" rx="${n.type === 'ghichu' ? 4 : 17}" class="${LOP[n.type]}"/><text x="${p[0] + 10}" y="${p[1] + 21}" class="t">${esc(n.label)}</text></g>`)
  }
  o.push(...nhan)
  o.push('</svg>')
  return o.join('\n')
}

function veErd(v) {
  const W = 230, H = 40, GAP = 14, DX = 270
  const nhom = {}
  for (const n of v.nodes) (nhom[n.type === 'bang-ngoai' ? 'ngoai' : n.mig] ??= []).push(n)
  const khoa = Object.keys(nhom).sort((a, b) => (a === 'ngoai') - (b === 'ngoai') || a.localeCompare(b))
  const vt = new Map()
  khoa.forEach((k, ci) => nhom[k].sort((a, b) => a.label.localeCompare(b.label)).forEach((n, i) => vt.set(n.id, { x: 10 + ci * DX, y: 40 + i * (H + GAP) })))
  const cao = 40 + Math.max(...khoa.map((k) => nhom[k].length)) * (H + GAP)
  const o = [`<svg viewBox="0 0 ${10 + khoa.length * DX} ${cao}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="ERD qlvt_*">`, MARKER]
  khoa.forEach((k, ci) => o.push(`<text x="${10 + ci * DX}" y="24" class="t">${k === 'ngoai' ? 'Bảng ngoài QLVT' : `Migration ${k}`}</text>`))
  for (const e of v.edges) {
    const a = vt.get(e.from), b = vt.get(e.to); if (!a || !b) continue
    const x1 = a.x + W, y1 = a.y + H / 2, x2 = b.x, y2 = b.y + H / 2
    const d = x2 > x1 ? `M${x1},${y1} C${(x1 + x2) / 2},${y1} ${(x1 + x2) / 2},${y2} ${x2},${y2}` : `M${x1},${y1} C${x1 + 30},${y1} ${x1 + 30},${y2} ${b.x + W},${y2}`
    o.push(`<path d="${d}" class="ln" stroke="#475569"><title>${esc(`${e.from.slice(5)}.${e.label} → ${e.to.slice(5)}: ${e.provenance}${e.them.length ? ` (+${e.them.length})` : ''}`)}</title></path>`)
  }
  for (const n of v.nodes) {
    const p = vt.get(n.id)
    o.push(`<g><title>${esc([n.label, n.moTa, n.provenance].filter(Boolean).join(' · '))}</title><rect x="${p.x}" y="${p.y}" width="${W}" height="${H}" rx="4" class="${LOP[n.type]}"/><text x="${p.x + 6}" y="${p.y + 16}" class="t">${esc(n.label)}</text><text x="${p.x + 6}" y="${p.y + 32}" class="s">${n.soCot != null ? `${n.soCot} cột` : 'ngoài phân hệ'}</text></g>`)
  }
  o.push('</svg>')
  return o.join('\n')
}

function bangCanh(v) {
  const ten = (id) => v.nodes.find((n) => n.id === id)?.label ?? id
  return '<table><tr><th>Từ</th><th>Đến</th><th>Loại</th><th>Tệp:dòng</th><th>Dòng mã</th></tr>'
    + v.edges.map((e) => `<tr><td>${esc(ten(e.from))}</td><td>${esc(ten(e.to))}</td><td>${esc(e.chiTiet ?? e.label)}${e.status === 'inferred' ? ' (INFERRED)' : ''}${e.rangBuoc ? `<br><span class="s">${esc(e.rangBuoc)}</span>` : ''}</td><td><code>${esc(e.provenance)}</code>${e.them?.length ? `<br><span class="s">+${e.them.length}: ${esc(e.them.join(', '))}</span>` : ''}${e.dieuKien?.length ? `<br><span class="s">điều kiện: ${e.dieuKien.map((d) => `<code>${esc(d.provenance)}</code> ${esc(d.evidence)}`).join('<br>')}</span>` : ''}</td><td><code>${esc(e.evidence)}</code></td></tr>`).join('') + '</table>'
}

export function lapHtml(json) {
  const V = json.views
  const cotLuong = [(n) => n.type === 'ngoai' || n.type === 'ui', (n) => n.type === 'route', (n) => n.type === 'lib', (n) => n.type === 'bang']
  const td = 'Ngoài / giao diện|Route /api/qlvt|lib/qlvt|Bảng CSDL'
  const phan = [
    ['Luồng đồng bộ: tiện ích/Excel → HTKT → duyệt → công bố', 'luong_dong_bo', veCot(V.luong_dong_bo, cotLuong, td)],
    ['Trạng thái lần đồng bộ', 'trang_thai_lan', veTrangThai(V.trang_thai_lan)],
    ['ERD bảng qlvt_* (migration 061–066)', 'erd', veErd(V.erd)],
    ['Toàn phân hệ QLVT', 'toan_phan_he', veCot(V.toan_phan_he, cotLuong, td)],
  ]
  return `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:">
<title>Sơ đồ phân hệ QLVT (sinh từ mã, ${esc(json.generated)})</title>
<style>
  body { font-family: "Segoe UI", Arial, sans-serif; color: #1e293b; background: #f8fafc; margin: 0; padding: 24px; }
  h1 { font-size: 22px; margin: 0 0 4px; } h2 { font-size: 17px; margin: 28px 0 6px; }
  p, li { font-size: 13px; color: #475569; }
  .card { background: #fff; border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px; overflow-x: auto; }
  svg { min-width: 900px; width: 100%; height: auto; display: block; }
  svg text { font-family: "Segoe UI", Arial, sans-serif; font-size: 11.5px; fill: #1e293b; }
  svg .t { font-weight: 600; } svg .s { font-size: 10px; fill: #64748b; }
  .bv { fill: #e0f2fe; stroke: #0369a1; } .bl { fill: #ede9fe; stroke: #6d28d9; } .bd { fill: #fef9c3; stroke: #a16207; }
  .bg { fill: #dcfce7; stroke: #15803d; } .bx { fill: #f1f5f9; stroke: #64748b; } .bp { stroke-dasharray: 5 3; fill: #fef3c7; stroke: #b45309; }
  .ln { stroke-width: 1.1; fill: none; marker-end: url(#a); opacity: .75; } .lni { stroke-dasharray: 5 4; }
  details { margin-top: 8px; } table { border-collapse: collapse; font-size: 12px; background: #fff; }
  th, td { border: 1px solid #e2e8f0; padding: 3px 6px; text-align: left; vertical-align: top; } code { font-size: 11px; }
  .s { color: #64748b; font-size: 11px; }
</style>
</head>
<body>
<h1>Sơ đồ phân hệ Quản lý vận tải (QLVT)</h1>
<p>Sinh tự động bởi <code>tools/qlvt/so-do-qlvt.mjs</code> từ mã nguồn, commit <code>${esc(json.commit)}</code>${json.nguon ? ` (băm nguồn <code>${esc(json.nguon.sha256.slice(0, 16))}</code>, ${Object.keys(json.nguon.tep).length} tệp, chi tiết trong JSON)` : ''}, ngày ${esc(json.generated)}, nguồn <code>qlvt-graph.json</code> (schema ${esc(json.schema)} v${esc(json.version)}). Rê chuột lên cạnh/hộp để xem tệp:dòng; bảng dưới mỗi sơ đồ liệt kê đủ. Tệp tĩnh: không script, không tải tài nguyên ngoài.</p>
<p>Màu hộp: <b style="color:#15803d">giao diện</b> · <b style="color:#0369a1">route</b> · <b style="color:#6d28d9">lib</b> · <b style="color:#a16207">bảng</b> · xám = ngoài phân hệ · nét đứt vàng = INFERRED/chưa áp (bảng tap_huan_* thuộc nháp 060, qlvt_ls_* thuộc nháp 065). Màu cạnh: <b style="color:#b91c1c">ghi</b> · <b style="color:#64748b">đọc</b> · <b style="color:#0369a1">import</b> · <b style="color:#94a3b8">import type (chỉ kiểu)</b> · <b style="color:#15803d">gọi API</b> · <b style="color:#7c3aed">tiện ích</b>.</p>
${phan.map(([t, k, svg]) => `<h2>${esc(t)}</h2>
<p>${V[k].nodes.length} nút, ${V[k].edges.length} cạnh.${k === 'trang_thai_lan' ? ' ' + json.notes.map((n) => `${esc(n.text)}: <code>${esc(n.provenance)}</code>`).join(' · ') + '. QUA_CU không phải trạng thái của lần mà là mã từ chối khi gắn danh sách giấy.' : ''}</p>
<div class="card">${svg}</div>
<details><summary>Bảng cạnh (tệp:dòng)</summary>${bangCanh(V[k])}</details>`).join('\n')}
</body>
</html>
`
}

async function main() {
  const commit = (() => { try { const h = execSync('git rev-parse --short HEAD', { cwd: GOC }).toString().trim(); const ban = execSync('git status --porcelain -- app/app/api/qlvt app/lib/qlvt app/components/qlvt app/app/dashboard/phong-ql-vt app/prisma/migrations_manual tools/qlvt-tien-ich tools/qlvt', { cwd: GOC }).toString().trim(); return ban ? `${h}+chưa-commit` : h } catch { return 'UNKNOWN' } })()
  const json = lapJson(sinh(), commit)
  // Nhãn commit "+chưa-commit" không tái lập được → lưu mã băm từng tệp đầu vào + bộ sinh (Codex QV-06 #7).
  const tep = [...new Set([...dong.keys(), 'tools/qlvt/so-do-qlvt.mjs', 'tools/qlvt/doi-chieu-danh-muc-qlvt.mjs'])].sort()
  const bam = (f) => createHash('sha256').update(fs.readFileSync(path.join(GOC, f))).digest('hex')
  const ds = Object.fromEntries(tep.map((f) => [f, bam(f)]))
  json.nguon = { sha256: createHash('sha256').update(Object.entries(ds).map(([f, h]) => `${h}  ${f}`).join('\n')).digest('hex'), tep: ds }
  const loi = kiem(json)
  const dem = Object.fromEntries(Object.entries(json.views).map(([k, v]) => [k, `${v.nodes.length} nút/${v.edges.length} cạnh`]))
  console.log(JSON.stringify(dem))
  if (loi.length) { console.error('KIỂM TỆP:DÒNG LỖI:\n- ' + loi.join('\n- ')); process.exitCode = 1; return }
  console.log('Kiểm tệp:dòng: mọi cạnh khớp')
  if (process.argv.includes('--kiem')) return
  fs.mkdirSync(RA, { recursive: true })
  fs.writeFileSync(path.join(RA, 'qlvt-graph.json'), JSON.stringify(json, null, 2) + '\n', 'utf8')
  fs.writeFileSync(path.join(RA, 'so-do-qlvt.html'), lapHtml(json), 'utf8')
  console.log('Đã ghi docs/qlvt/so-do/qlvt-graph.json + so-do-qlvt.html')
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  main().catch((e) => { console.error('LỖI:', e.message); process.exitCode = 2 })
}
