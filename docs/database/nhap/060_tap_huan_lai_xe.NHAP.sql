-- ============================================================================
-- Migration 060 (NHÁP v9) — Tập huấn nghiệp vụ vận tải cho lái xe kinh doanh vận tải (QLVT, VT-02).
-- Trạng thái: NHÁP 01/12/2026, v5: đính chính thông tin học viên + cấp lại GCN (người dùng duyệt 01/12/2026), đã sửa theo Codex vòng 3 và vòng xác nhận (v6). v7: đối chiếu Khoá 01-2026 thực tế (người dùng duyệt 01/12/2026, thiết kế §14). v8: ép định dạng số GCN NNNN/YYYY/GCNTH-SXD, YYYY = năm của ngày cấp (người dùng duyệt 08/12/2026). v9: trigger kết quả chỉ cho gắn QĐ công nhận vào lần kiểm tra cuối (Codex QV-02 vòng 2, đua ghi). Chưa áp vào CSDL thật. Áp vào CSDL thật: HIGH, hỏi riêng.
-- Thiết kế: docs/qlvt/QLVT_BUOC1_TAP_HUAN_THIET_KE.md. Hàm tính: app/lib/qlvt/tap-huan.ts.
-- Căn cứ: NĐ 158/2024 Đ12 k1–k4; NĐ 218/2026 Đ4 (thay Đ12 k5–k7), hiệu lực 10/8/2026; mẫu GCN Phụ lục VI NĐ 158.
-- Hoàn tác: 060_tap_huan_lai_xe_rollback.NHAP.sql.
-- TIỀN ĐIỀU KIỆN: chỉ cài MỚI (chưa có bảng tap_huan_*). Chạy lại tệp này trên CSDL đã có bản nháp cũ KHÔNG nâng cấp
-- bảng (CREATE TABLE IF NOT EXISTS bỏ qua bảng đã có, không thêm cột v7): phải hoàn tác bản cũ rồi cài lại (Codex v7 #6).
--
-- Chỉ THÊM 9 bảng + 10 hàm (7 hàm trigger, hàm phụ tap_huan_dot_da_chot, hàm tap_huan_dinh_chinh_hoc_vien, hàm tap_huan_060_phien_ban); không sửa bảng cũ, không đổi dữ liệu hiện có → tương thích ngược.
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
--   - GCN gắn với MỘT kết quả đạt đã được công nhận; số GCN duy nhất, dạng NNNN/YYYY/GCNTH-SXD (0001 trở lên, đếm lại
--     mỗi năm; YYYY = năm của ngày cấp; người dùng duyệt 08/12/2026, v8). Số tiếp theo do ứng dụng cấp. Ngày cấp không sớm hơn 10/8/2026 và không sớm hơn ngày QĐ. Giá trị đến = ngày cấp + 05 năm − 01 ngày, CHECK
--     chính xác (cấp 29/02 → 28/02 năm thứ 5, khớp app/lib/qlvt/tap-huan.ts).
--   - Ghi đồng thời: trigger khoá dòng học viên (FOR UPDATE) trước mọi thay đổi kết quả, khoá QĐ/đợt (FOR SHARE) khi đọc
--     để kiểm; kiểm tra chạy sau khi đã có khoá (READ COMMITTED đọc lại bản mới nhất).
--   - Số định danh (CCCD) lưu nguyên để in GCN; che ở tầng ứng dụng, chỉ người trong tap_huan_phu_trach và quản trị
--     xem đủ (quyết định 8.6). Không có bảng nào cho AI ghi.
--   - Đính chính (v4): chỉ 4 trường nhân thân in trên GCN (họ tên, ngày sinh, địa chỉ thường trú, số định danh), qua hàm
--     tap_huan_dinh_chinh_hoc_vien: ghi bản đính chính (giá trị cũ, mới, lý do, văn bản, người thực hiện) rồi sửa học viên.
--     Trigger học viên chỉ cho vượt khoá khi có đúng MỘT bản đính chính chưa áp dụng khớp từng trường, rồi đánh dấu đã
--     áp dụng (không dùng lại). Bản đính chính chỉ thêm, không xoá, không sửa (trừ cờ đã áp dụng).
--     Bản đính chính phải tạo ở trạng thái "chưa áp dụng" và chỉ được đánh dấu "đã áp dụng" từ bên trong trigger học viên
--     (pg_trigger_depth() >= 2), trong cùng giao dịch tạo ra nó (Codex vòng 3 #2, #3). Nhân thân sau đính chính không được trống.
--     Chính TRIGGER học viên (không phải hàm) THU HỒI mọi GCN đang hiệu lực của học viên khi chấp nhận một đính chính, nên
--     mọi đường đính chính được chấp nhận đều thu hồi GCN cũ; liên kết thuHoiDinhChinhId chỉ ghi được từ trong trigger
--     (pg_trigger_depth() >= 2). Mốc giờ (thucHienLuc, createdAt) do trigger đặt, không lấy từ bên gọi, và không dùng để
--     chứng minh thứ tự (Codex xác nhận #1–#3). "Không trống" = có ít nhất một ký tự không phải khoảng trắng (~ '\S') (#4).
--     Cấp lại GCN: số mới, trỏ GCN cũ (capLaiTuId) đã bị thu hồi DO CHÍNH bản đính chính đó (dinhChinhId =
--     cu.thuHoiDinhChinhId) — GCN thu hồi vì lý do khác không cấp lại được (Codex vòng 3 #4). Giữ nguyên "giá trị đến" của GCN
--     gốc (người dùng chốt 01/12/2026); không cấp lại khi GCN gốc đã hết hạn (#7). Mỗi kết quả tối đa một GCN gốc và
--     một GCN đang hiệu lực; cấp GCN tuần tự hoá theo kết quả (khoá FOR UPDATE) (Codex vòng 3 #1).
--     GCN lưu ẢNH CHỤP nhân thân lúc cấp (trigger điền từ học viên), dùng để in; đính chính sau đó không làm đổi GCN đã cấp.
--     Giới hạn còn lại: ứng dụng dùng chung một tài khoản CSDL nên "người thực hiện", "lý do" do ứng dụng khai; CSDL bảo đảm có
--     vết và khớp dữ liệu, không xác thực được con người.
--   - v7 (thiết kế §14, người dùng duyệt 01/12/2026):
--     Q-14.1 Đợt ghi đơn vị phối hợp tổ chức (trường, hiệp hội, cơ sở đào tạo) và văn bản đề nghị của đơn vị đó.
--     Q-14.2 Huỷ kết quả kiểm tra (Quy chế lớp Đ10 k3, gian lận): chỉ huỷ lần kiểm tra CUỐI, chưa công nhận, kèm lý do và
--       số biên bản; mốc huỷ do trigger đặt; đã huỷ thì không sửa, không xoá, không gắn QĐ và không kiểm tra lại trong đợt
--       (phải tập huấn, kiểm tra lại từ đầu ở đợt sau). Đình chỉ học viên (Đ10 k2, k3): lý do, số biên bản, mốc do trigger
--       đặt; không đình chỉ học viên đã có kết quả công nhận; đã đình chỉ thì không bỏ, không xoá học viên, không nhập, sửa
--       hay công nhận kết quả (vẫn huỷ được kết quả). Chỉ ghi qua UPDATE, không ghi ngay khi thêm.
--     Q-14.3 Học chưa đủ giờ: học viên đăng ký lại ở đợt sau và phải học đủ giờ của đợt đó; không cộng giờ giữa các đợt.
--     Sửa theo Codex v7: học viên đã đình chỉ hoặc có kết quả đã huỷ thì không sửa trực tiếp nhân thân, lớp, đơn vị, số
--     giờ (chặn đường xoá số định danh rồi tạo hồ sơ mới cùng đợt; sửa nhầm phải qua đính chính có vết); id kết quả bất
--     biến; mốc huỷ, đình chỉ = clock_timestamp() sau khi đã lấy khoá (thời điểm trigger chạy, không phải lúc commit);
--     trigger kết quả khoá QĐ và lớp TRƯỚC khoá đợt (cùng thứ tự với sửa QĐ, sửa lớp: dòng con → đợt) để không deadlock.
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
  -- Đơn vị phối hợp tổ chức lớp (v7, Q-14.1) và văn bản đề nghị/kế hoạch của đơn vị đó (ví dụ công văn của trường).
  "donViPhoiHop"       text,
  "soVbDeNghi"         text,
  "ngayVbDeNghi"       date,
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
  CONSTRAINT tap_huan_dot_bienban_chk CHECK ("ngayBienBanTongKet" IS NULL OR "ngayBienBanTongKet" >= "ngayKetThuc"),
  CONSTRAINT tap_huan_dot_phoihop_chk CHECK ("donViPhoiHop" IS NULL OR "donViPhoiHop" ~ '\S'),
  CONSTRAINT tap_huan_dot_denghi_chk CHECK (("soVbDeNghi" IS NULL) = ("ngayVbDeNghi" IS NULL)
                                            AND ("soVbDeNghi" IS NULL OR "soVbDeNghi" ~ '\S'))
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
  -- Đình chỉ (v7, Quy chế lớp Đ10 k2, k3): lý do, số biên bản; dinhChiLuc do trigger đặt.
  "dinhChiLyDo"      text,
  "dinhChiSoBienBan" text,
  "dinhChiLuc"       timestamptz,
  "createdAt"        timestamptz NOT NULL DEFAULT now(),
  "updatedAt"        timestamptz NOT NULL DEFAULT now(),
  -- Lớp phải cùng đợt: khoá ngoại ghép (dotId, lopId) → tap_huan_lop(dotId, id). lopId trống thì không kiểm (MATCH SIMPLE).
  CONSTRAINT tap_huan_hoc_vien_lop_fk FOREIGN KEY ("dotId", "lopId") REFERENCES public.tap_huan_lop ("dotId", "id"),
  -- Đơn vị đăng ký cũng phải cùng đợt (cùng cách).
  CONSTRAINT tap_huan_hoc_vien_dangky_fk FOREIGN KEY ("dotId", "dangKyId") REFERENCES public.tap_huan_don_vi_dang_ky ("dotId", "id"),
  CONSTRAINT tap_huan_hoc_vien_dinhdanh_chk CHECK ("soDinhDanh" IS NULL OR "soDinhDanh" ~ '^([0-9]{9}|[0-9]{12})$'),
  CONSTRAINT tap_huan_hoc_vien_gio_chk CHECK ("soGioDu" IS NULL OR ("soGioDu" >= 0 AND "soGioDu" <> 'NaN')),
  CONSTRAINT tap_huan_hoc_vien_hoten_chk CHECK ("hoTen" ~ '\S'),
  CONSTRAINT tap_huan_hoc_vien_dinhchi_chk CHECK (
    ("dinhChiLyDo" IS NULL) = ("dinhChiSoBienBan" IS NULL) AND ("dinhChiLyDo" IS NULL) = ("dinhChiLuc" IS NULL)
    AND ("dinhChiLyDo" IS NULL OR ("dinhChiLyDo" ~ '\S' AND "dinhChiSoBienBan" ~ '\S')))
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
  -- Huỷ kết quả (v7, Quy chế lớp Đ10 k3): lý do, số biên bản; huyLuc do trigger đặt.
  "huyLyDo"       text,
  "huySoBienBan"  text,
  "huyLuc"        timestamptz,
  "createdAt"     timestamptz NOT NULL DEFAULT now(),
  "updatedAt"     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tap_huan_ket_qua_lan_chk CHECK ("lan" >= 1),
  CONSTRAINT tap_huan_ket_qua_huy_chk CHECK (
    ("huyLyDo" IS NULL) = ("huySoBienBan" IS NULL) AND ("huyLyDo" IS NULL) = ("huyLuc" IS NULL)
    AND ("huyLyDo" IS NULL OR ("huyLyDo" ~ '\S' AND "huySoBienBan" ~ '\S'))),
  CONSTRAINT tap_huan_ket_qua_huy_qd_chk CHECK ("huyLuc" IS NULL OR "qdCongNhanId" IS NULL),
  CONSTRAINT tap_huan_ket_qua_diem_chk CHECK ("diem" BETWEEN 0 AND 10 AND "diem" <> 'NaN'),
  CONSTRAINT tap_huan_ket_qua_hinhthuc_chk CHECK ("hinhThuc" IN ('GIAY_TU_LUAN', 'GIAY_TRAC_NGHIEM', 'MAY_TINH'))
);
CREATE UNIQUE INDEX IF NOT EXISTS tap_huan_ket_qua_hv_lan_uq ON public.tap_huan_ket_qua ("hocVienId", "lan");
CREATE INDEX IF NOT EXISTS tap_huan_ket_qua_qd_idx ON public.tap_huan_ket_qua ("qdCongNhanId");
CREATE INDEX IF NOT EXISTS tap_huan_ket_qua_nhapboi_idx ON public.tap_huan_ket_qua ("nhapBoiId");

-- 6a. Đính chính thông tin nhân thân học viên (v4). giaTriCu/giaTriMoi: đủ 4 khoá hoTen, ngaySinh, diaChiThuongTru, soDinhDanh.
CREATE TABLE IF NOT EXISTS public.tap_huan_dinh_chinh (
  "id"              text PRIMARY KEY,
  "hocVienId"       text        NOT NULL REFERENCES public.tap_huan_hoc_vien("id"),
  "giaTriCu"        jsonb       NOT NULL,
  "giaTriMoi"       jsonb       NOT NULL,
  "lyDo"            text        NOT NULL,
  "soVbDinhChinh"   text        NOT NULL,
  "ngayVbDinhChinh" date        NOT NULL,
  "nguoiThucHienId" text        NOT NULL REFERENCES public.users("id"),
  "thucHienLuc"     timestamptz NOT NULL DEFAULT now(),
  "daApDung"        boolean     NOT NULL DEFAULT false,
  CONSTRAINT tap_huan_dinh_chinh_khoa_chk CHECK (
    "giaTriCu" ?& ARRAY['hoTen', 'ngaySinh', 'diaChiThuongTru', 'soDinhDanh']
    AND "giaTriMoi" ?& ARRAY['hoTen', 'ngaySinh', 'diaChiThuongTru', 'soDinhDanh']
    AND "giaTriCu" <> "giaTriMoi"),
  CONSTRAINT tap_huan_dinh_chinh_lydo_chk CHECK ("lyDo" ~ '\S' AND "soVbDinhChinh" ~ '\S'),
  CONSTRAINT tap_huan_dinh_chinh_ngay_chk CHECK ("ngayVbDinhChinh" >= DATE '2026-08-10')
);
CREATE INDEX IF NOT EXISTS tap_huan_dinh_chinh_hv_idx ON public.tap_huan_dinh_chinh ("hocVienId");
CREATE INDEX IF NOT EXISTS tap_huan_dinh_chinh_nguoi_idx ON public.tap_huan_dinh_chinh ("nguoiThucHienId");

-- 7. Giấy chứng nhận (Phụ lục VI NĐ 158)
CREATE TABLE IF NOT EXISTS public.tap_huan_gcn (
  "id"                text PRIMARY KEY,
  "ketQuaId"          text        NOT NULL REFERENCES public.tap_huan_ket_qua("id"),
  "soGcn"             text        NOT NULL,
  "ngayCap"           date        NOT NULL,
  "giaTriDen"         date        NOT NULL,
  "nguoiKy"           text,
  -- Ảnh chụp nhân thân in trên GCN, trigger điền từ học viên lúc cấp (giá trị ứng dụng gửi bị ghi đè).
  "hoTen"             text        NOT NULL,
  "ngaySinh"          date        NOT NULL,
  "diaChiThuongTru"   text        NOT NULL,
  "soDinhDanh"        text        NOT NULL,
  "daThuHoi"          boolean     NOT NULL DEFAULT false,
  "lyDoThuHoi"        text,
  -- Thu hồi do đính chính: chỉ trigger học viên ghi được, khi chấp nhận một đính chính (trigger GCN kiểm).
  "thuHoiDinhChinhId" text        REFERENCES public.tap_huan_dinh_chinh("id"),
  -- Cấp lại do đính chính: trỏ GCN đã thu hồi và bản đính chính đã thu hồi nó.
  "capLaiTuId"        text        REFERENCES public.tap_huan_gcn("id"),
  "dinhChinhId"       text        REFERENCES public.tap_huan_dinh_chinh("id"),
  "createdById"       text        REFERENCES public.users("id") ON DELETE SET NULL,
  "createdAt"         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tap_huan_gcn_caplai_chk CHECK (("capLaiTuId" IS NULL) = ("dinhChinhId" IS NULL)),
  CONSTRAINT tap_huan_gcn_ngaycap_chk CHECK ("ngayCap" >= DATE '2026-08-10'),
  -- v8: định dạng số GCN (thiết kế §8.2, TH-11): NNNN/YYYY/GCNTH-SXD, NNNN >= 0001, YYYY = năm ngày cấp.
  -- CASE: PostgreSQL không bảo đảm thứ tự AND, ép kiểu ::int chỉ chạy khi chuỗi đã đúng dạng (tránh lỗi ép kiểu thay vì lỗi CHECK).
  CONSTRAINT tap_huan_gcn_so_chk CHECK (CASE
    WHEN "soGcn" !~ '^[0-9]{4}/[0-9]{4}/GCNTH-SXD$' THEN false
    WHEN substr("soGcn", 1, 4) = '0000' THEN false
    ELSE substr("soGcn", 6, 4)::int = extract(year FROM "ngayCap")::int END),
  -- Ngày cấp + 05 năm − 01 ngày. PostgreSQL cộng 5 năm vào 29/02 ra 28/02 (năm thứ 5 không bao giờ nhuận),
  -- mã ứng dụng ra 01/03 − 1 = 28/02: nên 29/02 lấy thẳng mốc, ngày khác lấy mốc − 1.
  -- GCN cấp lại: giữ "giá trị đến" của GCN gốc (trigger kiểm), không theo ngày cấp mới.
  CONSTRAINT tap_huan_gcn_giatri_chk CHECK ("capLaiTuId" IS NOT NULL OR "giaTriDen" = CASE
    WHEN to_char("ngayCap", 'MM-DD') = '02-29' THEN ("ngayCap" + interval '5 years')::date
    ELSE ("ngayCap" + interval '5 years')::date - 1 END),
  CONSTRAINT tap_huan_gcn_thuhoi_chk CHECK (
    ("daThuHoi" AND coalesce("lyDoThuHoi", '') ~ '\S')
    OR (NOT "daThuHoi" AND "lyDoThuHoi" IS NULL AND "thuHoiDinhChinhId" IS NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS tap_huan_gcn_so_uq ON public.tap_huan_gcn ("soGcn");
-- Mỗi kết quả: tối đa MỘT GCN gốc, MỘT GCN đang hiệu lực; mỗi GCN cấp lại tối đa một lần; mỗi bản đính chính dùng một lần.
CREATE UNIQUE INDEX IF NOT EXISTS tap_huan_gcn_ketqua_goc_uq ON public.tap_huan_gcn ("ketQuaId") WHERE "capLaiTuId" IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS tap_huan_gcn_ketqua_hieuluc_uq ON public.tap_huan_gcn ("ketQuaId") WHERE NOT "daThuHoi";
CREATE INDEX IF NOT EXISTS tap_huan_gcn_ketqua_idx ON public.tap_huan_gcn ("ketQuaId");
CREATE UNIQUE INDEX IF NOT EXISTS tap_huan_gcn_caplai_uq ON public.tap_huan_gcn ("capLaiTuId");
CREATE UNIQUE INDEX IF NOT EXISTS tap_huan_gcn_dinhchinh_uq ON public.tap_huan_gcn ("dinhChinhId");
CREATE INDEX IF NOT EXISTS tap_huan_gcn_thuhoidc_idx ON public.tap_huan_gcn ("thuHoiDinhChinhId");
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
  IF TG_OP IN ('UPDATE', 'DELETE') AND OLD."huyLuc" IS NOT NULL THEN
    RAISE EXCEPTION 'Kết quả % đã bị huỷ: không sửa, không xoá', OLD."id";
  END IF;
  IF TG_OP = 'INSERT' AND (NEW."huyLyDo" IS NOT NULL OR NEW."huySoBienBan" IS NOT NULL OR NEW."huyLuc" IS NOT NULL) THEN
    RAISE EXCEPTION 'Chỉ huỷ được kết quả đã nhập (ghi huỷ bằng cập nhật)';
  END IF;
  IF TG_OP = 'UPDATE' AND (NEW."id", NEW."hocVienId", NEW."lan") IS DISTINCT FROM (OLD."id", OLD."hocVienId", OLD."lan") THEN
    RAISE EXCEPTION 'Không đổi mã, học viên hoặc lần kiểm tra của kết quả; xoá và nhập lại';
  END IF;
  IF hv."id" IS NULL THEN -- học viên không tồn tại: để khoá ngoại báo lỗi
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
  END IF;
  -- Thứ tự khoá chung: dòng con (QĐ, lớp) TRƯỚC dòng đợt — như khi sửa QĐ hay sửa lớp (dòng bị UPDATE khoá trước, trigger
  -- khoá đợt sau). Khoá QĐ, lớp sau đợt sẽ deadlock với hai luồng đó (Codex v7 #2).
  IF TG_OP <> 'DELETE' AND NEW."qdCongNhanId" IS NOT NULL THEN
    PERFORM 1 FROM public.tap_huan_qd_cong_nhan WHERE "id" = NEW."qdCongNhanId" FOR SHARE;
    PERFORM 1 FROM public.tap_huan_lop WHERE "id" = hv."lopId" FOR SHARE;
  END IF;
  SELECT * INTO dot FROM public.tap_huan_dot WHERE "id" = hv."dotId" FOR NO KEY UPDATE;

  -- Huỷ kết quả (v7): chỉ lần cuối, chưa công nhận, không kèm sửa nội dung; được cả khi đợt đã chốt hay học viên đã bị
  -- đình chỉ. Mốc huỷ do trigger đặt.
  IF TG_OP = 'UPDATE' AND NEW."huyLyDo" IS NOT NULL THEN
    IF (NEW."ngayKiemTra", NEW."diem", NEW."hinhThuc", NEW."qdCongNhanId", NEW."nhapBoiId", NEW."createdAt")
       IS DISTINCT FROM (OLD."ngayKiemTra", OLD."diem", OLD."hinhThuc", OLD."qdCongNhanId", OLD."nhapBoiId", OLD."createdAt") THEN
      RAISE EXCEPTION 'Huỷ kết quả không được kèm sửa nội dung khác';
    END IF;
    IF EXISTS (SELECT 1 FROM public.tap_huan_ket_qua WHERE "hocVienId" = OLD."hocVienId" AND "lan" > OLD."lan") THEN
      RAISE EXCEPTION 'Chỉ huỷ được lần kiểm tra cuối cùng của học viên';
    END IF;
    NEW."huyLuc" := clock_timestamp();   -- thời điểm trigger chạy sau khi đã có khoá (không phải lúc commit)
    NEW."updatedAt" := now();
    RETURN NEW;
  END IF;
  -- Học viên đã bị đình chỉ: không nhập, sửa hay công nhận kết quả (v7).
  IF TG_OP <> 'DELETE' AND hv."dinhChiLuc" IS NOT NULL THEN
    RAISE EXCEPTION 'Học viên % đã bị đình chỉ: không nhập, sửa hoặc công nhận kết quả', hv."hoTen";
  END IF;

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
    IF truoc."huyLuc" IS NOT NULL THEN
      RAISE EXCEPTION 'Kết quả lần % đã bị huỷ: phải tập huấn, kiểm tra lại từ đầu ở đợt sau', NEW."lan" - 1;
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
    -- v9: chỉ gắn QĐ cho lần kiểm tra cuối. Câu lệnh mới sau khi đã khoá học viên → thấy lần sau vừa commit
    -- (Codex QV-02 vòng 2: đua giữa nhập lần sau và công nhận lần trước).
    IF (TG_OP = 'INSERT' OR OLD."qdCongNhanId" IS NULL)
       AND EXISTS (SELECT 1 FROM public.tap_huan_ket_qua WHERE "hocVienId" = NEW."hocVienId" AND "lan" > NEW."lan") THEN
      RAISE EXCEPTION 'Chỉ công nhận lần kiểm tra cuối của học viên (đã có lần % sau)', NEW."lan";
    END IF;
    IF qd."ngayQd" < NEW."ngayKiemTra" THEN
      RAISE EXCEPTION 'Quyết định công nhận (%) trước ngày kiểm tra (%)', qd."ngayQd", NEW."ngayKiemTra";
    END IF;
    IF hv."lopId" IS NULL OR hv."ngaySinh" IS NULL OR hv."soDinhDanh" IS NULL
       OR coalesce(hv."diaChiThuongTru", '') !~ '\S' OR hv."hoTen" !~ '\S' THEN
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
DECLARE v_dc text; d public.tap_huan_dinh_chinh%ROWTYPE;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW."dinhChiLyDo" IS NOT NULL OR NEW."dinhChiSoBienBan" IS NOT NULL OR NEW."dinhChiLuc" IS NOT NULL THEN
      RAISE EXCEPTION 'Chỉ đình chỉ được học viên đã có trong danh sách (ghi đình chỉ bằng cập nhật)';
    END IF;
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' AND NEW."dotId" IS DISTINCT FROM OLD."dotId" THEN
    RAISE EXCEPTION 'Không chuyển học viên sang đợt khác; xoá và nhập lại ở đợt mới';
  END IF;
  PERFORM 1 FROM public.tap_huan_dot WHERE "id" = OLD."dotId" FOR NO KEY UPDATE;
  -- Đính chính (v4): biến giao dịch tap_huan.dinh_chinh do hàm tap_huan_dinh_chinh_hoc_vien đặt. Ai tự đặt biến cũng
  -- phải có bản đính chính chưa áp dụng khớp từng trường, nên mọi lần vượt khoá đều có vết.
  v_dc := nullif(current_setting('tap_huan.dinh_chinh', true), '');
  IF TG_OP = 'UPDATE' AND v_dc IS NOT NULL THEN
    SELECT * INTO d FROM public.tap_huan_dinh_chinh WHERE "id" = v_dc FOR UPDATE;
    IF d."id" IS NULL OR d."daApDung" OR d."hocVienId" <> OLD."id" OR d."thucHienLuc" <> now()
       OR d."giaTriCu" <> jsonb_build_object('hoTen', OLD."hoTen", 'ngaySinh', OLD."ngaySinh",
                                             'diaChiThuongTru', OLD."diaChiThuongTru", 'soDinhDanh', OLD."soDinhDanh")
       OR d."giaTriMoi" <> jsonb_build_object('hoTen', NEW."hoTen", 'ngaySinh', NEW."ngaySinh",
                                              'diaChiThuongTru', NEW."diaChiThuongTru", 'soDinhDanh', NEW."soDinhDanh")
       OR (NEW."id", NEW."lopId", NEW."dangKyId", NEW."soGioDu", NEW."ghiChu", NEW."createdAt",
           NEW."dinhChiLyDo", NEW."dinhChiSoBienBan", NEW."dinhChiLuc")
          IS DISTINCT FROM (OLD."id", OLD."lopId", OLD."dangKyId", OLD."soGioDu", OLD."ghiChu", OLD."createdAt",
           OLD."dinhChiLyDo", OLD."dinhChiSoBienBan", OLD."dinhChiLuc") THEN
      RAISE EXCEPTION 'Đính chính % không khớp bản đính chính chưa áp dụng của học viên %', v_dc, OLD."id";
    END IF;
    IF coalesce(NEW."hoTen", '') !~ '\S' OR NEW."ngaySinh" IS NULL OR NEW."soDinhDanh" IS NULL
       OR coalesce(NEW."diaChiThuongTru", '') !~ '\S' THEN
      RAISE EXCEPTION 'Đính chính không được để trống họ tên, ngày sinh, địa chỉ thường trú, số định danh';
    END IF;
    UPDATE public.tap_huan_dinh_chinh SET "daApDung" = true WHERE "id" = v_dc;
    -- GCN đang hiệu lực mang thông tin cũ: thu hồi, ghi liên kết bản đính chính (để cấp lại số mới). Đặt ở trigger để
    -- mọi đường đính chính được chấp nhận đều thu hồi (Codex xác nhận #1).
    UPDATE public.tap_huan_gcn g
       SET "daThuHoi" = true, "lyDoThuHoi" = 'Thu hồi do đính chính thông tin theo văn bản ' || d."soVbDinhChinh",
           "thuHoiDinhChinhId" = v_dc
      FROM public.tap_huan_ket_qua k
     WHERE g."ketQuaId" = k."id" AND k."hocVienId" = OLD."id" AND NOT g."daThuHoi";
    NEW."updatedAt" := now();
    RETURN NEW;
  END IF;
  -- Đình chỉ (v7): đã ghi thì không sửa, không bỏ, không xoá học viên.
  IF OLD."dinhChiLuc" IS NOT NULL THEN
    IF TG_OP = 'DELETE' THEN
      RAISE EXCEPTION 'Học viên % đã bị đình chỉ: giữ hồ sơ, không xoá', OLD."hoTen";
    END IF;
    IF (NEW."dinhChiLyDo", NEW."dinhChiSoBienBan", NEW."dinhChiLuc")
       IS DISTINCT FROM (OLD."dinhChiLyDo", OLD."dinhChiSoBienBan", OLD."dinhChiLuc") THEN
      RAISE EXCEPTION 'Học viên % đã bị đình chỉ: không sửa hoặc bỏ đình chỉ', OLD."hoTen";
    END IF;
  END IF;
  -- Đã đình chỉ hoặc có kết quả đã huỷ: không sửa trực tiếp nhân thân, lớp, đơn vị, số giờ (chặn xoá số định danh rồi
  -- tạo hồ sơ mới cùng đợt để kiểm tra tiếp). Sửa nhầm nhân thân phải qua đính chính có vết (Codex v7 #1).
  IF TG_OP = 'UPDATE'
     AND (NEW."hoTen", NEW."ngaySinh", NEW."diaChiThuongTru", NEW."soDinhDanh", NEW."lopId", NEW."dangKyId", NEW."soGioDu")
         IS DISTINCT FROM (OLD."hoTen", OLD."ngaySinh", OLD."diaChiThuongTru", OLD."soDinhDanh", OLD."lopId", OLD."dangKyId", OLD."soGioDu")
     AND (OLD."dinhChiLuc" IS NOT NULL
          OR EXISTS (SELECT 1 FROM public.tap_huan_ket_qua WHERE "hocVienId" = OLD."id" AND "huyLuc" IS NOT NULL)) THEN
    RAISE EXCEPTION 'Học viên % đã bị đình chỉ hoặc có kết quả đã huỷ: không sửa trực tiếp; sửa nhầm nhân thân qua văn bản đính chính', OLD."hoTen";
  END IF;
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
  IF OLD."dinhChiLuc" IS NULL AND NEW."dinhChiLyDo" IS NOT NULL THEN
    NEW."dinhChiLuc" := clock_timestamp();   -- mốc đình chỉ do trigger đặt, sau khi đã có khoá
  END IF;
  NEW."updatedAt" := now();
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS tap_huan_hoc_vien_khoa_trg ON public.tap_huan_hoc_vien;
CREATE TRIGGER tap_huan_hoc_vien_khoa_trg BEFORE INSERT OR UPDATE OR DELETE ON public.tap_huan_hoc_vien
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

-- (d) GCN: chỉ cấp cho kết quả ĐẠT (>= 5) đã có QĐ công nhận; ngày cấp không trước ngày QĐ. Cấp tuần tự theo kết quả.
--     Sau khi cấp: chỉ được chuyển sang "thu hồi" (kèm lý do), không sửa nội dung khác, không xoá.
--     Thứ tự khoá: kết quả → học viên → GCN cũ (hàm đính chính: học viên → đợt → GCN; không vòng).
CREATE OR REPLACE FUNCTION public.tap_huan_gcn_kiem() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE kq public.tap_huan_ket_qua%ROWTYPE; hv public.tap_huan_hoc_vien%ROWTYPE; ngay_qd date;
        cu public.tap_huan_gcn%ROWTYPE; d public.tap_huan_dinh_chinh%ROWTYPE; v_dc text;
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Không xoá Giấy chứng nhận %; dùng thu hồi', OLD."soGcn";
  END IF;
  IF TG_OP = 'UPDATE' THEN
    IF OLD."daThuHoi" THEN
      RAISE EXCEPTION 'Giấy chứng nhận % đã thu hồi: không được sửa', OLD."soGcn";
    END IF;
    IF (NEW."id", NEW."ketQuaId", NEW."soGcn", NEW."ngayCap", NEW."giaTriDen", NEW."nguoiKy", NEW."createdById", NEW."createdAt",
        NEW."capLaiTuId", NEW."dinhChinhId", NEW."hoTen", NEW."ngaySinh", NEW."diaChiThuongTru", NEW."soDinhDanh")
       IS DISTINCT FROM (OLD."id", OLD."ketQuaId", OLD."soGcn", OLD."ngayCap", OLD."giaTriDen", OLD."nguoiKy", OLD."createdById", OLD."createdAt",
        OLD."capLaiTuId", OLD."dinhChinhId", OLD."hoTen", OLD."ngaySinh", OLD."diaChiThuongTru", OLD."soDinhDanh")
       OR NOT NEW."daThuHoi" THEN
      RAISE EXCEPTION 'Giấy chứng nhận % đã cấp: chỉ được thu hồi', OLD."soGcn";
    END IF;
    -- Thu hồi do đính chính: chỉ từ trong trigger học viên (độ sâu >= 2), khớp biến giao dịch, bản đã áp dụng, đúng học viên.
    IF NEW."thuHoiDinhChinhId" IS NOT NULL THEN
      v_dc := nullif(current_setting('tap_huan.dinh_chinh', true), '');
      SELECT * INTO d FROM public.tap_huan_dinh_chinh WHERE "id" = NEW."thuHoiDinhChinhId";
      IF pg_trigger_depth() < 2 OR v_dc IS DISTINCT FROM NEW."thuHoiDinhChinhId" OR d."id" IS NULL OR NOT d."daApDung"
         OR d."hocVienId" <> (SELECT "hocVienId" FROM public.tap_huan_ket_qua WHERE "id" = OLD."ketQuaId") THEN
        RAISE EXCEPTION 'Thu hồi do đính chính chỉ do hệ thống thực hiện khi chấp nhận đính chính';
      END IF;
    END IF;
    RETURN NEW;
  END IF;

  -- INSERT. Khoá loại trừ kết quả: mọi lần cấp cho cùng kết quả chạy tuần tự (Codex vòng 3 #1).
  SELECT * INTO kq FROM public.tap_huan_ket_qua WHERE "id" = NEW."ketQuaId" FOR UPDATE;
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
  IF NEW."daThuHoi" OR NEW."thuHoiDinhChinhId" IS NOT NULL THEN
    RAISE EXCEPTION 'Không tạo Giấy chứng nhận ở trạng thái đã thu hồi';
  END IF;
  NEW."createdAt" := now();
  -- Ảnh chụp nhân thân từ học viên (khoá chia sẻ: đính chính song song phải chờ hoặc GCN phải chờ đính chính xong)
  SELECT * INTO hv FROM public.tap_huan_hoc_vien WHERE "id" = kq."hocVienId" FOR SHARE;
  NEW."hoTen" := hv."hoTen";
  NEW."ngaySinh" := hv."ngaySinh";
  NEW."diaChiThuongTru" := hv."diaChiThuongTru";
  NEW."soDinhDanh" := hv."soDinhDanh";
  IF NEW."capLaiTuId" IS NULL THEN
    -- Cấp lần đầu: kết quả chưa từng có GCN (kể cả đã thu hồi) — cấp lại phải qua đính chính.
    IF EXISTS (SELECT 1 FROM public.tap_huan_gcn WHERE "ketQuaId" = NEW."ketQuaId") THEN
      RAISE EXCEPTION 'Kết quả đã có Giấy chứng nhận; cấp lại phải kèm bản đính chính và GCN cũ đã thu hồi';
    END IF;
  ELSE
    SELECT * INTO cu FROM public.tap_huan_gcn WHERE "id" = NEW."capLaiTuId" FOR UPDATE;
    IF cu."id" IS NULL OR cu."ketQuaId" <> NEW."ketQuaId" OR NOT cu."daThuHoi" THEN
      RAISE EXCEPTION 'GCN cấp lại phải trỏ GCN cũ của cùng kết quả và GCN cũ đã thu hồi';
    END IF;
    IF cu."thuHoiDinhChinhId" IS DISTINCT FROM NEW."dinhChinhId" THEN
      RAISE EXCEPTION 'Chỉ cấp lại GCN đã bị thu hồi do chính bản đính chính này (GCN thu hồi vì lý do khác không cấp lại)';
    END IF;
    SELECT * INTO d FROM public.tap_huan_dinh_chinh WHERE "id" = NEW."dinhChinhId";
    IF d."id" IS NULL OR NOT d."daApDung" OR d."hocVienId" <> kq."hocVienId" THEN
      RAISE EXCEPTION 'Bản đính chính không thuộc học viên này hoặc chưa áp dụng';
    END IF;
    IF NEW."giaTriDen" <> cu."giaTriDen" OR NEW."ngayCap" < cu."ngayCap" OR NEW."ngayCap" < d."ngayVbDinhChinh" THEN
      RAISE EXCEPTION 'GCN cấp lại giữ "giá trị đến" của GCN gốc (%) và ngày cấp không trước GCN cũ, văn bản đính chính', cu."giaTriDen";
    END IF;
    IF NEW."ngayCap" > cu."giaTriDen" THEN
      RAISE EXCEPTION 'GCN gốc đã hết giá trị (%): không cấp lại; lái xe phải tập huấn định kỳ', cu."giaTriDen";
    END IF;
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

-- (g) Bản đính chính: chỉ thêm, ở trạng thái "chưa áp dụng"; không xoá; "đã áp dụng" chỉ được bật từ trigger học viên
--     (pg_trigger_depth() >= 2) — ứng dụng không tự bật được (Codex vòng 3 #2).
CREATE OR REPLACE FUNCTION public.tap_huan_dinh_chinh_khoa() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Không xoá bản đính chính %', OLD."id";
  END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW."daApDung" THEN
      RAISE EXCEPTION 'Bản đính chính mới phải ở trạng thái chưa áp dụng';
    END IF;
    NEW."thucHienLuc" := now();
    RETURN NEW;
  END IF;
  IF pg_trigger_depth() < 2 OR OLD."daApDung" OR NOT NEW."daApDung"
     OR (NEW."id", NEW."hocVienId", NEW."giaTriCu", NEW."giaTriMoi", NEW."lyDo", NEW."soVbDinhChinh", NEW."ngayVbDinhChinh",
         NEW."nguoiThucHienId", NEW."thucHienLuc")
        IS DISTINCT FROM (OLD."id", OLD."hocVienId", OLD."giaTriCu", OLD."giaTriMoi", OLD."lyDo", OLD."soVbDinhChinh", OLD."ngayVbDinhChinh",
         OLD."nguoiThucHienId", OLD."thucHienLuc") THEN
    RAISE EXCEPTION 'Bản đính chính % không sửa được', OLD."id";
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS tap_huan_dinh_chinh_khoa_trg ON public.tap_huan_dinh_chinh;
CREATE TRIGGER tap_huan_dinh_chinh_khoa_trg BEFORE INSERT OR UPDATE OR DELETE ON public.tap_huan_dinh_chinh
  FOR EACH ROW EXECUTE FUNCTION public.tap_huan_dinh_chinh_khoa();

-- (h) Đính chính thông tin nhân thân học viên. p_moi: object chỉ gồm các khoá cần sửa trong
--     {hoTen, ngaySinh ('YYYY-MM-DD'), diaChiThuongTru, soDinhDanh}; giá trị là chuỗi không rỗng.
--     Chuẩn hoá như lapNoiDungDinhChinh (TS): bỏ khoảng trắng đầu/cuối; số định danh bỏ mọi khoảng trắng (Codex vòng 3 #6).
--     Khoá học viên trước (thứ tự: học viên → đợt → GCN). Trigger học viên thu hồi mọi GCN đang hiệu lực của học viên.
CREATE OR REPLACE FUNCTION public.tap_huan_dinh_chinh_hoc_vien(
  p_id text, p_hoc_vien text, p_moi jsonb, p_ly_do text, p_so_vb text, p_ngay_vb date, p_nguoi text
) RETURNS void LANGUAGE plpgsql AS $$
DECLARE hv public.tap_huan_hoc_vien%ROWTYPE; cu jsonb; moi jsonb; chuan jsonb := '{}'::jsonb; k text; v text;
BEGIN
  IF p_moi IS NULL OR jsonb_typeof(p_moi) <> 'object' OR p_moi = '{}'::jsonb THEN
    RAISE EXCEPTION 'Nội dung đính chính rỗng';
  END IF;
  FOR k IN SELECT jsonb_object_keys(p_moi) LOOP
    IF k NOT IN ('hoTen', 'ngaySinh', 'diaChiThuongTru', 'soDinhDanh') THEN
      RAISE EXCEPTION 'Trường % không đính chính được qua đường này (chỉ họ tên, ngày sinh, địa chỉ thường trú, số định danh)', k;
    END IF;
    IF jsonb_typeof(p_moi -> k) <> 'string' THEN
      RAISE EXCEPTION 'Giá trị mới của % phải là chuỗi không rỗng', k;
    END IF;
    v := regexp_replace(p_moi ->> k, '^\s+|\s+$', '', 'g');
    IF k = 'soDinhDanh' THEN v := regexp_replace(v, '\s', '', 'g'); END IF;
    IF v = '' THEN
      RAISE EXCEPTION 'Giá trị mới của % phải là chuỗi không rỗng', k;
    END IF;
    IF k = 'ngaySinh' THEN
      chuan := chuan || jsonb_build_object(k, v::date);   -- ngày sai định dạng báo lỗi tại đây
    ELSE
      chuan := chuan || jsonb_build_object(k, v);
    END IF;
  END LOOP;
  SELECT * INTO hv FROM public.tap_huan_hoc_vien WHERE "id" = p_hoc_vien FOR UPDATE;
  IF hv."id" IS NULL THEN
    RAISE EXCEPTION 'Không có học viên %', p_hoc_vien;
  END IF;
  cu := jsonb_build_object('hoTen', hv."hoTen", 'ngaySinh', hv."ngaySinh",
                           'diaChiThuongTru', hv."diaChiThuongTru", 'soDinhDanh', hv."soDinhDanh");
  moi := cu || chuan;
  IF moi = cu THEN
    RAISE EXCEPTION 'Nội dung đính chính không khác thông tin hiện có';
  END IF;
  INSERT INTO public.tap_huan_dinh_chinh ("id", "hocVienId", "giaTriCu", "giaTriMoi", "lyDo", "soVbDinhChinh", "ngayVbDinhChinh", "nguoiThucHienId")
  VALUES (p_id, p_hoc_vien, cu, moi, p_ly_do, p_so_vb, p_ngay_vb, p_nguoi);
  PERFORM set_config('tap_huan.dinh_chinh', p_id, true);
  UPDATE public.tap_huan_hoc_vien
     SET "hoTen" = moi ->> 'hoTen', "ngaySinh" = (moi ->> 'ngaySinh')::date,
         "diaChiThuongTru" = moi ->> 'diaChiThuongTru', "soDinhDanh" = moi ->> 'soDinhDanh'
   WHERE "id" = p_hoc_vien;
  -- Trigger học viên đã đánh dấu bản đính chính và thu hồi GCN đang hiệu lực.
  PERFORM set_config('tap_huan.dinh_chinh', '', true);
END $$;

-- v8: phiên bản đã cài, để ứng dụng biết CSDL có đúng bản 060 nó cần (như qlvt_061_phien_ban).
CREATE OR REPLACE FUNCTION public.tap_huan_060_phien_ban() RETURNS text LANGUAGE sql IMMUTABLE AS $$ SELECT '060_v9'::text $$;

COMMIT;
