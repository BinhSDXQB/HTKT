// Xét khu tái định cư (TĐC) có GIAO với hành lang GPMB của một tuyến (đường sắt, đường bộ...) hay không.
//
// Hành lang = vùng cách tim tuyến không quá nửa bề rộng (buffer phẳng). Khu TĐC "giao hành lang" khi
// khoảng cách nhỏ nhất giữa hình khu TĐC và tim tuyến ≤ nửa bề rộng (0 nếu tuyến cắt qua hoặc nằm trong khu).
//
// Phép đo: chiếu phẳng cục bộ (equirectangular quanh vĩ độ khu TĐC, bán kính 6.371 km). Ở quy mô hành lang
// vài chục–vài trăm mét sai lệch cỡ < 0,5 % khoảng cách — đủ cho sàng lọc ảnh hưởng, KHÔNG thay cho đo đạc
// cắm mốc GPMB. Tọa độ vào là WGS84 [kinh độ, vĩ độ].

type Diem = [number, number]
type Doan = { a: Diem; b: Diem; bbox: [number, number, number, number] }

const R = 6371000
const RAD = Math.PI / 180

export type ChiMucTuyen = { doan: Doan[] }

function laDiem(p: unknown): p is Diem {
  return Array.isArray(p) && p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1])
}

type HinhVao = { type?: unknown; coordinates?: unknown; geometries?: unknown }
const mang = (x: unknown): unknown[] => (Array.isArray(x) ? x : [])
type FeatureVao = { type?: unknown; geometry?: unknown }
/** Hình học; nhận cả GeoJSON Feature (lấy .geometry) — Gemini 25/11/2026. */
const hinh = (g: unknown): HinhVao | null => {
  if (!g || typeof g !== 'object') return null
  if ((g as FeatureVao).type === 'Feature') return hinh((g as FeatureVao).geometry)
  return g as HinhVao
}
const loc = (l: unknown): Diem[] => mang(l).filter(laDiem)

/** Các đường (LineString) trong một hình bất kỳ; đa giác trả về các vòng (cạnh). */
function cacDuong(g0: unknown, ra: Diem[][] = []): Diem[][] {
  const g = hinh(g0)
  if (!g) return ra
  switch (g.type) {
    case 'LineString': ra.push(loc(g.coordinates)); break
    case 'MultiLineString': case 'Polygon':
      for (const l of mang(g.coordinates)) ra.push(loc(l)); break
    case 'MultiPolygon':
      for (const p of mang(g.coordinates)) for (const l of mang(p)) ra.push(loc(l)); break
    case 'GeometryCollection': for (const x of mang(g.geometries)) cacDuong(x, ra); break
  }
  return ra
}

function cacDiemRoi(g0: unknown, ra: Diem[] = []): Diem[] {
  const g = hinh(g0)
  if (!g) return ra
  if (g.type === 'Point' && laDiem(g.coordinates)) ra.push(g.coordinates)
  else if (g.type === 'MultiPoint') ra.push(...loc(g.coordinates))
  else if (g.type === 'GeometryCollection') for (const x of mang(g.geometries)) cacDiemRoi(x, ra)
  return ra
}

/** Đa giác (mảng vòng: vòng ngoài + lỗ) trong một hình. */
function cacDaGiac(g0: unknown, ra: Diem[][][] = []): Diem[][][] {
  const g = hinh(g0)
  if (!g) return ra
  if (g.type === 'Polygon') ra.push(mang(g.coordinates).map(loc))
  else if (g.type === 'MultiPolygon') for (const p of mang(g.coordinates)) ra.push(mang(p).map(loc))
  else if (g.type === 'GeometryCollection') for (const x of mang(g.geometries)) cacDaGiac(x, ra)
  return ra
}

function trongVong(p: Diem, vong: Diem[]): boolean {
  let trong = false
  for (let i = 0, j = vong.length - 1; i < vong.length; j = i++) {
    const [xi, yi] = vong[i], [xj, yj] = vong[j]
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) trong = !trong
  }
  return trong
}

/** Trong đa giác: trong vòng ngoài và không nằm trong lỗ nào. */
function trongDaGiac(p: Diem, dg: Diem[][]): boolean {
  if (!dg.length || dg[0].length < 3 || !trongVong(p, dg[0])) return false
  for (let k = 1; k < dg.length; k++) if (dg[k].length >= 3 && trongVong(p, dg[k])) return false
  return true
}

