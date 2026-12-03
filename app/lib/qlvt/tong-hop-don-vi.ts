/**
 * VT-06: số TỔNG HỢP từ QLVT theo loại đơn vị (doanh nghiệp, HTX, hộ kinh doanh, chưa phân loại), khu vực, phương tiện
 * và quốc tế — gói QLVT_SYNC_v3. Hàm thuần, không import gì của dự án: dùng được ở client, máy chủ và node:test.
 *
 * Người dùng chốt 02/12/2026 (docs/qlvt/NGHIEN_CUU_THONG_KE_DON_VI_PHUONG_TIEN_QLVT.md §9, DECISIONS.md):
 *  - số phương tiện = biển số khác nhau có phù hiệu/biển hiệu còn hiệu lực, trùng thì lấy theo phù hiệu;
 *  - liệt kê từng DN/HTX (MST, tên); hộ kinh doanh chỉ số gộp;
 *  - quốc tế gồm giấy phép vận tải quốc tế và giấy phép liên vận; liên vận chỉ thống kê tổng (gần nửa trống MST);
 *  - khu vực theo mã tỉnh cũ của địa chỉ đơn vị: 44 = Quảng Bình cũ, 45 = Quảng Trị cũ;
 *  - phân loại: loại giấy đăng ký (01 DN, 02 HTX, 03 HKD) → loại hình doanh nghiệp → "Chưa phân loại".
 * Danh sách mã phải khớp G:\My Drive\QLVT\tools\qlvt_dongbo_v3.js: máy khách gửi ĐỦ mọi mã, kể cả số 0.
 */

/** Mã loại phù hiệu (LoaiBienHieuPhuHieu.MaMuc bỏ dấu). DL = biển hiệu xe du lịch. */
export const MA_PHU_HIEU = ['XT', 'HD', 'CD', 'TX', 'TC', 'XB', 'DK', 'CO', 'DL', 'CH', 'KHONGMA'] as const
export const LOAI_DON_VI = ['DN', 'HTX', 'HKD', 'CPL'] as const
export const KHU_VUC = ['QB', 'QT', 'KXD'] as const
export const TINH_TRANG = ['HD', 'NGUNG', 'GIAI_THE', 'KXD'] as const
export const LINH_VUC_QT = ['LAO', 'CPC', 'LAO_CPC', 'KHAC'] as const
export const CUA_KHAU = ['TAT_CA', 'LAO_BAO', 'LA_LAY', 'CHA_LO', 'CAU_TREO', 'NAM_CAN', 'MOC_BAI', 'KHAC', 'KXD'] as const
export type LoaiDonVi = (typeof LOAI_DON_VI)[number]

/** Tên theo danh mục QLVT (đọc từ TenMuc khi thăm dò 02/12/2026). */
export const TEN_PHU_HIEU: Record<string, string> = {
  XT: 'Xe tải', HD: 'Xe hợp đồng', CD: 'Xe tuyến cố định', TX: 'Xe taxi', TC: 'Xe trung chuyển', XB: 'Xe buýt',
  DK: 'Xe đầu kéo', CO: 'Xe công-ten-nơ', DL: 'Biển hiệu xe du lịch', CH: 'Xe chở hàng', KHONGMA: 'Không ghi loại',
}
export const TEN_LOAI: Record<LoaiDonVi, string> = { DN: 'Doanh nghiệp', HTX: 'Hợp tác xã', HKD: 'Hộ kinh doanh', CPL: 'Chưa phân loại' }
export const TEN_KHU_VUC: Record<string, string> = { QB: 'Quảng Bình cũ', QT: 'Quảng Trị cũ', KXD: 'Chưa xác định' }
export const TEN_TINH_TRANG: Record<string, string> = {
  HD: 'Đang hoạt động', NGUNG: 'Ngừng hoạt động', GIAI_THE: 'Đã giải thể/sáp nhập', KXD: 'Chưa ghi tình trạng',
}
export const TEN_LINH_VUC: Record<string, string> = {
  LAO: 'Việt Nam – Lào', CPC: 'Việt Nam – Campuchia', LAO_CPC: 'Việt Nam – Lào – Campuchia', KHAC: 'Lĩnh vực khác / không ghi',
}
export const TEN_CUA_KHAU: Record<string, string> = {
  TAT_CA: 'Tất cả cửa khẩu', LAO_BAO: 'Lao Bảo – Densavanh', LA_LAY: 'La Lay – La Lay', CHA_LO: 'Cha Lo – Na Phao',
  CAU_TREO: 'Cầu Treo – Nậm Phao', NAM_CAN: 'Nậm Cắn – Nậm Khan', MOC_BAI: 'Mộc Bài – Bavet', KHAC: 'Cửa khẩu khác', KXD: 'Không ghi cửa khẩu',
}

