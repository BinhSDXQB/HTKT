import { test } from 'node:test'
import assert from 'node:assert/strict'
import { phanTichTep, tongHopMinhChung, tachYKhangDinh, duoiHopLe, dauTepKhopDuoi, tuKhoa, type TepDaPhanTich, type NguCanhPhanTich } from './minh-chung'

const ctx: NguCanhPhanTich = {
  nam: 2026, ten: 'Nguyễn Văn An',
  congViec: [
    { id: 'c1', tieuDe: 'Thẩm định thiết kế cầu Hiền Lương' },
    { id: 'c2', tieuDe: 'Dự thảo quy chế quản lý cây xanh đô thị' },
    { id: 'c3', tieuDe: 'Kiểm tra chiếu sáng công cộng phường Đông Hà' },
  ],
}
const docTep = (id: string, noiDung: string, o: Partial<TepDaPhanTich> = {}): TepDaPhanTich => {
  const t = { id, tenTep: `${id}.pdf`, loai: 'MINH_CHUNG' as const, trangThaiDoc: 'DA_DOC' as const, noiDung, sha256: id.padEnd(64, '0'), ...o }
  return { ...t, phanTich: phanTichTep(t, ctx) }
}

test('đuôi + đầu tệp: chặn đổi đuôi', () => {
  assert.equal(duoiHopLe('bao cao.PDF'), 'pdf')
  assert.equal(duoiHopLe('virus.exe'), null)
  assert.equal(duoiHopLe('pdf'), null)
  assert.ok(dauTepKhopDuoi(new TextEncoder().encode('%PDF-1.7'), 'pdf'))
  assert.ok(!dauTepKhopDuoi(new Uint8Array([0x4d, 0x5a, 0, 0]), 'pdf'))
  assert.ok(!dauTepKhopDuoi(new Uint8Array([0x41, 0, 0x42]), 'txt'))
})

test('từ khoá bỏ dấu, bỏ hư từ', () => {
  assert.deepEqual(tuKhoa('Thẩm định thiết kế của cầu'), ['tham', 'dinh', 'thiet', 'ke', 'cau'])
})

test('phân tích tệp tốt: đúng năm, có tên, khớp nhiệm vụ, có số hiệu → tin cậy cao', () => {
  const t = docTep('a', 'SỞ XÂY DỰNG\nSố: 125/TB-SXD\nV/v kết quả thẩm định thiết kế cầu Hiền Lương\nNgày 12/5/2026, chuyên viên Nguyễn Văn An đã hoàn thành.')
  assert.equal(t.phanTich.thuocNam, 'CO')
  assert.equal(t.phanTich.coTen, true)
  assert.deepEqual(t.phanTich.nhiemVuKhop.map((x) => x.id), ['c1'])
  assert.ok(t.phanTich.soHieu.includes('125/TB-SXD'))
  assert.match(t.phanTich.trichYeu ?? '', /V\/v kết quả thẩm định/)
  assert.equal(t.phanTich.doTinCay, 'CAO')
})

test('tệp năm khác, gắn sai việc → tin cậy thấp', () => {
  const t = docTep('b', 'Báo cáo năm 2024 về chiếu sáng công cộng phường Đông Hà', { congViecId: 'c2' })
  assert.equal(t.phanTich.thuocNam, 'KHONG')
  assert.equal(t.phanTich.ganDungViec, false)
  assert.equal(t.phanTich.doTinCay, 'THAP')
})

test('số tiền không bị nhận nhầm là năm', () => {
  const t = docTep('c', 'Giá trị 1.2026.000 đồng; 12,2026 tỷ')
  assert.deepEqual(t.phanTich.namNhac, [])
})

test('tệp scan không đọc được: không khẳng định gì, cảnh báo', () => {
  const t = docTep('d', '', { trangThaiDoc: 'KHONG_DOC_DUOC', ghiChuDoc: 'bản scan' })
  assert.equal(t.phanTich.coTen, null)
  assert.equal(t.phanTich.doTinCay, 'THAP')
  const kq = tongHopMinhChung({ nam: 2026, doiTuong: 'CA_NHAN', ten: ctx.ten, tep: [t], congViec: [] })
  assert.ok(kq.vanDe.some((v) => v.ma === 'MINH_CHUNG_KHONG_DOC_DUOC'))
  assert.equal(kq.ketLuan.muc, 'CHUA_DU')
})

