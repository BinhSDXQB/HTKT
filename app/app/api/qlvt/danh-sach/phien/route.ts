/**
 * VT-07: nhận gói DANH SÁCH GIẤY (QLVT_DS_v1) do tiện ích lập ngay sau gói tổng hợp v3; trang HTKT gửi bằng phiên đăng nhập
 * của cán bộ, kèm `?syncId=` của gói v3 vừa gửi. Quyền như kênh PHIEN gửi số (app/api/qlvt/dong-bo/phien/route.ts): cán bộ
 * đang hoạt động thuộc trực tiếp Phòng QLVT và đang có token còn hiệu lực. CSDL (trigger 062) kiểm thêm: đúng người đẩy lần đó,
 * lần là gói v3, OK hoặc CHO_DUYET. Lõi: lib/qlvt/danh-sach-may-chu.ts.
 */
import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { xacThucApi } from '@/lib/auth'
import { daCai061, ghiLoi, kiemYeuCauGhi, PHONG_QLVT } from '@/lib/qlvt/dong-bo-may-chu'
import { traLoi } from '@/lib/qlvt/nhan-goi'
import { daCai062, nhanDanhSach } from '@/lib/qlvt/danh-sach-may-chu'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const RE_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

export async function POST(req: NextRequest) {
  try {
    const xt = await xacThucApi('qlvt/danh-sach/phien')
    if (xt.phanHoi) return xt.phanHoi
    if (!req.headers.get('origin')) return traLoi(403, { error: 'Yêu cầu thiếu Origin' })
    const sai = kiemYeuCauGhi(req)
    if (sai) return sai
    if (!(await daCai061()) || !(await daCai062())) return traLoi(503, { error: 'Chức năng danh sách giấy QLVT chưa được cài trên máy chủ', ma: 'CHUA_CAI' })
    const syncId = req.nextUrl.searchParams.get('syncId') ?? ''
    if (!RE_UUID.test(syncId)) return traLoi(400, { error: 'Thiếu hoặc sai syncId của gói số tổng hợp' })
    const r = await db.$queryRaw<{ isActive: boolean; ma: string | null; coQuyen: boolean }[]>`
      select u."isActive", tc.ma,
             exists (select 1 from qlvt_token t where t."userId" = u.id and t."thuHoiLuc" is null and t."hetHan" > now()) as "coQuyen"
      from users u left join to_chuc tc on tc.id = u."toChucId" where u.id = ${xt.user.id}`
    if (!r[0]?.isActive || r[0].ma !== PHONG_QLVT) {
      return traLoi(403, { error: 'Chỉ cán bộ đang công tác tại Phòng Quản lý vận tải được gửi danh sách QLVT' })
    }
    if (!r[0].coQuyen) return traLoi(403, { error: 'Chưa được cấp quyền đồng bộ (token)', ma: 'CHUA_CO_QUYEN' })
    return await nhanDanhSach(req, xt.user.id, syncId)
  } catch (e) {
    ghiLoi('lỗi không lường trước (danh sách)', e)
    return traLoi(500, { error: 'Lỗi máy chủ; dữ liệu cũ giữ nguyên' })
  }
}