/** [mã, tên hiển thị] theo đúng thứ tự máy khách sinh. */
const DANH_SACH: [string, string][] = (() => {
  const d: [string, string][] = []
  for (const l of LOAI_DON_VI) {
    d.push([`TH_DV_${l}`, `Đơn vị kinh doanh vận tải – ${TEN_LOAI[l]}`])
    for (const t of TINH_TRANG) d.push([`TH_DV_${l}_TT_${t}`, `Đơn vị KDVT – ${TEN_LOAI[l]} – ${TEN_TINH_TRANG[t]}`])
    for (const k of KHU_VUC) d.push([`TH_DV_${l}_KV_${k}`, `Đơn vị KDVT – ${TEN_LOAI[l]} – khu vực ${TEN_KHU_VUC[k]}`])
  }
  for (const l of LOAI_DON_VI) d.push([`TH_GPKD_${l}`, `Giấy phép kinh doanh vận tải còn hiệu lực – ${TEN_LOAI[l]}`])
  for (const m of MA_PHU_HIEU) {
    const ten = m === 'DL' ? 'Biển hiệu xe du lịch' : `Phù hiệu ${TEN_PHU_HIEU[m].toLowerCase()}`
    for (const l of LOAI_DON_VI) d.push([`TH_PH_${m}_${l}`, `${ten} còn hiệu lực – ${TEN_LOAI[l]}`])
    for (const k of KHU_VUC) d.push([`TH_PH_${m}_KV_${k}`, `${ten} còn hiệu lực – khu vực ${TEN_KHU_VUC[k]}`])
  }
  d.push(['TH_XE', 'Phương tiện có phù hiệu/biển hiệu còn hiệu lực (biển số khác nhau)'])
  for (const l of LOAI_DON_VI) d.push([`TH_XE_${l}`, `Phương tiện có phù hiệu/biển hiệu còn hiệu lực – ${TEN_LOAI[l]}`])
  for (const k of KHU_VUC) d.push([`TH_XE_KV_${k}`, `Phương tiện có phù hiệu/biển hiệu còn hiệu lực – khu vực ${TEN_KHU_VUC[k]}`])
  for (const q of LINH_VUC_QT) d.push([`TH_QT_${q}`, `Giấy phép vận tải quốc tế còn hiệu lực – ${TEN_LINH_VUC[q]}`])
  for (const l of LOAI_DON_VI) d.push([`TH_QT_${l}`, `Giấy phép vận tải quốc tế còn hiệu lực – ${TEN_LOAI[l]}`])
  for (const q of LINH_VUC_QT) d.push([`TH_LV_${q}`, `Giấy phép liên vận còn hiệu lực – ${TEN_LINH_VUC[q]}`])
  for (const c of CUA_KHAU) d.push([`TH_LV_CK_${c}`, `Giấy phép liên vận còn hiệu lực – cửa khẩu ${TEN_CUA_KHAU[c]}`])
  return d
})()

/** Mọi mã tổng hợp của gói v3 (142 mã). */
export const MA_TONG_HOP: readonly string[] = DANH_SACH.map(([m]) => m)
const TEN = new Map(DANH_SACH)

export function laMaTongHop(ma: string): boolean {
  return TEN.has(ma)
}

/** Tên hiển thị mã tổng hợp; mã khác → null. */
export function tenTongHop(ma: string): string | null {
  return TEN.get(ma) ?? null
}

/** Mã theo đơn vị của gói v3 (DN/HTX được liệt kê). Liên vận không chia theo đơn vị (người dùng chốt câu 6). */
export const MA_DON_VI_V3: readonly string[] = [...MA_PHU_HIEU.map((m) => `PH_${m}_HL`), 'GPKD_HL', 'XE_HL', 'QT_HL']

/** Mã tổng hợp (theo loại) mà số theo đơn vị của mã `ct` không được vượt. */
export function maTongCuaDonVi(ct: string, loai: 'DN' | 'HTX'): string | null {
  if (ct === 'GPKD_HL') return `TH_GPKD_${loai}`
  if (ct === 'XE_HL') return `TH_XE_${loai}`
  if (ct === 'QT_HL') return `TH_QT_${loai}`
  const m = /^PH_([A-Z]+)_HL$/.exec(ct)
  return m && (MA_PHU_HIEU as readonly string[]).includes(m[1]) ? `TH_PH_${m[1]}_${loai}` : null
}

