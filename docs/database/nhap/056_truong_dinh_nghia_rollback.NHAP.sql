-- BẢN NHÁP v1. Hoàn nguyên migration 056.
-- Từ chối nếu bảng đã có dữ liệu: định nghĩa trường là căn cứ đọc dữ liệu JSONB cũ,
-- không xoá ngầm. Muốn gỡ khi đã có dữ liệu thì xuất ra trước rồi xử lý tay có chủ ý.
-- Khoá ACCESS EXCLUSIVE lấy TRƯỚC khi kiểm rỗng và giữ đến COMMIT.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

DO $$
DECLARE co BOOLEAN;
BEGIN
  IF to_regclass('public.truong_dinh_nghia') IS NOT NULL THEN
    LOCK TABLE public.truong_dinh_nghia IN ACCESS EXCLUSIVE MODE;
    EXECUTE 'SELECT EXISTS (SELECT 1 FROM public.truong_dinh_nghia)' INTO co;
    IF co THEN RAISE EXCEPTION 'Dừng hoàn tác 056: truong_dinh_nghia đang có dữ liệu'; END IF;
  END IF;
END $$;

DROP TABLE IF EXISTS public.truong_dinh_nghia;
DROP FUNCTION IF EXISTS public.fn_truong_dinh_nghia_truoc_ghi();
DROP FUNCTION IF EXISTS public.fn_truong_dinh_nghia_chan_truncate();
COMMIT;
