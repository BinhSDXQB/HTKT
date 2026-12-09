// QV-10: bộ thử nháp migration 067 v2 (bến xe QLVT) trên BẢN SAO ql_htkt_thu051. Chỉ SQL, chưa có lớp ứng dụng.
// Dữ liệu mẫu: Bến xe Hoàn Lão theo QĐ 1214/QĐ-SXD ngày 12/10/2026 (văn bản công vụ, không có dữ liệu cá nhân);
//   QĐ "cũ trước 2025" và các QĐ số nhỏ (1/QĐ, 7/QĐ-SXD...) là DỮ LIỆU GIẢ để thử quy tắc — không phải văn bản thật.
// Cuối bộ thử: hoàn tác 067 (bản sao về 0 bảng/hàm qlvt_bx_*). Không nằm trong `npm test` (cần CSDL). Không in chuỗi kết nối.
// Chạy: cd app && node ../tools/qlvt/thu-067-ban-sao.mjs
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join, dirname } from 'node:path'

const GOC = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const APP = join(GOC, 'app')
const BAN_SAO = 'ql_htkt_thu051'
const NH = join(GOC, 'docs/database/nhap')
const sql = (f) => readFileSync(join(NH, f), 'utf8')

const env = readFileSync(join(APP, '.env'), 'utf8')
const lay = (k) => { const m = env.match(new RegExp('^' + k + '\\s*=\\s*"?([^"\\r\\n]+)"?', 'm')); return m ? m[1] : null }
const u = new URL(lay('DIRECT_DATABASE_URL') || lay('DATABASE_URL')); u.pathname = '/' + BAN_SAO; u.search = ''
// Chỉ chạy trên máy này (Codex 067 #21): không bao giờ nối máy chủ CSDL khác dù .env trỏ đi đâu.
if (!['localhost', '127.0.0.1', '[::1]', '::1'].includes(u.hostname)) throw new Error('Máy chủ CSDL không phải localhost — dừng')

const require = createRequire(join(APP, 'package.json'))
const { Client } = require('pg')
const c = new Client({ connectionString: u.toString() })
await c.connect()
if ((await c.query('select current_database() d')).rows[0].d !== BAN_SAO) throw new Error('Sai CSDL')
const q = (s, p) => c.query(s, p)

let dat = 0, truot = 0
const kt = (ten, dk, chiTiet = '') => { if (dk) dat++; else truot++; console.log(`${dk ? 'PASS' : 'FAIL'} ${ten}${chiTiet && !dk ? ' — ' + chiTiet : ''}`) }
const loi = async (ten, s, p, mau) => {
  await q('savepoint t')
  try { await q(s, p); await q('release savepoint t'); kt(ten, false, 'không báo lỗi') }
  catch (e) { await q('rollback to savepoint t'); kt(ten, !mau || mau.test(e.message), e.message) }
}
const tt = async (ngay) => Object.fromEntries((await q('select * from qlvt_bx_tinh_trang($1)', [ngay])).rows.map((r) => [r.benId, r]))
const conBang = async () => Number((await q("select count(*) n from pg_tables where schemaname='public' and tablename like 'qlvt_bx_%'")).rows[0].n)
const conHam = async () => Number((await q("select count(*) n from pg_proc where proname like 'qlvt_bx_%' or proname = 'qlvt_067_phien_ban'")).rows[0].n)
const id = (x) => (x == null ? null : String(x))

if (await conBang() !== 0) throw new Error('Bản sao đã có bảng qlvt_bx_* — dọn trước khi thử')

// 1. Cài
await q(sql('067_qlvt_ben_xe.NHAP.sql'))
kt('cài 067: phiên bản', (await q('select qlvt_067_phien_ban() v')).rows[0].v === '067_v2')
kt('15 bảng qlvt_bx_*', await conBang() === 15)
kt('17 tiêu chí QCVN45_2024', Number((await q("select count(*) n from qlvt_bx_tieu_chi where \"quyChuan\"='QCVN45_2024'")).rows[0].n) === 17)
kt('19 chỉ tiêu báo cáo', Number((await q('select count(*) n from qlvt_bx_chi_tieu')).rows[0].n) === 19)
kt('2 mốc chuyển tiếp (chung 01/01/2026, trạm sạc 01/01/2027)',
  (await q("select string_agg(ma || '=' || \"hanChot\"::text, ',' order by ma) s from qlvt_bx_chuyen_tiep")).rows[0].s === 'HOAN_THIEN_CHUNG=2026-01-01,TRAM_SAC=2027-01-01')

