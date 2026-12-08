-- Hoàn nguyên migration 060 (NHÁP v7): gỡ 9 bảng tập huấn lái xe KDVT và 9 hàm.
-- MẤT DỮ LIỆU CÓ CHỦ Ý: đợt, lớp, học viên, kết quả, QĐ công nhận, GCN, người phụ trách.
-- Từ chối nếu đã có kết quả được công nhận hoặc đã có GCN: đó là hồ sơ phải lưu 05 năm (NĐ 218 Đ4 k1 điểm d),
-- phải sao lưu và xử lý trước. Chạy lại được: bảng không tồn tại thì không làm gì.

BEGIN;

-- Chạy trong cửa sổ dừng ghi. Thứ tự khoá của luồng ứng dụng (học viên → đợt; kết quả → GCN) khác thứ tự dưới đây,
-- nên có thể khoá chết với một giao dịch đang ghi: chờ tối đa 5 giây rồi bỏ, chạy lại sau (Codex vòng 2 #8).
SET LOCAL lock_timeout = '5s';

-- Khoá chặn ghi trước khi đếm, để không có GCN/QĐ chen vào giữa lúc kiểm tra và lúc xoá.
DO $$ BEGIN
  IF to_regclass('public.tap_huan_gcn') IS NOT NULL THEN LOCK TABLE public.tap_huan_gcn IN ACCESS EXCLUSIVE MODE; END IF;
  IF to_regclass('public.tap_huan_ket_qua') IS NOT NULL THEN LOCK TABLE public.tap_huan_ket_qua IN ACCESS EXCLUSIVE MODE; END IF;
  IF to_regclass('public.tap_huan_qd_cong_nhan') IS NOT NULL THEN LOCK TABLE public.tap_huan_qd_cong_nhan IN ACCESS EXCLUSIVE MODE; END IF;
  IF to_regclass('public.tap_huan_dot') IS NOT NULL THEN LOCK TABLE public.tap_huan_dot IN ACCESS EXCLUSIVE MODE; END IF;
  IF to_regclass('public.tap_huan_dinh_chinh') IS NOT NULL THEN LOCK TABLE public.tap_huan_dinh_chinh IN ACCESS EXCLUSIVE MODE; END IF;
  IF to_regclass('public.tap_huan_hoc_vien') IS NOT NULL THEN LOCK TABLE public.tap_huan_hoc_vien IN ACCESS EXCLUSIVE MODE; END IF;
END $$;

-- v2 (Codex #6): từ chối khi còn BẤT KỲ hồ sơ kết quả nào — GCN, kết quả (kể cả chưa công nhận, người trượt),
-- QĐ công nhận, hoặc đợt đã ghi biên bản tổng kết.
DO $$
DECLARE n integer;
BEGIN
  IF to_regclass('public.tap_huan_gcn') IS NOT NULL THEN
    EXECUTE 'SELECT count(*) FROM public.tap_huan_gcn' INTO n;
    IF n > 0 THEN
      RAISE EXCEPTION 'Còn % Giấy chứng nhận tập huấn: sao lưu rồi xử lý trước khi hoàn nguyên', n;
    END IF;
  END IF;
  IF to_regclass('public.tap_huan_ket_qua') IS NOT NULL THEN
    EXECUTE 'SELECT count(*) FROM public.tap_huan_ket_qua' INTO n;
    IF n > 0 THEN
      RAISE EXCEPTION 'Còn % kết quả kiểm tra: sao lưu rồi xử lý trước khi hoàn nguyên', n;
    END IF;
  END IF;
  IF to_regclass('public.tap_huan_qd_cong_nhan') IS NOT NULL THEN
    EXECUTE 'SELECT count(*) FROM public.tap_huan_qd_cong_nhan' INTO n;
    IF n > 0 THEN
      RAISE EXCEPTION 'Còn % quyết định công nhận: sao lưu rồi xử lý trước khi hoàn nguyên', n;
    END IF;
  END IF;
  IF to_regclass('public.tap_huan_dinh_chinh') IS NOT NULL THEN
    EXECUTE 'SELECT count(*) FROM public.tap_huan_dinh_chinh' INTO n;
    IF n > 0 THEN
      RAISE EXCEPTION 'Còn % bản đính chính: sao lưu rồi xử lý trước khi hoàn nguyên', n;
    END IF;
  END IF;
  -- v7 (Codex v7 #3): hồ sơ đình chỉ học viên (có thể chưa có kết quả nào) cũng phải giữ.
  IF to_regclass('public.tap_huan_hoc_vien') IS NOT NULL AND EXISTS (SELECT 1 FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'tap_huan_hoc_vien' AND column_name = 'dinhChiLuc') THEN
    EXECUTE 'SELECT count(*) FROM public.tap_huan_hoc_vien WHERE "dinhChiLuc" IS NOT NULL' INTO n;
    IF n > 0 THEN
      RAISE EXCEPTION 'Còn % học viên bị đình chỉ: sao lưu rồi xử lý trước khi hoàn nguyên', n;
    END IF;
  END IF;
  IF to_regclass('public.tap_huan_dot') IS NOT NULL THEN
    EXECUTE 'SELECT count(*) FROM public.tap_huan_dot WHERE "ngayBienBanTongKet" IS NOT NULL' INTO n;
    IF n > 0 THEN
      RAISE EXCEPTION 'Còn % đợt đã có biên bản tổng kết: sao lưu rồi xử lý trước khi hoàn nguyên', n;
    END IF;
  END IF;
END $$;

-- DROP TABLE kéo theo trigger của bảng đó; không cần tắt trigger.
DROP TABLE IF EXISTS public.tap_huan_gcn;
DROP TABLE IF EXISTS public.tap_huan_dinh_chinh;
DROP TABLE IF EXISTS public.tap_huan_ket_qua;
DROP TABLE IF EXISTS public.tap_huan_qd_cong_nhan;
DROP TABLE IF EXISTS public.tap_huan_hoc_vien;
DROP TABLE IF EXISTS public.tap_huan_don_vi_dang_ky;
DROP TABLE IF EXISTS public.tap_huan_lop;
DROP TABLE IF EXISTS public.tap_huan_dot;
DROP TABLE IF EXISTS public.tap_huan_phu_trach;

DROP FUNCTION IF EXISTS public.tap_huan_ket_qua_kiem();
DROP FUNCTION IF EXISTS public.tap_huan_hoc_vien_khoa();
DROP FUNCTION IF EXISTS public.tap_huan_qd_kiem();
DROP FUNCTION IF EXISTS public.tap_huan_gcn_kiem();
DROP FUNCTION IF EXISTS public.tap_huan_dot_kiem();
DROP FUNCTION IF EXISTS public.tap_huan_lop_kiem();
DROP FUNCTION IF EXISTS public.tap_huan_dot_da_chot(text);
DROP FUNCTION IF EXISTS public.tap_huan_dinh_chinh_khoa();
DROP FUNCTION IF EXISTS public.tap_huan_dinh_chinh_hoc_vien(text, text, jsonb, text, text, date, text);
DROP FUNCTION IF EXISTS public.tap_huan_060_phien_ban();
-- Tên hàm của bản nháp v1 (nếu bản sao từng áp v1)
DROP FUNCTION IF EXISTS public.tap_huan_qd_khoa();
DROP FUNCTION IF EXISTS public.tap_huan_lop_cap_nhat();

COMMIT;