/** Lập chỉ mục tim tuyến một lần (các đoạn kèm bbox) để dùng cho nhiều khu TĐC. */
export function lapChiMucTuyen(hinhTuyen: unknown[]): ChiMucTuyen {
  const doan: Doan[] = []
  for (const g of hinhTuyen) {
    for (const l of cacDuong(g)) {
      for (let i = 1; i < l.length; i++) {
        const a = l[i - 1], b = l[i]
        doan.push({ a, b, bbox: [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])] })
      }
    }
  }
  return { doan }
}

// ── hình học phẳng (mét) ─────────────────────────────────────────────
type P = [number, number]
function khoangCachDiemDoan(p: P, a: P, b: P): number {
  const dx = b[0] - a[0], dy = b[1] - a[1]
  const l2 = dx * dx + dy * dy
  let t = l2 > 0 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2 : 0
  t = Math.max(0, Math.min(1, t))
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy))
}
function huong(a: P, b: P, c: P): number {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
}
function catNhau(a: P, b: P, c: P, d: P): boolean {
  const d1 = huong(c, d, a), d2 = huong(c, d, b), d3 = huong(a, b, c), d4 = huong(a, b, d)
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))
}
function khoangCachDoanDoan(a: P, b: P, c: P, d: P): number {
  if (catNhau(a, b, c, d)) return 0
  return Math.min(khoangCachDiemDoan(a, c, d), khoangCachDiemDoan(b, c, d), khoangCachDiemDoan(c, a, b), khoangCachDiemDoan(d, a, b))
}

export type KetQuaGiao = {
  /** true khi khoảng cách tới tim tuyến ≤ nửa bề rộng hành lang. */
  giao: boolean
  /** Khoảng cách nhỏ nhất (m) tới tim tuyến trong phạm vi đã xét; null = xa hơn phạm vi lọc hoặc hình rỗng. */
  khoangCachM: number | null
}

/**
 * Khu TĐC (Polygon/MultiPolygon/LineString/Point...) có giao hành lang bề rộng `beRongM` quanh tim tuyến không.
 * Chỉ xét các đoạn tuyến có bbox chạm bbox khu TĐC nới thêm nửa bề rộng (đủ để kết luận "giao" chính xác;
 * khoảng cách trả về chỉ đúng khi ≤ phạm vi đó).
 */
export function xetGiaoHanhLang(hinhTdc: unknown, tuyen: ChiMucTuyen, beRongM: number): KetQuaGiao {
  const nua = Math.max(0, beRongM) / 2
  const duong = cacDuong(hinhTdc).filter((l) => l.length > 0)
  const diemRoi = cacDiemRoi(hinhTdc)
  const daGiac = cacDaGiac(hinhTdc)
  const moiDiem: Diem[] = [...diemRoi, ...duong.flat()]
  if (!moiDiem.length) return { giao: false, khoangCachM: null }

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (const [x, y] of moiDiem) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y }
  const lat0 = (minY + maxY) / 2, lng0 = (minX + maxX) / 2
  const kx = R * RAD * Math.cos(lat0 * RAD), ky = R * RAD
  // nới bbox theo độ (thêm 1 m cho sai số làm tròn)
  const nDoX = (nua + 1) / kx, nDoY = (nua + 1) / ky
  const bx0 = minX - nDoX, bx1 = maxX + nDoX, by0 = minY - nDoY, by1 = maxY + nDoY
  const phang = (p: Diem): P => [(p[0] - lng0) * kx, (p[1] - lat0) * ky]

  const ung = tuyen.doan.filter((d) => d.bbox[2] >= bx0 && d.bbox[0] <= bx1 && d.bbox[3] >= by0 && d.bbox[1] <= by1)
  if (!ung.length) return { giao: false, khoangCachM: null }

  let min = Infinity
  // tim tuyến nằm trong (hoặc xuyên qua) khu TĐC đa giác → khoảng cách 0
  for (const d of ung) {
    for (const dg of daGiac) {
      if (trongDaGiac(d.a, dg) || trongDaGiac(d.b, dg)) return { giao: true, khoangCachM: 0 }
    }
  }
  const canh: [P, P][] = []
  for (const l of duong) {
    if (l.length === 1) canh.push([phang(l[0]), phang(l[0])])
    for (let i = 1; i < l.length; i++) canh.push([phang(l[i - 1]), phang(l[i])])
  }
  for (const p of diemRoi) { const q = phang(p); canh.push([q, q]) }

  for (const d of ung) {
    const a = phang(d.a), b = phang(d.b)
    for (const [c, e] of canh) {
      const k = khoangCachDoanDoan(a, b, c, e)
      if (k < min) { min = k; if (min === 0) return { giao: true, khoangCachM: 0 } }
    }
  }
  return { giao: min <= nua, khoangCachM: Number.isFinite(min) ? min : null }
}