const userId = (await q('select id from users order by "createdAt" limit 1')).rows[0].id
const tcBac = (await q("select id from to_chuc where ma='TT_BEN_XE_BAC'")).rows[0]?.id
const tcNam = (await q("select id from to_chuc where ma='TT_BEN_XE_NAM'")).rows[0]?.id
const xa = (await q("select id from administrative_units where name ilike '%Hoàn Lão%' limit 1")).rows[0]?.id ?? null
kt('bản sao có 2 trung tâm bến xe trong to_chuc', !!tcBac && !!tcNam)

await q('begin')
await loi('cài lại 067 bị từ chối', sql('067_qlvt_ben_xe.NHAP.sql').replace(/^BEGIN;|^COMMIT;/gm, ''), [], /đã cài/)
const ins = async (s, p) => (await q(s + ' returning id', p)).rows[0].id

// 2. Chủ thể
const ctBac = await ins('insert into qlvt_bx_chu_the ("toChucId","taoBoi") values ($1,$2)', [tcBac, userId])
const ctNam = await ins('insert into qlvt_bx_chu_the ("toChucId","taoBoi") values ($1,$2)', [tcNam, userId])
await loi('chủ thể vừa to_chuc vừa tên → lỗi', 'insert into qlvt_bx_chu_the ("toChucId","ten","taoBoi") values ($1,$2,$3)', [tcBac, 'X', userId], /qlvt_bxct_loai_chk/)
await loi('MST sai dạng → lỗi', 'insert into qlvt_bx_chu_the ("ten","mst","taoBoi") values ($1,$2,$3)', ['Công ty A', '12ab', userId], /qlvt_bxct_mst_chk/)
await loi('trùng trung tâm → lỗi', 'insert into qlvt_bx_chu_the ("toChucId","taoBoi") values ($1,$2)', [tcBac, userId], /qlvt_bxct_tochuc_uq/)
await loi('đổi to_chuc của chủ thể → lỗi (bất biến)', 'update qlvt_bx_chu_the set "toChucId"=$2 where id=$1', [ctBac, tcNam], /Không sửa cột toChucId/)

// 3. Bến, mã, khai thác
const hl = await ins('insert into qlvt_bx_ben ("loaiBen","ten","diaChiGoc","xaId","taoBoi") values ($1,$2,$3,$4,$5)', ['KHACH', 'Bến xe Hoàn Lão', 'Số 108, đường Hùng Vương, xã Hoàn Lão', xa, userId])
const b2 = await ins('insert into qlvt_bx_ben ("loaiBen","ten","taoBoi") values ($1,$2,$3)', ['KHACH', 'Bến thử 2', userId])
const bh = await ins('insert into qlvt_bx_ben ("loaiBen","ten","taoBoi") values ($1,$2,$3)', ['HANG', 'Bến xe hàng thử', userId])
await loi('đổi loại bến → lỗi (bất biến)', 'update qlvt_bx_ben set "loaiBen"=$2 where id=$1', [b2, 'HANG'], /Không sửa cột loaiBen/)
const maIns = 'insert into qlvt_bx_ma ("benId","loaiBen","ma","tuNgay","denNgay","nguon","taoBoi") values ($1,$2,$3,$4,$5,$6,$7)'
await q(maIns, [hl, 'KHACH', '14', '2015-01-01', null, 'QĐ 1214/QĐ-SXD', userId])
await loi('bến có 2 mã chồng ngày → lỗi', maIns, [hl, 'KHACH', '99', '2026-01-01', null, 'x', userId], /đã có mã khác/)
await loi('mã 14 đang dùng gán bến khác → lỗi', maIns, [b2, 'KHACH', '14', '2026-01-01', null, 'x', userId], /đã thuộc bến khác/)
await loi('khoảng đã đóng chạm đúng ngày bắt đầu → lỗi (ngày kết thúc tính vào khoảng)', maIns, [hl, 'KHACH', '13', '2010-01-01', '2015-01-01', 'x', userId], /đã có mã khác/)
await q(maIns, [hl, 'KHACH', '13', '2010-01-01', '2014-12-31', 'GIẢ', userId])
kt('khoảng đã đóng liền trước (đến 31/12/2014) → được', true)
await loi('loại mã khác loại bến → lỗi (FK tổng hợp)', maIns, [b2, 'HANG', '77', '2026-01-01', null, 'x', userId], /fkey/)
const ktIns = 'insert into qlvt_bx_khai_thac ("benId","chuTheId","tuNgay","denNgay","nguon","taoBoi") values ($1,$2,$3,$4,$5,$6)'
const ktHl = await ins(ktIns, [hl, ctBac, '2025-01-01', null, 'Biểu 09', userId])
await loi('2 đơn vị khai thác chồng ngày → lỗi', ktIns, [hl, ctNam, '2026-06-01', null, 'x', userId], /đơn vị khai thác khác/)
await loi('chuyển khai thác sang bến khác bằng UPDATE → lỗi', 'update qlvt_bx_khai_thac set "benId"=$2 where id=$1', [ktHl, b2], /Không sửa cột benId/)

