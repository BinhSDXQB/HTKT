-- ============================================================================
-- BẢN NHÁP v2 (sau phản biện Codex vòng 1) — CHƯA DUYỆT, CHƯA ÁP VÀO CSDL THẬT.
-- Không đặt vào app/prisma/migrations_manual cho đến khi được duyệt.
--
-- Migration 054 — Cột version cho 3 bảng sẽ đồng bộ tablet (bước E3)
--
-- Vì sao: thiết kế đồng bộ (DATA_SYNC_DESIGN.md, quy tắc 3) cần biết bản ghi đã bị
-- người khác sửa kể từ lúc tablet tải về hay chưa. `updatedAt` không dùng được cho
-- việc này: hai bảng do Prisma đặt giờ theo đồng hồ tiến trình Node, độ phân giải
-- mili giây, và mã có thể ghi mà không đổi nó. Cần một số đếm do CSDL tự tăng.
--
-- Cách tăng: TRIGGER BEFORE UPDATE của CSDL, không phải mã ứng dụng. Lý do: rủi ro
-- đã ghi trong kế hoạch là "đường ghi cũ không tăng version làm sai kiểm tra xung
-- đột". Hiện có 16 lời gọi Prisma và 4 script SQL thô ghi vào 3 bảng này; tăng ở
-- trigger thì mọi lệnh UPDATE đi qua trigger đều được tính, kể cả migration sửa dữ
-- liệu hàng loạt và script viết sau này.
--
-- Quy tắc được CSDL bảo đảm (khi trigger đang bật):
--   - mỗi lệnh UPDATE chạm dòng thì version = version cũ + 1, dù lệnh gửi số khác
--     (kể cả UPDATE không đổi giá trị nào: chấp nhận báo xung đột thừa, không chấp
--     nhận bỏ sót);
--   - version >= 1; dòng mới không gửi version thì nhận 1.
--
-- GIỚI HẠN, không được CSDL bảo đảm:
--   - INSERT giữ nguyên version được gửi (mặc định 1). Cố ý: khôi phục chỉ-dữ-liệu
--     (COPY, pg_restore --data-only) và sao chép bảng phải giữ được số phiên bản đã
--     sao lưu. Mã ứng dụng không được tự gửi version khi tạo mới.
--   - Trigger không chạy khi phiên đặt session_replication_role = replica, khi
--     trigger bị tắt (ALTER TABLE ... DISABLE TRIGGER), hoặc trên máy nhận logical
--     replication. Tài khoản ứng dụng không nên là chủ bảng có thói quen làm vậy.
--   - Xoá cứng rồi chèn lại CÙNG id làm version quay về số nhỏ: một bản tablet cũ
--     có thể trùng (id, version) với dòng mới và vượt qua kiểm tra. Ba bảng đều dùng
--     xoá mềm; id do máy sinh ngẫu nhiên nên không tự lặp. Hai script nhập của Trung
--     tâm Bảo trì xoá cứng rồi chèn lại (id mới) — phải đổi trước khi bật đồng bộ,
--     xem E3_VERSION_DUONG_GHI.md.
--   - Tầng ứng dụng phải: gửi version đã đọc, ghi bằng `WHERE id = $1 AND version = $2`,
--     lấy version mới bằng RETURNING. 0 dòng bị sửa nghĩa là bản ghi không còn hoặc
--     đã đổi version; đọc lại để phân biệt.
--
-- Chỉ thêm: 3 cột, 3 CHECK, 1 hàm, 3 trigger. Không đổi dữ liệu hiện có ngoài việc
-- mọi dòng nhận version = 1. Không đụng hàm fn_htkt_truoc_ghi sẵn có (đã đọc: hàm
-- không so cả dòng NEW/OLD, không ghi to_jsonb(NEW), không có nhánh RETURN OLD/NULL,
-- nên thứ tự chạy của hai trigger không ảnh hưởng nhau).
-- View v_htkt_doi_tuong KHÔNG tự có cột mới (dấu * trong view được khai triển lúc
-- tạo view); cần migration riêng nếu muốn view trả version.
-- Khoá: ACCESS EXCLUSIVE trên 3 bảng trong vài mili giây (bảng 0 / 532 / 91 dòng).
-- lock_timeout tính cho từng lần chờ khoá, nên tệ nhất chờ 3 x 5 giây rồi dừng,
-- chưa sửa gì. Nên áp ngoài giờ làm việc.
-- Migration MỘT LẦN: thấy bất kỳ đối tượng nào của mình đã tồn tại thì từ chối.
-- Hoàn tác: 054_version_dong_bo_rollback.NHAP.sql
-- ============================================================================

BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

-- Khoá tuần tự hoá dùng chung cho 054, hoàn tác 054, 057, hoàn tác 057: hai trong số
-- đó không chạy chen nhau được (hoàn tác 054 phải thấy đúng việc 057 đã áp hay chưa).
SELECT pg_advisory_xact_lock(hashtext('htkt_v72_dong_bo'));

DO $$
DECLARE
  b TEXT;
