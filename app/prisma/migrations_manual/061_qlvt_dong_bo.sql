-- ============================================================================
-- Migration 061 (NHÁP v5, sau Codex vòng 1–3) — Nhận số liệu TỔNG HỢP QLVT do cán bộ đồng bộ (VT-05).
-- v5 (02/12/2026): thêm kênh PHIEN — tiện ích trình duyệt lập gói, trang HTKT gửi bằng phiên đăng nhập của cán bộ
--   (không token). Kênh TOKEN (Excel VBA) giữ nguyên. Dấu phiên bản 061_v4.
-- Trạng thái: chuyển từ docs/database/nhap sang migrations_manual 02/12/2026 để AutoDeploy áp (pg_dump trước khi áp).
--   Áp khi push main: người dùng duyệt riêng. Đã thử áp / hoàn tác / áp lại trên bản sao ql_htkt_thu051 (SQL 70/70).
-- Thiết kế: docs/qlvt/QLVT_BAO_CAO_TU_DONG_THIET_KE.md §9 "Thiết kế chốt (bản 2)".
-- Hàm kiểm gói: app/lib/qlvt/dong-bo.ts. API: app/app/api/qlvt/dong-bo/route.ts.
-- Hoàn tác: 061_qlvt_dong_bo_rollback.sql (từ chối nếu đã có lần đồng bộ/token, trừ khi SET qlvt.cho_phep_xoa_du_lieu = 'co').
-- Chấp thuận: lãnh đạo phòng/Sở đồng ý đưa số liệu QLVT lên phần mềm Sở (người dùng báo 02/12/2026).
--
-- Chỉ THÊM 9 bảng + hàm trigger; không sửa bảng cũ, không đổi dữ liệu hiện có.
-- Migration MỘT LẦN: bảng qlvt_* đã tồn tại thì từ chối (không "nâng cấp" bản nháp cũ).
-- Bảng truy cập bằng SQL thô (không thêm model Prisma), như 058, 060.
--
-- Phạm vi bản 2: CHỈ SỐ TỔNG HỢP. Không có biển số, tên hộ kinh doanh, người điều hành, CCCD.
-- Đơn vị chi tiết chỉ là doanh nghiệp/HTX có MST; hộ kinh doanh chỉ là số gộp trong qlvt_so_hien_tai.
--
-- Quy tắc CSDL bảo đảm:
--   qlvt_token
--   - chỉ lưu SHA-256 (hex) của token; token dạng đọc được không bao giờ vào CSDL;
--   - hạn dùng tối đa 180 ngày; không xoá; chỉ được (a) thu hồi một lần, có người và lý do,
--     thời điểm tự đặt, (b) ghi lần dùng cuối (tự đặt) khi chưa thu hồi; mọi cột khác bất biến.
--   qlvt_lan_dong_bo (mỗi lần đẩy, kể cả bị từ chối)
--   - số thứ tự do CSDL cấp (identity); syncId do máy khách sinh, duy nhất;
--   - lần OK / CHO_DUYET chỉ được tạo bằng token còn hạn, chưa thu hồi, đúng chủ, tài khoản còn hoạt động và
--     thuộc Phòng QLVT (kiểm lại lúc ghi, khoá dòng user);
--   - dữ liệu con chỉ được chèn khi lần chưa "niêm phong"; niêm phong (daNiemPhong=true) một lần, lúc đó
--     CSDL đối chiếu số dòng từng bảng với số khai và TỔNG từng chỉ tiêu với tổng của phạm vi (manifest);
--     giao dịch kết thúc mà lần chưa niêm phong thì bị huỷ (trigger ràng buộc trì hoãn);
--   - CHO_DUYET chỉ chuyển sang OK hoặc BI_TU_CHOI, có người duyệt KHÁC người đẩy, ghi chú; mọi cột khác bất biến;
--   - không xoá.
--   Dữ liệu con (phạm vi, thống kê ngày, hồ sơ ngày, số hiện tại, số theo đơn vị)
--   - ngày của dòng nằm trong [tuNgay, denNgay] của phạm vi cùng chỉ tiêu; dòng nào cũng phải có phạm vi;
--   - không sửa, không xoá, không xoá sạch bảng (là bằng chứng của lần đồng bộ).
--   qlvt_phien_hien_hanh (con trỏ một dòng) chỉ trỏ tới lần OK đã niêm phong; lùi về ảnh chụp cũ hơn phải có lý do
--     "QUAY_VE: …"; mọi lần đổi ghi vào lịch sử, và lịch sử chỉ được ghi qua trigger của con trỏ.
--   Giới hạn: trigger không chống được chủ bảng hoặc vai trò tắt được trigger (tách quyền CSDL khi triển khai).
--
-- KHÔNG được CSDL bảo đảm (tầng ứng dụng):
--   - số liệu có đúng là của QLVT không (máy chủ không tự kiểm được; giao diện ghi "do cán bộ đồng bộ lúc …");
--   - quyền người duyệt: lãnh đạo phòng QLVT hoặc lãnh đạo Sở (CSDL chỉ chặn tự duyệt);
--   - biến động bất thường so với phiên hiện hành → CHO_DUYET (ngưỡng trong dong-bo.ts, chờ nghiệp vụ duyệt);
--   - danh sách phiên bản VBA/JS/từ điển được chấp nhận; danh sách mã chỉ tiêu;
--   - một MST một tên, một loại trong cùng lần;
--   - giới hạn kích thước gói và tần suất.
--   - thời hạn lưu giữ: CHƯA đặt (câu hỏi cho chủ quản); bảng hiện giữ vô thời hạn.
--
-- Khoá ngoại về users là RESTRICT: không xoá cứng được tài khoản đã có token hoặc lần đồng bộ (dùng khoá mềm).
-- ============================================================================

