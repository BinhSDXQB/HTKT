-- ============================================================================
-- BẢN NHÁP v2 (sau phản biện Codex) — CHƯA DUYỆT, CHƯA ÁP VÀO CSDL THẬT. Không đặt vào
-- app/prisma/migrations_manual cho đến khi được duyệt.
--
-- Migration 055 — Đưa các dự án GPMB vào bảng projects và nối projectId (bước E7, quy tắc M4)
--
-- ĐIỀU KIỆN DUYỆT: chỉ áp khi người dùng đã quyết "projects là nguồn chủ dự án"
-- (đang là ĐỀ XUẤT trong DATA_MAPPING_RULES.md M4) và đã xác nhận 3 giá trị gán
-- dưới đây. Chưa có quyết định thì KHÔNG áp.
--
-- Vì sao: bảng projects rỗng trong khi 36 dự án GPMB đường sắt tốc độ cao nằm ở
-- ds_du_an_gpmb; công việc, mốc tiến độ, mô hình BIM muốn gắn vào dự án thì không
-- có dòng nào để trỏ tới. Migration tạo mỗi dự án GPMB một dòng projects và ghi
-- ds_du_an_gpmb."projectId".
--
-- Giá trị gán (ĐỀ XUẤT, cần người dùng xác nhận vì ds_du_an_gpmb không có các cột này):
--   - domain = GIAO_THONG  (cột bắt buộc; dự án phục vụ đường sắt tốc độ cao);
--   - type   = KHAC        (GPMB không phải xây mới / cải tạo / bảo trì);
--   - status = CHUAN_BI    (giá trị mặc định của bảng; trạng thái thật: CHƯA BIẾT).
--     Hệ quả phải được chấp nhận khi duyệt: mọi thống kê theo trạng thái sẽ đếm 36
--     dự án này là "chuẩn bị". Enum ProjectStatus không có giá trị "chưa xác định".
-- Chép nguyên văn: projectCode = "maDuAn", name = "tenDuAn", investor = "chuDauTu".
-- KHÔNG chép: tiền (tongNhuCau, keHoach2628... — chưa rõ đơn vị tính, số liệu tiền
-- vẫn chỉ ở ds_du_an_gpmb), wardId (M4: không suy địa bàn từ tên dự án), ngày, quyết định.
--
-- Mã dòng projects = 'gpmb_' || "maDuAn": suy được từ mã dự án, không phụ thuộc id
-- của ds_du_an_gpmb (script import-duong-sat.mjs TRUNCATE rồi sinh id mới mỗi lần chạy).
--
-- CẢNH BÁO: chạy lại import-duong-sat.mjs SAU migration này sẽ xoá cả 36 liên kết
-- (script chèn lại không có "projectId"), projects vẫn còn, và 055 không chạy lại
-- được. Trước khi áp 055 phải sửa script để giữ "projectId" theo mã dự án, hoặc
-- cấm chạy lại script. Nối lại bằng tay khi cần:
--   UPDATE ds_du_an_gpmb SET "projectId" = 'gpmb_' || "maDuAn" WHERE "projectId" IS NULL
--     AND EXISTS (SELECT 1 FROM projects p WHERE p.id = 'gpmb_' || "maDuAn");
--
-- Tác động nhìn thấy trên ứng dụng: trang /dashboard/du-an và báo cáo xuất
-- (api/export/bao-cao) sẽ hiện thêm các dự án này.
--
-- Không tự khớp: nếu projects đã có dòng trùng projectCode với một dự án GPMB chưa
-- nối thì TỪ CHỐI toàn bộ; trường hợp đó phải qua đối soát, không tự nối.
-- "updatedAt" của ds_du_an_gpmb được giữ nguyên (nối là thao tác hệ thống).
-- Migration MỘT LẦN: bảng nhật ký projects_mig055_log đã tồn tại thì từ chối.
-- Hoàn tác: 055_gpmb_vao_projects_rollback.NHAP.sql (theo bảng nhật ký).
-- ============================================================================

BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

DO $$
BEGIN
  IF to_regclass('public.projects_mig055_log') IS NOT NULL THEN
    RAISE EXCEPTION 'mig055: bảng nhật ký projects_mig055_log đã tồn tại. Migration đã áp.';
  END IF;
END $$;

-- Chặn ghi đồng thời vào hai bảng trong lúc kiểm và nối (vẫn cho đọc).
LOCK TABLE public.ds_du_an_gpmb, public.projects IN SHARE ROW EXCLUSIVE MODE;

DO $$
DECLARE
  n BIGINT;
