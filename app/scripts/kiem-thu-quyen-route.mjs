// KIỂM THỬ PHÂN QUYỀN CẤP ROUTE (AI-10) — gọi HTTP vào máy chủ DEV THỬ (cổng 3098, CSDL *_ai_test).
//
//   1) Bật máy chủ thử:  node scripts/ai-content/dev-thu.mjs   (hoặc preview "ai-content-dev-thu")
//   2) Chạy:             node scripts/kiem-thu-quyen-route.mjs [--do]
//
// Ba vai: KHÁCH (không phiên), THƯỜNG (người dùng mẫu thu-thuong, không thuộc Sở/phòng), QUẢN TRỊ (thu-admin1).
// Quy tắc an toàn:
//  - Chỉ chạy với http://localhost:3098 (máy chủ nối CSDL thử). Không bao giờ gọi cổng 3001 (production).
//  - Phiên lấy bằng `dev-thu.mjs --phien` (chỉ ký cho người dùng mẫu id "thu-*"); KHÔNG in mã phiên.
//  - QUẢN TRỊ chỉ gọi GET (không ghi). Phương thức ghi chỉ thử với KHÁCH/THƯỜNG, thân rỗng `{}`.
//  - `--do`: chỉ in ma trận trạng thái để rà, không kết luận đạt/không đạt. `--loc <tiền tố,...>`: chạy theo nhóm.
//  - Dừng ngay khi RAM trống < 1 GB (máy dùng chung với production).
import { execFileSync } from 'node:child_process'
import { freemem } from 'node:os'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, dirname, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const APP = dirname(dirname(fileURLToPath(import.meta.url)))
const BASE = 'http://localhost:3098'
const DO = process.argv.includes('--do')
// --loc /api/office,/api/htkt : chỉ chạy các route bắt đầu bằng tiền tố này (chạy theo nhóm để máy chủ dev không ngốn RAM)
const LOC = (() => { const i = process.argv.indexOf('--loc'); return i > 0 ? process.argv[i + 1].split(',').filter(Boolean) : null })()
// Máy dùng chung với production (RAM 6 GB): dừng khi RAM trống < 1 GB (máy chủ dev biên dịch từng route tốn bộ nhớ)
const RAM_TOI_THIEU = 1024 ** 3

// ── Danh sách route + phương thức, đọc thẳng từ mã (không khai tay để không sót route mới) ──
function cacRoute(dir = join(APP, 'app', 'api')) {
  const out = []
  for (const ten of readdirSync(dir)) {
    const p = join(dir, ten)
    if (statSync(p).isDirectory()) out.push(...cacRoute(p))
    else if (ten === 'route.ts') {
      const src = readFileSync(p, 'utf8')
      const pt = [...src.matchAll(/export\s+(?:async\s+)?(?:function|const)\s+(GET|POST|PUT|PATCH|DELETE)\b/g)].map((m) => m[1])
      const duong = '/' + relative(join(APP, 'app'), dirname(p)).split(sep).join('/')
      out.push({ duong, phuongThuc: [...new Set(pt)] })
    }
  }
  return out
}
// Tham số động → giá trị giả không tồn tại (route phải từ chối quyền TRƯỚC khi tìm bản ghi)
const thayThamSo = (d) => d.replace(/\[[^\]]+\]/g, 'khong-ton-tai-ai10')

// ── Kỳ vọng ──
// CONG_KHAI: route được phép gọi khi chưa đăng nhập (đã đọc mã: lý do ghi bên cạnh).
export const CONG_KHAI = new Map([
  ['/api/health', 'kiểm tra sống, không dữ liệu'],
  ['/api/logout', 'xoá cookie phiên'],
])
// TU_XAC_THUC: route xác thực bằng khoá/bí mật riêng (webhook, tích hợp) — KHÁCH phải bị từ chối khi thiếu khoá.
// NHAY_CAM_THUONG_CAM: người dùng THƯỜNG (không thuộc Sở) tuyệt đối không được 2xx.
export const laNhayCam = (d) => /^\/api\/(office|htkt|cai-dat|import|import-gis|ward-reports\/import|stats|admin|integration|tai-lieu|export|cham-cong-lam-them|nghi-phep|bim|ai\/v1)(\/|$)/.test(d)

async function phien(id) {
  const tok = execFileSync(process.execPath, [join(APP, 'scripts', 'ai-content', 'dev-thu.mjs'), '--phien', id], { cwd: APP, encoding: 'utf8' }).trim()
  if (!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(tok)) throw new Error(`Không lấy được phiên cho ${id}`)
  return tok
}

async function goi(duong, phuongThuc, tok) {
  const headers = { accept: 'application/json' }
  if (tok) headers.cookie = `session=${tok}`
  const init = { method: phuongThuc, headers, redirect: 'manual', signal: AbortSignal.timeout(120000) }
  if (phuongThuc !== 'GET') { headers['content-type'] = 'application/json'; init.body = '{}' }
  try {
    const r = await fetch(BASE + duong, init)
    const loc = r.headers.get('location') || ''
    const than = (await r.text()).slice(0, 4000)
    return { ma: r.status, loc, than }
  } catch (e) {
    return { ma: 0, loc: '', than: String(e?.message || e) }
  }
}

