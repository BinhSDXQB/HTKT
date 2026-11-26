// KIỂM THỬ TÍCH HỢP RAG trên CSDL THỬ (*_ai_test) — AI-10. Không gọi API nhúng (véc-tơ tự tạo), không chạm CSDL thật.
//
//   node --import ../tools/test-support/register.mjs scripts/ai-content/kiem-thu-rag-pham-vi.mjs
//
// Chạy ĐÚNG câu lệnh SQL mà searchTaiLieu dùng (lib/rag/truy-van.ts) trong MỘT giao dịch rồi ROLLBACK → không để lại dữ liệu.
// Kiểm: người không thuộc Sở không bao giờ nhận đoạn NỘI BỘ; tài liệu xoá mềm / chưa nạp xong / đoạn chưa có véc-tơ
// không lọt; văn bản hết hiệu lực vẫn trả về KÈM trạng thái + văn bản thay thế để chatbot gắn nhãn.
import assert from 'node:assert/strict'
import { moPoolThu } from './_csdl-thu.mjs'
import { cauLenhTimKiem, phamViTheoQuyen, nhanHieuLuc } from '../../lib/rag/truy-van.ts'

const DIM = 1536
// Véc-tơ "một nóng" lệch nhẹ: mọi đoạn đều gần câu hỏi (cùng trục 0) để phép lọc — không phải độ gần — quyết định kết quả.
const vec = (lech) => { const v = new Array(DIM).fill(0); v[0] = 1; v[1 + lech] = 0.01; return `[${v.join(',')}]` }
const CAU_HOI = vec(0)

