/**
 * VT-11 (VT-05 giai đoạn 3): dựng bảng "Số liệu theo kỳ" từ số theo ngày của MỘT lần đồng bộ. Hàm thuần.
 * Thiết kế `docs/qlvt/VT05_GD3_THIET_KE.md` §4.2 và §8:
 * - số giấy theo NGÀY CẤP (gồm cả giấy sau đó hết hiệu lực), hồ sơ theo ngày nhận / ngày hoàn tất;
 * - trạng thái trên TỪNG Ô: không suy độ phủ từ `qlvt_pham_vi` (luôn từ 2024, #1) hay từ ngày đầu có dữ liệu;
 *   dùng mốc độ phủ đặt tay MOC_DO_PHU;
 * - mã không có phạm vi trong gói → "không có trong gói" (#2); tổng nhóm thiếu thành phần thì không cộng;
 * - kỳ chạm ngày lấy số → tạm tính (#3); không tính chênh lệch nếu một bên không "đủ" (#4, #11).
 */
import { MA_PHU_HIEU, TEN_PHU_HIEU } from './tong-hop-don-vi'
import { PHAM_VI_TU_TOI_THIEU } from './dong-bo'
import { type Ky } from './ky-bao-cao'

export type Nguon = 'TK' | 'HSN' | 'HSX'
export type DongDinhNghia = { khoa: string; nguon: Nguon; ma: string; nhom: string; ten: string }
export type NhomDinhNghia = { ma: string; ten: string; dinhNghia: string; coTong: boolean }

export const NHOM: NhomDinhNghia[] = [
  { ma: 'PH', ten: 'Phù hiệu', dinhNghia: 'Số phù hiệu theo ngày cấp ghi trên QLVT, gồm cả phù hiệu sau đó đã hết hiệu lực hoặc bị thu hồi.', coTong: true },
  { ma: 'DL', ten: 'Biển hiệu xe du lịch', dinhNghia: 'Số biển hiệu theo ngày cấp.', coTong: false },
  { ma: 'GPKD', ten: 'Giấy phép kinh doanh, thông báo tuyến', dinhNghia: 'Số giấy theo ngày cấp.', coTong: false },
  { ma: 'LV', ten: 'Giấy phép liên vận', dinhNghia: 'Số giấy phép theo ngày cấp.', coTong: true },
  { ma: 'HS', ten: 'Hồ sơ thủ tục (liên vận)', dinhNghia: 'Nhận: theo ngày nhận hồ sơ. Hoàn tất: theo ngày hoàn tất. Một hồ sơ nhận kỳ này có thể hoàn tất kỳ sau.', coTong: false },
]

const TEN_THU_TUC: Record<string, string> = {
  QLVTQT_GIA_HAN: 'Gia hạn giấy phép liên vận Việt – Lào',
  QLVTQT_VN_LAO: 'Cấp giấy phép liên vận Việt – Lào',
  QLVTQT_VN_CPC: 'Cấp giấy phép liên vận Việt Nam – Campuchia',
  QLVTQT_VN_LCPC: 'Cấp giấy phép liên vận Việt – Lào – Campuchia',
  KHONGMA: 'Hồ sơ không ghi thủ tục',
}
const THU_TUC = ['QLVTQT_VN_LAO', 'QLVTQT_GIA_HAN', 'QLVTQT_VN_CPC', 'QLVTQT_VN_LCPC', 'KHONGMA']

export const DONG: DongDinhNghia[] = [
  ...MA_PHU_HIEU.filter((m) => m !== 'DL').map((m) => ({
    khoa: 'TK:PH_' + m, nguon: 'TK' as const, ma: 'PH_' + m, nhom: 'PH', ten: `Phù hiệu ${TEN_PHU_HIEU[m].toLowerCase()}`,
  })),
  { khoa: 'TK:PH_DL', nguon: 'TK', ma: 'PH_DL', nhom: 'DL', ten: 'Biển hiệu xe du lịch' },
  { khoa: 'TK:GPKD', nguon: 'TK', ma: 'GPKD', nhom: 'GPKD', ten: 'Giấy phép kinh doanh vận tải' },
  { khoa: 'TK:TB', nguon: 'TK', ma: 'TB', nhom: 'GPKD', ten: 'Thông báo khai thác tuyến' },
  { khoa: 'TK:LV', nguon: 'TK', ma: 'LV', nhom: 'LV', ten: 'Giấy phép liên vận Việt – Lào' },
  { khoa: 'TK:LV_KHAC', nguon: 'TK', ma: 'LV_KHAC', nhom: 'LV', ten: 'Giấy phép liên vận khác' },
  ...THU_TUC.flatMap((m) => [
    { khoa: 'HSN:' + m, nguon: 'HSN' as const, ma: m, nhom: 'HS', ten: `${TEN_THU_TUC[m]}: nhận` },
    { khoa: 'HSX:' + m, nguon: 'HSX' as const, ma: m, nhom: 'HS', ten: `${TEN_THU_TUC[m]}: hoàn tất` },
  ]),
]

