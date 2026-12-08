// Bộ thử migration 060 (tập huấn lái xe, VT-02) trên BẢN SAO ql_htkt_thu051: áp, kịch bản ràng buộc/trigger/ghi đồng thời, hoàn tác.
// Khôi phục 08/12/2026 từ nhật ký phiên 01/12 (bản cũ nằm trong thư mục tạm đã bị dọn) + 7 ca v8. Chạy: cd app && node ../tools/qlvt/thu-060-ban-sao.mjs
// Tự kiểm tên CSDL trước khi chạy. Không in chuỗi kết nối. Số định danh là số giả.
import { createRequire } from 'node:module'
import fs from 'node:fs'
const require = createRequire('C:/Troly/HTKT/app/package.json')
const { Client } = require('pg')

const env = fs.readFileSync('C:/Troly/HTKT/app/.env', 'utf8')
const lay = (k) => { const m = env.match(new RegExp('^' + k + '\\s*=\\s*"?([^"\\r\\n]+)"?', 'm')); return m ? m[1] : null }
const goc = lay('DIRECT_DATABASE_URL') || lay('DATABASE_URL')
const u = new URL(goc); u.pathname = '/ql_htkt_thu051'; u.search = ''
const MIG = fs.readFileSync('C:/Troly/HTKT/docs/database/nhap/060_tap_huan_lai_xe.NHAP.sql', 'utf8')
const RB = fs.readFileSync('C:/Troly/HTKT/docs/database/nhap/060_tap_huan_lai_xe_rollback.NHAP.sql', 'utf8')

const c = new Client({ connectionString: u.toString() })
await c.connect()
if ((await c.query('select current_database() d')).rows[0].d !== 'ql_htkt_thu051') throw new Error('Sai CSDL')

let dat = 0, truot = 0
const ok = (ten, dk) => { if (dk) { dat++; console.log('PASS', ten) } else { truot++; console.log('FAIL', ten) } }
async function phaiLoi(ten, sql, params = [], mau = null) {
  await c.query('SAVEPOINT s')
  try { await c.query(sql, params); await c.query('ROLLBACK TO SAVEPOINT s'); ok(ten + ' (phải lỗi, lại chạy được)', false) }
  catch (e) { await c.query('ROLLBACK TO SAVEPOINT s'); const dung = !mau || String(e.message).includes(mau); ok(ten + (dung ? '' : ' [lỗi khác: ' + e.message + ']'), dung) }
}
async function phaiChay(ten, sql, params = []) {
  await c.query('SAVEPOINT s')
  try { await c.query(sql, params); await c.query('RELEASE SAVEPOINT s'); ok(ten, true) }
  catch (e) { await c.query('ROLLBACK TO SAVEPOINT s'); ok(ten + ' [' + e.message + ']', false) }
}
const soBang = async () => (await c.query(`select count(*)::int n from pg_tables where schemaname='public' and tablename like 'tap_huan_%'`)).rows[0].n
const soHam = async () => (await c.query(`select count(*)::int n from pg_proc where proname like 'tap_huan_%'`)).rows[0].n
async function donSach() {
  await c.query('BEGIN'); await c.query('SET LOCAL session_replication_role = replica')
  for (const t of ['tap_huan_gcn', 'tap_huan_dinh_chinh', 'tap_huan_ket_qua', 'tap_huan_qd_cong_nhan', 'tap_huan_hoc_vien', 'tap_huan_don_vi_dang_ky', 'tap_huan_lop', 'tap_huan_dot', 'tap_huan_phu_trach']) await c.query(`delete from ${t}`)
  await c.query('COMMIT')
}
const HV = `insert into tap_huan_hoc_vien(id,"dotId","lopId","dangKyId","hoTen","ngaySinh","diaChiThuongTru","soDinhDanh","soGioDu") values`

// 0. Dọn dấu vết lần thử trước (nếu có) rồi áp, áp lại
await c.query(RB).catch(async () => { await c.query('ROLLBACK').catch(() => {}); await donSach(); await c.query(RB) })
await c.query(MIG); ok('áp lần 1: 9 bảng, 10 hàm', (await soBang()) === 9 && (await soHam()) === 10)
await c.query(MIG); ok('áp lần 2 (chạy lại được)', (await soBang()) === 9 && (await soHam()) === 10)

const tc = (await c.query(`select id from to_chuc where ma='PHONG_QL_VT' limit 1`)).rows[0]?.id
const us = (await c.query(`select id from users limit 1`)).rows[0]?.id
ok('có to_chuc PHONG_QL_VT trên bản sao', !!tc)

await c.query('BEGIN')
// --- Dựng dữ liệu
await phaiChay('tạo đợt D1 (01–04/12/2026), D2 (10–12/12/2026)', `insert into tap_huan_dot(id,ten,"toChucId","ngayBatDau","ngayKetThuc") values('D1','Đợt thử 1',$1,'2026-12-01','2026-12-04'),('D2','Đợt thử 2',$1,'2026-12-10','2026-12-12')`, [tc])
await phaiLoi('đợt kết thúc trước bắt đầu', `insert into tap_huan_dot(id,ten,"toChucId","ngayBatDau","ngayKetThuc") values('DX','x',$1,'2026-12-05','2026-12-01')`, [tc], 'tap_huan_dot_ngay_chk')
await phaiLoi('số VB thông báo không có ngày', `insert into tap_huan_dot(id,ten,"toChucId","ngayBatDau","ngayKetThuc","soVbThongBao") values('DX','x',$1,'2026-12-01','2026-12-01','12/SXD')`, [tc], 'thongbao_chk')
await phaiLoi('biên bản tổng kết trước ngày kết thúc', `insert into tap_huan_dot(id,ten,"toChucId","ngayBatDau","ngayKetThuc","ngayBienBanTongKet") values('DX','x',$1,'2026-12-01','2026-12-04','2026-12-03')`, [tc], 'bienban_chk')
await phaiLoi('lớp dưới 22 giờ học', `insert into tap_huan_lop(id,"dotId",ten,"tongGioHoc") values('LX','D1','x',20)`, [], 'tap_huan_lop_gio_chk')
await phaiChay('tạo lớp L1 (D1, 24 giờ học), L2 (D2)', `insert into tap_huan_lop(id,"dotId",ten,"chuyenNganh","tongGioHoc") values('L1','D1','Lớp hàng hóa','HANG_HOA',24),('L2','D2','Lớp chung','CHUNG',22)`)
await phaiChay('đơn vị đăng ký DK1 (D1), DK2 (D2)', `insert into tap_huan_don_vi_dang_ky(id,"dotId","tenDonVi","ngayNhanDanhSach") values('DK1','D1','Công ty thử A','2026-11-10'),('DK2','D2','Công ty thử B','2026-11-15')`)
await phaiChay('học viên H1, H2 (D1, đủ dữ liệu, chưa xếp lớp); H5 (D1, thiếu ngày sinh); H6 (D1, dự 20 giờ)',
  `${HV} ('H1','D1',null,'DK1','Người thử Một','1990-01-01','Xã thử','000000000001',24),('H2','D1',null,'DK1','Người thử Hai','1991-02-02','Xã thử','000000000002',24),('H5','D1','L1','DK1','Người thử Năm',null,'Xã thử','000000000005',24),('H6','D1','L1','DK1','Người thử Sáu','1992-03-03','Xã thử','000000000006',20)`)
