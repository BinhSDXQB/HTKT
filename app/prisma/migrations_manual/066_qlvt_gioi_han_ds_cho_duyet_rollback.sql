-- ============================================================================
-- Hoàn tác migration 066 (v1, 08/12/2026): trả hàm qlvt_ds_lan_bv về đúng bản 062_v1 và bỏ hàm dấu phiên bản.
-- Không đổi dữ liệu. Danh sách đã dọn dưới 066 VẪN ở trạng thái đã dọn (dọn là một chiều).
-- CỐ Ý GIỮ hai hàng rào qlvt_lan_ds_da_don, qlvt_phien_ds_da_don (Codex 066 #2): bỏ chúng thì mã cũ hoặc lệnh SQL tay có
--   thể công bố một lần chờ duyệt đã bị dọn → trang danh sách trống. Dưới quy tắc 062 hai hàng rào chỉ chặn thêm, không đổi
--   hành vi hợp lệ nào. Muốn bỏ hẳn: chỉ sau khi mọi lần CHO_DUYET đã dọn đều bị từ chối, chạy tay
--   DROP TRIGGER qlvt_lan_ds_da_don ON qlvt_lan_dong_bo; DROP TRIGGER qlvt_phien_ds_da_don ON qlvt_phien_hien_hanh; rồi DROP 2 hàm.
-- PHẢI bỏ hai hàng rào (lệnh trên) TRƯỚC khi hoàn tác 062: hai hàm đọc qlvt_ds_lan, gỡ 062 rồi thì mọi lần duyệt / đổi
--   con trỏ phiên sẽ lỗi "relation qlvt_ds_lan does not exist" (bắt được khi thử trên bản sao 08/12/2026).
-- Sau hoàn tác, ứng dụng tự quay về quy tắc cũ (không dọn lần chờ duyệt) vì không còn qlvt_066_phien_ban().
-- ============================================================================

BEGIN;
SET LOCAL lock_timeout = '5s';

DROP FUNCTION IF EXISTS public.qlvt_066_phien_ban();

-- Bản hàm của 062_v1 (chép nguyên văn từ app/prisma/migrations_manual/062_qlvt_danh_sach.sql).
-- qlvt_ds_lan: chèn có điều kiện; chỉ được đánh dấu dọn dòng; không xoá.
CREATE OR REPLACE FUNCTION public.qlvt_ds_lan_bv() RETURNS trigger LANGUAGE plpgsql AS $$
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

COMMIT;
