/**
 * VT-05 kênh TOKEN: nhận gói số liệu TỔNG HỢP QLVT do cán bộ Phòng QLVT đồng bộ từ Excel (Phuhieu_VBA, ModDongBoHTKT).
 * Cần migration 061 (app/prisma/migrations_manual/061_qlvt_dong_bo.sql); chưa cài thì trả 503.
 * Xác thực token TRƯỚC khi đọc body; phần còn lại dùng chung với kênh PHIEN: lib/qlvt/nhan-goi.ts.
 */
import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { docToken, bamToken } from '@/lib/qlvt/dong-bo'
import { daCai061, ghiLoi, PHONG_QLVT } from '@/lib/qlvt/dong-bo-may-chu'
import { nhanGoiQlvt, traLoi, type NguoiDay } from '@/lib/qlvt/nhan-goi'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

async function kiemToken(token: string): Promise<NguoiDay | null> {
  const r = await db.$queryRaw<{ id: string; userId: string; conHan: boolean; isActive: boolean; ma: string | null }[]>`
    select t.id, t."userId", (t."thuHoiLuc" is null and t."hetHan" > now()) as "conHan", u."isActive", tc.ma
    from qlvt_token t
    join users u on u.id = t."userId"
    left join to_chuc tc on tc.id = u."toChucId"
    where t."tokenHash" = ${bamToken(token)}`
  const t = r[0]
  if (!t || !t.conHan || !t.isActive || t.ma !== PHONG_QLVT) return null
  return { kenh: 'TOKEN', tokenId: t.id, userId: t.userId }
}

export async function POST(req: NextRequest) {
  try {
    if (!(await daCai061())) return traLoi(503, { error: 'Chức năng đồng bộ QLVT chưa được cài đặt trên máy chủ' })
    const token = docToken(req.headers.get('authorization'))
    if (!token) return traLoi(401, { error: 'Thiếu hoặc sai token đồng bộ' })
    const nd = await kiemToken(token)
    if (!nd) return traLoi(401, { error: 'Token không hợp lệ, hết hạn, đã thu hồi, hoặc tài khoản không còn quyền đồng bộ' })
    return await nhanGoiQlvt(req, nd)
  } catch (e) {
    ghiLoi('lỗi không lường trước', e)
    return traLoi(500, { error: 'Lỗi máy chủ; dữ liệu cũ giữ nguyên' })
  }
}