// 4. Tình trạng trước khi có QĐ
let t = await tt('2026-12-09')
kt('chưa có QĐ → CHUA_CO_DU_LIEU_QD', t[hl].tinhTrang === 'CHUA_CO_DU_LIEU_QD')

// 5. QĐ: cũ (GIẢ) + 1214 thay thế
const qdCols = '("benId","kieu","coQuanBanHanh","soQd","ngayKy","ngayHieuLuc","chuTheId","loaiBenQuyChuan","dienTichTong","dtBaiDoCho","dtBaiDoKhac","dtPhongCho","thayTheQdId","kenhTiepNhan","taoBoi")'
const qdSql = `insert into qlvt_bx_qd ${qdCols} values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`
const qdIns = (v) => ins(qdSql, v)
// QĐ ngắn: (bến, kiểu, số, ngày ký, ngày hiệu lực, chủ thể, loại, thay thế)
const qd = (ben, kieu, so, ky, hl_, ct = null, loai = null, thay = null) => qdIns([ben, kieu, 'Sở XD (GIẢ)', so, ky, hl_, ct, loai, null, null, null, null, thay, null, userId])
const qdLoi = (ten, v, mau) => loi(ten, qdSql, v, mau)

const qdCu = await qdIns([hl, 'CONG_BO', 'Sở GTVT Quảng Bình (GIẢ)', '999/QĐ-SGTVT', '2015-03-01', '2015-03-01', ctBac, 4, 10919, null, null, null, null, 'GIAY', userId])
const qd1214 = await qdIns([hl, 'CONG_BO', 'Sở Xây dựng tỉnh Quảng Trị', '1214/QĐ-SXD', '2026-10-12', '2026-10-12', ctBac, 4, 10839.7, 4200, 1552, 127.8, qdCu, 'GIAY', userId])
t = await tt('2026-12-09'); kt('sau QĐ 1214 → DANG_KHAI_THAC theo 1214', t[hl].tinhTrang === 'DANG_KHAI_THAC' && id(t[hl].qdId) === id(qd1214), JSON.stringify(t[hl]))
t = await tt('2026-10-11'); kt('ngày trước 1214 → theo QĐ cũ, báo QĐ sắp tới = 1214', t[hl].tinhTrang === 'DANG_KHAI_THAC' && id(t[hl].qdId) === id(qdCu) && id(t[hl].qdSapToiId) === id(qd1214), JSON.stringify(t[hl]))
t = await tt('2014-12-31'); kt('trước mọi QĐ → SAP_HIEU_LUC', t[hl].tinhTrang === 'SAP_HIEU_LUC', JSON.stringify(t[hl]))

await qdLoi('trùng (cơ quan, số, ngày ký) khác hoa/thường, khoảng trắng → lỗi',
  [hl, 'CONG_BO', ' sở xây dựng tỉnh quảng trị ', '1214/qđ-sxd', '2026-10-12', '2026-10-12', ctBac, 4, null, null, null, null, null, null, userId], /qlvt_bxq_trung_uq/)
await qdLoi('QĐ công bố thiếu loại bến → lỗi', [hl, 'CONG_BO', 'Sở XD', '1/QĐ', '2026-11-01', '2026-11-01', ctBac, null, null, null, null, null, null, null, userId], /qlvt_bxq_cb_chk/)
await loi('ngày hết hiệu lực không ghi căn cứ → lỗi', 'insert into qlvt_bx_qd ("benId","kieu","coQuanBanHanh","soQd","ngayKy","ngayHieuLuc","ngayHetHieuLuc","chuTheId","loaiBenQuyChuan","taoBoi") values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',
  [b2, 'CONG_BO', 'Sở XD', '2/QĐ', '2026-11-01', '2026-11-01', '2057-03-29', ctNam, 4, userId], /qlvt_bxq_het_chk/)
