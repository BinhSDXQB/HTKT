-- BẢN NHÁP v3 (sau phản biện Codex vòng 2). Hoàn nguyên migration 054: gỡ 3 trigger,
-- hàm fn_tang_version và 3 cột version.
--
-- MẤT DỮ LIỆU CÓ CHỦ Ý: số phiên bản của mọi dòng bị bỏ. Vì vậy:
--   - từ chối nếu tầng đồng bộ đã tồn tại (bảng dong_bo_thao_tac của bước E9). Lưu ý:
--     gỡ E9 trong CSDL không thu hồi được các thao tác đang nằm trên tablet; nếu đã
--     từng phát version cho tablet thì phải buộc mọi tablet tải lại toàn bộ sau khi
--     hoàn tác (việc của tầng ứng dụng);
--   - chỉ gỡ đúng thứ 054 tạo ra: mỗi bảng phải có ĐỦ bộ (cột version kiểu integer +
--     CHECK của 054 + trigger của 054 trỏ fn_tang_version). Cột version không kèm
--     trigger của 054 là của việc khác: từ chối, không xoá;
--   - từ chối nếu có index, ràng buộc khác, hoặc view dùng cột version. (DROP COLUMN
--     tự xoá index và ràng buộc cùng bảng có dùng cột, kể cả khi không ghi CASCADE,
--     nên phải tự kiểm trước; chỉ view mới làm DROP COLUMN tự lỗi.)
-- Chạy lại được: cả 3 bảng đều không còn gì của 054 thì không làm gì. Trạng thái lẫn
-- lộn (bảng có, bảng không) thì từ chối.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

-- Cùng khoá tuần tự hoá với 054 và 057 (xem 054): việc kiểm "đã có E9 chưa" bên dưới
-- không bị một phiên áp 057 chen vào giữa.
SELECT pg_advisory_xact_lock(hashtext('htkt_v72_dong_bo'));

LOCK TABLE public.cong_viec, public.htkt_doi_tuong, public.nghiep_vu_ban_ghi IN ACCESS EXCLUSIVE MODE;

DO $$
DECLARE
  b TEXT;
  rel OID;
  so_cot SMALLINT;
  co_cot BOOLEAN; co_trg BOOLEAN; co_chk BOOLEAN;
  n_du INT := 0; n_trong INT := 0;
  la TEXT;
