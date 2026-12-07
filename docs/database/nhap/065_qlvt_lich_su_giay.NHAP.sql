-- ============================================================================
-- Migration 065 (NHÁP v2, 07/12/2026) — LỊCH SỬ GIẤY QLVT THEO QUAN SÁT (VT-12, B1).
-- NHÁP: chưa duyệt, chưa áp CSDL thật. Nghiên cứu: docs/qlvt/NGHIEN_CUU_CSDL_QLVT_BO_SUNG.md §4 B1, §7, §8 (Codex 065 vòng 1).
-- Cần 061 (061_v4), 062 (062_v1), 063 (063_v2: hàm qlvt_khoa_giay). Không cần 064.
-- Hoàn tác: 065_qlvt_lich_su_giay_rollback.NHAP.sql.
--
-- Chỉ THÊM: 2 bảng (qlvt_ls_quan_sat, qlvt_ls_giay) + hàm. Không sửa bảng/dữ liệu 061–064.
--
-- Mô hình:
--   - Mỗi DANH SÁCH GIẤY nhận thành công (qlvt_ds_lan) là một QUAN SÁT QLVT tại lucKetThucLay. Ghi lịch sử trong CÙNG giao dịch
--     nhận danh sách (gọi qlvt_ls_ghi(lan) sau chenDong), KHÔNG phụ thuộc duyệt / công bố / con trỏ phiên.
--   - Đơn vị lịch sử = (khoá giấy, ảnh, số bản giống hệt). Khoá = qlvt_khoa_giay (phiên bản khoá 1 = định nghĩa của 063). Ảnh =
--     14 trường nghiệp vụ (qlvt_ls_anh, phiên bản vân tay 1); vân tay = md5(ảnh) chỉ để đánh chỉ mục, so khớp dùng chính ảnh.
--     Đổi bất kỳ trường nào hoặc đổi số bản = đóng bản cũ + mở bản mới. Bản lịch sử BẤT BIẾN trừ một lần đóng
--     (v2, Codex 065 #4: v1 ghi đè soBanCuoi/moHo nên không dựng lại được trạng thái tại lần đang công bố).
--   - Mơ hồ (một khoá có nhiều ảnh trong cùng quan sát) KHÔNG lưu cờ trên bản: suy ra tại từng quan sát bằng
--     qlvt_ls_tai(lan) (đếm bản còn sống cùng khoá). Số khoá mơ hồ của mỗi quan sát ghi ở qlvt_ls_quan_sat.soMoHo.
--   - Thứ tự quan sát = (lucLay, lanDongBoId). Quan sát không mới hơn quan sát đã áp dụng mới nhất → apDung = false, lý do CU_HON
--     (v2, Codex #6: v1 dùng "<=" theo lucLay nên hai lần cùng giờ phụ thuộc thứ tự đến; nay thứ tự phụ là mã lần, tất định).
--   - Quan sát có dòng KHÔNG tạo được khoá → apDung = false, lý do THIEU_KHOA, không đổi lịch sử (v2, Codex #5: v1 loại dòng thiếu
--     khoá rồi đóng bản cũ như "mất" dù giấy có thể vẫn còn). Đo CSDL thật 07/12: 7 danh sách còn giữ, 0 dòng thiếu khoá.
--   - Lịch sử bắt đầu từ quan sát đầu tiên được ghi; trước đó là "không biết". Dựng lại từ các danh sách còn giữ là BƯỚC RIÊNG
--     cần duyệt, MỖI DANH SÁCH MỘT GIAO DỊCH (cuối tệp).
--
-- Quy tắc CSDL bảo đảm:
--   - chỉ hàm qlvt_ls_ghi ghi được (biến giao dịch qlvt.ls_dang_ghi = mã lần đang ghi); mỗi lần chỉ ghi một quan sát;
--   - quan sát: lucLay = đúng lucKetThucLay của danh sách, danh sách chưa dọn; không sửa, không xoá;
--   - bản lịch sử: chèn = mở tại đúng quan sát đang ghi (quan sát đó phải apDung); sửa = CHỈ đóng một lần
--     (matTaiLanId = lần đang ghi, thayCuoiLanId = quan sát áp dụng ngay trước); mọi cột khác không đổi; bản đã đóng không sửa;
--   - không xoá, không xoá sạch (TRUNCATE) cả hai bảng;
--   - khi ghi, dòng qlvt_ds_lan của lần đó bị khoá FOR SHARE đến hết giao dịch → bước dọn danh sách (UPDATE daDonDong) chạy song
--     song phải chờ, không thể dọn giữa lúc kiểm và lúc đọc (v2, Codex #1).
--   GIỚI HẠN (VERIFIED 07/12/2026): ứng dụng nối CSDL bằng vai trò postgres (superuser) → biến giao dịch và trigger chỉ chặn LỖI
--   LẬP TRÌNH, không chặn người có quyền SQL trực tiếp (đặt biến, tắt trigger, OVERRIDING SYSTEM VALUE). Tách vai trò ứng dụng
--   ít quyền + SECURITY DEFINER là việc riêng toàn hệ thống, ngoài phạm vi 065 (Codex #2).
-- KHÔNG được CSDL bảo đảm: đổi định nghĩa khoá / ảnh sau này (phải nâng phiên bản bằng migration riêng có kế hoạch ánh xạ);
--   thêm cột vào qlvt_ds_giay KHÔNG tự vào ảnh (ảnh liệt kê tên trường); việc trang chỉ hiện lịch sử tới lần đang công bố
--   (tầng ứng dụng, dùng qlvt_ls_tai).
-- Dữ liệu cá nhân: ảnh giấy chứa tên hộ kinh doanh, biển số như qlvt_ds_giay (đã che CMND/CCCD trước khi gửi, danh-sach.ts);
--   khác ds_giay là KHÔNG bị dọn → thời hạn lưu và phạm vi xem phải chốt trước khi ghi dữ liệu thật (câu hỏi C5).
--
-- TRIỂN KHAI (Codex #3, #10): (1) chờ không có lượt nhận danh sách; (2) AutoDeploy áp 065 (có pg_dump trước); (3) nếu được duyệt,
--   dựng lại từ danh sách còn giữ theo cuối tệp, kiểm qlvt_ls_quan_sat; (4) bản build gọi qlvt_ls_ghi lên CẢ HAI worker PM2;
--   lượt nhận lọt giữa (2) và (4) chỉ thiếu quan sát của lượt đó (lượt sau mới hơn vẫn áp dụng bình thường; lượt đó có thể
--   ghi bù tay khi nó vẫn mới hơn quan sát mới nhất, không thì là khoảng trống, ghi vào nhật ký triển khai).
-- HOÀN TÁC theo thứ tự: gỡ lời gọi qlvt_ls_ghi khỏi mã → rollback 065 → (nếu cần) 064 → 063 → 062 → 061. Rollback 062 không
--   chạy được khi 065 còn (FK vào qlvt_ds_lan). lock_timeout 5s: thất bại do khoá thì chạy lại lúc vắng, kiểm kết quả.
-- ============================================================================

BEGIN;
SET LOCAL lock_timeout = '5s';

DO $$ BEGIN
  IF to_regprocedure('public.qlvt_061_phien_ban()') IS NULL OR public.qlvt_061_phien_ban() <> '061_v4' THEN
    RAISE EXCEPTION 'Cần migration 061 (dấu 061_v4) trước 065';
  END IF;
  IF to_regprocedure('public.qlvt_062_phien_ban()') IS NULL OR public.qlvt_062_phien_ban() <> '062_v1' THEN
    RAISE EXCEPTION 'Cần migration 062 (dấu 062_v1) trước 065';
  END IF;
  IF to_regprocedure('public.qlvt_063_phien_ban()') IS NULL OR public.qlvt_063_phien_ban() <> '063_v2' THEN
    RAISE EXCEPTION 'Cần migration 063 (dấu 063_v2) trước 065';
  END IF;
  IF to_regclass('public.qlvt_ls_quan_sat') IS NOT NULL OR to_regclass('public.qlvt_ls_giay') IS NOT NULL THEN
    RAISE EXCEPTION 'Đã có bảng lịch sử giấy: migration 065 chỉ cài mới';
  END IF;
END $$;

CREATE FUNCTION public.qlvt_065_phien_ban() RETURNS text LANGUAGE sql IMMUTABLE AS $$ SELECT '065_v2'::text $$;

-- ============================================================================
-- Ảnh giấy (phiên bản vân tay 1): ĐÚNG 14 trường nghiệp vụ của qlvt_ds_giay (bỏ lanDongBoId, stt; loai là cột riêng).
-- Ngày ghi chuỗi YYYY-MM-DD (không phụ thuộc DateStyle). Trường NULL vẫn có mặt (giá trị null).
-- So khớp lịch sử dùng jsonb = jsonb (không phụ thuộc dạng chữ); md5(ảnh::text) chỉ là chỉ mục: hai ảnh khác nhau trùng md5
-- cùng khoá trong một quan sát → vi phạm chỉ mục duy nhất → giao dịch nhận lỗi to, không gộp âm thầm (Codex #9).
-- ============================================================================
CREATE FUNCTION public.qlvt_ls_anh(g public.qlvt_ds_giay) RETURNS jsonb LANGUAGE sql IMMUTABLE AS $$
  SELECT jsonb_build_object(
    'soGiay', g."soGiay", 'bienSo', g."bienSo", 'mst', g.mst, 'tenDonVi', g."tenDonVi", 'loaiDonVi', g."loaiDonVi",
    'khuVuc', g."khuVuc", 'maLoai', g."maLoai", 'mauPhuHieu', g."mauPhuHieu", 'capLanThu', g."capLanThu",
    'loaiHinh', g."loaiHinh", 'cuaKhau', g."cuaKhau", 'hanNgach', g."hanNgach",
    'ngayCap', to_char(g."ngayCap", 'YYYY-MM-DD'), 'ngayHetHan', to_char(g."ngayHetHan", 'YYYY-MM-DD'))
$$;

-- ============================================================================
-- Bảng
-- ============================================================================

CREATE TABLE public.qlvt_ls_quan_sat (
  "lanDongBoId"    bigint      PRIMARY KEY REFERENCES public.qlvt_ds_lan("lanDongBoId") ON DELETE RESTRICT,
  "lucLay"         timestamptz NOT NULL,
  "phienBanKhoa"   smallint    NOT NULL,
  "phienBanVanTay" smallint    NOT NULL,
  "apDung"         boolean     NOT NULL,
  "lyDo"           text,
  "soDong"         integer     NOT NULL,
  "soThieuKhoa"    integer     NOT NULL,
  "soBan"          integer     NOT NULL,
  "soGiu"          integer     NOT NULL,
  "soMoi"          integer     NOT NULL,
  "soMat"          integer     NOT NULL,
  "soMoHo"         integer     NOT NULL,   -- số KHOÁ có từ 2 ảnh trong quan sát này
  "ghiLuc"         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT qlvt_lsq_ly_do_chk CHECK ("apDung" = ("lyDo" IS NULL)),
  CONSTRAINT qlvt_lsq_ly_do_ma_chk CHECK ("lyDo" IS NULL OR ("lyDo" ~ '^(CU_HON|THIEU_KHOA): ' AND length("lyDo") <= 500)),
  CONSTRAINT qlvt_lsq_so_chk CHECK (least("soDong", "soThieuKhoa", "soBan", "soGiu", "soMoi", "soMat", "soMoHo") >= 0
    AND "soThieuKhoa" <= "soDong"),
  -- Quan sát bỏ qua không đổi lịch sử; quan sát áp dụng không có dòng thiếu khoá.
  CONSTRAINT qlvt_lsq_bo_qua_chk CHECK ("apDung" OR ("soGiu" = 0 AND "soMoi" = 0 AND "soMat" = 0)),
  CONSTRAINT qlvt_lsq_thieu_khoa_chk CHECK (NOT "apDung" OR "soThieuKhoa" = 0),
  CONSTRAINT qlvt_lsq_pb_chk CHECK ("phienBanKhoa" = 1 AND "phienBanVanTay" = 1)
);
CREATE INDEX qlvt_lsq_luc_idx ON public.qlvt_ls_quan_sat ("lucLay", "lanDongBoId") WHERE "apDung";

CREATE TABLE public.qlvt_ls_giay (
  "id"             bigint   GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  "loai"           text     NOT NULL,
  "khoa"           text     NOT NULL,
  "vanTay"         text     NOT NULL,
  "phienBanKhoa"   smallint NOT NULL,
  "phienBanVanTay" smallint NOT NULL,
  "duLieu"         jsonb    NOT NULL,
  "soBan"          integer  NOT NULL,      -- số dòng giống hệt trong danh sách; đổi = bản mới
  "thayDauLanId"   bigint   NOT NULL REFERENCES public.qlvt_ls_quan_sat("lanDongBoId") ON DELETE RESTRICT,
  "thayCuoiLanId"  bigint   REFERENCES public.qlvt_ls_quan_sat("lanDongBoId") ON DELETE RESTRICT,  -- chỉ có khi đã đóng
  "matTaiLanId"    bigint   REFERENCES public.qlvt_ls_quan_sat("lanDongBoId") ON DELETE RESTRICT,
  CONSTRAINT qlvt_lsg_loai_chk CHECK ("loai" IN ('PH', 'GPKD', 'QT', 'LV')),
  CONSTRAINT qlvt_lsg_khoa_chk CHECK ("khoa" LIKE "loai" || '|%'),
  CONSTRAINT qlvt_lsg_van_tay_chk CHECK ("vanTay" ~ '^[0-9a-f]{32}$'),
  CONSTRAINT qlvt_lsg_pb_chk CHECK ("phienBanKhoa" = 1 AND "phienBanVanTay" = 1),
  CONSTRAINT qlvt_lsg_anh_chk CHECK (jsonb_typeof("duLieu") = 'object'),
  CONSTRAINT qlvt_lsg_so_ban_chk CHECK ("soBan" > 0),
  CONSTRAINT qlvt_lsg_mat_chk CHECK (("matTaiLanId" IS NULL AND "thayCuoiLanId" IS NULL)
    OR ("matTaiLanId" IS NOT NULL AND "thayCuoiLanId" IS NOT NULL AND "matTaiLanId" <> "thayCuoiLanId"))
);
-- Mỗi (khoá, vân tay) chỉ một bản mở.
CREATE UNIQUE INDEX qlvt_lsg_mo_uq ON public.qlvt_ls_giay ("khoa", "vanTay") WHERE "matTaiLanId" IS NULL;
CREATE INDEX qlvt_lsg_khoa_idx ON public.qlvt_ls_giay ("khoa");
CREATE INDEX qlvt_lsg_dau_idx ON public.qlvt_ls_giay ("thayDauLanId");
CREATE INDEX qlvt_lsg_mat_idx ON public.qlvt_ls_giay ("matTaiLanId") WHERE "matTaiLanId" IS NOT NULL;

-- ============================================================================
-- Bảo vệ
-- ============================================================================

CREATE FUNCTION public.qlvt_ls_dang_ghi() RETURNS bigint LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('qlvt.ls_dang_ghi', true), '')::bigint
$$;

-- Quan sát áp dụng MỚI NHẤT khác p_lan theo (lucLay, lanDongBoId). Chỉ đúng nghĩa "ngay trước p_lan" trên đường ghi của
-- qlvt_ls_ghi (đã bảo đảm p_lan mới hơn mọi quan sát áp dụng); không dùng lại cho mục đích khác.
CREATE FUNCTION public.qlvt_ls_ap_dung_truoc(p_lan bigint) RETURNS bigint LANGUAGE sql STABLE AS $$
  SELECT q."lanDongBoId" FROM public.qlvt_ls_quan_sat q
  WHERE q."apDung" AND q."lanDongBoId" <> p_lan
  ORDER BY q."lucLay" DESC, q."lanDongBoId" DESC LIMIT 1
$$;

CREATE FUNCTION public.qlvt_ls_quan_sat_bv() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF public.qlvt_ls_dang_ghi() IS DISTINCT FROM NEW."lanDongBoId" THEN
      RAISE EXCEPTION 'Quan sát lịch sử giấy chỉ ghi qua qlvt_ls_ghi(%)', NEW."lanDongBoId";
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.qlvt_ds_lan d WHERE d."lanDongBoId" = NEW."lanDongBoId"
                   AND NOT d."daDonDong" AND d."lucKetThucLay" = NEW."lucLay") THEN
      RAISE EXCEPTION 'Quan sát %: thời điểm lấy phải đúng danh sách giấy chưa dọn', NEW."lanDongBoId";
    END IF;
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'Bảng % là bằng chứng lịch sử: không sửa, không xoá', TG_TABLE_NAME;
END $$;
CREATE TRIGGER qlvt_ls_quan_sat_bv BEFORE INSERT OR UPDATE OR DELETE ON public.qlvt_ls_quan_sat
  FOR EACH ROW EXECUTE FUNCTION public.qlvt_ls_quan_sat_bv();
CREATE TRIGGER qlvt_ls_quan_sat_khong_xoa_sach BEFORE TRUNCATE ON public.qlvt_ls_quan_sat
  FOR EACH STATEMENT EXECUTE FUNCTION public.qlvt_bat_bien();

CREATE FUNCTION public.qlvt_ls_giay_bv() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  lan bigint := public.qlvt_ls_dang_ghi();
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Bảng % là bằng chứng lịch sử: không xoá', TG_TABLE_NAME;
  END IF;
  IF lan IS NULL THEN
    RAISE EXCEPTION 'Lịch sử giấy chỉ ghi qua qlvt_ls_ghi()';
  END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW."thayDauLanId" <> lan OR NEW."thayCuoiLanId" IS NOT NULL OR NEW."matTaiLanId" IS NOT NULL
       OR NOT EXISTS (SELECT 1 FROM public.qlvt_ls_quan_sat q WHERE q."lanDongBoId" = lan AND q."apDung") THEN
      RAISE EXCEPTION 'Bản lịch sử mới phải mở tại đúng quan sát áp dụng đang ghi (%)', lan;
    END IF;
    RETURN NEW;
  END IF;
  -- UPDATE: chỉ một việc là đóng bản đang mở.
  IF OLD."matTaiLanId" IS NOT NULL THEN
    RAISE EXCEPTION 'Bản lịch sử % đã đóng: không sửa', OLD."id";
  END IF;
  IF NEW."id" IS DISTINCT FROM OLD."id" OR NEW."loai" IS DISTINCT FROM OLD."loai" OR NEW."khoa" IS DISTINCT FROM OLD."khoa"
     OR NEW."vanTay" IS DISTINCT FROM OLD."vanTay" OR NEW."phienBanKhoa" IS DISTINCT FROM OLD."phienBanKhoa"
     OR NEW."phienBanVanTay" IS DISTINCT FROM OLD."phienBanVanTay" OR NEW."duLieu" IS DISTINCT FROM OLD."duLieu"
     OR NEW."soBan" IS DISTINCT FROM OLD."soBan" OR NEW."thayDauLanId" IS DISTINCT FROM OLD."thayDauLanId" THEN
    RAISE EXCEPTION 'Bản lịch sử %: bất biến, chỉ được đóng', OLD."id";
  END IF;
  IF NEW."matTaiLanId" IS DISTINCT FROM lan
     OR NEW."thayCuoiLanId" IS DISTINCT FROM public.qlvt_ls_ap_dung_truoc(lan) THEN
    RAISE EXCEPTION 'Bản lịch sử %: chỉ đóng tại quan sát đang ghi (%), lần thấy cuối là quan sát áp dụng trước đó', OLD."id", lan;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER qlvt_ls_giay_bv BEFORE INSERT OR UPDATE OR DELETE ON public.qlvt_ls_giay
  FOR EACH ROW EXECUTE FUNCTION public.qlvt_ls_giay_bv();
CREATE TRIGGER qlvt_ls_giay_khong_xoa_sach BEFORE TRUNCATE ON public.qlvt_ls_giay
  FOR EACH STATEMENT EXECUTE FUNCTION public.qlvt_bat_bien();

-- ============================================================================
-- Ghi một quan sát. Gọi trong CÙNG giao dịch nhận danh sách (sau khi chèn qlvt_ds_giay của lần đó), một lần cho mỗi lần.
-- Trả 'AP_DUNG' hoặc 'BO_QUA'. Lỗi (lần không có danh sách, đã dọn, đã ghi) → ngoại lệ, giao dịch nhận danh sách hoàn tác.
-- ============================================================================
CREATE FUNCTION public.qlvt_ls_ghi(p_lan bigint) RETURNS text LANGUAGE plpgsql AS $$
DECLARE
  d public.qlvt_ds_lan%ROWTYPE;
  moi_nhat timestamptz;
  truoc_id bigint;
  n_dong int; n_thieu int; n_ban int; n_giu int; n_moi int; n_mat int; n_mo_ho int;
  ly_do text;
BEGIN
  -- Tuần tự hoá mọi lượt ghi lịch sử (không cần quyền LOCK TABLE).
  PERFORM pg_advisory_xact_lock(hashtext('qlvt_ls_ghi'));

  -- FOR SHARE: bước dọn (UPDATE daDonDong) ở giao dịch khác phải chờ tới khi giao dịch này kết thúc.
  SELECT * INTO d FROM public.qlvt_ds_lan WHERE "lanDongBoId" = p_lan FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Lần % không có danh sách giấy', p_lan; END IF;
  IF d."daDonDong" THEN RAISE EXCEPTION 'Danh sách giấy của lần % đã dọn: không ghi lịch sử được', p_lan; END IF;
  IF EXISTS (SELECT 1 FROM public.qlvt_ls_quan_sat WHERE "lanDongBoId" = p_lan) THEN
    RAISE EXCEPTION 'Lần % đã ghi lịch sử', p_lan;
  END IF;

  PERFORM set_config('qlvt.ls_dang_ghi', p_lan::text, true);

  SELECT count(*), count(*) FILTER (WHERE public.qlvt_khoa_giay(g.loai, g."maLoai", g."soGiay", g."bienSo", g.mst, g."ngayCap") IS NULL)
    INTO n_dong, n_thieu
  FROM public.qlvt_ds_giay g WHERE g."lanDongBoId" = p_lan;

  SELECT q."lucLay", q."lanDongBoId" INTO moi_nhat, truoc_id FROM public.qlvt_ls_quan_sat q
  WHERE q."apDung" ORDER BY q."lucLay" DESC, q."lanDongBoId" DESC LIMIT 1;

  IF moi_nhat IS NOT NULL AND (d."lucKetThucLay", p_lan) < (moi_nhat, truoc_id) THEN
    ly_do := 'CU_HON: thời điểm lấy không mới hơn quan sát áp dụng mới nhất (lần ' || truoc_id || ', ' || moi_nhat::text || ')';
  ELSIF n_thieu > 0 THEN
    ly_do := 'THIEU_KHOA: ' || n_thieu || ' dòng không tạo được khoá giấy, không kết luận giữ/mất';
  END IF;
  IF ly_do IS NOT NULL THEN
    INSERT INTO public.qlvt_ls_quan_sat ("lanDongBoId", "lucLay", "phienBanKhoa", "phienBanVanTay", "apDung", "lyDo",
      "soDong", "soThieuKhoa", "soBan", "soGiu", "soMoi", "soMat", "soMoHo")
    VALUES (p_lan, d."lucKetThucLay", 1, 1, false, ly_do, n_dong, n_thieu, 0, 0, 0, 0, 0);
    PERFORM set_config('qlvt.ls_dang_ghi', '', true);
    RETURN 'BO_QUA';
  END IF;

  -- Ảnh của quan sát: một dòng cho mỗi (khoá, ảnh), kèm số bản giống hệt.
  CREATE TEMP TABLE qlvt_ls_tam ON COMMIT DROP AS
  WITH g AS (
    SELECT x.loai, public.qlvt_khoa_giay(x.loai, x."maLoai", x."soGiay", x."bienSo", x.mst, x."ngayCap") AS khoa,
           public.qlvt_ls_anh(x) AS anh
    FROM public.qlvt_ds_giay x WHERE x."lanDongBoId" = p_lan
  )
  SELECT loai, khoa, anh, md5(anh::text) AS van_tay, count(*)::int AS so FROM g GROUP BY loai, khoa, anh;

  SELECT count(*) INTO n_ban FROM qlvt_ls_tam;
  SELECT count(*) INTO n_mo_ho FROM (SELECT khoa FROM qlvt_ls_tam GROUP BY khoa HAVING count(*) > 1) m;
  SELECT count(*) INTO n_giu FROM qlvt_ls_tam t
    JOIN public.qlvt_ls_giay s ON s."matTaiLanId" IS NULL AND s."khoa" = t.khoa AND s."vanTay" = t.van_tay
      AND s."duLieu" = t.anh AND s."soBan" = t.so;
  n_moi := n_ban - n_giu;
  SELECT count(*) INTO n_mat FROM public.qlvt_ls_giay s
    WHERE s."matTaiLanId" IS NULL AND NOT EXISTS (SELECT 1 FROM qlvt_ls_tam t
      WHERE t.khoa = s."khoa" AND t.van_tay = s."vanTay" AND t.anh = s."duLieu" AND t.so = s."soBan");

  INSERT INTO public.qlvt_ls_quan_sat ("lanDongBoId", "lucLay", "phienBanKhoa", "phienBanVanTay", "apDung", "lyDo",
    "soDong", "soThieuKhoa", "soBan", "soGiu", "soMoi", "soMat", "soMoHo")
  VALUES (p_lan, d."lucKetThucLay", 1, 1, true, NULL, n_dong, n_thieu, n_ban, n_giu, n_moi, n_mat, n_mo_ho);

  -- Đóng bản không còn thấy y hệt (lần thấy cuối = quan sát áp dụng trước; có bản mở thì chắc chắn đã có quan sát trước).
  UPDATE public.qlvt_ls_giay s SET "matTaiLanId" = p_lan, "thayCuoiLanId" = truoc_id
  WHERE s."matTaiLanId" IS NULL AND NOT EXISTS (SELECT 1 FROM qlvt_ls_tam t
    WHERE t.khoa = s."khoa" AND t.van_tay = s."vanTay" AND t.anh = s."duLieu" AND t.so = s."soBan");
  -- Mở bản mới (sau khi đóng, nên cùng khoá + vân tay đổi số bản không vướng chỉ mục duy nhất).
  INSERT INTO public.qlvt_ls_giay ("loai", "khoa", "vanTay", "phienBanKhoa", "phienBanVanTay", "duLieu", "soBan", "thayDauLanId")
  SELECT t.loai, t.khoa, t.van_tay, 1, 1, t.anh, t.so, p_lan FROM qlvt_ls_tam t
  WHERE NOT EXISTS (SELECT 1 FROM public.qlvt_ls_giay s WHERE s."matTaiLanId" IS NULL AND s."khoa" = t.khoa
    AND s."vanTay" = t.van_tay AND s."duLieu" = t.anh AND s."soBan" = t.so);

  DROP TABLE qlvt_ls_tam;
  PERFORM set_config('qlvt.ls_dang_ghi', '', true);
  RETURN 'AP_DUNG';
END $$;

-- ============================================================================
-- Trạng thái tại ĐÚNG một quan sát áp dụng. p_lan không phải quan sát áp dụng (chưa ghi, CU_HON, THIEU_KHOA) → LỖI, không
-- trả tập rỗng và không lùi về quan sát trước (Codex 065 vòng 2 #1, #2). Tầng ứng dụng: lần đang công bố không có quan sát áp
-- dụng thì hiện "không xác định" kèm lý do; nếu cho xem quan sát áp dụng gần nhất thì PHẢI ghi rõ mã lần và thời điểm lấy của
-- quan sát đó, không gọi là trạng thái tại lần công bố; khoảng giữa hai quan sát áp dụng không suy là giấy còn liên tục.
-- Bản còn sống tại O: thấy đầu không sau O và (chưa mất hoặc mất sau O), theo thứ tự (lucLay, lanDongBoId).
-- moHo = khoá có từ 2 bản còn sống tại O. Không lộ gì của quan sát sau O.
-- ============================================================================
CREATE FUNCTION public.qlvt_ls_tai(p_lan bigint)
RETURNS TABLE (id bigint, loai text, khoa text, "duLieu" jsonb, "soBan" integer, "thayDauLanId" bigint, "moHo" boolean)
LANGUAGE plpgsql STABLE AS $$
#variable_conflict use_column
DECLARE
  ly_do text;
BEGIN
  SELECT coalesce(q."lyDo", 'AP_DUNG') INTO ly_do FROM public.qlvt_ls_quan_sat q WHERE q."lanDongBoId" = p_lan;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Lần % chưa có quan sát lịch sử giấy: trạng thái không xác định', p_lan USING ERRCODE = 'no_data_found';
  ELSIF ly_do <> 'AP_DUNG' THEN
    RAISE EXCEPTION 'Lần % không được áp dụng vào lịch sử (%): trạng thái không xác định', p_lan, split_part(ly_do, ':', 1)
      USING ERRCODE = 'no_data_found';
  END IF;
  RETURN QUERY
  WITH o AS (SELECT q."lucLay", q."lanDongBoId" FROM public.qlvt_ls_quan_sat q WHERE q."lanDongBoId" = p_lan AND q."apDung"),
  song AS (
    SELECT s.* FROM public.qlvt_ls_giay s
    JOIN public.qlvt_ls_quan_sat a ON a."lanDongBoId" = s."thayDauLanId"
    LEFT JOIN public.qlvt_ls_quan_sat m ON m."lanDongBoId" = s."matTaiLanId", o
    WHERE (a."lucLay", a."lanDongBoId") <= (o."lucLay", o."lanDongBoId")
      AND (s."matTaiLanId" IS NULL OR (m."lucLay", m."lanDongBoId") > (o."lucLay", o."lanDongBoId"))
  )
  SELECT s.id, s.loai, s.khoa, s."duLieu", s."soBan", s."thayDauLanId", count(*) OVER (PARTITION BY s.khoa) > 1
  FROM song s;
END $$;

COMMENT ON TABLE public.qlvt_ls_quan_sat IS 'VT-12: mỗi danh sách giấy QLVT nhận được là một quan sát; apDung = false khi không mới hơn (CU_HON) hoặc có dòng thiếu khoá (THIEU_KHOA) (migration 065)';
COMMENT ON TABLE public.qlvt_ls_giay IS 'VT-12: lịch sử giấy QLVT theo (khoá, ảnh, số bản), bất biến trừ một lần đóng; trạng thái tại một quan sát: qlvt_ls_tai(lan); không bị dọn (migration 065)';

COMMIT;

-- ============================================================================
-- BƯỚC RIÊNG, CẦN DUYỆT (không chạy cùng migration): dựng lịch sử từ các danh sách còn giữ, theo thứ tự (lucKetThucLay, mã lần).
-- MỖI DANH SÁCH MỘT GIAO DỊCH (Codex #7): không giữ khoá suốt cả loạt, lỗi ở một lần không hoàn tác các lần trước; chạy lại
-- an toàn (lần đã ghi bị bỏ qua nhờ điều kiện NOT EXISTS). Chạy lúc không có lượt nhận danh sách.
-- Đo CSDL thật 07/12/2026: 7 danh sách còn giữ (#6..#12, ~16.250 dòng mỗi danh sách); bản sao: ~3,4 s lần đầu, ~2 s mỗi lần sau.
-- Mốc bắt đầu quan sát = danh sách cũ nhất còn giữ; trước đó là "không biết".
--   Lấy danh sách:  SELECT l."lanDongBoId" FROM public.qlvt_ds_lan l WHERE NOT l."daDonDong"
--                     AND NOT EXISTS (SELECT 1 FROM public.qlvt_ls_quan_sat q WHERE q."lanDongBoId" = l."lanDongBoId")
--                   ORDER BY l."lucKetThucLay", l."lanDongBoId";
--   Với từng mã:    BEGIN; SELECT public.qlvt_ls_ghi(<mã>); COMMIT;
-- ============================================================================
