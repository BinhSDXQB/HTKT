-- ============================================================================
-- BẢN NHÁP v2 (sau phản biện Codex) — CHƯA DUYỆT, CHƯA ÁP VÀO CSDL THẬT. Không đặt vào
-- app/prisma/migrations_manual cho đến khi được duyệt.
--
-- Migration 056 — Registry trường động truong_dinh_nghia (bước E8)
--
-- Vì sao: giá trị trường động đang nằm trong các cột JSONB (nghiep_vu_ban_ghi.
-- "customFields", cong_viec."customFields", htkt_doi_tuong.thong_so...) còn định
-- nghĩa trường nằm trong mã (app/lib/nghiep-vu/schema.ts). Đổi kiểu hay bỏ một
-- trường trong mã thì dữ liệu cũ mất nghĩa mà không để lại dấu vết, và tablet
-- ngoại tuyến không biết biểu mẫu đã đổi. Bảng này giữ định nghĩa trường có phiên
-- bản và trạng thái ngừng dùng. Giá trị VẪN lưu ở các cột JSONB sẵn có.
--
-- Một trường được xác định bởi (bang, cot, phan_nhom, ma_truong):
--   bang, cot   bảng và cột JSONB chứa giá trị (phải tồn tại, cột phải là jsonb);
--   phan_nhom   giá trị phân nhóm trong bảng đó, ví dụ "linhVuc" của nghiep_vu_ban_ghi
--               hoặc "loaiId" của cong_viec; NULL = áp cho cả bảng;
--   ma_truong   khoá trong đối tượng JSONB.
--
-- Quy tắc được CSDL bảo đảm:
--   - mỗi trường chỉ có MỘT định nghĩa đang dùng; phien_ban do trigger cấp, tăng dần;
--   - không sửa được danh tính trường, kiểu, bắt buộc, lựa chọn, quy tắc kiểm tra,
--     phiên bản: đổi bất kỳ thứ nào ảnh hưởng cách hiểu hay cách kiểm dữ liệu = ngừng
--     bản cũ, thêm bản mới. Chỉ sửa tại chỗ được nhãn, thứ tự hiển thị, ghi chú
--     (updated_at đổi theo, để tablet biết tải lại nhãn);
--   - bản đã ngừng dùng là lịch sử: không sửa, không dùng lại; không dòng nào bị
--     xoá cứng hay TRUNCATE;
--   - kiểu 'select' phải có danh sách lựa chọn; ngừng dùng phải có ngày hết hiệu lực.
--
-- KHÔNG được CSDL bảo đảm (tầng ứng dụng):
--   - giá trị trong cột JSONB có đúng định nghĩa hay không; bảng này không gắn
--     ràng buộc nào lên các bảng dữ liệu;
--   - phan_nhom có là giá trị có thật hay không (mỗi bảng phân nhóm một kiểu);
--   - nội dung quy_tac_kiem_tra.
--
-- Khác phác thảo trong SCHEMA_EVOLUTION_PLAN.md: không có cột danh_muc_id, vì hệ
-- thống chưa có bảng danh mục dùng chung nào để trỏ tới (đã kiểm 16/11/2026);
-- lựa chọn của trường 'select' lưu ở cột lua_chon. Cột pham_vi tách thành
-- bang + cot + phan_nhom để kiểm được.
--
-- Chỉ thêm đối tượng mới, KHÔNG nạp dòng nào. Chưa có mã ứng dụng nào dùng.
-- Migration MỘT LẦN: bảng đã tồn tại thì từ chối.
-- Hoàn tác: 056_truong_dinh_nghia_rollback.NHAP.sql
-- ============================================================================

BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

DO $$
BEGIN
  IF to_regclass('public.truong_dinh_nghia') IS NOT NULL THEN
    RAISE EXCEPTION 'mig056: bảng public.truong_dinh_nghia đã tồn tại. Migration đã áp; không tự vá bảng có sẵn.';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
              WHERE n.nspname = 'public' AND p.proname IN ('fn_truong_dinh_nghia_truoc_ghi', 'fn_truong_dinh_nghia_chan_truncate')) THEN
    RAISE EXCEPTION 'mig056: hàm của migration đã tồn tại';
  END IF;
END $$;

