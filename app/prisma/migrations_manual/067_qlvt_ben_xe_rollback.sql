-- ============================================================================
-- Hoàn tác migration 067 (NHÁP v2, QV-10 bến xe). Xoá các bảng qlvt_bx_*, hàm, trigger.
-- Từ chối nếu có dữ liệu NGOÀI phần 067 tự nạp: bất kỳ dòng nào ở bảng nhập tay / nhật ký, hoặc danh mục khác bản nạp sẵn
--   (17 tiêu chí, 19 chỉ tiêu, 2 mốc chuyển tiếp) (v2, Codex 067 #19).
-- Muốn hoàn tác khi đã có dữ liệu: (1) pg_dump các bảng qlvt_bx_* và kiểm tệp dump đọc lại được; (2) trong CÙNG giao dịch
--   chạy tệp này, đặt SET LOCAL qlvt.cho_phep_hoan_tac_067 = 'co' (cờ RIÊNG, khác cờ xoá dòng, chỉ sống trong giao dịch;
--   v2, Codex #20). Cờ chỉ chống nhầm, không phải kiểm soát quyền.
-- Không đụng bảng 061–066, users, to_chuc, administrative_units. Không dùng CASCADE.
-- ============================================================================
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $$
DECLARE co boolean;
BEGIN
  IF to_regclass('public.qlvt_bx_ben') IS NOT NULL THEN
    -- Khoá MỌI bảng sẽ xoá trước khi kiểm, giữ tới DROP.
    EXECUTE 'LOCK TABLE public.qlvt_bx_chu_the, public.qlvt_bx_ben, public.qlvt_bx_ma, public.qlvt_bx_khai_thac,
             public.qlvt_bx_qd, public.qlvt_bx_tieu_chi, public.qlvt_bx_chuyen_tiep, public.qlvt_bx_bien_ban,
             public.qlvt_bx_bb_tieu_chi, public.qlvt_bx_bb_nhom, public.qlvt_bx_cam_ket, public.qlvt_bx_chi_tieu,
             public.qlvt_bx_bc, public.qlvt_bx_bc_dong, public.qlvt_bx_nhat_ky IN ACCESS EXCLUSIVE MODE';
    EXECUTE 'SELECT EXISTS (SELECT 1 FROM public.qlvt_bx_chu_the) OR EXISTS (SELECT 1 FROM public.qlvt_bx_ben)
                 OR EXISTS (SELECT 1 FROM public.qlvt_bx_bc) OR EXISTS (SELECT 1 FROM public.qlvt_bx_nhat_ky)
                 OR (SELECT count(*) FROM public.qlvt_bx_tieu_chi) <> 17
                 OR (SELECT count(*) FROM public.qlvt_bx_chi_tieu) <> 19
                 OR (SELECT count(*) FROM public.qlvt_bx_chuyen_tiep) <> 2' INTO co;
    IF co AND coalesce(current_setting('qlvt.cho_phep_hoan_tac_067', true), '') <> 'co' THEN
      RAISE EXCEPTION 'Có dữ liệu bến xe ngoài phần 067 tự nạp: pg_dump trước, rồi SET LOCAL qlvt.cho_phep_hoan_tac_067 = ''co'' trong cùng giao dịch';
    END IF;
  END IF;
END $$;

DROP TABLE IF EXISTS public.qlvt_bx_nhat_ky;
DROP TABLE IF EXISTS public.qlvt_bx_bc_dong;
DROP TABLE IF EXISTS public.qlvt_bx_bc;
DROP TABLE IF EXISTS public.qlvt_bx_chi_tieu;
DROP TABLE IF EXISTS public.qlvt_bx_cam_ket;
DROP TABLE IF EXISTS public.qlvt_bx_bb_nhom;
DROP TABLE IF EXISTS public.qlvt_bx_bb_tieu_chi;
DROP TABLE IF EXISTS public.qlvt_bx_bien_ban;
DROP TABLE IF EXISTS public.qlvt_bx_chuyen_tiep;
DROP TABLE IF EXISTS public.qlvt_bx_tieu_chi;
DROP TABLE IF EXISTS public.qlvt_bx_qd;
DROP TABLE IF EXISTS public.qlvt_bx_khai_thac;
DROP TABLE IF EXISTS public.qlvt_bx_ma;
DROP TABLE IF EXISTS public.qlvt_bx_ben;
DROP TABLE IF EXISTS public.qlvt_bx_chu_the;
DROP FUNCTION IF EXISTS public.qlvt_bx_tinh_trang(date);
DROP FUNCTION IF EXISTS public.qlvt_bx_goi_y_loai(text, numeric, numeric, numeric, numeric, numeric, numeric);
DROP FUNCTION IF EXISTS public.qlvt_bx_ghi_nhat_ky();
DROP FUNCTION IF EXISTS public.qlvt_bx_cam_xoa();
DROP FUNCTION IF EXISTS public.qlvt_bx_cam_sua_danh_muc();
DROP FUNCTION IF EXISTS public.qlvt_bx_kt_bc_bv();
DROP FUNCTION IF EXISTS public.qlvt_bx_bcd_bv();
DROP FUNCTION IF EXISTS public.qlvt_bx_bc_bv();
DROP FUNCTION IF EXISTS public.qlvt_bx_qd_bv();
DROP FUNCTION IF EXISTS public.qlvt_bx_khoang_bv();
DROP FUNCTION IF EXISTS public.qlvt_bx_bat_bien();
DROP FUNCTION IF EXISTS public.qlvt_067_phien_ban();

COMMIT;
