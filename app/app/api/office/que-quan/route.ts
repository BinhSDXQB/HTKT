import { NextRequest, NextResponse } from 'next/server'
import { xacThucApiQuyen, canAccessOffice } from '@/lib/auth'
import { convertQueQuan } from '@/lib/que-quan'

// Gợi ý chuyển đổi địa danh trước → sau hợp nhất (NQ 1680/NQ-UBTVQH15)
export async function GET(req: NextRequest) {
  // xacThucApiQuyen: 401 chưa đăng nhập · 403 thiếu quyền · 500 lỗi hạ tầng (Codex AI-10 #6, 26/11/2026)
  const xt = await xacThucApiQuyen('office/que-quan', canAccessOffice, 'Không có quyền truy cập Văn phòng Sở')
  if (xt.phanHoi) return xt.phanHoi
  const truoc = req.nextUrl.searchParams.get('truoc') ?? ''
  return NextResponse.json({ sau: convertQueQuan(truoc) })
}
