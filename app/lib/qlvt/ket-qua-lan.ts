/**
 * VT-10 (04/12/2026): tóm tắt số của TỪNG lần đồng bộ cho trang "Kết quả từng lần" (lich-su). Hàm thuần, không đọc CSDL.
 * Cách cộng giống trang Số liệu QLVT để hai trang ra cùng một số:
 * - Phù hiệu = tổng PH_<mã>_HL của mọi mã (gồm biển hiệu xe du lịch DL) — khớp số dòng PH của danh sách giấy.
 * - QT, LV = tổng TH_QT_<lĩnh vực>, TH_LV_<lĩnh vực> (gói v3, khớp danh sách). KHÔNG lấy LV_HL thay: LV_HL chỉ là liên vận
 *   Việt–Lào (= TH_LV_LAO, kiểm CSDL thật 04/12/2026), trộn vào sẽ so lệch phạm vi giữa gói cũ và mới (Codex VT-10 #3).
 * - Tổng chỉ có khi ĐỦ mọi mã thành phần; thiếu một mã → null ("—"), không hiện tổng một phần như tổng đủ (Codex VT-10 #4).
 */
import { MA_PHU_HIEU, LINH_VUC_QT } from './tong-hop-don-vi'

export const CHI_TIEU_KET_QUA: readonly string[] = [
  ...MA_PHU_HIEU.map((m) => `PH_${m}_HL`),
  'GPKD_HL', 'DV_HL', 'TH_XE',
  ...LINH_VUC_QT.map((x) => `TH_QT_${x}`),
  ...LINH_VUC_QT.map((x) => `TH_LV_${x}`),
]

export type TomTat = {
  phuHieu: number | null
  phTheoLoai: Record<string, number | null>
  gpkd: number | null
  qt: number | null
  lv: number | null
  xe: number | null
  donVi: number | null
}
export const CHI_SO = ['phuHieu', 'gpkd', 'qt', 'lv', 'xe', 'donVi'] as const
export type ChiSo = (typeof CHI_SO)[number]

/** null = lần đó không có số này (gói cũ, lần bị từ chối trước khi ghi số). */
export function tomTatLan(ht: ReadonlyMap<string, number>): TomTat {
  const lay = (k: string) => (ht.has(k) ? ht.get(k)! : null)
  const tong = (ks: readonly string[]) => (ks.every((k) => ht.has(k)) ? ks.reduce((a, k) => a + ht.get(k)!, 0) : null)
  const phTheoLoai: Record<string, number | null> = {}
  for (const m of MA_PHU_HIEU) phTheoLoai[m] = lay(`PH_${m}_HL`)
  return {
    phuHieu: tong(MA_PHU_HIEU.map((m) => `PH_${m}_HL`)),
    phTheoLoai,
    gpkd: lay('GPKD_HL'),
    qt: tong(LINH_VUC_QT.map((x) => `TH_QT_${x}`)),
    lv: tong(LINH_VUC_QT.map((x) => `TH_LV_${x}`)),
    xe: lay('TH_XE'),
    donVi: lay('DV_HL'),
  }
}

/** Lần không bị từ chối và có ít nhất một số: dùng làm mốc so cho lần sau. */
export function coSo(t: TomTat): boolean {
  return CHI_SO.some((k) => t[k] !== null)
}

/**
 * Chênh lệch của mỗi lần so với lần HỢP LỆ (không bị từ chối, có số) liền trước theo số thứ tự lần.
 * `lans` theo thứ tự bất kỳ; trả Map lanId → lanId trước và chênh lệch từng chỉ số (null khi một trong hai bên thiếu).
 */
export function chenhLech(
  lans: readonly { id: string; trangThai: string; tt: TomTat }[],
): Map<string, { truoc: string | null; d: Record<ChiSo, number | null> }> {
  const sap = [...lans].sort((a, b) => (BigInt(a.id) < BigInt(b.id) ? -1 : BigInt(a.id) > BigInt(b.id) ? 1 : 0))
  const out = new Map<string, { truoc: string | null; d: Record<ChiSo, number | null> }>()
  let moc: { id: string; tt: TomTat } | null = null
  for (const l of sap) {
    const d = {} as Record<ChiSo, number | null>
    for (const k of CHI_SO) {
      const a = l.tt[k], b = moc?.tt[k] ?? null
      d[k] = a !== null && b !== null ? a - b : null
    }
    out.set(l.id, { truoc: moc?.id ?? null, d })
    if (l.trangThai !== 'BI_TU_CHOI' && coSo(l.tt)) moc = l
  }
  return out
}
