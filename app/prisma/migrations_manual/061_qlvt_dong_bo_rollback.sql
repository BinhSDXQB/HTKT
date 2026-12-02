-- Hoàn nguyên migration 061 (NHÁP v4): gỡ 9 bảng đồng bộ số liệu QLVT và các hàm trigger.
-- MẤT DỮ LIỆU CÓ CHỦ Ý: token, lịch sử các lần đồng bộ, số liệu tổng hợp của từng lần, lịch sử con trỏ.
-- Số liệu là bản sao tổng hợp từ QLVT (đồng bộ lại được), nhưng lịch sử là bằng chứng "trang đã hiện số nào, lúc nào".
-- Vì vậy: còn bất kỳ lần đồng bộ hoặc token nào thì TỪ CHỐI, trừ khi người chạy chủ động đặt trong cùng phiên:
--     SET qlvt.cho_phep_xoa_du_lieu = 'co';
-- và đã sao lưu trước (pg_dump -t 'public.qlvt_*'). Chạy lại được: bảng không tồn tại thì bỏ qua.

BEGIN;
SET LOCAL lock_timeout = '5s';

DO $$ BEGIN
  IF to_regclass('public.qlvt_phien_hien_hanh') IS NOT NULL THEN LOCK TABLE public.qlvt_phien_hien_hanh IN ACCESS EXCLUSIVE MODE; END IF;
  IF to_regclass('public.qlvt_lan_dong_bo') IS NOT NULL THEN LOCK TABLE public.qlvt_lan_dong_bo IN ACCESS EXCLUSIVE MODE; END IF;
  IF to_regclass('public.qlvt_token') IS NOT NULL THEN LOCK TABLE public.qlvt_token IN ACCESS EXCLUSIVE MODE; END IF;
END $$;

DO $$
DECLARE n integer; m integer;
BEGIN
  -- Đếm từng bảng còn tồn tại, độc lập (kể cả khi cài dở; token đã thu hồi cũng là vết cấp quyền) — Codex v1 #18, v2.
  n := 0;
  IF to_regclass('public.qlvt_lan_dong_bo') IS NOT NULL THEN
    EXECUTE 'SELECT count(*) FROM public.qlvt_lan_dong_bo' INTO m; n := n + m;
  END IF;
  IF to_regclass('public.qlvt_token') IS NOT NULL THEN
    EXECUTE 'SELECT count(*) FROM public.qlvt_token' INTO m; n := n + m;
  END IF;
  IF n > 0 AND COALESCE(current_setting('qlvt.cho_phep_xoa_du_lieu', true), '') <> 'co' THEN
    RAISE EXCEPTION 'Còn % lần đồng bộ hoặc token QLVT: sao lưu rồi SET qlvt.cho_phep_xoa_du_lieu = ''co'' nếu thật sự muốn gỡ', n;
  END IF;
END $$;

-- DROP TABLE không kích hoạt trigger dòng hay trigger chặn xoá sạch, nên gỡ được bảng bất biến.
DROP TABLE IF EXISTS public.qlvt_phien_lich_su;
DROP TABLE IF EXISTS public.qlvt_phien_hien_hanh;
DROP TABLE IF EXISTS public.qlvt_so_theo_don_vi;
DROP TABLE IF EXISTS public.qlvt_so_hien_tai;
DROP TABLE IF EXISTS public.qlvt_ho_so_ngay;
DROP TABLE IF EXISTS public.qlvt_thong_ke_ngay;
DROP TABLE IF EXISTS public.qlvt_pham_vi;
DROP TABLE IF EXISTS public.qlvt_lan_dong_bo;
DROP TABLE IF EXISTS public.qlvt_token;

DROP FUNCTION IF EXISTS public.qlvt_iso(timestamptz);
DROP FUNCTION IF EXISTS public.qlvt_061_phien_ban();
DROP FUNCTION IF EXISTS public.qlvt_lich_su_chi_qua_trigger();
DROP FUNCTION IF EXISTS public.qlvt_phien_ghi_lich_su();
DROP FUNCTION IF EXISTS public.qlvt_phien_bv();
DROP FUNCTION IF EXISTS public.qlvt_bat_bien();
DROP FUNCTION IF EXISTS public.qlvt_du_lieu_chen();
DROP FUNCTION IF EXISTS public.qlvt_lan_phai_niem_phong();
DROP FUNCTION IF EXISTS public.qlvt_lan_bv();
DROP FUNCTION IF EXISTS public.qlvt_lan_doi_chieu(bigint);
DROP FUNCTION IF EXISTS public.qlvt_token_bv();

COMMIT;
