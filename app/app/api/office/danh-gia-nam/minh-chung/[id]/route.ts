import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth'
import { docTepTaiVe } from '@/lib/danh-gia-nam/may-chu-minh-chung'

// Tải về một tệp minh chứng của hồ sơ đánh giá cuối năm. Quyền kiểm trong docTepTaiVe (quyền xem hồ sơ);
// không có quyền / không có tệp trả cùng 404 để không lộ tệp có tồn tại hay không.
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  let user
  try { user = await requireAuth() } catch { return NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }
  const { id } = await params
  const r = await docTepTaiVe(user, id)
  if (!r.ok) return NextResponse.json({ error: r.ma === 410 ? 'Tệp không còn trên máy chủ' : r.ma === 503 ? 'Chưa sẵn sàng' : 'Không tìm thấy' }, { status: r.ma })
  return new NextResponse(new Uint8Array(r.buf), {
    headers: {
      'Content-Type': r.mime,
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(r.ten)}`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    },
  })
}
