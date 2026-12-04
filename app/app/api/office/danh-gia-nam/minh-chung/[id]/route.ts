import { NextRequest, NextResponse } from 'next/server'
import { xacThucApi } from '@/lib/auth'
import { docTepTaiVe } from '@/lib/danh-gia-nam/may-chu-minh-chung'

// Tải về một tệp minh chứng của hồ sơ đánh giá cuối năm. Quyền kiểm trong docTepTaiVe (quyền xem hồ sơ);
// không có quyền / không có tệp trả cùng 404 để không lộ tệp có tồn tại hay không.
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const xt = await xacThucApi('office/danh-gia-nam/minh-chung/[id]')
  if (xt.phanHoi) return xt.phanHoi
  const user = xt.user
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