BEGIN
  FOREACH b IN ARRAY ARRAY['htkt_doi_tuong', 'nghiep_vu_ban_ghi', 'cong_viec'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
                    WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relname = b) THEN
      RAISE EXCEPTION 'mig054: không thấy bảng public.%', b;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_attribute a
                WHERE a.attrelid = ('public.' || quote_ident(b))::regclass
                  AND a.attname = 'version' AND a.attnum > 0 AND NOT a.attisdropped) THEN
      RAISE EXCEPTION 'mig054: bảng public.% đã có cột version. Migration đã áp hoặc áp dở; không tự vá.', b;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_trigger t
                WHERE t.tgrelid = ('public.' || quote_ident(b))::regclass
                  AND t.tgname = 'trg_' || b || '_tang_version') THEN
      RAISE EXCEPTION 'mig054: trigger trg_%_tang_version đã tồn tại', b;
    END IF;
  END LOOP;
  IF EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
              WHERE n.nspname = 'public' AND p.proname = 'fn_tang_version') THEN
    RAISE EXCEPTION 'mig054: hàm public.fn_tang_version đã tồn tại';
  END IF;
END $$;

-- Lấy đủ khoá trước khi sửa: hết thời gian chờ thì dừng, chưa sửa bảng nào.
LOCK TABLE public.cong_viec, public.htkt_doi_tuong, public.nghiep_vu_ban_ghi IN ACCESS EXCLUSIVE MODE;

-- Mặc định là hằng số nên PostgreSQL không ghi lại heap của bảng; CHECK được kiểm
-- bằng một lượt quét bảng (vài trăm dòng).
ALTER TABLE public.htkt_doi_tuong
  ADD COLUMN version INTEGER NOT NULL DEFAULT 1,
  ADD CONSTRAINT htkt_doi_tuong_version_duong CHECK (version >= 1);
ALTER TABLE public.nghiep_vu_ban_ghi
  ADD COLUMN version INTEGER NOT NULL DEFAULT 1,
  ADD CONSTRAINT nghiep_vu_ban_ghi_version_duong CHECK (version >= 1);
ALTER TABLE public.cong_viec
  ADD COLUMN version INTEGER NOT NULL DEFAULT 1,
  ADD CONSTRAINT cong_viec_version_duong CHECK (version >= 1);

CREATE FUNCTION public.fn_tang_version() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $fn$
BEGIN
  NEW.version := OLD.version + 1;
  RETURN NEW;
END $fn$;

COMMENT ON FUNCTION public.fn_tang_version() IS
  'Migration 054: tăng cột version mỗi lần UPDATE. Dùng chung cho các bảng đồng bộ tablet.';

CREATE TRIGGER trg_htkt_doi_tuong_tang_version BEFORE UPDATE ON public.htkt_doi_tuong
  FOR EACH ROW EXECUTE FUNCTION public.fn_tang_version();
CREATE TRIGGER trg_nghiep_vu_ban_ghi_tang_version BEFORE UPDATE ON public.nghiep_vu_ban_ghi
  FOR EACH ROW EXECUTE FUNCTION public.fn_tang_version();
CREATE TRIGGER trg_cong_viec_tang_version BEFORE UPDATE ON public.cong_viec
  FOR EACH ROW EXECUTE FUNCTION public.fn_tang_version();

COMMENT ON COLUMN public.htkt_doi_tuong.version IS
  'Số phiên bản dòng, do trigger trg_htkt_doi_tuong_tang_version tự tăng mỗi lần UPDATE. Dùng kiểm xung đột khi đồng bộ.';
COMMENT ON COLUMN public.nghiep_vu_ban_ghi.version IS
  'Số phiên bản dòng, do trigger trg_nghiep_vu_ban_ghi_tang_version tự tăng mỗi lần UPDATE. Dùng kiểm xung đột khi đồng bộ.';
COMMENT ON COLUMN public.cong_viec.version IS
  'Số phiên bản dòng, do trigger trg_cong_viec_tang_version tự tăng mỗi lần UPDATE. Dùng kiểm xung đột khi đồng bộ.';

-- Tự kiểm trước COMMIT: đủ 3 cột đúng kiểu, 3 trigger đang bật, mọi dòng version = 1.
DO $$
DECLARE
  b TEXT;
  n BIGINT;
BEGIN
  FOREACH b IN ARRAY ARRAY['htkt_doi_tuong', 'nghiep_vu_ban_ghi', 'cong_viec'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_attribute a
                    WHERE a.attrelid = ('public.' || quote_ident(b))::regclass AND a.attname = 'version'
                      AND a.atttypid = 'integer'::regtype AND a.attnotnull AND a.atthasdef AND NOT a.attisdropped) THEN
      RAISE EXCEPTION 'mig054 tự kiểm: cột version của % sai định nghĩa', b;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_trigger t
                    WHERE t.tgrelid = ('public.' || quote_ident(b))::regclass
                      AND t.tgname = 'trg_' || b || '_tang_version' AND t.tgenabled = 'O'
                      AND t.tgfoid = 'public.fn_tang_version()'::regprocedure) THEN
      RAISE EXCEPTION 'mig054 tự kiểm: trigger tăng version của % thiếu hoặc đang tắt', b;
    END IF;
    EXECUTE format('SELECT count(*) FROM public.%I WHERE version <> 1', b) INTO n;
    IF n <> 0 THEN
      RAISE EXCEPTION 'mig054 tự kiểm: % có % dòng version khác 1', b, n;
    END IF;
  END LOOP;
END $$;

COMMIT;
