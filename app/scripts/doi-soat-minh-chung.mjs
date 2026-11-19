// Đối soát tệp minh chứng đánh giá cuối năm: thư mục đĩa (DANH_GIA_MINH_CHUNG_DIR) ↔ bảng office_year_attachments.
// MẶC ĐỊNH CHỈ ĐỌC: liệt kê
//   (a) tệp MỒ CÔI: có trên đĩa nhưng không có dòng nào trong bảng (kể cả dòng đã xoá mềm — tệp của dòng xoá mềm được
//       giữ có chủ đích để còn lưu vết). Sinh ra khi tiến trình chết giữa lúc ghi đĩa và chèn CSDL, hoặc xoá cứng hồ sơ (CASCADE);
//   (b) dòng MẤT TỆP: dòng còn hiệu lực mà tệp trên đĩa không còn (tải về sẽ báo 410).
// --xoa: xoá tệp mồ côi (a) cũ hơn 1 giờ (chừa tệp đang tải dở). Trên máy thật chỉ chạy khi người dùng duyệt.
// Cách dùng: node scripts/doi-soat-minh-chung.mjs [--dir=<thư mục>] [--xoa]
// Chuỗi kết nối: biến môi trường DATABASE_URL nếu có, không thì đọc app/.env như scripts/deploy/apply-migration.mjs. Không in ra.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

const appDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const pg = createRequire(path.join(appDir, 'package.json'))('pg')

const thamSo = process.argv.slice(2)
const lay = (k) => thamSo.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3)
const XOA = thamSo.includes('--xoa')
const thamSoLa = thamSo.filter((a) => a !== '--xoa' && !a.startsWith('--dir='))
if (thamSoLa.length) { console.error('Tham so la:', thamSoLa.join(' ')); process.exit(2) }
const THU_MUC = path.resolve(lay('dir') || process.env.DANH_GIA_MINH_CHUNG_DIR || 'C:\\QLHTKT_MinhChung')
const TUOI_TOI_THIEU_MS = 3600 * 1000

function chuoiKetNoi() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL
  const env = fs.readFileSync(path.join(appDir, '.env'), 'utf8')
  const doc = (k) => env.match(new RegExp(`^${k}\\s*=\\s*"?([^"\\r\\n]+)"?`, 'm'))?.[1]
  return doc('DIRECT_DATABASE_URL') || doc('DATABASE_URL')
}

/** Tệp dưới thư mục gốc, dạng đường dẫn tương đối kiểu posix "<nam>/<id>.<duoi>" (đúng cách lưu ở cột duongDan). */
function tepTrenDia(goc) {
  if (!fs.existsSync(goc)) return []
  const ra = []
  for (const nam of fs.readdirSync(goc, { withFileTypes: true })) {
    if (!nam.isDirectory()) continue
    for (const t of fs.readdirSync(path.join(goc, nam.name), { withFileTypes: true })) {
      if (t.isFile()) ra.push(`${nam.name}/${t.name}`)
    }
  }
  return ra
}

const client = new pg.Client({ connectionString: chuoiKetNoi() })
await client.connect()
try {
  const csdl = (await client.query('select current_database() d')).rows[0].d
  const coBang = (await client.query(`select count(*)::int n from information_schema.tables where table_schema='public' and table_name='office_year_attachments'`)).rows[0].n === 1
  console.log(`CSDL: ${csdl} · thu muc: ${THU_MUC} · che do: ${XOA ? 'XOA tep mo coi > 1 gio' : 'CHI DOC'}`)
  if (!coBang) { console.log('Chua co bang office_year_attachments (chua ap migration 059) -> khong doi soat.'); process.exit(0) }
  const hang = (await client.query(`select "duongDan", "deletedAt" is null "conHieuLuc" from office_year_attachments`)).rows
  const trongBang = new Set(hang.map((h) => h.duongDan))
  const dia = tepTrenDia(THU_MUC)
  const coTrenDia = new Set(dia)
  const moCoi = dia.filter((d) => !trongBang.has(d))
  const matTep = hang.filter((h) => h.conHieuLuc && !coTrenDia.has(h.duongDan)).map((h) => h.duongDan)
  console.log(`Tep tren dia: ${dia.length} · dong trong bang: ${hang.length}`)
  console.log(`(a) Tep mo coi: ${moCoi.length}`); for (const d of moCoi.slice(0, 50)) console.log(`   ${d}`)
  console.log(`(b) Dong mat tep: ${matTep.length}`); for (const d of matTep.slice(0, 50)) console.log(`   ${d}`)
  if (XOA) {
    let da = 0, chua = 0
    for (const d of moCoi) {
      const p = path.resolve(THU_MUC, d)
      if (!p.startsWith(THU_MUC + path.sep)) continue
      if (Date.now() - fs.statSync(p).mtimeMs < TUOI_TOI_THIEU_MS) { chua++; continue }
      fs.unlinkSync(p); da++
    }
    console.log(`Da xoa ${da} tep mo coi; bo qua ${chua} tep moi hon 1 gio.`)
  }
} finally {
  await client.end().catch(() => {})
}
