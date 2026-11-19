-- Hoàn tác migration 059 (NHÁP). Xoá bảng tệp đính kèm hồ sơ đánh giá năm.
-- CẢNH BÁO: mất liên kết tới tệp đã tải lên (tệp trên đĩa trong DANH_GIA_MINH_CHUNG_DIR vẫn còn).
-- Sao lưu trước: pg_dump -t public.office_year_attachments.
BEGIN;
DROP TABLE IF EXISTS public.office_year_attachments;
COMMIT;
