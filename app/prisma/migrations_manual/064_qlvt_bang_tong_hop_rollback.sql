-- ============================================================================
-- Hoàn tác migration 064 (VT-08b, bảng tổng hợp QLVT). Xoá 3 bảng + hàm. Không đụng 061–063
-- (nhật ký qlvt_vt08_nhat_ky thuộc 063, chỉ thêm: các dòng doiTuong = 'BANG' được GIỮ lại làm vết).
-- Từ chối nếu đã có bảng tổng hợp, trừ khi trong cùng phiên: SET qlvt.cho_phep_xoa_du_lieu = 'co';
-- (bảng tự lập và số sửa tay là công sức nhập tay, KHÔNG lấy lại được từ QLVT: sao lưu trước — pg_dump bảng
--  qlvt_bang_th, qlvt_bang_th_hang, qlvt_bang_th_o).
-- ============================================================================
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $$
DECLARE
  co boolean := false;
  b text;
  r boolean;
BEGIN
  -- Kiểm TỪNG bảng độc lập (một bảng còn sót vẫn phải chặn nếu có dữ liệu).
  FOREACH b IN ARRAY ARRAY['qlvt_bang_th', 'qlvt_bang_th_hang', 'qlvt_bang_th_o'] LOOP
    IF to_regclass('public.' || b) IS NOT NULL THEN
      EXECUTE format('LOCK TABLE public.%I IN ACCESS EXCLUSIVE MODE', b);
      EXECUTE format('SELECT EXISTS (SELECT 1 FROM public.%I)', b) INTO r;
      co := co OR r;
    END IF;
  END LOOP;
  IF co AND coalesce(current_setting('qlvt.cho_phep_xoa_du_lieu', true), '') <> 'co' THEN
    RAISE EXCEPTION 'Đã có bảng tổng hợp VT-08b: sao lưu rồi SET qlvt.cho_phep_xoa_du_lieu = ''co'' trước';
  END IF;
END $$;

DROP TABLE IF EXISTS public.qlvt_bang_th_o;
DROP TABLE IF EXISTS public.qlvt_bang_th_hang;
DROP TABLE IF EXISTS public.qlvt_bang_th;
DROP FUNCTION IF EXISTS public.qlvt_bang_th_con_bv();
DROP FUNCTION IF EXISTS public.qlvt_bang_th_nk();
DROP FUNCTION IF EXISTS public.qlvt_bang_th_bv();
DROP FUNCTION IF EXISTS public.qlvt_bang_mau_hop_le(jsonb);
DROP FUNCTION IF EXISTS public.qlvt_064_phien_ban();

COMMIT;
