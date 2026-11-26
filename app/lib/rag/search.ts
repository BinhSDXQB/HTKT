import 'server-only'
import { db } from '@/lib/db'
import { embedQuery, toVectorLiteral } from './embeddings'
import { cauLenhTimKiem } from './truy-van'

export type SearchHit = {
  taiLieuId: string
  tieuDe: string
  nguon: string | null
  loai: string
  phamVi: string
  viTri: string | null
  chunkIndex: number
  noiDung: string
  distance: number
  /** con_hieu_luc | het_hieu_luc | du_thao | can_kiem_chung (mig 043) */
  tinhTrangHieuLuc: string
  /** Số hiệu văn bản thay thế, khi tài liệu đã hết hiệu lực */
  thayTheBoi: string | null
}

/**
 * Tìm top-K đoạn gần nghĩa nhất với câu hỏi, CHỈ trong các phạm vi được phép
 * (phamViCho). Trả về kèm khoảng cách cosine để caller lọc ngưỡng nếu cần.
 */
export async function searchTaiLieu(opts: {
  query: string
  phamViCho: string[]
  topK?: number
}): Promise<SearchHit[]> {
  const { query, phamViCho } = opts
  const lenh = cauLenhTimKiem(phamViCho, opts.topK)
  if (!query.trim() || !lenh) return []

  const qvec = toVectorLiteral(await embedQuery(query))
  // pgvector HNSW: mặc định ef_search=40. Truy vấn này còn LỌC thêm theo phamVi /
  // trạng thái tài liệu sau khi index trả top-K, nên ef thấp dễ trả về THIẾU đoạn.
  // Nâng ef_search trong phạm vi transaction (SET LOCAL) để đủ ứng viên mà vẫn nhanh.
  // SQL ở `truy-van.ts` (hàm thuần, có kiểm thử trên CSDL thử — AI-10).
  const rows = await db.$transaction(async (tx) => {
    await tx.$executeRawUnsafe('SET LOCAL hnsw.ef_search = 100')
    return tx.$queryRawUnsafe<Array<Omit<SearchHit, 'distance'> & { distance: number }>>(lenh.sql, qvec, ...phamViCho)
  })

  return rows.map((r) => ({ ...r, distance: Number(r.distance) }))
}
