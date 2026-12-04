// Kịch bản nghiệm thu tệp minh chứng hồ sơ đánh giá cuối năm (nháp 059) — CHỈ chạy trên bản sao thử (tên CSDL chứa "thu").
// Chạy (jiti, alias @/ và server-only), DANH_GIA_MINH_CHUNG_DIR trỏ thư mục tạm:
//   JITI_ALIAS='{"@/":"C:/Troly/HTKT/app/","server-only":"<tệp rỗng .js>"}' DATABASE_URL=<bản sao> DANH_GIA_MINH_CHUNG_DIR=<thư mục tạm> node_modules/.bin/jiti scripts/smoke-minh-chung.ts
// Dùng năm 2031 (không đụng dữ liệu đánh giá thật năm 2026 trên bản sao), người dùng giả, dọn sạch khi xong.
import { existsSync } from 'node:fs'
import path from 'node:path'
import * as XLSX from 'xlsx'
import { db } from '@/lib/db'
import type { CurrentUser } from '@/lib/auth'
import { taoHoSo, layCanBo, layDuKien, chayKiemTra, layHoSoTheoId } from '@/lib/danh-gia-nam/may-chu'
import { taoHoSoTapThe } from '@/lib/danh-gia-nam/may-chu-bieu-mau'
import { taiLenCaNhan, taiLenPhong, xoaTep, docTepTaiVe, phanTichCaNhan, phanTichPhong, thuMucMinhChung } from '@/lib/danh-gia-nam/may-chu-minh-chung'

const NAM = 2031
let loi = 0
const ok = (c: boolean, ten: string, them = '') => { console.log(`${c ? 'PASS' : 'FAIL'} ${ten}${them ? ' — ' + them : ''}`); if (!c) loi++ }

const dbName = (await db.$queryRaw<{ d: string }[]>`select current_database() d`)[0].d
if (!/thu/i.test(dbName)) { console.error('Từ chối: không phải bản sao thử:', dbName); process.exit(2) }
if (!process.env.DANH_GIA_MINH_CHUNG_DIR) { console.error('Cần DANH_GIA_MINH_CHUNG_DIR trỏ thư mục tạm'); process.exit(2) }
console.log('CSDL:', dbName, '· thư mục tệp:', thuMucMinhChung())

function nguoi(id: string, quyen: string[] = ['office:menu_access']): CurrentUser {
  return {
    id, email: `smoke-${id}@test`, name: 'Smoke', phone: null, isActive: true, lastLoginAt: null, createdAt: new Date(), wardId: null,
    toChucId: null, departmentCode: 'X', isDepartmentLeader: false, role: { id: 'r', name: 'staff', permissions: [] }, permissions: quyen,
  } as unknown as CurrentUser
}
const boDauAscii = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')

