-- ============================================================================
-- Migration 066 (v1, 08/12/2026) — GIỚI HẠN DANH SÁCH GIẤY CỦA LẦN CHỜ DUYỆT (VT-12 B2).
-- Người dùng duyệt viết B2 ngày 08/12/2026 (C2 = có, K = 3) và duyệt áp 08/12/2026 → chuyển từ docs/database/nhap sang đây;
--   AutoDeploy tự pg_dump rồi áp khi push main. Đã thử trên bản sao ql_htkt_thu051 (25/25). CSDL thật đã có 062 (sổ AutoDeploy).
-- Cần migration 062 (dấu 062_v1). Nghiên cứu: docs/qlvt/NGHIEN_CUU_CSDL_QLVT_BO_SUNG.md (B2, C2, C3).
-- Hoàn tác: 066_qlvt_gioi_han_ds_cho_duyet_rollback.sql.
--
-- Lý do: trigger 062 (qlvt_ds_lan_bv) cấm dọn danh sách của MỌI lần đang chờ duyệt, nên khi không ai duyệt thì mỗi lần
--   đồng bộ thêm khoảng 3,3 MB, không giới hạn (đo 07/12/2026: 7 danh sách, 23 MB).
--
-- Thay đổi (chỉ hàm trigger, không đổi bảng, không đổi dữ liệu):
--   1. qlvt_ds_lan_bv: cho dọn danh sách của lần CHO_DUYET khi đã có ít nhất 3 lần CHO_DUYET KHÁC mới hơn (id lớn hơn)
--      còn giữ danh sách. Lần đang công bố vẫn không bao giờ bị dọn. Các quy tắc khác giữ nguyên như 062.
--   2. Trigger mới qlvt_lan_ds_da_don trên qlvt_lan_dong_bo: không cho chuyển CHO_DUYET → OK (công bố) khi danh sách giấy
--      của lần đó đã dọn — nếu không, trang danh sách / hiệu chỉnh của lần công bố sẽ trống mà không rõ lý do.
--      Lần không kèm danh sách (gói v2, gửi danh sách lỗi) vẫn duyệt được như trước. Trigger qlvt_phien_ds_da_don trên
--      qlvt_phien_hien_hanh: con trỏ phiên không trỏ tới lần đã dọn (kể cả "QUAY_VE:"). Bản hoàn tác GIỮ hai trigger này.
--   3. qlvt_066_phien_ban() = '066_v1' để ứng dụng biết đã cài (chưa cài thì ứng dụng giữ quy tắc cũ của 062).
--
-- Số 3 phải khớp SO_LAN_CHO_DUYET_GIU trong app/lib/qlvt/danh-sach-may-chu.ts.
-- Giới hạn: trigger không chống được chủ bảng hoặc vai trò tắt được trigger. Đếm "lần mới hơn" theo id (thứ tự nhận).
-- ============================================================================

BEGIN;
SET LOCAL lock_timeout = '5s';

DO $$ BEGIN
  IF to_regprocedure('public.qlvt_062_phien_ban()') IS NULL OR public.qlvt_062_phien_ban() <> '062_v1' THEN
    RAISE EXCEPTION 'Cần migration 062 (dấu 062_v1) trước 066';
  END IF;
  IF to_regprocedure('public.qlvt_066_phien_ban()') IS NOT NULL THEN
    RAISE EXCEPTION 'Đã cài 066: migration chỉ cài một lần';
  END IF;
END $$;

CREATE FUNCTION public.qlvt_066_phien_ban() RETURNS text LANGUAGE sql IMMUTABLE AS $$ SELECT '066_v1'::text $$;