BEGIN;
SET LOCAL lock_timeout = '5s';

DO $$ BEGIN
  IF to_regclass('public.users') IS NULL THEN
    RAISE EXCEPTION 'Thiếu bảng users';
  END IF;
  IF to_regclass('public.qlvt_token') IS NOT NULL OR to_regclass('public.qlvt_lan_dong_bo') IS NOT NULL
     OR to_regclass('public.qlvt_phien_hien_hanh') IS NOT NULL THEN
    RAISE EXCEPTION 'Đã có bảng qlvt_*: migration 061 chỉ cài mới. Hoàn tác bản cũ trước nếu muốn cài lại';
  END IF;
END $$;

-- 1. Token đồng bộ: riêng từng người, từng máy
CREATE TABLE public.qlvt_token (
  "id"          text        PRIMARY KEY,
  "userId"      text        NOT NULL REFERENCES public.users("id") ON DELETE RESTRICT,
  "thietBi"     text        NOT NULL,
  "tokenHash"   text        NOT NULL UNIQUE,
  "tienTo"      text        NOT NULL,
  "taoLuc"      timestamptz NOT NULL DEFAULT now(),
  "taoBoiId"    text        NOT NULL REFERENCES public.users("id") ON DELETE RESTRICT,
  "hetHan"      timestamptz NOT NULL,
  "thuHoiLuc"   timestamptz,
  "thuHoiBoiId" text        REFERENCES public.users("id") ON DELETE RESTRICT,
  "lyDoThuHoi"  text,
  "lanDungCuoi" timestamptz,
  CONSTRAINT qlvt_token_hash_chk CHECK ("tokenHash" ~ '^[0-9a-f]{64}$'),
  CONSTRAINT qlvt_token_tiento_chk CHECK ("tienTo" ~ '^qvt_[A-Za-z0-9_-]{4}$'),
  CONSTRAINT qlvt_token_thietbi_chk CHECK ("thietBi" ~ '\S' AND length("thietBi") <= 100),
  CONSTRAINT qlvt_token_han_chk CHECK ("hetHan" > "taoLuc" AND "hetHan" <= "taoLuc" + interval '180 days'),
  CONSTRAINT qlvt_token_thuhoi_chk CHECK (("thuHoiLuc" IS NULL) = ("thuHoiBoiId" IS NULL)
                                          AND ("thuHoiLuc" IS NULL) = ("lyDoThuHoi" IS NULL)
                                          AND ("lyDoThuHoi" IS NULL OR "lyDoThuHoi" ~ '\S'))
);
CREATE INDEX qlvt_token_user_idx ON public.qlvt_token ("userId");
CREATE INDEX qlvt_token_taoboi_idx ON public.qlvt_token ("taoBoiId");
CREATE INDEX qlvt_token_thuhoiboi_idx ON public.qlvt_token ("thuHoiBoiId");

-- 2. Mỗi lần đồng bộ (manifest)
CREATE TABLE public.qlvt_lan_dong_bo (
  "id"             bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  "syncId"         uuid        UNIQUE,
  -- Kênh gửi: TOKEN (Excel VBA, có token) hoặc PHIEN (tiện ích trình duyệt + phiên đăng nhập HTKT, không token).
  "kenh"           text        NOT NULL DEFAULT 'TOKEN',
  "tokenId"        text        REFERENCES public.qlvt_token("id") ON DELETE RESTRICT,
  "userId"         text        NOT NULL REFERENCES public.users("id") ON DELETE RESTRICT,
  "goiSha256"      text        NOT NULL,
  "goiBytes"       integer     NOT NULL,
  "phienBanGoi"    text,
  "verVba"         text,
  "verJs"          text,
  "verTuDien"      text,
  "lucBatDauLay"   timestamptz,
  "lucKetThucLay"  timestamptz,
  "lucNhan"        timestamptz NOT NULL DEFAULT now(),
  "trangThai"      text        NOT NULL,
  "lyDo"           text,
  "soDongPhamVi"   integer     NOT NULL DEFAULT 0,
  "soDongThongKe"  integer     NOT NULL DEFAULT 0,
  "soDongHoSo"     integer     NOT NULL DEFAULT 0,
  "soDongHienTai"  integer     NOT NULL DEFAULT 0,
  "soDongDonVi"    integer     NOT NULL DEFAULT 0,
  "daNiemPhong"    boolean     NOT NULL DEFAULT false,
  "duyetBoiId"     text        REFERENCES public.users("id") ON DELETE RESTRICT,
  "duyetLuc"       timestamptz,
  "ghiChuDuyet"    text,
  CONSTRAINT qlvt_lan_trangthai_chk CHECK ("trangThai" IN ('OK', 'CHO_DUYET', 'BI_TU_CHOI')),
  CONSTRAINT qlvt_lan_kenh_chk CHECK ("kenh" IN ('TOKEN', 'PHIEN') AND ("kenh" = 'TOKEN') = ("tokenId" IS NOT NULL)),
  CONSTRAINT qlvt_lan_sha_chk CHECK ("goiSha256" ~ '^[0-9a-f]{64}$'),
  CONSTRAINT qlvt_lan_bytes_chk CHECK ("goiBytes" >= 0),
  CONSTRAINT qlvt_lan_sodong_chk CHECK ("soDongPhamVi" >= 0 AND "soDongThongKe" >= 0 AND "soDongHoSo" >= 0
                                        AND "soDongHienTai" >= 0 AND "soDongDonVi" >= 0),
  -- Lần có dữ liệu phải đủ định danh và phiên bản; lần bị từ chối phải có lý do, không có dữ liệu.
  CONSTRAINT qlvt_lan_du_chk CHECK ("trangThai" = 'BI_TU_CHOI' OR ("syncId" IS NOT NULL AND "phienBanGoi" IS NOT NULL
                                    AND "verVba" IS NOT NULL AND "verJs" IS NOT NULL AND "verTuDien" IS NOT NULL
                                    AND "lucBatDauLay" IS NOT NULL AND "lucKetThucLay" IS NOT NULL
                                    AND "lucBatDauLay" <= "lucKetThucLay" AND "soDongPhamVi" > 0)),
  -- "lyDo" IS NOT NULL bắt buộc: NULL ~ '\S' cho NULL, CHECK coi NULL là đạt (bắt được khi thử 02/12/2026).
  CONSTRAINT qlvt_lan_tuchoi_chk CHECK ("trangThai" <> 'BI_TU_CHOI' OR ("lyDo" IS NOT NULL AND "lyDo" ~ '\S')),
  CONSTRAINT qlvt_lan_duyet_chk CHECK (("duyetBoiId" IS NULL) = ("duyetLuc" IS NULL)
                                       AND ("duyetBoiId" IS NULL) = ("ghiChuDuyet" IS NULL)
                                       AND ("ghiChuDuyet" IS NULL OR "ghiChuDuyet" ~ '\S'))
);
CREATE INDEX qlvt_lan_token_idx ON public.qlvt_lan_dong_bo ("tokenId", "lucNhan");
CREATE INDEX qlvt_lan_user_idx ON public.qlvt_lan_dong_bo ("userId", "lucNhan");
CREATE INDEX qlvt_lan_duyetboi_idx ON public.qlvt_lan_dong_bo ("duyetBoiId");
CREATE INDEX qlvt_lan_lucnhan_idx ON public.qlvt_lan_dong_bo ("lucNhan");