/**
 * Ngày đầu tiên coi số theo ngày là ĐỦ, theo nhóm (đặt tay, không suy từ dữ liệu — Codex #1).
 * - Mặc định: ngày đầu phạm vi lấy bắt buộc (dong-bo.ts PHAM_VI_TU_TOI_THIEU).
 * - Liên vận và hồ sơ: QLVT không có bản ghi của mã cơ quan 44 trước 2026 (thăm dò 01/12/2026, nghiên cứu chọn kỳ §3),
 *   nên trước 01/01/2026 là "chưa xác định độ đầy đủ".
 */
export const MOC_DO_PHU: Record<string, string> = { LV: '2026-01-01', HS: '2026-01-01' }
export const mocDoPhu = (nhom: string) => MOC_DO_PHU[nhom] ?? PHAM_VI_TU_TOI_THIEU

/** Trạng thái một ô, xếp từ tốt đến xấu. */
export type TrangThai = 'DU' | 'TAM_TINH' | 'CHUA_RO' | 'KHONG_CO_GOI' | 'THIEU_THANH_PHAN' | 'KHONG_CO_KY'
const HANG: Record<TrangThai, number> = { DU: 0, TAM_TINH: 1, CHUA_RO: 2, KHONG_CO_GOI: 3, THIEU_THANH_PHAN: 4, KHONG_CO_KY: 5 }
export const TEN_TRANG_THAI: Record<TrangThai, string> = {
  DU: '',
  TAM_TINH: 'tạm tính',
  CHUA_RO: 'chưa xác định độ đầy đủ',
  KHONG_CO_GOI: 'không có trong gói',
  THIEU_THANH_PHAN: 'thiếu thành phần',
  KHONG_CO_KY: 'không có kỳ so sánh',
}
export type O = { giaTri: number | null; trangThai: TrangThai }

/** Phạm vi của một mã trong lần: khoá `TK:<ma>` hoặc `HS:<ma>` (nhận và hoàn tất dùng chung phạm vi thủ tục). */
export type PhamVi = { denNgay: string; soKhongNgay: number; soNgayTuongLai: number }
export const khoaPhamVi = (d: DongDinhNghia) => (d.nguon === 'TK' ? 'TK:' : 'HS:') + d.ma

/**
 * Một ô: tổng số theo ngày trong [tu, min(den, ngayLay)].
 * `tong(khoa, tu, den)` cộng số theo ngày của dòng (dữ liệu đã đọc).
 */
export function tinhO(d: DongDinhNghia, ky: Ky | null, ngayLay: string, pv: Map<string, PhamVi>,
  tong: (khoa: string, tu: string, den: string) => number): O {
  if (!ky) return { giaTri: null, trangThai: 'KHONG_CO_KY' }
  const p = pv.get(khoaPhamVi(d))
  if (!p) return { giaTri: null, trangThai: 'KHONG_CO_GOI' }
  if (ky.tu < mocDoPhu(d.nhom)) return { giaTri: null, trangThai: 'CHUA_RO' }
  // Kỳ chạm hoặc qua ngày lấy số: số tại thời điểm lấy, chưa khẳng định đủ cả ngày (Codex #3).
  const cuoi = ky.den < ngayLay ? ky.den : ngayLay
  if (ky.tu > cuoi) return { giaTri: null, trangThai: 'KHONG_CO_KY' }
  return { giaTri: tong(d.khoa, ky.tu, cuoi), trangThai: ky.den >= ngayLay ? 'TAM_TINH' : 'DU' }
}

