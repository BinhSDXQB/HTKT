-- ============================================================================
-- Migration 062 (v1, 03/12/2026) — DANH SÁCH TỪNG GIẤY còn hiệu lực lấy từ QLVT (VT-07).
-- Phù hiệu/biển hiệu, giấy phép kinh doanh vận tải, giấy phép vận tải quốc tế, giấy phép liên vận.
-- Người dùng duyệt áp 03/12/2026 → chuyển từ docs/database/nhap sang đây; AutoDeploy tự pg_dump rồi áp khi push main.
--   Đã thử áp / hoàn tác trên bản sao ql_htkt_thu051. CSDL thật đã kiểm (chỉ đọc, 03/12/2026): 061_v4, chưa có 062.
-- Cần migration 061 (dấu 061_v4). Thiết kế: docs/qlvt/VT07_DANH_SACH_GIAY_THIET_KE.md.
-- Hàm kiểm gói: app/lib/qlvt/danh-sach.ts. API: app/app/api/qlvt/danh-sach/phien/route.ts.
-- Hoàn tác: 062_qlvt_danh_sach_rollback.sql.
-- Chấp thuận: lãnh đạo Phòng QLVT chốt 03/12/2026 đưa ĐỦ danh sách (biển số, tên đơn vị kể cả hộ kinh doanh), chỉ Phòng
--   QLVT / lãnh đạo Sở / quản trị xem. Mã số dạng CMND/CCCD (9/12 chữ số) bị che trước khi rời trình duyệt.
--
-- Chỉ THÊM 2 bảng + hàm trigger; không sửa bảng 061, không đổi dữ liệu hiện có. Migration một lần.
--
-- Quy tắc CSDL bảo đảm:
--   qlvt_ds_lan (mỗi danh sách gắn đúng MỘT lần đồng bộ v3)
--   - lần phải tồn tại, là gói QLVT_SYNC_v3, trạng thái OK hoặc CHO_DUYET, đã niêm phong, CÙNG người đẩy;
--   - mọi cột bất biến, trừ đánh dấu "đã dọn dòng" (một chiều false → true, thời điểm do CSDL đặt);
--   - không dọn danh sách của lần đang công bố hoặc đang chờ duyệt; không xoá dòng qlvt_ds_lan.
--   qlvt_ds_giay (từng giấy)
--   - chỉ chèn trong CÙNG giao dịch tạo qlvt_ds_lan của nó (so xmin với giao dịch hiện tại);
--   - không sửa; chỉ xoá khi qlvt_ds_lan đã đánh dấu dọn;
--   - cuối giao dịch (trigger trì hoãn): số dòng từng loại = số khai; danh sách đã dọn thì 0 dòng.
--   Giới hạn: trigger không chống được chủ bảng hoặc vai trò tắt được trigger.
--
-- KHÔNG được CSDL bảo đảm (tầng ứng dụng, lib/qlvt/danh-sach.ts + nhan-danh-sach.ts):
--   - số dòng từng loại khớp số còn hiệu lực của lần v3 (PH_<mã>_HL, GPKD_HL, TH_QT_*, TH_LV_*);
--   - mã số dạng CMND/CCCD đã được che; danh mục mã; quyền xem (Phòng QLVT, lãnh đạo Sở, quản trị) và nhật ký truy cập;
--   - thời hạn lưu: ứng dụng giữ danh sách của lần đang công bố, các lần chờ duyệt và 2 danh sách mới nhất khác; danh sách
--     cũ hơn bị dọn dòng (bảng qlvt_ds_lan vẫn giữ dấu vết: ai gửi, lúc nào, bao nhiêu dòng, sha256).
-- ============================================================================

BEGIN;
SET LOCAL lock_timeout = '5s';