/**
 * Kiểm tính nhất quán của số tổng hợp v3 với số còn hiệu lực của gói (cùng truy vấn QLVT) và với số theo đơn vị.
 * `ht`: mọi mã hiện tại của gói; `donVi`: các dòng theo đơn vị đã qua kiểm dạng. Trả danh sách lỗi (rỗng = đạt).
 */
export function kiemTongHop(
  ht: ReadonlyMap<string, number>,
  donVi: readonly { loai: 'DN' | 'HTX'; chiTieu: string; giaTri: number }[],
): string[] {
  const loi: string[] = []
  const thieu = MA_TONG_HOP.filter((k) => !ht.has(k))
  if (thieu.length) return [`Gói v3 thiếu ${thieu.length} mã tổng hợp (ví dụ ${thieu[0]})`]
  const v = (k: string) => ht.get(k) as number
  const cong = (ks: readonly string[]) => ks.reduce((s, k) => s + v(k), 0)
  const tong = (k: string): number | null => {
    const x = ht.get(k)
    if (x === undefined) { loi.push(`Gói v3 phải có ${k}`); return null }
    return x
  }
  const bang = (ten: string, a: number, b: number | null) => {
    if (b !== null && a !== b) loi.push(`${ten}: cộng ${a} ≠ ${b}`)
  }
  const L = (f: (l: LoaiDonVi) => string) => LOAI_DON_VI.map(f)

  bang('Đơn vị theo loại', cong(L((l) => `TH_DV_${l}`)), tong('DV_HL'))
  for (const l of LOAI_DON_VI) {
    bang(`Đơn vị ${l} theo tình trạng`, cong(TINH_TRANG.map((t) => `TH_DV_${l}_TT_${t}`)), v(`TH_DV_${l}`))
    bang(`Đơn vị ${l} theo khu vực`, cong(KHU_VUC.map((k) => `TH_DV_${l}_KV_${k}`)), v(`TH_DV_${l}`))
  }
  bang('GPKD theo loại đơn vị', cong(L((l) => `TH_GPKD_${l}`)), tong('GPKD_HL'))
  let tongPh = 0
  for (const m of MA_PHU_HIEU) {
    const t = tong(`PH_${m}_HL`)
    tongPh += t ?? 0
    bang(`PH_${m} theo loại đơn vị`, cong(L((l) => `TH_PH_${m}_${l}`)), t)
    bang(`PH_${m} theo khu vực`, cong(KHU_VUC.map((k) => `TH_PH_${m}_KV_${k}`)), t)
  }
  bang('Phương tiện theo loại đơn vị', cong(L((l) => `TH_XE_${l}`)), v('TH_XE'))
  bang('Phương tiện theo khu vực', cong(KHU_VUC.map((k) => `TH_XE_KV_${k}`)), v('TH_XE'))
  if (v('TH_XE') > tongPh) loi.push(`Số phương tiện ${v('TH_XE')} > tổng phù hiệu, biển hiệu ${tongPh}`)
  bang('GP vận tải quốc tế: theo lĩnh vực và theo loại đơn vị', cong(LINH_VUC_QT.map((q) => `TH_QT_${q}`)), cong(L((l) => `TH_QT_${l}`)))
  bang('Liên vận Việt – Lào', v('TH_LV_LAO'), tong('LV_HL'))
  const lv = cong(LINH_VUC_QT.map((q) => `TH_LV_${q}`)), ck = cong(CUA_KHAU.map((c) => `TH_LV_CK_${c}`))
  if (ck < lv) loi.push(`Liên vận theo cửa khẩu ${ck} < tổng theo lĩnh vực ${lv}`)

  // DN/HTX được liệt kê không vượt số của loại đó (phần còn lại: đơn vị không liệt kê được, ví dụ thiếu tên/MST).
  const s = new Map<string, number>()
  for (const d of donVi) {
    const ma = maTongCuaDonVi(d.chiTieu, d.loai)
    if (!ma || !MA_DON_VI_V3.includes(d.chiTieu)) { loi.push(`Gói v3 không nhận mã theo đơn vị ${d.chiTieu}`); continue }
    s.set(ma, (s.get(ma) ?? 0) + d.giaTri)
  }
  for (const [ma, n] of s) if (n > v(ma)) loi.push(`${ma}: cộng các DN/HTX ${n} > tổng ${v(ma)}`)
  return loi
}

