-- ============================================================================
-- Hoàn tác migration 065 (NHÁP, VT-12, lịch sử giấy QLVT). Xoá 2 bảng + hàm. Không đụng 061–064.
-- Từ chối nếu đã có quan sát / lịch sử, trừ khi trong cùng phiên: SET qlvt.cho_phep_xoa_du_lieu = 'co';
-- Lịch sử KHÔNG dựng lại được cho các lần mà danh sách giấy đã dọn: sao lưu trước — pg_dump bảng qlvt_ls_quan_sat, qlvt_ls_giay.
-- Trước khi hoàn tác: gỡ lời gọi qlvt_ls_ghi() khỏi mã nhận danh sách (nếu đã triển khai), nếu không thì nhận danh sách sẽ lỗi.
-- Thứ tự: hoàn tác 065 TRƯỚC 062 (FK qlvt_ls_quan_sat → qlvt_ds_lan). lock_timeout 5s: lỗi do khoá thì chạy lại lúc vắng.
-- ============================================================================
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $$
DECLARE
  co boolean := false;
  b text;
  r boolean;
BEGIN
  FOREACH b IN ARRAY ARRAY['qlvt_ls_quan_sat', 'qlvt_ls_giay'] LOOP
    IF to_regclass('public.' || b) IS NOT NULL THEN
      EXECUTE format('LOCK TABLE public.%I IN ACCESS EXCLUSIVE MODE', b);
      EXECUTE format('SELECT EXISTS (SELECT 1 FROM public.%I)', b) INTO r;
      co := co OR r;
    END IF;
  END LOOP;
  IF co AND coalesce(current_setting('qlvt.cho_phep_xoa_du_lieu', true), '') <> 'co' THEN
    RAISE EXCEPTION 'Đã có lịch sử giấy QLVT: sao lưu rồi SET qlvt.cho_phep_xoa_du_lieu = ''co'' trước';
  END IF;
END $$;

DROP TABLE IF EXISTS public.qlvt_ls_giay;
DROP TABLE IF EXISTS public.qlvt_ls_quan_sat;
DROP FUNCTION IF EXISTS public.qlvt_ls_tai(bigint);
DROP FUNCTION IF EXISTS public.qlvt_ls_ghi(bigint);
DROP FUNCTION IF EXISTS public.qlvt_ls_ap_dung_truoc(bigint);
DROP FUNCTION IF EXISTS public.qlvt_ls_giay_bv();
DROP FUNCTION IF EXISTS public.qlvt_ls_quan_sat_bv();
DROP FUNCTION IF EXISTS public.qlvt_ls_dang_ghi();
DROP FUNCTION IF EXISTS public.qlvt_ls_anh(public.qlvt_ds_giay);
DROP FUNCTION IF EXISTS public.qlvt_065_phien_ban();

COMMIT;