CREATE TABLE public.truong_dinh_nghia (
  id                TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  bang              TEXT NOT NULL CHECK (btrim(bang) <> ''),
  cot               TEXT NOT NULL CHECK (btrim(cot) <> ''),
  phan_nhom         TEXT CHECK (phan_nhom IS NULL OR btrim(phan_nhom) <> ''),
  ma_truong         TEXT NOT NULL CHECK (ma_truong ~ '^[A-Za-z][A-Za-z0-9_]{0,62}$'),
  nhan              TEXT NOT NULL CHECK (btrim(nhan) <> ''),
  kieu              TEXT NOT NULL CHECK (kieu IN ('text', 'textarea', 'number', 'date', 'select', 'boolean')),
  bat_buoc          BOOLEAN NOT NULL DEFAULT false,
  lua_chon          JSONB CHECK (lua_chon IS NULL OR jsonb_typeof(lua_chon) = 'array'),
  quy_tac_kiem_tra  JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(quy_tac_kiem_tra) = 'object'),
  thu_tu            INTEGER NOT NULL DEFAULT 0,
  phien_ban         INTEGER NOT NULL DEFAULT 1 CHECK (phien_ban >= 1),
  trang_thai        TEXT NOT NULL DEFAULT 'DANG_DUNG' CHECK (trang_thai IN ('DANG_DUNG', 'NGUNG_DUNG')),
  hieu_luc_tu       DATE NOT NULL DEFAULT CURRENT_DATE,
  hieu_luc_den      DATE,
  ghi_chu           TEXT,
  created_by_id     TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT truong_dn_hieu_luc CHECK (hieu_luc_den IS NULL OR hieu_luc_den >= hieu_luc_tu),
  CONSTRAINT truong_dn_ngung_co_ngay CHECK (trang_thai = 'DANG_DUNG' OR hieu_luc_den IS NOT NULL),
  CONSTRAINT truong_dn_select_co_lua_chon CHECK (
    (kieu = 'select' AND lua_chon IS NOT NULL AND jsonb_array_length(lua_chon) > 0)
    OR (kieu <> 'select' AND lua_chon IS NULL))
);

-- Mỗi trường chỉ một định nghĩa đang dùng.
CREATE UNIQUE INDEX truong_dn_dang_dung_duy_nhat
  ON public.truong_dinh_nghia (bang, cot, phan_nhom, ma_truong) NULLS NOT DISTINCT
  WHERE trang_thai = 'DANG_DUNG';
-- Số phiên bản không lặp trong một trường.
CREATE UNIQUE INDEX truong_dn_phien_ban_duy_nhat
  ON public.truong_dinh_nghia (bang, cot, phan_nhom, ma_truong, phien_ban) NULLS NOT DISTINCT;
CREATE INDEX idx_truong_dn_created_by_id ON public.truong_dinh_nghia (created_by_id);