await phaiChay('xếp lớp H1, H2 vào L1', `update tap_huan_hoc_vien set "lopId"='L1' where id in ('H1','H2')`)
await phaiLoi('xếp H2 vào lớp của đợt khác', `update tap_huan_hoc_vien set "lopId"='L2' where id='H2'`, [], 'tap_huan_hoc_vien_lop_fk')
await phaiLoi('đơn vị đăng ký của đợt khác', `insert into tap_huan_hoc_vien(id,"dotId","dangKyId","hoTen") values('HX','D1','DK2','x')`, [], 'tap_huan_hoc_vien_dangky_fk')
await phaiLoi('học viên với đợt không tồn tại (Codex #8: FK riêng có sẵn)', `insert into tap_huan_hoc_vien(id,"dotId","hoTen") values('HX','KHONG_CO','x')`, [], 'foreign key')
await phaiLoi('CCCD sai định dạng', `insert into tap_huan_hoc_vien(id,"dotId","hoTen","soDinhDanh") values('HX','D1','x','12345')`, [], 'dinhdanh_chk')
await phaiLoi('trùng CCCD trong đợt', `insert into tap_huan_hoc_vien(id,"dotId","hoTen","soDinhDanh") values('HX','D1','x','000000000001')`, [], 'dot_dinhdanh_uq')
await phaiChay('cùng CCCD ở đợt khác được (H3, D2)', `${HV} ('H3','D2','L2','DK2','Người thử Một','1990-01-01','Xã thử','000000000001',22)`)
await phaiLoi('chuyển học viên sang đợt khác (Codex #3)', `update tap_huan_hoc_vien set "dotId"='D2', "lopId"=null, "dangKyId"=null where id='H2'`, [], 'Không chuyển học viên')
// --- Kết quả lần 1
await phaiLoi('điểm 10.5', `insert into tap_huan_ket_qua(id,"hocVienId","ngayKiemTra",diem) values('KX','H1','2026-12-04',10.5)`, [], 'diem_chk')
await phaiLoi('lần 1 ngoài thời gian đợt (Codex #9)', `insert into tap_huan_ket_qua(id,"hocVienId","ngayKiemTra",diem) values('KX','H1','2026-12-05',7)`, [], 'trong thời gian đợt')
await phaiLoi('lần 2 khi chưa có lần 1 (Codex #2)', `insert into tap_huan_ket_qua(id,"hocVienId",lan,"ngayKiemTra",diem) values('KX','H1',2,'2026-12-14',7)`, [], 'Chưa có kết quả lần 1')
await phaiChay('kết quả lần 1: H1 = 7, H2 = 4, H5 = 8, H6 = 9', `insert into tap_huan_ket_qua(id,"hocVienId","ngayKiemTra",diem,"nhapBoiId") values('K1','H1','2026-12-04',7,$1),('K2','H2','2026-12-04',4,$1),('K5','H5','2026-12-04',8,$1),('K6','H6','2026-12-04',9,$1)`, [us])
await phaiChay('sửa điểm trước khi công nhận được', `update tap_huan_ket_qua set diem=7.5 where id='K1'`)
await phaiLoi('trùng lần kiểm tra', `insert into tap_huan_ket_qua(id,"hocVienId","ngayKiemTra",diem) values('KX','H1','2026-12-04',8)`, [], 'hv_lan_uq')
await phaiLoi('lần 2 khi lần 1 đã đạt (Codex #2)', `insert into tap_huan_ket_qua(id,"hocVienId",lan,"ngayKiemTra",diem) values('KX','H1',2,'2026-12-14',8)`, [], 'đã đạt')
await phaiLoi('kiểm tra lại quá sớm: kết thúc + 5 ngày (Codex #2)', `insert into tap_huan_ket_qua(id,"hocVienId",lan,"ngayKiemTra",diem) values('KX','H2',2,'2026-12-09',6)`, [], 'tối thiểu 05 ngày')
await phaiLoi('đổi học viên của kết quả (Codex #1/A1)', `update tap_huan_ket_qua set "hocVienId"='H1' where id='K2'`, [], 'Không đổi mã, học viên')
// --- QĐ công nhận
await phaiLoi('QĐ trước 10/8/2026 (đợt kết thúc 01/8 nên chỉ CHECK chặn)', `insert into tap_huan_dot(id,ten,"toChucId","ngayBatDau","ngayKetThuc") values('D0','x','${tc}','2026-08-01','2026-08-01'); insert into tap_huan_qd_cong_nhan(id,"dotId","soQd","ngayQd") values('QX','D0','1/QD','2026-08-09')`, [], 'tap_huan_qd_ngay_chk')
await phaiLoi('QĐ trước ngày kết thúc đợt (Codex #9)', `insert into tap_huan_qd_cong_nhan(id,"dotId","soQd","ngayQd") values('QX','D1','1/QD','2026-12-03')`, [], 'trước ngày kết thúc đợt')
await phaiChay('QĐ Q1 (D1, 07/12), Q2 (D2, 14/12)', `insert into tap_huan_qd_cong_nhan(id,"dotId","soQd","ngayQd") values('Q1','D1','01/QĐ-SXD thử','2026-12-07'),('Q2','D2','02/QĐ-SXD thử','2026-12-14')`)
await phaiLoi('trùng số QĐ', `insert into tap_huan_qd_cong_nhan(id,"dotId","soQd","ngayQd") values('QX','D1','01/QĐ-SXD thử','2026-12-07')`, [], 'tap_huan_qd_so_uq')
await phaiLoi('chuyển QĐ sang đợt khác (Codex #4)', `update tap_huan_qd_cong_nhan set "dotId"='D2' where id='Q1'`, [], 'Không chuyển quyết định')
await phaiChay('sửa người ký QĐ chưa gắn kết quả được', `update tap_huan_qd_cong_nhan set "nguoiKy"='Thử' where id='Q1'`)
await phaiLoi('GCN khi kết quả chưa có QĐ', `insert into tap_huan_gcn(id,"ketQuaId","soGcn","ngayCap","giaTriDen") values('G1','K1','0001/2026/GCNTH-SXD','2026-12-08','2031-12-07')`, [], 'chưa có quyết định')
await phaiLoi('gắn QĐ của đợt khác', `update tap_huan_ket_qua set "qdCongNhanId"='Q2' where id='K1'`, [], 'không cùng đợt')
await phaiLoi('gắn QĐ khi học viên thiếu ngày sinh (Codex #10)', `update tap_huan_ket_qua set "qdCongNhanId"='Q1' where id='K5'`, [], 'chưa đủ lớp, ngày sinh')
await phaiLoi('gắn QĐ khi học viên dự 20/24 giờ (Codex #1)', `update tap_huan_ket_qua set "qdCongNhanId"='Q1' where id='K6'`, [], 'chưa dự đủ')
await phaiChay('gắn QĐ Q1 cho K1', `update tap_huan_ket_qua set "qdCongNhanId"='Q1' where id='K1'`)
await phaiLoi('sửa điểm sau công nhận', `update tap_huan_ket_qua set diem=9 where id='K1'`, [], 'đã có quyết định công nhận')
await phaiLoi('gỡ QĐ khỏi kết quả', `update tap_huan_ket_qua set "qdCongNhanId"=null where id='K1'`, [], 'đã có quyết định công nhận')
await phaiLoi('xoá kết quả sau công nhận', `delete from tap_huan_ket_qua where id='K1'`, [], 'đã có quyết định công nhận')
await phaiLoi('sửa học viên đã công nhận', `update tap_huan_hoc_vien set "hoTen"='Đổi' where id='H1'`, [], 'đã có kết quả được công nhận')
await phaiLoi('xoá học viên đã công nhận', `delete from tap_huan_hoc_vien where id='H1'`, [], 'đã có kết quả được công nhận')
await phaiLoi('sửa QĐ đã công nhận', `update tap_huan_qd_cong_nhan set "nguoiKy"='Khác' where id='Q1'`, [], 'đã công nhận kết quả')
await phaiLoi('xoá QĐ đã công nhận', `delete from tap_huan_qd_cong_nhan where id='Q1'`, [], 'đã công nhận kết quả')
// --- Hồ sơ lưu trữ (Codex #5)
await phaiLoi('xoá kết quả người trượt khi đợt đã có QĐ', `delete from tap_huan_ket_qua where id='K2'`, [], 'hồ sơ lưu trữ')
await phaiLoi('sửa lớp khi đợt đã có QĐ', `update tap_huan_lop set "thoiKhoaBieu"='khác' where id='L1'`, [], 'hồ sơ lưu trữ')
await phaiChay('ghi biên bản tổng kết, nơi lưu hồ sơ', `update tap_huan_dot set "ngayBienBanTongKet"='2026-12-05', "noiLuuHoSo"='Tủ hồ sơ Phòng QLVT' where id='D1'`)
await phaiLoi('đổi ngày biên bản đã ghi', `update tap_huan_dot set "ngayBienBanTongKet"='2026-12-06' where id='D1'`, [], 'biên bản tổng kết')
await phaiChay('đổi nơi lưu hồ sơ được', `update tap_huan_dot set "noiLuuHoSo"='Kho lưu trữ Sở' where id='D1'`)
// --- GCN
await phaiLoi('GCN ngày cấp trước QĐ', `insert into tap_huan_gcn(id,"ketQuaId","soGcn","ngayCap","giaTriDen") values('G1','K1','0001/2026/GCNTH-SXD','2026-12-06','2031-12-05')`, [], 'trước ngày quyết định')
await phaiLoi('GCN giá trị đến cùng ngày sau 5 năm (Codex #7)', `insert into tap_huan_gcn(id,"ketQuaId","soGcn","ngayCap","giaTriDen") values('G1','K1','0001/2026/GCNTH-SXD','2026-12-08','2031-12-08')`, [], 'giatri_chk')
await phaiLoi('GCN giá trị đến 6 năm', `insert into tap_huan_gcn(id,"ketQuaId","soGcn","ngayCap","giaTriDen") values('G1','K1','0001/2026/GCNTH-SXD','2026-12-08','2032-12-07')`, [], 'giatri_chk')
await phaiLoi('GCN tạo sẵn ở trạng thái thu hồi', `insert into tap_huan_gcn(id,"ketQuaId","soGcn","ngayCap","giaTriDen","daThuHoi","lyDoThuHoi") values('G1','K1','0001/2026/GCNTH-SXD','2026-12-08','2031-12-07',true,'x')`, [], 'đã thu hồi')
await phaiLoi('v8: số GCN sai năm (2027 cho ngày cấp 2026)', `insert into tap_huan_gcn(id,"ketQuaId","soGcn","ngayCap","giaTriDen") values('GF','K1','0001/2027/GCNTH-SXD','2026-12-08','2031-12-07')`, [], 'tap_huan_gcn_so_chk')
await phaiLoi('v8: số GCN số 0000', `insert into tap_huan_gcn(id,"ketQuaId","soGcn","ngayCap","giaTriDen") values('GF','K1','0000/2026/GCNTH-SXD','2026-12-08','2031-12-07')`, [], 'tap_huan_gcn_so_chk')
await phaiLoi('v8: số GCN 3 chữ số', `insert into tap_huan_gcn(id,"ketQuaId","soGcn","ngayCap","giaTriDen") values('GF','K1','001/2026/GCNTH-SXD','2026-12-08','2031-12-07')`, [], 'tap_huan_gcn_so_chk')
await phaiLoi('v8: số GCN sai hậu tố', `insert into tap_huan_gcn(id,"ketQuaId","soGcn","ngayCap","giaTriDen") values('GF','K1','0001/2026/GCN-SXD','2026-12-08','2031-12-07')`, [], 'tap_huan_gcn_so_chk')
await phaiLoi('v8: số GCN chữ thường', `insert into tap_huan_gcn(id,"ketQuaId","soGcn","ngayCap","giaTriDen") values('GF','K1','0001/2026/gcnth-sxd','2026-12-08','2031-12-07')`, [], 'tap_huan_gcn_so_chk')
await phaiLoi('v8: số GCN có khoảng trắng cuối', `insert into tap_huan_gcn(id,"ketQuaId","soGcn","ngayCap","giaTriDen") values('GF','K1','0001/2026/GCNTH-SXD ','2026-12-08','2031-12-07')`, [], 'tap_huan_gcn_so_chk')
await phaiLoi('v8: số GCN rác không ép kiểu được', `insert into tap_huan_gcn(id,"ketQuaId","soGcn","ngayCap","giaTriDen") values('GF','K1','abc','2026-12-08','2031-12-07')`, [], 'tap_huan_gcn_so_chk')
await phaiChay('cấp GCN G1 đúng (08/12/2026 → 07/12/2031)', `insert into tap_huan_gcn(id,"ketQuaId","soGcn","ngayCap","giaTriDen","createdById") values('G1','K1','0001/2026/GCNTH-SXD','2026-12-08','2031-12-07',$1)`, [us])
await phaiLoi('GCN thứ hai cho cùng kết quả (không qua đính chính)', `insert into tap_huan_gcn(id,"ketQuaId","soGcn","ngayCap","giaTriDen") values('GX','K1','0002/2026/GCNTH-SXD','2026-12-08','2031-12-07')`, [], 'đã có Giấy chứng nhận')
// --- Kiểm tra lại H2
await phaiChay('kiểm tra lại H2 lần 2 = 6 (14/12)', `insert into tap_huan_ket_qua(id,"hocVienId",lan,"ngayKiemTra",diem) values('K3','H2',2,'2026-12-14',6)`)
await phaiLoi('lần 1 của H2 đổi điểm sau khi đợt chốt (vòng 2 #6)', `update tap_huan_ket_qua set diem=5 where id='K2'`, [], 'không sửa được')
await phaiLoi('NaN số giờ dự (vòng 2 #5)', `insert into tap_huan_hoc_vien(id,"dotId","hoTen","soGioDu") values('HX','D2','x','NaN')`, [], 'gio_chk')
await phaiLoi('NaN số giờ học của lớp (vòng 2 #5)', `insert into tap_huan_lop(id,"dotId",ten,"tongGioHoc") values('LX','D2','x','NaN')`, [], 'tap_huan_lop_gio_chk')
await phaiLoi('sửa họ tên học viên chưa công nhận khi đợt đã chốt (vòng 2 #6)', `update tap_huan_hoc_vien set "hoTen"='Đổi' where id='H6'`, [], 'chỉ được điền')
await phaiLoi('ghi đè số giờ dự khi đợt đã chốt (vòng 2 #6)', `update tap_huan_hoc_vien set "soGioDu"=24 where id='H6'`, [], 'chỉ được điền')
await phaiChay('điền ngày sinh còn trống khi đợt đã chốt được', `update tap_huan_hoc_vien set "ngaySinh"='1994-05-05' where id='H5'`)
await phaiLoi('xoá học viên khi đợt đã chốt (vòng 2 #6)', `delete from tap_huan_hoc_vien where id='H6'`, [], null)
await phaiLoi('lần 3 khi lần 2 đã đạt (Codex #2)', `insert into tap_huan_ket_qua(id,"hocVienId",lan,"ngayKiemTra",diem) values('KX','H2',3,'2026-12-20',8)`, [], 'đã đạt')
await phaiLoi('v9: gắn QĐ cho K2 (lần 1, đã có lần 2)', `update tap_huan_ket_qua set "qdCongNhanId"='Q1' where id='K2'`, [], 'Chỉ công nhận lần kiểm tra cuối')
// Lớp chặn GCN vẫn phải đứng riêng: gắn QĐ bỏ qua trigger (giả lập dữ liệu lọt), rồi bật lại trigger khi chèn GCN.
await phaiLoi('GCN cho kết quả 4 điểm (dù đã gắn QĐ)', `set local session_replication_role = replica; update tap_huan_ket_qua set "qdCongNhanId"='Q1' where id='K2'; set local session_replication_role = origin; insert into tap_huan_gcn(id,"ketQuaId","soGcn","ngayCap","giaTriDen") values('GX','K2','0009/2026/GCNTH-SXD','2026-12-08','2031-12-07')`, [], 'từ 5 điểm')
await phaiLoi('gắn QĐ Q1 (07/12) cho kiểm tra lại ngày 14/12 (Codex #9)', `update tap_huan_ket_qua set "qdCongNhanId"='Q1' where id='K3'`, [], 'trước ngày kiểm tra')
await phaiChay('QĐ bổ sung Q3 (15/12) cho kiểm tra lại', `insert into tap_huan_qd_cong_nhan(id,"dotId","soQd","ngayQd") values('Q3','D1','03/QĐ-SXD thử','2026-12-15'); update tap_huan_ket_qua set "qdCongNhanId"='Q3' where id='K3'`)
await phaiLoi('trùng số GCN', `insert into tap_huan_gcn(id,"ketQuaId","soGcn","ngayCap","giaTriDen") values('G2','K3','0001/2026/GCNTH-SXD','2026-12-16','2031-12-15')`, [], 'tap_huan_gcn_so_uq')
await phaiChay('cấp GCN G2 cho kiểm tra lại', `insert into tap_huan_gcn(id,"ketQuaId","soGcn","ngayCap","giaTriDen") values('G2','K3','0002/2026/GCNTH-SXD','2026-12-16','2031-12-15')`)
// --- 29/02
await phaiChay('đợt D4 28/02/2028, học viên, kết quả 8, QĐ 29/02/2028', `insert into tap_huan_dot(id,ten,"toChucId","ngayBatDau","ngayKetThuc") values('D4','Đợt thử 4','${tc}','2028-02-28','2028-02-28'); insert into tap_huan_lop(id,"dotId",ten) values('L4','D4','Lớp 4'); ${HV} ('H4','D4','L4',null,'Người thử Bốn','1993-04-04','Xã thử','000000000004',22); insert into tap_huan_ket_qua(id,"hocVienId","ngayKiemTra",diem) values('K4','H4','2028-02-28',8); insert into tap_huan_qd_cong_nhan(id,"dotId","soQd","ngayQd") values('Q4','D4','04/QĐ-SXD thử','2028-02-29'); update tap_huan_ket_qua set "qdCongNhanId"='Q4' where id='K4'`)
await phaiLoi('GCN cấp 29/02/2028 giá trị đến 27/02/2033 (Codex #7)', `insert into tap_huan_gcn(id,"ketQuaId","soGcn","ngayCap","giaTriDen") values('G4','K4','0001/2028/GCNTH-SXD','2028-02-29','2033-02-27')`, [], 'giatri_chk')
await phaiChay('GCN cấp 29/02/2028 giá trị đến 28/02/2033 (khớp mã)', `insert into tap_huan_gcn(id,"ketQuaId","soGcn","ngayCap","giaTriDen") values('G4','K4','0001/2028/GCNTH-SXD','2028-02-29','2033-02-28')`)
// --- Thu hồi
await phaiLoi('sửa số GCN đã cấp', `update tap_huan_gcn set "soGcn"='0003/2026/GCNTH-SXD' where id='G1'`, [], 'chỉ được thu hồi')
await phaiChay('thu hồi GCN G1 kèm lý do', `update tap_huan_gcn set "daThuHoi"=true, "lyDoThuHoi"='Thử thu hồi' where id='G1'`)
await phaiLoi('sửa GCN đã thu hồi', `update tap_huan_gcn set "lyDoThuHoi"='khác' where id='G1'`, [], 'đã thu hồi')
await phaiLoi('xoá GCN', `delete from tap_huan_gcn where id='G2'`, [], 'dùng thu hồi')
// --- Đính chính (v5)
const DC = `select tap_huan_dinh_chinh_hoc_vien($1,$2,$3::jsonb,$4,$5,$6::date,$7)`
const NT = (id) => `jsonb_build_object('hoTen',"hoTen",'ngaySinh',"ngaySinh",'diaChiThuongTru',"diaChiThuongTru",'soDinhDanh',"soDinhDanh")`
await phaiLoi('tự đặt biến đính chính rồi sửa học viên đã công nhận', `select set_config('tap_huan.dinh_chinh','DCX',true); update tap_huan_hoc_vien set "hoTen"='Giả' where id='H1'`, [], 'không khớp')
await phaiLoi('đính chính trường ngoài phạm vi (số giờ dự)', DC, ['DC0', 'H1', '{"soGioDu":"30"}', 'x', '1/ĐC', '2026-12-18', us], 'không đính chính được')
await phaiLoi('đính chính rỗng', DC, ['DC0', 'H1', '{}', 'x', '1/ĐC', '2026-12-18', us], 'rỗng')
await phaiLoi('đính chính chỉ khoảng trắng', DC, ['DC0', 'H1', '{"hoTen":"   "}', 'x', '1/ĐC', '2026-12-18', us], 'không rỗng')
await phaiLoi('đính chính không khác thông tin hiện có (khác mỗi khoảng trắng)', DC, ['DC0', 'H1', '{"hoTen":"  Người thử Một "}', 'x', '1/ĐC', '2026-12-18', us], 'không khác')
await phaiLoi('đính chính thiếu lý do', DC, ['DC0', 'H1', '{"hoTen":"Người thử Một Đúng"}', ' ', '1/ĐC', '2026-12-18', us], 'lydo_chk')
await phaiLoi('đính chính số định danh sai định dạng', DC, ['DC0', 'H1', '{"soDinhDanh":"123"}', 'x', '1/ĐC', '2026-12-18', us], 'dinhdanh_chk')
// Codex vòng 3 #2, #3: ứng dụng tự tạo/bật bản đính chính
await phaiLoi('chèn thẳng bản đính chính đã áp dụng', `insert into tap_huan_dinh_chinh(id,"hocVienId","giaTriCu","giaTriMoi","lyDo","soVbDinhChinh","ngayVbDinhChinh","nguoiThucHienId","daApDung") select 'DCZ', id, ${NT()}, ${NT()} || '{"hoTen":"Giả"}', 'x','x','2026-12-18','${us}', true from tap_huan_hoc_vien where id='H1'`, [], 'chưa áp dụng')
await phaiLoi('chèn bản chưa áp dụng rồi tự bật cờ', `insert into tap_huan_dinh_chinh(id,"hocVienId","giaTriCu","giaTriMoi","lyDo","soVbDinhChinh","ngayVbDinhChinh","nguoiThucHienId") select 'DCZ', id, ${NT()}, ${NT()} || '{"hoTen":"Giả"}', 'x','x','2026-12-18','${us}' from tap_huan_hoc_vien where id='H1'; update tap_huan_dinh_chinh set "daApDung"=true where id='DCZ'`, [], 'không sửa được')
await phaiLoi('tự tạo bản đính chính xoá ngày sinh rồi sửa trực tiếp', `insert into tap_huan_dinh_chinh(id,"hocVienId","giaTriCu","giaTriMoi","lyDo","soVbDinhChinh","ngayVbDinhChinh","nguoiThucHienId") select 'DCY', id, ${NT()}, ${NT()} || '{"ngaySinh":null}', 'x','x','2026-12-18','${us}' from tap_huan_hoc_vien where id='H1'; select set_config('tap_huan.dinh_chinh','DCY',true); update tap_huan_hoc_vien set "ngaySinh"=null where id='H1'`, [], 'không được để trống')
await phaiLoi('tự thu hồi GCN ghi liên kết đính chính', `update tap_huan_gcn set "daThuHoi"=true, "lyDoThuHoi"='x', "thuHoiDinhChinhId"='DC1' where id='G2'`, [], null)
// Đính chính thật
await phaiChay('đính chính họ tên H1 (đã công nhận, GCN G1 đã thu hồi vì lý do khác)', DC, ['DC1', 'H1', '{"hoTen":"Người thử Một Đúng"}', 'Gõ nhầm họ tên', '01/ĐC-SXD thử', '2026-12-18', us])
const h1 = (await c.query(`select "hoTen" from tap_huan_hoc_vien where id='H1'`)).rows[0]
const dc1 = (await c.query(`select "daApDung", "giaTriCu"->>'hoTen' cu from tap_huan_dinh_chinh where id='DC1'`)).rows[0]
ok('học viên đã đổi họ tên, bản đính chính đã áp dụng, giữ giá trị cũ', h1?.hoTen === 'Người thử Một Đúng' && dc1?.daApDung === true && dc1?.cu === 'Người thử Một')
await phaiLoi('dùng lại bản đính chính đã áp dụng', `select set_config('tap_huan.dinh_chinh','DC1',true); update tap_huan_hoc_vien set "hoTen"='Người thử Một' where id='H1'`, [], 'không khớp')
await phaiLoi('sửa bản đính chính', `update tap_huan_dinh_chinh set "lyDo"='khác' where id='DC1'`, [], 'không sửa được')
await phaiLoi('xoá bản đính chính', `delete from tap_huan_dinh_chinh where id='DC1'`, [], 'Không xoá bản đính chính')
await phaiLoi('cấp lại từ GCN G1 bị thu hồi vì lý do khác (vòng 3 #4)', `insert into tap_huan_gcn(id,"ketQuaId","soGcn","ngayCap","giaTriDen","capLaiTuId","dinhChinhId") values ('G1B','K1','0003/2026/GCNTH-SXD','2026-12-20','2031-12-07','G1','DC1')`, [], 'do chính bản đính chính')
await phaiChay('đính chính số định danh H6 có khoảng trắng (đợt đã chốt, chưa công nhận)', DC, ['DC3', 'H6', '{"soDinhDanh":" 0000 0000 0016 "}', 'Sai số', '03/ĐC-SXD thử', '2026-12-18', us])
ok('số định danh được chuẩn hoá bỏ khoảng trắng (vòng 3 #6)', (await c.query(`select "soDinhDanh" from tap_huan_hoc_vien where id='H6'`)).rows[0]?.soDinhDanh === '000000000016')
// Đính chính H2 có GCN G2 đang hiệu lực → tự thu hồi G2
await phaiChay('đính chính địa chỉ H2 (GCN G2 đang hiệu lực)', DC, ['DC2', 'H2', '{"diaChiThuongTru":"  Xã thử (đúng) "}', 'Sai địa chỉ', '02/ĐC-SXD thử', '2026-12-18', us])
const g2 = (await c.query(`select "daThuHoi", "thuHoiDinhChinhId", "diaChiThuongTru" from tap_huan_gcn where id='G2'`)).rows[0]
ok('GCN G2 tự thu hồi, ghi bản đính chính, giữ ảnh chụp cũ (vòng 3 #5)', g2?.daThuHoi === true && g2?.thuHoiDinhChinhId === 'DC2' && g2?.diaChiThuongTru === 'Xã thử')
await phaiLoi('cấp lại thiếu bản đính chính', `insert into tap_huan_gcn(id,"ketQuaId","soGcn","ngayCap","giaTriDen","capLaiTuId") values('G2B','K3','0005/2026/GCNTH-SXD','2026-12-20','2031-12-15','G2')`, [], 'đính chính')
await phaiLoi('cấp lại với giá trị đến mới (kéo dài thời hạn)', `insert into tap_huan_gcn(id,"ketQuaId","soGcn","ngayCap","giaTriDen","capLaiTuId","dinhChinhId") values ('G2B','K3','0005/2026/GCNTH-SXD','2026-12-20','2031-12-19','G2','DC2')`, [], 'giữ "giá trị đến"')
await phaiLoi('cấp lại trỏ GCN của kết quả khác', `insert into tap_huan_gcn(id,"ketQuaId","soGcn","ngayCap","giaTriDen","capLaiTuId","dinhChinhId") values ('G2B','K1','0005/2026/GCNTH-SXD','2026-12-20','2031-12-15','G2','DC2')`, [], 'cùng kết quả')
await phaiLoi('cấp lại dùng bản đính chính khác', `insert into tap_huan_gcn(id,"ketQuaId","soGcn","ngayCap","giaTriDen","capLaiTuId","dinhChinhId") values ('G2B','K3','0005/2026/GCNTH-SXD','2026-12-20','2031-12-15','G2','DC3')`, [], 'do chính bản đính chính')
await phaiLoi('cấp lại ngày cấp trước văn bản đính chính', `insert into tap_huan_gcn(id,"ketQuaId","soGcn","ngayCap","giaTriDen","capLaiTuId","dinhChinhId") values ('G2B','K3','0005/2026/GCNTH-SXD','2026-12-17','2031-12-15','G2','DC2')`, [], 'giữ "giá trị đến"')
await phaiLoi('cấp lại sau khi GCN gốc hết giá trị (vòng 3 #7)', `insert into tap_huan_gcn(id,"ketQuaId","soGcn","ngayCap","giaTriDen","capLaiTuId","dinhChinhId") values ('G2B','K3','0005/2026/GCNTH-SXD','2032-01-01','2031-12-15','G2','DC2')`, [], 'hết giá trị')
await phaiChay('cấp lại GCN G2B số mới, giữ giá trị đến 15/12/2031', `insert into tap_huan_gcn(id,"ketQuaId","soGcn","ngayCap","giaTriDen","capLaiTuId","dinhChinhId") values ('G2B','K3','0005/2026/GCNTH-SXD','2026-12-20','2031-12-15','G2','DC2')`)
ok('GCN G2B mang ảnh chụp nhân thân mới', (await c.query(`select "diaChiThuongTru" from tap_huan_gcn where id='G2B'`)).rows[0]?.diaChiThuongTru === 'Xã thử (đúng)')
await phaiLoi('cấp lại lần hai từ cùng GCN cũ', `insert into tap_huan_gcn(id,"ketQuaId","soGcn","ngayCap","giaTriDen","capLaiTuId","dinhChinhId") values ('G2C','K3','0006/2026/GCNTH-SXD','2026-12-21','2031-12-15','G2','DC2')`, [], null)
await phaiLoi('GCN gốc thứ hai cho kết quả đã có GCN', `insert into tap_huan_gcn(id,"ketQuaId","soGcn","ngayCap","giaTriDen") values('G2X','K3','0007/2026/GCNTH-SXD','2026-12-21','2031-12-20')`, [], 'đã có Giấy chứng nhận')
// --- Vòng xác nhận (v6)
await phaiChay('đường đính chính trực tiếp (tự tạo bản khớp, đặt biến, UPDATE) — vẫn có vết', `insert into tap_huan_dinh_chinh(id,"hocVienId","giaTriCu","giaTriMoi","lyDo","soVbDinhChinh","ngayVbDinhChinh","nguoiThucHienId","thucHienLuc") select 'DCD', id, ${NT()}, ${NT()} || '{"diaChiThuongTru":"Xã thử 4 (đúng)"}', 'Sai địa chỉ','04/ĐC-SXD thử','2028-03-01','${us}','2020-01-01' from tap_huan_hoc_vien where id='H4'; select set_config('tap_huan.dinh_chinh','DCD',true); update tap_huan_hoc_vien set "diaChiThuongTru"='Xã thử 4 (đúng)' where id='H4'; select set_config('tap_huan.dinh_chinh','',true)`)
const g4 = (await c.query(`select "daThuHoi", "thuHoiDinhChinhId" from tap_huan_gcn where id='G4'`)).rows[0]
ok('đường trực tiếp cũng tự thu hồi GCN G4 đang hiệu lực (xác nhận #1)', g4?.daThuHoi === true && g4?.thuHoiDinhChinhId === 'DCD')
const dcd = (await c.query(`select ("thucHienLuc" = now()) dung, "daApDung" from tap_huan_dinh_chinh where id='DCD'`)).rows[0]
ok('mốc giờ bên gọi gửi (2020) bị bỏ, trigger đặt now() (xác nhận #2)', dcd?.dung === true && dcd?.daApDung === true)
await phaiLoi('họ tên chỉ có tab (xác nhận #4)', `insert into tap_huan_hoc_vien(id,"dotId","hoTen") values('HX','D2',E'\\t')`, [], 'hoten_chk')
await phaiLoi('lý do đính chính chỉ có tab (xác nhận #4)', DC, ['DC0', 'H1', '{"hoTen":"Tên khác"}', '\t', '1/ĐC', '2026-12-18', us], 'lydo_chk')
// --- Đợt
await phaiLoi('xoá đợt có QĐ trong hạn lưu trữ', `delete from tap_huan_dot where id='D1'`, [], 'hạn lưu trữ')
await phaiLoi('đổi ngày kết thúc đợt đã công nhận', `update tap_huan_dot set "ngayKetThuc"='2026-12-05' where id='D1'`, [], 'không đổi ngày')
await phaiLoi('đổi ngày đợt D2 đã có QĐ (dù chưa gắn kết quả)', `update tap_huan_dot set "ngayKetThuc"='2026-12-13' where id='D2'`, [], 'không đổi ngày')
await phaiChay('đổi tên, khoá mềm đợt đã công nhận được', `update tap_huan_dot set ten='Đợt thử 1 (sửa)', "daKhoaMem"=true where id='D1'`)
await phaiChay('tạo đợt D3, đổi ngày khi chưa có QĐ', `insert into tap_huan_dot(id,ten,"toChucId","ngayBatDau","ngayKetThuc") values('D3','Đợt thử 3','${tc}','2027-01-10','2027-01-12'); update tap_huan_dot set "ngayKetThuc"='2027-01-13' where id='D3'`)
await phaiChay('xoá đợt nháp D3 rỗng được', `delete from tap_huan_dot where id='D3'`)
// --- Phụ trách
await phaiChay('phụ trách: giao', `insert into tap_huan_phu_trach("userId","giaoBoiId") values($1,$1)`, [us])
await phaiLoi('phụ trách: khoá mềm thiếu thời điểm', `update tap_huan_phu_trach set "daKhoaMem"=true where "userId"=$1`, [us], 'khoa_chk')
await phaiChay('phụ trách: khoá mềm đủ', `update tap_huan_phu_trach set "daKhoaMem"=true, "khoaLuc"=now() where "userId"=$1`, [us])
await c.query('COMMIT')

