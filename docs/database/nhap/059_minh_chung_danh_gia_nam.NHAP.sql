-- ============================================================================
-- BẢN NHÁP — CHƯA DUYỆT, CHƯA ÁP VÀO CSDL THẬT. Cần migration 058 đã áp trước.
-- Chỉ thử trên bản sao (tên CSDL chứa "thu") sau khi người dùng đồng ý.
--
-- Migration 059 — Tệp đính kèm (minh chứng) của hồ sơ đánh giá cuối năm (bổ sung PATCH V7.1.1)
--
-- Vì sao: V7.1.1 chỉ ĐẾM số tệp đính kèm ở Công việc (congViec.dinhKem), không đọc nội dung, và hồ sơ
-- cá nhân / hồ sơ tập thể phòng không có chỗ đính kèm. Bảng này giữ tệp do CÁ NHÂN hoặc PHÒNG tải lên
-- cùng chữ trích được và kết quả phân tích CỤC BỘ (không gửi ra dịch vụ AI ngoài).
--
-- Quyết định thiết kế:
--   - Mỗi tệp thuộc ĐÚNG MỘT hồ sơ: hồ sơ cá nhân (reviewId) HOẶC hồ sơ tập thể phòng (deptReviewId) — CHECK.
--   - Tệp nằm trên đĩa máy chủ (thư mục cấu hình DANH_GIA_MINH_CHUNG_DIR), CSDL chỉ giữ đường dẫn tương đối
--     + sha256 (phát hiện cùng một tệp dùng cho nhiều người) + chữ trích (giới hạn ở tầng ứng dụng).
--   - Xoá mềm (deletedAt + người xoá + lý do); không xoá cứng tệp trên đĩa khi xoá mềm.
--   - phanTich jsonb: kết quả hàm thuần lib/danh-gia-nam/minh-chung.ts (tính lại được bất kỳ lúc nào).
--   - Xoá hồ sơ (cứng) thì tệp đi theo (CASCADE) như bảng nhật ký; vận hành thường không xoá cứng hồ sơ.
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.office_year_attachments (
  "id"            text PRIMARY KEY,
  "reviewId"      text        REFERENCES public.office_year_reviews("id") ON DELETE CASCADE,
  "deptReviewId"  text        REFERENCES public.office_year_dept_reviews("id") ON DELETE CASCADE,
  "nam"           integer     NOT NULL,
  "loai"          text        NOT NULL DEFAULT 'MINH_CHUNG',
  "congViecId"    text,
  "moTa"          text,
  "tenTep"        text        NOT NULL,
  "duoiTep"       text        NOT NULL,
  "kichThuoc"     integer     NOT NULL,
  "sha256"        text        NOT NULL,
  "duongDan"      text        NOT NULL,
  "trangThaiDoc"  text        NOT NULL,
  "ghiChuDoc"     text,
  "soTrang"       integer,
  "noiDungTrich"  text,
  "phanTich"      jsonb       NOT NULL DEFAULT '{}'::jsonb,
  "taiLenById"    text        REFERENCES public.users("id") ON DELETE SET NULL,
  "createdAt"     timestamptz NOT NULL DEFAULT now(),
  "deletedAt"     timestamptz,
  "deletedById"   text        REFERENCES public.users("id") ON DELETE SET NULL,
  "lyDoXoa"       text,
  CONSTRAINT office_year_attachments_mot_ho_so_chk CHECK (("reviewId" IS NULL) <> ("deptReviewId" IS NULL)),
  CONSTRAINT office_year_attachments_nam_chk CHECK ("nam" BETWEEN 2000 AND 2100),
  CONSTRAINT office_year_attachments_loai_chk CHECK ("loai" IN
    ('BAO_CAO_CA_NHAN', 'MINH_CHUNG', 'BAO_CAO_PHONG', 'BIEN_BAN', 'KHAC')),
  CONSTRAINT office_year_attachments_doc_chk CHECK ("trangThaiDoc" IN ('DA_DOC', 'KHONG_DOC_DUOC', 'KHONG_HO_TRO')),
  CONSTRAINT office_year_attachments_kich_thuoc_chk CHECK ("kichThuoc" > 0),
  CONSTRAINT office_year_attachments_sha_chk CHECK ("sha256" ~ '^[0-9a-f]{64}$'),
  CONSTRAINT office_year_attachments_xoa_chk CHECK ("deletedAt" IS NULL OR "lyDoXoa" IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS office_year_attachments_review_idx ON public.office_year_attachments ("reviewId") WHERE "deletedAt" IS NULL;
CREATE INDEX IF NOT EXISTS office_year_attachments_dept_idx ON public.office_year_attachments ("deptReviewId") WHERE "deletedAt" IS NULL;
CREATE INDEX IF NOT EXISTS office_year_attachments_sha_nam_idx ON public.office_year_attachments ("sha256", "nam") WHERE "deletedAt" IS NULL;
CREATE INDEX IF NOT EXISTS office_year_attachments_tailen_idx ON public.office_year_attachments ("taiLenById");
CREATE INDEX IF NOT EXISTS office_year_attachments_deletedby_idx ON public.office_year_attachments ("deletedById");

COMMIT;

-- Việc ở tầng ứng dụng khi áp (KHÔNG nằm trong migration này):
--   - đặt DANH_GIA_MINH_CHUNG_DIR trong .env (mặc định C:\QLHTKT_MinhChung), thư mục NGOÀI thư mục web,
--     đưa vào phạm vi sao lưu cùng pg_dump;
--   - sổ đã áp: C:\Troly\deploy\applied_migrations.txt chỉ ghi sau khi duyệt và áp thật.