/** Cộng các ô của nhóm; ô nào không có số → tổng không có số, trạng thái "thiếu thành phần". */
export function congNhom(o: O[]): O {
  if (o.some((x) => x.giaTri === null)) {
    // Mọi ô cùng một lý do (ví dụ cả nhóm trước mốc độ phủ) thì giữ lý do đó.
    const ly = o[0]?.trangThai
    return { giaTri: null, trangThai: o.every((x) => x.giaTri === null && x.trangThai === ly) && ly ? ly : 'THIEU_THANH_PHAN' }
  }
  const xau = o.reduce<TrangThai>((a, x) => (HANG[x.trangThai] > HANG[a] ? x.trangThai : a), 'DU')
  return { giaTri: o.reduce((a, x) => a + (x.giaTri ?? 0), 0), trangThai: xau }
}

/** Chênh lệch chỉ khi CẢ HAI ô "đủ". Mẫu số 0 → không có %. */
export function chenh(nay: O, truoc: O): { so: number; phanTram: number | null } | null {
  if (nay.trangThai !== 'DU' || truoc.trangThai !== 'DU' || nay.giaTri === null || truoc.giaTri === null) return null
  const so = nay.giaTri - truoc.giaTri
  return { so, phanTram: truoc.giaTri === 0 ? null : Math.round((so / truoc.giaTri) * 1000) / 10 }
}

export type DongBang = { ten: string; laTong: boolean; nhom: string; o: [O, O, O] }
export type BangTheoKy = { nhom: (NhomDinhNghia & { dong: DongBang[] })[]; ghiChuGoi: string[] }

/** Dựng bảng 3 cột (kỳ này, kỳ trước, cùng kỳ năm trước). */
export function dungBangTheoKy(ky: [Ky | null, Ky | null, Ky | null], ngayLay: string, pv: Map<string, PhamVi>,
  tong: (khoa: string, tu: string, den: string) => number): BangTheoKy {
  const nhom = NHOM.map((n) => {
    const dong: DongBang[] = DONG.filter((d) => d.nhom === n.ma).map((d) => ({
      ten: d.ten, laTong: false, nhom: n.ma,
      o: ky.map((k) => tinhO(d, k, ngayLay, pv, tong)) as [O, O, O],
    }))
    if (n.coTong && dong.length > 1) {
      dong.push({ ten: `Cộng ${n.ten.toLowerCase()}`, laTong: true, nhom: n.ma,
        o: [0, 1, 2].map((i) => congNhom(dong.map((r) => r.o[i]))) as [O, O, O] })
    }
    return { ...n, dong }
  })
  // Bản ghi không có ngày / ngày sau ngày lấy: không phân bổ được vào kỳ nào (Codex #12).
  const ghiChuGoi: string[] = []
  for (const d of DONG) {
    if (d.nguon === 'HSX') continue
    const p = pv.get(khoaPhamVi(d))
    if (!p) continue
    const ten = d.nguon === 'HSN' ? TEN_THU_TUC[d.ma] : d.ten
    if (p.soKhongNgay > 0) ghiChuGoi.push(`${ten}: ${p.soKhongNgay} bản ghi không có ngày, không tính vào kỳ nào`)
    if (p.soNgayTuongLai > 0) ghiChuGoi.push(`${ten}: ${p.soNgayTuongLai} bản ghi có ngày sau ngày lấy số (dữ liệu QLVT nghi sai), không tính`)
  }
  return { nhom, ghiChuGoi }
}

/** Tạo hàm cộng từ các dòng theo ngày `[khoa, ngay, so]` (khoa: TK:<ma> / HSN:<ma> / HSX:<ma>). */
export function hamTong(dong: Iterable<{ khoa: string; ngay: string; so: number }>) {
  const m = new Map<string, { ngay: string; so: number }[]>()
  for (const r of dong) {
    let a = m.get(r.khoa)
    if (!a) m.set(r.khoa, (a = []))
    a.push({ ngay: r.ngay, so: r.so })
  }
  return (khoa: string, tu: string, den: string) =>
    (m.get(khoa) ?? []).reduce((s, r) => (r.ngay >= tu && r.ngay <= den ? s + r.so : s), 0)
}