// --- Ghi đồng thời (Codex #3, A2): hai kết nối, READ COMMITTED
const c2 = new Client({ connectionString: u.toString() }); await c2.connect()
const choDoi = async (pid) => { for (let i = 0; i < 50; i++) { const r = await c.query(`select wait_event_type from pg_stat_activity where pid=$1`, [pid]); if (r.rows[0]?.wait_event_type === 'Lock') return true; await new Promise((r) => setTimeout(r, 100)) } return false }
const pid2 = (await c2.query('select pg_backend_pid() p')).rows[0].p
await c.query(`insert into tap_huan_ket_qua(id,"hocVienId","ngayKiemTra",diem) values('K7','H3','2026-12-12',8)`)
// Dữ liệu cho vòng 2: D5 (chưa chốt) có lớp L5; D6 (chưa chốt) có chuỗi 3 lần kiểm tra và một kết quả xoá được
await c.query(`insert into tap_huan_dot(id,ten,"toChucId","ngayBatDau","ngayKetThuc") values('D5','Đợt thử 5',$1,'2026-12-01','2026-12-01'),('D6','Đợt thử 6',$1,'2026-12-01','2026-12-01')`, [tc])
await c.query(`insert into tap_huan_lop(id,"dotId",ten) values('L5','D5','Lớp 5'),('L6','D6','Lớp 6')`)
await c.query(`${HV} ('H8','D6','L6',null,'Người thử Tám',null,'Xã thử','000000000008',22),('H9','D6','L6',null,'Người thử Chín','1995-06-06','Xã thử','000000000009',22)`)
await c.query(`insert into tap_huan_ket_qua(id,"hocVienId",lan,"ngayKiemTra",diem) values('K10','H8',1,'2026-12-01',3),('K11','H8',2,'2026-12-08',4),('K12','H8',3,'2026-12-10',7),('K13','H9',1,'2026-12-01',2)`)
await c.query('BEGIN')
await phaiLoi('đổi ngày lần 2 sang sau lần 3 (vòng 2 #3)', `update tap_huan_ket_qua set "ngayKiemTra"='2026-12-11' where id='K11'`, [], 'phải trước lần')
await phaiLoi('đổi ngày đợt đã có kết quả, chưa có QĐ (vòng 2 #4)', `update tap_huan_dot set "ngayKetThuc"='2026-12-02' where id='D6'`, [], 'đã có kết quả kiểm tra')
await phaiChay('đổi ngày đợt D5 chưa có kết quả được', `update tap_huan_dot set "ngayKetThuc"='2026-12-02' where id='D5'`)
await c.query('COMMIT')
// (1) Codex vòng 2 #1: T1 thêm QĐ cho D5 (chưa commit); T2 sửa lớp L5 → phải chờ, rồi thấy đợt đã chốt và từ chối
await c.query('BEGIN'); await c.query(`insert into tap_huan_qd_cong_nhan(id,"dotId","soQd","ngayQd") values('Q5','D5','05/QĐ-SXD thử','2026-12-03')`)
const t2a = c2.query(`update tap_huan_lop set "thoiKhoaBieu"='đổi song song' where id='L5'`).then(() => 'chay', (e) => e.message)
ok('đồng thời 1: T2 sửa lớp phải chờ khoá đợt', await choDoi(pid2))
await c.query('COMMIT')
const kq1 = await t2a
ok('đồng thời 1: sau khi T1 thêm QĐ, T2 sửa lớp bị từ chối', String(kq1).includes('hồ sơ lưu trữ'))
// (1b) Codex vòng 2 #2: T1 ghi biên bản D6 (chưa commit); T2 xoá kết quả K13 → phải chờ, rồi bị từ chối
await c.query('BEGIN'); await c.query(`update tap_huan_dot set "ngayBienBanTongKet"='2026-12-02' where id='D6'`)
const t2c = c2.query(`delete from tap_huan_ket_qua where id='K13'`).then(() => 'chay', (e) => e.message)
ok('đồng thời 1b: T2 xoá kết quả phải chờ khoá đợt', await choDoi(pid2))
await c.query('COMMIT')
const kq1b = await t2c
ok('đồng thời 1b: sau khi T1 ghi biên bản, T2 xoá kết quả bị từ chối', String(kq1b).includes('hồ sơ lưu trữ'))
await c.query('BEGIN')
await phaiLoi('sửa điểm lần 1 sau biên bản (vòng 2 #6)', `update tap_huan_ket_qua set diem=4 where id='K10'`, [], 'không sửa được')
await phaiChay('sửa điểm lần 3 (kiểm tra lại, chưa QĐ) sau biên bản được', `update tap_huan_ket_qua set diem=7.5 where id='K12'`)
await phaiChay('điền ngày sinh H8 còn trống sau biên bản được', `update tap_huan_hoc_vien set "ngaySinh"='1996-07-07' where id='H8'`)
await c.query('COMMIT')
// (2) T1 gắn QĐ (chưa commit); T2 sửa học viên → phải chờ, rồi thấy kết quả đã công nhận và từ chối
await c.query('BEGIN'); await c.query(`update tap_huan_ket_qua set "qdCongNhanId"='Q2' where id='K7'`)
const t2b = c2.query(`update tap_huan_hoc_vien set "hoTen"='Đổi song song' where id='H3'`).then(() => 'chay', (e) => e.message)
ok('đồng thời 2: T2 sửa học viên phải chờ', await choDoi(pid2))
await c.query('COMMIT')
const kq2 = await t2b
ok('đồng thời 2: sau khi T1 commit, T2 thấy kết quả đã công nhận và từ chối', String(kq2).includes('đã có kết quả được công nhận'))
// (3) Codex vòng 3 #1: T1 cấp GCN gốc cho K7 rồi thu hồi ngay (chưa commit); T2 cấp GCN gốc khác cho K7 → chờ, rồi bị từ chối
await c.query('BEGIN')
await c.query(`insert into tap_huan_gcn(id,"ketQuaId","soGcn","ngayCap","giaTriDen") values('GA','K7','0010/2026/GCNTH-SXD','2026-12-15','2031-12-14')`)
await c.query(`update tap_huan_gcn set "daThuHoi"=true, "lyDoThuHoi"='Thử' where id='GA'`)
const t2d = c2.query(`insert into tap_huan_gcn(id,"ketQuaId","soGcn","ngayCap","giaTriDen") values('GB','K7','0011/2026/GCNTH-SXD','2026-12-16','2031-12-15')`).then(() => 'chay', (e) => e.message)
ok('đồng thời 3: T2 cấp GCN cùng kết quả phải chờ', await choDoi(pid2))
await c.query('COMMIT')
const kq3 = await t2d
ok('đồng thời 3: sau khi T1 commit, T2 không tạo được GCN gốc thứ hai', String(kq3).includes('đã có Giấy chứng nhận'))
// --- v7: đơn vị phối hợp, huỷ kết quả, đình chỉ (thiết kế §14)
await c.query(`insert into tap_huan_dot(id,ten,"toChucId","ngayBatDau","ngayKetThuc") values('D7','Đợt thử 7',$1,'2026-12-01','2026-12-01')`, [tc])
await c.query(`insert into tap_huan_lop(id,"dotId",ten) values('L7','D7','Lớp 7')`)
await c.query(`${HV} ('H10','D7','L7',null,'Người thử Mười','1990-01-10','Xã thử','000000000010',22),('H11','D7','L7',null,'Người thử Mười Một','1990-01-11','Xã thử','000000000011',22),('H12','D7','L7',null,'Người thử Mười Hai','1990-01-12','Xã thử','000000000012',22),('H13','D7','L7',null,'Người thử Mười Ba','1990-01-13','Xã thử','000000000013',22),('H14','D7','L7',null,'Người thử Mười Bốn','1990-01-14','Xã thử','000000000014',22),('H15','D7','L7',null,'Người thử Mười Lăm','1990-01-15','Xã thử','000000000015',22)`)
await c.query(`insert into tap_huan_ket_qua(id,"hocVienId",lan,"ngayKiemTra",diem) values('K20','H10',1,'2026-12-01',3),('K21','H11',1,'2026-12-01',2),('K22','H11',2,'2026-12-07',4),('K23','H12',1,'2026-12-01',6),('K24','H13',1,'2026-12-01',8),('K25','H14',1,'2026-12-01',2)`)
await c.query('BEGIN')
await phaiLoi('v7: số VB đề nghị không có ngày', `update tap_huan_dot set "soVbDeNghi"='625/TCN thử' where id='D7'`, [], 'denghi_chk')
await phaiLoi('v7: đơn vị phối hợp chỉ có khoảng trắng', `update tap_huan_dot set "donViPhoiHop"=E' \\t' where id='D7'`, [], 'phoihop_chk')
await phaiChay('v7: ghi đơn vị phối hợp + VB đề nghị', `update tap_huan_dot set "donViPhoiHop"='Trường thử', "soVbDeNghi"='625/TCN thử', "ngayVbDeNghi"='2026-11-05' where id='D7'`)
await phaiLoi('v7: thêm kết quả đã kèm huỷ', `insert into tap_huan_ket_qua(id,"hocVienId",lan,"ngayKiemTra",diem,"huyLyDo","huySoBienBan") values('KX','H15',1,'2026-12-01',5,'x','BB')`, [], 'Chỉ huỷ được kết quả đã nhập')
await phaiLoi('v7: huỷ kèm sửa điểm', `update tap_huan_ket_qua set "huyLyDo"='Gian lận', "huySoBienBan"='BB01 thử', diem=9 where id='K20'`, [], 'không được kèm sửa')
await phaiChay('v7: huỷ K20 (gửi kèm mốc giờ giả 2020)', `update tap_huan_ket_qua set "huyLyDo"='Gian lận khi kiểm tra', "huySoBienBan"='BB01 thử', "huyLuc"='2020-01-01' where id='K20'`)
const k20 = (await c.query(`select ("huyLuc" >= now() and "huyLuc" <= clock_timestamp()) dung from tap_huan_ket_qua where id='K20'`)).rows[0]
ok('v7: mốc huỷ do trigger đặt (clock_timestamp), bỏ giá trị bên gọi', k20?.dung === true)
await phaiLoi('v7: sửa kết quả đã huỷ', `update tap_huan_ket_qua set diem=4 where id='K20'`, [], 'đã bị huỷ')
await phaiLoi('v7: bỏ huỷ', `update tap_huan_ket_qua set "huyLyDo"=null, "huySoBienBan"=null, "huyLuc"=null where id='K20'`, [], 'đã bị huỷ')
await phaiLoi('v7: xoá kết quả đã huỷ', `delete from tap_huan_ket_qua where id='K20'`, [], 'đã bị huỷ')
await phaiLoi('v7: kiểm tra lại sau khi huỷ', `insert into tap_huan_ket_qua(id,"hocVienId",lan,"ngayKiemTra",diem) values('KX','H10',2,'2026-12-08',7)`, [], 'kiểm tra lại từ đầu')
await phaiLoi('v7: huỷ lần không phải lần cuối', `update tap_huan_ket_qua set "huyLyDo"='x', "huySoBienBan"='BB' where id='K21'`, [], 'lần kiểm tra cuối')
await phaiLoi('v7 #4: huỷ kèm đổi mã kết quả', `update tap_huan_ket_qua set id='KZ', "huyLyDo"='x', "huySoBienBan"='BB' where id='K22'`, [], 'Không đổi mã')
await phaiChay('v7: huỷ lần cuối (lần 2) được', `update tap_huan_ket_qua set "huyLyDo"='Thi hộ', "huySoBienBan"='BB02 thử' where id='K22'`)
await phaiLoi('v7: huỷ với lý do chỉ có tab', `update tap_huan_ket_qua set "huyLyDo"=E'\\t', "huySoBienBan"='BB' where id='K23'`, [], 'huy_chk')
await phaiLoi('v7: huỷ thiếu lý do (chỉ số biên bản)', `update tap_huan_ket_qua set "huySoBienBan"='BB' where id='K23'`, [], 'huy_chk')
await phaiLoi('v7: thêm học viên đã kèm đình chỉ', `insert into tap_huan_hoc_vien(id,"dotId","hoTen","dinhChiLyDo","dinhChiSoBienBan") values('HX','D7','x','x','BB')`, [], 'Chỉ đình chỉ được học viên đã có')
await phaiChay('v7: đình chỉ H12 (gửi kèm mốc giả)', `update tap_huan_hoc_vien set "dinhChiLyDo"='Học hộ', "dinhChiSoBienBan"='BB03 thử', "dinhChiLuc"='2020-01-01' where id='H12'`)
const h12 = (await c.query(`select ("dinhChiLuc" >= now() and "dinhChiLuc" <= clock_timestamp()) dung from tap_huan_hoc_vien where id='H12'`)).rows[0]
ok('v7: mốc đình chỉ do trigger đặt', h12?.dung === true)
await phaiLoi('v7: học viên bị đình chỉ: sửa điểm', `update tap_huan_ket_qua set diem=7 where id='K23'`, [], 'đã bị đình chỉ')
await phaiLoi('v7: học viên bị đình chỉ: thêm kết quả lần 2', `insert into tap_huan_ket_qua(id,"hocVienId",lan,"ngayKiemTra",diem) values('KX','H12',2,'2026-12-08',7)`, [], 'đã bị đình chỉ')
await phaiChay('v7: học viên bị đình chỉ: vẫn huỷ được kết quả', `update tap_huan_ket_qua set "huyLyDo"='Gian lận', "huySoBienBan"='BB03 thử' where id='K23'`)
await phaiLoi('v7: bỏ đình chỉ', `update tap_huan_hoc_vien set "dinhChiLyDo"=null, "dinhChiSoBienBan"=null, "dinhChiLuc"=null where id='H12'`, [], 'không sửa hoặc bỏ đình chỉ')
await phaiLoi('v7 #1: xoá số định danh của học viên bị đình chỉ', `update tap_huan_hoc_vien set "soDinhDanh"=null where id='H12'`, [], 'không sửa trực tiếp')
await phaiLoi('v7 #1: xoá số định danh của học viên có kết quả đã huỷ', `update tap_huan_hoc_vien set "soDinhDanh"=null where id='H10'`, [], 'không sửa trực tiếp')
await phaiLoi('v7 #1: tạo hồ sơ mới cùng số định danh trong đợt', `insert into tap_huan_hoc_vien(id,"dotId","hoTen","soDinhDanh") values('HX','D7','x','000000000012')`, [], 'dot_dinhdanh_uq')
await phaiChay('v7 #1: học viên bị đình chỉ vẫn sửa được ghi chú', `update tap_huan_hoc_vien set "ghiChu"='Biên bản lưu tại phòng' where id='H12'`)
await phaiLoi('v7: xoá học viên bị đình chỉ', `delete from tap_huan_hoc_vien where id='H12'`, [], 'giữ hồ sơ')
await phaiLoi('v7: đình chỉ thiếu lý do', `update tap_huan_hoc_vien set "dinhChiSoBienBan"='BB' where id='H13'`, [], 'dinhchi_chk')
await phaiChay('v7: QĐ Q7 công nhận K24 (H13)', `insert into tap_huan_qd_cong_nhan(id,"dotId","soQd","ngayQd") values('Q7','D7','07/QĐ-SXD thử','2026-12-02'); update tap_huan_ket_qua set "qdCongNhanId"='Q7' where id='K24'`)
await phaiLoi('v7: đình chỉ học viên đã công nhận', `update tap_huan_hoc_vien set "dinhChiLyDo"='x', "dinhChiSoBienBan"='BB' where id='H13'`, [], 'đã có kết quả được công nhận')
await phaiLoi('v7: gắn QĐ cho kết quả đã huỷ', `update tap_huan_ket_qua set "qdCongNhanId"='Q7' where id='K22'`, [], 'đã bị huỷ')
await phaiLoi('v9: gắn QĐ cho lần không phải lần cuối (K21, đã có K22)', `update tap_huan_ket_qua set "qdCongNhanId"='Q7' where id='K21'`, [], 'Chỉ công nhận lần kiểm tra cuối')
await phaiChay('v7: đình chỉ sau khi đợt đã chốt được (H15 chưa có kết quả)', `update tap_huan_hoc_vien set "dinhChiLyDo"='Vắng quá thời lượng, gây rối', "dinhChiSoBienBan"='BB04 thử' where id='H15'`)
await c.query('ROLLBACK')   // trả H15 về chưa đình chỉ cho phép thử đồng thời
// Đồng thời v7-a: T1 huỷ K25 (lần cuối của H14, chưa commit); T2 thêm lần 2 → chờ khoá học viên, rồi bị từ chối
await c.query('BEGIN'); await c.query(`update tap_huan_ket_qua set "huyLyDo"='Gian lận', "huySoBienBan"='BB05 thử' where id='K25'`)
const t2e = c2.query(`insert into tap_huan_ket_qua(id,"hocVienId",lan,"ngayKiemTra",diem) values('K26','H14',2,'2026-12-08',7)`).then(() => 'chay', (e) => e.message)
ok('đồng thời v7-a: T2 thêm lần 2 phải chờ', await choDoi(pid2))
await c.query('COMMIT')
const kq4 = await t2e
ok('đồng thời v7-a: sau khi T1 huỷ, T2 không kiểm tra lại được', String(kq4).includes('kiểm tra lại từ đầu'))
// Đồng thời v7-b: T1 đình chỉ H15 (chưa commit); T2 nhập kết quả H15 → chờ, rồi bị từ chối
await c.query('BEGIN'); await c.query(`update tap_huan_hoc_vien set "dinhChiLyDo"='Gây rối', "dinhChiSoBienBan"='BB06 thử' where id='H15'`)
const t2f = c2.query(`insert into tap_huan_ket_qua(id,"hocVienId",lan,"ngayKiemTra",diem) values('K27','H15',1,'2026-12-01',8)`).then(() => 'chay', (e) => e.message)
ok('đồng thời v7-b: T2 nhập kết quả phải chờ', await choDoi(pid2))
await c.query('COMMIT')
const kq5 = await t2f
ok('đồng thời v7-b: sau khi T1 đình chỉ, T2 nhập kết quả bị từ chối', String(kq5).includes('đã bị đình chỉ'))
// Đồng thời v7 #2 (3 kết nối): c giữ khoá đợt D8; c3 gắn QĐ Q8 cho K30 (xếp hàng trước); c2 sửa Q8. Thứ tự khoá cũ
// (kết quả: đợt → QĐ) gây deadlock khi c nhả; thứ tự mới (QĐ → đợt) thì c2 chờ c3 rồi bị từ chối vì QĐ đã công nhận.
await c.query(`insert into tap_huan_dot(id,ten,"toChucId","ngayBatDau","ngayKetThuc") values('D8','Đợt thử 8',$1,'2026-12-01','2026-12-01')`, [tc])
await c.query(`insert into tap_huan_lop(id,"dotId",ten) values('L8','D8','Lớp 8')`)
await c.query(`${HV} ('H16','D8','L8',null,'Người thử Mười Sáu','1990-01-16','Xã thử','000000000016',22)`)
await c.query(`insert into tap_huan_ket_qua(id,"hocVienId",lan,"ngayKiemTra",diem) values('K30','H16',1,'2026-12-01',8)`)
await c.query(`insert into tap_huan_qd_cong_nhan(id,"dotId","soQd","ngayQd") values('Q8','D8','08/QĐ-SXD thử','2026-12-02')`)
const c3 = new Client({ connectionString: u.toString() }); await c3.connect()
const pid3 = (await c3.query('select pg_backend_pid() p')).rows[0].p
await c.query('BEGIN'); await c.query(`select 1 from tap_huan_dot where id='D8' for no key update`)
const t3 = c3.query(`update tap_huan_ket_qua set "qdCongNhanId"='Q8' where id='K30'`).then(() => 'chay', (e) => e.message)
ok('đồng thời v7 #2: c3 gắn QĐ phải chờ', await choDoi(pid3))
const t2g = c2.query(`update tap_huan_qd_cong_nhan set "nguoiKy"='Người ký thử' where id='Q8'`).then(() => 'chay', (e) => e.message)
ok('đồng thời v7 #2: c2 sửa QĐ phải chờ', await choDoi(pid2))
await c.query('COMMIT')
const kq6 = await t3, kq7 = await t2g
ok('đồng thời v7 #2: không deadlock, c3 gắn QĐ thành công [' + kq6 + ']', kq6 === 'chay')
ok('đồng thời v7 #2: c2 bị từ chối vì QĐ đã công nhận (không phải deadlock) [' + kq7 + ']', String(kq7).includes('đã công nhận'))
await c3.end()
await c2.end()

