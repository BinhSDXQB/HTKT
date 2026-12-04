-- ============================================================================
-- Migration 064 (v1, 04/12/2026) — BẢNG TỔNG HỢP TỰ LẬP QLVT (VT-08b).
-- Người dùng duyệt áp 04/12/2026 → chuyển từ docs/database/nhap sang đây; AutoDeploy tự pg_dump rồi áp khi push main.
--   Đã thử áp / áp lại / hoàn tác trên bản sao ql_htkt_thu051 (smoke VT-08b 117/117). Codex phản biện 2 vòng (cấp L).
-- Thiết kế: docs/qlvt/VT08_BANG_LAM_VIEC_THIET_KE.md §5, §14. Cần 061 (061_v4), 062 (062_v1), 063 (063_v2).
-- Hàm thuần: app/lib/qlvt/bang-tong-hop.ts. Phía máy chủ: app/lib/qlvt/bang-tong-hop-may-chu.ts.
-- Hoàn tác: 064_qlvt_bang_tong_hop_rollback.sql.
--
-- Chỉ THÊM: 3 bảng (qlvt_bang_th, qlvt_bang_th_hang, qlvt_bang_th_o) + hàm. Không sửa bảng/dữ liệu 061–063.
-- Dùng chung nhật ký qlvt_vt08_nhat_ky của 063 (doiTuong = 'BANG', đã có trong CHECK của 063).
--
-- Quy tắc CSDL bảo đảm:
--   - chỉ lãnh đạo Phòng QLVT (qlvt_la_lanh_dao_qlvt của 063) được tạo/sửa/chốt/xoá bảng; ghi vào người sửa ô cũng phải là
--     lãnh đạo Phòng QLVT;
--   - mỗi thao tác tăng qlvt_bang_th.phienBan đúng 1 (khoá lạc quan) và tự ghi một dòng nhật ký (trong cùng giao dịch);
--   - MỌI thay đổi dòng/ô phải đi kèm cập nhật bảng cha trong CÙNG giao dịch (trigger bảng đặt biến giao dịch
--     qlvt.bang_dang_sua; trigger dòng/ô đòi đúng mã bảng đó) → không có sửa ô nào lọt khỏi phiên bản + nhật ký;
--   - bảng đã CHỐT hoặc đã XOÁ (mềm): không sửa gì nữa (bảng, dòng, ô); chỉ xoá mềm bảng NHÁP;
--   - không xoá cứng bảng/dòng/ô, không xoá sạch (TRUNCATE);
--   - mẫu bảng (loại giấy, chiều hàng, chỉ tiêu cột) đúng danh mục và không đổi sau khi tạo.
--   Giới hạn (như 063, Codex VT-08 #7): trigger kiểm NGƯỜI ĐƯỢC GHI vào cột người sửa là lãnh đạo Phòng QLVT, không xác thực ai
--   thực sự chạy câu SQL (một vai trò CSDL chung); xác thực danh tính là việc của tầng ứng dụng. Biến qlvt.bang_dang_sua chặn
--   lỗi lập trình (quên cập nhật bảng cha), không chặn người có quyền SQL trực tiếp cố tình đặt biến.
-- KHÔNG được CSDL bảo đảm (tầng ứng dụng): giá trị tính (giaTriTinh) đúng với danh sách nguồn; ô dòng tổng chỉ sửa cột số
--   đơn vị; ô chữ tự do không chứa số CMND/CCCD.
-- ============================================================================

BEGIN;
SET LOCAL lock_timeout = '5s';

DO $$ BEGIN
  IF to_regprocedure('public.qlvt_061_phien_ban()') IS NULL OR public.qlvt_061_phien_ban() <> '061_v4' THEN
    RAISE EXCEPTION 'Cần migration 061 (dấu 061_v4) trước 064';
  END IF;
  IF to_regprocedure('public.qlvt_062_phien_ban()') IS NULL OR public.qlvt_062_phien_ban() <> '062_v1' THEN
    RAISE EXCEPTION 'Cần migration 062 (dấu 062_v1) trước 064';
  END IF;
  IF to_regprocedure('public.qlvt_063_phien_ban()') IS NULL OR public.qlvt_063_phien_ban() <> '063_v2' THEN
    RAISE EXCEPTION 'Cần migration 063 (dấu 063_v2) trước 064';
  END IF;
  IF to_regclass('public.qlvt_bang_th') IS NOT NULL OR to_regclass('public.qlvt_bang_th_hang') IS NOT NULL
     OR to_regclass('public.qlvt_bang_th_o') IS NOT NULL THEN
    RAISE EXCEPTION 'Đã có bảng tổng hợp VT-08b: migration 064 chỉ cài mới';
  END IF;
END $$;

-- ============================================================================
-- Hàm kiểm
-- ============================================================================

-- Mẫu bảng: {"loai": PH|GPKD|QT|LV, "hang": LOAI_DON_VI|KHU_VUC|MA, "cot": [chỉ tiêu, ...]} — đúng 3 khoá; cot 1–9 phần tử,
-- không trùng, thuộc danh mục; GPKD không có chiều MA (giấy phép kinh doanh không chia loại). Không bao giờ trả NULL.
-- Danh mục giữ khớp app/lib/qlvt/bang-tong-hop.ts (CHIEU_HANG, CHI_TIEU).
CREATE FUNCTION public.qlvt_bang_mau_hop_le(p jsonb) RETURNS boolean LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE
  v jsonb;
  n int := 0;
BEGIN
  IF p IS NULL OR jsonb_typeof(p) <> 'object' OR (p - ARRAY['loai', 'hang', 'cot']) <> '{}'::jsonb THEN RETURN false; END IF;
  IF jsonb_typeof(p -> 'loai') IS DISTINCT FROM 'string' OR (p ->> 'loai') NOT IN ('PH', 'GPKD', 'QT', 'LV') THEN RETURN false; END IF;
  IF jsonb_typeof(p -> 'hang') IS DISTINCT FROM 'string' OR (p ->> 'hang') NOT IN ('LOAI_DON_VI', 'KHU_VUC', 'MA') THEN RETURN false; END IF;
  IF (p ->> 'loai') = 'GPKD' AND (p ->> 'hang') = 'MA' THEN RETURN false; END IF;
  IF jsonb_typeof(p -> 'cot') IS DISTINCT FROM 'array' THEN RETURN false; END IF;
  FOR v IN SELECT * FROM jsonb_array_elements(p -> 'cot') LOOP
    IF jsonb_typeof(v) <> 'string' OR (v #>> '{}') NOT IN
       ('TONG', 'CON_HAN', 'KHONG_HAN', 'QUA_HAN', 'HET_30', 'HET_60', 'HET_90', 'CAP_MOI', 'SO_DON_VI') THEN RETURN false; END IF;
    n := n + 1;
  END LOOP;
  IF n NOT BETWEEN 1 AND 9 THEN RETURN false; END IF;
  IF (SELECT count(DISTINCT x) FROM jsonb_array_elements_text(p -> 'cot') x) <> n THEN RETURN false; END IF;
  RETURN true;
END $$;

-- ============================================================================
-- Bảng
-- ============================================================================

CREATE TABLE public.qlvt_bang_th (
  "id"          bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  "ten"         text        NOT NULL,
  "kyTu"        date        NOT NULL,
  "kyDen"       date        NOT NULL,
  "mau"         jsonb       NOT NULL,
  -- danh sách QLVT đã dùng để tính lần gần nhất (lần đang công bố lúc bấm Tạo/Tính lại) và mốc ngày tính
  "nguonLanId"  bigint      NOT NULL REFERENCES public.qlvt_ds_lan("lanDongBoId") ON DELETE RESTRICT,
  "ngayMoc"     date        NOT NULL,
  "tinhLuc"     timestamptz NOT NULL,
  "trangThai"   text        NOT NULL DEFAULT 'NHAP',
  "banTruocId"  bigint      REFERENCES public.qlvt_bang_th("id") ON DELETE RESTRICT,
  "ghiChu"      text,
  "taoBoi"      text        NOT NULL REFERENCES public.users("id") ON DELETE RESTRICT,
  "taoLuc"      timestamptz NOT NULL DEFAULT now(),
  "suaBoi"      text        REFERENCES public.users("id") ON DELETE RESTRICT,
  "suaLuc"      timestamptz,
  "chotBoi"     text        REFERENCES public.users("id") ON DELETE RESTRICT,
  "chotLuc"     timestamptz,
  "daXoaBoi"    text        REFERENCES public.users("id") ON DELETE RESTRICT,
  "daXoaLuc"    timestamptz,
  "lyDoXoa"     text,
  "phienBan"    integer     NOT NULL DEFAULT 1,
  CONSTRAINT qlvt_bth_ten_chk CHECK (length(btrim("ten")) BETWEEN 3 AND 200 AND coalesce(length("ghiChu"), 0) <= 2000),
  CONSTRAINT qlvt_bth_ky_chk CHECK ("kyTu" <= "kyDen" AND "kyTu" >= DATE '2015-01-01' AND "kyDen" <= DATE '2100-12-31'),
  CONSTRAINT qlvt_bth_moc_chk CHECK ("ngayMoc" BETWEEN DATE '2015-01-01' AND DATE '2100-12-31'),
  CONSTRAINT qlvt_bth_mau_chk CHECK (public.qlvt_bang_mau_hop_le("mau")),
  CONSTRAINT qlvt_bth_tt_chk CHECK (
    ("trangThai" = 'NHAP' AND "chotBoi" IS NULL AND "chotLuc" IS NULL)
    OR ("trangThai" = 'DA_CHOT' AND "chotBoi" IS NOT NULL AND "chotLuc" IS NOT NULL)),
  -- xoá mềm: chỉ bảng NHÁP; đủ người, lúc, lý do
  CONSTRAINT qlvt_bth_xoa_chk CHECK (
    ("daXoaLuc" IS NULL AND "daXoaBoi" IS NULL AND "lyDoXoa" IS NULL)
    OR ("daXoaLuc" IS NOT NULL AND "daXoaBoi" IS NOT NULL AND length(btrim("lyDoXoa")) BETWEEN 3 AND 1000 AND "trangThai" = 'NHAP')),
  CONSTRAINT qlvt_bth_pb_chk CHECK ("phienBan" >= 1),
  CONSTRAINT qlvt_bth_truoc_chk CHECK ("banTruocId" IS NULL OR "banTruocId" <> "id")
);
CREATE INDEX qlvt_bth_ds_idx ON public.qlvt_bang_th ("kyDen" DESC, "id" DESC) WHERE "daXoaLuc" IS NULL;
CREATE INDEX qlvt_bth_truoc_idx ON public.qlvt_bang_th ("banTruocId") WHERE "banTruocId" IS NOT NULL;
CREATE INDEX qlvt_bth_nguon_idx ON public.qlvt_bang_th ("nguonLanId");

-- Dòng: dòng tính theo chiều hàng (khoa = mã: DN, QB, XT, LAO, ...), dòng tổng (khoa = '__TONG'), dòng tự nhập (khoa NULL,
-- tuNhap = true, bắt buộc ghi nguồn số liệu). Ẩn dòng = khoá mềm (không xoá); dòng tổng không ẩn được.
CREATE TABLE public.qlvt_bang_th_hang (
  "id"          bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  "bangId"      bigint      NOT NULL REFERENCES public.qlvt_bang_th("id") ON DELETE RESTRICT,
  "khoa"        text,
  "nhan"        text        NOT NULL,
  "thuTu"       integer     NOT NULL,
  "tuNhap"      boolean     NOT NULL DEFAULT false,
  "an"          boolean     NOT NULL DEFAULT false,
  "nguon"       text,
  CONSTRAINT qlvt_bthh_nhan_chk CHECK (length(btrim("nhan")) BETWEEN 1 AND 200 AND coalesce(length("nguon"), 0) <= 500),
  CONSTRAINT qlvt_bthh_khoa_chk CHECK (
    ("tuNhap" AND "khoa" IS NULL AND length(btrim(coalesce("nguon", ''))) >= 3)
    OR (NOT "tuNhap" AND "khoa" ~ '^[A-Z_]{2,20}$' AND "nguon" IS NULL)),
  CONSTRAINT qlvt_bthh_tong_chk CHECK ("khoa" IS DISTINCT FROM '__TONG' OR NOT "an"),
  CONSTRAINT qlvt_bthh_thutu_chk CHECK ("thuTu" BETWEEN 0 AND 100000),
  CONSTRAINT qlvt_bthh_id_bang_uq UNIQUE ("id", "bangId")
);
CREATE UNIQUE INDEX qlvt_bthh_khoa_uq ON public.qlvt_bang_th_hang ("bangId", "khoa") WHERE "khoa" IS NOT NULL;
CREATE INDEX qlvt_bthh_bang_idx ON public.qlvt_bang_th_hang ("bangId", "thuTu");

-- Ô: giá trị số nguyên ≥ 0. giaTriTinh = số hệ thống tính từ danh sách (NULL ở dòng tự nhập); giaTriSua = số lãnh đạo phòng
-- sửa tay (NULL = không sửa); giaTriTinhLucSua = giaTriTinh lúc sửa tay — "Tính lại" làm giaTriTinh khác giá trị này thì
-- trang báo xung đột (vẫn giữ số sửa tay).
CREATE TABLE public.qlvt_bang_th_o (
  "bangId"           bigint      NOT NULL,
  "hangId"           bigint      NOT NULL,
  "cot"              text        NOT NULL,
  "giaTriTinh"       integer,
  "giaTriTinhLucSua" integer,
  "giaTriSua"        integer,
  "lyDo"             text,
  "suaBoi"           text        REFERENCES public.users("id") ON DELETE RESTRICT,
  "suaLuc"           timestamptz,
  PRIMARY KEY ("hangId", "cot"),
  CONSTRAINT qlvt_btho_hang_fk FOREIGN KEY ("hangId", "bangId") REFERENCES public.qlvt_bang_th_hang("id", "bangId") ON DELETE RESTRICT,
  CONSTRAINT qlvt_btho_cot_chk CHECK ("cot" IN ('TONG', 'CON_HAN', 'KHONG_HAN', 'QUA_HAN', 'HET_30', 'HET_60', 'HET_90', 'CAP_MOI', 'SO_DON_VI')),
  CONSTRAINT qlvt_btho_so_chk CHECK (
    coalesce("giaTriTinh", 0) BETWEEN 0 AND 1000000000 AND coalesce("giaTriSua", 0) BETWEEN 0 AND 1000000000
    AND coalesce("giaTriTinhLucSua", 0) BETWEEN 0 AND 1000000000),
  CONSTRAINT qlvt_btho_sua_chk CHECK (
    ("giaTriSua" IS NULL AND "giaTriTinhLucSua" IS NULL AND "lyDo" IS NULL AND "suaBoi" IS NULL AND "suaLuc" IS NULL)
    OR ("giaTriSua" IS NOT NULL AND "suaBoi" IS NOT NULL AND "suaLuc" IS NOT NULL
        -- sửa số hệ thống tính phải có lý do; dòng tự nhập (giaTriTinh NULL) không bắt buộc
        AND ("giaTriTinh" IS NULL OR length(btrim(coalesce("lyDo", ''))) BETWEEN 3 AND 500)
        AND coalesce(length("lyDo"), 0) <= 500))
);
CREATE INDEX qlvt_btho_bang_idx ON public.qlvt_bang_th_o ("bangId");

-- ============================================================================
-- Hàm trigger
-- ============================================================================

CREATE FUNCTION public.qlvt_064_phien_ban() RETURNS text LANGUAGE sql IMMUTABLE AS $$ SELECT '064_v1'::text $$;

-- Bảng: quyền, vòng đời, phiên bản; đặt biến giao dịch qlvt.bang_dang_sua = id để cho phép ghi dòng/ô của bảng này.
CREATE FUNCTION public.qlvt_bang_th_bv() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_nguoi text;
BEGIN
  IF TG_OP = 'TRUNCATE' THEN RAISE EXCEPTION 'Không xoá sạch bảng tổng hợp QLVT'; END IF;
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'Không xoá cứng bảng tổng hợp QLVT (%): dùng xoá mềm', OLD."id"; END IF;
  IF TG_OP = 'INSERT' THEN
    IF NOT public.qlvt_la_lanh_dao_qlvt(NEW."taoBoi") THEN
      RAISE EXCEPTION 'Chỉ lãnh đạo Phòng QLVT (đang hoạt động) được lập bảng tổng hợp';
    END IF;
    IF NEW."trangThai" <> 'NHAP' OR NEW."phienBan" <> 1 OR NEW."daXoaLuc" IS NOT NULL
       OR NEW."suaBoi" IS NOT NULL OR NEW."suaLuc" IS NOT NULL THEN
      RAISE EXCEPTION 'Bảng tổng hợp mới phải ở trạng thái NHAP, phiên bản 1';
    END IF;
    NEW."taoLuc" := clock_timestamp();
    PERFORM set_config('qlvt.bang_dang_sua', NEW."id"::text, true);
    RETURN NEW;
  END IF;
  -- UPDATE
  IF OLD."daXoaLuc" IS NOT NULL THEN RAISE EXCEPTION 'Bảng tổng hợp % đã xoá: không sửa', OLD."id"; END IF;
  IF OLD."trangThai" = 'DA_CHOT' THEN
    RAISE EXCEPTION 'Bảng tổng hợp % đã chốt: không sửa (dùng "Tạo bản sửa")', OLD."id";
  END IF;
  IF NEW."id" IS DISTINCT FROM OLD."id" OR NEW."mau" IS DISTINCT FROM OLD."mau" OR NEW."taoBoi" IS DISTINCT FROM OLD."taoBoi"
     OR NEW."taoLuc" IS DISTINCT FROM OLD."taoLuc" OR NEW."banTruocId" IS DISTINCT FROM OLD."banTruocId" THEN
    RAISE EXCEPTION 'Không sửa mẫu, người tạo hoặc bản trước của bảng tổng hợp %', OLD."id";
  END IF;
  IF NEW."phienBan" <> OLD."phienBan" + 1 THEN
    RAISE EXCEPTION 'Bảng tổng hợp %: phiên bản phải tăng đúng 1 (người khác vừa sửa?)', OLD."id";
  END IF;
  IF NEW."daXoaLuc" IS NOT NULL THEN
    v_nguoi := NEW."daXoaBoi";
    -- xoá mềm chỉ đổi cột xoá + phiên bản
    IF NEW."ten" IS DISTINCT FROM OLD."ten" OR NEW."kyTu" IS DISTINCT FROM OLD."kyTu" OR NEW."kyDen" IS DISTINCT FROM OLD."kyDen"
       OR NEW."ghiChu" IS DISTINCT FROM OLD."ghiChu" OR NEW."trangThai" IS DISTINCT FROM OLD."trangThai"
       OR NEW."nguonLanId" IS DISTINCT FROM OLD."nguonLanId" OR NEW."ngayMoc" IS DISTINCT FROM OLD."ngayMoc"
       OR NEW."tinhLuc" IS DISTINCT FROM OLD."tinhLuc" OR NEW."suaBoi" IS DISTINCT FROM OLD."suaBoi"
       OR NEW."suaLuc" IS DISTINCT FROM OLD."suaLuc" THEN
      RAISE EXCEPTION 'Xoá bảng tổng hợp: không kèm sửa nội dung';
    END IF;
    NEW."daXoaLuc" := clock_timestamp();
  ELSIF NEW."trangThai" = 'DA_CHOT' THEN
    v_nguoi := NEW."chotBoi";
    IF NEW."ten" IS DISTINCT FROM OLD."ten" OR NEW."kyTu" IS DISTINCT FROM OLD."kyTu" OR NEW."kyDen" IS DISTINCT FROM OLD."kyDen"
       OR NEW."ghiChu" IS DISTINCT FROM OLD."ghiChu" OR NEW."nguonLanId" IS DISTINCT FROM OLD."nguonLanId"
       OR NEW."ngayMoc" IS DISTINCT FROM OLD."ngayMoc" OR NEW."tinhLuc" IS DISTINCT FROM OLD."tinhLuc"
       OR NEW."suaBoi" IS DISTINCT FROM OLD."suaBoi" OR NEW."suaLuc" IS DISTINCT FROM OLD."suaLuc" THEN
      RAISE EXCEPTION 'Chốt bảng tổng hợp: không kèm sửa nội dung';
    END IF;
    NEW."chotLuc" := clock_timestamp();
  ELSE
    v_nguoi := NEW."suaBoi";
    IF v_nguoi IS NULL THEN RAISE EXCEPTION 'Sửa bảng tổng hợp phải ghi người sửa'; END IF;
    NEW."suaLuc" := clock_timestamp();
  END IF;
  IF NOT public.qlvt_la_lanh_dao_qlvt(v_nguoi) THEN
    RAISE EXCEPTION 'Chỉ lãnh đạo Phòng QLVT (đang hoạt động) được sửa/chốt/xoá bảng tổng hợp';
  END IF;
  PERFORM set_config('qlvt.bang_dang_sua', NEW."id"::text, true);
  RETURN NEW;
END $$;

CREATE TRIGGER qlvt_bang_th_bv BEFORE INSERT OR UPDATE OR DELETE ON public.qlvt_bang_th
  FOR EACH ROW EXECUTE FUNCTION public.qlvt_bang_th_bv();
CREATE TRIGGER qlvt_bang_th_bv_truncate BEFORE TRUNCATE ON public.qlvt_bang_th
  FOR EACH STATEMENT EXECUTE FUNCTION public.qlvt_bang_th_bv();

-- Nhật ký tự động mỗi thao tác (cùng giao dịch). Ứng dụng gắn tên thao tác + chi tiết (dòng/ô đổi) bằng
--   select set_config('qlvt.hanh_dong', 'SUA_O', true), set_config('qlvt.chi_tiet', '<json>', true)
CREATE FUNCTION public.qlvt_bang_th_nk() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_hd text := nullif(current_setting('qlvt.hanh_dong', true), '');
  v_ct text := nullif(current_setting('qlvt.chi_tiet', true), '');
  v_sau jsonb := to_jsonb(NEW);
BEGIN
  IF v_ct IS NOT NULL THEN v_sau := v_sau || jsonb_build_object('chiTiet', v_ct::jsonb); END IF;
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.qlvt_vt08_nhat_ky ("userId", "hanhDong", "doiTuong", "doiTuongId", "truoc", "sau")
    VALUES (NEW."taoBoi", coalesce(v_hd, 'TAO_BANG'), 'BANG', NEW."id", NULL, v_sau);
  ELSE
    INSERT INTO public.qlvt_vt08_nhat_ky ("userId", "hanhDong", "doiTuong", "doiTuongId", "truoc", "sau")
    VALUES (CASE WHEN NEW."daXoaLuc" IS NOT NULL THEN NEW."daXoaBoi" WHEN NEW."trangThai" = 'DA_CHOT' THEN NEW."chotBoi" ELSE NEW."suaBoi" END,
            coalesce(v_hd, CASE WHEN NEW."daXoaLuc" IS NOT NULL THEN 'XOA_BANG' WHEN NEW."trangThai" = 'DA_CHOT' THEN 'CHOT_BANG' ELSE 'SUA_BANG' END),
            'BANG', NEW."id", to_jsonb(OLD), v_sau);
  END IF;
  -- chi tiết chỉ dùng cho MỘT dòng nhật ký: xoá để thao tác sau trong cùng giao dịch không mang nhầm
  PERFORM set_config('qlvt.chi_tiet', '', true);
  RETURN NULL;
END $$;

CREATE TRIGGER qlvt_bang_th_nk AFTER INSERT OR UPDATE ON public.qlvt_bang_th
  FOR EACH ROW EXECUTE FUNCTION public.qlvt_bang_th_nk();

-- Dòng và ô: chỉ ghi khi bảng cha NHÁP, chưa xoá, và đã được cập nhật/tạo trong CÙNG giao dịch (qlvt.bang_dang_sua);
-- không xoá cứng, không xoá sạch, không chuyển sang bảng khác.
CREATE FUNCTION public.qlvt_bang_th_con_bv() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_bang bigint;
  v_tt text;
  v_xoa timestamptz;
BEGIN
  IF TG_OP = 'TRUNCATE' THEN RAISE EXCEPTION 'Không xoá sạch dòng/ô bảng tổng hợp QLVT'; END IF;
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'Không xoá cứng dòng/ô bảng tổng hợp QLVT: ẩn dòng thay vì xoá'; END IF;
  IF TG_OP = 'UPDATE' AND NEW."bangId" IS DISTINCT FROM OLD."bangId" THEN
    RAISE EXCEPTION 'Không chuyển dòng/ô sang bảng khác';
  END IF;
  v_bang := NEW."bangId";
  SELECT b."trangThai", b."daXoaLuc" INTO v_tt, v_xoa FROM public.qlvt_bang_th b WHERE b."id" = v_bang;
  IF v_tt IS NULL THEN RAISE EXCEPTION 'Không có bảng tổng hợp %', v_bang; END IF;
  IF v_xoa IS NOT NULL OR v_tt <> 'NHAP' THEN
    RAISE EXCEPTION 'Bảng tổng hợp % đã chốt hoặc đã xoá: không sửa dòng/ô', v_bang;
  END IF;
  IF coalesce(current_setting('qlvt.bang_dang_sua', true), '') <> v_bang::text THEN
    RAISE EXCEPTION 'Sửa dòng/ô bảng tổng hợp % phải đi kèm cập nhật phiên bản bảng trong cùng giao dịch', v_bang;
  END IF;
  IF TG_TABLE_NAME = 'qlvt_bang_th_hang' THEN
    IF TG_OP = 'UPDATE' AND (NEW."id" IS DISTINCT FROM OLD."id" OR NEW."khoa" IS DISTINCT FROM OLD."khoa"
       OR NEW."tuNhap" IS DISTINCT FROM OLD."tuNhap") THEN
      RAISE EXCEPTION 'Không đổi mã dòng / kiểu dòng của bảng tổng hợp';
    END IF;
  ELSE
    IF TG_OP = 'UPDATE' AND (NEW."hangId" IS DISTINCT FROM OLD."hangId" OR NEW."cot" IS DISTINCT FROM OLD."cot") THEN
      RAISE EXCEPTION 'Không đổi dòng/cột của ô bảng tổng hợp';
    END IF;
    IF NEW."giaTriSua" IS NOT NULL AND (TG_OP = 'INSERT' OR NEW."suaBoi" IS DISTINCT FROM OLD."suaBoi"
       OR NEW."giaTriSua" IS DISTINCT FROM OLD."giaTriSua" OR NEW."lyDo" IS DISTINCT FROM OLD."lyDo")
       AND NOT public.qlvt_la_lanh_dao_qlvt(NEW."suaBoi") THEN
      RAISE EXCEPTION 'Chỉ lãnh đạo Phòng QLVT (đang hoạt động) được sửa số trong bảng tổng hợp';
    END IF;
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER qlvt_bang_th_hang_bv BEFORE INSERT OR UPDATE OR DELETE ON public.qlvt_bang_th_hang
  FOR EACH ROW EXECUTE FUNCTION public.qlvt_bang_th_con_bv();
CREATE TRIGGER qlvt_bang_th_hang_bv_truncate BEFORE TRUNCATE ON public.qlvt_bang_th_hang
  FOR EACH STATEMENT EXECUTE FUNCTION public.qlvt_bang_th_con_bv();
CREATE TRIGGER qlvt_bang_th_o_bv BEFORE INSERT OR UPDATE OR DELETE ON public.qlvt_bang_th_o
  FOR EACH ROW EXECUTE FUNCTION public.qlvt_bang_th_con_bv();
CREATE TRIGGER qlvt_bang_th_o_bv_truncate BEFORE TRUNCATE ON public.qlvt_bang_th_o
  FOR EACH STATEMENT EXECUTE FUNCTION public.qlvt_bang_th_con_bv();

COMMENT ON TABLE public.qlvt_bang_th IS 'VT-08b: bảng tổng hợp QLVT do lãnh đạo Phòng QLVT tự lập theo kỳ (tính từ danh sách đã hiệu chỉnh, sửa tay có lý do, chốt dùng chung) (migration 064)';
COMMENT ON TABLE public.qlvt_bang_th_hang IS 'VT-08b: dòng của bảng tổng hợp QLVT (dòng tính theo chiều hàng, dòng tổng, dòng tự nhập; ẩn = khoá mềm) (migration 064)';
COMMENT ON TABLE public.qlvt_bang_th_o IS 'VT-08b: ô của bảng tổng hợp QLVT (số tính, số sửa tay + lý do, số tính lúc sửa để báo xung đột) (migration 064)';

COMMIT;
