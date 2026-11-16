-- ============================================================================
-- BẢN NHÁP v2 (sau phản biện Codex) — CHƯA DUYỆT, CHƯA ÁP VÀO CSDL THẬT. Không đặt vào
-- app/prisma/migrations_manual cho đến khi được duyệt.
--
-- Migration 057 — Bảng nền đồng bộ tablet: thiet_bi, dong_bo_thao_tac (bước E9)
--
-- Vì sao: DATA_SYNC_DESIGN.md quy tắc 2, 6, 7 cần (a) mỗi tablet là một dòng thiết
-- bị thu hồi được, (b) mỗi thao tác đẩy lên có mã do tablet sinh một lần để gửi lại
-- không ghi lần hai, (c) nhật ký trạng thái từng thao tác. Hiện chưa có bảng nào.
--
-- PHỤ THUỘC (kiểm ở đầu tệp, thiếu thì từ chối):
--   - 053: bảng doi_soat_hang_doi (thao tác xung đột trỏ sang dòng đối soát);
--   - 054: cột version trên htkt_doi_tuong, nghiep_vu_ban_ghi, cong_viec.
--
-- Quy tắc được CSDL bảo đảm:
--   thiet_bi
--   - đăng ký mới luôn HOAT_DONG; thu hồi phải ghi người thu hồi, thời điểm tự đặt;
--   - thiết bị đã thu hồi không bật lại, không sửa (đăng ký lại = dòng mới);
--   - không đổi chủ thiết bị;
--   - không xoá thiết bị đã có thao tác (khoá ngoại RESTRICT).
--   dong_bo_thao_tac
--   - (thiet_bi_id, ma_thao_tac) duy nhất: tablet gửi lại cùng mã thì INSERT lỗi trùng,
--     máy chủ đọc dòng cũ; hai tablet sinh trùng mã không đụng nhau. Trước khi trả kết
--     quả cũ, máy chủ phải so bảng / bản ghi / loại / dữ liệu của lần gửi lại với dòng
--     cũ: khác thì là lỗi của tablet, không phải gửi lại (việc của tầng ứng dụng);
--   - thao tác CHO chỉ được CHAP_NHAN hoặc XUNG_DOT khi thiết bị VẪN đang hoạt động và
--     đúng chủ tại lúc xử lý; thiết bị đã thu hồi thì chỉ còn kết thúc bằng LOI;
--   - XUNG_DOT phải trỏ dòng đối soát loại XUNG_DOT_PHIEN_BAN sinh cho chính thao tác
--     đó; trạng thái khác không được mang doi_soat_id;
--   - khoá ngoại chỉ về NULL khi bản ghi được trỏ tới thực sự bị xoá, không NULL hoá
--     bằng UPDATE tay được;
--   - chỉ nhận thao tác từ thiết bị đang HOAT_DONG và đúng chủ thiết bị;
--   - chỉ 3 bảng của đợt đầu; TAO không có version gốc, SUA / XOA_MEM phải có;
--   - dòng mới luôn CHO; kết thúc ở CHAP_NHAN (phải có version mới), XUNG_DOT (phải
--     trỏ dòng đối soát), LOI (phải có thông báo); thời điểm xử lý tự đặt;
--   - nội dung thao tác (bảng, bản ghi, loại, version gốc, dữ liệu) không sửa được;
--   - thao tác đã xử lý là bằng chứng: không sửa, không xoá; không TRUNCATE.
--
-- KHÔNG được CSDL bảo đảm (tầng ứng dụng, xem DATA_SYNC_DESIGN.md):
--   - xác thực thiết bị. Bảng CHƯA có cột khoá / token: cách đăng nhập trên tablet
--     còn là câu hỏi mở số 4 của thiết kế. Khi chốt sẽ thêm cột bằng migration khác;
--     chỉ lưu giá trị băm, không lưu khoá dạng đọc được;
--   - ghi dữ liệu chính + đổi trạng thái thao tác trong CÙNG giao dịch;
--   - quyền của người dùng trên bản ghi tại thời điểm đẩy;
--   - ban_ghi_id có tồn tại không (bảng đa hình, không khoá ngoại cứng);
--   - du_lieu không được chứa CCCD, lương (dữ liệu nhân sự không xuống tablet);
--   - thiết bị có user_id NULL (tài khoản bị xoá cứng) phải bị từ chối như đã thu hồi;
--   - hạn dùng ngoại tuyến: bảng CHƯA có cột hạn / phiên do máy chủ cấp (câu hỏi mở số
--     2 của thiết kế); lan_cuoi_dong_bo KHÔNG phải căn cứ gia hạn quyền;
--   - kéo thay đổi theo mốc updated_at có thể sót (ghi bằng SQL thô không đổi "updatedAt";
--     giao dịch COMMIT muộn hơn lượt kéo). Phải chốt cách đánh mốc trước khi viết API
--     kéo, xem DATA_SYNC_DESIGN.md.
--
-- Chỉ thêm đối tượng mới; không đụng bảng hiện có. Chưa có mã ứng dụng nào dùng.
-- Migration MỘT LẦN: bảng đã tồn tại thì từ chối.
-- Hoàn tác: 057_thiet_bi_dong_bo_thao_tac_rollback.NHAP.sql
-- ============================================================================

BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

-- Cùng khoá tuần tự hoá với 054 và hoàn tác 054 (xem 054): hoàn tác 054 phải thấy đúng 057 đã áp hay chưa.
SELECT pg_advisory_xact_lock(hashtext('htkt_v72_dong_bo'));

DO $$
DECLARE
  b TEXT;
BEGIN
  IF to_regclass('public.thiet_bi') IS NOT NULL OR to_regclass('public.dong_bo_thao_tac') IS NOT NULL THEN
    RAISE EXCEPTION 'mig057: bảng thiet_bi hoặc dong_bo_thao_tac đã tồn tại. Migration đã áp; không tự vá bảng có sẵn.';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
              WHERE n.nspname = 'public'
                AND p.proname IN ('fn_thiet_bi_truoc_ghi', 'fn_dong_bo_thao_tac_truoc_ghi', 'fn_dong_bo_chan_truncate')) THEN
    RAISE EXCEPTION 'mig057: hàm của migration đã tồn tại';
  END IF;
  IF to_regclass('public.doi_soat_hang_doi') IS NULL THEN
    RAISE EXCEPTION 'mig057: thiếu bảng doi_soat_hang_doi. Áp migration 053 trước.';
  END IF;
  FOREACH b IN ARRAY ARRAY['htkt_doi_tuong', 'nghiep_vu_ban_ghi', 'cong_viec'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_attribute a
                    WHERE a.attrelid = ('public.' || quote_ident(b))::regclass
                      AND a.attname = 'version' AND a.attnum > 0 AND NOT a.attisdropped) THEN
      RAISE EXCEPTION 'mig057: bảng % chưa có cột version. Áp migration 054 trước.', b;
    END IF;
  END LOOP;
END $$;

CREATE TABLE public.thiet_bi (
  id               TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id          TEXT REFERENCES public.users(id) ON DELETE SET NULL,   -- NULL chỉ khi tài khoản bị xoá cứng
  ten              TEXT NOT NULL CHECK (btrim(ten) <> ''),
  trang_thai       TEXT NOT NULL DEFAULT 'HOAT_DONG' CHECK (trang_thai IN ('HOAT_DONG', 'THU_HOI')),
  dang_ky_luc      TIMESTAMPTZ NOT NULL DEFAULT now(),
  lan_cuoi_dong_bo TIMESTAMPTZ,
  thu_hoi_luc      TIMESTAMPTZ,
  thu_hoi_boi_id   TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  ly_do_thu_hoi    TEXT,
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT thiet_bi_thu_hoi_nhat_quan CHECK ((trang_thai = 'THU_HOI') = (thu_hoi_luc IS NOT NULL))
);
CREATE INDEX idx_thiet_bi_user_id        ON public.thiet_bi (user_id);
CREATE INDEX idx_thiet_bi_thu_hoi_boi_id ON public.thiet_bi (thu_hoi_boi_id);

