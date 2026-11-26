// Phần THUẦN của tra cứu kho tài liệu (không gọi CSDL, không gọi API nhúng) — tách 26/11/2026 (AI-10) để kiểm thử:
//  - câu lệnh SQL lọc theo phạm vi/trạng thái (chạy thật trên CSDL thử với véc-tơ tự tạo),
//  - phạm vi được tra theo quyền, nhãn hiệu lực gắn trên từng đoạn trích cho chatbot.

export type PhamVi = 'CONG_KHAI' | 'NOI_BO_SO'

/** Tài khoản thuộc Sở/admin tra được cả NỘI BỘ; còn lại chỉ CÔNG KHAI. */
export const phamViTheoQuyen = (coQuyenNoiBo: boolean): PhamVi[] => (coQuyenNoiBo ? ['CONG_KHAI', 'NOI_BO_SO'] : ['CONG_KHAI'])

/** topK trong [1, 20]; mặc định 6. */
export const gioiHanTopK = (k?: number) => Math.min(Math.max(Math.trunc(Number.isFinite(k) ? (k as number) : 6), 1), 20)

/**
 * SQL tìm top-K đoạn gần nghĩa. Tham số: $1 = véc-tơ câu hỏi (chuỗi '[..]'), $2.. = phạm vi cho phép.
 * Chỉ tài liệu chưa xoá, đã nạp xong (`san_sang`), đúng phạm vi, đoạn đã có véc-tơ.
 * Phạm vi rỗng → `null` (không truy vấn: không có quyền đọc gì).
 */
export function cauLenhTimKiem(phamViCho: string[], topK?: number): { sql: string; soThamSo: number } | null {
  if (!phamViCho.length) return null
  const k = gioiHanTopK(topK)
  const inParams = phamViCho.map((_, i) => `$${i + 2}`).join(', ')
  const sql = `SELECT c."taiLieuId"  AS "taiLieuId",
            d."tieuDe"     AS "tieuDe",
            d.nguon        AS nguon,
            d.loai         AS loai,
            d."phamVi"     AS "phamVi",
            c."viTri"      AS "viTri",
            c."chunkIndex" AS "chunkIndex",
            c."noiDung"    AS "noiDung",
            d."tinhTrangHieuLuc" AS "tinhTrangHieuLuc",
            d."thayTheBoi"       AS "thayTheBoi",
            (c.embedding <=> $1::vector) AS distance
       FROM tai_lieu_chunk c
       JOIN tai_lieu d ON d.id = c."taiLieuId"
      WHERE d."deletedAt" IS NULL
        AND d."trangThai" = 'san_sang'
        AND d."phamVi" IN (${inParams})
        AND c.embedding IS NOT NULL
      ORDER BY c.embedding <=> $1::vector
      LIMIT ${k}`
  return { sql, soThamSo: phamViCho.length + 1 }
}

/** Nhãn hiệu lực gắn ngay trên đoạn trích để model không viện dẫn văn bản hết hiệu lực làm căn cứ hiện hành (mig 043). */
export function nhanHieuLuc(h: { tinhTrangHieuLuc: string; thayTheBoi: string | null }): string {
  if (h.tinhTrangHieuLuc === 'het_hieu_luc') {
    return ` ⛔ ĐÃ HẾT HIỆU LỰC${h.thayTheBoi ? ` — thay thế bởi ${h.thayTheBoi}` : ''}. KHÔNG dùng làm căn cứ hiện hành.`
  }
  if (h.tinhTrangHieuLuc === 'du_thao') return ' ⚠️ MỚI LÀ DỰ THẢO — chưa có hiệu lực thi hành.'
  if (h.tinhTrangHieuLuc === 'can_kiem_chung') return ' ⚠️ CHƯA XÁC MINH HIỆU LỰC — nhắc người dùng đối chiếu bản chính thức.'
  return ''
}
