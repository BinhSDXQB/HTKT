// Sinh tiện ích "QLVT - Lấy số tổng hợp cho phần mềm Sở" (VT-05 K2, 02/12/2026) vào thư mục ./tien-ich.
// Nguồn JS lập gói DUY NHẤT: G:\My Drive\QLVT\tools\qlvt_dongbo_v3.js (gói QLVT_SYNC_v3, VT-06; phần tổng hợp đã chạy
// thật trên QLVT 02/12/2026). Bản v1 của tiện ích dùng qlvt_dongbo.js (gói v2).
// Chạy: node tools/qlvt-tien-ich/gen.mjs   (từ C:\Troly\HTKT)
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const DAY = dirname(fileURLToPath(import.meta.url))
const RA = join(DAY, 'tien-ich')
const NGUON_JS = 'G:/My Drive/QLVT/tools/qlvt_dongbo_v3.js'
// VT-07 (03/12/2026): JS lập DANH SÁCH GIẤY (gói QLVT_DS_v1), chạy sau gói số trong cùng tab.
const NGUON_JS_DS = 'G:/My Drive/QLVT/tools/qlvt_danhsach_v1.js'
const PHIEN_BAN_TIEN_ICH = 'EXT_v3_20261203'   // ghi vào goi.nguon.vba; máy chủ phải đưa vào danh sách chấp nhận
const PHIEN_BAN_MANIFEST = '1.2.0'
const HTKT = ['https://qlhtkt.htkt.com.vn']

const [khoa, id] = readFileSync(join(DAY, 'khoa_cong_khai.txt'), 'utf8').trim().split(/\r?\n/)
// Chuẩn về LF để mã băm không phụ thuộc kiểu xuống dòng.
const js = readFileSync(NGUON_JS, 'utf8').split(String.fromCharCode(13)).join('').trim()
if (!js.startsWith('(async function(VBA_VER)')) throw new Error('qlvt_dongbo_v3.js: đầu tệp không đúng')
if (/[^\x00-\x7f]/.test(js)) throw new Error('qlvt_dongbo_v3.js phải ASCII')
if (!js.includes("phienBanGoi: 'QLVT_SYNC_v3'")) throw new Error('qlvt_dongbo_v3.js phải lập gói QLVT_SYNC_v3')
const m = /var VER = '([A-Za-z0-9_]+)';/.exec(js)
if (!m) throw new Error('Không tìm thấy VER trong qlvt_dongbo_v3.js')
const sha = createHash('sha256').update(js).digest('hex')
const jsDs = readFileSync(NGUON_JS_DS, 'utf8').split(String.fromCharCode(13)).join('').trim()
if (!jsDs.startsWith('(async function()')) throw new Error('qlvt_danhsach_v1.js: đầu tệp không đúng')
if (/[^\x00-\x7f]/.test(jsDs)) throw new Error('qlvt_danhsach_v1.js phải ASCII')
if (!jsDs.includes("phienBanGoi: 'QLVT_DS_v1'")) throw new Error('qlvt_danhsach_v1.js phải lập gói QLVT_DS_v1')
const mDs = /var VER = '([A-Za-z0-9_]+)';/.exec(jsDs)
if (!mDs) throw new Error('Không tìm thấy VER trong qlvt_danhsach_v1.js')
const shaDs = createHash('sha256').update(jsDs).digest('hex')
const danhSachTs = readFileSync(join(DAY, '..', '..', 'app', 'lib', 'qlvt', 'danh-sach.ts'), 'utf8')
if (!danhSachTs.includes(`'${mDs[1]}'`)) throw new Error('app/lib/qlvt/danh-sach.ts chưa chấp nhận phiên bản ' + mDs[1])

// Hằng số ở app phải khớp mã tiện ích (trang HTKT gọi đúng tiện ích).
const tienIchTs = readFileSync(join(DAY, '..', '..', 'app', 'lib', 'qlvt', 'tien-ich.ts'), 'utf8')
if (!tienIchTs.includes(`'${id}'`)) throw new Error('app/lib/qlvt/tien-ich.ts chưa ghi mã tiện ích ' + id)
if (!tienIchTs.includes(`'${PHIEN_BAN_TIEN_ICH}'`)) throw new Error('app/lib/qlvt/tien-ich.ts chưa ghi phiên bản ' + PHIEN_BAN_TIEN_ICH)

mkdirSync(RA, { recursive: true })
writeFileSync(join(RA, 'lap-goi.js'), [
  `// SINH TỰ ĐỘNG bởi tools/qlvt-tien-ich/gen.mjs từ ${NGUON_JS} — KHÔNG sửa tay.`,
  `// sha256 nguồn: ${sha}`,
  `// sha256 nguồn danh sách (${NGUON_JS_DS}): ${shaDs}`,
  `export const PHIEN_BAN_JS = '${m[1]}'`,
  `export const SHA256_NGUON = '${sha}'`,
  `export const PHIEN_BAN_JS_DS = '${mDs[1]}'`,
  `export const SHA256_NGUON_DS = '${shaDs}'`,
  '// Chạy trong tab QLVT (world MAIN) qua chrome.scripting.executeScript: hàm phải tự chứa, không tham chiếu biến ngoài.',
  'export const lapGoi = async function (VER) {',
  '  try {',
  `    return await (${js})(VER)`,
  '  } catch (e) {',
  "    return 'ERR:' + String((e && e.message) || e).slice(0, 300)",
  '  }',
  '}',
  'export const lapDanhSach = async function () {',
  '  try {',
  `    return await (${jsDs})()`,
  '  } catch (e) {',
  "    return 'ERR:' + String((e && e.message) || e).slice(0, 300)",
  '  }',
  '}',
  '',
].join('\n'), 'utf8')

writeFileSync(join(RA, 'manifest.json'), JSON.stringify({
  manifest_version: 3,
  name: 'QLVT - Lấy số tổng hợp cho phần mềm Sở',
  version: PHIEN_BAN_MANIFEST,
  description: 'Lấy số liệu tổng hợp và danh sách giấy còn hiệu lực (chỉ đọc) trong tab qlvt.moc.gov.vn đã đăng nhập, trả về trang phần mềm Sở Xây dựng Quảng Trị. Có biển số, tên đơn vị; mã dạng CMND/CCCD bị che; không lưu mật khẩu, không tự gửi đi nơi khác.',
  key: khoa,
  minimum_chrome_version: '102',
  permissions: ['scripting'],
  host_permissions: ['https://qlvt.moc.gov.vn/*'],
  background: { service_worker: 'background.js', type: 'module' },
  externally_connectable: { matches: HTKT.map((h) => h + '/*') },
}, null, 2) + '\n', 'utf8')

const bg = readFileSync(join(DAY, 'background.src.js'), 'utf8')
  .replace('__PHIEN_BAN_TIEN_ICH__', PHIEN_BAN_TIEN_ICH)
  .replace('__NGUON_HTKT__', JSON.stringify(HTKT))
if (bg.includes('__')) throw new Error('background.src.js còn chỗ thay chưa điền')
writeFileSync(join(RA, 'background.js'), bg, 'utf8')
copyFileSync(join(DAY, 'HUONG_DAN.md'), join(RA, 'HUONG_DAN.md'))
console.log('ok: tiện ích', id, PHIEN_BAN_TIEN_ICH, 'JS', m[1], 'sha', sha.slice(0, 12), 'JS DS', mDs[1], 'sha', shaDs.slice(0, 12), '->', RA)