await qdLoi('TIEP_NHAN_BXH cho bến xe khách → lỗi', [b2, 'TIEP_NHAN_BXH', 'Sở XD', '3/QĐ', '2026-11-01', '2026-11-01', ctNam, 4, null, null, null, null, null, null, userId], /bến xe hàng/)
await qdLoi('QĐ công bố của Sở cho bến xe hàng → lỗi', [bh, 'CONG_BO', 'Sở XD', '4/QĐ', '2026-11-01', '2026-11-01', ctNam, 4, null, null, null, null, null, null, userId], /bến xe khách/)
await qdLoi('thay thế QĐ của bến khác → lỗi', [b2, 'CONG_BO', 'Sở XD', '5/QĐ', '2026-11-01', '2026-11-01', ctNam, 4, null, null, null, null, qdCu, null, userId], /cùng bến/)
await qdLoi('thay thế QĐ có hiệu lực MUỘN hơn → lỗi', [hl, 'CONG_BO_LAI', 'Sở XD', '5b/QĐ', '2020-01-01', '2020-01-01', ctBac, 4, null, null, null, null, qd1214, null, userId], /không muộn hơn/)
await loi('ngày hiệu lực trước ngày ký → lỗi', 'insert into qlvt_bx_qd ("benId","kieu","coQuanBanHanh","soQd","ngayKy","ngayHieuLuc","taoBoi") values ($1,$2,$3,$4,$5,$6,$7)',
  [b2, 'TAM_NGUNG', 'Sở XD', '6/QĐ', '2026-11-01', '2026-10-01', userId], /qlvt_bxq_ngay_chk/)
await loi('đổi QĐ bị thay thế bằng UPDATE → lỗi (chống vòng)', 'update qlvt_bx_qd set "thayTheQdId"=$2 where id=$1', [qdCu, qd1214], /Không sửa cột thayTheQdId/)
await loi('đổi bến của QĐ → lỗi (bất biến)', 'update qlvt_bx_qd set "benId"=$2 where id=$1', [qd1214, b2], /Không sửa cột benId/)
await loi('dời hiệu lực QĐ cũ qua sau QĐ đã thay nó → lỗi', 'update qlvt_bx_qd set "ngayHieuLuc"=$2 where id=$1', [qdCu, '2027-01-01'], /muộn hơn QĐ đã thay/)
await loi('HUY_BO không trỏ QĐ bị huỷ → lỗi', 'insert into qlvt_bx_qd ("benId","kieu","coQuanBanHanh","soQd","ngayKy","ngayHieuLuc","taoBoi") values ($1,$2,$3,$4,$5,$6,$7)',
  [hl, 'HUY_BO', 'Sở XD', '6b/QĐ', '2026-11-01', '2026-11-01', userId], /qlvt_bxq_huybo_chk/)

