'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { requireAuth } from '@/lib/auth'
import { chuanNam } from '@/lib/danh-gia-nam/may-chu'
import { taiLenCaNhan, taiLenPhong, xoaTep, type KqTep } from '@/lib/danh-gia-nam/may-chu-minh-chung'

// Đính kèm minh chứng hồ sơ đánh giá cuối năm. Kiểm quyền ở lib/danh-gia-nam/may-chu-minh-chung.ts,
// KHÔNG tin các trường ẩn trong form (canBoId/phong chỉ dùng để quay về trang).
const s = (f: FormData, k: string) => String(f.get(k) ?? '')
const tep = (f: FormData) => f.get('tep') as File

function veCaNhan(f: FormData, r: KqTep, tb: string): never {
  const canBoId = s(f, 'canBoId'), nam = chuanNam(s(f, 'nam')) ?? 2026
  const q = new URLSearchParams({ nam: String(nam), loai: 'CBCCVC' })
  if (!r.ok) q.set('loi', r.loi); else q.set('tb', tb)
  const duong = `/dashboard/van-phong-so/ho-so/${encodeURIComponent(canBoId)}/danh-gia-nam`
  revalidatePath(duong)
  redirect(`${duong}?${q.toString()}#minh-chung`)
}
function vePhong(f: FormData, r: KqTep, tb: string): never {
  const q = new URLSearchParams({ phong: s(f, 'phong'), nam: String(chuanNam(s(f, 'nam')) ?? 2026) })
  if (!r.ok) q.set('loi', r.loi); else q.set('tb', tb)
  revalidatePath('/dashboard/van-phong-so/danh-gia/tong-hop/mau-01')
  redirect(`/dashboard/van-phong-so/danh-gia/tong-hop/mau-01?${q.toString()}#minh-chung`)
}

export async function taiMinhChungCaNhanAction(f: FormData) {
  const u = await requireAuth()
  const r = await taiLenCaNhan(u, s(f, 'reviewId'), { file: tep(f), loai: s(f, 'loaiTep'), congViecId: s(f, 'congViecId'), moTa: s(f, 'moTa') })
  veCaNhan(f, r, 'Đã đính kèm và phân tích tệp.')
}

export async function taiMinhChungPhongAction(f: FormData) {
  const u = await requireAuth()
  const r = await taiLenPhong(u, s(f, 'phong'), chuanNam(s(f, 'nam')) ?? 2026, { file: tep(f), loai: s(f, 'loaiTep'), congViecId: s(f, 'congViecId'), moTa: s(f, 'moTa') })
  vePhong(f, r, 'Đã đính kèm và phân tích tệp.')
}

export async function goMinhChungAction(f: FormData) {
  const u = await requireAuth()
  const r = await xoaTep(u, s(f, 'tepId'), s(f, 'lyDo'))
  if (s(f, 'phong')) vePhong(f, r, 'Đã gỡ tệp (xoá mềm, còn lưu vết).')
  veCaNhan(f, r, 'Đã gỡ tệp (xoá mềm, còn lưu vết).')
}
