import 'server-only'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { lapChiMucRanhGioi, timXa, kttTheoMaXa, wgs84SangVn2000, lyDoKhongDoi, nhanKtt, type MucRanhGioi } from './he-toa-do'

// Chỉ mục ranh giới 78 xã/phường (public/data/admin-boundaries.geojson ~4 MB) — đọc một lần cho mỗi tiến trình,
// dùng khi xuất tọa độ VN-2000 (cột xã và KTT bản đồ địa chính cũ của khu vực).
let chiMuc: Promise<MucRanhGioi[]> | null = null

function layChiMuc(): Promise<MucRanhGioi[]> {
  if (!chiMuc) {
    chiMuc = readFile(path.join(process.cwd(), 'public', 'data', 'admin-boundaries.geojson'), 'utf8')
      .then((s) => lapChiMucRanhGioi(JSON.parse(s)))
      .catch((e) => { chiMuc = null; throw e })
  }
  return chiMuc
}

/** Ghi chú đặt ở cuối bảng khi xuất. */
export const GHI_CHU_VN2000 = "Tọa độ VN-2000 múi 3°, k0 = 0,9999; X hướng Bắc, Y hướng Đông (m). Tỉnh Quảng Trị: bản đồ hành chính dùng KTT 106°00' (TT 24/2025/TT-BNNMT); bản đồ địa chính dùng KTT 106°00' và 106°15' (Phụ lục 01 TT 26/2024/TT-BTNMT sửa theo TT 23/2025/TT-BNNMT), bản đồ lập trước sáp nhập giữ nguyên KTT cũ (k3 Điều 27) — đối chiếu theo KTT ghi trên hồ sơ. Đổi từ WGS84 bằng 7 tham số QĐ 05/2007/QĐ-BTNMT, quy ước Coordinate Frame theo EPSG:6960 (EPSG công bố độ chính xác phép biến đổi 1,0 m; không phải bảo đảm độ chính xác tọa độ) — đối chiếu điểm khống chế trước khi dùng cho hồ sơ pháp lý."

/** Tiêu đề 5 cột VN-2000 cho một điểm (tiền tố cho điểm đầu/cuối tuyến). */
export const cotVn2000 = (tien = '') => [
  `${tien}X VN-2000 KTT 106°00′ (Bắc, m)`, `${tien}Y VN-2000 KTT 106°00′ (Đông, m)`,
  `${tien}X VN-2000 KTT 106°15′ (Bắc, m)`, `${tien}Y VN-2000 KTT 106°15′ (Đông, m)`,
  `${tien}Xã — KTT bản đồ địa chính lập trước 01/7/2025`,
]

export type DongVn2000 = [number | '', number | '', number | '', number | '', string]
const lamTron = (v: number) => Math.round(v * 100) / 100

/**
 * Trả hàm đổi (vĩ độ, kinh độ) WGS84 → [X, Y theo 106°00', X, Y theo 106°15', "xã — KTT địa chính cũ" hoặc lý do], làm tròn
 * cm; hai cặp LUÔN được tính khi có tọa độ (Codex phản biện TT 24/2025 #7). KHÔNG ném lỗi (Codex phản biện VN-2000 #4):
 * nạp ranh giới lỗi thì cột xã ghi lý do, tọa độ vẫn xuất.
 */
export async function boDoiVn2000(): Promise<(lat: unknown, lng: unknown) => DongVn2000> {
  let cm: MucRanhGioi[] | null = null
  try { cm = await layChiMuc() } catch (e) { console.error('[VN-2000] Không nạp được ranh giới xã', e) }
  return (lat, lng) => {
    const la = Number(lat), lo = Number(lng)
    if (lat == null || lng == null || lat === '' || lng === '' || !Number.isFinite(la) || !Number.isFinite(lo)) return ['', '', '', '', '']
    const a = wgs84SangVn2000(lo, la, 106), b = wgs84SangVn2000(lo, la, 106.25)
    let ghi: string
    if (!cm) ghi = 'chưa xác định xã (lỗi nạp ranh giới)'
    else {
      const xa = timXa(cm, lo, la)
      const ktt = kttTheoMaXa(xa?.ma)
      ghi = xa && ktt != null ? `${xa.ten} — ${nhanKtt(ktt)}` : lyDoKhongDoi(lo, la)
    }
    return [lamTron(a.x), lamTron(a.y), lamTron(b.x), lamTron(b.y), ghi]
  }
}
