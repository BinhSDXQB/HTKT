// QV-07 (VT-12 B1): bộ thử nháp migration 065 (lịch sử giấy theo quan sát) trên BẢN SAO ql_htkt_thu051.
// Khôi phục 08/12/2026 từ bộ thử phiên 07/12 (smoke065.cjs, 30/30, nằm ở thư mục tạm) + ca mới:
//   - áp CÙNG migration 066 (VT-12 B2, đã có trong migrations_manual): 061 → 062 → 063 → 064 → 066 → 065;
//   - 066 dọn danh sách của lần chờ duyệt cũ sau khi đã ghi lịch sử → lịch sử còn nguyên;
//   - lớp ứng dụng: daCai065 / ghiLichSuGiay của app/lib/qlvt/danh-sach-may-chu.ts qua lib/db trỏ bản sao;
//   - v3: xoá bản đã đóng quá 10 năm (880/881), giữ danh sách THIEU_KHOA (907) khỏi bước dọn.
// Hoàn tác hết ở cuối (bản sao về 0 bảng qlvt_*). Không nằm trong `npm test` (cần CSDL). Không in chuỗi kết nối.
// Chạy: cd app && node ../tools/qlvt/thu-065-ban-sao.mjs
import { registerHooks, createRequire } from 'node:module'
import { existsSync, statSync, readFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { join, dirname } from 'node:path'
import { randomUUID } from 'node:crypto'

const GOC = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const APP = join(GOC, 'app')
const BAN_SAO = 'ql_htkt_thu051'
const MM = join(APP, 'prisma/migrations_manual')
const NH = join(GOC, 'docs/database/nhap')
const sql = (f) => readFileSync(f, 'utf8')
const boGiaoDich = (s) => s.replace(/^BEGIN;|^COMMIT;/gm, '')

// Trỏ CSDL vào bản sao TRƯỚC khi nạp lib/db (đọc .env, thay tên CSDL, kiểm lại).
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
const moi = () => new Client({ connectionString: u.toString() })
const c = moi()
await c.connect()
if ((await c.query('select current_database() d')).rows[0].d !== BAN_SAO) throw new Error('Sai CSDL')
const q = (s, p) => c.query(s, p)

let dat = 0, truot = 0
const kt = (ten, dk, chiTiet = '') => { if (dk) dat++; else truot++; console.log(`${dk ? 'PASS' : 'FAIL'} ${ten}${chiTiet && !dk ? ' — ' + chiTiet : ''}`) }
const loi = async (ten, s, mau) => {
  await q('savepoint t')
  try { await q(s); await q('release savepoint t'); kt(ten, false, 'không báo lỗi') }
  catch (e) { await q('rollback to savepoint t'); kt(ten, !mau || mau.test(e.message), e.message.slice(0, 140)) }
}
const conBangQlvt = async () => (await q(`select count(*)::int n from pg_class where relname like 'qlvt%' and relkind = 'r'`)).rows[0].n

async function hoanTacHet() {
  await q('rollback').catch(() => {})
  await q(`set qlvt.cho_phep_xoa_du_lieu = 'co'`)
  if ((await q(`select to_regclass('public.qlvt_ls_giay') r`)).rows[0].r) await q(sql(join(NH, '065_qlvt_lich_su_giay_rollback.NHAP.sql')))
  if ((await q(`select to_regprocedure('public.qlvt_066_phien_ban()') r`)).rows[0].r) await q(sql(join(MM, '066_qlvt_gioi_han_ds_cho_duyet_rollback.sql')))
  for (const f of ['064_qlvt_bang_tong_hop', '063_qlvt_hieu_chinh', '062_qlvt_danh_sach', '061_qlvt_dong_bo']) {
    const dau = { '064_qlvt_bang_tong_hop': 'qlvt_bang_th', '063_qlvt_hieu_chinh': 'qlvt_hc_giay', '062_qlvt_danh_sach': 'qlvt_ds_lan', '061_qlvt_dong_bo': 'qlvt_lan_dong_bo' }[f]
    if ((await q(`select to_regclass('public.${dau}') r`)).rows[0].r) await q(sql(join(MM, f + '_rollback.sql')))
  }
  await q(`reset qlvt.cho_phep_xoa_du_lieu`)
}

if (await conBangQlvt()) throw new Error('Bản sao đang có bảng qlvt_*: dừng, không đè (kiểm tay trước)')
// Đồ thử còn sót từ lần chạy bị ngắt đột ngột (finally không chạy): báo và dừng để dọn tay — không tự xoá thứ không do lần này tạo.
const sot = (await q(`select (select count(*)::int from pg_trigger where tgname = 'thu065_loi_audit') + (select count(*)::int from pg_proc where proname = 'thu065_loi_audit')
  + (select count(*)::int from pg_class where relname = 'thu065_dau_loi') n`)).rows[0].n
if (sot) throw new Error('Còn trigger/hàm/dãy số thu065_* từ lần chạy trước: dọn tay trên bản sao (drop trigger thu065_loi_audit on audit_logs; drop function public.thu065_loi_audit(); drop sequence public.thu065_dau_loi)')
// Dấu riêng của lần chạy: gắn vào user-agent của mọi Request thử → chỉ xoá đúng nhật ký do lần này tạo.
const TEM = 'thu-065-ban-sao/' + randomUUID()
let m = null, db = null
try {
  for (const f of ['061_qlvt_dong_bo', '062_qlvt_danh_sach', '063_qlvt_hieu_chinh', '064_qlvt_bang_tong_hop', '066_qlvt_gioi_han_ds_cho_duyet']) await q(sql(join(MM, f + '.sql')))
  m = await import(pathToFileURL(join(APP, 'lib/qlvt/danh-sach-may-chu.ts')).href)
  db = (await import(pathToFileURL(join(APP, 'lib/db.ts')).href)).db
  if ((await db.$queryRaw`select current_database() d`)[0].d !== BAN_SAO) throw new Error('lib/db không trỏ bản sao')
  kt('ứng dụng: daCai065 = false khi chưa áp 065 (nhận danh sách như cũ)', (await m.daCai065(db)) === false)

  // Codex QV-07 vòng 2 #1: một lượt nhận đang chạy (giữ khoá 'qlvt_dong_bo') → áp 065 chờ rồi lỗi, không cài chen giữa.
  {
    const c3 = moi(); await c3.connect()
    try {
      await c3.query('begin'); await c3.query(`select pg_advisory_xact_lock(hashtext('qlvt_dong_bo'))`)
      const t = Date.now()
      let e1 = null
      try { await q(sql(join(NH, '065_qlvt_lich_su_giay.NHAP.sql'))) } catch (e) { e1 = e }
      await q('rollback').catch(() => {})
      kt('áp 065 khi đang có lượt nhận giữ khoá → lỗi khoá sau ~5 s, chưa cài gì', e1 !== null && /lock timeout/.test(e1.message) && Date.now() - t >= 4500
        && (await q(`select to_regclass('public.qlvt_ls_giay') r`)).rows[0].r === null, e1?.message)
    } finally { await c3.query('rollback').catch(() => {}); await c3.end() }
  }
  await q(sql(join(NH, '065_qlvt_lich_su_giay.NHAP.sql')))
  kt('áp 065 sau 066', (await q('select public.qlvt_065_phien_ban() v')).rows[0].v === '065_v3')
  kt('ứng dụng: PHIEN_BAN_065 khớp tệp nháp, daCai065 = true', m.PHIEN_BAN_065 === '065_v3' && (await m.daCai065(db)) === true)
  await q('begin')
  await loi('áp 065 lần hai bị từ chối', boGiaoDich(sql(join(NH, '065_qlvt_lich_su_giay.NHAP.sql'))), /chỉ cài mới/)
  await q('rollback')

  // ---------- Dữ liệu giả (bỏ qua trigger 061/062 bằng replica; CHECK vẫn áp) ----------
  const uid = (await q(`select u.id from users u join to_chuc t on t.id = u."toChucId" where t.ma = 'PHONG_QL_VT' limit 1`)).rows[0].id
  await q('begin')
  await q(`set local session_replication_role = replica`)
  const lan = async (id, gio) => {
    await q(`insert into qlvt_lan_dong_bo (id, "syncId", kenh, "userId", "goiSha256", "goiBytes", "phienBanGoi", "verVba", "verJs", "verTuDien", "lucBatDauLay", "lucKetThucLay", "trangThai", "daNiemPhong", "soDongPhamVi")
             overriding system value values ($1, gen_random_uuid(), 'PHIEN', $2, repeat('a', 64), 1, 'QLVT_SYNC_v3', 'EXT_v3', 'JS', 'DN', $3::timestamptz - interval '5 minutes', $3::timestamptz, 'CHO_DUYET', true, 1)`, [id, uid, gio])
    // lucNhan lùi 2 giờ: không tính vào hạn mức 10 danh sách/giờ của phần thử đầu-cuối bên dưới.
    await q(`insert into qlvt_ds_lan ("lanDongBoId", "userId", "goiSha256", "goiBytes", "verJs", "lucBatDauLay", "lucKetThucLay", "soPH", "soGPKD", "soQT", "soLV", "lucNhan")
             values ($1, $2, repeat('b', 64), 1, 'DS_JS_v1', $3::timestamptz - interval '5 minutes', $3::timestamptz, 0, 0, 0, 0, now() - interval '2 hours')`, [id, uid, gio])
  }
  const stt = {}
  const giay = async (l, loai, so, bien, ma, het, ten = 'Cong ty A') => {
    stt[l + loai] = (stt[l + loai] ?? 0) + 1
    await q(`insert into qlvt_ds_giay ("lanDongBoId", loai, stt, "soGiay", "bienSo", mst, "tenDonVi", "loaiDonVi", "khuVuc", "maLoai", "ngayCap", "ngayHetHan")
             values ($1, $2, $3, $4, $5, '3100000001', $6, 'DN', 'QB', $7, '2026-01-10', $8)`, [l, loai, stt[l + loai], so, bien, ten, ma, het])
  }
  // v3 (lưu 10 năm): 880, 881 cũ hơn mốc now() − 10 năm. 880 có K2; 881 danh sách rỗng → K2 đóng tại 881 → quá hạn, bị xoá.
  await lan(880, '2015-01-01 09:00+07'); await lan(881, '2016-01-01 09:00+07')
  // 899: vừa cũ (CU_HON, xét trước) vừa có dòng thiếu khoá → vẫn phải được giữ (Codex 065 v3 #2).
  await lan(899, '2026-12-02 12:00+07')
  await lan(901, '2026-12-01 09:00+07'); await lan(902, '2026-12-02 09:00+07'); await lan(903, '2026-12-01 20:00+07')
  await lan(904, '2026-12-03 09:00+07'); await lan(905, '2026-12-04 09:00+07')
  await lan(906, '2026-12-05 09:00+07'); await lan(900, '2026-12-05 09:00+07'); await lan(907, '2026-12-06 09:00+07')
  await lan(908, '2026-12-07 09:00+07'); await lan(909, '2026-12-06 12:00+07')
  await giay(880, 'PH', 'K2', '74A-00099', 'XT', '2016-06-01')
  await giay(899, 'PH', 'X1', '74A-00001', 'XT', '2027-01-01'); await giay(899, 'GPKD', null, null, null, '2030-01-01')
  // A (901): X, Y, Z×2 giống hệt, W hai vân tay cùng khoá (mơ hồ), G (GPKD)
  await giay(901, 'PH', 'X1', '74A-00001', 'XT', '2027-01-01'); await giay(901, 'PH', 'Y1', '74A-00002', 'XT', '2027-01-01')
  await giay(901, 'PH', 'Z1', '74A-00003', 'HD', '2027-01-01'); await giay(901, 'PH', 'Z1', '74A-00003', 'HD', '2027-01-01')
  await giay(901, 'PH', 'W1', '74A-00004', 'XT', '2027-01-01'); await giay(901, 'PH', 'W1', '74A-00004', 'XT', '2027-06-01')
  await giay(901, 'GPKD', 'G1', null, null, '2030-01-01')
  // B (902): X giữ; Y đổi hạn; Z mất; W còn 1 vân tay; N mới; G giữ
  await giay(902, 'PH', 'X1', '74A-00001', 'XT', '2027-01-01'); await giay(902, 'PH', 'Y1', '74A-00002', 'XT', '2028-01-01')
  await giay(902, 'PH', 'W1', '74A-00004', 'XT', '2027-01-01'); await giay(902, 'PH', 'N1', '74A-00005', 'TX', '2027-01-01')
  await giay(902, 'GPKD', 'G1', null, null, '2030-01-01')
  // C (903): cũ hơn B → bỏ qua
  await giay(903, 'PH', 'Q1', '74A-00009', 'XT', '2027-01-01')
  // 904: 16.000 giấy (lần đầu sau B: mọi giấy mới, B đóng hết)
  await q(`insert into qlvt_ds_giay ("lanDongBoId", loai, stt, "soGiay", "bienSo", mst, "tenDonVi", "loaiDonVi", "khuVuc", "maLoai", "ngayCap", "ngayHetHan")
           select 904, 'PH', i, 'P' || i, '74B-' || i, '3100000001', 'Cong ty B', 'DN', 'QB', 'XT', '2026-01-10', '2027-01-01' from generate_series(1, 16000) i`)
  // 905: đổi hạn 20 giấy, bỏ 15, thêm 5 → lượt "thường ngày"
  await q(`insert into qlvt_ds_giay ("lanDongBoId", loai, stt, "soGiay", "bienSo", mst, "tenDonVi", "loaiDonVi", "khuVuc", "maLoai", "ngayCap", "ngayHetHan")
           select 905, 'PH', i, 'P' || i, '74B-' || i, '3100000001', 'Cong ty B', 'DN', 'QB', 'XT', '2026-01-10',
                  case when i <= 20 then date '2028-01-01' else date '2027-01-01' end from generate_series(16, 16005) i`)
  // 906: như 905, thêm 1 bản giống hệt P100 (đổi số bản). 900: cùng giờ 906, mã nhỏ hơn → CU_HON.
  await q(`insert into qlvt_ds_giay ("lanDongBoId", loai, stt, "soGiay", "bienSo", mst, "tenDonVi", "loaiDonVi", "khuVuc", "maLoai", "ngayCap", "ngayHetHan")
           select 906, loai, stt, "soGiay", "bienSo", mst, "tenDonVi", "loaiDonVi", "khuVuc", "maLoai", "ngayCap", "ngayHetHan" from qlvt_ds_giay where "lanDongBoId" = 905`)
  await q(`insert into qlvt_ds_giay ("lanDongBoId", loai, stt, "soGiay", "bienSo", mst, "tenDonVi", "loaiDonVi", "khuVuc", "maLoai", "ngayCap", "ngayHetHan")
           select 906, loai, 99999, "soGiay", "bienSo", mst, "tenDonVi", "loaiDonVi", "khuVuc", "maLoai", "ngayCap", "ngayHetHan" from qlvt_ds_giay where "lanDongBoId" = 905 and "soGiay" = 'P100'`)
  await giay(900, 'PH', 'Q2', '74A-00010', 'XT', '2027-01-01')
  // 907: GPKD không số giấy (không tạo được khoá) → THIEU_KHOA
  await giay(907, 'PH', 'X1', '74A-00001', 'XT', '2027-01-01'); await giay(907, 'GPKD', null, null, null, '2030-01-01')
  // 908 (mới nhất) và 909 (cũ hơn 906) — gọi qua LỚP ỨNG DỤNG
  await giay(908, 'PH', 'X1', '74A-00001', 'XT', '2027-01-01'); await giay(908, 'PH', 'M1', '74A-00011', 'XT', '2027-01-01')
  await giay(909, 'PH', 'X1', '74A-00001', 'XT', '2027-01-01')
  await q('commit')

  // ---------- Kiểm (SQL) ----------
  const ghi = async (l) => { await q('begin'); const t = Date.now(); const r = (await q('select public.qlvt_ls_ghi($1) r', [l])).rows[0].r; await q('commit'); return { r, ms: Date.now() - t } }
  const qs = async (l) => (await q(`select * from qlvt_ls_quan_sat where "lanDongBoId" = $1`, [l])).rows[0]
  let r = await ghi(880)
  kt('880 (2015) áp dụng, mở K2', r.r === 'AP_DUNG' && (await qs(880)).soMoi === 1)
  r = await ghi(881)
  kt('881 (2016, danh sách rỗng) áp dụng, K2 mất tại 881', r.r === 'AP_DUNG' && (await qs(881)).soMat === 1)
  r = await ghi(901)
  let s = await qs(901)
  kt('A áp dụng', r.r === 'AP_DUNG')
  kt('A đếm: 7 dòng, 6 bản (Z gộp), 6 mới, 1 khoá mơ hồ', s.soDong === 7 && s.soBan === 6 && s.soMoi === 6 && s.soMat === 0 && s.soMoHo === 1, JSON.stringify(s))
  kt('Z có soBan = 2', (await q(`select "soBan" from qlvt_ls_giay where "duLieu"->>'soGiay' = 'Z1'`)).rows[0].soBan === 2)

  r = await ghi(902); s = await qs(902)
  kt('B đếm: giữ 3, mới 2, mất 3, không mơ hồ', s.soGiu === 3 && s.soMoi === 2 && s.soMat === 3 && s.soMoHo === 0, JSON.stringify(s))
  const y = (await q(`select "thayDauLanId"::int d, "thayCuoiLanId"::int c, "matTaiLanId"::int m from qlvt_ls_giay where "duLieu"->>'soGiay' = 'Y1' order by id`)).rows
  kt('Y đổi hạn: bản cũ 901→mất 902, bản mới mở từ 902', y.length === 2 && y[0].d === 901 && y[0].c === 901 && y[0].m === 902 && y[1].d === 902 && y[1].m === null && y[1].c === null, JSON.stringify(y))
  const w = (await q(`select "matTaiLanId"::int m, "thayCuoiLanId"::int c from qlvt_ls_giay where "duLieu"->>'soGiay' = 'W1' order by "duLieu"->>'ngayHetHan'`)).rows
  kt('W: vân tay còn thấy vẫn mở, vân tay kia đóng (thấy cuối 901)', w[0].c === null && w[0].m === null && w[1].m === 902 && w[1].c === 901, JSON.stringify(w))
  const t901 = (await q(`select "duLieu"->>'soGiay' so, "duLieu"->>'ngayHetHan' h, "moHo" from qlvt_ls_tai(901) order by 1, 2`)).rows
  const t902 = (await q(`select "duLieu"->>'soGiay' so, "duLieu"->>'ngayHetHan' h, "moHo" from qlvt_ls_tai(902) order by 1, 2`)).rows
  kt('tại 901: 6 bản, W mơ hồ cả 2, Y hạn cũ, không có N (không lộ quan sát sau)', t901.length === 6 && t901.filter((x) => x.so === 'W1').every((x) => x.moHo) && t901.find((x) => x.so === 'Y1').h === '2027-01-01' && !t901.some((x) => x.so === 'N1'), JSON.stringify(t901))
  kt('tại 902: 5 bản, W hết mơ hồ, Y hạn mới', t902.length === 5 && !t902.find((x) => x.so === 'W1').moHo && t902.find((x) => x.so === 'Y1').h === '2028-01-01', JSON.stringify(t902))

  r = await ghi(903); s = await qs(903)
  kt('C cũ hơn → BO_QUA, không đổi lịch sử', r.r === 'BO_QUA' && !s.apDung && /CU_HON/.test(s.lyDo) && s.soMoi === 0)
  kt('C: không có bản nào trỏ 903', (await q(`select count(*)::int n from qlvt_ls_giay where 903 in ("thayDauLanId", coalesce("thayCuoiLanId", 0), coalesce("matTaiLanId", 0))`)).rows[0].n === 0)

  await q('begin')
  await loi('ghi lại cùng lần bị từ chối', `select public.qlvt_ls_ghi(902)`, /đã ghi lịch sử/)
  await loi('lần không có danh sách bị từ chối', `select public.qlvt_ls_ghi(999)`, /không có danh sách/)
  await loi('chèn trực tiếp lịch sử bị chặn', `insert into qlvt_ls_giay (loai, khoa, "vanTay", "phienBanKhoa", "phienBanVanTay", "duLieu", "thayDauLanId", "thayCuoiLanId", "soBan") values ('PH', 'PH|x', repeat('a',32), 1, 1, '{}', 902, null, 1)`, /chỉ ghi qua/)
  await loi('sửa trực tiếp bị chặn', `update qlvt_ls_giay set "soBan" = 5 where "duLieu"->>'soGiay' = 'X1'`, /chỉ ghi qua/)
  await loi('xoá lịch sử bị chặn', `delete from qlvt_ls_giay where "duLieu"->>'soGiay' = 'X1'`, /chỉ xoá bản đã đóng quá hạn/)
  await loi('v3: xoá tay bản đã quá hạn (không qua hàm) bị chặn', `delete from qlvt_ls_giay where "duLieu"->>'soGiay' = 'K2'`, /chỉ xoá bản đã đóng quá hạn/)
  await loi('xoá sạch lịch sử bị chặn', `truncate qlvt_ls_giay`, /không sửa, không xoá/)
  await loi('sửa quan sát bị chặn', `update qlvt_ls_quan_sat set "soMoi" = 0 where "lanDongBoId" = 902`, /không sửa/)
  await loi('xoá sạch quan sát bị chặn', `truncate qlvt_ls_quan_sat cascade`, /không sửa, không xoá/)
  await q(`select set_config('qlvt.ls_dang_ghi', '904', true)`)
  await loi('giả biến: quan sát với thời điểm lấy giả bị chặn', `insert into qlvt_ls_quan_sat ("lanDongBoId", "lucLay", "phienBanKhoa", "phienBanVanTay", "apDung", "soDong", "soThieuKhoa", "soBan", "soGiu", "soMoi", "soMat", "soMoHo") values (904, '2030-01-01', 1, 1, true, 0, 0, 0, 0, 0, 0, 0)`, /thời điểm lấy phải đúng/)
  await q(`select set_config('qlvt.ls_dang_ghi', '903', true)`)
  await loi('giả biến: mở bản tại quan sát bỏ qua bị chặn', `insert into qlvt_ls_giay (loai, khoa, "vanTay", "phienBanKhoa", "phienBanVanTay", "duLieu", "thayDauLanId", "soBan") values ('PH', 'PH|x', repeat('a',32), 1, 1, '{}', 903, 1)`, /quan sát áp dụng/)
  await q(`select set_config('qlvt.ls_dang_ghi', '902', true)`)
  await loi('giả biến: sửa bản đã đóng bị chặn', `update qlvt_ls_giay set "soBan" = 9 where "duLieu"->>'soGiay' = 'Z1'`, /đã đóng/)
  await loi('giả biến: đổi ảnh bị chặn', `update qlvt_ls_giay set "duLieu" = '{}' where "duLieu"->>'soGiay' = 'X1'`, /bất biến/)
  await loi('giả biến: đổi số bản bản mở bị chặn', `update qlvt_ls_giay set "soBan" = 3 where "duLieu"->>'soGiay' = 'X1'`, /bất biến/)
  await loi('giả biến: đóng tại lần khác bị chặn', `update qlvt_ls_giay set "matTaiLanId" = 901, "thayCuoiLanId" = 902 where "duLieu"->>'soGiay' = 'X1'`, /chỉ đóng tại/)
  await loi('giả biến: đóng với lần thấy cuối sai bị chặn', `update qlvt_ls_giay set "matTaiLanId" = 902, "thayCuoiLanId" = 903 where "duLieu"->>'soGiay' = 'X1'`, /chỉ đóng tại/)
  await loi('giả biến: ghi lần thấy cuối khi còn mở bị chặn', `update qlvt_ls_giay set "thayCuoiLanId" = 901 where "duLieu"->>'soGiay' = 'X1'`, /qlvt_lsg_mat_chk|chỉ đóng tại/)
  await q('rollback')

  r = await ghi(904); s = await qs(904)
  kt(`16.000 giấy lần đầu (${r.ms} ms)`, r.r === 'AP_DUNG' && s.soMoi === 16000 && s.soMat === 5, JSON.stringify({ moi: s.soMoi, mat: s.soMat }))
  const truoc = (await q(`select count(*) filter (where "matTaiLanId" is null)::int mo from qlvt_ls_giay`)).rows[0].mo
  r = await ghi(905); s = await qs(905)
  const sua = (await q(`select count(*)::int n from qlvt_ls_giay where "matTaiLanId" = 905`)).rows[0].n
  kt('lượt thường ngày chỉ đóng đúng số mất, không ghi lại bản mở', sua === 20 && truoc === 16000, JSON.stringify({ truoc, sua }))
  kt(`16.000 giấy lượt thường ngày (${r.ms} ms)`, s.soGiu === 15980 && s.soMoi === 10 && s.soMat === 20, JSON.stringify({ giu: s.soGiu, moi: s.soMoi, mat: s.soMat }))
  // Khoá FOR SHARE: bước dọn ở phiên khác phải chờ khi đang ghi
  await q('begin'); await q('select public.qlvt_ls_ghi(906)')
  const c2 = moi(); await c2.connect()
  try {
    await c2.query('begin'); await c2.query(`set local lock_timeout = '1s'`)
    await c2.query(`update qlvt_ds_lan set "daDonDong" = true, "donDongLuc" = now() where "lanDongBoId" = 906`)
    kt('dọn song song bị chờ khoá', false, 'không chờ')
  } catch (e) { kt('dọn song song bị chờ khoá', /lock timeout/.test(e.message), e.message.slice(0, 80)) }
  finally { await c2.query('rollback').catch(() => {}); await c2.end() }
  await q('commit')
  s = await qs(906)
  kt('906 đổi số bản P100: đóng 1, mở 1', s.apDung && s.soMoi === 1 && s.soMat === 1 && s.soGiu === 15989, JSON.stringify({ giu: s.soGiu, moi: s.soMoi, mat: s.soMat }))
  kt('P100: bản 1 đóng tại 906 (thấy cuối 905), bản 2 mở', (await q(`select string_agg("soBan" || ':' || coalesce("matTaiLanId"::text, 'mo') || ':' || coalesce("thayCuoiLanId"::text, '-'), ',' order by id) v from qlvt_ls_giay where "duLieu"->>'soGiay' = 'P100'`)).rows[0].v === '1:906:905,2:mo:-')
  r = await ghi(900); s = await qs(900)
  kt('900 cùng giờ 906, mã nhỏ hơn → CU_HON', r.r === 'BO_QUA' && /^CU_HON/.test(s.lyDo))
  r = await ghi(907); s = await qs(907)
  kt('907 có dòng thiếu khoá → THIEU_KHOA, không đóng gì', r.r === 'BO_QUA' && /^THIEU_KHOA/.test(s.lyDo) && s.soThieuKhoa === 1 && (await q(`select count(*)::int n from qlvt_ls_giay where "matTaiLanId" = 907`)).rows[0].n === 0, JSON.stringify(s))
  await q('begin')
  await loi('qlvt_ls_tai lần CU_HON báo lỗi', `select * from qlvt_ls_tai(900)`, /không được áp dụng.*CU_HON/)
  await loi('qlvt_ls_tai lần THIEU_KHOA báo lỗi', `select * from qlvt_ls_tai(907)`, /THIEU_KHOA/)
  await loi('qlvt_ls_tai lần chưa ghi báo lỗi', `select * from qlvt_ls_tai(999)`, /chưa có quan sát/)
  await q('rollback')

  // ---------- Lớp ứng dụng (danh-sach-may-chu.ts) ----------
  const ud = async (l) => db.$transaction((tx) => m.ghiLichSuGiay(tx, String(l)))
  let k = await ud(908)
  kt('ứng dụng: lần mới nhất → AP_DUNG, đếm mới/mất đúng', k.ketQua === 'AP_DUNG' && k.lyDo === null && k.soMoi === 2 && k.soMat === 15990, JSON.stringify(k))
  k = await ud(909)
  kt('ứng dụng: lần cũ hơn → BO_QUA kèm lý do CU_HON (để đưa vào cảnh báo + nhật ký)', k.ketQua === 'BO_QUA' && /^CU_HON: /.test(k.lyDo ?? ''), JSON.stringify(k))
  let nem = null
  try { await ud(908) } catch (e) { nem = e }
  kt('ứng dụng: ghi lại cùng lần → ném lỗi (lượt nhận hoàn tác)', nem !== null && /đã ghi lịch sử/.test(String(nem.message)))
  kt('ứng dụng: lỗi không để lại quan sát thừa', (await q(`select count(*)::int n from qlvt_ls_quan_sat where "lanDongBoId" = 908`)).rows[0].n === 1)

  // ---------- v3: thời hạn lưu 10 năm (tự xoá) + giữ danh sách THIEU_KHOA ----------
  const soK2 = async () => (await q(`select count(*)::int n from qlvt_ls_giay where "duLieu"->>'soGiay' = 'K2'`)).rows[0].n
  const tai901Truoc = await q(`select count(*)::int n from qlvt_ls_tai(901)`).then((x) => x.rows[0].n)
  await q('begin')
  await q(`select set_config('qlvt.ls_dang_xoa', '1', true)`)
  await loi('v3: có biến xoá vẫn không xoá được bản ĐANG MỞ', `delete from qlvt_ls_giay where "duLieu"->>'soGiay' = 'X1'`, /chỉ xoá bản đã đóng quá hạn/)
  await loi('v3: có biến xoá vẫn không xoá được bản đóng CHƯA quá 10 năm (Z1 đóng 902)', `delete from qlvt_ls_giay where "duLieu"->>'soGiay' = 'Z1'`, /chỉ xoá bản đã đóng quá hạn/)
  await q('rollback')
  await q('begin')
  await loi('v3: ghi tay nhật ký xoá bị chặn', `insert into qlvt_ls_xoa ("moc", "soBan") values (now() - interval '1 day', 0)`, /chỉ ghi qua qlvt_ls_xoa_qua_han/)
  await q('rollback')
  kt('v3: trước khi xoá còn K2, qlvt_ls_tai(880) đọc được', (await soK2()) === 1 && (await q(`select count(*)::int n from qlvt_ls_tai(880)`)).rows[0].n === 1)
  const x1 = (await q(`select public.qlvt_ls_xoa_qua_han() n`)).rows[0].n
  const nk = (await q(`select "soBan", "moc" < now() - interval '9 years' as ok from qlvt_ls_xoa`)).rows
  kt('v3: qlvt_ls_xoa_qua_han xoá đúng 1 bản (K2 đóng tại 881, 2016), ghi nhật ký', x1 === 1 && (await soK2()) === 0 && nk.length === 1 && nk[0].soBan === 1 && nk[0].ok, JSON.stringify({ x1, nk }))
  kt('v3: gọi lại trong 30 ngày → NULL, không ghi thêm nhật ký', (await q(`select public.qlvt_ls_xoa_qua_han() n`)).rows[0].n === null && (await q(`select count(*)::int n from qlvt_ls_xoa`)).rows[0].n === 1)
  kt('v3: quan sát 880/881 vẫn còn (chỉ số đếm giữ mãi)', (await q(`select count(*)::int n from qlvt_ls_quan_sat where "lanDongBoId" in (880, 881)`)).rows[0].n === 2)
  await q('begin')
  await loi('v3: qlvt_ls_tai(880) sau mốc xoá → lỗi, không trả trạng thái thiếu', `select * from qlvt_ls_tai(880)`, /mốc xoá/)
  await q('rollback')
  await q('begin')
  await loi('v3: qlvt_ls_tai(881) sau mốc xoá → lỗi', `select * from qlvt_ls_tai(881)`, /mốc xoá/)
  await q('rollback')
  kt('v3: qlvt_ls_tai(901) không đổi sau khi xoá', (await q(`select count(*)::int n from qlvt_ls_tai(901)`)).rows[0].n === tai901Truoc && tai901Truoc === 6)
  await q('begin')
  await loi('v3: sửa nhật ký xoá bị chặn', `update qlvt_ls_xoa set "soBan" = 0`, /không sửa, không xoá/)
  await q('rollback')
  await q('begin')
  await loi('v3: xoá sạch nhật ký xoá bị chặn', `truncate qlvt_ls_xoa`, /không sửa, không xoá/)
  await q('rollback')
  r = await ghi(899); s = await qs(899)
  kt('v3: 899 vừa cũ vừa thiếu khoá → BO_QUA CU_HON, soThieuKhoa = 1', r.r === 'BO_QUA' && /^CU_HON/.test(s.lyDo) && s.soThieuKhoa === 1, JSON.stringify(s))
  const giu = (await q(`select public.qlvt_ls_giu_ds(907) a, public.qlvt_ls_giu_ds(900) b, public.qlvt_ls_giu_ds(908) c, public.qlvt_ls_giu_ds(899) d`)).rows[0]
  kt('v3: qlvt_ls_giu_ds giữ 907 (THIEU_KHOA) và 899 (CU_HON + thiếu khoá), không giữ 900 (CU_HON đủ khoá), 908 (AP_DUNG)', giu.a === true && giu.b === false && giu.c === false && giu.d === true, JSON.stringify(giu))

  // ---------- Tương tác 066: dọn danh sách lần chờ duyệt cũ sau khi đã ghi lịch sử ----------
  const anhTai = async (l) => JSON.stringify((await q(`select id, khoa, "duLieu", "soBan", "thayDauLanId", "moHo" from qlvt_ls_tai($1) order by id`, [l])).rows)
  const truocDon = await anhTai(901)
  await q('begin')
  await q(`update qlvt_ds_lan set "daDonDong" = true, "donDongLuc" = now() where "lanDongBoId" = 901`)
  await q(`delete from qlvt_ds_giay where "lanDongBoId" = 901`)
  await q('commit')
  const sauDon = await anhTai(901)
  kt('066 dọn danh sách 901 (≥3 lần chờ duyệt mới hơn): trạng thái tại 901 giống hệt trước khi dọn (6 bản)', sauDon === truocDon && JSON.parse(sauDon).length === 6, sauDon.slice(0, 200))
  await q('begin')
  await loi('quan sát cho lần đã dọn bị từ chối', `select public.qlvt_ls_ghi(901)`, /đã ghi lịch sử|đã dọn/)
  await q('rollback')
  await q('begin')
  await loi('066 vẫn chặn dọn khi chưa đủ 3 lần chờ duyệt mới hơn (908), đúng thông báo của 066', `update qlvt_ds_lan set "daDonDong" = true, "donDongLuc" = now() where "lanDongBoId" = 908`, /chỉ dọn khi đã có 3 lần chờ duyệt mới hơn/)
  await q('rollback')

  // ---------- Tích hợp hàm nhận nhanDanhSach với Request + gói QLVT_DS_v1 thật (Codex QV-07 #4) — KHÔNG qua route/xác thực ----------
  // Đặt SAU phần 066 ở trên: các lần 910, 911 mới hơn 908 sẽ làm 908 đủ điều kiện dọn.
  const dsm = await import(pathToFileURL(join(APP, 'lib/qlvt/danh-sach.ts')).href)
  const thd = await import(pathToFileURL(join(APP, 'lib/qlvt/tong-hop-don-vi.ts')).href)
  const ML = thd.MA_PHU_HIEU[0], LDV = thd.LOAI_DON_VI[0], KV = thd.KHU_VUC[0]
  const bayGio = Date.now()
  const lanMoi = async (id, luc) => {
    await q('begin'); await q(`set local session_replication_role = replica`)
    await q(`insert into qlvt_lan_dong_bo (id, "syncId", kenh, "userId", "goiSha256", "goiBytes", "phienBanGoi", "verVba", "verJs", "verTuDien", "lucBatDauLay", "lucKetThucLay", "trangThai", "daNiemPhong", "soDongPhamVi")
             overriding system value values ($1, gen_random_uuid(), 'PHIEN', $2, repeat('a', 64), 1, 'QLVT_SYNC_v3', 'EXT_v3', 'JS', 'DN', $3::timestamptz - interval '5 minutes', $3::timestamptz, 'CHO_DUYET', true, 1)`, [id, uid, luc.toISOString()])
    // Số tổng hợp khớp 2 phù hiệu loại ML, còn lại 0 (các chỉ tiêu "loi" của doiChieuDs).
    const so = [...thd.MA_PHU_HIEU.map((m) => [`PH_${m}_HL`, m === ML ? 2 : 0]), ['GPKD_HL', 0], ...thd.LINH_VUC_QT.flatMap((x) => [[`TH_QT_${x}`, 0], [`TH_LV_${x}`, 0]])]
    for (const [ma, v] of so) await q(`insert into qlvt_so_hien_tai ("lanDongBoId", "chiTieu", "giaTri") values ($1, $2, $3)`, [id, ma, v])
    await q('commit')
    return (await q(`select "syncId"::text s from qlvt_lan_dong_bo where id = $1`, [id])).rows[0].s
  }
  const goi = (luc, ph) => JSON.stringify({
    phienBanGoi: dsm.PHIEN_BAN_GOI_DS, verJs: dsm.PHIEN_BAN_JS_DS[0],
    lucBatDau: new Date(luc.getTime() - 60_000).toISOString(), lucKetThuc: luc.toISOString(),
    cot: dsm.COT_DS, ds: { PH: ph, GPKD: [], QT: [], LV: [] },
  })
  const dongPh = (so, bien, het) => [so, bien, '3100000001', 'Cong ty E', LDV, KV, ML, null, '2026-01-10', het]
  const gui = async (syncId, body) => {
    const req = new Request('http://ban-sao.local/api/qlvt/danh-sach', { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': TEM }, body })
    const res = await m.nhanDanhSach(req, uid, syncId)
    return { st: res.status, j: await res.json() }
  }
  const dem = async (bang, l) => (await q(`select count(*)::int n from ${bang} where "lanDongBoId" = $1`, [l])).rows[0].n

  const L910 = new Date(bayGio - 60 * 60_000), L911 = new Date(bayGio - 2 * 60 * 60_000), L912 = new Date(bayGio - 30 * 60_000)
  const s910 = await lanMoi(910, L910), s911 = await lanMoi(911, L911), s912 = await lanMoi(912, L912)
  const b910 = goi(L910, [dongPh('E1', '74C-00001', '2027-01-01'), dongPh('E2', '74C-00002', '2027-01-01')])
  let p = await gui(s910, b910)
  const qs910 = await qs(910)
  kt('tích hợp nhanDanhSach: nhận danh sách 910 → 200, quan sát AP_DUNG, không cảnh báo lịch sử', p.st === 200 && qs910?.apDung === true && qs910.soMoi === 2 && !(p.j.canhBao ?? []).some((x) => /Lịch sử giấy/.test(x)), JSON.stringify({ p, qs910 }))
  const au = (await q(`select detail from audit_logs where action = 'QLVT_DANH_SACH' and "targetId" = '910' and "userAgent" = $1 order by "createdAt" desc limit 1`, [TEM])).rows[0]
  kt('tích hợp nhanDanhSach: auditLog QLVT_DANH_SACH ghi kết quả lịch sử', au && JSON.parse(au.detail).lichSu?.ketQua === 'AP_DUNG', au?.detail)
  kt('v3 tích hợp: lượt nhận gọi xoá quá hạn, chưa tới 30 ngày → xoaQuaHan = null, không thêm nhật ký xoá', au && JSON.parse(au.detail).xoaQuaHan === null
    && (await q(`select count(*)::int n from qlvt_ls_xoa`)).rows[0].n === 1, au?.detail)
  const donSau910 = Object.fromEntries((await q(`select "lanDongBoId"::int l, "daDonDong" d from qlvt_ds_lan where "lanDongBoId" in (880, 899, 900, 903, 906, 907, 908)`)).rows.map((x) => [x.l, x.d]))
  kt('v3 tích hợp: sau lượt 910, danh sách thiếu khoá 907, 899 KHÔNG bị dọn; lần cũ khác (880, 900, 903, 906) bị dọn; 908 còn (trong 3 mới nhất)',
    donSau910[907] === false && donSau910[899] === false && donSau910[880] && donSau910[900] && donSau910[903] && donSau910[906] && donSau910[908] === false, JSON.stringify(donSau910))
  await q('begin')
  await loi('v3: dọn tay danh sách 907 (đã đủ 3 lần chờ duyệt mới hơn theo 066) vẫn bị chặn vì THIEU_KHOA', `update qlvt_ds_lan set "daDonDong" = true, "donDongLuc" = now() where "lanDongBoId" = 907`, /THIEU_KHOA/)
  await q('rollback')

  p = await gui(s911, goi(L911, [dongPh('E1', '74C-00001', '2027-01-01'), dongPh('E3', '74C-00003', '2027-01-01')]))
  const cb = (p.j.canhBao ?? [])[0] ?? ''
  kt('tích hợp nhanDanhSach: danh sách 911 cũ hơn → 200, cảnh báo đầu là BO_QUA (CU_HON)', p.st === 200 && /^Lịch sử giấy không cập nhật ở lần này \(CU_HON\)/.test(cb), JSON.stringify(p))
  kt('tích hợp nhanDanhSach: cảnh báo cho người đẩy không lộ mã/thời điểm lần khác', !/910|lần \d|20\d\d-/.test(cb), cb)
  const au911 = (await q(`select detail from audit_logs where action = 'QLVT_DANH_SACH' and "targetId" = '911' and "userAgent" = $1 order by "createdAt" desc limit 1`, [TEM])).rows[0]
  kt('tích hợp nhanDanhSach: lý do đầy đủ (kèm lần 910) nằm trong auditLog', au911 && /^CU_HON: .*910/.test(JSON.parse(au911.detail).lichSu?.lyDo ?? ''), au911?.detail)
  p = await gui(s911, goi(L911, [dongPh('E1', '74C-00001', '2027-01-01'), dongPh('E3', '74C-00003', '2027-01-01')]))
  kt('tích hợp nhanDanhSach: gửi lại cùng gói 911 → daGuiTruoc, vẫn trả cảnh báo BO_QUA', p.st === 200 && p.j.daGuiTruoc === true && /\(CU_HON\)/.test((p.j.canhBao ?? [])[0] ?? ''), JSON.stringify(p))

  // Lỗi SAU qlvt_ls_ghi (ở bước ghi auditLog) → cả lượt hoàn tác: không danh sách, không quan sát, không đổi bản lịch sử nào,
  // không đổi dấu dọn của danh sách khác (Codex QV-07 vòng 2 #3). Trigger ghi DẤU bằng setval (không bị hoàn tác) chỉ khi thấy
  // quan sát 912 trong cùng giao dịch → chứng minh lỗi xảy ra SAU qlvt_ls_ghi chứ không phải lỗi nào khác trước đó.
  await q(`create sequence public.thu065_dau_loi minvalue 0 start 0`)
  await q(`create function public.thu065_loi_audit() returns trigger language plpgsql as $f$ begin
             if new.action = 'QLVT_DANH_SACH' and new."targetId" = '912' then
               if exists (select 1 from public.qlvt_ls_quan_sat where "lanDongBoId" = 912) then perform setval('public.thu065_dau_loi', 1); end if;
               raise exception 'THU_LOI_AUDIT';
             end if; return new; end $f$`)
  await q(`create trigger thu065_loi_audit before insert on audit_logs for each row execute function public.thu065_loi_audit()`)
  const anhCsdl = async () => JSON.stringify((await q(`select
      (select md5(coalesce(string_agg(id || '|' || coalesce("matTaiLanId"::text, '') || '|' || coalesce("thayCuoiLanId"::text, ''), ',' order by id), '')) from qlvt_ls_giay) g,
      (select md5(coalesce(string_agg("lanDongBoId" || '|' || "daDonDong", ',' order by "lanDongBoId"), '')) from qlvt_ds_lan) d,
      (select count(*) from qlvt_ds_giay) n, (select count(*) from qlvt_ls_quan_sat) o, (select count(*) from qlvt_ls_xoa) x`)).rows[0])
  const csdlTruoc = await anhCsdl()
  try {
    p = await gui(s912, goi(L912, [dongPh('E1', '74C-00001', '2027-01-01'), dongPh('E9', '74C-00009', '2027-01-01')]))
  } finally {
    await q(`drop trigger thu065_loi_audit on audit_logs`); await q(`drop function public.thu065_loi_audit()`)
  }
  const dau = (await q(`select last_value::int v, is_called from public.thu065_dau_loi`)).rows[0]
  await q(`drop sequence public.thu065_dau_loi`)
  kt('tích hợp nhanDanhSach: lỗi do trigger thử, xảy ra SAU khi đã ghi quan sát 912 → 500', p.st === 500 && dau.v === 1 && dau.is_called, JSON.stringify({ p, dau }))
  kt('tích hợp nhanDanhSach: lượt lỗi hoàn tác hết (lịch sử từng bản, dấu dọn mọi danh sách, số dòng, quan sát, audit)', (await anhCsdl()) === csdlTruoc
    && (await dem('qlvt_ds_lan', 912)) === 0 && (await dem('qlvt_ls_quan_sat', 912)) === 0
    && (await q(`select count(*)::int n from audit_logs where action = 'QLVT_DANH_SACH' and "targetId" = '912'`)).rows[0].n === 0)
  p = await gui(s912, goi(L912, [dongPh('E1', '74C-00001', '2027-01-01'), dongPh('E9', '74C-00009', '2027-01-01')]))
  const qs912 = await qs(912)
  kt('tích hợp nhanDanhSach: gửi lại 912 sau khi hết lỗi → ghi được, AP_DUNG (mới 1, mất 1)', p.st === 200 && qs912?.apDung && qs912.soMoi === 1 && qs912.soMat === 1, JSON.stringify({ p, qs912 }))

  await q('analyze qlvt_ls_giay'); await q('analyze qlvt_ls_quan_sat')
  for (const l of [901, 906]) {
    const t = Date.now(); const n = (await q(`select count(*)::int n from qlvt_ls_tai($1)`, [l])).rows[0].n
    kt(`đọc qlvt_ls_tai(${l}): ${n} bản (${Date.now() - t} ms)`, l === 901 ? n === 6 : n === 15990)
  }
  kt('mỗi (khoá, vân tay) chỉ một bản mở', (await q(`select count(*)::int n from (select khoa, "vanTay" from qlvt_ls_giay where "matTaiLanId" is null group by 1, 2 having count(*) > 1) x`)).rows[0].n === 0)
  console.log('dung lượng lịch sử:', (await q(`select pg_size_pretty(pg_total_relation_size('qlvt_ls_giay')) s, (select count(*) from qlvt_ls_giay) n`)).rows[0])

  await q('begin')
  await loi('hoàn tác 065 khi có dữ liệu bị từ chối', sql(join(NH, '065_qlvt_lich_su_giay_rollback.NHAP.sql')).replace(/^BEGIN;|COMMIT;\s*$/gm, ''), /Đã có lịch sử giấy/)
  await q('rollback')
} catch (e) {
  console.error('LỖI KỊCH BẢN:', e.message); truot++
} finally {
  await db?.$disconnect().catch(() => {})
  // Dọn đồ thử (chỉ bản sao): nhật ký theo DẤU user-agent riêng của lần chạy; trigger/hàm/dãy số thử. Lỗi dọn → báo, tính trượt.
  for (const [ten, s] of [
    ['nhật ký thử', `delete from audit_logs where "userAgent" = '${TEM}'`],
    ['trigger thử', `drop trigger if exists thu065_loi_audit on audit_logs`],
    ['hàm thử', `drop function if exists public.thu065_loi_audit()`],
    ['dãy số thử', `drop sequence if exists public.thu065_dau_loi`],
  ]) await q(s).catch((e) => { console.error(`LỖI DỌN ${ten}:`, e.message); truot++ })
  await hoanTacHet().catch((e) => { console.error('LỖI HOÀN TÁC:', e.message); truot++ })
  const con = await conBangQlvt()
  kt('bản sao trả về trạng thái cũ (không còn bảng qlvt_*)', con === 0, String(con))
  await c.end()
  console.log(`\nĐẠT ${dat}/${dat + truot}`)
  process.exitCode = truot ? 1 : 0
}