// Tạm ngừng tương lai
const qdTn = await qd(hl, 'TAM_NGUNG', '7/QĐ-SXD', '2026-12-10', '2027-03-15')
t = await tt('2026-12-12'); kt('tạm ngừng chưa tới ngày → vẫn DANG_KHAI_THAC, có QĐ sắp tới', t[hl].tinhTrang === 'DANG_KHAI_THAC' && id(t[hl].qdSapToiId) === id(qdTn), JSON.stringify(t[hl]))
t = await tt('2027-03-15'); kt('tới ngày tạm ngừng → TAM_NGUNG', t[hl].tinhTrang === 'TAM_NGUNG' && id(t[hl].qdId) === id(qdTn))
// Công bố lại KHÔNG trỏ QĐ tạm ngừng → CAN_XEM; có trỏ → DANG_KHAI_THAC (Codex #5)
const cbl1 = await qd(hl, 'CONG_BO_LAI', '8a/QĐ-SXD', '2027-05-20', '2027-06-01', ctBac, 4)
t = await tt('2027-06-02'); kt('công bố lại không thay tạm ngừng → CAN_XEM', t[hl].tinhTrang === 'CAN_XEM', JSON.stringify(t[hl]))
await q('update qlvt_bx_qd set "daHuy"=true, "lyDoHuy"=$2 where id=$1', [cbl1, 'Nhập thử'])
const cbl2 = await qd(hl, 'CONG_BO_LAI', '8b/QĐ-SXD', '2027-05-20', '2027-06-01', ctBac, 4, qdTn)
t = await tt('2027-06-02'); kt('công bố lại thay tạm ngừng → DANG_KHAI_THAC', t[hl].tinhTrang === 'DANG_KHAI_THAC' && id(t[hl].qdId) === id(cbl2), JSON.stringify(t[hl]))
// Huỷ (nhập sai) → không tính
for (const x of [cbl2, qdTn]) await q('update qlvt_bx_qd set "daHuy"=true, "lyDoHuy"=$2 where id=$1', [x, 'Nhập thử'])
t = await tt('2027-03-15'); kt('QĐ đã huỷ (nhập sai) không tính', t[hl].tinhTrang === 'DANG_KHAI_THAC' && id(t[hl].qdId) === id(qd1214))
await loi('huỷ không ghi lý do → lỗi', 'update qlvt_bx_qd set "daHuy"=true where id=$1', [qd1214], /qlvt_bxq_huy_chk/)
// Văn bản HUY_BO (Codex #4)
const qdHb = await qd(hl, 'HUY_BO', '9a/QĐ-SXD', '2026-11-25', '2026-12-01', null, null, qd1214)
t = await tt('2026-12-09'); kt('có văn bản HUY_BO → CAN_XEM', t[hl].tinhTrang === 'CAN_XEM' && id(t[hl].qdId) === id(qdHb), JSON.stringify(t[hl]))
await q('update qlvt_bx_qd set "daHuy"=true, "lyDoHuy"=$2 where id=$1', [qdHb, 'Nhập thử'])
t = await tt('2026-12-09'); kt('huỷ dòng HUY_BO → về lại QĐ 1214', t[hl].tinhTrang === 'DANG_KHAI_THAC' && id(t[hl].qdId) === id(qd1214))

// Xung đột: 2 QĐ cùng ngày hiệu lực, KHÁC ngày ký, khác kiểu → vẫn XUNG_DOT (không phân xử theo ngày ký; Codex #1, #2)
await qd(b2, 'CONG_BO', '8/QĐ', '2026-11-01', '2026-11-01', ctNam, 5)
await qd(b2, 'CHAM_DUT', '9/QĐ', '2026-10-20', '2026-11-01')
t = await tt('2026-12-09'); kt('2 QĐ cùng ngày hiệu lực khác ngày ký → XUNG_DOT, không chọn QĐ', t[b2].tinhTrang === 'XUNG_DOT' && t[b2].qdId === null, JSON.stringify(t[b2]))

// Bến hàng tự công bố, văn bản ghi ngày hết (Codex #14)
await q('insert into qlvt_bx_qd ("benId","kieu","coQuanBanHanh","soQd","ngayKy","ngayHieuLuc","ngayHetHieuLuc","canCuHetHieuLuc","chuTheId","loaiBenQuyChuan","ngayTiepNhan","taoBoi") values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)',
  [bh, 'TIEP_NHAN_BXH', 'Đơn vị KD bến (GIẢ)', '10/VB', '2026-11-01', '2026-11-01', '2030-01-01', 'Thời hạn thuê đất ghi trên văn bản', ctNam, 6, '2026-11-05', userId])
t = await tt('2029-12-31'); kt('bến hàng tự công bố → DA_TU_CONG_BO', t[bh].tinhTrang === 'DA_TU_CONG_BO', JSON.stringify(t[bh]))
t = await tt('2030-01-02'); kt('qua ngày hết ghi trên văn bản → HET_HIEU_LUC_GHI_TREN_QD', t[bh].tinhTrang === 'HET_HIEU_LUC_GHI_TREN_QD')