DO $$ BEGIN
  IF to_regprocedure('public.qlvt_061_phien_ban()') IS NULL OR public.qlvt_061_phien_ban() <> '061_v4' THEN
    RAISE EXCEPTION 'Cần migration 061 (dấu 061_v4) trước 062';
  END IF;
  IF to_regclass('public.qlvt_ds_lan') IS NOT NULL OR to_regclass('public.qlvt_ds_giay') IS NOT NULL THEN
    RAISE EXCEPTION 'Đã có bảng qlvt_ds_*: migration 062 chỉ cài mới';
  END IF;
END $$;

CREATE TABLE public.qlvt_ds_lan (
  "lanDongBoId"   bigint      PRIMARY KEY REFERENCES public.qlvt_lan_dong_bo("id") ON DELETE RESTRICT,
  "userId"        text        NOT NULL REFERENCES public.users("id") ON DELETE RESTRICT,
  "goiSha256"     text        NOT NULL,
  "goiBytes"      integer     NOT NULL,
  "verJs"         text        NOT NULL,
  "lucBatDauLay"  timestamptz NOT NULL,
  "lucKetThucLay" timestamptz NOT NULL,
  "lucNhan"       timestamptz NOT NULL DEFAULT now(),
  "soPH"          integer     NOT NULL,
  "soGPKD"        integer     NOT NULL,
  "soQT"          integer     NOT NULL,
  "soLV"          integer     NOT NULL,
  "canhBao"       text,
  "daDonDong"     boolean     NOT NULL DEFAULT false,
  "donDongLuc"    timestamptz,
  CONSTRAINT qlvt_dsl_sha_chk CHECK ("goiSha256" ~ '^[0-9a-f]{64}$'),
  CONSTRAINT qlvt_dsl_bytes_chk CHECK ("goiBytes" >= 0),
  CONSTRAINT qlvt_dsl_ver_chk CHECK ("verJs" ~ '^[A-Za-z0-9_.\-]{1,60}$'),
  CONSTRAINT qlvt_dsl_luc_chk CHECK ("lucBatDauLay" <= "lucKetThucLay"),
  CONSTRAINT qlvt_dsl_so_chk CHECK ("soPH" >= 0 AND "soGPKD" >= 0 AND "soQT" >= 0 AND "soLV" >= 0),
  CONSTRAINT qlvt_dsl_don_chk CHECK ("daDonDong" = ("donDongLuc" IS NOT NULL))
);
CREATE INDEX qlvt_dsl_user_idx ON public.qlvt_ds_lan ("userId");

