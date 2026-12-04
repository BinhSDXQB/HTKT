import 'server-only'

/**
 * VT-05: phần dùng chung phía máy chủ cho đồng bộ số liệu QLVT (kiểm đã cài 061, quyền xem/duyệt/quản lý token).
 * Thiết kế: docs/qlvt/QLVT_BAO_CAO_TU_DONG_THIET_KE.md §10–11.
 */
import { NextResponse, type NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { isLeadership, laThanhVienPhong, type CurrentUser } from '@/lib/auth'
import { nguonGocHopLe } from '@/lib/ai-content/nghiep-vu'

export const PHONG_QLVT = 'PHONG_QL_VT'
export const PHIEN_BAN_061 = '061_v4'
/** Khoá tư vấn dùng chung cho mọi thao tác ghi: nhận gói, duyệt, đổi con trỏ (một luồng ghi mỗi lúc). */
export const KHOA_DONG_BO = 'qlvt_dong_bo'
export const BANG_061 = ['qlvt_token', 'qlvt_lan_dong_bo', 'qlvt_pham_vi', 'qlvt_thong_ke_ngay', 'qlvt_ho_so_ngay',
  'qlvt_so_hien_tai', 'qlvt_so_theo_don_vi', 'qlvt_phien_hien_hanh', 'qlvt_phien_lich_su']

/** Đã cài ĐÚNG phiên bản 061 (đủ 9 bảng và hàm dấu phiên bản trả giá trị mong đợi); cài dở hoặc khác bản → false. */
export async function daCai061(): Promise<boolean> {
  const r = await db.$queryRaw<{ n: number; coHam: boolean }[]>`
    select (select count(*)::int from unnest(${BANG_061}::text[]) b where to_regclass('public.' || b) is not null) as n,
           to_regprocedure('public.qlvt_061_phien_ban()') is not null as "coHam"`
  if (r[0]?.n !== BANG_061.length || !r[0].coHam) return false
  const v = await db.$queryRaw<{ v: string }[]>`select public.qlvt_061_phien_ban() as v`
  return v[0]?.v === PHIEN_BAN_061
}

/** Xem số liệu, lịch sử đồng bộ: cán bộ Phòng QLVT, lãnh đạo Sở, quản trị. */
export function coTheXem(u: CurrentUser): Promise<boolean> {
  return laThanhVienPhong(u, PHONG_QLVT)
}

/**
 * Duyệt lần CHO_DUYET và quản lý token: lãnh đạo Phòng QLVT (isDepartmentLeader + thuộc phòng), lãnh đạo Sở, quản trị.
 * CSDL chặn thêm: người đẩy không tự duyệt lần của mình.
 */
export async function coTheDuyet(u: CurrentUser): Promise<boolean> {
  if (isLeadership(u)) return true
  return u.isDepartmentLeader && (await laThanhVienPhong(u, PHONG_QLVT))
}

/**
 * Host của hệ thống. Giữ khớp với experimental.serverActions.allowedOrigins trong next.config.ts và HOST_DUOC_PHEP
 * của lib/ai-content/may-chu.ts; bổ sung qua APP_URL.
 */
const HOST_DUOC_PHEP: string[] = [
  'qlhtkt.htkt.com.vn', '36.50.27.222', '36.50.27.222:81', 'localhost:3001',
  ...(() => { try { return process.env.APP_URL ? [new URL(process.env.APP_URL).host] : [] } catch { return [] } })(),
]

/**
 * Kiểm yêu cầu ghi dùng cookie phiên (cấp/thu hồi token, duyệt): phải application/json, và Origin (nếu có) trỏ về
 * host của hệ thống (Codex v3 #5). Trả Response lỗi, hoặc null khi hợp lệ. API nhận gói dùng token, không dùng hàm này.
 */
export function kiemYeuCauGhi(req: NextRequest): Response | null {
  if (!(req.headers.get('content-type') ?? '').toLowerCase().startsWith('application/json')) {
    return NextResponse.json({ error: 'Content-Type phải là application/json' }, { status: 415 })
  }
  const host = [req.headers.get('host'), req.headers.get('x-forwarded-host'), ...HOST_DUOC_PHEP]
  if (!nguonGocHopLe(req.headers.get('origin'), host)) {
    return NextResponse.json({ error: 'Yêu cầu từ nguồn không hợp lệ' }, { status: 403 })
  }
  return null
}

/** Đọc body JSON phải là đối tượng (không null, không mảng); sai → null. */
export async function docDoiTuong(req: NextRequest): Promise<Record<string, unknown> | null> {
  try {
    const b: unknown = await req.json()
    return typeof b === 'object' && b !== null && !Array.isArray(b) ? (b as Record<string, unknown>) : null
  } catch {
    return null
  }
}

/** Thông điệp lỗi CSDL do trigger 061 sinh (RAISE EXCEPTION, mã P0001) — an toàn để trả người dùng; lỗi khác → null. */
export function loiTrigger(e: unknown): string | null {
  const s = String((e as { message?: unknown })?.message ?? '')
  if (!/P0001/.test(s) && (e as { code?: unknown })?.code !== 'P0001') return null
  const m = /Message: `([^`]{1,300})`/.exec(s) ?? /ERROR: ([^\n]{1,300})/.exec(s)
  return m ? m[1] : null
}

/** Ghi log không kèm tham số truy vấn: mã lỗi + 200 ký tự đầu của thông điệp. */
export function ghiLoi(nhan: string, e: unknown) {
  const o = (typeof e === 'object' && e !== null ? e : {}) as { code?: unknown; message?: unknown }
  console.error(`[qlvt] ${nhan}`, String(o.code ?? ''), String(o.message ?? e).slice(0, 200))
}