// 6. Gợi ý loại
const gy = async (...v) => (await q('select qlvt_bx_goi_y_loai($1,$2,$3,$4,$5,$6,$7) l', ['QCVN45_2024', ...v])).rows[0].l
kt('gợi ý Hoàn Lão (QĐ 1214 + biên bản) = 4', await gy(10839.7, 4200, 1552, 127.8, 20, 20) === 4)
kt('gợi ý mẫu Thanh Hóa = 4', await gy(6217, 500, 400, 100, 20, 20) === 4)
kt('gợi ý đủ loại 1 = 1', await gy(20000, 6000, 3000, 600, 60, 120) === 1)
kt('dưới loại 6 → NULL', await gy(400, 80, 20, 30, 6, 10) === null)
kt('thiếu số đo → NULL', await gy(10839.7, 4200, null, 127.8, 20, 20) === null)
kt('quy chuẩn không tồn tại → NULL', (await q('select qlvt_bx_goi_y_loai($1,1,1,1,1,1,1) l', ['QCVN_KHONG_CO'])).rows[0].l === null)

// 7. Biên bản + tiêu chí + nhóm
const bbSql = 'insert into qlvt_bx_bien_ban ("benId","quyChuan","ngayKiemTra","qdThanhLapDoan","ngayQdThanhLap","loaiDeNghi","ketLuanLoai","qdId","taoBoi") values ($1,$2,$3,$4,$5,$6,$7,$8,$9)'
const bb = await ins(bbSql, [hl, 'QCVN45_2024', '2026-10-09', '1186/QĐ-SXD', '2026-10-06', 4, 4, qd1214, userId])
await loi('biên bản trỏ QĐ của bến khác → lỗi (FK tổng hợp)', bbSql, [b2, 'QCVN45_2024', '2026-10-09', null, null, null, null, qd1214, userId], /fkey/)
await q('insert into qlvt_bx_bb_tieu_chi ("bienBanId","quyChuan","maTieuChi","mucGhiTrenBb","thucTeSo") values ($1,$2,9,null,8.7)', [bb, 'QCVN45_2024'])
await q('insert into qlvt_bx_bb_tieu_chi ("bienBanId","quyChuan","maTieuChi","thucTeChu","danhGia") values ($1,$2,17,$3,$4)', [bb, 'QCVN45_2024', 'Đang triển khai thực hiện', 'DANG_THUC_HIEN'])
await loi('tiêu chí của quy chuẩn khác → lỗi', 'insert into qlvt_bx_bb_tieu_chi ("bienBanId","quyChuan","maTieuChi") values ($1,$2,1)', [bb, 'QCVN_KHAC'], /fkey/)
await loi('tiêu chí trùng trong biên bản → lỗi', 'insert into qlvt_bx_bb_tieu_chi ("bienBanId","quyChuan","maTieuChi") values ($1,$2,9)', [bb, 'QCVN45_2024'], /pkey/)
await loi('đổi quy chuẩn của biên bản đã có tiêu chí → lỗi', 'update qlvt_bx_bien_ban set "quyChuan"=$2 where id=$1', [bb, 'QCVN_KHAC'], /Không sửa cột quyChuan/)
await q('insert into qlvt_bx_bb_nhom ("bienBanId","stt","ten","nhanXet") values ($1,1,$2,$3)', [bb, 'Khu vực bán vé', 'Đạt yêu cầu'])
await loi('ngày QĐ thành lập đoàn sau ngày kiểm tra → lỗi', 'insert into qlvt_bx_bien_ban ("benId","quyChuan","ngayKiemTra","ngayQdThanhLap","taoBoi") values ($1,$2,$3,$4,$5)', [hl, 'QCVN45_2024', '2026-10-09', '2026-10-10', userId], /qlvt_bxbb_ngay_chk/)

// 8. Cam kết
const ckSql = 'insert into qlvt_bx_cam_ket ("benId","bienBanId","noiDung","soVanBan","ngayVanBan","hanChot","canCuHan","taoBoi") values ($1,$2,$3,$4,$5,$6,$7,$8)'
await q(ckSql, [hl, bb, 'Hoàn thành lắp đặt trạm sạc điện', '197/CV-TTBX', '2026-10-08', '2026-12-31', 'Văn bản cam kết 197/CV-TTBX; QCVN 45:2024 mục 3.1.2 (hạn 01/01/2027)', userId])
await loi('cam kết trỏ biên bản của bến khác → lỗi', ckSql, [b2, bb, 'Thử', null, null, '2026-12-31', 'x', userId], /fkey/)
await loi('hoàn thành không ghi minh chứng → lỗi', 'update qlvt_bx_cam_ket set "ngayHoanThanh"=$1 where "benId"=$2', ['2026-12-20', hl], /qlvt_bxck_xong_chk/)

