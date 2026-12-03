-- ============================================================================
-- Hoàn tác migration 062 (VT-07, danh sách giấy QLVT). Xoá 2 bảng qlvt_ds_* và hàm trigger.
-- Từ chối nếu đã có danh sách, trừ khi trong cùng phiên: SET qlvt.cho_phep_xoa_du_lieu = 'co';
-- (dữ liệu là bản chụp từ QLVT, lấy lại được bằng nút "Lấy số từ QLVT"). Không đụng bảng 061.
-- ============================================================================
BEGIN;
SET LOCAL lock_timeout = '5s';

-- Kiểm bằng EXECUTE: PL/pgSQL phân tích cả vế "EXISTS (SELECT … FROM qlvt_ds_lan)" kể cả khi bảng chưa có (bắt được khi
-- thử trên bản sao 03/12/2026).
DO $$
DECLARE co boolean;
BEGIN
  IF to_regclass('public.qlvt_ds_lan') IS NOT NULL THEN
    -- Khoá trước khi kiểm, giữ tới DROP: không để giao dịch khác chèn danh sách giữa lúc kiểm và lúc xoá (Codex VT-07 #9).
    EXECUTE 'LOCK TABLE public.qlvt_ds_lan, public.qlvt_ds_giay IN ACCESS EXCLUSIVE MODE';
    EXECUTE 'SELECT EXISTS (SELECT 1 FROM public.qlvt_ds_lan)' INTO co;
    IF co AND coalesce(current_setting('qlvt.cho_phep_xoa_du_lieu', true), '') <> 'co' THEN
      RAISE EXCEPTION 'Đã có danh sách QLVT: muốn xoá thì SET qlvt.cho_phep_xoa_du_lieu = ''co'' trước';
    END IF;
  END IF;
END $$;

DROP TABLE IF EXISTS public.qlvt_ds_giay;
DROP TABLE IF EXISTS public.qlvt_ds_lan;
DROP FUNCTION IF EXISTS public.qlvt_ds_doi_chieu();
DROP FUNCTION IF EXISTS public.qlvt_ds_giay_bv();
DROP FUNCTION IF EXISTS public.qlvt_ds_lan_bv();
DROP FUNCTION IF EXISTS public.qlvt_062_phien_ban();

COMMIT;