CREATE TABLE public.dong_bo_thao_tac (
  id            TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,                 -- do máy chủ cấp
  thiet_bi_id   TEXT NOT NULL REFERENCES public.thiet_bi(id) ON DELETE RESTRICT,
  ma_thao_tac   TEXT NOT NULL CHECK (btrim(ma_thao_tac) <> '' AND length(ma_thao_tac) <= 100),   -- do tablet sinh một lần
  user_id       TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  bang          TEXT NOT NULL CHECK (bang IN ('htkt_doi_tuong', 'nghiep_vu_ban_ghi', 'cong_viec')),
  ban_ghi_id    TEXT NOT NULL CHECK (btrim(ban_ghi_id) <> ''),
  loai          TEXT NOT NULL CHECK (loai IN ('TAO', 'SUA', 'XOA_MEM')),
  version_goc   INTEGER CHECK (version_goc IS NULL OR version_goc >= 1),
  du_lieu       JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(du_lieu) = 'object'),
  trang_thai    TEXT NOT NULL DEFAULT 'CHO' CHECK (trang_thai IN ('CHO', 'CHAP_NHAN', 'XUNG_DOT', 'LOI')),
  version_moi   INTEGER CHECK (version_moi IS NULL OR version_moi >= 1),
  doi_soat_id   TEXT REFERENCES public.doi_soat_hang_doi(id) ON DELETE SET NULL,
  loi           TEXT,
  nhan_luc      TIMESTAMPTZ NOT NULL DEFAULT now(),
  xu_ly_luc     TIMESTAMPTZ,
  -- Chống ghi lặp theo TỪNG thiết bị: hai tablet sinh trùng mã không đụng nhau.
  CONSTRAINT dong_bo_ma_thao_tac_duy_nhat UNIQUE (thiet_bi_id, ma_thao_tac),
  CONSTRAINT dong_bo_doi_soat_chi_khi_xung_dot CHECK (doi_soat_id IS NULL OR trang_thai = 'XUNG_DOT'),
  CONSTRAINT dong_bo_version_goc_theo_loai CHECK ((loai = 'TAO') = (version_goc IS NULL)),
  CONSTRAINT dong_bo_xu_ly_nhat_quan CHECK ((trang_thai = 'CHO') = (xu_ly_luc IS NULL)),
  CONSTRAINT dong_bo_chap_nhan_co_version CHECK ((trang_thai = 'CHAP_NHAN') = (version_moi IS NOT NULL)),
  CONSTRAINT dong_bo_loi_co_thong_bao CHECK ((trang_thai = 'LOI') = (loi IS NOT NULL AND btrim(loi) <> ''))
);
CREATE INDEX idx_dong_bo_ban_ghi    ON public.dong_bo_thao_tac (bang, ban_ghi_id);
CREATE INDEX idx_dong_bo_trang_thai ON public.dong_bo_thao_tac (trang_thai, nhan_luc);
CREATE INDEX idx_dong_bo_user_id    ON public.dong_bo_thao_tac (user_id);
CREATE INDEX idx_dong_bo_doi_soat   ON public.dong_bo_thao_tac (doi_soat_id) WHERE doi_soat_id IS NOT NULL;

CREATE FUNCTION public.fn_thiet_bi_truoc_ghi() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $fn$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.trang_thai <> 'HOAT_DONG' OR NEW.user_id IS NULL THEN
      RAISE EXCEPTION 'thiet_bi: thiết bị mới phải HOAT_DONG và gắn một tài khoản' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
  END IF;

  -- UPDATE
  IF OLD.trang_thai = 'THU_HOI' THEN
    -- Đã thu hồi: chỉ cho 2 khoá ngoại tự về NULL (ON DELETE SET NULL).
    -- Chỉ nhận NULL khi tài khoản đó thực sự không còn (không cho xoá dấu vết bằng UPDATE tay).
    IF (to_jsonb(NEW) - 'user_id' - 'thu_hoi_boi_id') IS DISTINCT FROM (to_jsonb(OLD) - 'user_id' - 'thu_hoi_boi_id')
       OR (NEW.user_id IS DISTINCT FROM OLD.user_id
           AND NOT (NEW.user_id IS NULL AND NOT EXISTS (SELECT 1 FROM public.users u WHERE u.id = OLD.user_id)))
       OR (NEW.thu_hoi_boi_id IS DISTINCT FROM OLD.thu_hoi_boi_id
           AND NOT (NEW.thu_hoi_boi_id IS NULL AND NOT EXISTS (SELECT 1 FROM public.users u WHERE u.id = OLD.thu_hoi_boi_id))) THEN
      RAISE EXCEPTION 'thiet_bi: thiết bị % đã thu hồi, không sửa và không bật lại được; đăng ký thiết bị mới', OLD.id
        USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.dang_ky_luc IS DISTINCT FROM OLD.dang_ky_luc
     OR (NEW.user_id IS DISTINCT FROM OLD.user_id
         AND NOT (NEW.user_id IS NULL AND NOT EXISTS (SELECT 1 FROM public.users u WHERE u.id = OLD.user_id))) THEN
    RAISE EXCEPTION 'thiet_bi: không đổi được mã, chủ hay thời điểm đăng ký của thiết bị %', OLD.id USING ERRCODE = '23514';
  END IF;
  NEW.updated_at := now();
  IF NEW.trang_thai = 'THU_HOI' THEN
    IF NEW.thu_hoi_boi_id IS NULL THEN
      RAISE EXCEPTION 'thiet_bi: thu hồi thiết bị % phải ghi người thu hồi (thu_hoi_boi_id)', OLD.id USING ERRCODE = '23514';
    END IF;
    NEW.thu_hoi_luc := now();
  END IF;
  RETURN NEW;