-- 3. Phạm vi từng chỉ tiêu trong một lần (manifest chi tiết: khoảng ngày, tổng máy khách khai)
CREATE TABLE public.qlvt_pham_vi (
  "lanDongBoId"    bigint  NOT NULL REFERENCES public.qlvt_lan_dong_bo("id") ON DELETE RESTRICT,
  "nhom"           text    NOT NULL,
  "ma"             text    NOT NULL,
  "tuNgay"         date    NOT NULL,
  "denNgay"        date    NOT NULL,
  "tong"           integer NOT NULL,
  "tongXong"       integer,
  "soNgayTuongLai" integer NOT NULL DEFAULT 0,
  "soKhongNgay"    integer NOT NULL DEFAULT 0,
  PRIMARY KEY ("lanDongBoId", "nhom", "ma"),
  CONSTRAINT qlvt_pham_vi_nhom_chk CHECK ("nhom" IN ('THONG_KE', 'HO_SO')),
  CONSTRAINT qlvt_pham_vi_ma_chk CHECK ("ma" ~ '^[A-Z][A-Z0-9_]{0,63}$'),
  CONSTRAINT qlvt_pham_vi_ngay_chk CHECK ("tuNgay" <= "denNgay" AND "tuNgay" >= DATE '2015-01-01'),
  CONSTRAINT qlvt_pham_vi_so_chk CHECK ("tong" >= 0 AND "soNgayTuongLai" >= 0 AND "soKhongNgay" >= 0
                                       AND ("tongXong" IS NULL OR "tongXong" >= 0)),
  -- Hồ sơ có hai tổng (nhận theo receiveDate, xong theo finishDate); thống kê cấp chỉ một.
  CONSTRAINT qlvt_pham_vi_xong_chk CHECK (("nhom" = 'HO_SO') = ("tongXong" IS NOT NULL))
);

-- 4. Số cấp theo ngày cấp (mọi hiệu lực), một dòng = một ngày có ít nhất 1 giấy
CREATE TABLE public.qlvt_thong_ke_ngay (
  "lanDongBoId" bigint  NOT NULL,
  "nhom"        text    NOT NULL DEFAULT 'THONG_KE',
  "chiTieu"     text    NOT NULL,
  "ngay"        date    NOT NULL,
  "soCap"       integer NOT NULL,
  PRIMARY KEY ("lanDongBoId", "chiTieu", "ngay"),
  CONSTRAINT qlvt_tkn_nhom_chk CHECK ("nhom" = 'THONG_KE'),
  CONSTRAINT qlvt_tkn_so_chk CHECK ("soCap" > 0),
  CONSTRAINT qlvt_tkn_phamvi_fk FOREIGN KEY ("lanDongBoId", "nhom", "chiTieu")
    REFERENCES public.qlvt_pham_vi ("lanDongBoId", "nhom", "ma") ON DELETE RESTRICT
);

-- 5. Hồ sơ theo ngày và mã thủ tục: nhận (receiveDate), xong (finishDate, dossierStatus = done)
CREATE TABLE public.qlvt_ho_so_ngay (
  "lanDongBoId" bigint  NOT NULL,
  "nhom"        text    NOT NULL DEFAULT 'HO_SO',
  "maThuTuc"    text    NOT NULL,
  "ngay"        date    NOT NULL,
  "nhan"        integer NOT NULL DEFAULT 0,
  "xong"        integer NOT NULL DEFAULT 0,
  PRIMARY KEY ("lanDongBoId", "maThuTuc", "ngay"),
  CONSTRAINT qlvt_hsn_nhom_chk CHECK ("nhom" = 'HO_SO'),
  CONSTRAINT qlvt_hsn_so_chk CHECK ("nhan" >= 0 AND "xong" >= 0 AND "nhan" + "xong" > 0),
  CONSTRAINT qlvt_hsn_phamvi_fk FOREIGN KEY ("lanDongBoId", "nhom", "maThuTuc")
    REFERENCES public.qlvt_pham_vi ("lanDongBoId", "nhom", "ma") ON DELETE RESTRICT
);