/** Số liệu bảng trang "Tổng hợp đơn vị" lấy từ ảnh chụp hiện tại (mã thiếu → 0). */
export function docSo(ht: ReadonlyMap<string, number>, ma: string): number {
  return ht.get(ma) ?? 0
}

/** Một bảng của trang "Tổng hợp đơn vị" (trang và tệp Excel dựng từ cùng cấu trúc này). */
export type BangTongHop = {
  ma: string
  tieuDe: string
  ghiChu?: string
  cot: string[]
  dong: { ten: string; so: number[]; tong?: boolean }[]
}

/** Dựng các bảng tổng hợp từ số hiện tại của một lần đồng bộ gói v3. */
export function dungBangTongHop(ht: ReadonlyMap<string, number>): BangTongHop[] {
  const v = (k: string) => docSo(ht, k)
  const dongTong = (ten: string, dong: { so: number[] }[]) =>
    ({ ten, tong: true, so: dong[0].so.map((_, i) => dong.reduce((s, d) => s + d.so[i], 0)) })
  const theoLoai = (f: (l: LoaiDonVi) => number[]) => {
    const d = LOAI_DON_VI.map((l) => ({ ten: TEN_LOAI[l], so: f(l) }))
    return [...d, dongTong('Tổng cộng', d)]
  }
  const bang: BangTongHop[] = []

  bang.push({
    ma: 'DV_TT', tieuDe: 'Đơn vị kinh doanh vận tải theo loại hình và tình trạng',
    ghiChu: 'Đơn vị có hồ sơ trên QLVT. Loại hình theo loại giấy đăng ký, thiếu thì theo loại hình doanh nghiệp.',
    cot: ['Loại đơn vị', 'Tổng', ...TINH_TRANG.map((t) => TEN_TINH_TRANG[t])],
    dong: theoLoai((l) => [v(`TH_DV_${l}`), ...TINH_TRANG.map((t) => v(`TH_DV_${l}_TT_${t}`))]),
  })
  bang.push({
    ma: 'DV_KV', tieuDe: 'Đơn vị kinh doanh vận tải theo khu vực',
    ghiChu: 'Khu vực theo mã tỉnh trong địa chỉ đơn vị trên QLVT (44 = Quảng Bình cũ, 45 = Quảng Trị cũ).',
    cot: ['Loại đơn vị', 'Tổng', ...KHU_VUC.map((k) => TEN_KHU_VUC[k])],
    dong: theoLoai((l) => [v(`TH_DV_${l}`), ...KHU_VUC.map((k) => v(`TH_DV_${l}_KV_${k}`))]),
  })
  bang.push({
    ma: 'XE_GP', tieuDe: 'Phương tiện và giấy phép còn hiệu lực theo loại đơn vị',
    ghiChu: 'Phương tiện = số biển số khác nhau có phù hiệu hoặc biển hiệu còn hiệu lực; một xe có cả hai thì tính theo phù hiệu.',
    cot: ['Loại đơn vị', 'Phương tiện', 'Giấy phép KDVT', 'Giấy phép vận tải quốc tế'],
    dong: theoLoai((l) => [v(`TH_XE_${l}`), v(`TH_GPKD_${l}`), v(`TH_QT_${l}`)]),
  })
  const xeKv = KHU_VUC.map((k) => ({ ten: TEN_KHU_VUC[k], so: [v(`TH_XE_KV_${k}`)] }))
  bang.push({
    ma: 'XE_KV', tieuDe: 'Phương tiện còn hiệu lực theo khu vực của đơn vị',
    cot: ['Khu vực', 'Phương tiện'], dong: [...xeKv, dongTong('Tổng cộng', xeKv)],
  })
  const ph = MA_PHU_HIEU
    .map((m) => ({ ten: m === 'DL' ? TEN_PHU_HIEU[m] : `Phù hiệu ${TEN_PHU_HIEU[m].toLowerCase()}`,
      so: [v(`PH_${m}_HL`), ...LOAI_DON_VI.map((l) => v(`TH_PH_${m}_${l}`)), ...KHU_VUC.map((k) => v(`TH_PH_${m}_KV_${k}`))] }))
    .filter((d) => d.so.some((x) => x > 0))
  bang.push({
    ma: 'PH', tieuDe: 'Phù hiệu, biển hiệu còn hiệu lực theo loại, loại đơn vị và khu vực',
    ghiChu: 'Đếm theo giấy (một xe có thể có nhiều phù hiệu); chỉ hiện loại có số.',
    cot: ['Loại phù hiệu', 'Tổng', ...LOAI_DON_VI.map((l) => TEN_LOAI[l]), ...KHU_VUC.map((k) => TEN_KHU_VUC[k])],
    dong: ph.length ? [...ph, dongTong('Tổng cộng', ph)] : [],
  })
  const qt = LINH_VUC_QT.map((q) => ({ ten: TEN_LINH_VUC[q], so: [v(`TH_QT_${q}`), v(`TH_LV_${q}`)] }))
  bang.push({
    ma: 'QT', tieuDe: 'Giấy phép quốc tế còn hiệu lực theo lĩnh vực',
    ghiChu: 'Giấy phép liên vận chỉ thống kê tổng, không chia theo đơn vị.',
    cot: ['Lĩnh vực', 'Giấy phép vận tải quốc tế', 'Giấy phép liên vận'], dong: [...qt, dongTong('Tổng cộng', qt)],
  })
  bang.push({
    ma: 'LV_CK', tieuDe: 'Giấy phép liên vận còn hiệu lực theo cửa khẩu',
    ghiChu: 'Một giấy phép có thể ghi nhiều cửa khẩu nên cộng các dòng có thể lớn hơn tổng số giấy phép.',
    cot: ['Cửa khẩu', 'Giấy phép liên vận'],
    dong: CUA_KHAU.map((c) => ({ ten: TEN_CUA_KHAU[c], so: [v(`TH_LV_CK_${c}`)] })),
  })
  return bang
}

