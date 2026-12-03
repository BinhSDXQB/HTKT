/**
 * VT-05 K2: hằng số của tiện ích trình duyệt "QLVT - Lấy số tổng hợp cho phần mềm Sở" (tools/qlvt-tien-ich).
 * Mã tiện ích cố định nhờ khoá công khai trong manifest (tools/qlvt-tien-ich/khoa_cong_khai.txt); gen.mjs kiểm khớp.
 * Dùng được ở client (không import server-only).
 */
export const MA_TIEN_ICH_QLVT = 'mkkllbgoadnbgmeianjbhcniaahdbnhb'
/** Phiên bản tiện ích = goi.nguon.vba khi lập gói qua tiện ích; máy chủ phải đưa vào PHIEN_BAN_CHAP_NHAN.vba khi mở nhận. */
export const PHIEN_BAN_TIEN_ICH_QLVT = 'EXT_v3_20261203' // VT-07: gói QLVT_SYNC_v3 + danh sách giấy QLVT_DS_v1 (1.2.0)
