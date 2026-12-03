-- ============================================================================
-- Hoàn tác migration NHÁP 063 (VT-08a, hiệu chỉnh từng giấy QLVT). Xoá 2 bảng + hàm. Không đụng 061, 062.
-- Từ chối nếu đã có hiệu chỉnh hoặc nhật ký, trừ khi trong cùng phiên: SET qlvt.cho_phep_xoa_du_lieu = 'co';
-- (hiệu chỉnh là công sức nhập tay của lãnh đạo phòng, KHÔNG lấy lại được từ QLVT: sao lưu trước — pg_dump bảng
--  qlvt_hc_giay, qlvt_vt08_nhat_ky).
-- ============================================================================
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $$
DECLARE
  co boolean := false;
  b text;
  r boolean;
BEGIN
  -- Kiểm TỪNG bảng độc lập (Codex VT-08 #15: một bảng còn sót vẫn phải chặn nếu có dữ liệu).
  FOREACH b IN ARRAY ARRAY['qlvt_hc_giay', 'qlvt_vt08_nhat_ky'] LOOP
    IF to_regclass('public.' || b) IS NOT NULL THEN
      EXECUTE format('LOCK TABLE public.%I IN ACCESS EXCLUSIVE MODE', b);
      EXECUTE format('SELECT EXISTS (SELECT 1 FROM public.%I)', b) INTO r;
      co := co OR r;
    END IF;
  END LOOP;
  IF co AND coalesce(current_setting('qlvt.cho_phep_xoa_du_lieu', true), '') <> 'co' THEN
    RAISE EXCEPTION 'Đã có hiệu chỉnh/nhật ký VT-08: sao lưu rồi SET qlvt.cho_phep_xoa_du_lieu = ''co'' trước';
  END IF;
END $$;

DROP TABLE IF EXISTS public.qlvt_hc_giay;
DROP TABLE IF EXISTS public.qlvt_vt08_nhat_ky;
DROP FUNCTION IF EXISTS public.qlvt_hc_giay_nk();
DROP FUNCTION IF EXISTS public.qlvt_hc_giay_bv();
DROP FUNCTION IF EXISTS public.qlvt_vt08_nhat_ky_bv();
DROP FUNCTION IF EXISTS public.qlvt_la_lanh_dao_qlvt(text);
DROP FUNCTION IF EXISTS public.qlvt_hc_hop_le(text, jsonb, jsonb, jsonb, boolean);
DROP FUNCTION IF EXISTS public.qlvt_ngay_hop_le(text);
DROP FUNCTION IF EXISTS public.qlvt_khoa_giay(text, text, text, text, text, date);
DROP FUNCTION IF EXISTS public.qlvt_chuan(text);
DROP FUNCTION IF EXISTS public.qlvt_063_phien_ban();

COMMIT;