END $fn$;

CREATE TRIGGER trg_thiet_bi_truoc_ghi BEFORE INSERT OR UPDATE ON public.thiet_bi
  FOR EACH ROW EXECUTE FUNCTION public.fn_thiet_bi_truoc_ghi();

CREATE FUNCTION public.fn_dong_bo_thao_tac_truoc_ghi() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $fn$
DECLARE
  tb RECORD;
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.trang_thai <> 'CHO' THEN
      RAISE EXCEPTION 'dong_bo_thao_tac: thao tác % đã xử lý (%), là bằng chứng nên không xoá được', OLD.id, OLD.trang_thai
        USING ERRCODE = '23514';
    END IF;
    RETURN OLD;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.trang_thai <> 'CHO' THEN
      RAISE EXCEPTION 'dong_bo_thao_tac: thao tác mới phải ở trạng thái CHO' USING ERRCODE = '23514';
    END IF;
    -- Khoá dòng thiết bị: thu hồi đang diễn ra ở phiên khác phải xong trước khi nhận thao tác.
    SELECT t.trang_thai, t.user_id INTO tb FROM public.thiet_bi t WHERE t.id = NEW.thiet_bi_id FOR SHARE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'dong_bo_thao_tac: không có thiết bị %', NEW.thiet_bi_id USING ERRCODE = '23503';
    END IF;
    IF tb.trang_thai <> 'HOAT_DONG' OR tb.user_id IS NULL THEN
      RAISE EXCEPTION 'dong_bo_thao_tac: thiết bị % đã thu hồi hoặc không còn tài khoản, từ chối thao tác', NEW.thiet_bi_id
        USING ERRCODE = '23514';
    END IF;
    IF NEW.user_id IS DISTINCT FROM tb.user_id THEN
      RAISE EXCEPTION 'dong_bo_thao_tac: người gửi không phải chủ thiết bị %', NEW.thiet_bi_id USING ERRCODE = '23514';
    END IF;
    NEW.nhan_luc := now();
    RETURN NEW;
  END IF;

  -- UPDATE
  IF OLD.trang_thai <> 'CHO' THEN
    -- Đã xử lý: chỉ cho 2 khoá ngoại tự về NULL (ON DELETE SET NULL).
    -- Chỉ nhận NULL khi bản ghi được trỏ tới thực sự không còn.
    IF (to_jsonb(NEW) - 'user_id' - 'doi_soat_id') IS DISTINCT FROM (to_jsonb(OLD) - 'user_id' - 'doi_soat_id')
       OR (NEW.user_id IS DISTINCT FROM OLD.user_id
           AND NOT (NEW.user_id IS NULL AND NOT EXISTS (SELECT 1 FROM public.users u WHERE u.id = OLD.user_id)))
       OR (NEW.doi_soat_id IS DISTINCT FROM OLD.doi_soat_id
           AND NOT (NEW.doi_soat_id IS NULL AND NOT EXISTS (SELECT 1 FROM public.doi_soat_hang_doi q WHERE q.id = OLD.doi_soat_id))) THEN
      RAISE EXCEPTION 'dong_bo_thao_tac: thao tác % đã xử lý (%), không sửa được', OLD.id, OLD.trang_thai USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.thiet_bi_id IS DISTINCT FROM OLD.thiet_bi_id
     OR NEW.ma_thao_tac IS DISTINCT FROM OLD.ma_thao_tac
     OR (NEW.user_id IS DISTINCT FROM OLD.user_id
         AND NOT (NEW.user_id IS NULL AND NOT EXISTS (SELECT 1 FROM public.users u WHERE u.id = OLD.user_id)))
     OR NEW.bang IS DISTINCT FROM OLD.bang OR NEW.ban_ghi_id IS DISTINCT FROM OLD.ban_ghi_id
     OR NEW.loai IS DISTINCT FROM OLD.loai OR NEW.version_goc IS DISTINCT FROM OLD.version_goc
     OR NEW.du_lieu IS DISTINCT FROM OLD.du_lieu OR NEW.nhan_luc IS DISTINCT FROM OLD.nhan_luc THEN
    RAISE EXCEPTION 'dong_bo_thao_tac: không sửa được nội dung thao tác %; chỉ đổi được trạng thái xử lý', OLD.id
      USING ERRCODE = '23514';
  END IF;
  IF NEW.trang_thai <> 'CHO' THEN
    -- Thao tác có thể nằm ở CHO qua nhiều giao dịch. Trước khi cho nó tác động tới dữ liệu
    -- (CHAP_NHAN, hoặc XUNG_DOT sinh việc cho người duyệt) phải kiểm LẠI thiết bị: đã thu
    -- hồi hoặc mất tài khoản thì chỉ còn kết thúc bằng LOI.
    IF NEW.trang_thai IN ('CHAP_NHAN', 'XUNG_DOT') THEN
      SELECT t.trang_thai, t.user_id INTO tb FROM public.thiet_bi t WHERE t.id = OLD.thiet_bi_id FOR SHARE;
      IF NOT FOUND OR tb.trang_thai <> 'HOAT_DONG' OR tb.user_id IS NULL OR NEW.user_id IS DISTINCT FROM tb.user_id THEN
        RAISE EXCEPTION 'dong_bo_thao_tac: thiết bị của thao tác % đã thu hồi hoặc không còn tài khoản; chỉ kết thúc được bằng LOI', OLD.id
          USING ERRCODE = '23514';
      END IF;
    END IF;
    IF NEW.trang_thai = 'XUNG_DOT' THEN
      -- Dòng đối soát phải là xung đột phiên bản sinh ra cho CHÍNH thao tác này.
      IF NEW.doi_soat_id IS NULL OR NOT EXISTS (
           SELECT 1 FROM public.doi_soat_hang_doi q
            WHERE q.id = NEW.doi_soat_id AND q.loai = 'XUNG_DOT_PHIEN_BAN'
              AND q.bang_nguon = 'dong_bo_thao_tac' AND q.id_nguon = OLD.id
              AND q.bang_dich = OLD.bang AND q.id_dich = OLD.ban_ghi_id) THEN
        RAISE EXCEPTION 'dong_bo_thao_tac: thao tác % xung đột phải trỏ tới dòng đối soát XUNG_DOT_PHIEN_BAN của chính nó (bang_nguon = dong_bo_thao_tac, id_nguon = mã dòng này, đích = bản ghi bị sửa)', OLD.id
          USING ERRCODE = '23514';
      END IF;
    END IF;
    NEW.xu_ly_luc := now();
  END IF;
  RETURN NEW;