const pool = await moPoolThu()
const c = await pool.connect()
let dat = 0
const ca = async (ten, fn) => {
  try { await fn(); dat++; console.log('  ✔', ten) } catch (e) { console.log('  ✖', ten, '\n     ', e.message); process.exitCode = 1 }
}
try {
  await c.query('BEGIN')
  const tl = async (id, phamVi, trangThai, hieuLuc, thayTheBoi = null, xoa = false) => {
    await c.query(`INSERT INTO tai_lieu (id, "tieuDe", "phamVi", "trangThai", "tinhTrangHieuLuc", "thayTheBoi", "deletedAt", "updatedAt")
                   VALUES ($1, $2, $3, $4, $5, $6, $7, now())`, [id, `AI10 ${id}`, phamVi, trangThai, hieuLuc, thayTheBoi, xoa ? new Date() : null])
  }
  const doan = async (taiLieuId, i, coVecto = true) => {
    await c.query(`INSERT INTO tai_lieu_chunk (id, "taiLieuId", "chunkIndex", "noiDung", embedding) VALUES ($1, $2, $3, $4, $5::vector)`,
      [`${taiLieuId}-c${i}`, taiLieuId, i, `Đoạn ${i} của ${taiLieuId}`, coVecto ? vec(i + 1) : null])
  }
  // Chỉ xét tài liệu mẫu của ca này (CSDL thử có thể còn tài liệu mẫu khác)
  const timMau = async (phamViCho, topK = 20) => {
    const l = cauLenhTimKiem(phamViCho, topK)
    if (!l) return []
    const r = await c.query(l.sql, [CAU_HOI, ...phamViCho])
    return r.rows.filter((x) => x.taiLieuId.startsWith('ai10-'))
  }
  await tl('ai10-ck', 'CONG_KHAI', 'san_sang', 'con_hieu_luc'); await doan('ai10-ck', 0); await doan('ai10-ck', 1)
  await tl('ai10-nb', 'NOI_BO_SO', 'san_sang', 'con_hieu_luc'); await doan('ai10-nb', 0)
  await tl('ai10-het', 'CONG_KHAI', 'san_sang', 'het_hieu_luc', 'QĐ 1077/QĐ-BXD ngày 29/6/2026'); await doan('ai10-het', 0)
  await tl('ai10-xoa', 'CONG_KHAI', 'san_sang', 'con_hieu_luc', null, true); await doan('ai10-xoa', 0)
  await tl('ai10-dang', 'CONG_KHAI', 'dang_xu_ly', 'con_hieu_luc'); await doan('ai10-dang', 0)
  await tl('ai10-rong', 'CONG_KHAI', 'san_sang', 'con_hieu_luc'); await doan('ai10-rong', 0, false)

  await ca('người KHÔNG thuộc Sở: không bao giờ nhận đoạn NỘI BỘ', async () => {
    const kq = await timMau(phamViTheoQuyen(false))
    assert.ok(kq.length > 0, 'phải có kết quả công khai')
    assert.ok(kq.every((x) => x.phamVi === 'CONG_KHAI'), JSON.stringify(kq.map((x) => x.taiLieuId)))
    assert.ok(!kq.some((x) => x.taiLieuId === 'ai10-nb'))
  })
  await ca('tài khoản thuộc Sở: nhận cả NỘI BỘ', async () => {
    assert.ok((await timMau(phamViTheoQuyen(true))).some((x) => x.taiLieuId === 'ai10-nb'))
  })
  await ca('xoá mềm / đang xử lý / đoạn chưa có véc-tơ không lọt', async () => {
    const ids = new Set((await timMau(phamViTheoQuyen(true))).map((x) => x.taiLieuId))
    for (const k of ['ai10-xoa', 'ai10-dang', 'ai10-rong']) assert.ok(!ids.has(k), k)
    assert.deepEqual([...ids].sort(), ['ai10-ck', 'ai10-het', 'ai10-nb'])
  })
  await ca('văn bản hết hiệu lực vẫn trả về KÈM trạng thái + văn bản thay thế → nhãn ⛔ cho chatbot', async () => {
    const het = (await timMau(['CONG_KHAI'])).find((x) => x.taiLieuId === 'ai10-het')
    assert.ok(het, 'thiếu đoạn hết hiệu lực')
    assert.equal(het.tinhTrangHieuLuc, 'het_hieu_luc')
    assert.equal(het.thayTheBoi, 'QĐ 1077/QĐ-BXD ngày 29/6/2026')
    assert.match(nhanHieuLuc(het), /ĐÃ HẾT HIỆU LỰC — thay thế bởi QĐ 1077/)
  })
  await ca('giá trị phạm vi lạ / chuỗi tiêm SQL chỉ là tham số: không trả gì, không lỗi', async () => {
    assert.deepEqual(await timMau(["CONG_KHAI') OR 1=1 --"]), [])
    assert.deepEqual(await timMau([]), [])
  })
  await ca('topK giới hạn số đoạn trả về; thứ tự theo khoảng cách tăng dần', async () => {
    const l = cauLenhTimKiem(['CONG_KHAI', 'NOI_BO_SO'], 1)
    const r = (await c.query(l.sql, [CAU_HOI, 'CONG_KHAI', 'NOI_BO_SO'])).rows
    assert.equal(r.length, 1)
    const tat = await timMau(['CONG_KHAI', 'NOI_BO_SO'])
    const d = tat.map((x) => Number(x.distance))
    assert.deepEqual(d, [...d].sort((a, b) => a - b))
  })
} finally {
  // Codex AI-10 #7: rollback lỗi → HUỶ kết nối (release(err)), không trả về pool; vẫn kiểm sạch và đóng pool.
  let loiRollback = null
  try { await c.query('ROLLBACK') } catch (e) { loiRollback = e }
  c.release(loiRollback ?? undefined)
  if (loiRollback) { console.log('  ✖ ROLLBACK lỗi:', loiRollback.message); process.exitCode = 1 }
  try {
    const con = (await pool.query(`select count(*)::int n from tai_lieu where id like 'ai10-%'`)).rows[0].n
    console.log(con === 0 ? '  ✔ đã ROLLBACK, không còn dữ liệu mẫu' : `  ✖ còn ${con} tài liệu mẫu sau ROLLBACK`)
    if (con !== 0) process.exitCode = 1
  } finally {
    await pool.end()
  }
}
console.log(`\nRAG phạm vi trên CSDL thử: ${dat}/6 ca đạt`)
