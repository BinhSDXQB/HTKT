-- ============================================================================
-- Hoàn tác migration 065 v3 (NHÁP, VT-12, lịch sử giấy QLVT). Xoá 3 bảng + hàm + trigger giữ THIEU_KHOA trên qlvt_ds_lan.
-- Không đụng dữ liệu 061–064. Sau hoàn tác, danh sách THIEU_KHOA đang giữ sẽ bị dọn theo quy tắc 062/066 ở lượt nhận kế tiếp.
-- Từ chối nếu đã có quan sát / lịch sử / nhật ký xoá, trừ khi trong cùng phiên: SET qlvt.cho_phep_xoa_du_lieu = 'co';
-- Lịch sử KHÔNG dựng lại được cho các lần mà danh sách giấy đã dọn: sao lưu trước — pg_dump qlvt_ls_quan_sat, qlvt_ls_giay, qlvt_ls_xoa.
-- Mã nhận danh sách chỉ gọi qlvt_ls_* khi daCai065() thấy dấu 065_v3; tệp này xoá dấu đó nên mã tự thôi gọi (không cần gỡ
-- mã). Chạy lúc không có lượt nhận danh sách: lượt đang chạy giữa lúc kiểm dấu và lúc gọi hàm sẽ lỗi và hoàn tác cả lượt.
-- Thứ tự: hoàn tác 065 TRƯỚC 062 (FK qlvt_ls_quan_sat → qlvt_ds_lan). lock_timeout 5s: lỗi do khoá thì chạy lại lúc vắng.
-- ============================================================================
BEGIN;
SET LOCAL lock_timeout = '5s';
SELECT pg_advisory_xact_lock(hashtext('qlvt_dong_bo'));   -- không chen giữa một lượt nhận danh sách

DO $$
DECLARE
  co boolean := false;
  b text;
  r boolean;
BEGIN
  FOREACH b IN ARRAY ARRAY['qlvt_ls_quan_sat', 'qlvt_ls_giay', 'qlvt_ls_xoa'] LOOP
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

-- v3: trigger giữ danh sách THIEU_KHOA nằm trên bảng qlvt_ds_lan (062, còn lại sau hoàn tác) → gỡ trước, kẻo trigger gọi hàm đã xoá.
DROP TRIGGER IF EXISTS qlvt_ds_lan_giu_thieu_khoa ON public.qlvt_ds_lan;
DROP FUNCTION IF EXISTS public.qlvt_ds_lan_giu_thieu_khoa();
DROP FUNCTION IF EXISTS public.qlvt_ls_giu_ds(bigint);
DROP FUNCTION IF EXISTS public.qlvt_ls_xoa_qua_han();
DROP TABLE IF EXISTS public.qlvt_ls_xoa;
DROP FUNCTION IF EXISTS public.qlvt_ls_xoa_bv();
DROP TABLE IF EXISTS public.qlvt_ls_giay;
DROP TABLE IF EXISTS public.qlvt_ls_quan_sat;
DROP FUNCTION IF EXISTS public.qlvt_ls_moc_xoa();
DROP FUNCTION IF EXISTS public.qlvt_ls_tai(bigint);
DROP FUNCTION IF EXISTS public.qlvt_ls_ghi(bigint);
DROP FUNCTION IF EXISTS public.qlvt_ls_ap_dung_truoc(bigint);
DROP FUNCTION IF EXISTS public.qlvt_ls_giay_bv();
DROP FUNCTION IF EXISTS public.qlvt_ls_quan_sat_bv();
DROP FUNCTION IF EXISTS public.qlvt_ls_dang_ghi();
DROP FUNCTION IF EXISTS public.qlvt_ls_anh(public.qlvt_ds_giay);
DROP FUNCTION IF EXISTS public.qlvt_065_phien_ban();

COMMIT;
