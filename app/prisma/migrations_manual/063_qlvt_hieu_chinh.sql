-- ============================================================================
-- Migration 063 (v2, 03/12/2026) — HIỆU CHỈNH TỪNG GIẤY QLVT (VT-08a).
-- Người dùng duyệt áp 03/12/2026 → chuyển từ docs/database/nhap sang đây; AutoDeploy tự pg_dump rồi áp khi push main.
--   Đã thử áp / áp lại / hoàn tác trên bản sao ql_htkt_thu051 (smoke VT-08a). Codex phản biện 2 vòng (cấp L).
-- Thiết kế: docs/qlvt/VT08_BANG_LAM_VIEC_THIET_KE.md. Cần 061 (061_v4) và 062 (062_v1).
-- Hàm thuần: app/lib/qlvt/hieu-chinh.ts. Phía máy chủ: app/lib/qlvt/hieu-chinh-may-chu.ts.
-- Hoàn tác: 063_qlvt_hieu_chinh_rollback.sql.
--
-- Chỉ THÊM: 2 bảng (qlvt_hc_giay, qlvt_vt08_nhat_ky) + hàm. Không sửa bảng/dữ liệu 061, 062.
-- Ảnh chụp QLVT (qlvt_ds_giay) giữ bất biến; hiệu chỉnh gắn với giấy bằng KHOÁ NHẬN DIỆN (qlvt_khoa_giay) và được áp
-- lúc đọc. Trạng thái "đang áp / đã khớp / xung đột / không tìm thấy" suy ra động khi đọc, không lưu.
--
-- Quy tắc CSDL bảo đảm:
--   - chỉ tài khoản đang hoạt động, cờ lãnh đạo phòng (users."isDepartmentLeader"), thuộc PHONG_QL_VT mới ghi được
--     (theo chức vụ, không ghi cứng người; lãnh đạo Sở / quản trị chỉ xem — người dùng chốt 03/12/2026);
--   - hình dạng từng kiểu (SUA/LOAI/BO_SUNG/GHI_CHU), danh sách trường được sửa, không có MST trong giấy bổ sung;
--   - không xoá (khoá mềm = đóng hiệu chỉnh, một chiều); không sửa khoá/kiểu/người tạo; bản đã đóng không sửa nữa;
--   - phienBan tăng đúng 1 mỗi lần sửa (khoá lạc quan); mỗi thêm/sửa tự ghi qlvt_vt08_nhat_ky (trong cùng giao dịch);
--   - nhật ký chỉ thêm (không sửa, không xoá, không xoá sạch).
--   Giới hạn (Codex VT-08 #7): trigger kiểm NGƯỜI ĐƯỢC GHI vào taoBoi/suaBoi/dongBoi là lãnh đạo Phòng QLVT, KHÔNG xác thực
--   ai thực sự chạy câu SQL — ứng dụng dùng một vai trò CSDL chung; xác thực danh tính là việc của tầng ứng dụng (phiên đăng
--   nhập + coTheHieuChinh). Người có quyền DML trực tiếp vào CSDL (chủ bảng, quản trị máy chủ) lách được; trigger cũng không
--   chống được vai trò tắt được trigger.
-- KHÔNG được CSDL bảo đảm (tầng ứng dụng): ô chữ tự do không chứa số dạng CMND/CCCD; giá trị trường hợp lệ theo danh mục
--   ứng dụng; quyền xem; ghi đúng người đang đăng nhập vào taoBoi/suaBoi/dongBoi.
-- ============================================================================

BEGIN;
SET LOCAL lock_timeout = '5s';

DO $$ BEGIN
  IF to_regprocedure('public.qlvt_061_phien_ban()') IS NULL OR public.qlvt_061_phien_ban() <> '061_v4' THEN
    RAISE EXCEPTION 'Cần migration 061 (dấu 061_v4) trước 063';
  END IF;
  IF to_regprocedure('public.qlvt_062_phien_ban()') IS NULL OR public.qlvt_062_phien_ban() <> '062_v1' THEN
    RAISE EXCEPTION 'Cần migration 062 (dấu 062_v1) trước 063';
  END IF;
  IF to_regclass('public.qlvt_hc_giay') IS NOT NULL OR to_regclass('public.qlvt_vt08_nhat_ky') IS NOT NULL THEN
    RAISE EXCEPTION 'Đã có bảng VT-08: migration 063 chỉ cài mới';
  END IF;
END $$;

-- ============================================================================
-- Khoá nhận diện giấy (dùng chung khi tạo hiệu chỉnh và khi áp lúc đọc — một định nghĩa duy nhất)
-- ============================================================================

-- Chuẩn hoá: viết hoa, bỏ mọi ký tự ngoài A-Z 0-9; rỗng → NULL.
CREATE FUNCTION public.qlvt_chuan(x text) RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT nullif(regexp_replace(upper(coalesce(x, '')), '[^A-Z0-9]', '', 'g'), '')
$$;

-- PH/QT/LV: loại|mã|S<số giấy>|B<biển số>; thiếu số giấy: loại|mã|B<biển số>|N<ngày cấp>.
-- GPKD: GPKD|S<số giấy>|M<mã số đã lưu (có thể đã che — phép che tất định nên ổn định giữa các lần)>.
-- Thiếu đủ thông tin → NULL (giấy không hiệu chỉnh theo khoá được). Đo trên lần #6 (03/12/2026): 0 dòng NULL;
-- 2 khoá trùng (4 dòng PH giống hệt nhau mọi trường).
CREATE FUNCTION public.qlvt_khoa_giay(p_loai text, p_ma text, p_so text, p_bien text, p_mst text, p_ngay_cap date)
  RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT CASE
    WHEN p_loai = 'GPKD' THEN
      CASE WHEN public.qlvt_chuan(p_so) IS NOT NULL
        THEN 'GPKD|S' || public.qlvt_chuan(p_so) || '|M' || coalesce(public.qlvt_chuan(p_mst), '') END
    WHEN p_loai IN ('PH', 'QT', 'LV') THEN
      CASE
        WHEN public.qlvt_chuan(p_so) IS NOT NULL
          THEN p_loai || '|' || coalesce(p_ma, '') || '|S' || public.qlvt_chuan(p_so) || '|B' || coalesce(public.qlvt_chuan(p_bien), '')
        WHEN public.qlvt_chuan(p_bien) IS NOT NULL AND p_ngay_cap IS NOT NULL
          THEN p_loai || '|' || coalesce(p_ma, '') || '|B' || public.qlvt_chuan(p_bien) || '|N' || to_char(p_ngay_cap, 'YYYYMMDD')
      END
  END
$$;

-- Lãnh đạo Phòng QLVT theo chức vụ: tài khoản hoạt động + cờ lãnh đạo phòng + thuộc tổ chức PHONG_QL_VT.
CREATE FUNCTION public.qlvt_la_lanh_dao_qlvt(p_uid text) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT EXISTS (SELECT 1 FROM public.users u JOIN public.to_chuc t ON t."id" = u."toChucId"
                 WHERE u."id" = p_uid AND u."isActive" AND u."isDepartmentLeader" AND t."ma" = 'PHONG_QL_VT')
$$;

-- Ngày dạng YYYY-MM-DD có thật, 1990–2100 (sai → false, không ném lỗi).
CREATE FUNCTION public.qlvt_ngay_hop_le(t text) RETURNS boolean LANGUAGE plpgsql IMMUTABLE AS $$
BEGIN
  RETURN t IS NOT NULL AND t ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' AND to_char(t::date, 'YYYY-MM-DD') = t
    AND t::date BETWEEN DATE '1990-01-01' AND DATE '2100-12-31';
EXCEPTION WHEN others THEN
  RETURN false;
END $$;

-- Hình dạng hiệu chỉnh theo kiểu. Không bao giờ trả NULL.
-- LƯU Ý khi đổi hàm này hoặc qlvt_ngay_hop_le về sau (Codex VT-08 vòng 2): PostgreSQL KHÔNG kiểm lại dòng cũ; migration đổi
-- hàm phải DROP CONSTRAINT qlvt_hc_hinh_chk → đổi hàm → xử lý dòng không đạt → ADD CONSTRAINT (kiểm lại), kẻo pg_dump/restore hỏng.
--   SUA:     truong = {"<tenDonVi|loaiDonVi|khuVuc|ngayCap|ngayHetHan>": {"goc": chuỗi|null, "moi": chuỗi}} (≥ 1 trường;
--            ngày hợp lệ; loại đơn vị / khu vực trong danh mục). Khoá nhận diện (số giấy, biển số, mã, MST) không sửa được.
--   BO_SUNG: giay = các trường được phép (chuỗi|null; KHÔNG có mst), bắt buộc tenDonVi, loaiDonVi, khuVuc hợp lệ; ngày hợp lệ.
--   LOAI / GHI_CHU: không có truong, giay, gocQlvt; GHI_CHU không có loaiBanSao.
CREATE FUNCTION public.qlvt_hc_hop_le(p_kieu text, p_truong jsonb, p_giay jsonb, p_goc jsonb, p_ban_sao boolean)
  RETURNS boolean LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE
  k text;
  v jsonb;
BEGIN
  IF p_kieu IS NULL OR p_ban_sao IS NULL THEN RETURN false; END IF;
  IF p_kieu = 'SUA' THEN
    IF p_truong IS NULL OR jsonb_typeof(p_truong) <> 'object' OR p_truong = '{}'::jsonb
       OR p_giay IS NOT NULL OR p_goc IS NOT NULL OR p_ban_sao THEN RETURN false; END IF;
    FOR k, v IN SELECT * FROM jsonb_each(p_truong) LOOP
      IF k NOT IN ('tenDonVi', 'loaiDonVi', 'khuVuc', 'ngayCap', 'ngayHetHan') THEN RETURN false; END IF;
      IF jsonb_typeof(v) <> 'object' OR NOT (v ? 'goc') OR NOT (v ? 'moi') OR (v - ARRAY['goc', 'moi']) <> '{}'::jsonb THEN RETURN false; END IF;
      IF jsonb_typeof(v -> 'moi') <> 'string' OR jsonb_typeof(v -> 'goc') NOT IN ('string', 'null') THEN RETURN false; END IF;
      IF length(v ->> 'moi') NOT BETWEEN 1 AND 300 THEN RETURN false; END IF;
      IF k IN ('ngayCap', 'ngayHetHan') AND NOT public.qlvt_ngay_hop_le(v ->> 'moi') THEN RETURN false; END IF;
      IF k = 'loaiDonVi' AND (v ->> 'moi') NOT IN ('DN', 'HTX', 'HKD', 'CPL') THEN RETURN false; END IF;
      IF k = 'khuVuc' AND (v ->> 'moi') NOT IN ('QB', 'QT', 'KXD') THEN RETURN false; END IF;
    END LOOP;
    RETURN true;
  ELSIF p_kieu = 'BO_SUNG' THEN
    IF p_giay IS NULL OR jsonb_typeof(p_giay) <> 'object' OR p_truong IS NOT NULL OR p_ban_sao THEN RETURN false; END IF;
    IF p_goc IS NOT NULL AND jsonb_typeof(p_goc) <> 'object' THEN RETURN false; END IF;
    FOR k, v IN SELECT * FROM jsonb_each(p_giay) LOOP
      IF k NOT IN ('soGiay', 'bienSo', 'tenDonVi', 'loaiDonVi', 'khuVuc', 'maLoai', 'ngayCap', 'ngayHetHan',
                   'mauPhuHieu', 'capLanThu', 'loaiHinh', 'cuaKhau', 'hanNgach') THEN RETURN false; END IF;
      IF jsonb_typeof(v) NOT IN ('string', 'null') THEN RETURN false; END IF;
      IF jsonb_typeof(v) = 'string' AND length(v #>> '{}') > 300 THEN RETURN false; END IF;
      IF k IN ('ngayCap', 'ngayHetHan') AND jsonb_typeof(v) = 'string' AND NOT public.qlvt_ngay_hop_le(v #>> '{}') THEN RETURN false; END IF;
    END LOOP;
    IF coalesce(p_giay ->> 'tenDonVi', '') = '' OR coalesce(p_giay ->> 'loaiDonVi', '') NOT IN ('DN', 'HTX', 'HKD', 'CPL')
       OR coalesce(p_giay ->> 'khuVuc', '') NOT IN ('QB', 'QT', 'KXD') THEN RETURN false; END IF;
    RETURN true;
  ELSIF p_kieu = 'LOAI' THEN
    RETURN p_truong IS NULL AND p_giay IS NULL AND p_goc IS NULL;
  ELSIF p_kieu = 'GHI_CHU' THEN
    RETURN p_truong IS NULL AND p_giay IS NULL AND p_goc IS NULL AND NOT p_ban_sao;
  END IF;
  RETURN false;
END $$;

-- ============================================================================
-- Bảng
-- ============================================================================

CREATE TABLE public.qlvt_hc_giay (
  "id"          bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  "kieu"        text        NOT NULL,
  "loai"        text        NOT NULL,
  "khoa"        text        NOT NULL,
  -- để hiển thị/tìm (không dùng làm khoá); lấy từ giấy lúc tạo
  "soGiay"      text,
  "bienSo"      text,
  "maLoai"      text,
  -- SUA: {"<trường>": {"goc": <giá trị QLVT lúc sửa hoặc lúc "giữ của tôi">, "moi": <giá trị sửa>}, ...}
  "truong"      jsonb,
  -- BO_SUNG: các trường của giấy bổ sung; "gocQlvt": giá trị QLVT đã xem khi "giữ của tôi" (NULL = QLVT chưa có giấy)
  "giay"        jsonb,
  "gocQlvt"     jsonb,
  -- LOAI: true = chỉ loại các BẢN SAO cùng khoá (giữ dòng đầu); false = loại mọi dòng cùng khoá
  "loaiBanSao"  boolean     NOT NULL DEFAULT false,
  "lyDoMa"      text        NOT NULL,
  "lyDo"        text        NOT NULL,
  "canCu"       text,
  "trangThai"   text        NOT NULL DEFAULT 'HIEU_LUC',
  "lyDoDong"    text,
  "taoBoi"      text        NOT NULL REFERENCES public.users("id") ON DELETE RESTRICT,
  "taoLuc"      timestamptz NOT NULL DEFAULT now(),
  "suaBoi"      text        REFERENCES public.users("id") ON DELETE RESTRICT,
  "suaLuc"      timestamptz,
  "dongBoi"     text        REFERENCES public.users("id") ON DELETE RESTRICT,
  "dongLuc"     timestamptz,
  "phienBan"    integer     NOT NULL DEFAULT 1,
  CONSTRAINT qlvt_hc_kieu_chk CHECK ("kieu" IN ('SUA', 'LOAI', 'BO_SUNG', 'GHI_CHU')),
  CONSTRAINT qlvt_hc_loai_chk CHECK ("loai" IN ('PH', 'GPKD', 'QT', 'LV')),
  CONSTRAINT qlvt_hc_khoa_chk CHECK (length("khoa") BETWEEN 3 AND 400 AND "khoa" LIKE "loai" || '|%'),
  CONSTRAINT qlvt_hc_lydoma_chk CHECK ("lyDoMa" IN ('TRUNG', 'QUA_HAN', 'CAP_SAI', 'THIEU_TREN_QLVT', 'SAI_THONG_TIN', 'KHAC')),
  CONSTRAINT qlvt_hc_dai_chk CHECK (length(btrim("lyDo")) BETWEEN 5 AND 1000 AND coalesce(length("canCu"), 0) <= 300
    AND coalesce(length("lyDoDong"), 0) <= 1000 AND coalesce(length("soGiay"), 0) <= 100
    AND coalesce(length("bienSo"), 0) <= 100 AND coalesce(length("maLoai"), 0) <= 20
    AND coalesce(length("truong"::text), 0) <= 4000 AND coalesce(length("giay"::text), 0) <= 4000
    AND coalesce(length("gocQlvt"::text), 0) <= 4000),
  -- Hàm trả true/false (không bao giờ NULL — CHECK coi NULL là đạt, Codex VT-08 #9): kiểm cả cấu trúc từng phần tử JSON.
  CONSTRAINT qlvt_hc_hinh_chk CHECK (public.qlvt_hc_hop_le("kieu", "truong", "giay", "gocQlvt", "loaiBanSao")),
  CONSTRAINT qlvt_hc_trangthai_chk CHECK (
    ("trangThai" = 'HIEU_LUC' AND "dongBoi" IS NULL AND "dongLuc" IS NULL AND "lyDoDong" IS NULL)
    OR ("trangThai" = 'DA_DONG' AND "dongBoi" IS NOT NULL AND "dongLuc" IS NOT NULL AND length(btrim("lyDoDong")) >= 3)),
  CONSTRAINT qlvt_hc_phienban_chk CHECK ("phienBan" >= 1)
);
-- Một hiệu chỉnh SUA / LOAI / BO_SUNG còn hiệu lực cho mỗi giấy (muốn đổi thì sửa bản đang có); ghi chú thì nhiều.
CREATE UNIQUE INDEX qlvt_hc_mot_idx ON public.qlvt_hc_giay ("loai", "khoa", "kieu")
  WHERE "trangThai" = 'HIEU_LUC' AND "kieu" <> 'GHI_CHU';
CREATE INDEX qlvt_hc_khoa_idx ON public.qlvt_hc_giay ("loai", "khoa") WHERE "trangThai" = 'HIEU_LUC';

CREATE TABLE public.qlvt_vt08_nhat_ky (
  "id"          bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  "luc"         timestamptz NOT NULL DEFAULT clock_timestamp(),
  "userId"      text        NOT NULL REFERENCES public.users("id") ON DELETE RESTRICT,
  "hanhDong"    text        NOT NULL,
  "doiTuong"    text        NOT NULL,
  "doiTuongId"  bigint      NOT NULL,
  "truoc"       jsonb,
  "sau"         jsonb,
  CONSTRAINT qlvt_vt08_nk_dt_chk CHECK ("doiTuong" IN ('HC', 'BANG')),
  CONSTRAINT qlvt_vt08_nk_hd_chk CHECK ("hanhDong" ~ '^[A-Z_]{2,40}$')
);
CREATE INDEX qlvt_vt08_nk_dt_idx ON public.qlvt_vt08_nhat_ky ("doiTuong", "doiTuongId", "id");

-- ============================================================================
-- Hàm trigger
-- ============================================================================

CREATE FUNCTION public.qlvt_063_phien_ban() RETURNS text LANGUAGE sql IMMUTABLE AS $$ SELECT '063_v2'::text $$;

CREATE FUNCTION public.qlvt_hc_giay_bv() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_nguoi text;
BEGIN
  IF TG_OP = 'TRUNCATE' THEN RAISE EXCEPTION 'Không xoá sạch bảng hiệu chỉnh QLVT'; END IF;
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'Không xoá hiệu chỉnh QLVT (%): đóng hiệu chỉnh thay vì xoá', OLD."id"; END IF;
  IF TG_OP = 'INSERT' THEN
    IF NOT public.qlvt_la_lanh_dao_qlvt(NEW."taoBoi") THEN
      RAISE EXCEPTION 'Chỉ lãnh đạo Phòng QLVT (đang hoạt động) được tạo hiệu chỉnh';
    END IF;
    IF NEW."trangThai" <> 'HIEU_LUC' OR NEW."phienBan" <> 1 OR NEW."suaBoi" IS NOT NULL OR NEW."suaLuc" IS NOT NULL THEN
      RAISE EXCEPTION 'Hiệu chỉnh mới phải ở trạng thái HIEU_LUC, phiên bản 1';
    END IF;
    NEW."taoLuc" := clock_timestamp();
    RETURN NEW;
  END IF;
  -- UPDATE
  IF OLD."trangThai" = 'DA_DONG' THEN RAISE EXCEPTION 'Hiệu chỉnh % đã đóng: không sửa', OLD."id"; END IF;
  IF NEW."id" IS DISTINCT FROM OLD."id" OR NEW."kieu" IS DISTINCT FROM OLD."kieu" OR NEW."loai" IS DISTINCT FROM OLD."loai"
     OR NEW."khoa" IS DISTINCT FROM OLD."khoa" OR NEW."soGiay" IS DISTINCT FROM OLD."soGiay"
     OR NEW."bienSo" IS DISTINCT FROM OLD."bienSo" OR NEW."maLoai" IS DISTINCT FROM OLD."maLoai"
     OR NEW."taoBoi" IS DISTINCT FROM OLD."taoBoi" OR NEW."taoLuc" IS DISTINCT FROM OLD."taoLuc" THEN
    RAISE EXCEPTION 'Không sửa khoá, kiểu, giấy hoặc người tạo của hiệu chỉnh %', OLD."id";
  END IF;
  IF NEW."phienBan" <> OLD."phienBan" + 1 THEN
    RAISE EXCEPTION 'Hiệu chỉnh %: phiên bản phải tăng đúng 1 (người khác vừa sửa?)', OLD."id";
  END IF;
  IF NEW."trangThai" = 'DA_DONG' THEN
    v_nguoi := NEW."dongBoi";
    -- Đóng chỉ được đổi cột đóng + phienBan; mọi nội dung khác giữ nguyên (Codex VT-08 #8).
    IF NEW."suaBoi" IS DISTINCT FROM OLD."suaBoi" OR NEW."suaLuc" IS DISTINCT FROM OLD."suaLuc"
       OR NEW."truong" IS DISTINCT FROM OLD."truong" OR NEW."giay" IS DISTINCT FROM OLD."giay"
       OR NEW."gocQlvt" IS DISTINCT FROM OLD."gocQlvt" OR NEW."loaiBanSao" IS DISTINCT FROM OLD."loaiBanSao"
       OR NEW."lyDoMa" IS DISTINCT FROM OLD."lyDoMa" OR NEW."lyDo" IS DISTINCT FROM OLD."lyDo"
       OR NEW."canCu" IS DISTINCT FROM OLD."canCu" THEN
      RAISE EXCEPTION 'Đóng hiệu chỉnh: không kèm sửa nội dung';
    END IF;
    NEW."dongLuc" := clock_timestamp();
  ELSE
    v_nguoi := NEW."suaBoi";
    IF v_nguoi IS NULL THEN RAISE EXCEPTION 'Sửa hiệu chỉnh phải ghi người sửa'; END IF;
    NEW."suaLuc" := clock_timestamp();
  END IF;
  IF NOT public.qlvt_la_lanh_dao_qlvt(v_nguoi) THEN
    RAISE EXCEPTION 'Chỉ lãnh đạo Phòng QLVT (đang hoạt động) được sửa/đóng hiệu chỉnh';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER qlvt_hc_giay_bv BEFORE INSERT OR UPDATE OR DELETE ON public.qlvt_hc_giay
  FOR EACH ROW EXECUTE FUNCTION public.qlvt_hc_giay_bv();
CREATE TRIGGER qlvt_hc_giay_bv_truncate BEFORE TRUNCATE ON public.qlvt_hc_giay
  FOR EACH STATEMENT EXECUTE FUNCTION public.qlvt_hc_giay_bv();

-- Nhật ký tự động, cùng giao dịch. Ứng dụng có thể gắn tên hành động cụ thể bằng
--   select set_config('qlvt.hanh_dong', 'GIU_CUA_TOI', true)   (chỉ trong giao dịch hiện tại)
CREATE FUNCTION public.qlvt_hc_giay_nk() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_hd text := nullif(current_setting('qlvt.hanh_dong', true), '');
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.qlvt_vt08_nhat_ky ("userId", "hanhDong", "doiTuong", "doiTuongId", "truoc", "sau")
    VALUES (NEW."taoBoi", coalesce(v_hd, 'TAO_' || NEW."kieu"), 'HC', NEW."id", NULL, to_jsonb(NEW));
  ELSE
    INSERT INTO public.qlvt_vt08_nhat_ky ("userId", "hanhDong", "doiTuong", "doiTuongId", "truoc", "sau")
    VALUES (CASE WHEN NEW."trangThai" = 'DA_DONG' THEN NEW."dongBoi" ELSE NEW."suaBoi" END,
            coalesce(v_hd, CASE WHEN NEW."trangThai" = 'DA_DONG' THEN 'DONG' ELSE 'SUA' END),
            'HC', NEW."id", to_jsonb(OLD), to_jsonb(NEW));
  END IF;
  RETURN NULL;
END $$;

CREATE TRIGGER qlvt_hc_giay_nk AFTER INSERT OR UPDATE ON public.qlvt_hc_giay
  FOR EACH ROW EXECUTE FUNCTION public.qlvt_hc_giay_nk();

CREATE FUNCTION public.qlvt_vt08_nhat_ky_bv() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Nhật ký VT-08 chỉ thêm, không sửa/xoá';
END $$;

CREATE TRIGGER qlvt_vt08_nhat_ky_bv BEFORE UPDATE OR DELETE ON public.qlvt_vt08_nhat_ky
  FOR EACH ROW EXECUTE FUNCTION public.qlvt_vt08_nhat_ky_bv();
CREATE TRIGGER qlvt_vt08_nhat_ky_bv_truncate BEFORE TRUNCATE ON public.qlvt_vt08_nhat_ky
  FOR EACH STATEMENT EXECUTE FUNCTION public.qlvt_vt08_nhat_ky_bv();

COMMENT ON TABLE public.qlvt_hc_giay IS 'VT-08a: hiệu chỉnh từng giấy QLVT do lãnh đạo Phòng QLVT lập (sửa trường, loại khỏi thống kê, bổ sung, ghi chú); áp lúc đọc theo khoá nhận diện (migration 063)';
COMMENT ON TABLE public.qlvt_vt08_nhat_ky IS 'VT-08: nhật ký chỉ thêm mọi thay đổi hiệu chỉnh / bảng tổng hợp QLVT (migration 063)';

COMMIT;