CREATE FUNCTION public.fn_truong_dinh_nghia_truoc_ghi() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $fn$
DECLARE
  hop_le BOOLEAN;
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'truong_dinh_nghia: không xoá định nghĩa trường (%.%); chuyển NGUNG_DUNG', OLD.bang, OLD.ma_truong
      USING ERRCODE = '23514';
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.trang_thai <> 'DANG_DUNG' THEN
      RAISE EXCEPTION 'truong_dinh_nghia: định nghĩa mới phải ở trạng thái DANG_DUNG' USING ERRCODE = '23514';
    END IF;
    -- Cột đích phải là cột jsonb của một BẢNG thường trong schema public.
    SELECT EXISTS (
      SELECT 1 FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relname = NEW.bang
         AND a.attname = NEW.cot AND a.attnum > 0 AND NOT a.attisdropped AND a.atttypid = 'jsonb'::regtype) INTO hop_le;
    IF NOT hop_le THEN
      RAISE EXCEPTION 'truong_dinh_nghia: %.% không phải cột jsonb của một bảng trong public', NEW.bang, NEW.cot
        USING ERRCODE = '23514';
    END IF;
    -- Cấp số phiên bản kế tiếp; khoá theo trường để hai phiên không cấp trùng.
    PERFORM pg_advisory_xact_lock(hashtextextended(
      'truong_dinh_nghia:' || NEW.bang || ':' || NEW.cot || ':' || COALESCE(NEW.phan_nhom, '') || ':' || NEW.ma_truong, 0));
    SELECT COALESCE(max(t.phien_ban), 0) + 1 INTO NEW.phien_ban
      FROM public.truong_dinh_nghia t
     WHERE t.bang = NEW.bang AND t.cot = NEW.cot AND t.phan_nhom IS NOT DISTINCT FROM NEW.phan_nhom
       AND t.ma_truong = NEW.ma_truong;
    RETURN NEW;
  END IF;

  -- UPDATE
  IF OLD.trang_thai = 'NGUNG_DUNG' THEN
    -- Bản đã ngừng: chỉ cho created_by_id tự về NULL (ON DELETE SET NULL khi tài khoản bị xoá cứng).
    -- Chỉ nhận NULL khi tài khoản đó thực sự không còn (không cho xoá dấu vết bằng UPDATE tay).
    IF (to_jsonb(NEW) - 'created_by_id') IS DISTINCT FROM (to_jsonb(OLD) - 'created_by_id')
       OR (NEW.created_by_id IS NOT NULL AND NEW.created_by_id IS DISTINCT FROM OLD.created_by_id)
       OR (NEW.created_by_id IS NULL AND OLD.created_by_id IS NOT NULL
           AND EXISTS (SELECT 1 FROM public.users u WHERE u.id = OLD.created_by_id)) THEN
      RAISE EXCEPTION 'truong_dinh_nghia: bản % của trường %.% đã ngừng dùng, không sửa được; thêm phiên bản mới',
        OLD.phien_ban, OLD.bang, OLD.ma_truong USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.bang IS DISTINCT FROM OLD.bang OR NEW.cot IS DISTINCT FROM OLD.cot
     OR NEW.phan_nhom IS DISTINCT FROM OLD.phan_nhom OR NEW.ma_truong IS DISTINCT FROM OLD.ma_truong
     OR NEW.kieu IS DISTINCT FROM OLD.kieu OR NEW.phien_ban IS DISTINCT FROM OLD.phien_ban
     OR NEW.hieu_luc_tu IS DISTINCT FROM OLD.hieu_luc_tu OR NEW.created_at IS DISTINCT FROM OLD.created_at
     OR NEW.bat_buoc IS DISTINCT FROM OLD.bat_buoc OR NEW.lua_chon IS DISTINCT FROM OLD.lua_chon
     OR NEW.quy_tac_kiem_tra IS DISTINCT FROM OLD.quy_tac_kiem_tra THEN
    RAISE EXCEPTION 'truong_dinh_nghia: không đổi được bảng, cột, phân nhóm, mã trường, kiểu, bắt buộc, lựa chọn, quy tắc kiểm tra, phiên bản hay ngày bắt đầu của %.%; ngừng bản này và thêm bản mới',
      OLD.bang, OLD.ma_truong USING ERRCODE = '23514';
  END IF;
  -- Lúc ngừng dùng không được sửa kèm nhãn / thứ tự: bản lưu lại phải là bản đã dùng.
  IF NEW.trang_thai = 'NGUNG_DUNG' AND (NEW.nhan IS DISTINCT FROM OLD.nhan OR NEW.thu_tu IS DISTINCT FROM OLD.thu_tu) THEN
    RAISE EXCEPTION 'truong_dinh_nghia: không sửa nhãn hay thứ tự trong cùng lệnh ngừng dùng %.%', OLD.bang, OLD.ma_truong
      USING ERRCODE = '23514';
  END IF;
  IF NEW.created_by_id IS DISTINCT FROM OLD.created_by_id
     AND NOT (NEW.created_by_id IS NULL AND NOT EXISTS (SELECT 1 FROM public.users u WHERE u.id = OLD.created_by_id)) THEN
    RAISE EXCEPTION 'truong_dinh_nghia: không đổi được người tạo của %.%', OLD.bang, OLD.ma_truong USING ERRCODE = '23514';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $fn$;

CREATE TRIGGER trg_truong_dinh_nghia_truoc_ghi BEFORE INSERT OR UPDATE OR DELETE ON public.truong_dinh_nghia
  FOR EACH ROW EXECUTE FUNCTION public.fn_truong_dinh_nghia_truoc_ghi();

CREATE FUNCTION public.fn_truong_dinh_nghia_chan_truncate() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $fn$
BEGIN
  RAISE EXCEPTION 'truong_dinh_nghia: không TRUNCATE bảng định nghĩa trường' USING ERRCODE = '23514';
END $fn$;

CREATE TRIGGER trg_truong_dinh_nghia_chan_truncate BEFORE TRUNCATE ON public.truong_dinh_nghia
  FOR EACH STATEMENT EXECUTE FUNCTION public.fn_truong_dinh_nghia_chan_truncate();

COMMENT ON TABLE public.truong_dinh_nghia IS
  'Registry trường động: định nghĩa có phiên bản của các khoá trong cột JSONB. Giá trị vẫn lưu ở bảng dữ liệu. Ngừng dùng thì đổi trang_thai, không xoá.';

COMMIT;