-- 6. Số hiện tại theo ảnh chụp lúc đồng bộ (còn hiệu lực, sắp hết hạn, bất nhất, hộ kinh doanh gộp)
CREATE TABLE public.qlvt_so_hien_tai (
  "lanDongBoId" bigint  NOT NULL REFERENCES public.qlvt_lan_dong_bo("id") ON DELETE RESTRICT,
  "chiTieu"     text    NOT NULL,
  "giaTri"      integer NOT NULL,
  PRIMARY KEY ("lanDongBoId", "chiTieu"),
  CONSTRAINT qlvt_sht_ma_chk CHECK ("chiTieu" ~ '^[A-Z][A-Z0-9_]{0,63}$'),
  CONSTRAINT qlvt_sht_so_chk CHECK ("giaTri" >= 0)
);

-- 7. Số theo doanh nghiệp/HTX (có MST) × chỉ tiêu, theo ảnh chụp
CREATE TABLE public.qlvt_so_theo_don_vi (
  "lanDongBoId" bigint  NOT NULL REFERENCES public.qlvt_lan_dong_bo("id") ON DELETE RESTRICT,
  "mst"         text    NOT NULL,
  "tenDonVi"    text    NOT NULL,
  "loaiDonVi"   text    NOT NULL,
  "chiTieu"     text    NOT NULL,
  "giaTri"      integer NOT NULL,
  PRIMARY KEY ("lanDongBoId", "mst", "chiTieu"),
  CONSTRAINT qlvt_stdv_mst_chk CHECK ("mst" ~ '^[0-9]{10}(-[0-9]{3})?$'),
  CONSTRAINT qlvt_stdv_ten_chk CHECK ("tenDonVi" ~ '\S' AND length("tenDonVi") <= 300),
  CONSTRAINT qlvt_stdv_loai_chk CHECK ("loaiDonVi" IN ('DN', 'HTX')),
  CONSTRAINT qlvt_stdv_ma_chk CHECK ("chiTieu" ~ '^[A-Z][A-Z0-9_]{0,63}$'),
  CONSTRAINT qlvt_stdv_so_chk CHECK ("giaTri" > 0)
);
CREATE INDEX qlvt_stdv_mst_idx ON public.qlvt_so_theo_don_vi ("mst");

-- 8. Con trỏ phiên hiện hành (một dòng) và lịch sử đổi con trỏ
CREATE TABLE public.qlvt_phien_hien_hanh (
  "id"           smallint    PRIMARY KEY DEFAULT 1,
  "lanDongBoId"  bigint      NOT NULL REFERENCES public.qlvt_lan_dong_bo("id") ON DELETE RESTRICT,
  "capNhatLuc"   timestamptz NOT NULL DEFAULT now(),
  "capNhatBoiId" text        NOT NULL REFERENCES public.users("id") ON DELETE RESTRICT,
  "lyDo"         text        NOT NULL,
  CONSTRAINT qlvt_phh_mot_dong_chk CHECK ("id" = 1),
  CONSTRAINT qlvt_phh_lydo_chk CHECK ("lyDo" ~ '\S')
);
CREATE INDEX qlvt_phh_lan_idx ON public.qlvt_phien_hien_hanh ("lanDongBoId");
CREATE INDEX qlvt_phh_boi_idx ON public.qlvt_phien_hien_hanh ("capNhatBoiId");

CREATE TABLE public.qlvt_phien_lich_su (
  "id"           bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  "lanDongBoId"  bigint      NOT NULL REFERENCES public.qlvt_lan_dong_bo("id") ON DELETE RESTRICT,
  "lanTruocId"   bigint      REFERENCES public.qlvt_lan_dong_bo("id") ON DELETE RESTRICT,
  "capNhatLuc"   timestamptz NOT NULL,
  "capNhatBoiId" text        NOT NULL REFERENCES public.users("id") ON DELETE RESTRICT,
  "lyDo"         text        NOT NULL
);
CREATE INDEX qlvt_pls_lan_idx ON public.qlvt_phien_lich_su ("lanDongBoId");
CREATE INDEX qlvt_pls_truoc_idx ON public.qlvt_phien_lich_su ("lanTruocId");
CREATE INDEX qlvt_pls_boi_idx ON public.qlvt_phien_lich_su ("capNhatBoiId");

-- ============================================================================
-- Hàm trigger
-- ============================================================================

-- Token: không xoá; chỉ thu hồi một lần hoặc ghi lần dùng.
CREATE FUNCTION public.qlvt_token_bv() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Không xoá token QLVT %: thu hồi bằng cập nhật', OLD."id";
  END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW."thuHoiLuc" IS NOT NULL OR NEW."thuHoiBoiId" IS NOT NULL OR NEW."lyDoThuHoi" IS NOT NULL
       OR NEW."lanDungCuoi" IS NOT NULL THEN
      RAISE EXCEPTION 'Token mới không được mang thông tin thu hồi hoặc lần dùng';
    END IF;
    NEW."taoLuc" := clock_timestamp();
    RETURN NEW;
  END IF;
  IF NEW."id" IS DISTINCT FROM OLD."id" OR NEW."userId" IS DISTINCT FROM OLD."userId"
     OR NEW."thietBi" IS DISTINCT FROM OLD."thietBi" OR NEW."tokenHash" IS DISTINCT FROM OLD."tokenHash"
     OR NEW."tienTo" IS DISTINCT FROM OLD."tienTo" OR NEW."taoLuc" IS DISTINCT FROM OLD."taoLuc"
     OR NEW."taoBoiId" IS DISTINCT FROM OLD."taoBoiId" OR NEW."hetHan" IS DISTINCT FROM OLD."hetHan" THEN
    RAISE EXCEPTION 'Token QLVT: chỉ được thu hồi hoặc ghi lần dùng, không sửa nội dung';
  END IF;
  IF OLD."thuHoiLuc" IS NOT NULL THEN
    RAISE EXCEPTION 'Token QLVT % đã thu hồi: không sửa', OLD."id";
  END IF;
  IF NEW."thuHoiBoiId" IS NOT NULL THEN
    -- Thu hồi: thời điểm do CSDL đặt; không kèm ghi lần dùng.
    NEW."thuHoiLuc" := clock_timestamp();
    NEW."lanDungCuoi" := OLD."lanDungCuoi";
    RETURN NEW;
  END IF;
  IF NEW."thuHoiLuc" IS NOT NULL OR NEW."lyDoThuHoi" IS NOT NULL THEN
    RAISE EXCEPTION 'Thu hồi token phải ghi người thu hồi';
  END IF;
  IF NEW."lanDungCuoi" IS NULL THEN
    RAISE EXCEPTION 'Không xoá mốc lần dùng của token';
  END IF;
  NEW."lanDungCuoi" := clock_timestamp();
  RETURN NEW;
