// QV-08: thử tool chatbot QLVT chỉ đọc trên BẢN SAO ql_htkt_thu051 (không bao giờ CSDL thật).
// Cài tạm 061/062/063/064/066, nạp dữ liệu giả, gọi đúng mã của tool (lib/chatbot/qlvt-tools*.ts) qua lib/db thật trỏ bản sao,
// rồi gỡ sạch (rollback các migration) — bản sao trở về trạng thái không có bảng qlvt_*.
// Chạy: node tools/qlvt/thu-qv08-chatbot-ban-sao.mjs   (từ thư mục gốc dự án)
import { registerHooks, createRequire } from 'node:module'
import { existsSync, statSync, readFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { join, dirname } from 'node:path'

const GOC = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const APP = join(GOC, 'app')
const BAN_SAO = 'ql_htkt_thu051'
const MM = join(APP, 'prisma/migrations_manual')
const NH = join(GOC, 'docs/database/nhap')
const sql = (f) => readFileSync(f, 'utf8')

const env = readFileSync(join(APP, '.env'), 'utf8')
const lay = (k) => { const m = env.match(new RegExp('^' + k + '\\s*=\\s*"?([^"\\r\\n]+)"?', 'm')); return m ? m[1] : null }
const u = new URL(lay('DIRECT_DATABASE_URL') || lay('DATABASE_URL')); u.pathname = '/' + BAN_SAO; u.search = ''
process.env.DIRECT_DATABASE_URL = u.toString()
process.env.DATABASE_URL = u.toString()

const stub = (src) => ({ url: 'data:text/javascript,' + encodeURIComponent(src), shortCircuit: true })
const STUBS = {
  'server-only': 'export {}',
  'next/navigation': "export const redirect = (u) => { throw new Error('redirect:' + u) }; export const notFound = () => { throw new Error('notFound') }",
  '@/lib/session': 'export const getSession = async () => null',
  'next/headers': 'export const cookies = async () => ({ get: () => undefined })',
  'next/server': 'export const NextResponse = { json: (b, i) => Response.json(b, i) }',
}
registerHooks({
  resolve(spec, ctx, next) {
    if (spec in STUBS) return stub(STUBS[spec])
    const thu = (base) => { for (const c of [base + '.ts', base + '.tsx', join(base, 'index.ts')]) if (existsSync(c) && statSync(c).isFile()) return next(pathToFileURL(c).href, ctx) }
    if (spec.startsWith('@/')) { const r = thu(join(APP, spec.slice(2))); if (r) return r }
    if (/^\.{1,2}\//.test(spec) && !/\.[a-z]+$/i.test(spec) && ctx.parentURL?.startsWith('file:')) { const r = thu(join(dirname(fileURLToPath(ctx.parentURL)), spec)); if (r) return r }
    return next(spec, ctx)
  },
})

const require = createRequire(join(APP, 'package.json'))
const { Client } = require('pg')
const c = new Client({ connectionString: u.toString() })
await c.connect()
if ((await c.query('select current_database() d')).rows[0].d !== BAN_SAO) throw new Error('Sai CSDL')
const q = (s, p) => c.query(s, p)

let dat = 0, truot = 0
const kt = (ten, dk, chiTiet = '') => { if (dk) dat++; else truot++; console.log(`${dk ? 'PASS' : 'FAIL'} ${ten}${chiTiet && !dk ? ' — ' + String(chiTiet).slice(0, 400) : ''}`) }
const conBangQlvt = async () => (await q(`select count(*)::int n from pg_class where relname like 'qlvt%' and relkind = 'r'`)).rows[0].n

async function hoanTacHet() {
  await q('rollback').catch(() => {})
  await q(`set qlvt.cho_phep_xoa_du_lieu = 'co'`)
  if ((await q(`select to_regclass('public.qlvt_ls_giay') r`)).rows[0].r) await q(sql(join(NH, '065_qlvt_lich_su_giay_rollback.NHAP.sql')))
  if ((await q(`select to_regprocedure('public.qlvt_066_phien_ban()') r`)).rows[0].r) await q(sql(join(MM, '066_qlvt_gioi_han_ds_cho_duyet_rollback.sql')))
  for (const [f, dau] of [['064_qlvt_bang_tong_hop', 'qlvt_bang_th'], ['063_qlvt_hieu_chinh', 'qlvt_hc_giay'], ['062_qlvt_danh_sach', 'qlvt_ds_lan'], ['061_qlvt_dong_bo', 'qlvt_lan_dong_bo']]) {
    if ((await q(`select to_regclass('public.${dau}') r`)).rows[0].r) await q(sql(join(MM, f + '_rollback.sql')))
  }
  await q(`reset qlvt.cho_phep_xoa_du_lieu`)
}

if (await conBangQlvt()) throw new Error('Bản sao đang có bảng qlvt_*: dừng, không đè (kiểm tay trước)')
const batDau = (await q('select now() t')).rows[0].t
let db = null
const userThu = []
try {
  for (const f of ['061_qlvt_dong_bo', '062_qlvt_danh_sach', '063_qlvt_hieu_chinh', '064_qlvt_bang_tong_hop', '066_qlvt_gioi_han_ds_cho_duyet']) await q(sql(join(MM, f + '.sql')))
  db = (await import(pathToFileURL(join(APP, 'lib/db.ts')).href)).db
  if ((await db.$queryRaw`select current_database() d`)[0].d !== BAN_SAO) throw new Error('lib/db không trỏ bản sao')
  const t = await import(pathToFileURL(join(APP, 'lib/chatbot/qlvt-tools.ts')).href)
  const mc = await import(pathToFileURL(join(APP, 'lib/chatbot/qlvt-tools-may-chu.ts')).href)
  const ds = await import(pathToFileURL(join(APP, 'lib/qlvt/danh-sach-may-chu.ts')).href)

  // ---------- Người dùng (đọc từ bản sao) ----------
  const docU = async (dk) => (await q(`select u.id, u.email, u.name, u."wardId", u."toChucId", u."isDepartmentLeader", tc.ma, r.name as role
    from users u join roles r on r.id = u."roleId" left join to_chuc tc on tc.id = u."toChucId" where u."isActive" and ${dk} limit 1`)).rows[0]
  const cu = (r, sua = {}) => ({ id: r.id, email: r.email, name: r.name, phone: null, isActive: true, lastLoginAt: null, createdAt: new Date(),
    wardId: r.wardId, toChucId: r.toChucId, departmentCode: r.ma, isDepartmentLeader: r.isDepartmentLeader, role: { id: 'x', name: r.role }, permissions: [], ...sua })
  const rQ = await docU(`tc.ma = 'PHONG_QL_VT' and r.name <> 'admin'`)
  const rX = await docU(`tc.ma is not null and tc.ma not in ('PHONG_QL_VT', 'LANH_DAO_SO') and r.name <> 'admin' and u."wardId" is null`)
  const rW = await docU(`u."wardId" is not null and r.name <> 'admin'`)
  if (!rQ || !rX) throw new Error('Bản sao thiếu người dùng Phòng QLVT hoặc phòng khác')
  const uQ = cu(rQ), uX = cu(rX), uLD = cu(rX, { departmentCode: 'LANH_DAO_SO' }), uAD = cu(rX, { role: { id: 'x', name: 'admin' } })
  userThu.push(rQ.id, rX.id)

  // ---------- Quyền ----------
  kt('cán bộ Phòng QLVT có quyền', (await mc.nguonQlvt(uQ).coQuyen()) === true)
  kt('cán bộ phòng khác KHÔNG có quyền', (await mc.nguonQlvt(uX).coQuyen()) === false)
  kt('lãnh đạo Sở có quyền', (await mc.nguonQlvt(uLD).coQuyen()) === true)
  kt('quản trị có quyền', (await mc.nguonQlvt(uAD).coQuyen()) === true)
  if (rW) kt('tài khoản phường/xã KHÔNG có quyền', (await mc.nguonQlvt(cu(rW)).coQuyen()) === false)
  else console.log('BỎ QUA: bản sao không có tài khoản phường/xã đang hoạt động')

  // ---------- Chưa công bố ----------
  kt('chưa có lần công bố → nói rõ', /Chưa có lần đồng bộ số liệu QLVT nào được công bố/.test(await t.chayToolQlvt(t.TOOL_QLVT_TONG_QUAN, {}, mc.nguonQlvt(uQ))))
  kt('chưa có lần công bố → tra biển số báo rõ', /Chưa có lần đồng bộ/.test(await t.chayToolQlvt(t.TOOL_QLVT_BIEN_SO, { bien_so: '73H01234' }, mc.nguonQlvt(uQ))))

  // ---------- Dữ liệu giả (bỏ qua trigger bằng replica; CHECK vẫn áp) ----------
  const homNay = ds.homNay()
  await q('begin')
  await q(`set local session_replication_role = replica`)
  const lan = async (id, tt, gio) => q(`insert into qlvt_lan_dong_bo (id, "syncId", kenh, "userId", "goiSha256", "goiBytes", "phienBanGoi", "verVba", "verJs", "verTuDien", "lucBatDauLay", "lucKetThucLay", "trangThai", "daNiemPhong", "soDongPhamVi")
      overriding system value values ($1, gen_random_uuid(), 'PHIEN', $2, repeat('a', 64), 1, 'QLVT_SYNC_v3', 'EXT_v3', 'JS', 'DN', $3::timestamptz - interval '5 minutes', $3::timestamptz, $4, true, 1)`, [id, rQ.id, gio, tt])
  await lan(950, 'OK', new Date(Date.now() - 2 * 86400000).toISOString())
  await lan(951, 'CHO_DUYET', new Date(Date.now() - 3600000).toISOString())
  const so = { DV_HL: 2, TH_DV_DN: 1, TH_DV_HKD: 1, TH_XE: 3, TH_XE_DN: 1, TH_XE_HKD: 1, TH_XE_KV_QB: 2, TH_XE_KV_QT: 1, PH_XT_HL: 4, PH_DL_HL: 1,
    GPKD_HL: 1, TH_GPKD_DN: 1, TH_LV_LAO: 1 }
  for (const [k, v] of Object.entries(so)) await q(`insert into qlvt_so_hien_tai values (950, $1, $2)`, [k, v])
  await q(`insert into qlvt_phien_hien_hanh (id, "lanDongBoId", "capNhatBoiId", "lyDo") values (1, 950, $1, 'thử QV-08')`, [rQ.id])
  await q(`insert into qlvt_ds_lan ("lanDongBoId", "userId", "goiSha256", "goiBytes", "verJs", "lucBatDauLay", "lucKetThucLay", "soPH", "soGPKD", "soQT", "soLV")
           select 950, "userId", repeat('b', 64), 1, 'DS_JS_v1', "lucBatDauLay", "lucKetThucLay", 5, 1, 0, 1 from qlvt_lan_dong_bo where id = 950`)
  const ngay = (n) => (n === null ? null : ds.homNay && new Date(Date.parse(homNay + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10))
  const giay = (loai, stt, soGiay, bien, ma, mst, ten, ldv, het, cuaKhau = null) => q(`insert into qlvt_ds_giay ("lanDongBoId", loai, stt, "soGiay", "bienSo", mst, "tenDonVi", "loaiDonVi", "khuVuc", "maLoai", "cuaKhau", "ngayCap", "ngayHetHan")
      values (950, $1, $2, $3, $4, $5, $6, $7, 'QB', $8, $9, '2025-01-10', $10)`, [loai, stt, soGiay, bien, mst, ten, ldv, ma, cuaKhau, ngay(het)])
  await giay('PH', 1, 'PH-001', '73H-012.34', 'XT', '3100000001', 'Cong ty Van tai B', 'DN', 20)
  await giay('PH', 2, 'PH-002', '73H01234', 'DL', '3100000009', 'Nguyen Van Ho', 'HKD', -5)
  await giay('PH', 3, 'PH-003', '74C-555.66', 'XT', null, 'Le Van Ca Nhan', 'CPL', 100)
  await giay('PH', 4, 'PH-004', '75A-777.77', 'XT', '3100000001', 'Cong ty Van tai B', 'DN', 50)
  await giay('PH', 5, 'PH-005', '76B-888.88', 'HD', '3100000001', 'Cong ty Van tai B', 'DN', null)
  await giay('GPKD', 1, 'GP-001', null, null, '3100000001', 'Cong ty Van tai B', 'DN', 40)
  await giay('LV', 1, 'LV-001', '73H-01234', 'LAO', null, 'Tran Thi Ho', 'HKD', null, 'Cha Lo')
  // Lãnh đạo phòng LOẠI giấy PH-004 (75A-777.77) khỏi thống kê → không còn trong số đã hiệu chỉnh.
  await q(`insert into qlvt_hc_giay (kieu, loai, khoa, "soGiay", "bienSo", "maLoai", "lyDoMa", "lyDo", "taoBoi")
           select 'LOAI', 'PH', public.qlvt_khoa_giay('PH', 'XT', 'PH-004', '75A-777.77', '3100000001', '2025-01-10'::date), 'PH-004', '75A-777.77', 'XT', 'CAP_SAI', 'thử QV-08 loại giấy', $1`, [rQ.id])
  await q('commit')

  // ---------- Không quyền: không đọc, không ghi nhật ký ----------
  for (const ten of t.TEN_TOOL_QLVT) kt(`phòng khác gọi ${ten} → từ chối`, (await t.chayToolQlvt(ten, { bien_so: '73H01234' }, mc.nguonQlvt(uX))) === t.TU_CHOI_QLVT)
  const nkX = (await q(`select count(*)::int n from audit_logs where action = 'QLVT_XEM_DS' and "userId" = $1 and "createdAt" >= ($2::timestamptz at time zone 'UTC')`, [rX.id, batDau])).rows[0].n
  kt('phòng khác: không có dòng nhật ký nào', nkX === 0, String(nkX))

  // ---------- Tổng quan: số trùng trang ----------
  const tq = await t.chayToolQlvt(t.TOOL_QLVT_TONG_QUAN, {}, mc.nguonQlvt(uQ))
  kt('tổng quan: lần #950, kèm thời điểm chụp', /lần đồng bộ #950/.test(tq) && /ảnh chụp QLVT lúc/.test(tq), tq)
  kt('tổng quan: phù hiệu = PH_*_HL cộng (4 + 1 du lịch = 5)', /Phù hiệu, biển hiệu còn hiệu lực: 5 \(trong đó biển hiệu xe du lịch 1\)/.test(tq), tq)
  kt('tổng quan: phương tiện 3, đơn vị 2, liên vận 1', /: 3 \(doanh nghiệp 1/.test(tq) && /Đơn vị kinh doanh vận tải: 2/.test(tq) && /Giấy phép liên vận: 1/.test(tq), tq)
  kt('tổng quan: báo 1 lần chờ duyệt chưa tính', /1 lần đồng bộ mới hơn đang chờ duyệt/.test(tq), tq)

  // ---------- Hết hạn: cùng hàm demHetHan với trang ----------
  const hh = await t.chayToolQlvt(t.TOOL_QLVT_HET_HAN, {}, mc.nguonQlvt(uQ))
  const [hc, goc] = [await ds.demHetHan('950', true), await ds.demHetHan('950')]
  const ph = hc.theoLoai.get('PH'), phG = goc.theoLoai.get('PH')
  kt('hết hạn: số đã hiệu chỉnh PH = 4, gốc = 5 (giấy đã loại)', ph.tong === 4 && phG.tong === 5, JSON.stringify([ph, phG]))
  kt('hết hạn: dòng PH đúng số trang (tổng, quá hạn, 30/60/90)', hh.includes(`QLVT ghi còn hiệu lực ${ph.tong} (gốc ${phG.tong})`)
    && hh.includes(`đã quá hạn nhưng còn ghi hiệu lực ${ph.qua}`) && hh.includes(`hết hạn trong 30 ngày ${ph.d30}`)
    && hh.includes(`60 ngày ${ph.d60} (gốc ${phG.d60})`) && hh.includes(`90 ngày ${ph.d90}`), hh)
  kt('hết hạn: GPKD 40 ngày → trong 60 ngày = 1', hh.includes('Giấy phép kinh doanh vận tải: QLVT ghi còn hiệu lực 1') && /Giấy phép kinh doanh vận tải[^\n]*60 ngày 1/.test(hh), hh)
  kt('hết hạn: không có giấy QT', hh.includes('Giấy phép vận tải quốc tế: không có giấy'), hh)

  // ---------- Biển số ----------
  const bs = await t.chayToolQlvt(t.TOOL_QLVT_BIEN_SO, { bien_so: '73h 012 34' }, mc.nguonQlvt(uQ))
  kt('biển số: thấy 3 giấy cùng biển (gạch/chấm khác nhau)', /\n1\. /.test(bs) && /\n3\. /.test(bs) && !/\n4\. /.test(bs), bs)
  kt('biển số: tên doanh nghiệp hiện', bs.includes('Cong ty Van tai B'), bs)
  kt('biển số: tên hộ kinh doanh KHÔNG lộ', !bs.includes('Nguyen Van Ho') && !bs.includes('Tran Thi Ho'), bs)
  kt('biển số: không có MST', !/31000000/.test(bs), bs)
  kt('biển số: quá hạn 5 ngày, còn 20 ngày', bs.includes('ĐÃ QUÁ HẠN 5 ngày') && bs.includes('còn hạn, còn 20 ngày'), bs)
  const nk = (await q(`select detail from audit_logs where action = 'QLVT_XEM_DS' and "userId" = $1 and "createdAt" >= ($2::timestamptz at time zone 'UTC')`, [rQ.id, batDau])).rows
  kt('biển số: ghi đúng 1 dòng nhật ký nguồn chatbot, không chứa biển số', nk.length === 1 && /"nguon":"chatbot"/.test(nk[0].detail) && !/73H/i.test(nk[0].detail) && /"soDong":3/.test(nk[0].detail), JSON.stringify(nk))
  const bsCpl = await t.chayToolQlvt(t.TOOL_QLVT_BIEN_SO, { bien_so: '74C55566' }, mc.nguonQlvt(uQ))
  kt('biển số: đơn vị chưa phân loại không lộ tên', !bsCpl.includes('Le Van Ca Nhan') && bsCpl.includes('Chưa phân loại'), bsCpl)
  const bsLoai = await t.chayToolQlvt(t.TOOL_QLVT_BIEN_SO, { bien_so: '75A-777.77' }, mc.nguonQlvt(uQ))
  kt('biển số: giấy lãnh đạo phòng đã loại không hiện', /KHÔNG có giấy nào/.test(bsLoai), bsLoai)
  const bsKhong = await t.chayToolQlvt(t.TOOL_QLVT_BIEN_SO, { bien_so: '99Z-999.99' }, mc.nguonQlvt(uQ))
  kt('biển số không có: nói rõ, không bịa', /KHÔNG có giấy nào/.test(bsKhong), bsKhong)
  const bsMot = await t.chayToolQlvt(t.TOOL_QLVT_BIEN_SO, { bien_so: '73H' }, mc.nguonQlvt(uQ))
  kt('một phần biển số: từ chối, không tra', /không hợp lệ/.test(bsMot), bsMot)
  const bsTiem = await t.chayToolQlvt(t.TOOL_QLVT_BIEN_SO, { bien_so: "73H' or '1'='1" }, mc.nguonQlvt(uQ))
  kt('chuỗi chèn SQL: chỉ còn chữ-số, không lỗi', !/LỖI|error/i.test(bsTiem), bsTiem)
} catch (e) {
  console.error('LỖI KỊCH BẢN:', e.stack || e.message); truot++
} finally {
  await db?.$disconnect().catch(() => {})
  // Dọn nhật ký thử: chỉ dòng QLVT_XEM_DS nguồn chatbot do lần chạy này tạo (từ lúc bắt đầu, của người dùng thử).
  await q(`delete from audit_logs where action = 'QLVT_XEM_DS' and detail like '%"nguon":"chatbot"%' and "createdAt" >= ($1::timestamptz at time zone 'UTC') and "userId" = any($2)`, [batDau, userThu])
    .catch((e) => { console.error('LỖI DỌN nhật ký:', e.message); truot++ })
  await hoanTacHet().catch((e) => { console.error('LỖI HOÀN TÁC:', e.message); truot++ })
  const con = await conBangQlvt()
  kt('bản sao trả về trạng thái cũ (không còn bảng qlvt_*)', con === 0, String(con))
  await c.end()
  console.log(`\nĐẠT ${dat}/${dat + truot}`)
  process.exitCode = truot ? 1 : 0
}