/** PDF tối giản có lớp chữ (Helvetica, ASCII) — đủ cho pdfjs đọc. */
function taoPdf(dong: string[]): Buffer {
  const esc = (s: string) => s.replace(/[\\()]/g, (m) => '\\' + m)
  const noiDung = 'BT /F1 11 Tf 50 780 Td 14 TL ' + dong.map((d) => `(${esc(d)}) Tj T*`).join(' ') + ' ET'
  const obj = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>',
    `<< /Length ${noiDung.length} >>\nstream\n${noiDung}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ]
  let out = '%PDF-1.4\n'; const vt: number[] = []
  obj.forEach((o, i) => { vt.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n` })
  const xref = out.length
  out += `xref\n0 ${obj.length + 1}\n0000000000 65535 f \n` + vt.map((v) => `${String(v).padStart(10, '0')} 00000 n \n`).join('')
  out += `trailer\n<< /Size ${obj.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(out, 'latin1')
}
const tepTu = (buf: Buffer, ten: string) => new File([new Uint8Array(buf)], ten)

const nguoiThat = await db.user.findMany({ select: { id: true }, take: 400 })
const dungChoCanBo = new Set((await db.canBo.findMany({ where: { userId: { not: null } }, select: { userId: true } })).map((c) => c.userId))
const roi = nguoiThat.filter((u) => !dungChoCanBo.has(u.id)).map((u) => u.id)
if (roi.length < 2) { console.error('Cần ít nhất 2 user không gắn cán bộ'); process.exit(2) }
const thuKy = nguoi(roi[0], ['office:menu_access', 'office:annual_evaluation_manage'])
const nguoiLa = nguoi(roi[1])

const phong = await db.toChuc.findFirst({ where: { ma: 'PHONG_HTKT' }, select: { id: true, ten: true } })
const ds = phong ? await db.canBo.findMany({ where: { toChucId: phong.id, trangThai: 'DANG_CONG_TAC', userId: { not: null }, chucDanh: { ma: 'CHUYEN_VIEN' } }, select: { id: true }, take: 2 }) : []
if (!phong || ds.length < 2) { console.error('Cần phòng PHONG_HTKT có ≥2 chuyên viên có tài khoản'); process.exit(2) }
const cbA = (await layCanBo(ds[0].id))!, cbB = (await layCanBo(ds[1].id))!
const chuA = nguoi(cbA.userId!), chuB = nguoi(cbB.userId!)

const vet = { hs: [] as string[], cv: [] as string[], dept: [] as string[] }
try {
  // ── chuẩn bị: 2 hồ sơ năm 2031 + 1 nhiệm vụ đã hoàn thành của A
  const cv = await db.congViec.create({ data: { maCongViec: 'CV-SMOKE-MC-1', tieuDe: 'SMOKE Thẩm định hồ sơ cầu Hiền Lương', toChucId: phong.id, trangThai: 'HOAN_THANH', tienDo: 100, nguoiPhuTrachId: cbA.userId, ngayHetHan: new Date(Date.UTC(NAM, 5, 30)), dinhKem: [], createdById: thuKy.id } })
  vet.cv.push(cv.id)
  const ra = await taoHoSo(thuKy, cbA.id, NAM, 'CBCCVC'); const rb = await taoHoSo(thuKy, cbB.id, NAM, 'CBCCVC')
  if (!ra.ok || !rb.ok) throw new Error('Không lập được hồ sơ thử')
  vet.hs.push(ra.hoSo.id, rb.hoSo.id)
  const hsA = ra.hoSo.id, hsB = rb.hoSo.id
  await db.$executeRaw`update office_year_reviews set "trangThai"='TU_DANH_GIA', "tuDanhGia"=${JSON.stringify({ noiDung: 'Tôi đã hoàn thành thẩm định hồ sơ cầu Hiền Lương đúng hạn. Chủ trì dự thảo quy chế quản lý cây xanh đô thị trình UBND tỉnh ban hành.' })}::jsonb where id = any(${[hsA, hsB]}::text[])`

  const tenA = boDauAscii(cbA.hoTen)
  const pdf = taoPdf(['SO XAY DUNG QUANG TRI', 'So: 15/TB-SXD', `V/v ket qua tham dinh ho so cau Hien Luong nam ${NAM}`, `Chuyen vien ${tenA} da hoan thanh SMOKE tham dinh ho so cau Hien Luong.`])

  // ── 1. chính chủ tải PDF gắn đúng nhiệm vụ ở bước Tự đánh giá
  const t1 = await taiLenCaNhan(chuA, hsA, { file: tepTu(pdf, 'ket-qua-tham-dinh.pdf'), loai: 'MINH_CHUNG', congViecId: cv.id })
  ok(t1.ok, 'chính chủ đính kèm PDF ở bước Tự đánh giá', t1.ok ? '' : t1.loi)
  const h1 = t1.ok ? (await db.$queryRaw<{ trangThaiDoc: string; pt: Record<string, unknown>; duongDan: string }[]>`select "trangThaiDoc", "phanTich" pt, "duongDan" from office_year_attachments where id = ${t1.id}`)[0] : null
  ok(h1?.trangThaiDoc === 'DA_DOC', 'PDF có lớp chữ được đọc', h1?.trangThaiDoc)
  ok(h1?.pt?.doTinCay === 'CAO' && h1?.pt?.ganDungViec === true, 'phân tích: tin cậy cao, gắn đúng nhiệm vụ', JSON.stringify({ d: h1?.pt?.doTinCay, g: h1?.pt?.ganDungViec, l: h1?.pt?.lyDo }))
  ok(!!h1 && existsSync(path.join(thuMucMinhChung(), h1.duongDan)), 'tệp nằm trên đĩa theo đường dẫn tương đối')

  // ── 2. minh chứng gắn đúng việc được cộng vào soMinhChung; báo cáo tự viết gắn cùng việc thì KHÔNG cộng
  const tuBc = await taiLenCaNhan(chuA, hsA, { file: tepTu(taoPdf([`BAO CAO TU DANH GIA NAM ${NAM}`, `${tenA} tham dinh ho so cau Hien Luong`]), 'tu-danh-gia.pdf'), loai: 'BAO_CAO_CA_NHAN', congViecId: cv.id })
  ok(tuBc.ok, 'đính kèm báo cáo tự đánh giá gắn nhiệm vụ', tuBc.ok ? '' : tuBc.loi)
  const scan = await taiLenCaNhan(chuA, hsA, { file: tepTu(taoPdf([]), 'ban-scan.pdf'), loai: 'MINH_CHUNG' })
  const hScan = scan.ok ? (await db.$queryRaw<{ trangThaiDoc: string }[]>`select "trangThaiDoc" from office_year_attachments where id = ${scan.id}`)[0] : null
  ok(hScan?.trangThaiDoc === 'KHONG_DOC_DUOC', 'PDF không có chữ (như bản scan) → không đọc được, không coi là đã đọc', hScan?.trangThaiDoc)
  const du = await layDuKien(cbA, NAM)
  const c1 = du.congViec.find((c) => c.id === cv.id)
  ok(c1?.soMinhChung === 1 && c1?.soTepCongViec === 0, 'soMinhChung tính cả minh chứng hồ sơ gắn đúng việc', JSON.stringify(c1))

  // ── 3. từ chối: đổi đuôi tệp, người lạ, quá dung lượng
  const gia = await taiLenCaNhan(chuA, hsA, { file: tepTu(Buffer.from('MZ\x90\x00 fake exe'), 'virus.pdf'), loai: 'MINH_CHUNG' })
  ok(!gia.ok, 'từ chối tệp đổi đuôi (.exe giả .pdf)', gia.ok ? '' : gia.loi)
  const la = await taiLenCaNhan(nguoiLa, hsA, { file: tepTu(pdf, 'x.pdf'), loai: 'MINH_CHUNG' })
  ok(!la.ok, 'người không có quyền không đính kèm được')
  const to = await taiLenCaNhan(chuA, hsA, { file: tepTu(Buffer.alloc(9 * 1024 * 1024 + 10, 0x41), 'to.txt'), loai: 'KHAC' })
  ok(!to.ok, 'từ chối tệp quá 9 MB')
  const sai = await taiLenCaNhan(chuA, hsA, { file: tepTu(pdf, 'y.pdf'), loai: 'BAO_CAO_PHONG' })
  ok(!sai.ok, 'hồ sơ cá nhân không nhận loại "báo cáo phòng"')

  // ── 4. Excel đọc được; ảnh lưu nhưng không đọc chữ
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Nhiệm vụ', 'Kết quả'], ['Thẩm định hồ sơ cầu Hiền Lương', `Hoàn thành ${NAM}`]]), 'KQ')
  const t2 = await taiLenCaNhan(chuA, hsA, { file: tepTu(XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer, 'bang-kq.xlsx'), loai: 'MINH_CHUNG' })
  ok(t2.ok, 'đính kèm Excel', t2.ok ? '' : t2.loi)
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])
  const t3 = await taiLenCaNhan(chuA, hsA, { file: tepTu(png, 'anh.png'), loai: 'KHAC' })
  const h3 = t3.ok ? (await db.$queryRaw<{ trangThaiDoc: string }[]>`select "trangThaiDoc" from office_year_attachments where id = ${t3.id}`)[0] : null
  ok(h3?.trangThaiDoc === 'KHONG_HO_TRO', 'ảnh: lưu, đánh dấu chưa đọc chữ', h3?.trangThaiDoc)

  // ── 5. cùng một tệp ở hồ sơ B → cảnh báo trùng ở cả hai
  const t4 = await taiLenCaNhan(chuB, hsB, { file: tepTu(pdf, 'muon-cua-ban.pdf'), loai: 'MINH_CHUNG' })
  ok(t4.ok, 'B đính kèm cùng tệp', t4.ok ? '' : t4.loi)
  const ptA = await phanTichCaNhan((await layHoSoTheoId(hsA))!, cbA, { kiemTrung: true })
  const ptChu = await phanTichCaNhan((await layHoSoTheoId(hsA))!, cbA, { kiemTrung: false })
  ok(!ptChu?.kq.vanDe.some((v) => v.ma === 'MINH_CHUNG_TRUNG_NGUOI'), 'chế độ chính chủ: không dò trùng với hồ sơ người khác')

  // ── 5b. đua: hồ sơ B còn 1 chỗ trống (29/30) — 3 lượt tải song song chỉ 1 lượt thành công
  for (let i = 0; i < 28; i++) await db.$executeRaw`insert into office_year_attachments (id, "reviewId", nam, loai, "tenTep", "duoiTep", "kichThuoc", sha256, "duongDan", "trangThaiDoc", "taiLenById") values (${`smoke-mc-dem-${i}`}, ${hsB}, ${NAM}, 'KHAC', 'dem.txt', 'txt', 1, ${'0'.repeat(63) + (i % 10)}, ${`${NAM}/khong-co-${i}.txt`}, 'DA_DOC', ${chuB.id})`
  const song = await Promise.all([1, 2, 3].map((i) => taiLenCaNhan(chuB, hsB, { file: tepTu(Buffer.from(`lan ${i} nam ${NAM}`), `song-${i}.txt`), loai: 'KHAC' })))
  const soB = (await db.$queryRaw<{ n: number }[]>`select count(*)::int n from office_year_attachments where "reviewId"=${hsB} and "deletedAt" is null`)[0].n
  ok(song.filter((x) => x.ok).length === 1 && soB === 30, 'tải song song không vượt trần 30 tệp', `thành công ${song.filter((x) => x.ok).length}, tổng ${soB}`)
  ok(!!ptA?.kq.vanDe.some((v) => v.ma === 'MINH_CHUNG_TRUNG_NGUOI'), 'phát hiện tệp trùng giữa 2 hồ sơ')
  ok(ptA?.kq.ketLuan.muc === 'CHUA_DU', 'trùng tệp → kết luận "chưa đủ"', ptA?.kq.ketLuan.muc)
  ok(!!ptA?.kq.vanDe.some((v) => v.ma === 'MINH_CHUNG_KHONG_DOC_DUOC'), 'cảnh báo tệp ảnh không đọc được')
  ok((ptA?.kq.yChuaCanCu.length ?? 0) === 1 && (ptA?.kq.yCoCanCu.length ?? 0) === 1, 'tự đánh giá: 1 ý có căn cứ, 1 ý chưa có', JSON.stringify({ co: ptA?.kq.yCoCanCu, chua: ptA?.kq.yChuaCanCu }))
  ok(ptA?.kq.nhiemVuXongChuaMinhChung.length === 0, 'nhiệm vụ hoàn thành đã có minh chứng')
  const kt = await chayKiemTra((await layHoSoTheoId(hsA))!, cbA)
  ok(!kt.some((v) => v.ma === 'THIEU_MINH_CHUNG' && v.duLieu?.congViecId === cv.id), 'kiểm tra tự động không còn báo nhiệm vụ thiếu minh chứng')

  // ── 6. tải về: chính chủ được, người lạ 404
  if (t1.ok) {
    const d1 = await docTepTaiVe(chuA, t1.id); ok(d1.ok && d1.buf.equals(pdf), 'chính chủ tải về đúng nội dung')
    const d2 = await docTepTaiVe(nguoiLa, t1.id); ok(!d2.ok && d2.ma === 404, 'người lạ tải về → 404')
    const d3 = await docTepTaiVe(chuB, t1.id); ok(!d3.ok, 'đồng nghiệp B không tải được tệp hồ sơ A')
  }

  // ── 7. khoá theo bước: chính chủ hết quyền ở GUI_NHAN_XET, thư ký còn; TRINH_PHE_DUYET khoá tất cả
  await db.$executeRaw`update office_year_reviews set "trangThai"='GUI_NHAN_XET' where id=${hsA}`
  const k1 = await taiLenCaNhan(chuA, hsA, { file: tepTu(Buffer.from(`ghi chu ${NAM}`), 'a.txt'), loai: 'KHAC' })
  ok(!k1.ok, 'chính chủ không thêm tệp ở bước Gửi nhận xét')
  const k2 = await taiLenCaNhan(thuKy, hsA, { file: tepTu(Buffer.from(`Biên bản kiểm tra năm ${NAM}`), 'b.txt'), loai: 'MINH_CHUNG' })
  ok(k2.ok, 'thư ký tổng hợp bổ sung tệp ở bước Gửi nhận xét', k2.ok ? '' : k2.loi)
  if (t1.ok) {
    const x0 = await xoaTep(chuA, t1.id, 'thử'); ok(!x0.ok, 'chính chủ không gỡ được tệp sau khi đã gửi nhận xét')
    const x1 = await xoaTep(thuKy, t1.id, ''); ok(!x1.ok, 'gỡ tệp bắt buộc lý do')
    const x2 = await xoaTep(thuKy, t1.id, 'thử gỡ'); ok(x2.ok, 'thư ký gỡ tệp (xoá mềm)')
    const con = (await db.$queryRaw<{ n: number }[]>`select count(*)::int n from office_year_attachments where id=${t1.id} and "deletedAt" is not null and "lyDoXoa"='thử gỡ'`)[0].n
    ok(con === 1, 'xoá mềm còn lưu vết + lý do')
    const d4 = await docTepTaiVe(chuA, t1.id); ok(!d4.ok, 'tệp đã gỡ không tải về được')
  }
  await db.$executeRaw`update office_year_reviews set "trangThai"='TRINH_PHE_DUYET' where id=${hsA}`
  const soTepTruoc = (await db.$queryRaw<{ n: number }[]>`select count(*)::int n from office_year_attachments where "reviewId"=${hsA}`)[0].n
  const k3 = await taiLenCaNhan(thuKy, hsA, { file: tepTu(Buffer.from(`muon ${NAM}`), 'c.txt'), loai: 'KHAC' })
  const soTepSau = (await db.$queryRaw<{ n: number }[]>`select count(*)::int n from office_year_attachments where "reviewId"=${hsA}`)[0].n
  ok(!k3.ok && soTepTruoc === soTepSau, 'hồ sơ đã trình: không ai thêm tệp')

  // ── 8. tài liệu của phòng
  const td = await taoHoSoTapThe(thuKy, phong.id, NAM)
  if (td.ok) vet.dept.push(td.hoSo.id)
  ok(td.ok, 'lập hồ sơ tập thể thử')
  const ten = boDauAscii(phong.ten)
  const tp = await taiLenPhong(thuKy, phong.id, NAM, { file: tepTu(taoPdf([`BAO CAO TONG KET NAM ${NAM}`, ten, 'So: 20/BC-HTKT']), 'bao-cao-phong.pdf'), loai: 'BAO_CAO_PHONG' })
  ok(tp.ok, 'Văn phòng đính kèm báo cáo của phòng', tp.ok ? '' : tp.loi)
  const tpLa = await taiLenPhong(chuA, phong.id, NAM, { file: tepTu(pdf, 'x.pdf'), loai: 'BIEN_BAN' })
  ok(!tpLa.ok, 'chuyên viên không đính kèm tài liệu của phòng')
  // Tài liệu phòng trùng tệp với hồ sơ cá nhân B: chỉ người soạn/duyệt (kiemTrung) thấy cảnh báo trùng
  const tpTrung = await taiLenPhong(thuKy, phong.id, NAM, { file: tepTu(pdf, 'trung-ca-nhan.pdf'), loai: 'MINH_CHUNG' })
  ok(tpTrung.ok, 'phòng đính kèm tệp trùng hồ sơ cá nhân', tpTrung.ok ? '' : tpTrung.loi)
  const ppXem = await phanTichPhong(phong.id, NAM, { kiemTrung: false })
  ok(!ppXem?.kq.vanDe.some((v) => v.ma === 'MINH_CHUNG_TRUNG_NGUOI'), 'người chỉ xem trang phòng: không thấy cảnh báo trùng tệp')
  const ppQl = await phanTichPhong(phong.id, NAM, { kiemTrung: true })
  ok(!!ppQl?.kq.vanDe.some((v) => v.ma === 'MINH_CHUNG_TRUNG_NGUOI'), 'người soạn/duyệt trang phòng: thấy cảnh báo trùng tệp')
  if (tpTrung.ok) { const g = await xoaTep(thuKy, tpTrung.id, 'dọn ca thử trùng'); ok(g.ok, 'gỡ tệp trùng của phòng') }
  const pp = await phanTichPhong(phong.id, NAM, { kiemTrung: true })
  ok(!!pp && pp.tep.length === 1 && pp.caNhan.soHoSo >= 2 && pp.caNhan.coTep >= 2, 'phân tích phòng + đếm tệp hồ sơ cá nhân', JSON.stringify(pp?.caNhan))
  ok(!!pp?.kq.nhiemVuXongChuaMinhChung.some((x) => x.id === cv.id), 'báo cáo tự viết của phòng không tính là minh chứng nhiệm vụ')
} finally {
  const tepDon = await db.$queryRaw<{ duongDan: string }[]>`select "duongDan" from office_year_attachments where "reviewId" = any(${vet.hs}::text[]) or "deptReviewId" = any(${vet.dept}::text[])`
  if (vet.dept.length) await db.$executeRaw`delete from office_year_dept_reviews where id = any(${vet.dept}::text[])`
  if (vet.hs.length) await db.$executeRaw`delete from office_year_reviews where id = any(${vet.hs}::text[])`
  if (vet.cv.length) await db.congViec.deleteMany({ where: { id: { in: vet.cv } } })
  const conLai = (await db.$queryRaw<{ n: number }[]>`select count(*)::int n from office_year_attachments where nam = ${NAM}`)[0].n
  console.log(`\nĐã dọn: ${vet.hs.length} hồ sơ, ${vet.dept.length} hồ sơ tập thể, ${vet.cv.length} việc; tệp còn trong bảng năm ${NAM}: ${conLai}; ${tepDon.length} tệp trên đĩa thư mục tạm (xoá cùng thư mục).`)
  await db.$disconnect()
}
console.log(loi ? `\n${loi} kiểm tra KHÔNG đạt` : '\nTất cả kiểm tra đạt')
process.exit(loi ? 1 : 0)