END $$;

CREATE TRIGGER qlvt_token_bv BEFORE INSERT OR UPDATE OR DELETE ON public.qlvt_token
  FOR EACH ROW EXECUTE FUNCTION public.qlvt_token_bv();

-- Đối chiếu dữ liệu con của một lần với số khai (gọi lúc niêm phong).
CREATE FUNCTION public.qlvt_lan_doi_chieu(p_lan bigint) RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  l public.qlvt_lan_dong_bo%ROWTYPE;
  n integer;
  r record;
BEGIN
  SELECT * INTO l FROM public.qlvt_lan_dong_bo WHERE "id" = p_lan;
  SELECT count(*) INTO n FROM public.qlvt_pham_vi WHERE "lanDongBoId" = p_lan;
  IF n <> l."soDongPhamVi" THEN RAISE EXCEPTION 'Lần %: % dòng phạm vi, khai %', p_lan, n, l."soDongPhamVi"; END IF;
  SELECT count(*) INTO n FROM public.qlvt_thong_ke_ngay WHERE "lanDongBoId" = p_lan;
  IF n <> l."soDongThongKe" THEN RAISE EXCEPTION 'Lần %: % dòng thống kê, khai %', p_lan, n, l."soDongThongKe"; END IF;
  SELECT count(*) INTO n FROM public.qlvt_ho_so_ngay WHERE "lanDongBoId" = p_lan;
  IF n <> l."soDongHoSo" THEN RAISE EXCEPTION 'Lần %: % dòng hồ sơ, khai %', p_lan, n, l."soDongHoSo"; END IF;
  SELECT count(*) INTO n FROM public.qlvt_so_hien_tai WHERE "lanDongBoId" = p_lan;
  IF n <> l."soDongHienTai" THEN RAISE EXCEPTION 'Lần %: % dòng số hiện tại, khai %', p_lan, n, l."soDongHienTai"; END IF;
  SELECT count(*) INTO n FROM public.qlvt_so_theo_don_vi WHERE "lanDongBoId" = p_lan;
  IF n <> l."soDongDonVi" THEN RAISE EXCEPTION 'Lần %: % dòng theo đơn vị, khai %', p_lan, n, l."soDongDonVi"; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.qlvt_pham_vi WHERE "lanDongBoId" = p_lan AND "nhom" = 'THONG_KE') THEN
    RAISE EXCEPTION 'Lần %: không có chỉ tiêu thống kê nào', p_lan;
  END IF;
  -- Tổng các ngày phải bằng tổng của phép đếm cùng khoảng (hits.total) máy khách khai.
  FOR r IN
    SELECT p."ma", p."tong", COALESCE(sum(t."soCap"), 0) AS cong
    FROM public.qlvt_pham_vi p
    LEFT JOIN public.qlvt_thong_ke_ngay t ON t."lanDongBoId" = p."lanDongBoId" AND t."chiTieu" = p."ma"
    WHERE p."lanDongBoId" = p_lan AND p."nhom" = 'THONG_KE'
    GROUP BY p."ma", p."tong"
  LOOP
    IF r.cong <> r."tong" THEN
      RAISE EXCEPTION 'Lần %: chỉ tiêu % cộng các ngày = %, tổng khai = %', p_lan, r."ma", r.cong, r."tong";
    END IF;
  END LOOP;
  FOR r IN
    SELECT p."ma", p."tong", p."tongXong", COALESCE(sum(h."nhan"), 0) AS cn, COALESCE(sum(h."xong"), 0) AS cx
    FROM public.qlvt_pham_vi p
    LEFT JOIN public.qlvt_ho_so_ngay h ON h."lanDongBoId" = p."lanDongBoId" AND h."maThuTuc" = p."ma"
    WHERE p."lanDongBoId" = p_lan AND p."nhom" = 'HO_SO'
    GROUP BY p."ma", p."tong", p."tongXong"
  LOOP
    IF r.cn <> r."tong" OR r.cx <> r."tongXong" THEN
      RAISE EXCEPTION 'Lần %: thủ tục % cộng các ngày nhận/xong = %/%, khai %/%', p_lan, r."ma", r.cn, r.cx, r."tong", r."tongXong";
    END IF;
  END LOOP;
END $$;