test('tổng hợp: nhiệm vụ thiếu minh chứng, ý tự đánh giá chưa có căn cứ, kết luận không phải xếp loại', () => {
  const a = docTep('a', 'Năm 2026 Nguyễn Văn An thẩm định thiết kế cầu Hiền Lương, Số: 12/SXD-HTKT')
  const tuBc = docTep('tu', 'Năm 2026 tôi chủ trì dự thảo quy chế quản lý cây xanh đô thị trình UBND tỉnh ban hành', { loai: 'BAO_CAO_CA_NHAN' })
  const kq = tongHopMinhChung({
    nam: 2026, doiTuong: 'CA_NHAN', ten: ctx.ten, tep: [a, tuBc],
    congViec: [
      { id: 'c1', tieuDe: ctx.congViec[0].tieuDe, trangThai: 'HOAN_THANH', soTepCongViec: 0 },
      { id: 'c2', tieuDe: ctx.congViec[1].tieuDe, trangThai: 'HOAN_THANH', soTepCongViec: 0 },
      { id: 'c3', tieuDe: ctx.congViec[2].tieuDe, trangThai: 'DANG_LAM', soTepCongViec: 0 },
    ],
    tuDanhGia: 'Tôi đã hoàn thành thẩm định thiết kế cầu Hiền Lương đúng hạn. Chủ trì dự thảo quy chế quản lý cây xanh đô thị trình UBND tỉnh ban hành.',
  })
  // c2 chỉ có trong báo cáo tự viết → KHÔNG tính là minh chứng cho nhiệm vụ, cũng không làm căn cứ cho ý tự đánh giá
  assert.ok(kq.nhiemVuCoMinhChung.some((x) => x.id === 'c1'))
  assert.deepEqual(kq.nhiemVuXongChuaMinhChung.map((x) => x.id), ['c2'])
  assert.ok(!kq.nhiemVuXongChuaMinhChung.some((x) => x.id === 'c3'), 'việc đang làm không bị kể là thiếu minh chứng')
  assert.equal(kq.yCoCanCu.length, 1)
  assert.equal(kq.yChuaCanCu.length, 1)
  assert.ok(kq.vanDe.some((v) => v.ma === 'TU_DANH_GIA_KHONG_CO_CAN_CU'))
  assert.ok(kq.ketLuan.noiDung.some((x) => /KHÔNG phải kết luận xếp loại/.test(x)))
})

test('tệp trùng với hồ sơ khác → chưa đủ', () => {
  const a = docTep('a', 'Năm 2026 Nguyễn Văn An thẩm định thiết kế cầu Hiền Lương')
  const kq = tongHopMinhChung({ nam: 2026, doiTuong: 'CA_NHAN', ten: ctx.ten, tep: [a], congViec: [{ id: 'c1', tieuDe: ctx.congViec[0].tieuDe, trangThai: 'HOAN_THANH', soTepCongViec: 0 }], trungHoSoKhac: { [a.sha256]: 2 } })
  assert.ok(kq.vanDe.some((v) => v.ma === 'MINH_CHUNG_TRUNG_NGUOI'))
  assert.equal(kq.ketLuan.muc, 'CHUA_DU')
})

test('đủ minh chứng → DAY_DU; không có gì → CHUA_CO', () => {
  const a = docTep('a', 'Năm 2026 Nguyễn Văn An thẩm định thiết kế cầu Hiền Lương, Số: 12/SXD-HTKT')
  assert.equal(tongHopMinhChung({ nam: 2026, doiTuong: 'CA_NHAN', ten: ctx.ten, tep: [a], congViec: [{ id: 'c1', tieuDe: ctx.congViec[0].tieuDe, trangThai: 'HOAN_THANH', soTepCongViec: 0 }] }).ketLuan.muc, 'DAY_DU')
  assert.equal(tongHopMinhChung({ nam: 2026, doiTuong: 'CA_NHAN', ten: ctx.ten, tep: [], congViec: [] }).ketLuan.muc, 'CHUA_CO')
})

test('tách ý khẳng định bỏ câu ngắn/chung chung', () => {
  const y = tachYKhangDinh('- Chấp hành tốt.\n- Hoàn thành 12 hồ sơ thẩm định thiết kế công trình giao thông đúng hạn.\nLuôn đoàn kết.')
  assert.equal(y.length, 1)
  assert.match(y[0], /12 hồ sơ/)
})

test('ZIP: chặn bom nén theo kích thước giải nén khai báo, cho qua tệp bình thường', async () => {
  const { kiemTraZip } = await import('./minh-chung')
  const XLSX = await import('xlsx')
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['a', 1]]), 'S')
  const that = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer
  assert.equal(kiemTraZip(that).ok, true)
  // Một mục thư mục trung tâm khai giải nén 2 GB + bản ghi kết thúc
  const cd = Buffer.alloc(46 + 1); cd.writeUInt32LE(0x02014b50, 0); cd.writeUInt32LE(0x7fffffff, 24); cd.writeUInt16LE(1, 28); cd.write('a', 46)
  const eocd = Buffer.alloc(22); eocd.writeUInt32LE(0x06054b50, 0); eocd.writeUInt16LE(1, 8); eocd.writeUInt16LE(1, 10); eocd.writeUInt32LE(cd.length, 12); eocd.writeUInt32LE(4, 16)
  const bom = Buffer.concat([Buffer.from('PK\x03\x04'), cd, eocd])
  const r = kiemTraZip(bom)
  assert.equal(r.ok, false)
  assert.equal(kiemTraZip(Buffer.from('PK\x03\x04 khong co thu muc')).ok, false)
})

test('kết luận: chỉ có báo cáo tự viết → chưa đủ; có nguồn độc lập nhưng không có gì đối chiếu → không "đầy đủ"', () => {
  const tuBc = docTep('tu', 'Năm 2026 Nguyễn Văn An thẩm định thiết kế cầu Hiền Lương, Số: 12/SXD-HTKT', { loai: 'BAO_CAO_CA_NHAN' })
  assert.equal(tongHopMinhChung({ nam: 2026, doiTuong: 'CA_NHAN', ten: ctx.ten, tep: [tuBc], congViec: [] }).ketLuan.muc, 'CHUA_DU')
  const a = docTep('a', 'Năm 2026 Nguyễn Văn An thẩm định thiết kế cầu Hiền Lương, Số: 12/SXD-HTKT')
  assert.equal(tongHopMinhChung({ nam: 2026, doiTuong: 'CA_NHAN', ten: ctx.ten, tep: [a], congViec: [] }).ketLuan.muc, 'TUONG_DOI')
})