// 9. Báo cáo tháng
const bcSql = 'insert into qlvt_bx_bc ("chuTheId","ky","phienBan","mau","ngayNhan","taoBoi") values ($1,$2,$3,$4,$5,$6)'
const bdSql = 'insert into qlvt_bx_bc_dong ("bcId","benId","mau","maChiTieu","giaTri") values ($1,$2,$3,$4,$5)'
const bc = await ins(bcSql, [ctBac, '2026-10-01', 1, 'TT36_PL16', '2026-11-15', userId])
await q(bdSql, [bc, hl, 'TT36_PL16', 'K_HANH_KHACH', 1234])
await q(bdSql, [bc, null, 'TT36_PL16', 'K_DON_VI', 42])
await loi('trùng chỉ tiêu cấp chủ thể (benId NULL) → lỗi', bdSql, [bc, null, 'TT36_PL16', 'K_DON_VI', 41], /qlvt_bxbd_uq/)
await loi('vừa tổng vừa từng bến cho 1 chỉ tiêu → lỗi', bdSql, [bc, null, 'TT36_PL16', 'K_HANH_KHACH', 1234], /cấp khác/)
await loi('chỉ tiêu bến hàng cho bến khách → lỗi', bdSql, [bc, hl, 'TT36_PL16', 'H_DON_VI', 1], /dành cho bến/)
await loi('bến không do chủ thể khai thác → lỗi', bdSql, [bc, b2, 'TT36_PL16', 'K_HANH_KHACH', 1], /không do chủ thể/)
await loi('chỉ tiêu không có trong mẫu → lỗi', bdSql, [bc, hl, 'TT36_PL16', 'K_KHONG_CO', 1], /không có trong mẫu/)
await loi('kỳ không phải ngày 1 → lỗi', bcSql, [ctBac, '2026-10-15', 1, 'TT36_PL16', '2026-11-15', userId], /qlvt_bxbc_ky_chk/)
await loi('trùng phiên bản báo cáo → lỗi', bcSql, [ctBac, '2026-10-01', 1, 'TT36_PL16', '2026-11-16', userId], /tuần tự/)
await loi('nhảy phiên bản (1 → 3) → lỗi', bcSql, [ctBac, '2026-10-01', 3, 'TT36_PL16', '2026-11-16', userId], /tuần tự/)
await q(bcSql, [ctBac, '2026-10-01', 2, 'TT36_PL16', '2026-11-18', userId])
kt('nộp lại = phiên bản 2', Number((await q('select max("phienBan") m from qlvt_bx_bc where "chuTheId"=$1 and ky=$2 and not "daHuy"', [ctBac, '2026-10-01'])).rows[0].m) === 2)
await loi('đổi kỳ báo cáo → lỗi (bất biến)', 'update qlvt_bx_bc set ky=$2 where id=$1', [bc, '2026-09-01'], /Không sửa cột ky/)
await loi('rút ngắn khai thác bỏ rơi dòng báo cáo → lỗi', 'update qlvt_bx_khai_thac set "denNgay"=$2 where id=$1', [ktHl, '2026-09-30'], /không còn khớp/)
await loi('huỷ khoảng khai thác đang có báo cáo → lỗi', 'update qlvt_bx_khai_thac set "daHuy"=true, "lyDoHuy"=$2 where id=$1', [ktHl, 'thử'], /không còn khớp/)

// 10. Nhật ký (Codex #17)
await q("select set_config('qlvt.nguoi_sua', $1, true)", [userId])
await q('update qlvt_bx_ben set "ghiChu"=$2 where id=$1', [hl, 'Thử nhật ký'])
const nk = (await q("select \"thaoTac\", cu is not null co_cu, \"nguoiSua\" from qlvt_bx_nhat_ky where bang='qlvt_bx_ben' order by id desc limit 1")).rows[0]
kt('sửa bến ghi nhật ký UPDATE có bản cũ + người sửa', nk?.thaoTac === 'UPDATE' && nk.co_cu && nk.nguoiSua === String(userId))
await q("select set_config('qlvt.nguoi_sua', '', true)")
kt('chèn QĐ cũng ghi nhật ký', Number((await q("select count(*) n from qlvt_bx_nhat_ky where bang='qlvt_bx_qd' and \"thaoTac\"='INSERT'")).rows[0].n) === 9)
await loi('sửa nhật ký → lỗi', 'update qlvt_bx_nhat_ky set bang=$1', ['x'], /chỉ được ghi thêm/)

