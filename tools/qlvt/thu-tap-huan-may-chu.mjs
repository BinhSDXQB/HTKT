// QV-02: thử lớp máy chủ tập huấn (lib/qlvt/tap-huan-may-chu.ts) trên BẢN SAO ql_htkt_thu051 — quyền, luồng đợt → lớp →
// học viên → kết quả → QĐ công nhận → cấp GCN → in → thu hồi, cấp số GCN đồng thời. Áp migration 060 nháp trước, hoàn tác
// sau. Không in chuỗi kết nối, không in họ tên/số định danh thật (chỉ dùng số giả). Không nằm trong `npm test` (cần CSDL).
// Chạy: cd app && node ../tools/qlvt/thu-tap-huan-may-chu.mjs
import { registerHooks, createRequire } from 'node:module'
import { existsSync, statSync, readFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { join, dirname } from 'node:path'
import { randomUUID } from 'node:crypto'

const GOC = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const APP = join(GOC, 'app')
const BAN_SAO = 'ql_htkt_thu051'

// 1) Trỏ CSDL vào bản sao TRƯỚC khi nạp lib/db (đọc .env, thay tên CSDL, kiểm lại).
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
const MIG = readFileSync(join(GOC, 'docs/database/nhap/060_tap_huan_lai_xe.NHAP.sql'), 'utf8')
const RB = readFileSync(join(GOC, 'docs/database/nhap/060_tap_huan_lai_xe_rollback.NHAP.sql'), 'utf8')

let dat = 0, truot = 0
const ok = (ten, dk) => { if (dk) { dat++; console.log('PASS ' + ten) } else { truot++; console.log('FAIL ' + ten) } }
async function phaiLoi(ten, p, status, mau) {
  try { await p; ok(ten + ' (phải lỗi, lại chạy được)', false) } catch (e) {
    const dung = (status === undefined || e.status === status) && (!mau || String(e.message).includes(mau))
    ok(ten + (dung ? '' : ` [lỗi khác: ${e.status} ${e.message}]`), dung)
  }
}

// Dọn dữ liệu thử (chỉ bản sao): tắt trigger trong giao dịch rồi xoá — cách của thu-060-ban-sao.mjs.
async function donSach() {
  await c.query('BEGIN'); await c.query('SET LOCAL session_replication_role = replica')
  for (const t of ['tap_huan_gcn', 'tap_huan_dinh_chinh', 'tap_huan_ket_qua', 'tap_huan_qd_cong_nhan', 'tap_huan_hoc_vien', 'tap_huan_don_vi_dang_ky', 'tap_huan_lop', 'tap_huan_dot', 'tap_huan_phu_trach']) await c.query(`delete from ${t}`)
  await c.query('COMMIT')
}
await c.query(RB).catch(async () => { await c.query('ROLLBACK').catch(() => {}); await donSach(); await c.query(RB) })
await c.query(MIG)

const m = await import(pathToFileURL(join(APP, 'lib/qlvt/tap-huan-may-chu.ts')).href)
const { db } = await import(pathToFileURL(join(APP, 'lib/db.ts')).href)
if ((await db.$queryRaw`select current_database() d`)[0].d !== BAN_SAO) throw new Error('lib/db không trỏ bản sao')

try {
  ok('daCai060 = true sau khi áp nháp v8', await m.daCai060())

  // Người dùng giả trên tài khoản có sẵn của bản sao (chỉ lấy id, không in tên).
  const tc = (await c.query(`select id from to_chuc where ma = 'PHONG_QL_VT'`)).rows[0]?.id
  const qlvt = (await c.query(`select id from users where "isActive" and "toChucId" = $1 order by id limit 2`, [tc])).rows.map((r) => r.id)
  const khac = (await c.query(`select id from users where "isActive" and id <> all($1) order by id limit 1`, [qlvt])).rows.map((r) => r.id)
  const ds = [...qlvt, ...khac]
  if (!tc || ds.length < 3) throw new Error('Bản sao thiếu Phòng QLVT (≥ 2 tài khoản) hoặc người dùng')
  const nguoi = (id, o = {}) => ({ id, email: 'x', name: 'x', phone: null, isActive: true, lastLoginAt: null, createdAt: new Date(),
    wardId: null, toChucId: tc, departmentCode: null, isDepartmentLeader: false, permissions: [],
    role: { id: 'r', name: 'user', displayName: 'u', description: null, isSystem: false }, ...o })
  const canBo = nguoi(ds[0])
  const truongPhong = nguoi(ds[1], { isDepartmentLeader: true })
  const quanTri = nguoi(ds[2], { toChucId: null, role: { id: 'r', name: 'admin', displayName: 'a', description: null, isSystem: true } })
  const xa = nguoi(ds[0], { wardId: 'w1' })
  const ngoai = nguoi(ds[0], { toChucId: null })
  const lanhDaoSo = nguoi(ds[0], { toChucId: null, departmentCode: 'LANH_DAO_SO' })

  // Quyền
  ok('cán bộ QLVT: ghi được', await m.coTheGhiTapHuan(canBo))
  ok('cán bộ QLVT: không công nhận', !(await m.coTheCongNhan(canBo)))
  ok('trưởng phòng QLVT: công nhận được', await m.coTheCongNhan(truongPhong))
  ok('quản trị: ghi, công nhận, phụ trách', (await m.coTheGhiTapHuan(quanTri)) && (await m.coTheCongNhan(quanTri)) && (await m.laPhuTrach(quanTri)))
  ok('tài khoản xã: không ghi', !(await m.coTheGhiTapHuan(xa)))
  ok('ngoài phòng: không xem, không ghi', !(await m.coTheXemTapHuan(ngoai)) && !(await m.coTheGhiTapHuan(ngoai)))
  ok('lãnh đạo Sở: xem được, không ghi', (await m.coTheXemTapHuan(lanhDaoSo)) && !(await m.coTheGhiTapHuan(lanhDaoSo)))
  ok('cán bộ chưa giao: không phụ trách', !(await m.laPhuTrach(canBo)))

  // Đợt 14–16/12/2026 (thứ Hai–thứ Tư)
  const dotVao = { ten: 'Đợt thử QV-02', ngayBatDau: '2026-12-14', ngayKetThuc: '2026-12-16', diaDiem: 'Cơ sở thử', hinhThuc: 'TRUC_TIEP',
    kinhPhiHocVien: null, soVbThongBao: null, ngayThongBao: null, soQdToChuc: null, ngayQdToChuc: null, donViPhoiHop: null,
    soVbDeNghi: null, ngayVbDeNghi: null, ngayBienBanTongKet: null, noiLuuHoSo: null, ghiChu: null }
  const { id: dot } = await m.taoDot(canBo, dotVao)
  ok('tạo đợt', !!dot)
  const { id: dot2 } = await m.taoDot(canBo, { ...dotVao, ten: 'Đợt thử khác' })
  const { id: lop } = await m.taoLop(canBo, dot, { ten: 'Lớp 1', chuyenNganh: 'CHUNG', tongGioHoc: 22, canBoTapHuan: ['GV thử'], thoiKhoaBieu: null })
  const hvVao = (i, o = {}) => ({ hoTen: `Người thử ${i}`, ngaySinh: '1990-01-01', diaChiThuongTru: 'Xã thử', soDinhDanh: `00000000000${i}`,
    lopId: lop, dangKyId: null, soGioDu: 22, ghiChu: null, ...o })
  const hv = []
  for (let i = 1; i <= 4; i++) hv.push((await m.taoHocVien(canBo, dot, hvVao(i, i === 4 ? { soGioDu: 20 } : {}))).id)
  await phaiLoi('trùng số định danh trong đợt', m.taoHocVien(canBo, dot, hvVao(1)), 409, 'Số định danh này đã có trong đợt')
  await phaiLoi('xếp lớp của đợt khác', m.taoHocVien(canBo, dot2, hvVao(5)), 409)

  const ct1 = await m.chiTietDot(dot, false)
  ok('chi tiết: che số định danh (4 số cuối)', ct1.hocVien.every((h) => h.soDinhDanh && !h.soDinhDanh.startsWith('0000000') && /\d{4}$/.test(h.soDinhDanh)))
  ok('chi tiết: người phụ trách thấy đủ', (await m.chiTietDot(dot, true)).hocVien.some((h) => h.soDinhDanh === '000000000001'))

  // Sửa học viên: sai đợt → 404; người không phụ trách giữ số định danh
  await phaiLoi('sửa học viên qua đợt khác', m.suaHocVien(canBo, dot2, hv[0], hvVao(1), true), 404)
  await m.suaHocVien(canBo, dot, hv[0], hvVao(1, { soDinhDanh: null, ghiChu: 'sửa' }), true)
  ok('sửa giữ số định danh', (await c.query(`select "soDinhDanh" s from tap_huan_hoc_vien where id = $1`, [hv[0]])).rows[0].s === '000000000001')

  // Kết quả
  await phaiLoi('học viên chưa đủ giờ không được kiểm tra', m.nhapKetQua(canBo, dot, { hocVienId: hv[3], ngayKiemTra: '2026-12-16', diem: 8, hinhThuc: 'GIAY_TU_LUAN' }), 409, 'chưa dự đủ')
  await phaiLoi('nhập kết quả qua đợt khác', m.nhapKetQua(canBo, dot2, { hocVienId: hv[0], ngayKiemTra: '2026-12-16', diem: 8, hinhThuc: 'GIAY_TU_LUAN' }), 404)
  const k1 = await m.nhapKetQua(canBo, dot, { hocVienId: hv[0], ngayKiemTra: '2026-12-16', diem: 8, hinhThuc: 'GIAY_TU_LUAN' })
  ok('nhập lần 1 (cán bộ)', k1.lan === 1)
  const k2 = await m.nhapKetQua(truongPhong, dot, { hocVienId: hv[1], ngayKiemTra: '2026-12-16', diem: 7, hinhThuc: 'GIAY_TU_LUAN' })
  const k3a = await m.nhapKetQua(canBo, dot, { hocVienId: hv[2], ngayKiemTra: '2026-12-16', diem: 4, hinhThuc: 'GIAY_TU_LUAN' })
  await phaiLoi('kiểm tra lại quá sớm (23/12 < 24/12)', m.nhapKetQua(canBo, dot, { hocVienId: hv[2], ngayKiemTra: '2026-12-23', diem: 6, hinhThuc: 'GIAY_TU_LUAN' }), 409, '2026-12-24')
  try {
    await m.nhapKetQua(canBo, dot, { hocVienId: hv[2], ngayKiemTra: '2026-12-24', diem: 6, hinhThuc: 'GIAY_TU_LUAN' })
    ok('thiếu lịch nghỉ, chưa xác nhận → phải hỏi lại', false)
  } catch (e) { ok('thiếu lịch nghỉ, chưa xác nhận → 409 CAN_XAC_NHAN_LICH_NGHI', e.status === 409 && e.ma === 'CAN_XAC_NHAN_LICH_NGHI') }
  ok('hỏi lại lịch nghỉ không để lại kết quả', (await c.query(`select count(*)::int n from tap_huan_ket_qua where "hocVienId" = $1`, [hv[2]])).rows[0].n === 1)
  const k3 = await m.nhapKetQua(canBo, dot, { hocVienId: hv[2], ngayKiemTra: '2026-12-24', diem: 6, hinhThuc: 'GIAY_TU_LUAN' }, true)
  ok('kiểm tra lại lần 2 đúng mốc 24/12', k3.lan === 2)
  await phaiLoi('lần 3 sau khi đã đạt (trigger)', m.nhapKetQua(canBo, dot, { hocVienId: hv[2], ngayKiemTra: '2026-12-25', diem: 9, hinhThuc: 'GIAY_TU_LUAN' }, true), 409, 'đã đạt')
  await phaiLoi('sửa kết quả không thay đổi', m.suaKetQua(canBo, dot, k1.id, { ngayKiemTra: '2026-12-16', diem: 8, hinhThuc: 'GIAY_TU_LUAN' }), 422)
  await phaiLoi('sửa lần 2 lùi ngày sớm hơn mốc', m.suaKetQua(canBo, dot, k3.id, { ngayKiemTra: '2026-12-23', diem: 6, hinhThuc: 'GIAY_TU_LUAN' }, true), 409, '2026-12-24')
  await m.suaKetQua(truongPhong, dot, k3.id, { ngayKiemTra: '2026-12-24', diem: 7, hinhThuc: 'GIAY_TU_LUAN' }, true)
  ok('sửa kết quả giữ người nhập ban đầu', (await c.query(`select "nhapBoiId" x from tap_huan_ket_qua where id = $1`, [k3.id])).rows[0].x === canBo.id)
  ok('sửa kết quả có ghi vết', (await c.query(`select count(*)::int n from audit_logs where action = 'TAP_HUAN_SUA_KET_QUA' and "targetId" = $1 and "userId" = $2`, [k3.id, truongPhong.id])).rows[0].n === 1)
  // Học viên đã có kết quả: không đổi lớp, không hạ giờ dự
  const { id: lopB } = await m.taoLop(canBo, dot, { ten: 'Lớp B', chuyenNganh: 'CHUNG', tongGioHoc: 22, canBoTapHuan: ['GV thử'], thoiKhoaBieu: null })
  await phaiLoi('đổi lớp sau khi có kết quả', m.suaHocVien(canBo, dot, hv[0], hvVao(1, { lopId: lopB }), true), 409, 'không đổi lớp')
  await phaiLoi('hạ giờ dự sau khi có kết quả', m.suaHocVien(canBo, dot, hv[0], hvVao(1, { soGioDu: 20 }), true), 409, 'số giờ dự')
  await phaiLoi('sửa kết quả qua đợt khác', m.suaKetQua(canBo, dot2, k1.id, { ngayKiemTra: '2026-12-16', diem: 9, hinhThuc: 'GIAY_TU_LUAN' }), 404)

  // QĐ công nhận
  const qdVao = (ids, so = '01/QĐ-SXD thử') => ({ soQd: so, ngayQd: '2026-12-28', nguoiKy: null, ketQuaIds: ids })
  await phaiLoi('trưởng phòng công nhận kết quả mình nhập', m.congNhan(truongPhong, dot, qdVao([k1.id, k2.id])), 403)
  await phaiLoi('công nhận lần không phải lần cuối', m.congNhan(truongPhong, dot, qdVao([k3a.id])), 409, 'lần kiểm tra cuối')
  await phaiLoi('công nhận kết quả đợt khác', m.congNhan(truongPhong, dot2, qdVao([k1.id])), 409, 'không thuộc đợt')
  const n0 = (await c.query(`select count(*)::int n from tap_huan_qd_cong_nhan`)).rows[0].n
  ok('công nhận bị từ chối không để lại QĐ (hoàn tác)', n0 === 0)
  await phaiLoi('trưởng phòng công nhận kết quả mình đã sửa', m.congNhan(truongPhong, dot, qdVao([k1.id, k3.id])), 403, 'đã nhập hoặc sửa')
  await m.congNhan(truongPhong, dot, qdVao([k1.id]))
  await m.congNhan(quanTri, dot, qdVao([k2.id, k3.id], '02/QĐ-SXD thử'))
  ok('2 QĐ công nhận, 3 kết quả gắn', (await c.query(`select count(*)::int n from tap_huan_ket_qua where "qdCongNhanId" is not null`)).rows[0].n === 3)
  await phaiLoi('công nhận lại kết quả đã công nhận', m.congNhan(quanTri, dot, qdVao([k1.id], '03/QĐ-SXD thử')), 409, 'đã được công nhận')
  await phaiLoi('trùng số QĐ', m.congNhan(quanTri, dot, qdVao([k3a.id], '01/QĐ-SXD thử')), 409)

  // GCN
  await phaiLoi('cấp GCN cho kết quả trượt', m.capGcn(quanTri, dot, { ngayCap: '2026-12-29', nguoiKy: null, ketQuaIds: [k3a.id] }), 409)
  const g1 = await m.capGcn(quanTri, dot, { ngayCap: '2026-12-29', nguoiKy: 'Thủ trưởng thử', ketQuaIds: [k1.id, k3.id] })
  ok('cấp 2 GCN số 0001, 0002/2026', JSON.stringify(g1.so) === JSON.stringify(['0001/2026/GCNTH-SXD', '0002/2026/GCNTH-SXD']))
  await phaiLoi('cấp GCN lần hai cho cùng kết quả', m.capGcn(quanTri, dot, { ngayCap: '2026-12-29', nguoiKy: null, ketQuaIds: [k1.id] }), 409, 'đã được cấp')
  const gt = (await c.query(`select to_char("giaTriDen",'YYYY-MM-DD') d from tap_huan_gcn where "soGcn" = '0001/2026/GCNTH-SXD'`)).rows[0].d
  ok('giá trị đến 28/12/2031', gt === '2031-12-28')
  // Cấp sang năm 2027: đếm lại 0001
  const g2 = await m.capGcn(quanTri, dot, { ngayCap: '2027-01-05', nguoiKy: null, ketQuaIds: [k2.id] })
  ok('ngày cấp 2027 → 0001/2027', g2.so[0] === '0001/2027/GCNTH-SXD')

  // Cấp số đồng thời: hai đợt song song, số không trùng, liên tục
  const { id: dot3 } = await m.taoDot(canBo, { ...dotVao, ten: 'Đợt thử đồng thời' })
  const { id: lop3 } = await m.taoLop(canBo, dot3, { ten: 'L3', chuyenNganh: 'CHUNG', tongGioHoc: 22, canBoTapHuan: [], thoiKhoaBieu: null })
  const kqs = []
  for (let i = 1; i <= 4; i++) {
    const h = (await m.taoHocVien(canBo, dot3, { ...hvVao(i), lopId: lop3, soDinhDanh: `11111111111${i}` })).id
    kqs.push((await m.nhapKetQua(canBo, dot3, { hocVienId: h, ngayKiemTra: '2026-12-15', diem: 9, hinhThuc: 'GIAY_TU_LUAN' })).id)
  }
  await m.congNhan(truongPhong, dot3, qdVao(kqs, '04/QĐ-SXD thử'))
  const [a, b] = await Promise.all([
    m.capGcn(quanTri, dot3, { ngayCap: '2026-12-30', nguoiKy: null, ketQuaIds: kqs.slice(0, 2) }),
    m.capGcn(quanTri, dot3, { ngayCap: '2026-12-30', nguoiKy: null, ketQuaIds: kqs.slice(2) }),
  ])
  const tat = [...a.so, ...b.so].sort()
  ok('cấp đồng thời: 4 số khác nhau 0003–0006', JSON.stringify(tat) === JSON.stringify(['0003/2026/GCNTH-SXD', '0004/2026/GCNTH-SXD', '0005/2026/GCNTH-SXD', '0006/2026/GCNTH-SXD']))

  // Khoá tư vấn: kết nối khác đang giữ khoá cấp số → capGcn phải chờ đến khi nhả khoá
  const kq5 = (await m.nhapKetQua(canBo, dot3, { hocVienId: (await m.taoHocVien(canBo, dot3, { ...hvVao(5), lopId: lop3, soDinhDanh: '111111111115' })).id,
    ngayKiemTra: '2026-12-15', diem: 9, hinhThuc: 'GIAY_TU_LUAN' })).id
  await m.congNhan(truongPhong, dot3, qdVao([kq5], '05/QĐ-SXD thử'))
  const c2 = new Client({ connectionString: u.toString() }); await c2.connect()
  await c2.query('BEGIN'); await c2.query(`select pg_advisory_xact_lock(hashtext('tap_huan_so_gcn'))`)
  let xong = false
  const p = m.capGcn(quanTri, dot3, { ngayCap: '2026-12-30', nguoiKy: null, ketQuaIds: [kq5] }).then((r) => { xong = true; return r })
  await new Promise((r) => setTimeout(r, 1500))
  ok('cấp số GCN chờ khoá tư vấn đang bị giữ', !xong)
  await c2.query('COMMIT'); await c2.end()
  ok('nhả khoá → cấp tiếp số 0007', (await p).so[0] === '0007/2026/GCNTH-SXD')

  // Đua (Codex vòng 2): kết nối khác đang nhập kết quả (giữ khoá học viên, chưa commit) trong lúc tầng máy chủ
  // công nhận lần trước / sửa học viên. Sau khi bên kia commit, tầng máy chủ phải thấy kết quả mới và từ chối.
  const chenDangDo = async (hocVienId, lan, ngay, diem) => {
    const k = new Client({ connectionString: u.toString() }); await k.connect()
    await k.query('BEGIN')
    await k.query(`select 1 from tap_huan_hoc_vien where id = $1 for update`, [hocVienId])
    await k.query(`insert into tap_huan_ket_qua(id, "hocVienId", lan, "ngayKiemTra", diem, "hinhThuc", "nhapBoiId") values ($1, $2, $3, $4::date, $5, 'GIAY_TU_LUAN', $6)`,
      [randomUUID(), hocVienId, lan, ngay, diem, canBo.id])
    return k
  }
  const choXong = async (k, goi) => {
    let ra = 'chưa xong'
    const q = goi().then(() => { ra = 'chạy được' }, (e) => { ra = e })
    await new Promise((r) => setTimeout(r, 1500))
    const choDung = ra === 'chưa xong'
    await k.query('COMMIT'); await k.end(); await q
    return { choDung, ra }
  }
  const hv6 = (await m.taoHocVien(canBo, dot3, { ...hvVao(6), lopId: lop3, soDinhDanh: '111111111116' })).id
  const kf = (await m.nhapKetQua(canBo, dot3, { hocVienId: hv6, ngayKiemTra: '2026-12-15', diem: 4, hinhThuc: 'GIAY_TU_LUAN' })).id
  const r6 = await choXong(await chenDangDo(hv6, 2, '2026-12-24', 6), () => m.congNhan(truongPhong, dot3, qdVao([kf], '06/QĐ-SXD thử')))
  ok('đua: công nhận chờ khoá học viên', r6.choDung)
  if (!(r6.ra?.status === 409)) console.log('   r6 =', r6.ra?.status, String(r6.ra?.message ?? r6.ra))
  ok('đua: lần 2 commit trong lúc chờ → công nhận lần 1 bị từ chối', r6.ra?.status === 409 && String(r6.ra.message).includes('lần kiểm tra cuối'))
  // Đợt chưa chốt (đợt đã có QĐ thì trigger chỉ cho điền trường trống của học viên)
  const { id: lop2 } = await m.taoLop(canBo, dot2, { ten: 'L2', chuyenNganh: 'CHUNG', tongGioHoc: 22, canBoTapHuan: [], thoiKhoaBieu: null })
  const hv7 = (await m.taoHocVien(canBo, dot2, { ...hvVao(7), lopId: lop2, soDinhDanh: '111111111117' })).id
  const r7 = await choXong(await chenDangDo(hv7, 1, '2026-12-15', 9), () => m.suaHocVien(canBo, dot2, hv7, { ...hvVao(7), lopId: lop2, soDinhDanh: null, soGioDu: 20 }, true))
  ok('đua: sửa học viên chờ khoá học viên', r7.choDung)
  if (!(r7.ra?.status === 409)) console.log('   r7 =', r7.ra?.status, String(r7.ra?.message ?? r7.ra))
  ok('đua: kết quả commit trong lúc chờ → không hạ được giờ dự', r7.ra?.status === 409 && String(r7.ra.message).includes('số giờ dự'))

  // In + thu hồi
  const ct = await m.chiTietDot(dot, false)
  const gIds = ct.gcn.map((g) => g.id)
  const inn = await m.gcnDeIn(quanTri, gIds)
  ok('in GCN: đủ số định danh từ ảnh chụp trên GCN', inn.length === 3 && inn.some((g) => g.soDinhDanh === '000000000001') && inn[0].noiTapHuan === 'Cơ sở thử')
  await phaiLoi('thu hồi GCN qua đợt khác', m.thuHoiGcn(quanTri, dot2, gIds[0], 'thử'), 409)
  await m.thuHoiGcn(quanTri, dot, gIds[0], 'Thu hồi thử')
  ok('thu hồi GCN', (await m.chiTietDot(dot, false)).gcn.find((g) => g.id === gIds[0])?.daThuHoi === true)
  await phaiLoi('thu hồi lần hai', m.thuHoiGcn(quanTri, dot, gIds[0], 'x'), 409)

  // Phụ trách
  await m.giaoPhuTrach(truongPhong, canBo.id, true)
  ok('giao phụ trách → cán bộ là phụ trách', await m.laPhuTrach(canBo))
  await m.giaoPhuTrach(truongPhong, canBo.id, false)
  ok('thôi giao → hết phụ trách', !(await m.laPhuTrach(canBo)))
  await phaiLoi('giao cho người ngoài Phòng QLVT', m.giaoPhuTrach(quanTri, (await c.query(`select u.id from users u left join to_chuc t on t.id = u."toChucId" where coalesce(t.ma,'') <> 'PHONG_QL_VT' and u."isActive" limit 1`)).rows[0].id, true), 422)

  // Danh sách + trạng thái
  const dsDot = await m.dsDot()
  const d1 = dsDot.find((d) => d.id === dot)
  ok('danh sách đợt: đếm học viên 4, đạt 3, GCN hiệu lực 2, đã công nhận', d1?.soHocVien === 4 && d1.soDat === 3 && d1.soGcn === 2 && d1.trangThai === 'DA_CONG_NHAN')
  ok('nhật ký không chứa họ tên/số định danh', (await c.query(`select count(*)::int n from audit_logs where module = 'qlvt/tap-huan' and (detail ~ 'Người thử' or detail ~ '0000000000')`)).rows[0].n === 0)
} finally {
  await c.query(`delete from audit_logs where module = 'qlvt/tap-huan'`)
  await donSach()
  await c.query(RB)
  const con = (await c.query(`select count(*)::int n from pg_tables where schemaname='public' and tablename like 'tap_huan_%'`)).rows[0].n
  ok('hoàn tác, bản sao sạch', con === 0)
  await db.$disconnect()
  await c.end()
}
console.log(`\nKẾT QUẢ: ${dat} PASS, ${truot} FAIL`)
process.exit(truot ? 1 : 0)
