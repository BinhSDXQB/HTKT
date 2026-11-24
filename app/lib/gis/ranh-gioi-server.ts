import 'server-only'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { lapChiMucRanhGioi, vn2000TaiViTri, lyDoKhongDoi, type MucRanhGioi } from './he-toa-do'

// Chỉ mục ranh giới 78 xã/phường (public/data/admin-boundaries.geojson ~4 MB) — đọc một lần cho mỗi tiến trình,
// dùng khi xuất tọa độ VN-2000 (KTT theo địa bàn tỉnh cũ của xã tại điểm).
let chiMuc: Promise<MucRanhGioi[]> | null = null

function layChiMuc(): Promise<MucRanhGioi[]> {
  if (!chiMuc) {
    chiMuc = readFile(path.join(process.cwd(), 'public', 'data', 'admin-boundaries.geojson'), 'utf8')
      .then((s) => lapChiMucRanhGioi(JSON.parse(s)))
      .catch((e) => { chiMuc = null; throw e })
  }
  return chiMuc
}

/** Ghi chú đặt ở dòng tiêu đề cột / chân bảng khi xuất. */
export const GHI_CHU_VN2000 = "VN-2000 múi 3°, k0 = 0,9999; tham số QĐ 05/2007/QĐ-BTNMT theo chiều EPSG:6960; KTT theo tỉnh cũ của xã (106°00' Quảng Bình cũ, 106°15' Quảng Trị cũ) là QUY ƯỚC TẠM chờ Sở xác nhận — đối chiếu điểm khống chế trước khi dùng cho hồ sơ."

/**
 * Trả hàm đổi (vĩ độ, kinh độ) WGS84 → [X, Y, "KTT"] VN-2000 (làm tròn cm). KHÔNG ném lỗi (Codex phản biện VN-2000 #4):
 * nạp ranh giới lỗi thì các cột VN-2000 để trống kèm lý do, báo cáo vẫn xuất.
 */
export async function boDoiVn2000(): Promise<(lat: unknown, lng: unknown) => [number | '', number | '', string]> {
  let cm: MucRanhGioi[] | null = null
  try { cm = await layChiMuc() } catch (e) { console.error('[VN-2000] Không nạp được ranh giới xã', e) }
  return (lat, lng) => {
    const la = Number(lat), lo = Number(lng)
    if (lat == null || lng == null || lat === '' || lng === '' || !Number.isFinite(la) || !Number.isFinite(lo)) return ['', '', '']
    if (!cm) return ['', '', 'chưa đổi được (lỗi nạp ranh giới)']
    const r = vn2000TaiViTri(cm, lo, la)
    if (!r) return ['', '', lyDoKhongDoi(lo, la)]
    return [Math.round(r.x * 100) / 100, Math.round(r.y * 100) / 100, r.ktt === 106 ? "106°00'" : "106°15'"]
  }
}
