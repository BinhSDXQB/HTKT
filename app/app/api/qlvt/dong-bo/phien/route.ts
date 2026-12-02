/**
 * VT-05 kênh PHIEN (02/12/2026): tiện ích trình duyệt "Lấy số QLVT" lập gói trong tab QLVT đã đăng nhập (chỉ đọc) và trả
 * gói về trang HTKT; trang HTKT gửi gói lên đây bằng PHIÊN ĐĂNG NHẬP của cán bộ (không token, không CORS).
 * Nghiên cứu: docs/qlvt/NGHIEN_CUU_LAY_TRUC_TIEP_QLVT.md (K2). Lõi xử lý dùng chung: lib/qlvt/nhan-goi.ts.
 *
 * Quyền: tài khoản đang hoạt động, thuộc TRỰC TIẾP Phòng QLVT (to_chuc.ma) VÀ đang có token còn hiệu lực (quyền đồng bộ
 * do lãnh đạo phòng cấp, thu hồi được — tiện ích không dùng giá trị token). Lãnh đạo Sở/quản trị không thuộc phòng thì không
 * đẩy. CSDL (trigger 061) kiểm lại cả hai điều này. Yêu cầu ghi bằng cookie: bắt buộc có Origin + JSON + host hệ thống.
 * Lưu ý: máy chủ KHÔNG chứng minh được gói đến từ QLVT (như kênh token); số là "do cán bộ đồng bộ", còn ngưỡng biến động
 * và duyệt của lãnh đạo phòng là lớp kiểm soát.
 */
import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { xacThucApi } from '@/lib/auth'
import { daCai061, ghiLoi, kiemYeuCauGhi, PHONG_QLVT } from '@/lib/qlvt/dong-bo-may-chu'
import { nhanGoiQlvt, traLoi } from '@/lib/qlvt/nhan-goi'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  try {
    const xt = await xacThucApi('qlvt/dong-bo/phien')
    if (xt.phanHoi) return xt.phanHoi
    // Yêu cầu ghi bằng cookie: bắt buộc có Origin (trang HTKT luôn gửi) rồi mới so host (Codex K2 #4).
    if (!req.headers.get('origin')) return traLoi(403, { error: 'Yêu cầu thiếu Origin' })
    const sai = kiemYeuCauGhi(req)
    if (sai) return sai
    if (!(await daCai061())) return traLoi(503, { error: 'Chức năng đồng bộ QLVT chưa được cài đặt trên máy chủ' })
    const r = await db.$queryRaw<{ isActive: boolean; ma: string | null; coQuyen: boolean }[]>`
      select u."isActive", tc.ma,
             exists (select 1 from qlvt_token t where t."userId" = u.id and t."thuHoiLuc" is null and t."hetHan" > now()) as "coQuyen"
      from users u left join to_chuc tc on tc.id = u."toChucId" where u.id = ${xt.user.id}`
    if (!r[0]?.isActive || r[0].ma !== PHONG_QLVT) {
      return traLoi(403, { error: 'Chỉ cán bộ đang công tác tại Phòng Quản lý vận tải được đồng bộ số liệu QLVT' })
    }
    // Quyền đồng bộ = đang có token còn hiệu lực do lãnh đạo phòng cấp (giữ cửa cấp quyền như kênh Excel; Codex K2 #1).
    if (!r[0].coQuyen) {
      return traLoi(403, { error: 'Chưa được cấp quyền đồng bộ: nhờ lãnh đạo phòng cấp token (trang Token đồng bộ), không cần nhập token vào tiện ích', ma: 'CHUA_CO_QUYEN' })
    }
    return await nhanGoiQlvt(req, { kenh: 'PHIEN', tokenId: null, userId: xt.user.id })
  } catch (e) {
    ghiLoi('lỗi không lường trước (kênh phiên)', e)
    return traLoi(500, { error: 'Lỗi máy chủ; dữ liệu cũ giữ nguyên' })
  }
}
