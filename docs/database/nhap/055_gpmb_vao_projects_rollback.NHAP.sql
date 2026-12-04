-- BẢN NHÁP v1. Hoàn nguyên migration 055 theo bảng nhật ký projects_mig055_log:
-- đặt ds_du_an_gpmb."projectId" về NULL, xoá các dòng projects do 055 tạo, xoá nhật ký.
--
-- Từ chối (không đổi gì) nếu một dòng projects do 055 tạo:
--   - đã bị sửa sau migration: bất kỳ cột nào khác ảnh chụp ban_chup trong nhật ký
--     (bản v2; không dựa vào "updatedAt", vì SQL thô có thể sửa mà không đổi nó);
--   - đang được nơi khác dùng: project_milestones, bim_models."projectId", cong_viec."duAnId".
-- Khi đó dòng ấy đã là dữ liệu của người dùng; phải xử lý tay có chủ ý.
-- Dòng ds_du_an_gpmb mà "projectId" đã bị đổi sang giá trị khác thì KHÔNG bị đụng.
-- Sau khi gỡ nối, nếu vẫn còn dòng ds_du_an_gpmb trỏ vào dự án sắp xoá (mã dự án đã
-- bị đổi, hoặc người dùng nối thêm dòng khác) thì TỪ CHỐI, không để lại con trỏ hỏng.
-- Nếu ds_du_an_gpmb đã bị nhập lại (import-duong-sat.mjs TRUNCATE, id mới) thì nối
-- theo mã dự án, không theo id cũ.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

DO $$
BEGIN
  IF to_regclass('public.projects_mig055_log') IS NULL THEN
    RAISE EXCEPTION 'Dừng hoàn tác 055: không có bảng nhật ký projects_mig055_log (chưa áp hoặc đã hoàn tác)';
  END IF;
END $$;

LOCK TABLE public.ds_du_an_gpmb, public.projects, public.project_milestones, public.bim_models, public.cong_viec
  IN SHARE ROW EXCLUSIVE MODE;

DO $$
DECLARE
  n BIGINT;
BEGIN
  SELECT count(*) INTO n FROM public.projects_mig055_log l JOIN public.projects p ON p.id = l.project_id
   WHERE to_jsonb(p) IS DISTINCT FROM l.ban_chup;
  IF n > 0 THEN
    RAISE EXCEPTION 'Dừng hoàn tác 055: % dự án đã bị sửa sau migration', n;
  END IF;
  SELECT (SELECT count(*) FROM public.project_milestones m JOIN public.projects_mig055_log l ON l.project_id = m."projectId")
       + (SELECT count(*) FROM public.bim_models b JOIN public.projects_mig055_log l ON l.project_id = b."projectId")
       + (SELECT count(*) FROM public.cong_viec c JOIN public.projects_mig055_log l ON l.project_id = c."duAnId")
    INTO n;
  IF n > 0 THEN
    RAISE EXCEPTION 'Dừng hoàn tác 055: % bản ghi (mốc tiến độ / BIM / công việc) đang gắn vào dự án do 055 tạo', n;
  END IF;
END $$;

UPDATE public.ds_du_an_gpmb g
   SET "projectId" = NULL
  FROM public.projects_mig055_log l
 WHERE g."maDuAn" = l.ma_du_an AND g."projectId" = l.project_id;

DO $$
DECLARE
  n BIGINT;
BEGIN
  SELECT count(*) INTO n FROM public.ds_du_an_gpmb g JOIN public.projects_mig055_log l ON l.project_id = g."projectId";
  IF n > 0 THEN
    RAISE EXCEPTION 'Dừng hoàn tác 055: còn % dòng ds_du_an_gpmb trỏ vào dự án do 055 tạo (mã dự án đã đổi hoặc nối thêm bằng tay)', n;
  END IF;
END $$;

DELETE FROM public.projects p USING public.projects_mig055_log l WHERE p.id = l.project_id;

DROP TABLE public.projects_mig055_log;
COMMIT;
