/**
 * QV-08: phép tính DÙNG CHUNG giữa trang "Số liệu QLVT" (app/dashboard/phong-ql-vt/so-lieu-qlvt/page.tsx) và tool chatbot
 * (lib/chatbot/qlvt-tools.ts), để số chatbot đọc ra trùng số trên trang. Hàm thuần, không import server-only.
 */
import { MA_PHU_HIEU, LINH_VUC_QT } from './tong-hop-don-vi'
import type { LoaiGiay } from './danh-sach'

/** Thẻ của gói cũ (v2, không có TH_*). */
export const THE_CU = ['DV_HL', 'GPKD_HL', 'PH_XT_HL', 'PH_HD_HL', 'PH_CD_HL', 'PH_TX_HL', 'PH_DL_HL', 'LV_HL', 'TB_HL']

/** Số của các thẻ tổng (gói v3): phù hiệu gồm cả biển hiệu xe du lịch (DL); quốc tế, liên vận cộng theo lĩnh vực. */
export function soThe(v: (k: string) => number) {
  return {
    phuHieu: MA_PHU_HIEU.reduce((a, x) => a + v(`PH_${x}_HL`), 0),
    tongQT: LINH_VUC_QT.reduce((a, x) => a + v(`TH_QT_${x}`), 0),
    tongLV: LINH_VUC_QT.reduce((a, x) => a + v(`TH_LV_${x}`), 0),
  }
}

/** Sắp hết hạn tính tại lúc chụp từ số của gói (khi chưa có danh sách). QT không có số này trong gói. */
export function hetHanTuGoi(l: LoaiGiay, v: (k: string) => number): { qua: number | null; d30: number | null; d60: number | null; d90: number | null } {
  const coSo = l === 'PH' ? MA_PHU_HIEU.map((x) => `PH_${x}`) : l === 'GPKD' ? ['GPKD'] : l === 'LV' ? ['LV'] : []
  if (!coSo.length) return { qua: null, d30: null, d60: null, d90: null }
  const c = (h: string) => coSo.reduce((a, x) => a + v(`${x}_${h}`), 0)
  return { qua: c('QUA_HAN_CON_HL'), d30: c('HH30'), d60: c('HH60'), d90: c('HH90') }
}
