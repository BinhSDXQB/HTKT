-- BẢN NHÁP v2 (sau phản biện Codex). Hoàn nguyên migration 057.
-- Từ chối nếu một trong hai bảng đã có dữ liệu: thiết bị và nhật ký thao tác là bằng
-- chứng, không xoá ngầm. Muốn gỡ khi đã có dữ liệu thì xuất ra trước rồi xử lý tay.
-- Khoá ACCESS EXCLUSIVE lấy TRƯỚC khi kiểm rỗng và giữ đến COMMIT.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

-- Cùng khoá tuần tự hoá với 054 và hoàn tác 054 (xem 054): hoàn tác 054 phải thấy đúng 057 đã áp hay chưa.
SELECT pg_advisory_xact_lock(hashtext('htkt_v72_dong_bo'));

DO $$
DECLARE co BOOLEAN;
BEGIN
  -- Chỉ gỡ bảng do 057 tạo: mỗi bảng phải mang trigger của 057 trỏ đúng hàm của 057.
  -- Bảng trùng tên của việc khác (057 đã từ chối áp) thì không đụng.
  IF to_regclass('public.dong_bo_thao_tac') IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM pg_trigger t JOIN pg_proc p ON p.oid = t.tgfoid
        WHERE t.tgrelid = to_regclass('public.dong_bo_thao_tac')
          AND t.tgname = 'trg_dong_bo_thao_tac_truoc_ghi' AND p.proname = 'fn_dong_bo_thao_tac_truoc_ghi') THEN
    RAISE EXCEPTION 'Dừng hoàn tác 057: bảng dong_bo_thao_tac không mang trigger của 057, có thể không do 057 tạo';
  END IF;
  IF to_regclass('public.thiet_bi') IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM pg_trigger t JOIN pg_proc p ON p.oid = t.tgfoid
        WHERE t.tgrelid = to_regclass('public.thiet_bi')
          AND t.tgname = 'trg_thiet_bi_truoc_ghi' AND p.proname = 'fn_thiet_bi_truoc_ghi') THEN
    RAISE EXCEPTION 'Dừng hoàn tác 057: bảng thiet_bi không mang trigger của 057, có thể không do 057 tạo';
  END IF;
  IF to_regclass('public.dong_bo_thao_tac') IS NOT NULL THEN
    LOCK TABLE public.dong_bo_thao_tac IN ACCESS EXCLUSIVE MODE;
    EXECUTE 'SELECT EXISTS (SELECT 1 FROM public.dong_bo_thao_tac)' INTO co;
    IF co THEN RAISE EXCEPTION 'Dừng hoàn tác 057: dong_bo_thao_tac đang có dữ liệu'; END IF;
  END IF;
  IF to_regclass('public.thiet_bi') IS NOT NULL THEN
    LOCK TABLE public.thiet_bi IN ACCESS EXCLUSIVE MODE;
    EXECUTE 'SELECT EXISTS (SELECT 1 FROM public.thiet_bi)' INTO co;
    IF co THEN RAISE EXCEPTION 'Dừng hoàn tác 057: thiet_bi đang có dữ liệu'; END IF;
  END IF;
END $$;

DROP TABLE IF EXISTS public.dong_bo_thao_tac;
DROP TABLE IF EXISTS public.thiet_bi;
DROP FUNCTION IF EXISTS public.fn_dong_bo_thao_tac_truoc_ghi();
DROP FUNCTION IF EXISTS public.fn_thiet_bi_truoc_ghi();
DROP FUNCTION IF EXISTS public.fn_dong_bo_chan_truncate();
COMMIT;