END $fn$;

CREATE TRIGGER trg_dong_bo_thao_tac_truoc_ghi BEFORE INSERT OR UPDATE OR DELETE ON public.dong_bo_thao_tac
  FOR EACH ROW EXECUTE FUNCTION public.fn_dong_bo_thao_tac_truoc_ghi();

CREATE FUNCTION public.fn_dong_bo_chan_truncate() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $fn$
BEGIN
  RAISE EXCEPTION '%: không TRUNCATE bảng nền đồng bộ', TG_TABLE_NAME USING ERRCODE = '23514';
END $fn$;

CREATE TRIGGER trg_dong_bo_thao_tac_chan_truncate BEFORE TRUNCATE ON public.dong_bo_thao_tac
  FOR EACH STATEMENT EXECUTE FUNCTION public.fn_dong_bo_chan_truncate();
CREATE TRIGGER trg_thiet_bi_chan_truncate BEFORE TRUNCATE ON public.thiet_bi
  FOR EACH STATEMENT EXECUTE FUNCTION public.fn_dong_bo_chan_truncate();

COMMENT ON TABLE public.thiet_bi IS
  'Tablet đã đăng ký đồng bộ, gắn một tài khoản. Thu hồi thì máy chủ từ chối mọi thao tác của thiết bị; không bật lại.';
COMMENT ON TABLE public.dong_bo_thao_tac IS
  'Nhật ký thao tác tablet đẩy lên. Khoá chính là mã thao tác do tablet sinh (chống ghi lặp). Thao tác đã xử lý là bằng chứng, không sửa không xoá.';

COMMIT;