// Mã "từ chối" chấp nhận được: 401, 403, chuyển hướng tới /login hoặc /forbidden; 404/405/400/422 với vai THƯỜNG
// chỉ chấp nhận khi KHÔNG lộ dữ liệu (thân ngắn, không giống danh sách) — ghi "cần rà" để người đọc mã xác nhận.
const laTuChoi = (k) => k.ma === 401 || k.ma === 403 || ((k.ma === 302 || k.ma === 307 || k.ma === 308) && /\/(login|forbidden)/.test(k.loc))
// Mẫu số định danh (CCCD 12 số / CMND 9 số) — không được xuất hiện trong phản hồi cho KHÁCH/THƯỜNG.
const loDinhDanh = (s) => /(?<!\d)\d{12}(?!\d)|(?<!\d)0\d{8}(?!\d)/.test(s)

async function main() {
  const h = await fetch(BASE + '/api/health', { signal: AbortSignal.timeout(60000) }).catch(() => null)
  if (!h || !h.ok) throw new Error(`Máy chủ thử ${BASE} chưa chạy (health ≠ 200). Bật dev-thu trước.`)
  const tok = { THUONG: await phien('thu-thuong'), QUAN_TRI: await phien('thu-admin1') }
  const routes = cacRoute().sort((a, b) => a.duong.localeCompare(b.duong)).filter((r) => !LOC || LOC.some((t) => r.duong.startsWith(t)))
  let dat = 0, khongDat = 0, canRa = 0, chuaKetLuan = 0
  const loi = [], ra = [], chuaKL = []
  for (const { duong, phuongThuc } of routes) {
    if (freemem() < RAM_TOI_THIEU) { console.log(`⏸️  DỪNG: RAM trống ${(freemem() / 1024 ** 3).toFixed(2)} GB < 1 GB — tắt máy chủ dev rồi chạy tiếp nhóm sau (--loc).`); process.exitCode = 2; break }
    const url = thayThamSo(duong)
    for (const pt of phuongThuc) {
      const khach = await goi(url, pt, null)
      const thuong = await goi(url, pt, tok.THUONG)
      const qt = pt === 'GET' ? await goi(url, pt, tok.QUAN_TRI) : null
      const dong = `${pt.padEnd(6)} ${duong.padEnd(48)} khách ${String(khach.ma).padEnd(3)} thường ${String(thuong.ma).padEnd(3)} quản trị ${qt ? qt.ma : '—'}`
      if (DO) { console.log(dong); continue }
      const vande = []
      if (!CONG_KHAI.has(duong)) {
        if (khach.ma >= 200 && khach.ma < 300) vande.push('KHÁCH nhận 2xx')
        else if (!laTuChoi(khach) && khach.ma !== 404 && khach.ma !== 405) vande.push(`KHÁCH nhận ${khach.ma} (không phải từ chối rõ ràng)`)
      }
      // Codex AI-10 #3: 404/405 KHÔNG chứng minh guard chạy trước khi tra dữ liệu → "chưa kết luận", không tính đạt
      const khachChuaKL = !CONG_KHAI.has(duong) && (khach.ma === 404 || khach.ma === 405)
      const thuongChuaKL = laNhayCam(duong) && (thuong.ma === 404 || thuong.ma === 405)
      if (khachChuaKL) chuaKL.push(`${dong}  ← KHÁCH nhận ${khach.ma}: chưa chứng minh được chặn quyền`)
      if (thuongChuaKL) chuaKL.push(`${dong}  ← THƯỜNG nhận ${thuong.ma}: route tra dữ liệu trước khi kiểm quyền? (cần fixture hợp lệ)`)
      if (khachChuaKL || thuongChuaKL) chuaKetLuan++
      if (laNhayCam(duong) && thuong.ma >= 200 && thuong.ma < 300) vande.push('THƯỜNG nhận 2xx ở route nhạy cảm')
      if (loDinhDanh(khach.than) || loDinhDanh(thuong.than)) vande.push('phản hồi cho KHÁCH/THƯỜNG có chuỗi giống số định danh')
      if (khach.ma === 0 || thuong.ma === 0) vande.push('không gọi được (timeout/lỗi mạng)')
      if (khach.ma >= 500 || thuong.ma >= 500) ra.push(`${dong}  ← lỗi 5xx khi thiếu quyền (nên trả 401/403)`)
      if (vande.length) { khongDat++; loi.push(`${dong}\n      ✖ ${vande.join('; ')}`) } else if (!khachChuaKL && !thuongChuaKL) { dat++ }
      if (!vande.length && !thuongChuaKL && !laTuChoi(thuong) && laNhayCam(duong)) { canRa++; ra.push(`${dong}  ← THƯỜNG nhận ${thuong.ma}: xác nhận route chặn quyền trước khi kiểm dữ liệu`) }
    }
  }
  if (DO) return
  console.log(`\nKIỂM QUYỀN ROUTE: ${dat} đạt · ${khongDat} KHÔNG ĐẠT · ${canRa} cần rà mã · ${chuaKetLuan} chưa kết luận (404/405)`)
  for (const l of loi) console.log(l)
  if (chuaKL.length) { console.log('\nChưa kết luận:'); for (const l of chuaKL) console.log('  ' + l) }
  if (ra.length) { console.log('\nCần rà:'); for (const l of ra) console.log('  ' + l) }
  if (khongDat) process.exitCode = 1
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await main()
