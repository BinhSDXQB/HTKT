-- ============================================================================
-- Migration 067 (NHÁP v2, 09/12/2026) — BẾN XE do Phòng QLVT quản lý (QV-10, đợt đầu).
-- NHÁP: chưa áp CSDL thật. Nghiên cứu + thiết kế: docs/qlvt/QV10_NGHIEN_CUU_5_TRANG_KHUNG.md (§4–§6),
--   docs/qlvt/QV10_THIET_KE_BEN_XE.md. Hoàn tác: 067_qlvt_ben_xe_rollback.NHAP.sql.
-- Không phụ thuộc 061–066 (bảng QLVT đồng bộ); chỉ cần users, to_chuc, administrative_units. Không cần extension.
--
-- Phạm vi đợt đầu (người dùng chốt 09/12/2026, DECISIONS): danh mục bến + QĐ + biên bản kiểm tra (tiêu chí QCVN 45:2024)
--   + cam kết có hạn + báo cáo tháng (phòng nhập từ PDF). KHÔNG làm luồng hồ sơ (thủ tục xử lý cả trên Cổng DVC tỉnh và giấy).
--   QLVT sở hữu dữ liệu; trang QLKCHT chỉ đọc (tầng ứng dụng).
--
-- Nguyên tắc:
--   - Không lưu cờ trạng thái bến: tình trạng SUY RA từ QĐ (hàm qlvt_bx_tinh_trang). Bến không có QĐ trong hệ thống =
--     CHUA_CO_DU_LIEU_QD, KHÔNG phải "chưa công bố". Không đủ căn cứ → CAN_XEM / XUNG_DOT, không tự kết luận.
--   - Tên trung tâm trực thuộc Sở suy ra từ to_chuc qua khoá ngoại (đổi tên không tạo đơn vị mới; người dùng xác nhận
--     09/12/2026 Trung tâm phía Bắc = Trung tâm Quảng Bình đổi tên). Tên/địa chỉ NGUYÊN VĂN trên từng QĐ lưu ở QĐ.
--   - Mã bến, đơn vị khai thác: lịch sử theo khoảng ngày (ngày kết thúc TÍNH VÀO khoảng), không chồng nhau, không ghi đè.
--   - Cột định danh (bến của QĐ, loại bến, chủ thể/kỳ/phiên bản báo cáo...) KHÔNG sửa được sau khi chèn: nhập sai thì đánh
--     dấu huỷ rồi nhập lại (v2, Codex 067 #7).
--   - daHuy = NHẬP SAI (không có giá trị pháp lý). Văn bản huỷ bỏ một QĐ là một QĐ kiểu HUY_BO (v2, Codex #4).
--   - Không xoá cứng: DELETE/TRUNCATE bị trigger chặn, trừ phiên đặt qlvt.cho_phep_xoa_du_lieu = 'co'.
--   - Mọi chèn/sửa ở bảng nhập tay ghi nhật ký qlvt_bx_nhat_ky (bản cũ + bản mới) (v2, Codex #17).
--   - Danh mục tiêu chí, chỉ tiêu báo cáo, mốc chuyển tiếp có PHIÊN BẢN văn bản; không sửa; văn bản mới = phiên bản mới.
--   - Dữ liệu cá nhân: KHÔNG có cột họ tên người ký, thành viên đoàn, số điện thoại cá nhân. Tệp gốc chỉ là đường dẫn; phục vụ
--     tệp phải qua API kiểm quyền (Phòng QLVT + lãnh đạo), không để ở thư mục tĩnh (tầng ứng dụng, chưa làm).
--
-- GIỚI HẠN đã biết: ứng dụng nối CSDL bằng vai trò postgres (superuser) → trigger và cờ phiên chỉ chặn LỖI LẬP TRÌNH,
--   không phải ranh giới quyền (người có quyền SQL đặt được cờ). Tách vai trò ứng dụng ít quyền là việc riêng toàn hệ thống.
-- ============================================================================

BEGIN;
SET LOCAL lock_timeout = '5s';

DO $$
BEGIN
  IF to_regclass('public.qlvt_bx_ben') IS NOT NULL THEN
    RAISE EXCEPTION '067 đã cài (có bảng qlvt_bx_ben)';
  END IF;
  IF to_regclass('public.users') IS NULL OR to_regclass('public.to_chuc') IS NULL
     OR to_regclass('public.administrative_units') IS NULL THEN
    RAISE EXCEPTION '067 cần bảng users, to_chuc, administrative_units';
  END IF;
END $$;

-- Hàm dùng chung: chặn sửa cột định danh (tên cột truyền qua TG_ARGV).
CREATE FUNCTION public.qlvt_bx_bat_bien() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE col text;
BEGIN
  FOREACH col IN ARRAY TG_ARGV LOOP
    IF to_jsonb(OLD) -> col IS DISTINCT FROM to_jsonb(NEW) -> col THEN
      RAISE EXCEPTION 'Không sửa cột % của %: đánh dấu huỷ rồi nhập bản mới', col, TG_TABLE_NAME;
    END IF;
  END LOOP;
  RETURN NEW;
END $$;

-- ---------------------------------------------------------------------------
-- 1. Chủ thể khai thác bến: trung tâm trực thuộc Sở (FK to_chuc) HOẶC doanh nghiệp/HTX ngoài (tên + MST).
--    Việc chỉ chọn trung tâm bến xe (không chọn phòng ban) do tầng ứng dụng giới hạn (Codex #12, chưa ép ở CSDL).
-- ---------------------------------------------------------------------------
CREATE TABLE public.qlvt_bx_chu_the (
  "id"        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  "toChucId"  text REFERENCES public.to_chuc("id") ON DELETE RESTRICT,
  "ten"       text,
  "mst"       text,
  "taoBoi"    text NOT NULL REFERENCES public.users("id") ON DELETE RESTRICT,
  "taoLuc"    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT qlvt_bxct_loai_chk CHECK (
    ("toChucId" IS NOT NULL AND "ten" IS NULL AND "mst" IS NULL)
    OR ("toChucId" IS NULL AND "ten" IS NOT NULL AND length(btrim("ten")) BETWEEN 2 AND 300)),
  CONSTRAINT qlvt_bxct_mst_chk CHECK ("mst" IS NULL OR "mst" ~ '^[0-9]{10}(-[0-9]{3})?$')
);
CREATE UNIQUE INDEX qlvt_bxct_tochuc_uq ON public.qlvt_bx_chu_the ("toChucId") WHERE "toChucId" IS NOT NULL;
CREATE UNIQUE INDEX qlvt_bxct_mst_uq ON public.qlvt_bx_chu_the ("mst") WHERE "mst" IS NOT NULL;
CREATE TRIGGER qlvt_bx_chu_the_bb_trg BEFORE UPDATE ON public.qlvt_bx_chu_the
  FOR EACH ROW EXECUTE FUNCTION public.qlvt_bx_bat_bien('toChucId');

-- ---------------------------------------------------------------------------
-- 2. Bến xe. Không có cột trạng thái, không có cột mã (mã ở bảng lịch sử). Loại bến không sửa được.
-- ---------------------------------------------------------------------------
CREATE TABLE public.qlvt_bx_ben (
  "id"          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  "loaiBen"     text NOT NULL,
  "ten"         text NOT NULL,
  "diaChiGoc"   text,
  "xaId"        text REFERENCES public.administrative_units("id") ON DELETE RESTRICT,
  "ghiChu"      text,
  "daHuy"       boolean NOT NULL DEFAULT false,
  "lyDoHuy"     text,
  "taoBoi"      text NOT NULL REFERENCES public.users("id") ON DELETE RESTRICT,
  "taoLuc"      timestamptz NOT NULL DEFAULT now(),
  "suaBoi"      text REFERENCES public.users("id") ON DELETE RESTRICT,
  "suaLuc"      timestamptz,
  CONSTRAINT qlvt_bxb_loai_chk CHECK ("loaiBen" IN ('KHACH', 'HANG')),
  CONSTRAINT qlvt_bxb_ten_chk CHECK (length(btrim("ten")) BETWEEN 2 AND 200),
  CONSTRAINT qlvt_bxb_huy_chk CHECK ("daHuy" = ("lyDoHuy" IS NOT NULL AND length(btrim("lyDoHuy")) > 0)),
  CONSTRAINT qlvt_bxb_id_loai_uq UNIQUE ("id", "loaiBen")
);
CREATE INDEX qlvt_bxb_xa_idx ON public.qlvt_bx_ben ("xaId");
CREATE TRIGGER qlvt_bx_ben_bb_trg BEFORE UPDATE ON public.qlvt_bx_ben
  FOR EACH ROW EXECUTE FUNCTION public.qlvt_bx_bat_bien('loaiBen');

-- Mã bến theo thời gian. FK tổng hợp (benId, loaiBen) bảo đảm loại khớp bến (v2, Codex #7).
CREATE TABLE public.qlvt_bx_ma (
  "id"       bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  "benId"    bigint NOT NULL,
  "loaiBen"  text NOT NULL,
  "ma"       text NOT NULL,
  "tuNgay"   date NOT NULL,
  "denNgay"  date,
  "nguon"    text NOT NULL,
  "daHuy"    boolean NOT NULL DEFAULT false,
  "lyDoHuy"  text,
  "taoBoi"   text NOT NULL REFERENCES public.users("id") ON DELETE RESTRICT,
  "taoLuc"   timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY ("benId", "loaiBen") REFERENCES public.qlvt_bx_ben ("id", "loaiBen") ON DELETE RESTRICT,
  CONSTRAINT qlvt_bxm_ma_chk CHECK ("ma" ~ '^[0-9A-Za-z.\-]{1,20}$'),
  CONSTRAINT qlvt_bxm_ngay_chk CHECK ("denNgay" IS NULL OR "denNgay" >= "tuNgay"),
  CONSTRAINT qlvt_bxm_huy_chk CHECK ("daHuy" = ("lyDoHuy" IS NOT NULL AND length(btrim("lyDoHuy")) > 0))
);
CREATE INDEX qlvt_bxm_ben_idx ON public.qlvt_bx_ma ("benId");
CREATE INDEX qlvt_bxm_ma_idx ON public.qlvt_bx_ma ("loaiBen", "ma");

-- Đơn vị khai thác theo thời gian.
CREATE TABLE public.qlvt_bx_khai_thac (
  "id"        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  "benId"     bigint NOT NULL REFERENCES public.qlvt_bx_ben("id") ON DELETE RESTRICT,
  "chuTheId"  bigint NOT NULL REFERENCES public.qlvt_bx_chu_the("id") ON DELETE RESTRICT,
  "tuNgay"    date NOT NULL,
  "denNgay"   date,
  "nguon"     text NOT NULL,
  "daHuy"     boolean NOT NULL DEFAULT false,
  "lyDoHuy"   text,
  "taoBoi"    text NOT NULL REFERENCES public.users("id") ON DELETE RESTRICT,
  "taoLuc"    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT qlvt_bxk_ngay_chk CHECK ("denNgay" IS NULL OR "denNgay" >= "tuNgay"),
  CONSTRAINT qlvt_bxk_huy_chk CHECK ("daHuy" = ("lyDoHuy" IS NOT NULL AND length(btrim("lyDoHuy")) > 0))
);
CREATE INDEX qlvt_bxk_ben_idx ON public.qlvt_bx_khai_thac ("benId");
CREATE INDEX qlvt_bxk_chuthe_idx ON public.qlvt_bx_khai_thac ("chuTheId");

-- Không chồng khoảng (kể cả khoảng đã đóng) — thay exclusion constraint để khỏi cần extension btree_gist (v2, Codex #8).
-- Khoá dòng bến FOR UPDATE (và khoá tư vấn theo mã) để hai giao dịch song song không cùng lọt kiểm tra.
CREATE FUNCTION public.qlvt_bx_khoang_bv() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE r daterange;
BEGIN
  IF NEW."daHuy" THEN RETURN NEW; END IF;
  r := daterange(NEW."tuNgay", NEW."denNgay", '[]');
  PERFORM 1 FROM public.qlvt_bx_ben WHERE "id" = NEW."benId" FOR UPDATE;
  IF TG_TABLE_NAME = 'qlvt_bx_ma' THEN
    PERFORM pg_advisory_xact_lock(hashtext('qlvt_bx_ma|' || NEW."loaiBen" || '|' || NEW."ma"));
    IF EXISTS (SELECT 1 FROM public.qlvt_bx_ma m WHERE m."benId" = NEW."benId" AND m."id" <> NEW."id" AND NOT m."daHuy"
               AND daterange(m."tuNgay", m."denNgay", '[]') && r) THEN
      RAISE EXCEPTION 'Bến % đã có mã khác trong khoảng ngày này', NEW."benId";
    END IF;
    IF EXISTS (SELECT 1 FROM public.qlvt_bx_ma m WHERE m."loaiBen" = NEW."loaiBen" AND m."ma" = NEW."ma"
               AND m."benId" <> NEW."benId" AND NOT m."daHuy" AND daterange(m."tuNgay", m."denNgay", '[]') && r) THEN
      RAISE EXCEPTION 'Mã % đã thuộc bến khác trong khoảng ngày này', NEW."ma";
    END IF;
  ELSE
    IF EXISTS (SELECT 1 FROM public.qlvt_bx_khai_thac k WHERE k."benId" = NEW."benId" AND k."id" <> NEW."id" AND NOT k."daHuy"
               AND daterange(k."tuNgay", k."denNgay", '[]') && r) THEN
      RAISE EXCEPTION 'Bến % đã có đơn vị khai thác khác trong khoảng ngày này', NEW."benId";
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER qlvt_bx_ma_khoang_trg BEFORE INSERT OR UPDATE ON public.qlvt_bx_ma
  FOR EACH ROW EXECUTE FUNCTION public.qlvt_bx_khoang_bv();
CREATE TRIGGER qlvt_bx_kt_khoang_trg BEFORE INSERT OR UPDATE ON public.qlvt_bx_khai_thac
  FOR EACH ROW EXECUTE FUNCTION public.qlvt_bx_khoang_bv();
CREATE TRIGGER qlvt_bx_ma_bb_trg BEFORE UPDATE ON public.qlvt_bx_ma
  FOR EACH ROW EXECUTE FUNCTION public.qlvt_bx_bat_bien('benId', 'loaiBen');
CREATE TRIGGER qlvt_bx_kt_bb_trg BEFORE UPDATE ON public.qlvt_bx_khai_thac
  FOR EACH ROW EXECUTE FUNCTION public.qlvt_bx_bat_bien('benId', 'chuTheId');

-- ---------------------------------------------------------------------------
-- 3. Quyết định / văn bản.
--   CONG_BO, CONG_BO_LAI, TAM_NGUNG, CHAM_DUT: QĐ của Sở (bến xe khách, TT 36 Đ37 k4a, Đ38).
--   HUY_BO: văn bản huỷ bỏ một QĐ (bắt buộc trỏ thayTheQdId); tình trạng sau đó = CAN_XEM (hệ quả pháp lý do người xem).
--   TIEP_NHAN_BXH: Sở tiếp nhận văn bản TỰ công bố của đơn vị kinh doanh bến xe hàng (TT 36 Đ39 k2, Đ40):
--     ngayKy = ngày văn bản của đơn vị, ngayHieuLuc = ngày bắt đầu khai thác ghi trên văn bản, ngayTiepNhan = ngày Sở nhận,
--     ngayDangWeb = ngày Sở đăng danh mục (v2, Codex #14).
--   Ngày cho nghĩa vụ 90 ngày (Đ37 k4a): ngayHieuLuc của TAM_NGUNG/CHAM_DUT = ngày bắt đầu ngừng; ngày công bố = ngayDangWeb
--     (ngày đăng trang Sở) và ngayGuiCuc. Cảnh báo "dưới 90 ngày / thiếu ngày đăng, ngày gửi Cục" ở tầng ứng dụng, KHÔNG chặn
--     nhập văn bản lịch sử (Codex #13).
-- ---------------------------------------------------------------------------
CREATE TABLE public.qlvt_bx_qd (
  "id"               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  "benId"            bigint NOT NULL REFERENCES public.qlvt_bx_ben("id") ON DELETE RESTRICT,
  "kieu"             text NOT NULL,
  "coQuanBanHanh"    text NOT NULL,
  "soQd"             text NOT NULL,
  "ngayKy"           date NOT NULL,
  "ngayHieuLuc"      date NOT NULL,
  "ngayHetHieuLuc"   date,
  "canCuHetHieuLuc"  text,
  "chuTheId"         bigint REFERENCES public.qlvt_bx_chu_the("id") ON DELETE RESTRICT,
  "tenDonViTrongQd"  text,
  "diaChiTrongQd"    text,
  "maBenTrongQd"     text,
  "loaiBenQuyChuan"  smallint,
  "dienTichTong"     numeric(12,1),
  "dtBaiDoCho"       numeric(12,1),
  "dtBaiDoKhac"      numeric(12,1),
  "dtPhongCho"       numeric(12,1),
  "thayTheQdId"      bigint REFERENCES public.qlvt_bx_qd("id") ON DELETE RESTRICT,
  "kenhTiepNhan"     text,
  "maHoSoDvc"        text,
  "ngayTiepNhan"     date,
  "ngayGuiCuc"       date,
  "ngayDangWeb"      date,
  "tepGoc"           text,
  "ghiChu"           text,
  "daHuy"            boolean NOT NULL DEFAULT false,
  "lyDoHuy"          text,
  "taoBoi"           text NOT NULL REFERENCES public.users("id") ON DELETE RESTRICT,
  "taoLuc"           timestamptz NOT NULL DEFAULT now(),
  "suaBoi"           text REFERENCES public.users("id") ON DELETE RESTRICT,
  "suaLuc"           timestamptz,
  CONSTRAINT qlvt_bxq_kieu_chk CHECK ("kieu" IN ('CONG_BO', 'CONG_BO_LAI', 'TAM_NGUNG', 'CHAM_DUT', 'HUY_BO', 'TIEP_NHAN_BXH')),
  CONSTRAINT qlvt_bxq_so_chk CHECK (length(btrim("soQd")) BETWEEN 1 AND 60),
  CONSTRAINT qlvt_bxq_cq_chk CHECK (length(btrim("coQuanBanHanh")) BETWEEN 2 AND 200),
  CONSTRAINT qlvt_bxq_ngay_chk CHECK ("ngayKy" BETWEEN DATE '1990-01-01' AND DATE '2100-12-31'
    AND "ngayHieuLuc" >= "ngayKy"
    AND ("ngayHetHieuLuc" IS NULL OR "ngayHetHieuLuc" > "ngayHieuLuc")),
  -- Luật: QĐ công bố không thời hạn (TT 36 Đ38 k3c). Thực tế có QĐ ghi ngày hết (mẫu Thanh Hóa) → cho phép nhưng phải ghi căn cứ.
  CONSTRAINT qlvt_bxq_het_chk CHECK ("ngayHetHieuLuc" IS NULL OR length(btrim(coalesce("canCuHetHieuLuc", ''))) > 0),
  CONSTRAINT qlvt_bxq_loai_chk CHECK ("loaiBenQuyChuan" IS NULL OR "loaiBenQuyChuan" BETWEEN 1 AND 6),
  CONSTRAINT qlvt_bxq_cb_chk CHECK ("kieu" NOT IN ('CONG_BO', 'CONG_BO_LAI', 'TIEP_NHAN_BXH')
    OR ("loaiBenQuyChuan" IS NOT NULL AND "chuTheId" IS NOT NULL)),
  CONSTRAINT qlvt_bxq_huybo_chk CHECK ("kieu" <> 'HUY_BO' OR "thayTheQdId" IS NOT NULL),
  CONSTRAINT qlvt_bxq_dt_chk CHECK (coalesce("dienTichTong", 0) >= 0 AND coalesce("dtBaiDoCho", 0) >= 0
    AND coalesce("dtBaiDoKhac", 0) >= 0 AND coalesce("dtPhongCho", 0) >= 0),
  CONSTRAINT qlvt_bxq_kenh_chk CHECK ("kenhTiepNhan" IS NULL OR "kenhTiepNhan" IN ('DVC', 'GIAY', 'BUU_CHINH', 'KHAC')),
  CONSTRAINT qlvt_bxq_huy_chk CHECK ("daHuy" = ("lyDoHuy" IS NOT NULL AND length(btrim("lyDoHuy")) > 0)),
  CONSTRAINT qlvt_bxq_id_ben_uq UNIQUE ("id", "benId")
);
CREATE UNIQUE INDEX qlvt_bxq_trung_uq ON public.qlvt_bx_qd (lower(btrim("coQuanBanHanh")), lower(btrim("soQd")), "ngayKy")
  WHERE NOT "daHuy";
CREATE INDEX qlvt_bxq_ben_idx ON public.qlvt_bx_qd ("benId", "ngayHieuLuc");
CREATE INDEX qlvt_bxq_tt_idx ON public.qlvt_bx_qd ("thayTheQdId");
CREATE INDEX qlvt_bxq_chuthe_idx ON public.qlvt_bx_qd ("chuTheId");

-- Kiểu đúng loại bến; QĐ bị thay phải CÙNG BẾN, nhập TRƯỚC (id nhỏ hơn → không thể tạo vòng) và hiệu lực không muộn hơn
-- (v2, Codex #3). Đổi ngayHieuLuc không được phá thứ tự với QĐ thay nó.
CREATE FUNCTION public.qlvt_bx_qd_bv() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE v_loai text;
BEGIN
  SELECT "loaiBen" INTO v_loai FROM public.qlvt_bx_ben WHERE "id" = NEW."benId";
  IF NEW."kieu" = 'TIEP_NHAN_BXH' AND v_loai <> 'HANG' THEN
    RAISE EXCEPTION 'TIEP_NHAN_BXH chỉ dùng cho bến xe hàng';
  END IF;
  IF NEW."kieu" <> 'TIEP_NHAN_BXH' AND v_loai <> 'KHACH' THEN
    RAISE EXCEPTION 'QĐ % của Sở chỉ dùng cho bến xe khách; bến xe hàng dùng TIEP_NHAN_BXH', NEW."kieu";
  END IF;
  IF NEW."thayTheQdId" IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM public.qlvt_bx_qd q WHERE q."id" = NEW."thayTheQdId" AND q."benId" = NEW."benId"
         AND q."id" < NEW."id" AND q."ngayHieuLuc" <= NEW."ngayHieuLuc") THEN
    RAISE EXCEPTION 'QĐ bị thay thế phải cùng bến, nhập trước, và có hiệu lực không muộn hơn QĐ thay nó';
  END IF;
  IF TG_OP = 'UPDATE' AND NEW."ngayHieuLuc" IS DISTINCT FROM OLD."ngayHieuLuc" AND EXISTS (
       SELECT 1 FROM public.qlvt_bx_qd t WHERE t."thayTheQdId" = NEW."id" AND t."ngayHieuLuc" < NEW."ngayHieuLuc") THEN
    RAISE EXCEPTION 'Ngày hiệu lực mới muộn hơn QĐ đã thay thế QĐ này';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER qlvt_bx_qd_trg BEFORE INSERT OR UPDATE ON public.qlvt_bx_qd
  FOR EACH ROW EXECUTE FUNCTION public.qlvt_bx_qd_bv();
CREATE TRIGGER qlvt_bx_qd_bb_trg BEFORE UPDATE ON public.qlvt_bx_qd
  FOR EACH ROW EXECUTE FUNCTION public.qlvt_bx_bat_bien('benId', 'kieu', 'thayTheQdId');

-- ---------------------------------------------------------------------------
-- 4. Danh mục theo văn bản: tiêu chí QCVN 45:2024 (17), mốc chuyển tiếp có cấu trúc (v2, Codex #15).
--    Nguồn: TT 56/2024/TT-BGTVT (QCVN 45:2024 mục 2.3.1, 3.1.2), đọc 08/12/2026, nguồn thứ cấp.
-- ---------------------------------------------------------------------------
CREATE TABLE public.qlvt_bx_tieu_chi (
  "quyChuan"   text NOT NULL,
  "ma"         smallint NOT NULL,
  "ten"        text NOT NULL,
  "donVi"      text,
  "muc1"       numeric(12,1), "muc2" numeric(12,1), "muc3" numeric(12,1),
  "muc4"       numeric(12,1), "muc5" numeric(12,1), "muc6" numeric(12,1),
  "yeuCau"     text,
  "canCu"      text NOT NULL,
  PRIMARY KEY ("quyChuan", "ma"),
  CONSTRAINT qlvt_bxtc_ma_chk CHECK ("ma" BETWEEN 1 AND 50),
  CONSTRAINT qlvt_bxtc_muc_chk CHECK (("muc1" IS NULL AND "muc2" IS NULL AND "muc3" IS NULL AND "muc4" IS NULL
      AND "muc5" IS NULL AND "muc6" IS NULL AND "yeuCau" IS NOT NULL)
    OR ("muc1" IS NOT NULL AND "muc2" IS NOT NULL AND "muc3" IS NOT NULL AND "muc4" IS NOT NULL
      AND "muc5" IS NOT NULL AND "muc6" IS NOT NULL
      AND "muc1" >= "muc2" AND "muc2" >= "muc3" AND "muc3" >= "muc4" AND "muc4" >= "muc5" AND "muc5" >= "muc6"))
);

INSERT INTO public.qlvt_bx_tieu_chi ("quyChuan", "ma", "ten", "donVi", "muc1", "muc2", "muc3", "muc4", "muc5", "muc6", "yeuCau", "canCu") VALUES
 ('QCVN45_2024', 1, 'Diện tích mặt bằng (tối thiểu)', 'm2', 15000, 10000, 5000, 2500, 1500, 500, NULL, 'QCVN 45:2024/BGTVT mục 2.3.1'),
 ('QCVN45_2024', 2, 'Diện tích bãi đỗ xe ô tô chờ vào vị trí đón khách (tối thiểu)', 'm2', 5000, 3000, 1000, 500, 160, 80, NULL, 'QCVN 45:2024/BGTVT mục 2.3.1'),
 ('QCVN45_2024', 3, 'Diện tích bãi đỗ xe dành cho phương tiện khác (tối thiểu)', 'm2', 2000, 1500, 900, 400, 30, 20, NULL, 'QCVN 45:2024/BGTVT mục 2.3.1'),
 ('QCVN45_2024', 4, 'Diện tích tối thiểu phòng chờ cho hành khách', 'm2', 500, 300, 150, 100, 50, 30, NULL, 'QCVN 45:2024/BGTVT mục 2.3.1'),
 ('QCVN45_2024', 5, 'Số vị trí đón, trả khách (tối thiểu)', 'vị trí', 50, 40, 30, 20, 10, 6, NULL, 'QCVN 45:2024/BGTVT mục 2.3.1'),
 ('QCVN45_2024', 6, 'Số chỗ ngồi tối thiểu khu vực phòng chờ cho hành khách', 'chỗ', 100, 60, 30, 20, 10, 10, NULL, 'QCVN 45:2024/BGTVT mục 2.3.1'),
 ('QCVN45_2024', 7, 'Hệ thống điều hòa, quạt điện khu vực phòng chờ cho hành khách (tối thiểu)', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Loại 1: bảo đảm nhiệt độ không vượt quá 30 độ C; loại 2–6: quạt điện', 'QCVN 45:2024/BGTVT mục 2.3.1'),
 ('QCVN45_2024', 8, 'Diện tích khu vực làm việc của bộ máy quản lý', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Tối thiểu 4,5 m2/người', 'QCVN 45:2024/BGTVT mục 2.3.1'),
 ('QCVN45_2024', 9, 'Diện tích văn phòng dành cho Y tế', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Tối thiểu 10 m2', 'QCVN 45:2024/BGTVT mục 2.3.1'),
 ('QCVN45_2024', 10, 'Diện tích khu vệ sinh', NULL, NULL, NULL, NULL, NULL, NULL, NULL, '>= 5% tổng diện tích sàn của nhà/công trình và không nhỏ hơn 10 m2', 'QCVN 45:2024/BGTVT mục 2.3.1'),
 ('QCVN45_2024', 11, 'Diện tích dành cho cây xanh, thảm cỏ', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Tối thiểu 2% tổng diện tích mặt bằng', 'QCVN 45:2024/BGTVT mục 2.3.1'),
 ('QCVN45_2024', 12, 'Đường xe ra, vào bến', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Loại 1–3: riêng biệt; loại 4–6: chung (rộng tối thiểu 7,5 m)', 'QCVN 45:2024/BGTVT mục 2.3.1'),
 ('QCVN45_2024', 13, 'Đường dẫn từ phòng chờ cho hành khách đến các vị trí đón, trả khách', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Có mái che (áp dụng theo loại: cần đối chiếu ô gộp của bảng gốc)', 'QCVN 45:2024/BGTVT mục 2.3.1'),
 ('QCVN45_2024', 14, 'Kết cấu mặt đường ra, vào bến xe và sân bến', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Mặt đường nhựa hoặc bê tông xi măng', 'QCVN 45:2024/BGTVT mục 2.3.1'),
 ('QCVN45_2024', 15, 'Hệ thống cung cấp thông tin', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Loại 1: phát thanh, bảng chỉ dẫn điện tử, thiết bị tra cứu tự động; loại 2–6: phát thanh, bảng chỉ dẫn', 'QCVN 45:2024/BGTVT mục 2.3.1'),
 ('QCVN45_2024', 16, 'Hệ thống kiểm soát xe ra vào bến', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Loại 1: phần mềm quản lý bến xe và camera giám sát xe ra vào; loại 2–6: phần mềm quản lý bến xe', 'QCVN 45:2024/BGTVT mục 2.3.1'),
 ('QCVN45_2024', 17, 'Hệ thống sạc điện cho phương tiện giao thông cơ giới sử dụng năng lượng điện', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Có', 'QCVN 45:2024/BGTVT mục 2.3.1');

-- Mốc chuyển tiếp: áp cho bến có QĐ công bố (chưa huỷ) ký TRƯỚC ngày "apDungBenCongBoTruoc". Bến không có QĐ trong hệ thống →
-- tầng ứng dụng báo "chưa đủ dữ liệu QĐ", không kết luận vi phạm.
CREATE TABLE public.qlvt_bx_chuyen_tiep (
  "quyChuan"              text NOT NULL,
  "ma"                    text NOT NULL,
  "maTieuChi"             smallint,
  "apDungBenCongBoTruoc"  date NOT NULL,
  "hanChot"               date NOT NULL,
  "noiDung"               text NOT NULL,
  "canCu"                 text NOT NULL,
  PRIMARY KEY ("quyChuan", "ma"),
  FOREIGN KEY ("quyChuan", "maTieuChi") REFERENCES public.qlvt_bx_tieu_chi ("quyChuan", "ma") ON DELETE RESTRICT,
  CONSTRAINT qlvt_bxctp_ma_chk CHECK ("ma" ~ '^[A-Z0-9_]{2,40}$')
);
INSERT INTO public.qlvt_bx_chuyen_tiep VALUES
 ('QCVN45_2024', 'HOAN_THIEN_CHUNG', NULL, DATE '2025-01-01', DATE '2026-01-01',
  'Bến xe khách đã công bố theo QCVN 45:2012 rà soát, hoàn thiện theo QCVN 45:2024', 'QCVN 45:2024/BGTVT mục 3.1.2'),
 ('QCVN45_2024', 'TRAM_SAC', 17, DATE '2025-01-01', DATE '2027-01-01',
  'Bổ sung hoàn thiện hệ thống trạm sạc điện', 'QCVN 45:2024/BGTVT mục 3.1.2');

-- ---------------------------------------------------------------------------
-- 5. Biên bản kiểm tra + chi tiết tiêu chí + nhận xét theo nhóm. Đánh giá từng tiêu chí KHÔNG bắt buộc (mẫu Quảng Trị).
--    QĐ của biên bản phải cùng bến (FK tổng hợp, v2 Codex #11).
-- ---------------------------------------------------------------------------
CREATE TABLE public.qlvt_bx_bien_ban (
  "id"               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  "benId"            bigint NOT NULL REFERENCES public.qlvt_bx_ben("id") ON DELETE RESTRICT,
  "quyChuan"         text NOT NULL,
  "ngayKiemTra"      date NOT NULL,
  "qdThanhLapDoan"   text,
  "ngayQdThanhLap"   date,
  "loaiDeNghi"       smallint,
  "ketLuanLoai"      smallint,
  "ketLuan"          text,
  "qdId"             bigint,
  "tepGoc"           text,
  "daHuy"            boolean NOT NULL DEFAULT false,
  "lyDoHuy"          text,
  "taoBoi"           text NOT NULL REFERENCES public.users("id") ON DELETE RESTRICT,
  "taoLuc"           timestamptz NOT NULL DEFAULT now(),
  "suaBoi"           text REFERENCES public.users("id") ON DELETE RESTRICT,
  "suaLuc"           timestamptz,
  FOREIGN KEY ("qdId", "benId") REFERENCES public.qlvt_bx_qd ("id", "benId") ON DELETE RESTRICT,
  CONSTRAINT qlvt_bxbb_loai_chk CHECK (("loaiDeNghi" IS NULL OR "loaiDeNghi" BETWEEN 1 AND 6)
    AND ("ketLuanLoai" IS NULL OR "ketLuanLoai" BETWEEN 1 AND 6)),
  CONSTRAINT qlvt_bxbb_ngay_chk CHECK ("ngayQdThanhLap" IS NULL OR "ngayQdThanhLap" <= "ngayKiemTra"),
  CONSTRAINT qlvt_bxbb_huy_chk CHECK ("daHuy" = ("lyDoHuy" IS NOT NULL AND length(btrim("lyDoHuy")) > 0)),
  CONSTRAINT qlvt_bxbb_id_ben_uq UNIQUE ("id", "benId"),
  CONSTRAINT qlvt_bxbb_id_qc_uq UNIQUE ("id", "quyChuan")
);
CREATE INDEX qlvt_bxbb_ben_idx ON public.qlvt_bx_bien_ban ("benId", "ngayKiemTra");
CREATE INDEX qlvt_bxbb_qd_idx ON public.qlvt_bx_bien_ban ("qdId");
CREATE TRIGGER qlvt_bx_bb_bb_trg BEFORE UPDATE ON public.qlvt_bx_bien_ban
  FOR EACH ROW EXECUTE FUNCTION public.qlvt_bx_bat_bien('benId', 'quyChuan');

-- Tiêu chí cùng phiên bản quy chuẩn với biên bản: FK tổng hợp (bienBanId, quyChuan).
CREATE TABLE public.qlvt_bx_bb_tieu_chi (
  "bienBanId"     bigint NOT NULL,
  "quyChuan"      text NOT NULL,
  "maTieuChi"     smallint NOT NULL,
  "mucGhiTrenBb"  text,
  "thucTeSo"      numeric(12,1),
  "thucTeChu"     text,
  "danhGia"       text,
  "daHuy"         boolean NOT NULL DEFAULT false,
  "lyDoHuy"       text,
  PRIMARY KEY ("bienBanId", "maTieuChi"),
  FOREIGN KEY ("bienBanId", "quyChuan") REFERENCES public.qlvt_bx_bien_ban ("id", "quyChuan") ON DELETE RESTRICT,
  FOREIGN KEY ("quyChuan", "maTieuChi") REFERENCES public.qlvt_bx_tieu_chi ("quyChuan", "ma") ON DELETE RESTRICT,
  CONSTRAINT qlvt_bxbt_dg_chk CHECK ("danhGia" IS NULL OR "danhGia" IN ('DAT', 'KHONG_DAT', 'KHONG_QUY_DINH', 'DANG_THUC_HIEN')),
  CONSTRAINT qlvt_bxbt_huy_chk CHECK ("daHuy" = ("lyDoHuy" IS NOT NULL AND length(btrim("lyDoHuy")) > 0))
);
CREATE TRIGGER qlvt_bx_bbtc_bb_trg BEFORE UPDATE ON public.qlvt_bx_bb_tieu_chi
  FOR EACH ROW EXECUTE FUNCTION public.qlvt_bx_bat_bien('bienBanId', 'quyChuan', 'maTieuChi');

CREATE TABLE public.qlvt_bx_bb_nhom (
  "bienBanId"  bigint NOT NULL REFERENCES public.qlvt_bx_bien_ban("id") ON DELETE RESTRICT,
  "stt"        smallint NOT NULL,
  "ten"        text NOT NULL,
  "nhanXet"    text,
  "daHuy"      boolean NOT NULL DEFAULT false,
  "lyDoHuy"    text,
  PRIMARY KEY ("bienBanId", "stt"),
  CONSTRAINT qlvt_bxbn_stt_chk CHECK ("stt" BETWEEN 1 AND 50),
  CONSTRAINT qlvt_bxbn_huy_chk CHECK ("daHuy" = ("lyDoHuy" IS NOT NULL AND length(btrim("lyDoHuy")) > 0))
);
CREATE TRIGGER qlvt_bx_bbn_bb_trg BEFORE UPDATE ON public.qlvt_bx_bb_nhom
  FOR EACH ROW EXECUTE FUNCTION public.qlvt_bx_bat_bien('bienBanId', 'stt');

-- ---------------------------------------------------------------------------
-- 6. Cam kết / kiến nghị có hạn. Biên bản (nếu có) phải cùng bến (FK tổng hợp). Tình trạng suy ra từ ngày.
-- ---------------------------------------------------------------------------
CREATE TABLE public.qlvt_bx_cam_ket (
  "id"              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  "benId"           bigint NOT NULL REFERENCES public.qlvt_bx_ben("id") ON DELETE RESTRICT,
  "bienBanId"       bigint,
  "noiDung"         text NOT NULL,
  "soVanBan"        text,
  "ngayVanBan"      date,
  "hanChot"         date NOT NULL,
  "canCuHan"        text NOT NULL,
  "ngayHoanThanh"   date,
  "minhChungHoanThanh" text,
  "daHuy"           boolean NOT NULL DEFAULT false,
  "lyDoHuy"         text,
  "taoBoi"          text NOT NULL REFERENCES public.users("id") ON DELETE RESTRICT,
  "taoLuc"          timestamptz NOT NULL DEFAULT now(),
  "suaBoi"          text REFERENCES public.users("id") ON DELETE RESTRICT,
  "suaLuc"          timestamptz,
  FOREIGN KEY ("bienBanId", "benId") REFERENCES public.qlvt_bx_bien_ban ("id", "benId") ON DELETE RESTRICT,
  CONSTRAINT qlvt_bxck_nd_chk CHECK (length(btrim("noiDung")) BETWEEN 3 AND 1000),
  CONSTRAINT qlvt_bxck_xong_chk CHECK ("ngayHoanThanh" IS NULL OR length(btrim(coalesce("minhChungHoanThanh", ''))) > 0),
  CONSTRAINT qlvt_bxck_huy_chk CHECK ("daHuy" = ("lyDoHuy" IS NOT NULL AND length(btrim("lyDoHuy")) > 0))
);
CREATE INDEX qlvt_bxck_han_idx ON public.qlvt_bx_cam_ket ("hanChot") WHERE NOT "daHuy" AND "ngayHoanThanh" IS NULL;
CREATE INDEX qlvt_bxck_ben_idx ON public.qlvt_bx_cam_ket ("benId");
CREATE TRIGGER qlvt_bx_ck_bb_trg BEFORE UPDATE ON public.qlvt_bx_cam_ket
  FOR EACH ROW EXECUTE FUNCTION public.qlvt_bx_bat_bien('benId');

-- ---------------------------------------------------------------------------
-- 7. Báo cáo tháng (TT 36 Đ46 k1, mẫu Phụ lục XVI). Phòng nhập từ PDF (người dùng chốt 09/12/2026).
--    Phiên bản do CSDL cấp tuần tự 1, 2, 3… theo (chủ thể, kỳ) (v2, Codex #9); tổng hợp lấy phiên bản lớn nhất chưa huỷ.
--    Hạn nộp: trước ngày 20 tháng sau (cảnh báo ở tầng ứng dụng).
-- ---------------------------------------------------------------------------
CREATE TABLE public.qlvt_bx_chi_tieu (
  "mau"       text NOT NULL,
  "ma"        text NOT NULL,
  "loaiBen"   text NOT NULL,
  "stt"       smallint NOT NULL,
  "ten"       text NOT NULL,
  "donVi"     text,
  "ngoaiMau"  boolean NOT NULL DEFAULT false,
  PRIMARY KEY ("mau", "ma"),
  CONSTRAINT qlvt_bxcti_loai_chk CHECK ("loaiBen" IN ('KHACH', 'HANG')),
  CONSTRAINT qlvt_bxcti_ma_chk CHECK ("ma" ~ '^[A-Z0-9_]{2,40}$'),
  CONSTRAINT qlvt_bxcti_ml_uq UNIQUE ("mau", "ma", "loaiBen")
);

INSERT INTO public.qlvt_bx_chi_tieu ("mau", "ma", "loaiBen", "stt", "ten", "donVi", "ngoaiMau") VALUES
 ('TT36_PL16', 'K_DON_VI', 'KHACH', 1, 'Tổng số đơn vị đăng ký khai thác tại bến', 'đơn vị', false),
 ('TT36_PL16', 'K_TUYEN_NT', 'KHACH', 2, 'Số tuyến xuất phát tại bến — nội tỉnh', 'tuyến', false),
 ('TT36_PL16', 'K_TUYEN_LT', 'KHACH', 3, 'Số tuyến xuất phát tại bến — liên tỉnh', 'tuyến', false),
 ('TT36_PL16', 'K_TUYEN_BUYT', 'KHACH', 4, 'Số tuyến xuất phát tại bến — xe buýt', 'tuyến', false),
 ('TT36_PL16', 'K_XE_NT', 'KHACH', 5, 'Số phương tiện — tuyến nội tỉnh', 'xe', false),
 ('TT36_PL16', 'K_XE_LT', 'KHACH', 6, 'Số phương tiện — tuyến liên tỉnh', 'xe', false),
 ('TT36_PL16', 'K_XE_BUYT', 'KHACH', 7, 'Số phương tiện — tuyến xe buýt', 'xe', false),
 ('TT36_PL16', 'K_CHUYEN_NT', 'KHACH', 8, 'Số chuyến thực hiện — tuyến nội tỉnh', 'chuyến', false),
 ('TT36_PL16', 'K_CHUYEN_LT', 'KHACH', 9, 'Số chuyến thực hiện — tuyến liên tỉnh', 'chuyến', false),
 ('TT36_PL16', 'K_CHUYEN_KH_NT', 'KHACH', 10, 'Số chuyến kế hoạch — tuyến nội tỉnh (để tính tỷ lệ thực hiện/kế hoạch)', 'chuyến', true),
 ('TT36_PL16', 'K_CHUYEN_KH_LT', 'KHACH', 11, 'Số chuyến kế hoạch — tuyến liên tỉnh (để tính tỷ lệ thực hiện/kế hoạch)', 'chuyến', true),
 ('TT36_PL16', 'K_CHUYEN_BUYT', 'KHACH', 12, 'Tổng số chuyến xe buýt', 'chuyến', false),
 ('TT36_PL16', 'K_KHONG_TH_NT', 'KHACH', 13, 'Số chuyến không thực hiện — tuyến nội tỉnh', 'chuyến', false),
 ('TT36_PL16', 'K_KHONG_TH_LT', 'KHACH', 14, 'Số chuyến không thực hiện — tuyến liên tỉnh', 'chuyến', false),
 ('TT36_PL16', 'K_HANH_KHACH', 'KHACH', 15, 'Tổng hành khách vận chuyển thông qua bến', 'HK', false),
 ('TT36_PL16', 'K_CONG_SUAT', 'KHACH', 16, 'Công suất bến xe (công suất thực tế/công suất đã công bố)', '%', false),
 ('TT36_PL16', 'H_DON_VI', 'HANG', 1, 'Tổng số đơn vị đăng ký hoạt động tại bến', 'đơn vị', false),
 ('TT36_PL16', 'H_LUOT_XE', 'HANG', 2, 'Tổng số lượt phương tiện ra, vào bến', 'lượt xe', false),
 ('TT36_PL16', 'H_KHOI_LUONG', 'HANG', 3, 'Tổng khối lượng hàng hoá thông qua tại bến', '1000 tấn', false);

CREATE TABLE public.qlvt_bx_bc (
  "id"           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  "chuTheId"     bigint NOT NULL REFERENCES public.qlvt_bx_chu_the("id") ON DELETE RESTRICT,
  "ky"           date NOT NULL,
  "phienBan"     smallint NOT NULL,
  "mau"          text NOT NULL,
  "soVanBan"     text,
  "ngayVanBan"   date,
  "ngayNhan"     date NOT NULL,
  "tepGoc"       text,
  "thuanLoiKhoKhan" text,
  "deXuat"       text,
  "daHuy"        boolean NOT NULL DEFAULT false,
  "lyDoHuy"      text,
  "taoBoi"       text NOT NULL REFERENCES public.users("id") ON DELETE RESTRICT,
  "taoLuc"       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT qlvt_bxbc_ky_chk CHECK ("ky" = date_trunc('month', "ky")::date AND "ky" >= DATE '2025-01-01'),
  CONSTRAINT qlvt_bxbc_pb_chk CHECK ("phienBan" BETWEEN 1 AND 99),
  CONSTRAINT qlvt_bxbc_mau_chk CHECK ("mau" IN ('TT36_PL16')),
  CONSTRAINT qlvt_bxbc_nhan_chk CHECK ("ngayNhan" >= "ky"),
  CONSTRAINT qlvt_bxbc_huy_chk CHECK ("daHuy" = ("lyDoHuy" IS NOT NULL AND length(btrim("lyDoHuy")) > 0)),
  CONSTRAINT qlvt_bxbc_id_mau_uq UNIQUE ("id", "mau")
);
CREATE UNIQUE INDEX qlvt_bxbc_pb_uq ON public.qlvt_bx_bc ("chuTheId", "ky", "phienBan");

CREATE FUNCTION public.qlvt_bx_bc_bv() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE v_max smallint;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('qlvt_bx_bc|' || NEW."chuTheId" || '|' || NEW."ky"));
  SELECT coalesce(max("phienBan"), 0) INTO v_max FROM public.qlvt_bx_bc WHERE "chuTheId" = NEW."chuTheId" AND "ky" = NEW."ky";
  IF NEW."phienBan" IS DISTINCT FROM v_max + 1 THEN
    RAISE EXCEPTION 'Phiên bản báo cáo phải là % (tuần tự)', v_max + 1;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER qlvt_bx_bc_trg BEFORE INSERT ON public.qlvt_bx_bc
  FOR EACH ROW EXECUTE FUNCTION public.qlvt_bx_bc_bv();
CREATE TRIGGER qlvt_bx_bc_bb_trg BEFORE UPDATE ON public.qlvt_bx_bc
  FOR EACH ROW EXECUTE FUNCTION public.qlvt_bx_bat_bien('chuTheId', 'ky', 'phienBan', 'mau');

-- Một dòng = một chỉ tiêu của MỘT BẾN, hoặc của CẢ CHỦ THỂ (benId NULL) khi báo cáo gộp. Với một chỉ tiêu trong một báo cáo:
-- CHỈ một trong hai cấp (không có vừa tổng vừa chi tiết → không đếm trùng; v2 Codex #10).
CREATE TABLE public.qlvt_bx_bc_dong (
  "id"        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  "bcId"      bigint NOT NULL,
  "benId"     bigint REFERENCES public.qlvt_bx_ben("id") ON DELETE RESTRICT,
  "mau"       text NOT NULL,
  "maChiTieu" text NOT NULL,
  "giaTri"    numeric(16,3) NOT NULL,
  "daHuy"     boolean NOT NULL DEFAULT false,
  "lyDoHuy"   text,
  FOREIGN KEY ("bcId", "mau") REFERENCES public.qlvt_bx_bc ("id", "mau") ON DELETE RESTRICT,
  FOREIGN KEY ("mau", "maChiTieu") REFERENCES public.qlvt_bx_chi_tieu ("mau", "ma") ON DELETE RESTRICT,
  CONSTRAINT qlvt_bxbd_gt_chk CHECK ("giaTri" >= 0),
  CONSTRAINT qlvt_bxbd_huy_chk CHECK ("daHuy" = ("lyDoHuy" IS NOT NULL AND length(btrim("lyDoHuy")) > 0))
);
CREATE UNIQUE INDEX qlvt_bxbd_uq ON public.qlvt_bx_bc_dong ("bcId", coalesce("benId", 0), "maChiTieu") WHERE NOT "daHuy";
CREATE INDEX qlvt_bxbd_ben_idx ON public.qlvt_bx_bc_dong ("benId");

CREATE FUNCTION public.qlvt_bx_bcd_bv() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE v_ct bigint; v_ky date; v_loai_ct text; v_loai_ben text;
BEGIN
  IF NEW."daHuy" THEN RETURN NEW; END IF;
  -- khoá báo cáo: hai giao dịch không cùng chèn tổng + chi tiết
  SELECT "chuTheId", "ky" INTO v_ct, v_ky FROM public.qlvt_bx_bc WHERE "id" = NEW."bcId" FOR UPDATE;
  SELECT "loaiBen" INTO v_loai_ct FROM public.qlvt_bx_chi_tieu WHERE "mau" = NEW."mau" AND "ma" = NEW."maChiTieu";
  IF v_loai_ct IS NULL THEN
    RAISE EXCEPTION 'Chỉ tiêu % không có trong mẫu %', NEW."maChiTieu", NEW."mau";
  END IF;
  IF NEW."benId" IS NOT NULL THEN
    SELECT "loaiBen" INTO v_loai_ben FROM public.qlvt_bx_ben WHERE "id" = NEW."benId";
    IF v_loai_ben IS DISTINCT FROM v_loai_ct THEN
      RAISE EXCEPTION 'Chỉ tiêu % dành cho bến %, không dùng cho bến %', NEW."maChiTieu", v_loai_ct, v_loai_ben;
    END IF;
    IF NOT EXISTS (
         SELECT 1 FROM public.qlvt_bx_khai_thac k
         WHERE k."benId" = NEW."benId" AND k."chuTheId" = v_ct AND NOT k."daHuy"
           AND k."tuNgay" <= (v_ky + interval '1 month' - interval '1 day')::date
           AND (k."denNgay" IS NULL OR k."denNgay" >= v_ky)) THEN
      RAISE EXCEPTION 'Bến % không do chủ thể của báo cáo khai thác trong kỳ %', NEW."benId", v_ky;
    END IF;
  END IF;
  IF EXISTS (SELECT 1 FROM public.qlvt_bx_bc_dong d WHERE d."bcId" = NEW."bcId" AND d."maChiTieu" = NEW."maChiTieu"
             AND d."id" <> NEW."id" AND NOT d."daHuy" AND ((d."benId" IS NULL) <> (NEW."benId" IS NULL))) THEN
    RAISE EXCEPTION 'Chỉ tiêu % đã nhập ở cấp khác (tổng chủ thể và từng bến không nhập cùng lúc)', NEW."maChiTieu";
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER qlvt_bx_bcd_trg BEFORE INSERT OR UPDATE ON public.qlvt_bx_bc_dong
  FOR EACH ROW EXECUTE FUNCTION public.qlvt_bx_bcd_bv();
CREATE TRIGGER qlvt_bx_bcd_bb_trg BEFORE UPDATE ON public.qlvt_bx_bc_dong
  FOR EACH ROW EXECUTE FUNCTION public.qlvt_bx_bat_bien('bcId', 'benId', 'mau', 'maChiTieu');

-- Sửa / huỷ khoảng khai thác không được bỏ rơi dòng báo cáo đã nhập (v2, Codex #7).
CREATE FUNCTION public.qlvt_bx_kt_bc_bv() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.qlvt_bx_bc_dong d JOIN public.qlvt_bx_bc b ON b."id" = d."bcId"
    WHERE d."benId" = NEW."benId" AND b."chuTheId" = NEW."chuTheId" AND NOT d."daHuy" AND NOT b."daHuy"
      AND NOT EXISTS (
        SELECT 1 FROM public.qlvt_bx_khai_thac k
        WHERE k."benId" = d."benId" AND k."chuTheId" = b."chuTheId" AND NOT k."daHuy"
          AND k."tuNgay" <= (b."ky" + interval '1 month' - interval '1 day')::date
          AND (k."denNgay" IS NULL OR k."denNgay" >= b."ky"))) THEN
    RAISE EXCEPTION 'Sửa khoảng khai thác làm dòng báo cáo đã nhập của bến % không còn khớp chủ thể', NEW."benId";
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER qlvt_bx_kt_bc_trg AFTER UPDATE ON public.qlvt_bx_khai_thac
  DEFERRABLE INITIALLY IMMEDIATE FOR EACH ROW EXECUTE FUNCTION public.qlvt_bx_kt_bc_bv();

-- ---------------------------------------------------------------------------
-- 8. Nhật ký chèn/sửa (v2, Codex #17), chặn xoá cứng, khoá danh mục.
--    Người sửa: tầng ứng dụng đặt SET LOCAL qlvt.nguoi_sua = '<userId>' trong giao dịch; thiếu thì ghi NULL.
-- ---------------------------------------------------------------------------
CREATE TABLE public.qlvt_bx_nhat_ky (
  "id"        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  "bang"      text NOT NULL,
  "thaoTac"   text NOT NULL,
  "cu"        jsonb,
  "moi"       jsonb NOT NULL,
  "nguoiSua"  text,
  "luc"       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT qlvt_bxnk_tt_chk CHECK ("thaoTac" IN ('INSERT', 'UPDATE'))
);
CREATE INDEX qlvt_bxnk_bang_idx ON public.qlvt_bx_nhat_ky ("bang", "luc");

CREATE FUNCTION public.qlvt_bx_ghi_nhat_ky() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO public.qlvt_bx_nhat_ky ("bang", "thaoTac", "cu", "moi", "nguoiSua")
  VALUES (TG_TABLE_NAME, TG_OP, CASE WHEN TG_OP = 'UPDATE' THEN to_jsonb(OLD) END, to_jsonb(NEW),
          nullif(current_setting('qlvt.nguoi_sua', true), ''));
  RETURN NULL;
END $$;

CREATE FUNCTION public.qlvt_bx_cam_xoa() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF coalesce(current_setting('qlvt.cho_phep_xoa_du_lieu', true), '') <> 'co' THEN
    RAISE EXCEPTION 'Không xoá cứng dữ liệu bến xe (%): đánh dấu huỷ (daHuy) thay vì xoá', TG_TABLE_NAME;
  END IF;
  RETURN OLD;
END $$;
CREATE FUNCTION public.qlvt_bx_cam_sua_danh_muc() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF coalesce(current_setting('qlvt.cho_phep_xoa_du_lieu', true), '') <> 'co' THEN
    RAISE EXCEPTION '% chỉ được ghi thêm, không sửa/xoá (danh mục theo văn bản hoặc nhật ký)', TG_TABLE_NAME;
  END IF;
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END $$;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['qlvt_bx_chu_the', 'qlvt_bx_ben', 'qlvt_bx_ma', 'qlvt_bx_khai_thac', 'qlvt_bx_qd',
                           'qlvt_bx_bien_ban', 'qlvt_bx_bb_tieu_chi', 'qlvt_bx_bb_nhom', 'qlvt_bx_cam_ket',
                           'qlvt_bx_bc', 'qlvt_bx_bc_dong'] LOOP
    EXECUTE format('CREATE TRIGGER %I AFTER INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.qlvt_bx_ghi_nhat_ky()',
                   t || '_nk_trg', t);
    EXECUTE format('CREATE TRIGGER %I BEFORE DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.qlvt_bx_cam_xoa()',
                   t || '_xoa_trg', t);
    EXECUTE format('CREATE TRIGGER %I BEFORE TRUNCATE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION public.qlvt_bx_cam_xoa()',
                   t || '_trunc_trg', t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['qlvt_bx_tieu_chi', 'qlvt_bx_chi_tieu', 'qlvt_bx_chuyen_tiep', 'qlvt_bx_nhat_ky'] LOOP
    EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.qlvt_bx_cam_sua_danh_muc()',
                   t || '_khoa_trg', t);
    EXECUTE format('CREATE TRIGGER %I BEFORE TRUNCATE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION public.qlvt_bx_cam_sua_danh_muc()',
                   t || '_trunc_trg', t);
  END LOOP;
END $$;

-- ---------------------------------------------------------------------------
-- 9. Tình trạng bến tại một ngày — SUY RA từ QĐ (v2, Codex #1, #2, #4, #5, #6).
--   E = QĐ chưa huỷ, ngayHieuLuc <= ngày xem, KHÔNG bị QĐ khác (chưa huỷ, đã hiệu lực) thay thế/huỷ bỏ.
--   Đỉnh = các QĐ của E có ngayHieuLuc lớn nhất. Ngày ký KHÔNG dùng để phân xử.
--   - Đỉnh có > 1 QĐ → XUNG_DOT (không chọn QĐ nào).
--   - HUY_BO → CAN_XEM (hệ quả của việc huỷ bỏ do người xem quyết định).
--   - CONG_BO / CONG_BO_LAI: còn TAM_NGUNG/CHAM_DUT cũ hơn trong E chưa bị thay → CAN_XEM; QĐ có ghi ngày hết và đã qua →
--     HET_HIEU_LUC_GHI_TREN_QD; còn lại DANG_KHAI_THAC.
--   - TIEP_NHAN_BXH → DA_TU_CONG_BO (bến hàng tự công bố; ngày hết đã qua → HET_HIEU_LUC_GHI_TREN_QD).
--   - TAM_NGUNG → TAM_NGUNG (có ngày hết và đã qua → CAN_XEM); CHAM_DUT → CHAM_DUT.
--   - E rỗng: có QĐ tương lai → SAP_HIEU_LUC; không → CHUA_CO_DU_LIEU_QD (kể cả khi chỉ có bản nhập sai đã huỷ).
--   Kèm QĐ tương lai gần nhất (qdSapToiId, ngaySapToi) để cảnh báo, không gộp vào trạng thái.
--   Bến đã huỷ (nhập sai) không trả về.
-- ---------------------------------------------------------------------------
CREATE FUNCTION public.qlvt_bx_tinh_trang(p_ngay date)
RETURNS TABLE ("benId" bigint, "tinhTrang" text, "qdId" bigint, "ngayHieuLuc" date, "qdSapToiId" bigint, "ngaySapToi" date)
LANGUAGE sql STABLE AS $$
  WITH e AS (
    SELECT q.* FROM public.qlvt_bx_qd q
    WHERE NOT q."daHuy" AND q."ngayHieuLuc" <= p_ngay
      AND NOT EXISTS (SELECT 1 FROM public.qlvt_bx_qd t
                      WHERE t."thayTheQdId" = q."id" AND NOT t."daHuy" AND t."ngayHieuLuc" <= p_ngay)
  ), dinh AS (
    SELECT e.*, count(*) OVER (PARTITION BY e."benId") AS so
    FROM e WHERE e."ngayHieuLuc" = (SELECT max(x."ngayHieuLuc") FROM e x WHERE x."benId" = e."benId")
  ), mot AS (
    SELECT DISTINCT ON (d."benId") d.* FROM dinh d ORDER BY d."benId", d."id"
  ), toi AS (
    SELECT DISTINCT ON (f."benId") f."benId", f."id", f."ngayHieuLuc"
    FROM public.qlvt_bx_qd f WHERE NOT f."daHuy" AND f."ngayHieuLuc" > p_ngay
    ORDER BY f."benId", f."ngayHieuLuc", f."id"
  )
  SELECT b."id",
         CASE
           WHEN m."benId" IS NULL THEN CASE WHEN toi."id" IS NOT NULL THEN 'SAP_HIEU_LUC' ELSE 'CHUA_CO_DU_LIEU_QD' END
           WHEN m.so > 1 THEN 'XUNG_DOT'
           WHEN m."kieu" = 'HUY_BO' THEN 'CAN_XEM'
           WHEN m."kieu" IN ('CONG_BO', 'CONG_BO_LAI') THEN
             CASE WHEN EXISTS (SELECT 1 FROM e o WHERE o."benId" = b."id" AND o."kieu" IN ('TAM_NGUNG', 'CHAM_DUT')
                               AND o."ngayHieuLuc" < m."ngayHieuLuc") THEN 'CAN_XEM'
                  WHEN m."ngayHetHieuLuc" IS NOT NULL AND m."ngayHetHieuLuc" < p_ngay THEN 'HET_HIEU_LUC_GHI_TREN_QD'
                  ELSE 'DANG_KHAI_THAC' END
           WHEN m."kieu" = 'TIEP_NHAN_BXH' THEN
             CASE WHEN m."ngayHetHieuLuc" IS NOT NULL AND m."ngayHetHieuLuc" < p_ngay THEN 'HET_HIEU_LUC_GHI_TREN_QD'
                  ELSE 'DA_TU_CONG_BO' END
           WHEN m."kieu" = 'TAM_NGUNG' THEN
             CASE WHEN m."ngayHetHieuLuc" IS NOT NULL AND m."ngayHetHieuLuc" < p_ngay THEN 'CAN_XEM' ELSE 'TAM_NGUNG' END
           WHEN m."kieu" = 'CHAM_DUT' THEN 'CHAM_DUT'
         END,
         CASE WHEN m.so = 1 THEN m."id" END,
         m."ngayHieuLuc",
         toi."id",
         toi."ngayHieuLuc"
  FROM public.qlvt_bx_ben b
  LEFT JOIN mot m ON m."benId" = b."id"
  LEFT JOIN toi ON toi."benId" = b."id"
  WHERE NOT b."daHuy";
$$;

-- Gợi ý loại bến từ 6 số đo (tiêu chí 1–6) — CHỈ THAM KHẢO; kết luận theo biên bản/QĐ (tiêu chí 7–17 kiểm tại chỗ).
-- Trả về loại cao nhất (số nhỏ nhất) mà mọi số đo đều đạt; thiếu số đo / quy chuẩn không đủ 6 tiêu chí số / dưới loại 6 → NULL.
CREATE FUNCTION public.qlvt_bx_goi_y_loai(p_quy_chuan text, p_dt numeric, p_bai_cho numeric, p_bai_khac numeric,
                                          p_phong_cho numeric, p_vi_tri numeric, p_cho_ngoi numeric)
RETURNS smallint LANGUAGE sql STABLE AS $$
  SELECT CASE WHEN p_dt IS NULL OR p_bai_cho IS NULL OR p_bai_khac IS NULL OR p_phong_cho IS NULL
                   OR p_vi_tri IS NULL OR p_cho_ngoi IS NULL
                   OR (SELECT count(*) FROM public.qlvt_bx_tieu_chi c
                       WHERE c."quyChuan" = p_quy_chuan AND c."ma" BETWEEN 1 AND 6 AND c."muc1" IS NOT NULL) <> 6 THEN NULL
         ELSE (
    SELECT min(l)::smallint FROM generate_series(1, 6) AS l
    WHERE NOT EXISTS (
      SELECT 1 FROM public.qlvt_bx_tieu_chi c
      CROSS JOIN LATERAL (VALUES (CASE c."ma" WHEN 1 THEN p_dt WHEN 2 THEN p_bai_cho WHEN 3 THEN p_bai_khac
                                               WHEN 4 THEN p_phong_cho WHEN 5 THEN p_vi_tri WHEN 6 THEN p_cho_ngoi END,
                                  CASE l WHEN 1 THEN c."muc1" WHEN 2 THEN c."muc2" WHEN 3 THEN c."muc3"
                                         WHEN 4 THEN c."muc4" WHEN 5 THEN c."muc5" ELSE c."muc6" END)) AS v(so, muc)
      WHERE c."quyChuan" = p_quy_chuan AND c."ma" BETWEEN 1 AND 6 AND v.so < v.muc)
  ) END
$$;

CREATE FUNCTION public.qlvt_067_phien_ban() RETURNS text LANGUAGE sql IMMUTABLE AS $$ SELECT '067_v2'::text $$;

COMMIT;