BEGIN
  SELECT count(*) INTO n FROM public.ds_du_an_gpmb
   WHERE "projectId" IS NULL AND ("maDuAn" IS NULL OR btrim("maDuAn") = '' OR "maDuAn" <> btrim("maDuAn"));
  IF n > 0 THEN
    RAISE EXCEPTION 'mig055: % dự án GPMB chưa nối mà thiếu mã dự án hoặc mã có khoảng trắng thừa; bổ sung mã trước', n;
  END IF;
  SELECT count(*) INTO n FROM public.ds_du_an_gpmb g
   WHERE g."projectId" IS NULL
     AND EXISTS (SELECT 1 FROM public.projects p
                  WHERE p."projectCode" = g."maDuAn" OR p.id = 'gpmb_' || g."maDuAn");
  IF n > 0 THEN
    RAISE EXCEPTION 'mig055: % dự án GPMB trùng mã với dòng đã có trong projects; phải đối soát tay, không tự nối', n;
  END IF;
  SELECT count(*) INTO n FROM public.ds_du_an_gpmb WHERE "projectId" IS NULL;
  IF n = 0 THEN
    RAISE EXCEPTION 'mig055: không có dự án GPMB nào chưa nối; không có việc để làm';
  END IF;
END $$;

CREATE TABLE public.projects_mig055_log (
  ma_du_an   TEXT PRIMARY KEY,
  gpmb_id    TEXT NOT NULL UNIQUE,
  project_id TEXT NOT NULL UNIQUE,
  ban_chup   JSONB NOT NULL,      -- nguyên dòng projects ngay sau khi tạo; hoàn tác so với ảnh này
  tao_luc   TIMESTAMPTZ NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.projects_mig055_log IS
  'Nhật ký migration 055: dòng projects nào do migration tạo và nối với dự án GPMB nào. Dùng cho hoàn tác.';

INSERT INTO public.projects (id, "projectCode", name, domain, type, status, investor, notes, "createdAt", "updatedAt")
SELECT 'gpmb_' || g."maDuAn", g."maDuAn", g."tenDuAn",
       'GIAO_THONG'::"InfrastructureDomain", 'KHAC'::"ProjectType", 'CHUAN_BI'::"ProjectStatus",
       g."chuDauTu",
       'Tạo từ danh sách dự án GPMB (migration 055). Lĩnh vực, loại, trạng thái là giá trị gán mặc định, chưa được xác nhận.',
       CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
  FROM public.ds_du_an_gpmb g
 WHERE g."projectId" IS NULL;

INSERT INTO public.projects_mig055_log (ma_du_an, gpmb_id, project_id, ban_chup)
SELECT g."maDuAn", g.id, p.id, to_jsonb(p)
  FROM public.ds_du_an_gpmb g
  JOIN public.projects p ON p.id = 'gpmb_' || g."maDuAn"
 WHERE g."projectId" IS NULL;

UPDATE public.ds_du_an_gpmb g
   SET "projectId" = l.project_id
  FROM public.projects_mig055_log l
 WHERE g.id = l.gpmb_id AND g."projectId" IS NULL;

-- Tự kiểm trước COMMIT.
DO $$
DECLARE
  n_log BIGINT; n_prj BIGINT; n_noi BIGINT; n_sai BIGINT; n_con BIGINT;
BEGIN
  SELECT count(*) INTO n_log FROM public.projects_mig055_log;
  SELECT count(*) INTO n_prj FROM public.projects p JOIN public.projects_mig055_log l ON l.project_id = p.id;
  SELECT count(*) INTO n_noi FROM public.ds_du_an_gpmb g JOIN public.projects_mig055_log l ON l.gpmb_id = g.id AND g."projectId" = l.project_id;
  SELECT count(*) INTO n_sai FROM public.ds_du_an_gpmb g JOIN public.projects p ON p.id = g."projectId"
   WHERE p."projectCode" IS DISTINCT FROM g."maDuAn" OR p.name IS DISTINCT FROM g."tenDuAn";
  SELECT count(*) INTO n_con FROM public.ds_du_an_gpmb g
   WHERE g."projectId" IS NULL OR NOT EXISTS (SELECT 1 FROM public.projects p WHERE p.id = g."projectId");
  IF n_log = 0 OR n_prj <> n_log OR n_noi <> n_log OR n_sai <> 0 OR n_con <> 0 THEN
    RAISE EXCEPTION 'mig055 tự kiểm: nhật ký %, projects tạo %, đã nối %, nối lệch mã/tên %, còn chưa nối hoặc trỏ hỏng %',
      n_log, n_prj, n_noi, n_sai, n_con;
  END IF;
END $$;

COMMIT;