// 11. Chặn xoá cứng, sửa danh mục
await loi('DELETE bến → lỗi (khoá mềm)', 'delete from qlvt_bx_ben where id=$1', [b2], /Không xoá cứng/)
await loi('DELETE QĐ → lỗi', 'delete from qlvt_bx_qd where id=$1', [qd1214], /Không xoá cứng/)
await loi('TRUNCATE báo cáo → lỗi', 'truncate qlvt_bx_bc_dong', [], /Không xoá cứng/)
await loi('sửa danh mục tiêu chí → lỗi', "update qlvt_bx_tieu_chi set muc4=1 where \"quyChuan\"='QCVN45_2024' and ma=1", [], /không sửa/)
await loi('xoá chỉ tiêu báo cáo → lỗi', "delete from qlvt_bx_chi_tieu where ma='K_DON_VI'", [], /không sửa/)
await loi('sửa mốc chuyển tiếp → lỗi', "update qlvt_bx_chuyen_tiep set \"hanChot\"='2028-01-01'", [], /không sửa/)
await q('savepoint x'); await q("set local qlvt.cho_phep_xoa_du_lieu = 'co'")
let xoaDuoc = true; try { await q('delete from qlvt_bx_bb_nhom where "bienBanId"=$1', [bb]) } catch { xoaDuoc = false }
await q('rollback to savepoint x'); kt('có cờ cho phép thì xoá được', xoaDuoc)
await q("set local qlvt.cho_phep_xoa_du_lieu = ''")

// 12. Bến đã huỷ không có trong tình trạng
await q('update qlvt_bx_ben set "daHuy"=true, "lyDoHuy"=$2 where id=$1', [b2, 'Trùng bến'])
t = await tt('2026-12-09'); kt('bến đã huỷ không trả về', !(b2 in t) && hl in t)

await q('commit')

// 13. Hoàn tác: có dữ liệu → từ chối; cờ xoá dòng KHÔNG đủ (Codex #20); cờ hoàn tác riêng → xoá hết
const hoanTac = async () => { try { await q(sql('067_qlvt_ben_xe_rollback.NHAP.sql')); return 'ok' } catch (e) { await q('rollback'); return e.message } }
kt('hoàn tác khi có dữ liệu, không cờ → từ chối', /pg_dump trước/.test(await hoanTac()))
await q("set qlvt.cho_phep_xoa_du_lieu = 'co'")
kt('chỉ có cờ xoá dòng (không phải cờ hoàn tác) → vẫn từ chối', /pg_dump trước/.test(await hoanTac()))
await q('reset qlvt.cho_phep_xoa_du_lieu')
kt('sau khi từ chối: bảng còn nguyên', await conBang() === 15)
await q("set qlvt.cho_phep_hoan_tac_067 = 'co'")
kt('hoàn tác có cờ hoàn tác → chạy xong', (await hoanTac()) === 'ok')
await q('reset qlvt.cho_phep_hoan_tac_067')
kt('→ 0 bảng qlvt_bx_*', await conBang() === 0)
kt('→ không còn hàm qlvt_bx_* / 067', await conHam() === 0)

// 14. Danh mục bổ sung ngoài bản nạp sẵn cũng là dữ liệu (Codex #19)
await q(sql('067_qlvt_ben_xe.NHAP.sql'))
await q("insert into qlvt_bx_tieu_chi (\"quyChuan\",ma,ten,\"yeuCau\",\"canCu\") values ('QCVN_THU',1,'Thử','Có','GIẢ')")
kt('có tiêu chí bổ sung, không cờ → hoàn tác từ chối', /pg_dump trước/.test(await hoanTac()))
await q("set qlvt.cho_phep_hoan_tac_067 = 'co'"); await hoanTac(); await q('reset qlvt.cho_phep_hoan_tac_067')
kt('→ có cờ thì xoá hết', await conBang() === 0 && await conHam() === 0)

// 15. Cài lại sạch rồi hoàn tác khi rỗng (không cần cờ)
await q(sql('067_qlvt_ben_xe.NHAP.sql'))
kt('cài lại + hoàn tác khi rỗng không cần cờ', (await hoanTac()) === 'ok' && await conBang() === 0 && await conHam() === 0)

await c.end()
console.log(`\n${dat} PASS, ${truot} FAIL`)
process.exit(truot ? 1 : 0)
