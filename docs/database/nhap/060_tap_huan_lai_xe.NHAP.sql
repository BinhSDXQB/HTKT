-- ============================================================================
-- Migration 060 (NHÁP v3) — Tập huấn nghiệp vụ vận tải cho lái xe kinh doanh vận tải (QLVT, VT-02).
-- Trạng thái: NHÁP 01/12/2026, v3 sau Codex vòng 2. Chưa áp vào CSDL thật. Áp vào CSDL thật: HIGH, hỏi riêng.
-- Thiết kế: docs/qlvt/QLVT_BUOC1_TAP_HUAN_THIET_KE.md. Hàm tính: app/lib/qlvt/tap-huan.ts.
-- Căn cứ: NĐ 158/2024 Đ12 k1–k4; NĐ 218/2026 Đ4 (thay Đ12 k5–k7), hiệu lực 10/8/2026; mẫu GCN Phụ lục VI NĐ 158.
-- Hoàn tác: 060_tap_huan_lai_xe_rollback.NHAP.sql.
--
-- Chỉ THÊM 8 bảng + 7 hàm (6 hàm trigger, 1 hàm phụ tap_huan_dot_da_chot); không sửa bảng cũ, không đổi dữ liệu hiện có → tương thích ngược.
--
-- Quyết định thiết kế:
--   - Trạng thái đợt/lớp KHÔNG lưu cờ; suy ra từ dữ liệu (có QĐ tổ chức, có kết quả, có QĐ công nhận…).
--   - Học viên thuộc ĐỢT (dotId bắt buộc, KHÔNG đổi được); lớp gán sau khi tổng hợp danh sách (lopId có thể trống).
--     Khoá ngoại ghép buộc lớp, đơn vị đăng ký cùng đợt. dotId của lớp, QĐ, học viên; hocVienId của kết quả: bất biến
--     (chặn đường "chuyển sang đợt khác" làm lệch đợt giữa học viên và QĐ khi ghi đồng thời — Codex #3, #4).
--   - Mỗi lần kiểm tra là một dòng kết quả (lan = 1 lần đầu, 2+ kiểm tra lại). "Đạt" không lưu, suy từ diem >= 5.
--     Chuỗi lần liên tục: lần k+1 chỉ có khi lần k dưới 5 điểm (mỗi học viên mỗi đợt tối đa một kết quả đạt → một GCN).
--     Lần 1 trong khoảng ngày của đợt; lần 2+ sau lần trước và không sớm hơn ngày kết thúc + 6 ngày lịch (sàn chắc chắn
--     đúng vì 05 ngày làm việc kéo dài ít nhất 05 ngày; mốc chính xác theo lịch nghỉ do ứng dụng kiểm).
--   - QĐ công nhận là bảng riêng (có thể có QĐ bổ sung sau kiểm tra lại), không trước ngày kết thúc đợt.
--     Gắn QĐ vào kết quả chỉ khi: cùng đợt; QĐ không trước ngày kiểm tra; học viên đã có lớp, dự đủ số giờ học của lớp,
--     đủ họ tên, ngày sinh, địa chỉ thường trú, số định danh (các trường của mẫu Phụ lục VI).
--     KHOÁ theo từng kết quả: kết quả đã gắn QĐ thì không sửa, không xoá; học viên có kết quả đã công nhận thì không
--     sửa, không xoá; QĐ đã có kết quả gắn vào thì không sửa, không xoá.
--   - Hồ sơ đợt (lưu 05 năm từ ngày kết thúc): khi đợt đã có QĐ công nhận HOẶC đã có biên bản tổng kết thì không xoá
--     kết quả (kể cả người trượt), không sửa/xoá lớp; ngày biên bản đã ghi không đổi; không xoá cứng đợt có QĐ trong hạn.
--     Bản giấy (bài kiểm tra, biên bản) ghi nơi lưu ở "noiLuuHoSo".
--   - GCN gắn với MỘT kết quả đạt đã được công nhận; số GCN duy nhất. Định dạng số GCN chờ người dùng duyệt nên CSDL không
--     ép. Ngày cấp không sớm hơn 10/8/2026 và không sớm hơn ngày QĐ. Giá trị đến = ngày cấp + 05 năm − 01 ngày, CHECK
--     chính xác (cấp 29/02 → 28/02 năm thứ 5, khớp app/lib/qlvt/tap-huan.ts).
--   - Ghi đồng thời: trigger khoá dòng học viên (FOR UPDATE) trước mọi thay đổi kết quả, khoá QĐ/đợt (FOR SHARE) khi đọc
--     để kiểm; kiểm tra chạy sau khi đã có khoá (READ COMMITTED đọc lại bản mới nhất).
--   - Số định danh (CCCD) lưu nguyên để in GCN; che ở tầng ứng dụng, chỉ người trong tap_huan_phu_trach và quản trị
--     xem đủ (quyết định 8.6). Không có bảng nào cho AI ghi.
--   - Bảng truy cập bằng SQL thô (không thêm model Prisma), như 058.
-- ============================================================================

BEGIN;

-- 1. Đợt tập huấn (kế hoạch + văn bản thông báo + QĐ tổ chức + biên bản tổng kết)
CREATE TABLE IF NOT EXISTS public.tap_huan_dot (
  "id"                 text PRIMARY KEY,
  "ten"                text        NOT NULL,
  "toChucId"           text        NOT NULL REFERENCES public.to_chuc("id"),
  "ngayBatDau"         date        NOT NULL,
  "ngayKetThuc"        date        NOT NULL,
  "diaDiem"            text,
  "hinhThuc"           text        NOT NULL DEFAULT 'TRUC_TIEP',
  "kinhPhiHocVien"     numeric(14,0),
  "soVbThongBao"       text,
  "ngayThongBao"       date,
  "soQdToChuc"         text,
  "ngayQdToChuc"       date,
  "ngayBienBanTongKet" date,
  "noiLuuHoSo"         text,
  "ghiChu"             text,
  "daKhoaMem"          boolean     NOT NULL DEFAULT false,
  "createdById"        text        REFERENCES public.users("id") ON DELETE SET NULL,
  "createdAt"          timestamptz NOT NULL DEFAULT now(),
  "updatedAt"          timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tap_huan_dot_ngay_chk CHECK ("ngayKetThuc" >= "ngayBatDau"),
  CONSTRAINT tap_huan_dot_hinhthuc_chk CHECK ("hinhThuc" IN ('TRUC_TIEP', 'TRUC_TUYEN')),
  CONSTRAINT tap_huan_dot_kinhphi_chk CHECK ("kinhPhiHocVien" IS NULL OR ("kinhPhiHocVien" >= 0 AND "kinhPhiHocVien" <> 'NaN')),
  CONSTRAINT tap_huan_dot_thongbao_chk CHECK (("soVbThongBao" IS NULL) = ("ngayThongBao" IS NULL)),
  CONSTRAINT tap_huan_dot_qdtochuc_chk CHECK (("soQdToChuc" IS NULL) = ("ngayQdToChuc" IS NULL)),
  CONSTRAINT tap_huan_dot_bienban_chk CHECK ("ngayBienBanTongKet" IS NULL OR "ngayBienBanTongKet" >= "ngayKetThuc")
);
CREATE INDEX IF NOT EXISTS tap_huan_dot_tochuc_idx ON public.tap_huan_dot ("toChucId");
CREATE INDEX IF NOT EXISTS tap_huan_dot_batdau_idx ON public.tap_huan_dot ("ngayBatDau");
CREATE INDEX IF NOT EXISTS tap_huan_dot_createdby_idx ON public.tap_huan_dot ("createdById");

-- 2. Lớp (chia theo chuyên ngành; cán bộ tập huấn theo Đ12 k4; số giờ học thực tế của lớp, tối thiểu 22)
CREATE TABLE IF NOT EXISTS public.tap_huan_lop (
  "id"            text PRIMARY KEY,
  "dotId"         text        NOT NULL REFERENCES public.tap_huan_dot("id"),
  "ten"           text        NOT NULL,
  "chuyenNganh"   text        NOT NULL DEFAULT 'CHUNG',
  -- Số giờ học (không kể 02 giờ kiểm tra). Khung Đ12 k2: 04 bài = 22 giờ; lớp thực tế có thể dài hơn.
  "tongGioHoc"    numeric(5,2) NOT NULL DEFAULT 22,
  -- Mảng {hoTen, tieuChi: 'K4_A' | 'K4_B'} — điểm a hoặc b khoản 4 Điều 12 NĐ 158.
  "canBoTapHuan"  jsonb       NOT NULL DEFAULT '[]'::jsonb,
  "thoiKhoaBieu"  text,
  "createdAt"     timestamptz NOT NULL DEFAULT now(),
  "updatedAt"     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tap_huan_lop_chuyennganh_chk CHECK ("chuyenNganh" IN ('HANG_HOA', 'HANH_KHACH', 'CHUNG')),
  -- PostgreSQL xếp numeric NaN lớn hơn mọi số: phải loại tường minh (Codex vòng 2 #5).
  CONSTRAINT tap_huan_lop_gio_chk CHECK ("tongGioHoc" >= 22 AND "tongGioHoc" <> 'NaN'),
  CONSTRAINT tap_huan_lop_canbo_chk CHECK (jsonb_typeof("canBoTapHuan") = 'array')
);
CREATE INDEX IF NOT EXISTS tap_huan_lop_dot_idx ON public.tap_huan_lop ("dotId");
CREATE UNIQUE INDEX IF NOT EXISTS tap_huan_lop_dot_id_uq ON public.tap_huan_lop ("dotId", "id");

-- 3. Đơn vị KDVT gửi danh sách (nhận bằng văn bản/Excel; không có tài khoản đăng nhập — quyết định 8.4)
CREATE TABLE IF NOT EXISTS public.tap_huan_don_vi_dang_ky (
  "id"               text PRIMARY KEY,
  "dotId"            text        NOT NULL REFERENCES public.tap_huan_dot("id"),
  "tenDonVi"         text        NOT NULL,
  "soGiayPhepKd"     text,
  "ngayNhanDanhSach" date        NOT NULL,
  "ghiChu"           text,
  "createdAt"        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tap_huan_dvdk_dot_idx ON public.tap_huan_don_vi_dang_ky ("dotId");
CREATE UNIQUE INDEX IF NOT EXISTS tap_huan_dvdk_dot_id_uq ON public.tap_huan_don_vi_dang_ky ("dotId", "id");

-- 4. Học viên (lái xe). Được để trống ngày sinh, địa chỉ, số định danh khi lập nháp; bắt buộc đủ trước khi công nhận.
CREATE TABLE IF NOT EXISTS public.tap_huan_hoc_vien (
  "id"               text PRIMARY KEY,
  "dotId"            text        NOT NULL REFERENCES public.tap_huan_dot("id"),
  "lopId"            text,
  "dangKyId"         text,
  "hoTen"            text        NOT NULL,
  "ngaySinh"         date,
  "diaChiThuongTru"  text,
  "soDinhDanh"       text,
  "soGioDu"          numeric(5,2),
  "ghiChu"           text,
  "createdAt"        timestamptz NOT NULL DEFAULT now(),
  "updatedAt"        timestamptz NOT NULL DEFAULT now(),
  -- Lớp phải cùng đợt: khoá ngoại ghép (dotId, lopId) → tap_huan_lop(dotId, id). lopId trống thì không kiểm (MATCH SIMPLE).
  CONSTRAINT tap_huan_hoc_vien_lop_fk FOREIGN KEY ("dotId", "lopId") REFERENCES public.tap_huan_lop ("dotId", "id"),
  -- Đơn vị đăng ký cũng phải cùng đợt (cùng cách).
  CONSTRAINT tap_huan_hoc_vien_dangky_fk FOREIGN KEY ("dotId", "dangKyId") REFERENCES public.tap_huan_don_vi_dang_ky ("dotId", "id"),
  CONSTRAINT tap_huan_hoc_vien_dinhdanh_chk CHECK ("soDinhDanh" IS NULL OR "soDinhDanh" ~ '^([0-9]{9}|[0-9]{12})$'),
  CONSTRAINT tap_huan_hoc_vien_gio_chk CHECK ("soGioDu" IS NULL OR ("soGioDu" >= 0 AND "soGioDu" <> 'NaN')),
  CONSTRAINT tap_huan_hoc_vien_hoten_chk CHECK (btrim("hoTen") <> '')
);
CREATE INDEX IF NOT EXISTS tap_huan_hoc_vien_dot_idx ON public.tap_huan_hoc_vien ("dotId");
CREATE INDEX IF NOT EXISTS tap_huan_hoc_vien_lop_idx ON public.tap_huan_hoc_vien ("dotId", "lopId");
CREATE INDEX IF NOT EXISTS tap_huan_hoc_vien_dangky_idx ON public.tap_huan_hoc_vien ("dotId", "dangKyId");
-- Một người chỉ một lần trong một đợt (người chưa có số định danh: không công nhận được, xem trigger kết quả)
CREATE UNIQUE INDEX IF NOT EXISTS tap_huan_hoc_vien_dot_dinhdanh_uq
  ON public.tap_huan_hoc_vien ("dotId", "soDinhDanh") WHERE "soDinhDanh" IS NOT NULL;
-- Tra cứu lịch sử tập huấn của một lái xe
CREATE INDEX IF NOT EXISTS tap_huan_hoc_vien_dinhdanh_idx ON public.tap_huan_hoc_vien ("soDinhDanh");

-- 5. Quyết định công nhận kết quả (có thể nhiều QĐ/đợt: lần đầu + bổ sung sau kiểm tra lại)
CREATE TABLE IF NOT EXISTS public.tap_huan_qd_cong_nhan (
  "id"          text PRIMARY KEY,
  "dotId"       text        NOT NULL REFERENCES public.tap_huan_dot("id"),
  "soQd"        text        NOT NULL,
  "ngayQd"      date        NOT NULL,
  "nguoiKy"     text,
  "createdById" text        REFERENCES public.users("id") ON DELETE SET NULL,
  "createdAt"   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tap_huan_qd_ngay_chk CHECK ("ngayQd" >= DATE '2026-08-10')
);
CREATE UNIQUE INDEX IF NOT EXISTS tap_huan_qd_so_uq ON public.tap_huan_qd_cong_nhan ("soQd");
CREATE UNIQUE INDEX IF NOT EXISTS tap_huan_qd_dot_id_uq ON public.tap_huan_qd_cong_nhan ("dotId", "id");
CREATE INDEX IF NOT EXISTS tap_huan_qd_createdby_idx ON public.tap_huan_qd_cong_nhan ("createdById");

-- 6. Kết quả kiểm tra (mỗi lần một dòng)
CREATE TABLE IF NOT EXISTS public.tap_huan_ket_qua (
  "id"            text PRIMARY KEY,
  "hocVienId"     text        NOT NULL REFERENCES public.tap_huan_hoc_vien("id"),
  "lan"           integer     NOT NULL DEFAULT 1,
  "ngayKiemTra"   date        NOT NULL,
  "diem"          numeric(4,2) NOT NULL,
  "hinhThuc"      text        NOT NULL DEFAULT 'GIAY_TU_LUAN',
  "qdCongNhanId"  text        REFERENCES public.tap_huan_qd_cong_nhan("id"),
  "nhapBoiId"     text        REFERENCES public.users("id") ON DELETE SET NULL,
  "createdAt"     timestamptz NOT NULL DEFAULT now(),
  "updatedAt"     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tap_huan_ket_qua_lan_chk CHECK ("lan" >= 1),
  CONSTRAINT tap_huan_ket_qua_diem_chk CHECK ("diem" BETWEEN 0 AND 10 AND "diem" <> 'NaN'),
  CONSTRAINT tap_huan_ket_qua_hinhthuc_chk CHECK ("hinhThuc" IN ('GIAY_TU_LUAN', 'GIAY_TRAC_NGHIEM', 'MAY_TINH'))
);
CREATE UNIQUE INDEX IF NOT EXISTS tap_huan_ket_qua_hv_lan_uq ON public.tap_huan_ket_qua ("hocVienId", "lan");
CREATE INDEX IF NOT EXISTS tap_huan_ket_qua_qd_idx ON public.tap_huan_ket_qua ("qdCongNhanId");
CREATE INDEX IF NOT EXISTS tap_huan_ket_qua_nhapboi_idx ON public.tap_huan_ket_qua ("nhapBoiId");

-- 7. Giấy chứng nhận (Phụ lục VI NĐ 158)
CREATE TABLE IF NOT EXISTS public.tap_huan_gcn (
  "id"          text PRIMARY KEY,
  "ketQuaId"    text        NOT NULL REFERENCES public.tap_huan_ket_qua("id"),
  "soGcn"       text        NOT NULL,
  "ngayCap"     date        NOT NULL,
  "giaTriDen"   date        NOT NULL,
  "nguoiKy"     text,
  "daThuHoi"    boolean     NOT NULL DEFAULT false,
  "lyDoThuHoi"  text,
  "createdById" text        REFERENCES public.users("id") ON DELETE SET NULL,
  "createdAt"   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tap_huan_gcn_ngaycap_chk CHECK ("ngayCap" >= DATE '2026-08-10'),
  -- Ngày cấp + 05 năm − 01 ngày. PostgreSQL cộng 5 năm vào 29/02 ra 28/02 (năm thứ 5 không bao giờ nhuận),
  -- mã ứng dụng ra 01/03 − 1 = 28/02: nên 29/02 lấy thẳng mốc, ngày khác lấy mốc − 1.
  CONSTRAINT tap_huan_gcn_giatri_chk CHECK ("giaTriDen" = CASE
    WHEN to_char("ngayCap", 'MM-DD') = '02-29' THEN ("ngayCap" + interval '5 years')::date
    ELSE ("ngayCap" + interval '5 years')::date - 1 END),
  CONSTRAINT tap_huan_gcn_thuhoi_chk CHECK ("daThuHoi" OR "lyDoThuHoi" IS NULL)
);
CREATE UNIQUE INDEX IF NOT EXISTS tap_huan_gcn_so_uq ON public.tap_huan_gcn ("soGcn");
CREATE UNIQUE INDEX IF NOT EXISTS tap_huan_gcn_ketqua_uq ON public.tap_huan_gcn ("ketQuaId");
CREATE INDEX IF NOT EXISTS tap_huan_gcn_giatri_idx ON public.tap_huan_gcn ("giaTriDen");
CREATE INDEX IF NOT EXISTS tap_huan_gcn_createdby_idx ON public.tap_huan_gcn ("createdById");

-- 8. Người được giao phụ trách tập huấn (xem đủ CCCD, in GCN) — quyết định 8.6
CREATE TABLE IF NOT EXISTS public.tap_huan_phu_trach (
  "userId"     text PRIMARY KEY REFERENCES public.users("id"),
  "giaoBoiId"  text        REFERENCES public.users("id") ON DELETE SET NULL,
  "giaoLuc"    timestamptz NOT NULL DEFAULT now(),
  "daKhoaMem"  boolean     NOT NULL DEFAULT false,
  "khoaLuc"    timestamptz,
  CONSTRAINT tap_huan_phu_trach_khoa_chk CHECK ("daKhoaMem" = ("khoaLuc" IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS tap_huan_phu_trach_giaoboi_idx ON public.tap_huan_phu_trach ("giaoBoiId");

-- ---------------------------------------------------------------------------
-- Trigger
-- ---------------------------------------------------------------------------

-- Đợt đã "chốt hồ sơ": có QĐ công nhận hoặc đã ghi biên bản tổng kết. VOLATILE để đọc trạng thái mới nhất.
-- KHOÁ CHUNG THEO ĐỢT (Codex vòng 2 #1, #2): mọi thao tác chốt (thêm QĐ, ghi biên bản = UPDATE đợt) và mọi thao tác
-- sửa nội dung đợt (kết quả, lớp, học viên) đều lấy khoá dòng đợt FOR NO KEY UPDATE (các khoá này loại trừ nhau)
-- rồi mới đọc trạng thái. Thứ tự khoá luôn: dòng con (học viên/lớp/kết quả) → dòng đợt.
CREATE OR REPLACE FUNCTION public.tap_huan_dot_da_chot(p_dot text) RETURNS boolean LANGUAGE sql VOLATILE AS $$
  SELECT EXISTS (SELECT 1 FROM public.tap_huan_qd_cong_nhan WHERE "dotId" = p_dot)
      OR EXISTS (SELECT 1 FROM public.tap_huan_dot WHERE "id" = p_dot AND "ngayBienBanTongKet" IS NOT NULL)
$$;

-- (a) Kết quả kiểm tra
CREATE OR REPLACE FUNCTION public.tap_huan_ket_qua_kiem() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_hv     text := CASE WHEN TG_OP = 'DELETE' THEN OLD."hocVienId" ELSE NEW."hocVienId" END;
  hv       public.tap_huan_hoc_vien%ROWTYPE;
  dot      public.tap_huan_dot%ROWTYPE;
  qd       public.tap_huan_qd_cong_nhan%ROWTYPE;
  gio_lop  numeric;
  truoc    public.tap_huan_ket_qua%ROWTYPE;
BEGIN
  -- Tuần tự hoá mọi thay đổi kết quả của cùng một học viên; chặn sửa học viên song song.
  SELECT * INTO hv FROM public.tap_huan_hoc_vien WHERE "id" = v_hv FOR UPDATE;
  IF TG_OP IN ('UPDATE', 'DELETE') AND OLD."qdCongNhanId" IS NOT NULL THEN
    RAISE EXCEPTION 'Kết quả % đã có quyết định công nhận: không được sửa hoặc xoá', OLD."id";
  END IF;
  IF TG_OP = 'UPDATE' AND (NEW."hocVienId", NEW."lan") IS DISTINCT FROM (OLD."hocVienId", OLD."lan") THEN
    RAISE EXCEPTION 'Không đổi học viên hoặc lần kiểm tra của kết quả; xoá và nhập lại';
  END IF;
  IF hv."id" IS NULL THEN -- học viên không tồn tại: để khoá ngoại báo lỗi
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
  END IF;
  SELECT * INTO dot FROM public.tap_huan_dot WHERE "id" = hv."dotId" FOR NO KEY UPDATE;

  IF TG_OP = 'DELETE' THEN
    IF public.tap_huan_dot_da_chot(hv."dotId") THEN
      RAISE EXCEPTION 'Đợt đã có quyết định công nhận hoặc biên bản tổng kết: kết quả thuộc hồ sơ lưu trữ, không xoá';
    END IF;
    IF EXISTS (SELECT 1 FROM public.tap_huan_ket_qua WHERE "hocVienId" = OLD."hocVienId" AND "lan" > OLD."lan") THEN
      RAISE EXCEPTION 'Còn lần kiểm tra sau lần %: xoá lần sau trước', OLD."lan";
    END IF;
    RETURN OLD;
  END IF;

  -- Ngày kiểm tra và chuỗi lần
  IF NEW."lan" = 1 THEN
    IF NEW."ngayKiemTra" NOT BETWEEN dot."ngayBatDau" AND dot."ngayKetThuc" THEN
      RAISE EXCEPTION 'Kiểm tra lần 1 phải trong thời gian đợt (% – %)', dot."ngayBatDau", dot."ngayKetThuc";
    END IF;
  ELSE
    SELECT * INTO truoc FROM public.tap_huan_ket_qua WHERE "hocVienId" = NEW."hocVienId" AND "lan" = NEW."lan" - 1;
    IF truoc."id" IS NULL THEN
      RAISE EXCEPTION 'Chưa có kết quả lần %', NEW."lan" - 1;
    END IF;
    IF truoc."diem" >= 5 THEN
      RAISE EXCEPTION 'Lần % đã đạt: không kiểm tra lại', NEW."lan" - 1;
    END IF;
    IF NEW."ngayKiemTra" <= truoc."ngayKiemTra" OR NEW."ngayKiemTra" < dot."ngayKetThuc" + 6 THEN
      RAISE EXCEPTION 'Kiểm tra lại phải sau tối thiểu 05 ngày làm việc kể từ ngày kết thúc đợt (%)', dot."ngayKetThuc";
    END IF;
  END IF;
  -- Đợt đã chốt: kết quả lần 1 thuộc hồ sơ đã tổng kết, chỉ được gắn QĐ (không đổi điểm, ngày, hình thức).
  -- Kết quả kiểm tra lại (lần 2+) vẫn sửa được tới khi gắn QĐ của chính nó. (Codex vòng 2 #6)
  IF TG_OP = 'UPDATE' AND NEW."lan" = 1 AND public.tap_huan_dot_da_chot(hv."dotId")
     AND (NEW."ngayKiemTra", NEW."diem", NEW."hinhThuc") IS DISTINCT FROM (OLD."ngayKiemTra", OLD."diem", OLD."hinhThuc") THEN
    RAISE EXCEPTION 'Đợt đã có quyết định công nhận hoặc biên bản tổng kết: kết quả lần 1 không sửa được';
  END IF;
  -- Ngày lần này phải trước ngày lần kế tiếp (nếu đã có) (Codex vòng 2 #3)
  IF TG_OP = 'UPDATE' AND EXISTS (SELECT 1 FROM public.tap_huan_ket_qua
       WHERE "hocVienId" = NEW."hocVienId" AND "lan" = NEW."lan" + 1 AND "ngayKiemTra" <= NEW."ngayKiemTra") THEN
    RAISE EXCEPTION 'Ngày kiểm tra lần % phải trước lần %', NEW."lan", NEW."lan" + 1;
  END IF;
  -- Không để lần trước "thành đạt" khi đã có lần sau
  IF TG_OP = 'UPDATE' AND NEW."diem" >= 5
     AND EXISTS (SELECT 1 FROM public.tap_huan_ket_qua WHERE "hocVienId" = NEW."hocVienId" AND "lan" > NEW."lan") THEN
    RAISE EXCEPTION 'Đã có lần kiểm tra sau: lần % không thể đạt', NEW."lan";
  END IF;

  -- Gắn QĐ công nhận
  IF NEW."qdCongNhanId" IS NOT NULL THEN
    SELECT * INTO qd FROM public.tap_huan_qd_cong_nhan WHERE "id" = NEW."qdCongNhanId" FOR SHARE;
    IF qd."id" IS NULL THEN RETURN NEW; END IF; -- để khoá ngoại báo lỗi
    IF qd."dotId" <> hv."dotId" THEN
      RAISE EXCEPTION 'Quyết định công nhận không cùng đợt với học viên';
    END IF;
    IF qd."ngayQd" < NEW."ngayKiemTra" THEN
      RAISE EXCEPTION 'Quyết định công nhận (%) trước ngày kiểm tra (%)', qd."ngayQd", NEW."ngayKiemTra";
    END IF;
    IF hv."lopId" IS NULL OR hv."ngaySinh" IS NULL OR hv."soDinhDanh" IS NULL
       OR coalesce(btrim(hv."diaChiThuongTru"), '') = '' THEN
      RAISE EXCEPTION 'Học viên % chưa đủ lớp, ngày sinh, địa chỉ thường trú, số định danh: chưa công nhận được', hv."hoTen";
    END IF;
    SELECT "tongGioHoc" INTO gio_lop FROM public.tap_huan_lop WHERE "id" = hv."lopId" FOR SHARE;
    IF hv."soGioDu" IS NULL OR hv."soGioDu" < gio_lop THEN
      RAISE EXCEPTION 'Học viên % chưa dự đủ % giờ học: chưa đủ điều kiện kiểm tra', hv."hoTen", gio_lop;
    END IF;
  END IF;
  NEW."updatedAt" := now();
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS tap_huan_ket_qua_kiem_trg ON public.tap_huan_ket_qua;
CREATE TRIGGER tap_huan_ket_qua_kiem_trg BEFORE INSERT OR UPDATE OR DELETE ON public.tap_huan_ket_qua
  FOR EACH ROW EXECUTE FUNCTION public.tap_huan_ket_qua_kiem();

-- (b) Học viên: không đổi đợt; có kết quả đã công nhận thì không sửa, không xoá. Đợt đã chốt: không xoá học viên,
--     chỉ được ĐIỀN trường đang trống (lớp, ngày sinh, địa chỉ, số định danh, số giờ dự) và ghi chú, không ghi đè.
CREATE OR REPLACE FUNCTION public.tap_huan_hoc_vien_khoa() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW."dotId" IS DISTINCT FROM OLD."dotId" THEN
    RAISE EXCEPTION 'Không chuyển học viên sang đợt khác; xoá và nhập lại ở đợt mới';
  END IF;
  PERFORM 1 FROM public.tap_huan_dot WHERE "id" = OLD."dotId" FOR NO KEY UPDATE;
  IF EXISTS (SELECT 1 FROM public.tap_huan_ket_qua WHERE "hocVienId" = OLD."id" AND "qdCongNhanId" IS NOT NULL) THEN
    RAISE EXCEPTION 'Học viên % đã có kết quả được công nhận: không được sửa hoặc xoá', OLD."id";
  END IF;
  IF public.tap_huan_dot_da_chot(OLD."dotId") THEN
    IF TG_OP = 'DELETE' THEN
      RAISE EXCEPTION 'Đợt đã có quyết định công nhận hoặc biên bản tổng kết: không xoá học viên';
    END IF;
    IF NEW."hoTen" IS DISTINCT FROM OLD."hoTen" OR NEW."dangKyId" IS DISTINCT FROM OLD."dangKyId"
       OR (OLD."lopId" IS NOT NULL AND NEW."lopId" IS DISTINCT FROM OLD."lopId")
       OR (OLD."ngaySinh" IS NOT NULL AND NEW."ngaySinh" IS DISTINCT FROM OLD."ngaySinh")
       OR (OLD."diaChiThuongTru" IS NOT NULL AND NEW."diaChiThuongTru" IS DISTINCT FROM OLD."diaChiThuongTru")
       OR (OLD."soDinhDanh" IS NOT NULL AND NEW."soDinhDanh" IS DISTINCT FROM OLD."soDinhDanh")
       OR (OLD."soGioDu" IS NOT NULL AND NEW."soGioDu" IS DISTINCT FROM OLD."soGioDu") THEN
      RAISE EXCEPTION 'Đợt đã chốt hồ sơ: chỉ được điền trường còn trống của học viên %', OLD."hoTen";
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  NEW."updatedAt" := now();
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS tap_huan_hoc_vien_khoa_trg ON public.tap_huan_hoc_vien;
CREATE TRIGGER tap_huan_hoc_vien_khoa_trg BEFORE UPDATE OR DELETE ON public.tap_huan_hoc_vien
  FOR EACH ROW EXECUTE FUNCTION public.tap_huan_hoc_vien_khoa();

-- (c) QĐ công nhận: không trước ngày kết thúc đợt; không đổi đợt; đã có kết quả gắn vào thì không sửa, không xoá.
CREATE OR REPLACE FUNCTION public.tap_huan_qd_kiem() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE ket_thuc date;
BEGIN
  IF TG_OP IN ('UPDATE', 'DELETE')
     AND EXISTS (SELECT 1 FROM public.tap_huan_ket_qua WHERE "qdCongNhanId" = OLD."id") THEN
    RAISE EXCEPTION 'Quyết định % đã công nhận kết quả: không được sửa hoặc xoá', OLD."soQd";
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  IF TG_OP = 'UPDATE' AND NEW."dotId" IS DISTINCT FROM OLD."dotId" THEN
    RAISE EXCEPTION 'Không chuyển quyết định công nhận sang đợt khác';
  END IF;
  SELECT "ngayKetThuc" INTO ket_thuc FROM public.tap_huan_dot WHERE "id" = NEW."dotId" FOR NO KEY UPDATE;
  IF ket_thuc IS NOT NULL AND NEW."ngayQd" < ket_thuc THEN
    RAISE EXCEPTION 'Quyết định công nhận (%) trước ngày kết thúc đợt (%)', NEW."ngayQd", ket_thuc;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS tap_huan_qd_khoa_trg ON public.tap_huan_qd_cong_nhan;
DROP TRIGGER IF EXISTS tap_huan_qd_kiem_trg ON public.tap_huan_qd_cong_nhan;
CREATE TRIGGER tap_huan_qd_kiem_trg BEFORE INSERT OR UPDATE OR DELETE ON public.tap_huan_qd_cong_nhan
  FOR EACH ROW EXECUTE FUNCTION public.tap_huan_qd_kiem();

-- (d) GCN: chỉ cấp cho kết quả ĐẠT (>= 5) đã có QĐ công nhận; ngày cấp không trước ngày QĐ.
--     Sau khi cấp: chỉ được chuyển sang "thu hồi" (kèm lý do), không sửa nội dung khác, không xoá.
CREATE OR REPLACE FUNCTION public.tap_huan_gcn_kiem() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE kq public.tap_huan_ket_qua%ROWTYPE; ngay_qd date;
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Không xoá Giấy chứng nhận %; dùng thu hồi', OLD."soGcn";
  END IF;
  IF TG_OP = 'UPDATE' THEN
    IF OLD."daThuHoi" THEN
      RAISE EXCEPTION 'Giấy chứng nhận % đã thu hồi: không được sửa', OLD."soGcn";
    END IF;
    IF (NEW."id", NEW."ketQuaId", NEW."soGcn", NEW."ngayCap", NEW."giaTriDen", NEW."nguoiKy", NEW."createdById", NEW."createdAt")
       IS DISTINCT FROM (OLD."id", OLD."ketQuaId", OLD."soGcn", OLD."ngayCap", OLD."giaTriDen", OLD."nguoiKy", OLD."createdById", OLD."createdAt")
       OR NOT NEW."daThuHoi" THEN
      RAISE EXCEPTION 'Giấy chứng nhận % đã cấp: chỉ được thu hồi', OLD."soGcn";
    END IF;
    RETURN NEW;
  END IF;
  SELECT * INTO kq FROM public.tap_huan_ket_qua WHERE "id" = NEW."ketQuaId" FOR SHARE;
  IF kq."id" IS NULL OR kq."diem" < 5 THEN
    RAISE EXCEPTION 'Chỉ cấp Giấy chứng nhận cho kết quả từ 5 điểm trở lên';
  END IF;
  IF kq."qdCongNhanId" IS NULL THEN
    RAISE EXCEPTION 'Kết quả chưa có quyết định công nhận: chưa được cấp Giấy chứng nhận';
  END IF;
  SELECT "ngayQd" INTO ngay_qd FROM public.tap_huan_qd_cong_nhan WHERE "id" = kq."qdCongNhanId";
  IF NEW."ngayCap" < ngay_qd THEN
    RAISE EXCEPTION 'Ngày cấp Giấy chứng nhận trước ngày quyết định công nhận';
  END IF;
  IF NEW."daThuHoi" THEN
    RAISE EXCEPTION 'Không tạo Giấy chứng nhận ở trạng thái đã thu hồi';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS tap_huan_gcn_kiem_trg ON public.tap_huan_gcn;
CREATE TRIGGER tap_huan_gcn_kiem_trg BEFORE INSERT OR UPDATE OR DELETE ON public.tap_huan_gcn
  FOR EACH ROW EXECUTE FUNCTION public.tap_huan_gcn_kiem();

-- (e) Đợt: đợt có QĐ công nhận không xoá cứng trước hạn lưu trữ 05 năm tính từ ngày kết thúc (giờ Việt Nam; kết thúc
--     29/02 thì hạn là 01/03, khớp hanLuuTru của ứng dụng). Đợt nháp chưa có QĐ thì xoá được (khoá ngoại vẫn chặn nếu
--     còn dữ liệu con). Khi đã có QĐ: không đổi ngày bắt đầu, kết thúc, đơn vị. Ngày biên bản tổng kết đã ghi thì không đổi.
CREATE OR REPLACE FUNCTION public.tap_huan_dot_kiem() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE hom_nay date := (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;
        han date;
BEGIN
  IF TG_OP = 'DELETE' THEN
    han := (OLD."ngayKetThuc" + interval '5 years')::date
           + CASE WHEN to_char(OLD."ngayKetThuc", 'MM-DD') = '02-29' THEN 1 ELSE 0 END;
    IF hom_nay < han AND EXISTS (SELECT 1 FROM public.tap_huan_qd_cong_nhan WHERE "dotId" = OLD."id") THEN
      RAISE EXCEPTION 'Đợt % còn trong hạn lưu trữ 05 năm: dùng khoá mềm, không xoá', OLD."ten";
    END IF;
    RETURN OLD;
  END IF;
  -- Không đổi ngày, đơn vị khi đợt đã chốt hoặc đã có kết quả kiểm tra (mốc kiểm tra lại, lưu trữ tính từ đó). (Codex vòng 2 #4)
  IF (NEW."ngayBatDau", NEW."ngayKetThuc", NEW."toChucId") IS DISTINCT FROM (OLD."ngayBatDau", OLD."ngayKetThuc", OLD."toChucId")
     AND (public.tap_huan_dot_da_chot(OLD."id")
          OR EXISTS (SELECT 1 FROM public.tap_huan_ket_qua k JOIN public.tap_huan_hoc_vien h ON h."id" = k."hocVienId"
                     WHERE h."dotId" = OLD."id")) THEN
    RAISE EXCEPTION 'Đợt % đã có kết quả kiểm tra hoặc đã chốt hồ sơ: không đổi ngày, đơn vị', OLD."ten";
  END IF;
  IF OLD."ngayBienBanTongKet" IS NOT NULL AND NEW."ngayBienBanTongKet" IS DISTINCT FROM OLD."ngayBienBanTongKet" THEN
    RAISE EXCEPTION 'Đợt % đã ghi biên bản tổng kết: không đổi', OLD."ten";
  END IF;
  NEW."updatedAt" := now();
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS tap_huan_dot_kiem_trg ON public.tap_huan_dot;
CREATE TRIGGER tap_huan_dot_kiem_trg BEFORE UPDATE OR DELETE ON public.tap_huan_dot
  FOR EACH ROW EXECUTE FUNCTION public.tap_huan_dot_kiem();

-- (f) Lớp: không đổi đợt; đợt đã chốt hồ sơ thì không sửa, không xoá lớp.
CREATE OR REPLACE FUNCTION public.tap_huan_lop_kiem() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW."dotId" IS DISTINCT FROM OLD."dotId" THEN
    RAISE EXCEPTION 'Không chuyển lớp sang đợt khác';
  END IF;
  PERFORM 1 FROM public.tap_huan_dot WHERE "id" = OLD."dotId" FOR NO KEY UPDATE;
  IF public.tap_huan_dot_da_chot(OLD."dotId") THEN
    RAISE EXCEPTION 'Đợt đã có quyết định công nhận hoặc biên bản tổng kết: lớp % thuộc hồ sơ lưu trữ', OLD."ten";
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  NEW."updatedAt" := now();
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS tap_huan_lop_cap_nhat_trg ON public.tap_huan_lop;
DROP TRIGGER IF EXISTS tap_huan_lop_kiem_trg ON public.tap_huan_lop;
CREATE TRIGGER tap_huan_lop_kiem_trg BEFORE UPDATE OR DELETE ON public.tap_huan_lop
  FOR EACH ROW EXECUTE FUNCTION public.tap_huan_lop_kiem();

COMMIT;
