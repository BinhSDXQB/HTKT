/**
 * VT-05: token đồng bộ QLVT (riêng từng cán bộ, từng máy). CSDL chỉ giữ SHA-256; token đọc được chỉ trả MỘT LẦN khi cấp.
 * GET: lãnh đạo phòng QLVT / lãnh đạo Sở / quản trị xem mọi token; cán bộ phòng xem token của mình.
 *      Token còn hiệu lực luôn đứng đầu (không bị đẩy khỏi giới hạn 500 dòng); kèm tổng số.
 * POST: cấp token cho cán bộ Phòng QLVT đang hoạt động (chỉ lãnh đạo phòng / lãnh đạo Sở / quản trị).
 * Thời điểm đọc qua qlvt_iso() (Prisma $queryRaw đọc timestamptz lệch 7 giờ — xem lib/ai-content/kho.ts).
 */
import { randomUUID } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { xacThucApiQuyen } from '@/lib/auth'
import { taoToken, chuanTen } from '@/lib/qlvt/dong-bo'
import { daCai061, coTheXem, coTheDuyet, ghiLoi, kiemYeuCauGhi, docDoiTuong, PHONG_QLVT } from '@/lib/qlvt/dong-bo-may-chu'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const SO_NGAY_TOI_DA = 180
const GIOI_HAN_DONG = 500
const KHONG_LUU = { 'Cache-Control': 'no-store' }

export type DongToken = {
  id: string; userId: string; tenNguoi: string; thietBi: string; tienTo: string
  taoLuc: string; taoBoi: string; hetHan: string; thuHoiLuc: string | null; lyDoThuHoi: string | null; lanDungCuoi: string | null
  conHieuLuc: boolean
}

export async function GET() {
  const xt = await xacThucApiQuyen('qlvt/token', coTheXem)
  if (xt.phanHoi) return xt.phanHoi
  try {
    if (!(await daCai061())) return NextResponse.json({ error: 'Chưa cài chức năng đồng bộ QLVT' }, { status: 503 })
    const quanLy = await coTheDuyet(xt.user)
    const [rows, tong] = await Promise.all([
      db.$queryRaw<DongToken[]>`
        select t.id, t."userId", u.name as "tenNguoi", t."thietBi", t."tienTo", qlvt_iso(t."taoLuc") as "taoLuc", ub.name as "taoBoi",
               qlvt_iso(t."hetHan") as "hetHan", qlvt_iso(t."thuHoiLuc") as "thuHoiLuc", t."lyDoThuHoi",
               qlvt_iso(t."lanDungCuoi") as "lanDungCuoi", (t."thuHoiLuc" is null and t."hetHan" > now()) as "conHieuLuc"
        from qlvt_token t join users u on u.id = t."userId" join users ub on ub.id = t."taoBoiId"
        where ${quanLy} or t."userId" = ${xt.user.id}
        order by (t."thuHoiLuc" is null and t."hetHan" > now()) desc, t."taoLuc" desc limit ${GIOI_HAN_DONG}`,
      db.$queryRaw<{ n: number }[]>`select count(*)::int as n from qlvt_token t where ${quanLy} or t."userId" = ${xt.user.id}`,
    ])
    return NextResponse.json({ quanLy, tong: tong[0]?.n ?? 0, tokens: rows }, { headers: KHONG_LUU })
  } catch (e) {
    ghiLoi('lỗi đọc token', e)
    return NextResponse.json({ error: 'Lỗi máy chủ' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  const xt = await xacThucApiQuyen('qlvt/token', coTheDuyet, 'Chỉ lãnh đạo Phòng QLVT, lãnh đạo Sở hoặc quản trị được cấp token')
  if (xt.phanHoi) return xt.phanHoi
  const sai = kiemYeuCauGhi(req)
  if (sai) return sai
  const b = await docDoiTuong(req)
  if (!b) return NextResponse.json({ error: 'Body phải là đối tượng JSON' }, { status: 400 })
  const userId = typeof b.userId === 'string' ? b.userId : ''
  const thietBi = chuanTen(b.thietBi)
  const soNgay = b.soNgay
  if (!userId || !thietBi || thietBi.length > 100) {
    return NextResponse.json({ error: 'Thiếu người nhận hoặc tên máy (tối đa 100 ký tự)' }, { status: 400 })
  }
  if (typeof soNgay !== 'number' || !Number.isInteger(soNgay) || soNgay < 1 || soNgay > SO_NGAY_TOI_DA) {
    return NextResponse.json({ error: `Số ngày hiệu lực phải từ 1 đến ${SO_NGAY_TOI_DA}` }, { status: 400 })
  }
  try {
    if (!(await daCai061())) return NextResponse.json({ error: 'Chưa cài chức năng đồng bộ QLVT' }, { status: 503 })
    const t = taoToken()
    const id = randomUUID()
    const kq = await db.$transaction(async (tx) => {
      // Kiểm người nhận NGAY TRONG giao dịch, khoá dòng user để khoá tài khoản / chuyển phòng không chen giữa (Codex v3 #8).
      const nguoi = await tx.$queryRaw<{ isActive: boolean; ma: string | null }[]>`
        select u."isActive", tc.ma from users u left join to_chuc tc on tc.id = u."toChucId" where u.id = ${userId} for share of u`
      if (!nguoi[0] || !nguoi[0].isActive || nguoi[0].ma !== PHONG_QLVT) return null
      // Hạn tính từ giờ CSDL (trigger đặt taoLuc = clock_timestamp()); trừ 1 phút để luôn thoả CHECK ≤ 180 ngày.
      const r = await tx.$queryRaw<{ hetHan: string }[]>`
        insert into qlvt_token (id, "userId", "thietBi", "tokenHash", "tienTo", "taoBoiId", "hetHan")
        values (${id}, ${userId}, ${thietBi}, ${t.hash}, ${t.tienTo}, ${xt.user.id},
                clock_timestamp() + make_interval(days => ${soNgay}) - interval '1 minute')
        returning qlvt_iso("hetHan") as "hetHan"`
      await tx.auditLog.create({
        data: { userId: xt.user.id, action: 'QLVT_CAP_TOKEN', module: 'qlvt', targetId: id, targetType: 'qlvt_token',
          detail: JSON.stringify({ nguoiNhan: userId, thietBi, soNgay, tienTo: t.tienTo }) },
      })
      return r[0]
    })
    if (!kq) return NextResponse.json({ error: 'Chỉ cấp token cho cán bộ Phòng QLVT đang hoạt động' }, { status: 400 })
    // Token đọc được chỉ có trong phản hồi này; không ghi log, không lưu.
    return NextResponse.json({ id, token: t.token, tienTo: t.tienTo, hetHan: kq.hetHan }, { status: 201, headers: KHONG_LUU })
  } catch (e) {
    ghiLoi('lỗi cấp token', e)
    return NextResponse.json({ error: 'Lỗi máy chủ khi cấp token' }, { status: 500 })
  }
}
