// ĐO (CHỈ ĐỌC) tài liệu RAG mà nội dung chỉ gồm nhãn "[Trang n]" + khoảng trắng.
//
// Vì sao: lib/rag/extract.ts (và prisma/import-vbpl.mjs, sync-vbpl) từng chèn nhãn "[Trang i]"
// cho MỌI trang, nên PDF scan (không có lớp chữ) vẫn ra chuỗi khác rỗng → được nạp, nhúng
// véc-tơ, trạng thái 'san_sang' mà không có chữ nào. Chatbot không bao giờ tìm thấy các tệp này.
// Script khác với scripts/don-ban-ghi-tai-lieu-rong.mjs (bản ghi 0 đoạn): ở đây bản ghi CÓ đoạn
// nhưng đoạn chỉ là nhãn trang.
//
// Chạy (trong thư mục app):  node scripts/do-tai-lieu-chi-nhan-trang.mjs [--nguong=20]
//   --nguong: ngưỡng "gần rỗng" = số ký tự thật trung bình trên mỗi nhãn trang (mặc định 20).
// Không ghi CSDL: mọi truy vấn chạy trong giao dịch READ ONLY rồi ROLLBACK.
import 'dotenv/config'
import pg from 'pg'

const NGUONG = Number((process.argv.find((a) => a.startsWith('--nguong=')) || '').split('=')[1]) || 20
const c = new pg.Client({ connectionString: process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL })
await c.connect()
try {
  await c.query('BEGIN TRANSACTION READ ONLY')
  const { rows: tong } = await c.query(
    `SELECT "trangThai", count(*)::int AS n FROM tai_lieu WHERE "deletedAt" IS NULL GROUP BY 1 ORDER BY 1`
  )
  console.log('Tài liệu (chưa xoá mềm) theo trạng thái:', tong.map((r) => `${r.trangThai}=${r.n}`).join(', '))

  const { rows } = await c.query(
    `WITH g AS (
       SELECT t.id, t."tieuDe", t.nguon, t."trangThai", t."soChunk", t."soKyTu", t."createdAt",
              count(ch.id)::int AS so_doan,
              coalesce(sum(length(regexp_replace(regexp_replace(ch."noiDung", '\\[Trang \\d+\\]', '', 'g'), '\\s', '', 'g'))), 0)::int AS ky_tu_that,
              coalesce(sum((SELECT count(*) FROM regexp_matches(ch."noiDung", '\\[Trang \\d+\\]', 'g'))), 0)::int AS so_nhan
         FROM tai_lieu t
         JOIN tai_lieu_chunk ch ON ch."taiLieuId" = t.id
        WHERE t."deletedAt" IS NULL
        GROUP BY t.id)
     SELECT * FROM g
      WHERE ky_tu_that = 0 OR (so_nhan > 0 AND ky_tu_that::float / so_nhan < $1)
      ORDER BY ky_tu_that, "tieuDe"`,
    [NGUONG]
  )
  // Tự kiểm truy vấn: bao nhiêu tài liệu có đoạn, có nhãn trang, tỉ lệ ký tự thật/nhãn thấp nhất.
  const { rows: [tk] } = await c.query(
    `WITH g AS (
       SELECT t.id,
              coalesce(sum(length(regexp_replace(regexp_replace(ch."noiDung", '\\[Trang \\d+\\]', '', 'g'), '\\s', '', 'g'))), 0)::float AS ky_tu_that,
              coalesce(sum((SELECT count(*) FROM regexp_matches(ch."noiDung", '\\[Trang \\d+\\]', 'g'))), 0)::int AS so_nhan
         FROM tai_lieu t JOIN tai_lieu_chunk ch ON ch."taiLieuId" = t.id
        WHERE t."deletedAt" IS NULL GROUP BY t.id)
     SELECT count(*)::int AS co_doan, count(*) FILTER (WHERE so_nhan > 0)::int AS co_nhan,
            sum(so_nhan)::int AS tong_nhan, min(ky_tu_that / nullif(so_nhan, 0)) AS ti_le_min,
            min(ky_tu_that)::int AS ky_tu_min
       FROM g`
  )
  console.log(`Tự kiểm: ${tk.co_doan} tài liệu có đoạn · ${tk.co_nhan} có nhãn [Trang n] (tổng ${tk.tong_nhan} nhãn) · ký tự thật/nhãn thấp nhất ${tk.ti_le_min == null ? '—' : Math.round(tk.ti_le_min)} · ký tự thật ít nhất ${tk.ky_tu_min}`)
  const rong = rows.filter((r) => r.ky_tu_that === 0)
  const ganRong = rows.filter((r) => r.ky_tu_that > 0)
  const in1 = (r) =>
    `  - ${r.tieuDe}\n    tệp: ${r.nguon ?? '(không rõ)'} · ${r.trangThai} · ${r.so_doan} đoạn · ${r.so_nhan} nhãn trang · ${r.ky_tu_that} ký tự thật · tạo ${new Date(r.createdAt).toLocaleDateString('vi-VN')}`
  console.log(`\nRỖNG HẲN (chỉ nhãn trang + khoảng trắng): ${rong.length}`)
  for (const r of rong) console.log(in1(r))
  console.log(`\nGẦN RỖNG (< ${NGUONG} ký tự thật / nhãn trang — nghi scan có lớp chữ rác): ${ganRong.length}`)
  for (const r of ganRong) console.log(in1(r))
} finally {
  await c.query('ROLLBACK').catch(() => {})
  await c.end()
}