-- 1. Thay hàm trigger qlvt_ds_lan (trigger qlvt_ds_lan_bv của 062 giữ nguyên, trỏ vào hàm này).
CREATE OR REPLACE FUNCTION public.qlvt_ds_lan_bv() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  l public.qlvt_lan_dong_bo%ROWTYPE;
  so_moi_hon integer;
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
  IF EXISTS (SELECT 1 FROM public.qlvt_phien_hien_hanh p WHERE p."lanDongBoId" = OLD."lanDongBoId") THEN
    RAISE EXCEPTION 'Không dọn danh sách của lần đang công bố (%)', OLD."lanDongBoId";
  END IF;
  -- Khoá dòng lần đồng bộ: việc duyệt (UPDATE trangThai) cùng lúc phải chờ, không chạy đua "dọn rồi công bố".
  SELECT * INTO l FROM public.qlvt_lan_dong_bo WHERE "id" = OLD."lanDongBoId" FOR UPDATE;
  IF l."trangThai" = 'CHO_DUYET' THEN
    SELECT count(*) INTO so_moi_hon
    FROM public.qlvt_ds_lan d JOIN public.qlvt_lan_dong_bo x ON x."id" = d."lanDongBoId"
    WHERE d."lanDongBoId" > OLD."lanDongBoId" AND NOT d."daDonDong" AND x."trangThai" = 'CHO_DUYET';
    IF so_moi_hon < 3 THEN
      RAISE EXCEPTION 'Không dọn danh sách của lần chờ duyệt % (chỉ dọn khi đã có 3 lần chờ duyệt mới hơn còn danh sách)',
        OLD."lanDongBoId";
    END IF;
  END IF;
  NEW."donDongLuc" := clock_timestamp();
  RETURN NEW;
END $$;

-- 2. Không công bố lần đã dọn danh sách. Hai hàng rào (trạng thái → OK; con trỏ phiên trỏ tới lần đã dọn, kể cả
--    "QUAY_VE:" về một lần OK cũ đã dọn theo quy tắc 062 — Codex 066 #1). CREATE OR REPLACE + DROP TRIGGER IF EXISTS vì
--    bản hoàn tác CỐ Ý GIỮ hai hàng rào này (dọn là một chiều; Codex 066 #2), nên cài lại 066 gặp sẵn chúng.
CREATE OR REPLACE FUNCTION public.qlvt_lan_ds_da_don() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."trangThai" = 'OK' AND OLD."trangThai" IS DISTINCT FROM 'OK'
     AND EXISTS (SELECT 1 FROM public.qlvt_ds_lan d WHERE d."lanDongBoId" = NEW."id" AND d."daDonDong") THEN
    RAISE EXCEPTION 'Danh sách giấy của lần % đã dọn (chỉ giữ 3 lần chờ duyệt mới nhất): không công bố được, hãy từ chối và duyệt lần mới hơn',
      NEW."id";
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS qlvt_lan_ds_da_don ON public.qlvt_lan_dong_bo;
CREATE TRIGGER qlvt_lan_ds_da_don BEFORE UPDATE OF "trangThai" ON public.qlvt_lan_dong_bo
  FOR EACH ROW EXECUTE FUNCTION public.qlvt_lan_ds_da_don();

CREATE OR REPLACE FUNCTION public.qlvt_phien_ds_da_don() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF (TG_OP = 'INSERT' OR NEW."lanDongBoId" IS DISTINCT FROM OLD."lanDongBoId")
     AND EXISTS (SELECT 1 FROM public.qlvt_ds_lan d WHERE d."lanDongBoId" = NEW."lanDongBoId" AND d."daDonDong") THEN
    RAISE EXCEPTION 'Danh sách giấy của lần % đã dọn: không đặt làm phiên công bố', NEW."lanDongBoId";
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS qlvt_phien_ds_da_don ON public.qlvt_phien_hien_hanh;
CREATE TRIGGER qlvt_phien_ds_da_don BEFORE INSERT OR UPDATE ON public.qlvt_phien_hien_hanh
  FOR EACH ROW EXECUTE FUNCTION public.qlvt_phien_ds_da_don();

-- Thứ tự khoá (Codex 066 #3, ghi nhận): dọn khoá dòng qlvt_ds_lan rồi dòng qlvt_lan_dong_bo; duyệt khoá dòng lần rồi chỉ
-- ĐỌC qlvt_ds_lan. Mọi đường ghi của ứng dụng (nhận danh sách, duyệt) cùng lấy khoá tư vấn KHOA_DONG_BO nên không chờ vòng.
-- Đường ghi mới vào hai bảng này phải lấy cùng khoá tư vấn, hoặc khoá theo thứ tự ds_lan → lan_dong_bo.

COMMIT;