-- Lần đồng bộ: kiểm lúc tạo, niêm phong một lần, duyệt một lần, không xoá.
CREATE FUNCTION public.qlvt_lan_bv() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  tk public.qlvt_token%ROWTYPE;
  hoat_dong boolean;
  ma_phong text;
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Không xoá lần đồng bộ QLVT % (bằng chứng)', OLD."id";
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW."lucNhan" := clock_timestamp();
    IF NEW."duyetBoiId" IS NOT NULL OR NEW."duyetLuc" IS NOT NULL OR NEW."ghiChuDuyet" IS NOT NULL THEN
      RAISE EXCEPTION 'Lần đồng bộ mới không được mang thông tin duyệt';
    END IF;
    -- Kênh TOKEN: khoá dòng token để thu hồi đồng thời phải chờ (thu hồi xong thì lần sau thấy ngay).
    -- Kênh PHIEN: không có token; người đẩy là tài khoản đang đăng nhập (API kiểm phiên), CSDL kiểm user bên dưới.
    IF NEW."kenh" = 'TOKEN' THEN
      SELECT * INTO tk FROM public.qlvt_token WHERE "id" = NEW."tokenId" FOR SHARE;
      IF NOT FOUND OR tk."userId" IS DISTINCT FROM NEW."userId" THEN
        RAISE EXCEPTION 'Token không thuộc người đẩy';
      END IF;
    ELSIF NEW."kenh" = 'PHIEN' THEN
      IF NEW."tokenId" IS NOT NULL THEN
        RAISE EXCEPTION 'Kênh PHIEN không mang token';
      END IF;
      -- Mọi dòng PHIEN (kể cả bị từ chối) phải của cán bộ đang hoạt động, thuộc trực tiếp Phòng QLVT (Codex K2 #5).
      SELECT u."isActive", tc."ma" INTO hoat_dong, ma_phong
        FROM public.users u LEFT JOIN public.to_chuc tc ON tc."id" = u."toChucId"
       WHERE u."id" = NEW."userId" FOR SHARE OF u;
      IF hoat_dong IS DISTINCT FROM true OR ma_phong IS DISTINCT FROM 'PHONG_QL_VT' THEN
        RAISE EXCEPTION 'Kênh PHIEN: người đẩy không phải cán bộ đang hoạt động của Phòng Quản lý vận tải';
      END IF;
      -- Lần có dữ liệu: phải đang có token còn hiệu lực (quyền đồng bộ do lãnh đạo phòng cấp, thu hồi được) (Codex K2 #1).
      -- Khoá chia sẻ các dòng token để thu hồi đồng thời phải chờ.
      IF NEW."trangThai" <> 'BI_TU_CHOI' THEN
        PERFORM 1 FROM public.qlvt_token
         WHERE "userId" = NEW."userId" AND "thuHoiLuc" IS NULL AND "hetHan" > clock_timestamp() FOR SHARE;
        IF NOT FOUND THEN
          RAISE EXCEPTION 'Kênh PHIEN: người đẩy chưa được cấp quyền đồng bộ (không có token còn hiệu lực)';
        END IF;
      END IF;
    ELSE
      RAISE EXCEPTION 'Kênh gửi không hợp lệ';
    END IF;
    IF NEW."trangThai" = 'BI_TU_CHOI' THEN
      IF NEW."soDongPhamVi" + NEW."soDongThongKe" + NEW."soDongHoSo" + NEW."soDongHienTai" + NEW."soDongDonVi" <> 0 THEN
        RAISE EXCEPTION 'Lần bị từ chối không có dữ liệu';
      END IF;
      NEW."daNiemPhong" := true;
      RETURN NEW;
    END IF;
    IF NEW."kenh" = 'TOKEN' AND (tk."thuHoiLuc" IS NOT NULL OR tk."hetHan" <= clock_timestamp()) THEN
      RAISE EXCEPTION 'Token đã thu hồi hoặc hết hạn';
    END IF;
    -- Khoá dòng user (chặn khoá tài khoản / chuyển phòng chen giữa) rồi kiểm lại ngay lúc ghi (Codex v1 #1).
    SELECT u."isActive", tc."ma" INTO hoat_dong, ma_phong
      FROM public.users u LEFT JOIN public.to_chuc tc ON tc."id" = u."toChucId"
     WHERE u."id" = NEW."userId" FOR SHARE OF u;
    IF hoat_dong IS DISTINCT FROM true THEN
      RAISE EXCEPTION 'Tài khoản người đẩy không còn hoạt động';
    END IF;
    IF ma_phong IS DISTINCT FROM 'PHONG_QL_VT' THEN
      RAISE EXCEPTION 'Người đẩy không thuộc Phòng Quản lý vận tải';
    END IF;
    IF NEW."daNiemPhong" THEN
      RAISE EXCEPTION 'Lần mới phải chèn dữ liệu rồi mới niêm phong';
    END IF;
    RETURN NEW;
  END IF;

  -- UPDATE: các cột nội dung bất biến.
  IF NEW."id" IS DISTINCT FROM OLD."id" OR NEW."syncId" IS DISTINCT FROM OLD."syncId"
     OR NEW."tokenId" IS DISTINCT FROM OLD."tokenId" OR NEW."userId" IS DISTINCT FROM OLD."userId"
     OR NEW."kenh" IS DISTINCT FROM OLD."kenh"
     OR NEW."goiSha256" IS DISTINCT FROM OLD."goiSha256" OR NEW."goiBytes" IS DISTINCT FROM OLD."goiBytes"
     OR NEW."phienBanGoi" IS DISTINCT FROM OLD."phienBanGoi" OR NEW."verVba" IS DISTINCT FROM OLD."verVba"
     OR NEW."verJs" IS DISTINCT FROM OLD."verJs" OR NEW."verTuDien" IS DISTINCT FROM OLD."verTuDien"
     OR NEW."lucBatDauLay" IS DISTINCT FROM OLD."lucBatDauLay" OR NEW."lucKetThucLay" IS DISTINCT FROM OLD."lucKetThucLay"
     OR NEW."lucNhan" IS DISTINCT FROM OLD."lucNhan" OR NEW."lyDo" IS DISTINCT FROM OLD."lyDo"
     OR NEW."soDongPhamVi" IS DISTINCT FROM OLD."soDongPhamVi" OR NEW."soDongThongKe" IS DISTINCT FROM OLD."soDongThongKe"
     OR NEW."soDongHoSo" IS DISTINCT FROM OLD."soDongHoSo" OR NEW."soDongHienTai" IS DISTINCT FROM OLD."soDongHienTai"
     OR NEW."soDongDonVi" IS DISTINCT FROM OLD."soDongDonVi" THEN
    RAISE EXCEPTION 'Lần đồng bộ QLVT %: nội dung bất biến', OLD."id";
  END IF;

  -- (a) Niêm phong: chỉ đổi daNiemPhong false → true, trạng thái giữ nguyên; đối chiếu dữ liệu con.
  IF NOT OLD."daNiemPhong" THEN
    IF NOT NEW."daNiemPhong" OR NEW."trangThai" IS DISTINCT FROM OLD."trangThai"
       OR NEW."duyetBoiId" IS NOT NULL OR NEW."duyetLuc" IS NOT NULL OR NEW."ghiChuDuyet" IS NOT NULL THEN
      RAISE EXCEPTION 'Lần % chưa niêm phong: chỉ được niêm phong', OLD."id";
    END IF;
    PERFORM public.qlvt_lan_doi_chieu(OLD."id");
    RETURN NEW;
  END IF;

  -- (b) Duyệt: CHO_DUYET → OK | BI_TU_CHOI, một lần, người duyệt khác người đẩy.
  IF NOT NEW."daNiemPhong" THEN
    RAISE EXCEPTION 'Không bỏ niêm phong lần %', OLD."id";
  END IF;
  IF OLD."trangThai" <> 'CHO_DUYET' THEN
    RAISE EXCEPTION 'Lần % đã ở trạng thái %: không đổi', OLD."id", OLD."trangThai";
  END IF;
  IF NEW."trangThai" NOT IN ('OK', 'BI_TU_CHOI') OR NEW."duyetBoiId" IS NULL THEN
    RAISE EXCEPTION 'Duyệt lần % phải chọn OK hoặc BI_TU_CHOI và ghi người duyệt', OLD."id";
  END IF;
  IF NEW."duyetBoiId" = OLD."userId" THEN
    RAISE EXCEPTION 'Người đẩy không tự duyệt lần đồng bộ của mình';
  END IF;
  NEW."duyetLuc" := clock_timestamp();
  RETURN NEW;
END $$;

CREATE TRIGGER qlvt_lan_bv BEFORE INSERT OR UPDATE OR DELETE ON public.qlvt_lan_dong_bo
  FOR EACH ROW EXECUTE FUNCTION public.qlvt_lan_bv();

-- Lúc COMMIT, lần mới tạo phải đã niêm phong (không để lại lần dở dang).
CREATE FUNCTION public.qlvt_lan_phai_niem_phong() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.qlvt_lan_dong_bo WHERE "id" = NEW."id" AND "daNiemPhong") THEN
    RAISE EXCEPTION 'Lần đồng bộ % chưa niêm phong khi kết thúc giao dịch', NEW."id";
  END IF;
  RETURN NULL;
END $$;

CREATE CONSTRAINT TRIGGER qlvt_lan_phai_niem_phong AFTER INSERT ON public.qlvt_lan_dong_bo
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.qlvt_lan_phai_niem_phong();

-- Dữ liệu con: chỉ chèn vào lần chưa niêm phong, không phải lần bị từ chối; ngày trong phạm vi.
CREATE FUNCTION public.qlvt_du_lieu_chen() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  l record;
  pv record;
  v_ma text;
BEGIN
  SELECT "trangThai", "daNiemPhong" INTO l FROM public.qlvt_lan_dong_bo WHERE "id" = NEW."lanDongBoId";
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Không có lần đồng bộ %', NEW."lanDongBoId";
  END IF;
  IF l."daNiemPhong" OR l."trangThai" = 'BI_TU_CHOI' THEN
    RAISE EXCEPTION 'Lần đồng bộ % đã niêm phong hoặc bị từ chối: không thêm dữ liệu', NEW."lanDongBoId";
  END IF;
  IF TG_TABLE_NAME IN ('qlvt_thong_ke_ngay', 'qlvt_ho_so_ngay') THEN
    -- Tách hai nhánh: bản ghi NEW của bảng này không có cột của bảng kia.
    IF TG_TABLE_NAME = 'qlvt_thong_ke_ngay' THEN
      v_ma := NEW."chiTieu";
    ELSE
      v_ma := NEW."maThuTuc";
    END IF;
    SELECT "tuNgay", "denNgay" INTO pv FROM public.qlvt_pham_vi
     WHERE "lanDongBoId" = NEW."lanDongBoId" AND "nhom" = NEW."nhom" AND "ma" = v_ma;
    IF FOUND AND (NEW."ngay" < pv."tuNgay" OR NEW."ngay" > pv."denNgay") THEN
      RAISE EXCEPTION 'Ngày % của % nằm ngoài phạm vi % – %', NEW."ngay", v_ma, pv."tuNgay", pv."denNgay";
    END IF;
  END IF;
  RETURN NEW;
END $$;

-- Dữ liệu con, lịch sử con trỏ: bất biến.
CREATE FUNCTION public.qlvt_bat_bien() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Bảng % là bằng chứng đồng bộ: không sửa, không xoá', TG_TABLE_NAME;
END $$;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['qlvt_pham_vi', 'qlvt_thong_ke_ngay', 'qlvt_ho_so_ngay', 'qlvt_so_hien_tai', 'qlvt_so_theo_don_vi'] LOOP
    EXECUTE format('CREATE TRIGGER %I BEFORE INSERT ON public.%I FOR EACH ROW EXECUTE FUNCTION public.qlvt_du_lieu_chen()', t || '_chen', t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['qlvt_pham_vi', 'qlvt_thong_ke_ngay', 'qlvt_ho_so_ngay', 'qlvt_so_hien_tai', 'qlvt_so_theo_don_vi',
                           'qlvt_phien_lich_su', 'qlvt_lan_dong_bo', 'qlvt_token', 'qlvt_phien_hien_hanh'] LOOP
    IF t NOT IN ('qlvt_lan_dong_bo', 'qlvt_token', 'qlvt_phien_hien_hanh') THEN
      EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.qlvt_bat_bien()', t || '_bat_bien', t);
    END IF;
    -- Chặn xoá sạch bảng bằng lệnh một câu (không qua trigger dòng).
    EXECUTE format('CREATE TRIGGER %I BEFORE TRUNCATE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION public.qlvt_bat_bien()', t || '_khong_xoa_sach', t);
  END LOOP;
END $$;

-- Con trỏ phiên hiện hành: chỉ trỏ tới lần OK đã niêm phong; không xoá; ghi lịch sử.
CREATE FUNCTION public.qlvt_phien_bv() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  l record;
  moi_luc timestamptz;
  cu_luc timestamptz;
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Không xoá con trỏ phiên hiện hành QLVT';
  END IF;
  SELECT "trangThai", "daNiemPhong" INTO l FROM public.qlvt_lan_dong_bo WHERE "id" = NEW."lanDongBoId" FOR SHARE;
  IF NOT FOUND OR l."trangThai" <> 'OK' OR NOT l."daNiemPhong" THEN
    RAISE EXCEPTION 'Phiên hiện hành chỉ trỏ tới lần đồng bộ OK đã niêm phong';
  END IF;
  -- Không lùi về ảnh chụp cũ hơn trừ khi là thao tác "quay về" có lý do (Codex v1 #9: duyệt lần tồn đọng).
  IF TG_OP = 'UPDATE' AND NEW."lanDongBoId" <> OLD."lanDongBoId" THEN
    SELECT "lucKetThucLay" INTO moi_luc FROM public.qlvt_lan_dong_bo WHERE "id" = NEW."lanDongBoId";
    SELECT "lucKetThucLay" INTO cu_luc FROM public.qlvt_lan_dong_bo WHERE "id" = OLD."lanDongBoId";
    IF moi_luc <= cu_luc AND NEW."lyDo" !~ '^QUAY_VE: *\S' THEN
      RAISE EXCEPTION 'Lần % không mới hơn phiên hiện hành: chỉ trỏ về bằng lý do "QUAY_VE: …"', NEW."lanDongBoId";
    END IF;
  END IF;
  NEW."capNhatLuc" := clock_timestamp();
  RETURN NEW;
END $$;

CREATE TRIGGER qlvt_phien_bv BEFORE INSERT OR UPDATE OR DELETE ON public.qlvt_phien_hien_hanh
  FOR EACH ROW EXECUTE FUNCTION public.qlvt_phien_bv();

CREATE FUNCTION public.qlvt_phien_ghi_lich_su() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO public.qlvt_phien_lich_su ("lanDongBoId", "lanTruocId", "capNhatLuc", "capNhatBoiId", "lyDo")
  VALUES (NEW."lanDongBoId", CASE WHEN TG_OP = 'UPDATE' THEN OLD."lanDongBoId" END, NEW."capNhatLuc",
          NEW."capNhatBoiId", NEW."lyDo");
  RETURN NULL;
END $$;

CREATE TRIGGER qlvt_phien_ghi_lich_su AFTER INSERT OR UPDATE ON public.qlvt_phien_hien_hanh
  FOR EACH ROW EXECUTE FUNCTION public.qlvt_phien_ghi_lich_su();

-- Lịch sử con trỏ chỉ được ghi bởi trigger của con trỏ, đúng giá trị con trỏ vừa đặt (Codex v1 #8).
-- Giới hạn: không chống được chủ bảng hoặc vai trò tắt được trigger; tách quyền CSDL là việc khi triển khai.
CREATE FUNCTION public.qlvt_lich_su_chi_qua_trigger() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF pg_trigger_depth() < 2 OR NOT EXISTS (
       SELECT 1 FROM public.qlvt_phien_hien_hanh p
        WHERE p."id" = 1 AND p."lanDongBoId" = NEW."lanDongBoId" AND p."capNhatLuc" = NEW."capNhatLuc"
          AND p."capNhatBoiId" = NEW."capNhatBoiId" AND p."lyDo" = NEW."lyDo") THEN
    RAISE EXCEPTION 'Lịch sử phiên hiện hành chỉ được ghi khi đổi con trỏ';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER qlvt_lich_su_chi_qua_trigger BEFORE INSERT ON public.qlvt_phien_lich_su
  FOR EACH ROW EXECUTE FUNCTION public.qlvt_lich_su_chi_qua_trigger();

-- Dấu phiên bản migration: API kiểm đúng giá trị này, cài dở hoặc phiên bản khác thì trả 503 (Codex v2 #13).
CREATE FUNCTION public.qlvt_061_phien_ban() RETURNS text LANGUAGE sql IMMUTABLE AS $$ SELECT '061_v4'::text $$;

-- Thời điểm → chuỗi ISO-8601 UTC do PostgreSQL tự định dạng. Đọc timestamptz qua $queryRaw của Prisma (adapter pg)
-- trên máy +07 trả Date lệch 7 giờ (xem app/lib/ai-content/kho.ts); API và trang VT-05 chỉ đọc thời điểm qua hàm này.
CREATE FUNCTION public.qlvt_iso(t timestamptz) RETURNS text LANGUAGE sql IMMUTABLE STRICT AS
$$ SELECT to_char(t AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') $$;

COMMIT;