// --- Hoàn tác phải từ chối khi còn hồ sơ
try { await c.query(RB); ok('hoàn tác khi còn GCN (phải từ chối)', false) }
catch (e) { await c.query('ROLLBACK').catch(() => {}); ok('hoàn tác từ chối khi còn GCN', String(e.message).includes('Giấy chứng nhận')) }
await donSach()
await c.query(`insert into tap_huan_dot(id,ten,"toChucId","ngayBatDau","ngayKetThuc") values('D9','x',$1,'2026-12-01','2026-12-01')`, [tc])
await c.query(`insert into tap_huan_hoc_vien(id,"dotId","hoTen") values('H9','D9','x')`)
await c.query(`insert into tap_huan_ket_qua(id,"hocVienId","ngayKiemTra",diem) values('K9','H9','2026-12-01',3)`)
try { await c.query(RB); ok('hoàn tác khi chỉ còn kết quả chưa công nhận (phải từ chối)', false) }
catch (e) { await c.query('ROLLBACK').catch(() => {}); ok('hoàn tác từ chối khi còn kết quả chưa công nhận (Codex #6)', String(e.message).includes('kết quả kiểm tra')) }
await donSach()
await c.query(`insert into tap_huan_dot(id,ten,"toChucId","ngayBatDau","ngayKetThuc") values('D9','x',$1,'2026-12-01','2026-12-01')`, [tc])
await c.query(`insert into tap_huan_qd_cong_nhan(id,"dotId","soQd","ngayQd") values('Q9','D9','9/QĐ','2026-12-02')`)
try { await c.query(RB); ok('hoàn tác khi chỉ còn QĐ (phải từ chối)', false) }
catch (e) { await c.query('ROLLBACK').catch(() => {}); ok('hoàn tác từ chối khi còn QĐ chưa gắn kết quả (Codex #6)', String(e.message).includes('quyết định công nhận')) }
await donSach()
await c.query(`insert into tap_huan_dot(id,ten,"toChucId","ngayBatDau","ngayKetThuc") values('D9','x',$1,'2026-12-01','2026-12-01')`, [tc])
await c.query(`insert into tap_huan_hoc_vien(id,"dotId","hoTen") values('H9','D9','x')`)
await c.query(`update tap_huan_hoc_vien set "dinhChiLyDo"='Gây rối', "dinhChiSoBienBan"='BB thử' where id='H9'`)
try { await c.query(RB); ok('hoàn tác khi chỉ còn học viên bị đình chỉ (phải từ chối)', false) }
catch (e) { await c.query('ROLLBACK').catch(() => {}); ok('hoàn tác từ chối khi còn học viên bị đình chỉ (Codex v7 #3)', String(e.message).includes('bị đình chỉ')) }
ok('bảng vẫn còn sau các lần từ chối', (await soBang()) === 9)
await donSach()

// --- Hoàn tác, hoàn tác lại, áp lại, hoàn tác cuối
await c.query(RB); ok('hoàn tác lần 1: 0 bảng, 0 hàm', (await soBang()) === 0 && (await soHam()) === 0)
await c.query(RB); ok('hoàn tác lần 2 (chạy lại được)', (await soBang()) === 0)
await c.query(MIG); ok('áp lại sau hoàn tác', (await soBang()) === 9)
await c.query(RB); ok('hoàn tác cuối, bản sao sạch', (await soBang()) === 0 && (await soHam()) === 0)

console.log(`\nKẾT QUẢ: ${dat} PASS, ${truot} FAIL`)
await c.end()
process.exit(truot ? 1 : 0)