BEGIN
  IF to_regclass('public.dong_bo_thao_tac') IS NOT NULL THEN
    RAISE EXCEPTION 'Dừng hoàn tác 054: đã có bảng dong_bo_thao_tac (bước E9). Hoàn tác E9 trước.';
  END IF;

  FOREACH b IN ARRAY ARRAY['htkt_doi_tuong', 'nghiep_vu_ban_ghi', 'cong_viec'] LOOP
    rel := ('public.' || quote_ident(b))::regclass;
    SELECT a.attnum INTO so_cot FROM pg_attribute a
     WHERE a.attrelid = rel AND a.attname = 'version' AND a.attnum > 0 AND NOT a.attisdropped
       AND a.atttypid = 'integer'::regtype;
    co_cot := FOUND;
    -- Nhận diện theo ĐỊNH NGHĨA, không chỉ theo tên: trigger đúng là BEFORE UPDATE FOR EACH ROW
    -- (tgtype 19), không điều kiện WHEN, không đối số, trỏ public.fn_tang_version; CHECK đúng
    -- một cột version và đúng biểu thức của 054.
    co_trg := EXISTS (SELECT 1 FROM pg_trigger t JOIN pg_proc p ON p.oid = t.tgfoid JOIN pg_namespace n ON n.oid = p.pronamespace
                       WHERE t.tgrelid = rel AND t.tgname = 'trg_' || b || '_tang_version'
                         AND p.proname = 'fn_tang_version' AND n.nspname = 'public'
                         AND t.tgtype = 19 AND t.tgqual IS NULL AND t.tgnargs = 0);
    co_chk := EXISTS (SELECT 1 FROM pg_constraint c
                       WHERE c.conrelid = rel AND c.conname = b || '_version_duong' AND c.contype = 'c'
                         AND c.conkey = ARRAY[so_cot] AND pg_get_constraintdef(c.oid) = 'CHECK ((version >= 1))');

    IF co_cot AND co_trg AND co_chk THEN
      n_du := n_du + 1;
      -- Không còn gì khác bám vào cột version. Quét MỌI loại phụ thuộc tới đúng cột này
      -- (index, ràng buộc, view, statistics mở rộng, cột sinh, policy, publication, điều
      -- kiện WHEN của trigger...), chỉ miễn CHECK của 054 và mặc định của chính cột.
      SELECT string_agg(DISTINCT x.ten, ', ') INTO la FROM (
        SELECT pg_describe_object(d.classid, d.objid, d.objsubid) AS ten
          FROM pg_depend d
         WHERE d.refclassid = 'pg_class'::regclass AND d.refobjid = rel AND d.refobjsubid = so_cot
           AND NOT (d.classid = 'pg_constraint'::regclass
                    AND d.objid = (SELECT c.oid FROM pg_constraint c WHERE c.conrelid = rel AND c.conname = b || '_version_duong'))
           AND NOT (d.classid = 'pg_attrdef'::regclass
                    AND d.objid = (SELECT ad.oid FROM pg_attrdef ad WHERE ad.adrelid = rel AND ad.adnum = so_cot))
        UNION ALL
        SELECT 'trigger ' || t.tgname FROM pg_trigger t
         WHERE t.tgrelid = rel AND NOT t.tgisinternal AND so_cot = ANY (t.tgattr::smallint[])
        UNION ALL
        -- Thân hàm trigger không để lại phụ thuộc trong danh mục. Dò chữ "version" trong mã
        -- nguồn hàm của các trigger KHÁC trên bảng: có thì dừng để người rà (phép dò thô,
        -- có thể báo thừa; không chứng minh được là không còn hàm nào khác đọc cột).
        SELECT 'thân hàm của trigger ' || t.tgname FROM pg_trigger t JOIN pg_proc p ON p.oid = t.tgfoid
         WHERE t.tgrelid = rel AND NOT t.tgisinternal AND t.tgname <> 'trg_' || b || '_tang_version'
           AND p.prosrc ILIKE '%version%'
      ) x;
      IF la IS NOT NULL THEN
        RAISE EXCEPTION 'Dừng hoàn tác 054: cột %.version đang được dùng bởi: %. Gỡ có chủ ý trước.', b, la;
      END IF;
    ELSIF NOT co_trg AND NOT co_chk
          AND NOT EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid = rel AND a.attname = 'version'
                           AND a.attnum > 0 AND NOT a.attisdropped) THEN
      n_trong := n_trong + 1;
    ELSE
      RAISE EXCEPTION 'Dừng hoàn tác 054: bảng % ở trạng thái lẫn lộn (cột version: %, trigger 054: %, CHECK 054: %). Cột version không do 054 tạo thì không xoá.',
        b, co_cot, co_trg, co_chk;
    END IF;
  END LOOP;

  IF n_du > 0 AND n_trong > 0 THEN
    RAISE EXCEPTION 'Dừng hoàn tác 054: % bảng còn đủ đối tượng của 054, % bảng không còn. Xử lý tay.', n_du, n_trong;
  END IF;

  IF n_du = 3 THEN
    DROP TRIGGER trg_htkt_doi_tuong_tang_version ON public.htkt_doi_tuong;
    DROP TRIGGER trg_nghiep_vu_ban_ghi_tang_version ON public.nghiep_vu_ban_ghi;
    DROP TRIGGER trg_cong_viec_tang_version ON public.cong_viec;
    DROP FUNCTION public.fn_tang_version();
    ALTER TABLE public.htkt_doi_tuong    DROP COLUMN version;
    ALTER TABLE public.nghiep_vu_ban_ghi DROP COLUMN version;
    ALTER TABLE public.cong_viec         DROP COLUMN version;
  END IF;
END $$;

COMMIT;