/** Một DN/HTX trong danh sách (số theo mã MA_DON_VI_V3; mã không có = 0). */
export type DongDonVi = { mst: string; ten: string; loai: 'DN' | 'HTX'; so: Record<string, number> }

/**
 * Bảng danh sách đơn vị kiểu sheet Tonghop: từng DN/HTX, rồi các dòng gộp (hộ kinh doanh, chưa phân loại,
 * DN/HTX không liệt kê được). Cột phù hiệu chỉ gồm loại có số ở bảng tổng hợp.
 */
export function dungBangDonVi(ht: ReadonlyMap<string, number>, dv: readonly DongDonVi[]) {
  const v = (k: string) => docSo(ht, k)
  const ph = MA_PHU_HIEU.filter((m) => v(`PH_${m}_HL`) > 0)
  const maCot = ['XE_HL', 'GPKD_HL', 'QT_HL', ...ph.map((m) => `PH_${m}_HL`)]
  const cot = ['Phương tiện', 'Giấy phép KDVT', 'GP vận tải quốc tế',
    ...ph.map((m) => (m === 'DL' ? 'Biển hiệu du lịch' : `PH ${TEN_PHU_HIEU[m].toLowerCase()}`))]
  const tongLoai = (l: LoaiDonVi) => maCot.map((c) => v(maTongCuaLoai(c, l)))
  const dong = [...dv]
    .sort((a, b) => (a.loai === b.loai ? 0 : a.loai === 'DN' ? -1 : 1) || (b.so.XE_HL ?? 0) - (a.so.XE_HL ?? 0) || a.mst.localeCompare(b.mst))
    .map((d) => ({ mst: d.mst, ten: d.ten, loai: TEN_LOAI[d.loai], so: maCot.map((c) => d.so[c] ?? 0) }))
  const gop: { ten: string; so: number[] }[] = []
  for (const l of ['DN', 'HTX'] as const) {
    const ds = dv.filter((d) => d.loai === l)
    const con = tongLoai(l).map((t, i) => t - ds.reduce((s, d) => s + (d.so[maCot[i]] ?? 0), 0))
    if (con.some((x) => x !== 0)) gop.push({ ten: `${TEN_LOAI[l]}: phần số chưa gán cho đơn vị trong danh sách`, so: con })
  }
  gop.push({ ten: 'Hộ kinh doanh (số gộp, không ghi tên)', so: tongLoai('HKD') })
  gop.push({ ten: 'Đơn vị chưa phân loại (số gộp)', so: tongLoai('CPL') })
  const tong = { ten: 'Tổng cộng', so: maCot.map((_, i) => LOAI_DON_VI.reduce((s, l) => s + tongLoai(l)[i], 0)) }
  return { maCot, cot, dong, gop, tong }
}

function maTongCuaLoai(ct: string, l: LoaiDonVi): string {
  if (ct === 'XE_HL') return `TH_XE_${l}`
  if (ct === 'GPKD_HL') return `TH_GPKD_${l}`
  if (ct === 'QT_HL') return `TH_QT_${l}`
  return `TH_PH_${ct.slice(3, -3)}_${l}`
}
