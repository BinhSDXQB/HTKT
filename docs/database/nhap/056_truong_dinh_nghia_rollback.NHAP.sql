-- BẢN NHÁP v2 (sau phản biện Codex). Hoàn nguyên migration 056.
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
    -- Chỉ gỡ bảng do 056 tạo: phải có trigger của 056 trỏ đúng hàm của 056. Bảng trùng
    -- tên của việc khác (056 đã từ chối áp) thì không đụng.
    IF NOT EXISTS (SELECT 1 FROM pg_trigger t JOIN pg_proc p ON p.oid = t.tgfoid
                    WHERE t.tgrelid = to_regclass('public.truong_dinh_nghia')
                      AND t.tgname = 'trg_truong_dinh_nghia_truoc_ghi' AND p.proname = 'fn_truong_dinh_nghia_truoc_ghi') THEN
      RAISE EXCEPTION 'Dừng hoàn tác 056: bảng truong_dinh_nghia không mang trigger của 056, có thể không do 056 tạo';
    END IF;
    EXECUTE 'SELECT EXISTS (SELECT 1 FROM public.truong_dinh_nghia)' INTO co;
    IF co THEN RAISE EXCEPTION 'Dừng hoàn tác 056: truong_dinh_nghia đang có dữ liệu'; END IF;
  END IF;
END $$;

DROP TABLE IF EXISTS public.truong_dinh_nghia;
DROP FUNCTION IF EXISTS public.fn_truong_dinh_nghia_truoc_ghi();
DROP FUNCTION IF EXISTS public.fn_truong_dinh_nghia_chan_truncate();
COMMIT;
