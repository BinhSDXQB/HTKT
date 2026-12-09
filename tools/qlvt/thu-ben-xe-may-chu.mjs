// QV-10: thử lớp máy chủ bến xe (lib/qlvt/ben-xe-may-chu.ts) trên BẢN SAO ql_htkt_thu051 — quyền, luồng chủ thể → bến
// (kèm mã + khai thác) → QĐ → tình trạng → biên bản → cam kết → báo cáo → huỷ, và chặn bản ghi chéo bến. Áp nháp 067
// trước, hoàn tác sau (cờ hoàn tác riêng). Dữ liệu mẫu: Hoàn Lão theo QĐ 1214/QĐ-SXD (văn bản công vụ); QĐ "cũ" là GIẢ.
// Không in chuỗi kết nối. Không nằm trong `npm test` (cần CSDL). Chạy: cd app && node ../tools/qlvt/thu-ben-xe-may-chu.mjs
import { registerHooks, createRequire } from 'node:module'
import { existsSync, statSync, readFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { join, dirname } from 'node:path'

const GOC = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const APP = join(GOC, 'app')
const BAN_SAO = 'ql_htkt_thu051'

const env = readFileSync(join(APP, '.env'), 'utf8')
const lay = (k) => { const m = env.match(new RegExp('^' + k + '\\s*=\\s*"?([^"\\r\\n]+)"?', 'm')); return m ? m[1] : null }
const u = new URL(lay('DIRECT_DATABASE_URL') || lay('DATABASE_URL')); u.pathname = '/' + BAN_SAO; u.search = ''
if (!['localhost', '127.0.0.1', '[::1]', '::1'].includes(u.hostname)) throw new Error('Máy chủ CSDL không phải localhost — dừng')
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
const MIG = readFileSync(join(GOC, 'docs/database/nhap/067_qlvt_ben_xe.NHAP.sql'), 'utf8')
const RB = readFileSync(join(GOC, 'docs/database/nhap/067_qlvt_ben_xe_rollback.NHAP.sql'), 'utf8')
if (Number((await c.query("select count(*) n from pg_tables where tablename like 'qlvt_bx_%'")).rows[0].n) !== 0) throw new Error('Bản sao đã có bảng qlvt_bx_* — dọn trước')

let dat = 0, truot = 0
const ok = (ten, dk, ct = '') => { if (dk) { dat++; console.log('PASS ' + ten) } else { truot++; console.log('FAIL ' + ten + (ct ? ' — ' + ct : '')) } }
async function phaiLoi(ten, p, status, mau) {
  try { await p; ok(ten + ' (phải lỗi, lại chạy được)', false) } catch (e) {
    const dung = (status === undefined || e.status === status) && (!mau || String(e.message).includes(mau))
    ok(ten + (dung ? '' : ` [lỗi khác: ${e.status} ${e.message}]`), dung)
  }
}

const v = await import(pathToFileURL(join(APP, 'lib/qlvt/ben-xe.ts')).href)
const m = await import(pathToFileURL(join(APP, 'lib/qlvt/ben-xe-may-chu.ts')).href)
const { db } = await import(pathToFileURL(join(APP, 'lib/db.ts')).href)
if ((await db.$queryRaw`select current_database() d`)[0].d !== BAN_SAO) throw new Error('lib/db không trỏ bản sao')
const hop = (r) => { if (!r.ok) throw new Error('dữ liệu thử sai: ' + r.loi.join('; ')); return r.v }

try {
  ok('chưa cài → daCai067 = false', !(await m.daCai067()))
  await c.query(MIG)
  ok('daCai067 = true sau khi áp nháp', await m.daCai067())

  const tcVt = (await c.query(`select id from to_chuc where ma = 'PHONG_QL_VT'`)).rows[0]?.id
  const tcKc = (await c.query(`select id from to_chuc where ma = 'PHONG_QLKCHT'`)).rows[0]?.id
  const tcHt = (await c.query(`select id from to_chuc where ma = 'PHONG_HTKT'`)).rows[0]?.id
  const ids = (await c.query(`select id from users where "isActive" order by id limit 2`)).rows.map((r) => r.id)
  if (!tcVt || !tcKc || !tcHt || ids.length < 2) throw new Error('Bản sao thiếu phòng hoặc người dùng')
  const nguoi = (id, o = {}) => ({ id, email: 'x', name: 'x', phone: null, isActive: true, lastLoginAt: null, createdAt: new Date(),
    wardId: null, toChucId: tcVt, departmentCode: null, isDepartmentLeader: false, permissions: [],
    role: { id: 'r', name: 'user', displayName: 'u', description: null, isSystem: false }, ...o })
  const canBo = nguoi(ids[0])
  const quanTri = nguoi(ids[1], { toChucId: null, role: { id: 'r', name: 'admin', displayName: 'a', description: null, isSystem: true } })
  const kcht = nguoi(ids[0], { toChucId: tcKc })
  const htkt = nguoi(ids[0], { toChucId: tcHt })
  const xa = nguoi(ids[0], { wardId: 'w1' })
  const khoa = nguoi(ids[0], { isActive: false })
  const lanhDaoSo = nguoi(ids[0], { toChucId: null, departmentCode: 'LANH_DAO_SO' })

  // Quyền
  ok('cán bộ QLVT: xem + ghi', (await m.coTheXemBenXe(canBo)) && (await m.coTheGhiBenXe(canBo)))
  ok('quản trị: ghi', await m.coTheGhiBenXe(quanTri))
  ok('Phòng QLKCHT: xem, KHÔNG ghi', (await m.coTheXemBenXe(kcht)) && !(await m.coTheGhiBenXe(kcht)))
  ok('phòng khác (HTKT): không xem, không ghi', !(await m.coTheXemBenXe(htkt)) && !(await m.coTheGhiBenXe(htkt)))
  ok('tài khoản xã / bị khoá: không ghi', !(await m.coTheGhiBenXe(xa)) && !(await m.coTheGhiBenXe(khoa)))
  ok('tài khoản xã gắn kèm Phòng QLVT: KHÔNG xem (Codex API #7)', !(await m.coTheXemBenXe(xa)))
  ok('lãnh đạo Sở: xem, không ghi', (await m.coTheXemBenXe(lanhDaoSo)) && !(await m.coTheGhiBenXe(lanhDaoSo)))

  // Chủ thể
  const ttChua = await m.dsTrungTamChuaCo()
  ok('2 trung tâm bến xe chưa có trong danh sách chủ thể', ttChua.length === 2)
  const ttBac = (await c.query(`select id from to_chuc where ma = 'TT_BEN_XE_BAC'`)).rows[0].id
  const { id: ctBac } = await m.taoChuThe(canBo, hop(v.kiemChuThe({ toChucId: ttBac })))
  await phaiLoi('chọn phòng ban làm đơn vị khai thác → chặn (Codex #12)', m.taoChuThe(canBo, hop(v.kiemChuThe({ toChucId: tcVt }))), 422)
  await phaiLoi('thêm trùng trung tâm', m.taoChuThe(canBo, hop(v.kiemChuThe({ toChucId: ttBac }))), 409, 'đã có')
  const { id: ctDn } = await m.taoChuThe(canBo, hop(v.kiemChuThe({ ten: 'Công ty thử bến hàng (GIẢ)', mst: '0000000001' })))
  ok('danh sách chủ thể: trung tâm có tên từ to_chuc', (await m.dsChuThe()).some((x) => x.id === ctBac && x.laTrungTam && /phía Bắc/.test(x.ten)))

  // Bến kèm mã + khai thác (một giao dịch)
  const xaHl = (await c.query(`select id from administrative_units where name ilike '%Hoàn Lão%' limit 1`)).rows[0]?.id ?? null
  const { id: hl } = await m.taoBen(canBo, hop(v.kiemBen({ loaiBen: 'KHACH', ten: 'Bến xe Hoàn Lão', diaChiGoc: 'Số 108, đường Hùng Vương', xaId: xaHl,
    ma: { ma: '14', tuNgay: '2015-01-01', nguon: 'QĐ 1214/QĐ-SXD' }, khaiThac: { chuTheId: ctBac, tuNgay: '2015-01-01', nguon: 'Biểu 09 (GIẢ ngày)' } })))
  const { id: b2 } = await m.taoBen(canBo, hop(v.kiemBen({ loaiBen: 'KHACH', ten: 'Bến thử 2' })))
  const { id: bh } = await m.taoBen(canBo, hop(v.kiemBen({ loaiBen: 'HANG', ten: 'Bến xe hàng thử', khaiThac: { chuTheId: ctDn, tuNgay: '2026-01-01', nguon: 'GIẢ' } })))
  await phaiLoi('tạo bến với mã đang thuộc bến khác → hoàn tác cả bến', m.taoBen(canBo, hop(v.kiemBen({ loaiBen: 'KHACH', ten: 'Bến trùng mã', ma: { ma: '14', tuNgay: '2026-01-01', nguon: 'x' } }))), 409, 'đã thuộc bến khác')
  ok('… và bến "Bến trùng mã" không còn trong CSDL', (await c.query(`select count(*)::int n from qlvt_bx_ben where ten = 'Bến trùng mã'`)).rows[0].n === 0)
  await phaiLoi('xã không có trong danh mục', m.taoBen(canBo, hop(v.kiemBen({ loaiBen: 'KHACH', ten: 'Bến X', xaId: 'khong-co' }))), 422)

  // Tình trạng + QĐ
  let ds = await m.dsBen('2026-12-09')
  ok('danh sách: Hoàn Lão mã 14, đơn vị khai thác, CHUA_CO_DU_LIEU_QD', ds.find((b) => b.id === hl)?.ma === '14' && /phía Bắc/.test(ds.find((b) => b.id === hl)?.donViKhaiThac ?? '') && ds.find((b) => b.id === hl)?.tinhTrang === 'CHUA_CO_DU_LIEU_QD')
  const qdVao = (o) => hop(v.kiemQd({ kieu: 'CONG_BO', coQuanBanHanh: 'Sở Xây dựng tỉnh Quảng Trị', soQd: '1214/QĐ-SXD', ngayKy: '2026-10-12', ngayHieuLuc: '2026-10-12',
    chuTheId: ctBac, loaiBenQuyChuan: 4, dienTichTong: '10.839,7', dtBaiDoCho: 4200, dtBaiDoKhac: 1552, dtPhongCho: 127.8, kenhTiepNhan: 'GIAY', ...o }, 'KHACH'))
  const { id: qdCu } = await m.taoQd(canBo, hl, qdVao({ coQuanBanHanh: 'Sở GTVT Quảng Bình (GIẢ)', soQd: '999/QĐ-SGTVT', ngayKy: '2015-03-01', ngayHieuLuc: '2015-03-01', dienTichTong: null, dtBaiDoCho: null, dtBaiDoKhac: null, dtPhongCho: null }))
  const { id: qd1214 } = await m.taoQd(canBo, hl, qdVao({ thayTheQdId: qdCu, tenDonViTrongQd: 'Trung tâm Dịch vụ và Quản lý Bến xe khách phía Bắc' }))
  ds = await m.dsBen('2026-12-09')
  const dHl = ds.find((b) => b.id === hl)
  ok('sau QĐ 1214: DANG_KHAI_THAC, QĐ căn cứ 1214, loại 4', dHl?.tinhTrang === 'DANG_KHAI_THAC' && dHl.qdId === qd1214 && dHl.soQd === '1214/QĐ-SXD' && dHl.loaiQuyChuan === 4)
  await phaiLoi('QĐ trùng số/cơ quan/ngày ký', m.taoQd(canBo, hl, qdVao({})), 409, 'Đã có văn bản')
  await phaiLoi('thay thế QĐ của bến khác', m.taoQd(canBo, b2, qdVao({ soQd: '5/QĐ (GIẢ)', thayTheQdId: qdCu })), 409, 'cùng bến')
  await phaiLoi('QĐ cho bến đã huỷ/không có', m.taoQd(canBo, '999999', qdVao({ soQd: '6/QĐ (GIẢ)' })), 404)
  const { id: qdTn } = await m.taoQd(canBo, hl, hop(v.kiemQd({ kieu: 'TAM_NGUNG', coQuanBanHanh: 'Sở XD (GIẢ)', soQd: '7/QĐ (GIẢ)', ngayKy: '2026-12-10', ngayHieuLuc: '2027-03-15' }, 'KHACH')))
  ok('QĐ tạm ngừng tương lai → ngaySapToi', (await m.dsBen('2026-12-12')).find((b) => b.id === hl)?.ngaySapToi === '2027-03-15')
  await m.taoQd(canBo, bh, hop(v.kiemQd({ kieu: 'TIEP_NHAN_BXH', coQuanBanHanh: 'Công ty thử (GIẢ)', soQd: '10/VB (GIẢ)', ngayKy: '2026-11-01', ngayHieuLuc: '2026-11-01', chuTheId: ctDn, loaiBenQuyChuan: 6, ngayTiepNhan: '2026-11-05' }, 'HANG')))
  ok('bến hàng → DA_TU_CONG_BO', (await m.dsBen('2026-12-09')).find((b) => b.id === bh)?.tinhTrang === 'DA_TU_CONG_BO')

  // Biên bản + gợi ý loại
  const bbVao = hop(v.kiemBienBan({ quyChuan: 'QCVN45_2024', ngayKiemTra: '2026-10-09', qdThanhLapDoan: '1186/QĐ-SXD', ngayQdThanhLap: '2026-10-06', loaiDeNghi: 4, ketLuanLoai: 4, qdId: qd1214,
    tieuChi: [{ maTieuChi: 1, thucTeSo: '10.839,7' }, { maTieuChi: 2, thucTeSo: 4200 }, { maTieuChi: 3, thucTeSo: 1552 }, { maTieuChi: 4, thucTeSo: 127.8 },
      { maTieuChi: 5, thucTeSo: 20 }, { maTieuChi: 6, thucTeSo: 20 }, { maTieuChi: 17, thucTeChu: 'Đang triển khai thực hiện', danhGia: 'DANG_THUC_HIEN' }],
    nhom: [{ ten: 'Khu vực bán vé', nhanXet: 'Đạt yêu cầu' }] }))
  const { id: bb } = await m.taoBienBan(canBo, hl, bbVao)
  await phaiLoi('biên bản trỏ QĐ của bến khác → hoàn tác', m.taoBienBan(canBo, b2, { ...bbVao, tieuChi: [], nhom: [] }), 409)
  await phaiLoi('biên bản có tiêu chí quy chuẩn lạ → hoàn tác cả biên bản', m.taoBienBan(canBo, hl, { ...bbVao, quyChuan: 'QCVN_KHONG_CO', qdId: null }), 409)
  ok('… chỉ còn 1 biên bản của Hoàn Lão', (await c.query(`select count(*)::int n from qlvt_bx_bien_ban where "benId" = $1`, [hl])).rows[0].n === 1)

  // Cam kết
  const { id: ck } = await m.taoCamKet(canBo, hl, hop(v.kiemCamKet({ bienBanId: bb, noiDung: 'Hoàn thành lắp đặt trạm sạc điện', soVanBan: '197/CV-TTBX', ngayVanBan: '2026-10-08', hanChot: '2026-12-31', canCuHan: '197/CV-TTBX; QCVN 45:2024 mục 3.1.2' })))
  await phaiLoi('cam kết gắn biên bản bến khác', m.taoCamKet(canBo, b2, hop(v.kiemCamKet({ bienBanId: bb, noiDung: 'Thử', hanChot: '2026-12-31', canCuHan: 'x' }))), 409)
  await phaiLoi('ghi hoàn thành cam kết từ trang bến khác', m.hoanThanhCamKet(canBo, b2, hop(v.kiemHoanThanh({ id: ck, ngayHoanThanh: '2026-12-20', minhChung: 'Biên bản nghiệm thu (GIẢ)' }))), 409)

  // Chi tiết
  let ct = await m.chiTietBen(hl, '2026-12-09')
  ok('chi tiết: 3 QĐ, QĐ cũ ghi "bị thay bởi 1214"', ct.qd.length === 3 && ct.qd.find((q) => q.id === qdCu)?.biThayBoi === '1214/QĐ-SXD')
  ok('chi tiết: biên bản gợi ý loại 4, 7 tiêu chí, 1 nhóm', ct.bienBan[0]?.goiYLoai === 4 && ct.bienBan[0].tieuChi.length === 7 && ct.bienBan[0].nhom.length === 1)
  ok('chi tiết: cam kết SAP_HAN (hôm nay so với 31/12/2026) hoặc QUA_HAN', ['SAP_HAN', 'QUA_HAN', 'CON_HAN'].includes(ct.camKet[0]?.trangThai))
  ok('chi tiết: mốc chuyển tiếp áp dụng (QĐ cũ ký 2015) gồm trạm sạc', ct.chuyenTiep?.some((x) => x.ma === 'TRAM_SAC' && x.hanChot === '2027-01-01'))
  ok('chi tiết: không trả đường dẫn tệp gốc', ct.qd.every((q) => !('tepGoc' in q)))
  ok('chi tiết bến 2 (chưa QĐ): chuyenTiep = null (chưa đủ dữ liệu)', (await m.chiTietBen(b2)).chuyenTiep === null)
  await m.hoanThanhCamKet(canBo, hl, hop(v.kiemHoanThanh({ id: ck, ngayHoanThanh: '2026-12-20', minhChung: 'Biên bản nghiệm thu (GIẢ)' })))
  ok('hoàn thành cam kết → XONG', (await m.chiTietBen(hl)).camKet[0].trangThai === 'XONG')
  await phaiLoi('hoàn thành lần hai', m.hoanThanhCamKet(canBo, hl, hop(v.kiemHoanThanh({ id: ck, ngayHoanThanh: '2026-12-21', minhChung: 'x x x' }))), 409)

  // Báo cáo tháng
  ok('bến của chủ thể trong kỳ 10/2026 = Hoàn Lão', (await m.benCuaChuThe(ctBac, '2026-10-01')).map((b) => b.id).join() === hl)
  const bcVao = (o = {}) => hop(v.kiemBaoCao({ chuTheId: ctBac, ky: '2026-10', ngayNhan: '2026-11-15', dong: [{ benId: hl, maChiTieu: 'K_HANH_KHACH', giaTri: 1234 }, { benId: null, maChiTieu: 'K_DON_VI', giaTri: 42 }], ...o }))
  const r1 = await m.taoBaoCao(canBo, bcVao())
  const r2 = await m.taoBaoCao(canBo, bcVao({ ngayNhan: '2026-11-18', dong: [{ benId: hl, maChiTieu: 'K_HANH_KHACH', giaTri: 1300 }] }))
  ok('báo cáo: phiên bản 1 rồi 2', r1.phienBan === 1 && r2.phienBan === 2)
  await phaiLoi('báo cáo có bến không do đơn vị khai thác → hoàn tác cả báo cáo', m.taoBaoCao(canBo, bcVao({ dong: [{ benId: b2, maChiTieu: 'K_HANH_KHACH', giaTri: 1 }] })), 409, 'không do chủ thể')
  await phaiLoi('chỉ tiêu bến hàng cho bến khách', m.taoBaoCao(canBo, bcVao({ dong: [{ benId: hl, maChiTieu: 'H_DON_VI', giaTri: 1 }] })), 409)
  ok('… chỉ còn 2 phiên bản', (await c.query(`select count(*)::int n from qlvt_bx_bc where "chuTheId" = $1`, [ctBac])).rows[0].n === 2)
  let dsBc = await m.dsBaoCao()
  ok('danh sách báo cáo: v2 là bản đang dùng', dsBc.find((b) => b.id === r2.id)?.laMoiNhat && !dsBc.find((b) => b.id === r1.id)?.laMoiNhat)
  ct = await m.chiTietBen(hl, '2026-12-09')
  ok('chi tiết bến: số liệu lấy phiên bản 2 (1300)', ct.baoCao.length === 1 && ct.baoCao[0].giaTri === 1300 && ct.baoCao[0].phienBan === 2)
  await phaiLoi('kết thúc khai thác trước kỳ đã báo cáo → chặn', m.dongKhoang(canBo, hl, 'khai_thac', ct.khaiThac[0].id, '2026-09-30'), 409, 'không còn khớp')
  await m.huy(canBo, null, hop(v.kiemHuy({ bang: 'bc', id: r2.id, lyDo: 'Nhập nhầm số' })))
  dsBc = await m.dsBaoCao()
  ok('huỷ v2 → v1 thành bản đang dùng', dsBc.find((b) => b.id === r1.id)?.laMoiNhat === true)
  ok('… chi tiết bến lấy lại 1234', (await m.chiTietBen(hl, '2026-12-09')).baoCao[0]?.giaTri === 1234)

  // Hai người nộp cùng lúc (Codex API #4): cả hai thành công, phiên bản khác nhau
  const [p1, p2] = await Promise.all([m.taoBaoCao(canBo, bcVao({ ngayNhan: '2026-11-20' })), m.taoBaoCao(quanTri, bcVao({ ngayNhan: '2026-11-20' }))])
  ok(`nộp đồng thời: 2 phiên bản ${p1.phienBan}, ${p2.phienBan}`, p1.phienBan !== p2.phienBan && Math.min(p1.phienBan, p2.phienBan) === 3 && Math.max(p1.phienBan, p2.phienBan) === 4)
  await m.huy(canBo, null, hop(v.kiemHuy({ bang: 'bc', id: p1.id, lyDo: 'Thử đồng thời' })))
  await m.huy(canBo, null, hop(v.kiemHuy({ bang: 'bc', id: p2.id, lyDo: 'Thử đồng thời' })))

  // Huỷ đúng bến
  await phaiLoi('huỷ QĐ của bến khác qua trang bến 2', m.huy(canBo, b2, hop(v.kiemHuy({ bang: 'qd', id: qd1214, lyDo: 'thử chéo' }))), 409)
  await phaiLoi('huỷ báo cáo từ trang bến', m.huy(canBo, hl, hop(v.kiemHuy({ bang: 'bc', id: r1.id, lyDo: 'thử chéo' }))), 400)
  await phaiLoi('huỷ bến bằng id khác đường dẫn', m.huy(canBo, hl, hop(v.kiemHuy({ bang: 'ben', id: b2, lyDo: 'thử chéo' }))), 400)
  await m.huy(canBo, hl, hop(v.kiemHuy({ bang: 'qd', id: qdTn, lyDo: 'Nhập thử' })))
  ok('huỷ QĐ tạm ngừng → hết ngaySapToi', !(await m.dsBen('2026-12-12')).find((b) => b.id === hl)?.ngaySapToi)
  await m.suaBen(canBo, b2, { ten: 'Bến thử 2 (sửa)', diaChiGoc: null, xaId: null, ghiChu: 'x' })
  await m.huy(canBo, b2, hop(v.kiemHuy({ bang: 'ben', id: b2, lyDo: 'Trùng bến' })))
  ok('huỷ bến → biến khỏi danh sách, chi tiết = null', !(await m.dsBen()).some((b) => b.id === b2) && (await m.chiTietBen(b2)) === null)
  await phaiLoi('sửa bến đã huỷ', m.suaBen(canBo, b2, { ten: 'X X', diaChiGoc: null, xaId: null, ghiChu: null }), 404)

  // Nhật ký CSDL + audit
  const nk = (await c.query(`select count(*)::int n, count(*) filter (where "nguoiSua" = $1)::int co from qlvt_bx_nhat_ky`, [canBo.id])).rows[0]
  ok(`nhật ký CSDL: người sửa được ghi (${nk.co}/${nk.n}, phần còn lại là quản trị)`, nk.n > 20 && nk.co > 20)
  ok('audit_logs ghi thao tác bến xe', (await c.query(`select count(*)::int n from audit_logs where module = 'qlvt/ben-xe'`)).rows[0].n >= 10)
  ok('loaiCuaBen: khách / hàng / đã huỷ = null', (await m.loaiCuaBen(hl)) === 'KHACH' && (await m.loaiCuaBen(bh)) === 'HANG' && (await m.loaiCuaBen(b2)) === null)
} finally {
  await c.query(`delete from audit_logs where module = 'qlvt/ben-xe'`)
  await c.query(`set qlvt.cho_phep_hoan_tac_067 = 'co'`)
  await c.query(RB).catch(async (e) => { await c.query('ROLLBACK').catch(() => {}); console.log('Hoàn tác lỗi:', e.message) })
  await c.query('reset qlvt.cho_phep_hoan_tac_067')
  const con = (await c.query(`select (select count(*)::int from pg_tables where tablename like 'qlvt_bx_%') + (select count(*)::int from pg_proc where proname like 'qlvt_bx_%' or proname = 'qlvt_067_phien_ban') n`)).rows[0].n
  ok('hoàn tác, bản sao sạch (0 bảng, 0 hàm)', con === 0)
  await db.$disconnect()
  await c.end()
}
console.log(`\nKẾT QUẢ: ${dat} PASS, ${truot} FAIL`)
process.exit(truot ? 1 : 0)