CREATE TABLE public.qlvt_ds_giay (
  "lanDongBoId" bigint  NOT NULL REFERENCES public.qlvt_ds_lan("lanDongBoId") ON DELETE RESTRICT,
  "loai"        text    NOT NULL,
  "stt"         integer NOT NULL,
  "soGiay"      text,
  "bienSo"      text,
  "mst"         text,
  "tenDonVi"    text,
  "loaiDonVi"   text    NOT NULL,
  "khuVuc"      text    NOT NULL,
  "maLoai"      text,
  "mauPhuHieu"  text,
  "capLanThu"   text,
  "loaiHinh"    text,
  "cuaKhau"     text,
  "hanNgach"    text,
  "ngayCap"     date,
  "ngayHetHan"  date,
  PRIMARY KEY ("lanDongBoId", "loai", "stt"),
  CONSTRAINT qlvt_dsg_loai_chk CHECK ("loai" IN ('PH', 'GPKD', 'QT', 'LV')),
  CONSTRAINT qlvt_dsg_stt_chk CHECK ("stt" > 0),
  CONSTRAINT qlvt_dsg_ldv_chk CHECK ("loaiDonVi" IN ('DN', 'HTX', 'HKD', 'CPL')),
  CONSTRAINT qlvt_dsg_kv_chk CHECK ("khuVuc" IN ('QB', 'QT', 'KXD')),
  -- PH: mã phù hiệu (bắt buộc); QT, LV: lĩnh vực (bắt buộc); GPKD: không có.
  CONSTRAINT qlvt_dsg_ma_chk CHECK (
    -- "maLoai" IS NOT NULL: thiếu thì IN trả NULL và CHECK coi NULL là đạt (Codex VT-07 #8).
    ("loai" = 'PH' AND "maLoai" IS NOT NULL AND "maLoai" IN ('XT','HD','CD','TX','TC','XB','DK','CO','DL','CH','KHONGMA'))
    OR ("loai" IN ('QT', 'LV') AND "maLoai" IS NOT NULL AND "maLoai" IN ('LAO', 'CPC', 'LAO_CPC', 'KHAC'))
    OR ("loai" = 'GPKD' AND "maLoai" IS NULL)),
  -- Không lưu mã số dạng CMND (9 số) / CCCD (12 số), kể cả có dấu phân cách (khoảng trắng . - / _).
  CONSTRAINT qlvt_dsg_mst_chk CHECK ("mst" IS NULL OR (regexp_replace("mst", '[[:space:]./_-]', '', 'g') !~ '^([0-9]{9}|[0-9]{12})$'
    AND length("mst") <= 20)),
  CONSTRAINT qlvt_dsg_dai_chk CHECK (coalesce(length("soGiay"), 0) <= 100 AND coalesce(length("bienSo"), 0) <= 100
    AND coalesce(length("tenDonVi"), 0) <= 300 AND coalesce(length("mauPhuHieu"), 0) <= 100
    AND coalesce(length("capLanThu"), 0) <= 20 AND coalesce(length("loaiHinh"), 0) <= 300
    AND coalesce(length("cuaKhau"), 0) <= 300 AND coalesce(length("hanNgach"), 0) <= 200),
  CONSTRAINT qlvt_dsg_ngay_chk CHECK (("ngayCap" IS NULL OR "ngayCap" BETWEEN DATE '1990-01-01' AND DATE '2100-12-31')
    AND ("ngayHetHan" IS NULL OR "ngayHetHan" BETWEEN DATE '1990-01-01' AND DATE '2100-12-31'))
);
CREATE INDEX qlvt_dsg_hethan_idx ON public.qlvt_ds_giay ("lanDongBoId", "loai", "ngayHetHan");

-- ============================================================================
-- Hàm trigger
-- ============================================================================

CREATE FUNCTION public.qlvt_062_phien_ban() RETURNS text LANGUAGE sql IMMUTABLE AS $$ SELECT '062_v1'::text $$;

-- qlvt_ds_lan: chèn có điều kiện; chỉ được đánh dấu dọn dòng; không xoá.
CREATE FUNCTION public.qlvt_ds_lan_bv() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  l public.qlvt_lan_dong_bo%ROWTYPE;
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Không xoá danh sách QLVT của lần %: chỉ dọn dòng', OLD."lanDongBoId";
  END IF;
  IF TG_OP = 'INSERT' THEN
    SELECT * INTO l FROM public.qlvt_lan_dong_bo WHERE "id" = NEW."lanDongBoId" FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Lần đồng bộ % không tồn tại', NEW."lanDongBoId"; END IF;
    IF l."trangThai" NOT IN ('OK', 'CHO_DUYET') OR NOT l."daNiemPhong" THEN
      RAISE EXCEPTION 'Lần % không nhận danh sách (trạng thái %)', NEW."lanDongBoId", l."trangThai";
    END IF;
    IF l."phienBanGoi" IS DISTINCT FROM 'QLVT_SYNC_v3' THEN
      RAISE EXCEPTION 'Danh sách chỉ gắn với lần đồng bộ gói QLVT_SYNC_v3';
    END IF;
    IF l."userId" IS DISTINCT FROM NEW."userId" THEN
      RAISE EXCEPTION 'Danh sách phải do chính người đẩy lần % gửi', NEW."lanDongBoId";
    END IF;
    IF NEW."daDonDong" OR NEW."donDongLuc" IS NOT NULL THEN
      RAISE EXCEPTION 'Danh sách mới không được mang dấu đã dọn';
    END IF;
    NEW."lucNhan" := clock_timestamp();
    RETURN NEW;
  END IF;
  -- UPDATE: chỉ daDonDong false → true
  IF NEW."lanDongBoId" IS DISTINCT FROM OLD."lanDongBoId" OR NEW."userId" IS DISTINCT FROM OLD."userId"
     OR NEW."goiSha256" IS DISTINCT FROM OLD."goiSha256" OR NEW."goiBytes" IS DISTINCT FROM OLD."goiBytes"
     OR NEW."verJs" IS DISTINCT FROM OLD."verJs" OR NEW."lucBatDauLay" IS DISTINCT FROM OLD."lucBatDauLay"
     OR NEW."lucKetThucLay" IS DISTINCT FROM OLD."lucKetThucLay" OR NEW."lucNhan" IS DISTINCT FROM OLD."lucNhan"
     OR NEW."soPH" IS DISTINCT FROM OLD."soPH" OR NEW."soGPKD" IS DISTINCT FROM OLD."soGPKD"
     OR NEW."soQT" IS DISTINCT FROM OLD."soQT" OR NEW."soLV" IS DISTINCT FROM OLD."soLV"
     OR NEW."canhBao" IS DISTINCT FROM OLD."canhBao" THEN
    RAISE EXCEPTION 'Danh sách QLVT: chỉ được đánh dấu dọn dòng, không sửa nội dung';
  END IF;
  IF OLD."daDonDong" OR NOT NEW."daDonDong" THEN
    RAISE EXCEPTION 'Danh sách QLVT: dấu dọn dòng chỉ đổi một chiều';
  END IF;
  IF EXISTS (SELECT 1 FROM public.qlvt_phien_hien_hanh p WHERE p."lanDongBoId" = OLD."lanDongBoId")
     OR EXISTS (SELECT 1 FROM public.qlvt_lan_dong_bo x WHERE x."id" = OLD."lanDongBoId" AND x."trangThai" = 'CHO_DUYET') THEN
    RAISE EXCEPTION 'Không dọn danh sách của lần đang công bố hoặc đang chờ duyệt (%)', OLD."lanDongBoId";
  END IF;
  NEW."donDongLuc" := clock_timestamp();
  RETURN NEW;
END $$;

CREATE TRIGGER qlvt_ds_lan_bv BEFORE INSERT OR UPDATE OR DELETE ON public.qlvt_ds_lan
  FOR EACH ROW EXECUTE FUNCTION public.qlvt_ds_lan_bv();

-- qlvt_ds_giay: chèn chỉ trong giao dịch tạo danh sách; không sửa; xoá chỉ khi đã đánh dấu dọn.
CREATE FUNCTION public.qlvt_ds_giay_bv() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  d record;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    RAISE EXCEPTION 'Không sửa dòng danh sách QLVT';
  END IF;
  IF TG_OP = 'TRUNCATE' THEN
    RAISE EXCEPTION 'Không xoá sạch bảng danh sách QLVT';
  END IF;
  -- "cungGd": dòng qlvt_ds_lan hiện tại do CHÍNH giao dịch này ghi (tạo, hoặc vừa đánh dấu dọn). xmin là xid 32 bit của
  -- giao dịch cấp cao nhất (ứng dụng không dùng SAVEPOINT khi ghi danh sách). Nhờ vậy trigger đối chiếu một lần trên
  -- qlvt_ds_lan (trì hoãn tới cuối giao dịch) bao được mọi lần chèn/xoá dòng.
  IF TG_OP = 'DELETE' THEN
    SELECT "daDonDong", (xmin::text = (pg_current_xact_id()::text::bigint % 4294967296)::text) AS "cungGd" INTO d
      FROM public.qlvt_ds_lan WHERE "lanDongBoId" = OLD."lanDongBoId";
    IF NOT coalesce(d."daDonDong", false) OR NOT d."cungGd" THEN
      RAISE EXCEPTION 'Chỉ xoá dòng trong giao dịch đánh dấu dọn danh sách (lần %)', OLD."lanDongBoId";
    END IF;
    RETURN OLD;
  END IF;
  -- INSERT: danh sách cha phải được tạo trong chính giao dịch này và chưa dọn.
  SELECT "daDonDong", (xmin::text = (pg_current_xact_id()::text::bigint % 4294967296)::text) AS "cungGd" INTO d
    FROM public.qlvt_ds_lan WHERE "lanDongBoId" = NEW."lanDongBoId";
  IF NOT FOUND THEN RAISE EXCEPTION 'Chưa có danh sách cho lần %', NEW."lanDongBoId"; END IF;
  IF d."daDonDong" THEN RAISE EXCEPTION 'Danh sách lần % đã dọn', NEW."lanDongBoId"; END IF;
  IF NOT d."cungGd" THEN
    RAISE EXCEPTION 'Dòng danh sách chỉ được chèn trong giao dịch tạo danh sách (lần %)', NEW."lanDongBoId";
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER qlvt_ds_giay_bv BEFORE INSERT OR UPDATE OR DELETE ON public.qlvt_ds_giay
  FOR EACH ROW EXECUTE FUNCTION public.qlvt_ds_giay_bv();
CREATE TRIGGER qlvt_ds_giay_bv_truncate BEFORE TRUNCATE ON public.qlvt_ds_giay
  FOR EACH STATEMENT EXECUTE FUNCTION public.qlvt_ds_giay_bv();

-- Cuối giao dịch: số dòng từng loại = số khai (chưa dọn) hoặc 0 (đã dọn).
CREATE FUNCTION public.qlvt_ds_doi_chieu() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_lan bigint := NEW."lanDongBoId";
  d public.qlvt_ds_lan%ROWTYPE;
  r record;
BEGIN
  SELECT * INTO d FROM public.qlvt_ds_lan WHERE "lanDongBoId" = v_lan;
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT count(*) FILTER (WHERE "loai" = 'PH') AS ph, count(*) FILTER (WHERE "loai" = 'GPKD') AS gp,
         count(*) FILTER (WHERE "loai" = 'QT') AS qt, count(*) FILTER (WHERE "loai" = 'LV') AS lv
    INTO r FROM public.qlvt_ds_giay WHERE "lanDongBoId" = v_lan;
  IF d."daDonDong" THEN
    IF r.ph + r.gp + r.qt + r.lv <> 0 THEN
      RAISE EXCEPTION 'Danh sách lần % đã đánh dấu dọn nhưng còn % dòng', v_lan, r.ph + r.gp + r.qt + r.lv;
    END IF;
  ELSIF r.ph <> d."soPH" OR r.gp <> d."soGPKD" OR r.qt <> d."soQT" OR r.lv <> d."soLV" THEN
    RAISE EXCEPTION 'Danh sách lần %: số dòng PH/GPKD/QT/LV = %/%/%/%, khai %/%/%/%', v_lan,
      r.ph, r.gp, r.qt, r.lv, d."soPH", d."soGPKD", d."soQT", d."soLV";
  END IF;
  RETURN NULL;
END $$;

-- Một lần mỗi danh sách (không chạy theo từng dòng giấy: 16.000 dòng × đếm lại sẽ rất chậm).
CREATE CONSTRAINT TRIGGER qlvt_ds_lan_doi_chieu AFTER INSERT OR UPDATE ON public.qlvt_ds_lan
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.qlvt_ds_doi_chieu();

COMMENT ON TABLE public.qlvt_ds_lan IS 'VT-07: danh sách giấy QLVT gắn với một lần đồng bộ v3 (migration 062)';
COMMENT ON TABLE public.qlvt_ds_giay IS 'VT-07: từng giấy còn hiệu lực (phù hiệu, GPKD, GP quốc tế, liên vận) theo ảnh chụp QLVT; có biển số và tên đơn vị: chỉ Phòng QLVT, lãnh đạo Sở, quản trị xem';

COMMIT;
