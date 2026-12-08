# QLVT Bước 1 — Tập huấn nghiệp vụ vận tải cho lái xe KDVT: thiết kế nháp

Trạng thái: **PROPOSED**, soạn 01/12/2026. Đã có hàm thuần + test và migration NHÁP v6 (thử trên bản sao 145/145, Codex 4 vòng); CHƯA áp CSDL thật, chưa có API, giao diện.
Cấp việc: **L** (bảng mới, mẫu pháp lý, dữ liệu cá nhân của lái xe). Người dùng đã trả lời 6 câu ở mục 8 ngày 01/12/2026.
Liên quan: `docs/qlvt/QLVT_KHAO_SAT_V11.md` §6 (phương án C, Bước 1), §7 câu 4.

## 1. Căn cứ (VERIFIED trên bản trong kho `G:\My Drive\Tailieu_VBPL`)

| Nội dung | Nguồn | Ghi chú |
|---|---|---|
| Đối tượng: người lái xe KDVT (k1); khung 04 bài, tối thiểu 24 giờ gồm 02 giờ kiểm tra (k2); thời điểm: trước khi lái xe KDVT và định kỳ không quá 05 năm kể từ ngày cấp GCN (k3); điều kiện cán bộ tập huấn (k4) | NĐ 158/2024 Đ12 k1–k4 (`Ngh Dinh 158_2024_ND-CP ... .pdf`) | NĐ 218 không sửa k1–k4 |
| Sở Xây dựng có trách nhiệm tổ chức tập huấn; thông báo kế hoạch cho đơn vị KDVT **tối thiểu trước 30 ngày** tính đến ngày bắt đầu; đơn vị KDVT gửi danh sách **trước 20 ngày**; Sở tổng hợp, chia lớp, ban hành **quyết định tổ chức tập huấn**; quản lý, kiểm tra, cấp GCN theo **Phụ lục VI**; lưu hồ sơ (biên bản tổng kết, danh sách hoàn thành, bài kiểm tra, quyết định công nhận kết quả) **05 năm từ ngày kết thúc** | NĐ 218/2026 Đ4 k1 (thay Đ12 k5 NĐ 158) | Hiệu lực 10/8/2026 (NĐ 218 Đ39 k1) |
| Hình thức tập huấn: trực tiếp hoặc trực tuyến | NĐ 218 Đ4 k2 (thay Đ12 k6) | |
| Kiểm tra 120 phút, thang 10, **≥ 5 điểm là đạt**; phải dự đủ thời gian mới được kiểm tra; kiểm tra viết trên giấy, hoặc trắc nghiệm máy tính nếu Sở có phần mềm chuyên dụng có ngân hàng câu hỏi, trộn đề, chấm tự động; dưới 5 điểm thì **kiểm tra lại sau tối thiểu 05 ngày làm việc** kể từ ngày kết thúc mỗi đợt; GCN **giá trị 05 năm kể từ ngày cấp** | NĐ 218 Đ4 k3 (thay Đ12 k7) | |
| Bãi bỏ Đ12 k8 NĐ 158 | NĐ 218 Đ38 k8 | |
| GCN do đơn vị khác cấp trước 10/8/2026 tiếp tục dùng đến hết giá trị | NĐ 218 Đ39 k5 điểm d | Cần tra cứu được GCN cũ khi lái xe đến tập huấn định kỳ |
| Mẫu GCN: khổ 90 × 60 mm; ảnh 3×4 không quá 06 tháng, dấu giáp lai góc phải dưới ảnh; trường: số, họ tên, ngày sinh, địa chỉ thường trú, số CCCD, nơi tập huấn, thời gian từ–đến, "GCN có giá trị đến", nơi ký, ngày, thủ trưởng đơn vị ký đóng dấu | NĐ 158 Phụ lục VI (`Phu luc Nghi dinh 158.docx`) | NĐ 218 không thay Phụ lục VI (Phụ lục VI của NĐ 218 là mẫu thay cho Phụ lục XI NĐ 158) |

## 2. Quy trình và mốc thời hạn

| # | Bước | Người làm | Mốc kiểm bằng mã |
|---|---|---|---|
| 1 | Lập kế hoạch đợt tập huấn: thời gian, địa điểm, cán bộ tập huấn, hình thức, kinh phí/học viên | Phòng QLVT | Ngày thông báo ≤ ngày bắt đầu − 30 ngày (cảnh báo nếu muộn) |
| 2 | Thông báo kế hoạch cho đơn vị KDVT | Phòng QLVT (văn bản ký ngoài hệ thống) | Ghi số, ngày văn bản thông báo |
| 3 | Đơn vị KDVT gửi danh sách lái xe | Đơn vị KDVT → Sở | Ngày nhận ≤ ngày bắt đầu − 20 ngày (nhận muộn: cho ghi, đánh dấu "muộn", cán bộ quyết) |
| 4 | Tổng hợp, chia lớp (hàng hóa / hành khách / chung), thời khóa biểu | Phòng QLVT | Mỗi học viên thuộc một lớp |
| 5 | Quyết định tổ chức tập huấn | Lãnh đạo Sở ký | Có số, ngày QĐ mới được mở lớp |
| 6 | Tập huấn, điểm danh số giờ | Phòng QLVT, cán bộ tập huấn | Đủ giờ mới được kiểm tra |
| 7 | Kiểm tra, nhập điểm | Phòng QLVT | Điểm 0–10; đạt khi ≥ 5 (mã thuần, có test) |
| 8 | Kiểm tra lại cho người dưới 5 điểm | Phòng QLVT | Sớm nhất là ngày lịch liền sau ngày làm việc thứ 5 kể từ ngày kết thúc đợt (ngày kết thúc không tính). Ví dụ kết thúc 19/11/2026 (thứ Năm) → ngày làm việc thứ 5 là 26/11 → sớm nhất 27/11. INFERRED, chọn phía an toàn. Ứng dụng tính theo lịch nghỉ; CSDL chỉ chặn sàn ngày kết thúc + 6 ngày lịch |
| 9 | Biên bản tổng kết; quyết định công nhận kết quả (có thể có QĐ bổ sung sau kiểm tra lại) | Lãnh đạo Sở ký | QĐ không trước ngày kết thúc đợt, không trước ngày kiểm tra. Công nhận chỉ khi học viên đã có lớp, dự đủ số giờ học của lớp, đủ ngày sinh, địa chỉ, số định danh. Khoá **từng kết quả** đã công nhận (và học viên của nó). Khi đợt đã có QĐ hoặc biên bản: không xoá kết quả nào (kể cả người trượt), không sửa, xoá lớp |
| 10 | Cấp GCN theo Phụ lục VI, in khổ 90 × 60 mm | Phòng QLVT lập, thủ trưởng ký | Số GCN duy nhất; giá trị đến tính bằng mã (xem 8.3) |
| 11 | Lưu hồ sơ | Phòng QLVT | Đợt có QĐ: không xoá cứng trước ngày kết thúc + 05 năm (kết thúc 29/02 → hạn 01/03). Bản giấy: ghi nơi lưu ở `noiLuuHoSo` |
| 12 | Nhắc tập huấn định kỳ | Hệ thống | Liệt kê GCN sắp hết giá trị (ví dụ 90 ngày) |

## 3. Vì sao không dùng biểu mẫu động `nghiep_vu_ban_ghi`

Trang `phong-ql-vt/dao-tao-sat-hach` hiện chỉ là biểu mẫu động 4 trường (`app/lib/nghiep-vu/schema.ts:430-437`), mỗi bản ghi là một lớp, không có học viên. Biểu mẫu động lưu JSON, không ràng buộc được: số GCN duy nhất, điểm 0–10, khoá sau QĐ công nhận, chặn xoá trong 05 năm lưu trữ, che CCCD từng học viên. Vì vậy đề xuất bảng riêng. Trang hiện có giữ nguyên, thêm liên kết sang phân hệ mới.

## 4. Dữ liệu (migration NHÁP v2 `docs/database/nhap/060_tap_huan_lai_xe.NHAP.sql`)

Tên cột camelCase có ngoặc kép như migration 058; truy cập bằng SQL thô, không thêm model Prisma. Trạng thái đợt, lớp **suy ra** từ dữ liệu (có QĐ tổ chức, có QĐ công nhận…) theo `nguyen-tac-trang-thai-dong`, không lưu cờ tay. Mô tả đầy đủ ràng buộc ở phần đầu tệp migration; tóm tắt:

- `tap_huan_dot`: kế hoạch, văn bản thông báo, QĐ tổ chức, ngày biên bản tổng kết, nơi lưu hồ sơ giấy, khoá mềm.
- `tap_huan_lop`: chuyên ngành (HANG_HOA/HANH_KHACH/CHUNG), `tongGioHoc` (≥ 22), cán bộ tập huấn (tiêu chí Đ12 k4).
- `tap_huan_don_vi_dang_ky`: đơn vị KDVT gửi danh sách, ngày nhận.
- `tap_huan_hoc_vien`: thuộc **đợt** (bất biến), lớp gán sau; khoá ngoại ghép buộc lớp, đơn vị đăng ký cùng đợt; số định danh 9 hoặc 12 chữ số, không trùng trong đợt.
- `tap_huan_qd_cong_nhan`: nhiều QĐ/đợt (lần đầu + bổ sung), số QĐ duy nhất.
- `tap_huan_ket_qua`: mỗi lần kiểm tra một dòng; chuỗi lần liên tục, lần sau chỉ khi lần trước dưới 5; gắn `qdCongNhanId` là công nhận.
- `tap_huan_gcn`: gắn **một kết quả** đạt đã công nhận; số duy nhất; CHECK giá trị đến chính xác; chỉ được thu hồi, không sửa, không xoá.
- `tap_huan_phu_trach`: người được xem đủ CCCD và in GCN (quyết định 8.6).
- (Không làm ở Bước 1, quyết định 8.5) `tap_huan_gcn_ngoai`: GCN do đơn vị khác cấp trước 10/8/2026.

Ghi đồng thời: trigger khoá dòng học viên trước mọi thay đổi kết quả, khoá QĐ, đợt, lớp khi đọc để kiểm (đã thử hai kết nối song song trên bản sao).

## 5. Quy tắc tính bằng mã (hàm thuần `lib/qlvt/tap-huan.ts`, có test)

1. `hanThongBao(ngayBatDau) = ngayBatDau − 30 ngày lịch`; `hanNhanDanhSach(ngayBatDau) = ngayBatDau − 20 ngày lịch`. Cách đếm "trước 30 ngày tính đến ngày bắt đầu" là INFERRED (ngày lịch, vì văn bản không ghi "ngày làm việc").
2. `duDieuKienKiemTra(soGioDu, tongGioHoc) = soGioDu >= tongGioHoc`; `tongGioHoc` lấy từ lớp (mặc định 22 giờ học = 24 giờ trừ 02 giờ kiểm tra theo bảng Đ12 k2; lớp thực tế có thể dài hơn).
3. `dat(diem) = diem >= 5`, chặn ngoài khoảng 0–10.
4. `ngaySomNhatKiemTraLai(ngayKetThucDot) = congNgayLamViec(ngayKetThucDot, 5, lichNghi) + 1 ngày lịch` (phải qua trọn 05 ngày làm việc; INFERRED). `duocKiemTraLai` trả `{ duoc, thieuLichNghi }`; khi thiếu lịch nghỉ của năm, giao diện phải cảnh báo.
5. `giaTriDen(ngayCap) = ngayCap + 5 năm − 1 ngày` (quyết định 8.3).
6. `hanLuuTru(ngayKetThuc) = ngayKetThuc + 5 năm` (29/02 → 01/03, khớp trigger). Mọi ngày vào được chuẩn hoá `YYYY-MM-DD` trước khi so sánh.

Không dùng LLM cho bất kỳ quy tắc nào ở trên.

## 6. Phân quyền và dữ liệu cá nhân

- Ghi: cán bộ Phòng QLVT (theo `to_chuc` của tài khoản) và quản trị. Lãnh đạo Sở xem toàn bộ (`isLeadership`), CCCD vẫn che theo quy tắc hiện hành trừ nhóm được phép.
- Số CCCD của lái xe là dữ liệu cá nhân: che khi hiển thị danh sách (chỉ 4 số cuối), hiện đầy đủ chỉ khi in GCN và chỉ cho người có quyền in. Không ghi CCCD thật vào test, log, memory.
- AI không có đường ghi nào vào các bảng trên. Nếu sau này làm ngân hàng câu hỏi: AI chỉ soạn nháp, người duyệt; không tự chấm, không tự cấp GCN. Kiểm bằng test quyền.
- Ký QĐ, GCN: ngoài hệ thống hoặc ký số VGCA như phân hệ nghỉ phép; hệ thống chỉ lưu số, ngày, người ký.

## 7. Ngoài phạm vi Bước 1

- Cổng cho đơn vị KDVT tự đăng nhập đăng ký học viên (chờ 8.4). Bước 1 nhận danh sách bằng tệp Excel qua skill `nhap-excel`.
- Phần mềm thi trắc nghiệm trên máy tính (NĐ 218 Đ4 k3 điểm b). Bước 1 nhập điểm tay.
- Kết nối CSDL vận tải quốc gia.

## 8. Quyết định của người dùng (01/12/2026)

1. **Đã mở lớp từ 10/8/2026, KHÔNG cần nhập lại.** Hệ thống quản lý từ lớp tiếp theo; không làm chức năng nhập lớp cũ.
2. **Chưa có mẫu QĐ và cách đánh số GCN: Claude đề xuất, người dùng duyệt trước khi dùng.** Đề xuất số GCN: `<số thứ tự 4 chữ số>/<năm cấp>/GCNTH-SXD` (ví dụ `0001/2026/GCNTH-SXD`), đếm lại từ 0001 mỗi năm, duy nhất toàn Sở (PROPOSED, chờ duyệt). Mẫu QĐ tổ chức tập huấn và QĐ công nhận kết quả: soạn nháp ở bước giao diện, theo thể thức NĐ 30/2020.
3. **"GCN có giá trị đến" = ngày cấp + 05 năm − 01 ngày** (cấp 15/12/2026 → 14/12/2031). Cấp ngày 29/02: mốc tròn 05 năm rơi vào năm không nhuận được tính là 01/03, nên giá trị đến 28/02 (INFERRED, ghi trong test).
4. **Chưa mở cổng cho đơn vị KDVT.** Nhận danh sách bằng Excel/văn bản, cán bộ QLVT nhập.
5. **Chưa lưu GCN cũ do đơn vị khác cấp.** Bỏ bảng `tap_huan_gcn_ngoai` khỏi Bước 1.
6. **Xem đầy đủ số CCCD lái xe: chỉ cán bộ QLVT được giao phụ trách tập huấn (bao gồm người in GCN) và quản trị.** Lãnh đạo Sở xem danh sách nhưng CCCD vẫn che. Vì quyền trong hệ thống gắn theo vai trò (`roles`, `role_permissions`), không gắn theo từng người, nên thêm bảng nhỏ `tap_huan_phu_trach` (user_id, người giao, thời điểm giao, khoá mềm). Chỉ quản trị và lãnh đạo Phòng QLVT được giao.

## 9. Cách làm khi được duyệt (tiêu chí nghiệm thu giữ như §6 `QLVT_KHAO_SAT_V11.md`)

1. Hàm thuần `lib/qlvt/tap-huan.ts` + test (MEDIUM, làm được ngay sau khi chốt 8.3).
2. Nháp migration `060` + rollback ở `docs/database/nhap/`, thử trên bản sao: áp, áp lại, hoàn tác, trigger khoá. Codex 2 vòng, tự kiểm chứng.
3. Áp vào CSDL thật: HIGH, hỏi riêng, ngoài giờ, sao lưu trước.
4. API + giao diện (danh sách đợt, lớp, học viên, nhập điểm, in GCN 90 × 60 mm), test quyền.
5. Commit, triển khai: hỏi riêng (push `main` = production).

## 10. Phản biện Codex vòng 1 (01/12/2026) và kiểm chứng

15 phát hiện. Tôi kiểm chứng từng phát hiện trên mã; mỗi chỗ sửa có tình huống thử trên bản sao. Sau khi sửa: hàm thuần 12/12 PASS, ESLint 0 lỗi, bản sao 93/93 PASS (gồm 4 kiểm tra ghi đồng thời bằng hai kết nối).

| # | Phát hiện | Mức | Kiểm chứng | Xử lý |
|---|---|---|---|---|
| 1 | Công nhận, cấp GCN dù chưa dự đủ giờ | HIGH | ĐÚNG | Cột `tongGioHoc` của lớp; gắn QĐ đòi `soGioDu >= tongGioHoc` |
| 2 | Lần 1 đạt vẫn thêm lần 2 (hai GCN); lần 2 không có lần 1; kiểm tra lại ngay | HIGH | ĐÚNG | Chuỗi lần liên tục, lần sau chỉ khi lần trước < 5; sàn ngày kết thúc + 6 ngày lịch; không cho lần trước "thành đạt" khi đã có lần sau |
| 3 | Đổi đợt của học viên song song với gắn QĐ | HIGH | ĐÚNG (dotId đổi được) | `dotId` học viên, lớp, QĐ và `hocVienId` của kết quả bất biến; khoá dòng học viên FOR UPDATE |
| 4 | Đổi đợt của QĐ song song với gắn QĐ | HIGH | ĐÚNG | Như #3; khoá QĐ FOR SHARE khi gắn |
| 5 | Hồ sơ lưu trữ chưa được bảo vệ đủ (kết quả người trượt, lớp, biên bản) | HIGH | ĐÚNG | Khi đợt có QĐ hoặc biên bản: không xoá kết quả, không sửa/xoá lớp, ngày biên bản không đổi; thêm `noiLuuHoSo` |
| 6 | Rollback cho xoá khi còn QĐ, kết quả chưa công nhận | HIGH | ĐÚNG | Rollback từ chối khi còn GCN, kết quả bất kỳ, QĐ, hoặc đợt có biên bản |
| 7 | CHECK giá trị đến cho lọt cùng ngày sau 5 năm, và 27/02 khi cấp 29/02 | MEDIUM | ĐÚNG | CHECK bằng đúng biểu thức (29/02 xử lý riêng) |
| 8 | Học viên có `dotId` không tồn tại lọt do MATCH SIMPLE | MEDIUM | **SAI**: `dotId` đã có khoá ngoại riêng (dòng 94 bản v1); thử trên bản sao báo lỗi khoá ngoại | Giữ nguyên, thêm tình huống thử |
| 9 | QĐ trước ngày kết thúc đợt, ngày kiểm tra ngoài đợt | MEDIUM | ĐÚNG | QĐ ≥ ngày kết thúc đợt; QĐ ≥ ngày kiểm tra; lần 1 trong khoảng đợt |
| 10 | Công nhận khi thiếu ngày sinh, địa chỉ, số định danh | MEDIUM | ĐÚNG | Gắn QĐ đòi đủ lớp, ngày sinh, địa chỉ, số định danh |
| 11 | `duocKiemTraLai` bỏ cờ thiếu lịch nghỉ | MEDIUM | ĐÚNG | Trả `{ duoc, thieuLichNghi }` |
| 12 | Hạn lưu trữ 29/02 lệch giữa SQL và TS | MEDIUM | ĐÚNG | Cả hai dùng 01/03 |
| 13 | Tài liệu ghi mốc kiểm tra lại khác mã | MEDIUM | ĐÚNG | Sửa §2, §5, kèm ví dụ |
| 14 | So sánh chuỗi ngày chưa chuẩn hoá (khoảng trắng) | LOW | ĐÚNG (`parseNgay` có `trim()`) | Chuẩn hoá trước khi so sánh; thêm test |
| 15 | Tài liệu mô tả mô hình cũ | LOW | ĐÚNG | Sửa đầu tệp, §4 |

## 11. Phản biện Codex vòng 2 (01/12/2026) và kiểm chứng

11 phát hiện. Sau khi sửa: hàm thuần 12/12 PASS; `npm test` 371/371; ESLint 0 lỗi; bản sao 107/107 PASS. Trong đó có 2 cuộc đua ghi đồng thời Codex nêu, chạy lại bằng hai kết nối: thêm QĐ trong lúc sửa lớp; ghi biên bản trong lúc xoá kết quả. Cả hai đều chờ khoá đợt rồi bị từ chối.

| # | Phát hiện | Mức | Kiểm chứng | Xử lý |
|---|---|---|---|---|
| 1 | Thêm QĐ song song với sửa/xoá lớp: không loại trừ nhau | HIGH | ĐÚNG (QĐ chỉ lấy FOR SHARE đợt, lớp không khoá đợt) | Khoá chung theo đợt FOR NO KEY UPDATE ở mọi thao tác chốt và sửa nội dung đợt; đọc trạng thái sau khi có khoá |
| 2 | Thêm QĐ/ghi biên bản song song với xoá kết quả | HIGH | ĐÚNG (hai FOR SHARE không xung đột) | Như #1 |
| 3 | Sửa ngày lần trước thành sau lần kế tiếp | HIGH | ĐÚNG | Kiểm ngày lần kế tiếp khi sửa |
| 4 | Đổi ngày đợt khi đã có kết quả/biên bản nhưng chưa có QĐ | HIGH | ĐÚNG | Không đổi ngày, đơn vị khi đã có kết quả hoặc đã chốt |
| 5 | `NaN` lọt CHECK `>= 0`, công nhận người không có số giờ hợp lệ | HIGH | ĐÚNG (numeric NaN lớn hơn mọi số trong PostgreSQL); thử INSERT NaN trên bản sao | CHECK loại NaN cho số giờ, số giờ lớp, điểm, kinh phí |
| 6 | Sau chốt vẫn sửa được kết quả chưa công nhận và học viên | HIGH | ĐÚNG | Sau chốt: kết quả lần 1 chỉ được gắn QĐ; kiểm tra lại (lần 2+) sửa được tới khi có QĐ của nó; học viên không xoá, chỉ điền trường còn trống |
| 7 | Hàm STABLE đọc trạng thái chốt | MEDIUM | ĐÚNG một phần (rủi ro thật là race #1–2) | Đổi VOLATILE + khoá chung |
| 8 | Rollback có thể khoá chết với giao dịch đang ghi | MEDIUM | ĐÚNG (thứ tự khoá khác luồng ứng dụng) | `SET LOCAL lock_timeout = '5s'`; ghi rõ chạy trong cửa sổ dừng ghi |
| 9 | Không có đường đính chính thông tin sai (gõ nhầm họ tên…) sau công nhận, cấp lại GCN | MEDIUM | ĐÚNG | **CHƯA sửa, cần người dùng quyết định** (xem §12) |
| 10 | Kiểm tra lần 1 bắt buộc trong thời gian đợt chặn ca kiểm tra sau ngày kết thúc | MEDIUM | **Không coi là lỗi**: bảng Đ12 k2 NĐ 158 tính "Tổ chức kiểm tra 02 giờ" trong tổng 24 giờ chương trình, nên bài kiểm tra lần 1 thuộc thời gian đợt | Giữ nguyên |
| 11 | `phanTichSoGcn` nhận năm ngoài miền | LOW | ĐÚNG | Dùng chung kiểm tra với `taoSoGcn`; thêm test |

## 12. Việc còn mở

1. **Đính chính sau công nhận:** người dùng duyệt làm (01/12/2026), xem §13.
2. ~~Định dạng số GCN~~: **người dùng duyệt 08/12/2026** `NNNN/YYYY/GCNTH-SXD`, bắt đầu 0001 (Khoá 01 chưa cấp tay). Migration nháp v8 thêm CHECK `tap_huan_gcn_so_chk` (dạng, khác 0000, năm = năm ngày cấp); hàm `soGcnTiepTheo`. Bộ thử bản sao khôi phục vào `tools/qlvt/thu-060-ban-sao.mjs`: **194/194 PASS**; bỏ CHECK thì 7 ca v8 đỏ.
3. Áp migration 060 vào CSDL thật: HIGH, hỏi riêng, ngoài giờ, sao lưu trước.
4. ~~API, giao diện, in GCN~~ **đã viết 08/12/2026 (QV-02), CHƯA triển khai, CHƯA xem trên trình duyệt**:
   - Lớp máy chủ `app/lib/qlvt/tap-huan-may-chu.ts` (quyền, che CCCD, cấp số GCN trong khoá tư vấn `tap_huan_so_gcn`, thử lại khi 40P01), kiểm dữ liệu vào `app/lib/qlvt/tap-huan-vao.ts`.
   - API `app/api/qlvt/tap-huan` (GET/POST), `[id]` (GET/PUT/POST theo `thaoTac`), `phu-trach`.
   - Trang `/dashboard/phong-ql-vt/tap-huan` (danh sách, tạo đợt), `[id]` (lớp, đơn vị, học viên, nhập điểm, QĐ công nhận, cấp/thu hồi GCN), `[id]/in-gcn` (khổ 90 × 60 mm theo nguyên văn Phụ lục VI, mặt sau "Những điều cần lưu ý"), `phu-trach`. Menu: `sidebar-new.tsx`.
   - Bằng chứng: bản sao `tools/qlvt/thu-tap-huan-may-chu.mjs` 48/48 (đột biến 5 chỗ đều đỏ); `npm test` 505/505; ESLint sạch; kiểm kiểu tệp mới 0 lỗi.
   - Chưa làm: đính chính nhân thân, huỷ kết quả, đình chỉ học viên (CSDL đã có, chưa có giao diện); nhập Excel danh sách; mẫu QĐ tổ chức / QĐ công nhận; in hai mặt cần đảo cột mặt sau khi in máy hai mặt.

## 13. Đính chính thông tin học viên và cấp lại GCN (người dùng duyệt 01/12/2026)

Phạm vi: chỉ sửa **thông tin nhân thân in trên GCN**: họ tên, ngày sinh, địa chỉ thường trú, số định danh. KHÔNG sửa điểm, số giờ dự, lớp, kết quả qua đường này: sai điểm hay sai kết quả là việc phúc tra, xử lý theo quyết định riêng và nằm ngoài Bước 1 (UNKNOWN: chưa có căn cứ quy trình phúc tra trong kho).

Cách làm (migration 060 v6):
1. Bảng `tap_huan_dinh_chinh`: học viên, giá trị cũ, giá trị mới (đủ 4 trường), lý do, số và ngày văn bản đính chính, người thực hiện, thời điểm (trigger đặt), cờ "đã áp dụng". Bản mới phải ở trạng thái chưa áp dụng; không xoá; cờ chỉ được bật từ bên trong trigger học viên.
2. Hàm CSDL `tap_huan_dinh_chinh_hoc_vien(...)`: chuẩn hoá (bỏ khoảng trắng đầu/cuối; số định danh bỏ mọi khoảng trắng, như `lapNoiDungDinhChinh`), ghi bản đính chính rồi sửa học viên trong cùng giao dịch.
3. Trigger học viên chỉ cho sửa học viên đã khoá khi có đúng một bản đính chính **chưa áp dụng**, tạo trong cùng giao dịch, cùng học viên, giá trị cũ/mới khớp từng trường, các cột khác không đổi, 4 trường không trống. Trigger đánh dấu "đã áp dụng" và **thu hồi mọi GCN đang hiệu lực** của học viên (ghi liên kết bản đính chính). Đặt ở trigger để mọi đường đính chính được chấp nhận đều để vết và thu hồi GCN cũ.
4. Cấp lại GCN: số mới, `capLaiTuId` trỏ GCN cũ **bị thu hồi do chính bản đính chính đó**; GCN thu hồi vì lý do khác không cấp lại được. Mỗi kết quả tối đa một GCN gốc và một GCN đang hiệu lực; mỗi GCN cấp lại tối đa một lần; không cấp lại khi GCN gốc đã hết giá trị.
5. GCN lưu **ảnh chụp nhân thân** lúc cấp (trigger điền từ học viên), dùng để in.
6. **Giá trị đến của GCN cấp lại giữ nguyên như GCN gốc**: cấp lại vì sửa thông tin không phải tập huấn lại, nên không kéo dài thời hạn 05 năm. Codex nhận xét câu "05 năm kể từ ngày cấp" (NĐ 218 Đ4 k3 điểm c) cũng có thể đọc là tính từ ngày cấp lại; văn bản không nói rõ. **Người dùng chốt giữ hạn gốc (01/12/2026)**, theo phía chặt.

Giới hạn còn lại: ứng dụng dùng chung một tài khoản CSDL. CSDL bảo đảm mọi lần vượt khoá đều có bản đính chính khớp dữ liệu và thu hồi GCN cũ, nhưng "người thực hiện", "lý do", "văn bản" do ứng dụng khai: CSDL không xác thực được con người. Tầng API phải lấy người thực hiện từ phiên đăng nhập và chỉ cho người trong `tap_huan_phu_trach` gọi.

### Phản biện Codex cho phần đính chính (01/12/2026)

Vòng 3 (bản v4), 7 phát hiện, tôi kiểm chứng cả 7 đúng và đã sửa:

| # | Phát hiện | Mức | Xử lý |
|---|---|---|---|
| 1 | Cuộc đua cấp hai GCN gốc (cấp rồi thu hồi chưa commit) | BLOCKER | Khoá kết quả FOR UPDATE khi cấp; chỉ mục duy nhất GCN gốc theo kết quả. Thử bằng hai kết nối |
| 2 | Ứng dụng tự tạo bản "đã áp dụng" hoặc tự bật cờ | BLOCKER | Bản mới buộc chưa áp dụng; cờ chỉ bật từ trigger (`pg_trigger_depth() >= 2`) |
| 3 | Đường trực tiếp vượt kiểm tra nội dung (xoá ngày sinh) | HIGH | Cấm để trống 4 trường; bản đính chính phải tạo trong cùng giao dịch |
| 4 | Hồi sinh GCN thu hồi vì lý do khác | HIGH | Cột `thuHoiDinhChinhId`; cấp lại đòi đúng bản đính chính đã thu hồi GCN cũ |
| 5 | GCN in thông tin cũ; đính chính không buộc thu hồi | HIGH | Ảnh chụp nhân thân trên GCN; tự thu hồi GCN đang hiệu lực |
| 6 | Chuẩn hoá khoảng trắng lệch TS/SQL | MEDIUM | SQL chuẩn hoá như TS |
| 7 | Cấp lại sau khi GCN gốc hết hạn | MEDIUM | Chặn |

Vòng xác nhận (bản v5), 4 phát hiện, cả 4 đúng và đã sửa (v6):

| # | Phát hiện | Mức | Xử lý |
|---|---|---|---|
| 1 | Đường trực tiếp không thu hồi GCN (thu hồi chỉ nằm trong hàm) | HIGH | Chuyển thu hồi vào trigger học viên |
| 2 | Liên kết thu hồi dựa vào biến giao dịch và mốc giờ do bên gọi kiểm soát | HIGH | Chỉ ghi được từ trong trigger (`pg_trigger_depth() >= 2`); mốc giờ do trigger đặt |
| 3 | `now()` là giờ bắt đầu giao dịch, so mốc giờ chặn nhầm đính chính hợp lệ | MEDIUM | Bỏ so mốc giờ |
| 4 | `btrim` chỉ bỏ dấu cách: họ tên chỉ có tab lọt | MEDIUM | "Không trống" = `~ '\S'` ở mọi chỗ |

Bằng chứng sau sửa: bản sao 145/145 PASS, gồm từng kịch bản tấn công trên, đường trực tiếp vẫn để vết và tự thu hồi GCN, mốc giờ bên gọi bị bỏ, 3 cuộc đua ghi đồng thời. Test TS 14/14; `npm test` 373/373; ESLint 0 lỗi.

## 14. Đối chiếu với Khoá 01-2026 đã tổ chức thực tế (01/12/2026, chỉ đọc)

Nguồn đã đọc (thư mục `G:\My Drive\Tailieu_VBPL\QLVT\Tập huấn nghiệp vị lái xe\` và `Chuong trinh khung\`): dự thảo QĐ tổ chức Khoá 01-2026 (.doc); tệp "Kế hoạch tập huấn cho lái xe KDVT năm 2026.pdf" trong thư mục Khoá 01, thực chất là **QĐ 1351/QĐ-SXD ngày 16/11/2026** tổ chức Khoá 01 (bản đã ban hành); Kế hoạch **7167/KH-SXD ngày 21/8/2026** (tệp cùng tên ở thư mục `QLVT\`); **QĐ 1285/QĐ-SXD ngày 28/10/2026** ban hành Nội quy, quy chế lớp; **QĐ 994/QĐ-CĐBVN ngày 10/8/2026** của Cục ĐBVN công bố tài liệu, chương trình khung, cùng chương trình khung và tài liệu kèm theo. Các văn bản này đều ký số: số, ngày nằm ở lớp chữ ký nên trích chữ ra trống; đã vẽ trang 1 để đọc (01/12/2026). Phụ lục chương trình khung, tài liệu để trống số là bình thường vì chỉ đính kèm QĐ 994. **Không mở** `Danh sách học viên khóa 01.xlsx` (dữ liệu cá nhân 39 lái xe).

Thực tế Khoá 01-2026 (VERIFIED trên QĐ 1351/QĐ-SXD đã ban hành): học 18–20/11/2026, 39 học viên, tại Cơ sở 1 Trường Trung cấp nghề Bình Minh Quảng Bình. QĐ **giao Trường tổ chức lớp**; Phòng QLVT chủ trì, tham mưu thành lập Tổ ra đề, Ban giám khảo, trình cấp GCN. Kết thúc lớp, Trường báo cáo danh sách học viên đủ điều kiện kiểm tra. Người ký QĐ tổ chức: KT. Giám đốc, Phó Giám đốc. Căn cứ trích trong QĐ: NĐ 158 (sửa bởi NĐ 218), QĐ "944"/QĐ-CĐBVN ngày 10/8/2026 (chương trình khung; số đúng là 994, xem Q-14.4), QĐ 07/2025/QĐ-UBND, Kế hoạch 8131-KH/SXD-CĐN-TCNGTVT-TCNBMQB ngày 21/8/2026, QĐ 1285/QĐ-SXD ngày 28/10/2026 (Nội quy, quy chế).

Khớp với thiết kế: chương trình khung 04 bài, tối thiểu 24 giờ (TH-01); điều kiện dự kiểm tra là học đủ thời lượng (TH-04); học viên có thể không qua đơn vị KDVT ("tự đăng ký", Quy chế Đ3 k2) và `dangKyId` cho phép trống; 3 ngày cho 24 giờ. Khoá 01 kết thúc thứ Sáu 20/11/2026 → kiểm tra lại sớm nhất 28/11/2026 (đã chạy `ngaySomNhatKiemTraLai`).

Khoảng trống so với thực tế (PROPOSED, cần người dùng quyết định trước khi sửa nháp 060):

| Mã | Thực tế | Thiết kế hiện tại | Đề xuất |
|---|---|---|---|
| Q-14.1 | Lớp do một **trường phối hợp** tổ chức (Trường TCN Bình Minh); Kế hoạch 8131 có nhiều trường | `tap_huan_dot.toChucId` là đơn vị nội bộ trong `to_chuc`, không có chỗ ghi trường phối hợp | Thêm cột chữ `donViPhoiHop` (tên trường, hiệp hội, cơ sở đào tạo) và `soVbDeNghi` (công văn kế hoạch của trường, ví dụ 625/TCNBM) |
| Q-14.2 | Quy chế Đ10 k3: gian lận khi kiểm tra thì **huỷ kết quả kiểm tra**, phải tập huấn, kiểm tra lại từ đầu; Đ10 k2: **đình chỉ** học viên | Không có trạng thái huỷ kết quả hay đình chỉ; kết quả chỉ xoá được khi đợt chưa chốt | Cột `huyLyDo`, `huySoBienBan`, `huyLuc` trên kết quả (kết quả bị huỷ không gắn QĐ, không tính là lần kiểm tra lại); cột `dinhChiLyDo`, `dinhChiSoBienBan` trên học viên (không được dự kiểm tra) |
| Q-14.3 | Quy chế Đ8 k2: học chưa đủ thời lượng thì **học bổ sung tại lớp gần nhất** rồi mới được kiểm tra | Học viên thuộc một đợt; số giờ dự không cộng giữa các đợt | Chọn: (a) học viên đăng ký lại đợt sau, phải học đủ giờ của đợt đó; (b) cho cộng giờ đã học ở đợt trước, ghi đợt và số giờ bổ sung |
| Q-14.4 | **Đã chốt (01/12/2026): số đúng là 994/QĐ-CĐBVN ngày 10/8/2026** (VERIFIED: vẽ trang 1 bản ký số của Cục). Kế hoạch 7167/KH-SXD trích đúng 994. QĐ 1351/QĐ-SXD (Khoá 01, đã ban hành) trích sai thành **944** ở hai chỗ: phần căn cứ và Điều 3 | Mã chưa dẫn số QĐ này | Mẫu QĐ tổ chức lớp, QĐ công nhận dùng 994. Có đính chính QĐ 1351 hay không là việc của Phòng QLVT, hệ thống không tự sửa văn bản đã ký. QĐ 1351 còn trích "Kế hoạch 8131-KH/SXD-CĐN-TCNGTVT-TCNBMQB ngày 21/8/2026" (kế hoạch phối hợp với các trường): không có trong kho, UNKNOWN |
| Q-14.5 | Khoá 01 được tổ chức ngoài hệ thống (người dùng chốt không nhập) nhưng GCN của Khoá 01 sẽ được cấp | Số GCN đề xuất `NNNN/YYYY/GCNTH-SXD` (TH-11, chờ duyệt) bắt đầu từ 0001 | Nếu GCN Khoá 01 cấp tay, hệ thống phải bắt đầu từ số tiếp theo của sổ cấp tay và dùng cùng định dạng; cần biết định dạng số đang dùng |
| Q-14.6 | Có dự thảo thật QĐ tổ chức lớp (cấu trúc 5 điều, căn cứ, nơi nhận) | Mẫu QĐ tổ chức, QĐ công nhận kết quả chưa làm | Dùng dự thảo Khoá 01 làm mẫu QĐ tổ chức; mẫu QĐ công nhận kết quả chưa có trong kho |

Danh mục quy tắc VT-02 (TH-01…TH-13) ở `docs/qlvt/DANH_MUC_THUAT_TOAN.md`.

**Người dùng duyệt (01/12/2026): làm Q-14.1, Q-14.2; Q-14.3 chọn (a).** Đã làm ở migration nháp 060 v7:
- Q-14.1: `tap_huan_dot` thêm `donViPhoiHop`, `soVbDeNghi`, `ngayVbDeNghi` (số và ngày đi cặp, không trống).
- Q-14.2 huỷ kết quả: `tap_huan_ket_qua` thêm `huyLyDo`, `huySoBienBan`, `huyLuc`. Chỉ huỷ lần kiểm tra cuối, chưa công nhận, không kèm sửa nội dung; mốc huỷ do trigger đặt; đã huỷ thì không sửa, không xoá, không gắn QĐ, không kiểm tra lại trong đợt. Huỷ được cả khi đợt đã chốt.
- Q-14.2 đình chỉ: `tap_huan_hoc_vien` thêm `dinhChiLyDo`, `dinhChiSoBienBan`, `dinhChiLuc`. Chỉ ghi bằng cập nhật, mốc do trigger đặt; không đình chỉ học viên đã có kết quả công nhận; đã đình chỉ thì không bỏ, không xoá học viên, không nhập, sửa hay công nhận kết quả (vẫn huỷ được kết quả).
- Q-14.3 (a): không đổi CSDL. Học viên học chưa đủ giờ đăng ký lại ở đợt sau và phải học đủ giờ của đợt đó (chỉ mục duy nhất theo đợt cho phép cùng một người ở đợt khác).
- Bằng chứng (sau khi sửa theo Codex bên dưới): bản sao CSDL **187/187 PASS** (thêm 42 ca so với v6, gồm 3 tình huống ghi đồng thời, một tình huống 3 kết nối); kiểm đột biến 10 chỗ của v7, test đều đỏ.

Phản biện Codex cho v7 (01/12/2026), tôi kiểm chứng từng điểm:

| # | Phát hiện | Mức | Kiểm chứng | Xử lý |
|---|---|---|---|---|
| 1 | Xoá số định danh của học viên đã đình chỉ (hoặc có kết quả đã huỷ) rồi tạo hồ sơ mới cùng đợt để kiểm tra tiếp | HIGH | Đúng (đọc mã) | Học viên đã đình chỉ hoặc có kết quả đã huỷ: không sửa trực tiếp nhân thân, lớp, đơn vị, số giờ; chỉ sửa ghi chú; sửa nhầm qua đính chính có vết. Test |
| 2 | Deadlock: gắn QĐ (khoá đợt rồi QĐ, lớp) với sửa QĐ, sửa lớp (khoá QĐ, lớp rồi đợt) | HIGH | **Đúng, tái hiện được**: đặt lại thứ tự cũ, bộ thử 3 kết nối báo `deadlock detected` | Trigger kết quả khoá QĐ, lớp TRƯỚC đợt. Test 3 kết nối: không deadlock |
| 3 | Hoàn tác xoá mất hồ sơ đình chỉ khi chưa có kết quả | HIGH | Đúng | Hoàn tác khoá bảng học viên, từ chối khi còn học viên bị đình chỉ. Test |
| 4 | Huỷ kèm đổi `id` kết quả | MEDIUM | Đúng | `id` kết quả bất biến. Test |
| 5 | `now()` là giờ bắt đầu giao dịch | MEDIUM | Đúng | Mốc huỷ, đình chỉ = `clock_timestamp()` sau khi có khoá (thời điểm trigger chạy, không phải lúc commit) |
| 6 | Chạy lại v7 trên CSDL đã có v6 không thêm cột | MEDIUM | Đúng (v6 chưa áp ở đâu ngoài bản sao, đã dọn) | Ghi tiền điều kiện "chỉ cài mới" ở đầu migration |
| N1 | Gian lận phát hiện sau khi đã công nhận chưa có đường xử lý | HIGH (nghiệp vụ) | Đúng, có chủ ý | Không tự nới trigger; cần người có thẩm quyền quyết định chuỗi xử lý QĐ, kết quả, GCN |
| N2 | Đình chỉ bất biến, áp cho cả khoá | MEDIUM | Đã đối chiếu Quy chế Đ10 k2: "đình chỉ tham gia buổi học hoặc khóa tập huấn"; không có điều khoản khôi phục | Cột đình chỉ chỉ dùng cho đình chỉ cả khoá; đình chỉ một buổi ghi biên bản, không đổi trạng thái |
| N3 | Phương án (a) "học lại đủ giờ" chặt hơn Quy chế Đ8 k2 "học bổ sung tại lớp gần nhất" | MEDIUM | Đúng | Người dùng đã chọn (a); nếu sau cần cộng giờ thì phải thêm bảng giờ bảo lưu |

Còn lại: deadlock vẫn có thể xảy ra với giao dịch nhiều câu lệnh lấy khoá theo thứ tự khác; tầng API phải bắt mã lỗi `40P01` và thử lại có giới hạn.
- Chưa làm: gian lận phát hiện **sau** khi đã công nhận (phải thu hồi QĐ, GCN: chưa có căn cứ quy trình); đình chỉ một buổi (chỉ ghi biên bản, không cần trạng thái).

## 15. API, giao diện, in GCN (QV-02, 08/12/2026) và phản biện Codex

- Tầng máy chủ `app/lib/qlvt/tap-huan-may-chu.ts`; kiểm dữ liệu vào `app/lib/qlvt/tap-huan-vao.ts`; API `app/app/api/qlvt/tap-huan/**`; trang `app/app/dashboard/phong-ql-vt/tap-huan/**` (danh sách, chi tiết, in GCN, giao phụ trách); menu trong `sidebar-new.tsx`.
- Quyền: xem = Phòng QLVT, lãnh đạo Sở, quản trị; ghi = Phòng QLVT, quản trị (không tài khoản xã); công nhận = lãnh đạo Phòng QLVT hoặc quản trị, **không công nhận kết quả mình đã nhập hoặc sửa** (đối chiếu `nhapBoiId` và nhật ký ghi trong cùng giao dịch); đủ số định danh, cấp, in, thu hồi GCN = người phụ trách đang giao hoặc quản trị. Người khác chỉ thấy 4 số cuối.
- Số GCN cấp trong khoá tư vấn `pg_advisory_xact_lock`, số kế = lớn nhất cùng năm + 1.
- Kiểm tra lại (lần 2+): khi hệ thống chưa có lịch nghỉ lễ, Tết, nghỉ bù đầy đủ của năm (hiện luôn thiếu), máy chủ trả 409 `CAN_XAC_NHAN_LICH_NGHI`; giao diện hỏi người nhập, chỉ lưu khi họ xác nhận đã đối chiếu, và nội dung xác nhận được ghi vào nhật ký.
- In: 8 thẻ một tờ A4, mỗi tờ mặt trước rồi mặt sau, mặt sau đảo trái–phải từng hàng (lật cạnh dài); khung ảnh 30 × 40 mm; cảnh báo trên màn hình khi họ tên/địa chỉ dài.
- Bằng chứng (sau khi sửa): bộ thử tầng máy chủ trên bản sao `tools/qlvt/thu-tap-huan-may-chu.mjs` **57/57 PASS**; bộ thử migration `tools/qlvt/thu-060-ban-sao.mjs` **194/194 PASS**; `npm test` 505/505; kiểm kiểu 15 tệp 0 lỗi; ESLint sạch.
- NOT_RUN: xem giao diện trên trình duyệt (cần đăng nhập), in thử thật trên giấy (khớp mặt trước/sau, tỷ lệ 100%), áp 060 vào CSDL thật.

Phản biện Codex vòng 1 (08/12/2026), tôi kiểm chứng từng điểm:

| # | Phát hiện | Mức | Kiểm chứng | Xử lý |
|---|---|---|---|---|
| 1 | Sửa kết quả đổi `nhapBoiId` → người nhập nhờ người khác lưu lại rồi tự công nhận | HIGH | Đúng (đọc mã) | Giữ `nhapBoiId` gốc; sửa ghi nhật ký trong giao dịch; công nhận từ chối nếu đã nhập hoặc sửa; sửa không thay đổi → 422. Test |
| 2 | Sửa ngày lần 2 bỏ qua mốc 05 ngày làm việc | HIGH | Đúng | Kiểm mốc khi sửa và khi công nhận. Test lùi 24/12 → 23/12 bị 409 |
| 3 | Thiếu lịch nghỉ vẫn cho ghi | HIGH | Đúng (`namDaKhai` rỗng) | Không chặn cứng (chưa có lịch chính thức), buộc người nhập xác nhận, có vết. Test 409 `CAN_XAC_NHAN_LICH_NGHI`. Cần nạp lịch nghỉ theo năm |
| 4 | Che CCCD ngược quy tắc | HIGH | **Sai**: quy tắc là chỉ hiện 4 số cuối; câu chữ trong prompt của tôi gây hiểu lầm | Không sửa |
| 5 | In hai mặt sai khi nhiều trang | HIGH | Đúng (suy luận bố cục) | Chia tờ 8 thẻ, trước–sau xen kẽ, đảo cột mặt sau. Chưa in thử |
| 6 | Khung ảnh 20 × 26 mm nhỏ hơn ảnh 3 × 4 | HIGH | Đúng | Khung 30 × 40 mm, chữ ký chuyển sang cột phải |
| 7 | Hạ giờ dự, đổi lớp sau khi đã có kết quả | MEDIUM | Đúng | Khoá học viên `FOR UPDATE`, từ chối đổi lớp, hạ dưới tổng giờ. Test |
| 8 | Thông điệp lỗi CSDL (có họ tên) lọt vào nhật ký kỹ thuật | MEDIUM | Đúng một phần | API và tầng máy chủ chỉ ghi tên/mã lỗi. Thông điệp trigger vẫn hiện cho người dùng nghiệp vụ |
| 9 | Chữ dài tràn thẻ | MEDIUM | Đúng (suy luận) | `overflow: hidden` + cảnh báo trên màn hình. Chưa in thử |

Phản biện Codex vòng 2 (08/12/2026, vòng cuối cho cấp L), tôi kiểm chứng từng điểm:

| # | Phát hiện | Mức | Kiểm chứng | Xử lý |
|---|---|---|---|---|
| 1 | Đua: nhập lần sau (chưa commit) trong lúc công nhận lần trước → lần trước vẫn được công nhận | HIGH | **Đúng, tái hiện bằng hai kết nối** (công nhận "chạy được" sau khi bên kia commit) | Công nhận khoá học viên bằng câu riêng (theo thứ tự id, trước khoá đợt) rồi mới đọc "lần cuối". Trigger 060 **v9** chặn gắn QĐ vào lần không phải lần cuối. Test đua + 2 ca SQL |
| 2 | Đua: sửa học viên chờ khoá, `EXISTS` trong cùng câu `FOR UPDATE` đọc ảnh chụp cũ → hạ giờ dự lọt | HIGH | **Đúng, tái hiện bằng hai kết nối** | Khoá bằng câu riêng (`khoaHocVien`) rồi đọc; áp cả cho nhập kết quả (`max(lan)`). Test đua |
| 3 | Lưới thẻ 186 mm đặt lệch trong vùng in 190 mm → mặt sau lệch ~4 mm khi lật | HIGH | Đúng (tính hình học), chưa in thử | Lề trang 10 × 12 mm (vùng in 186 mm) + căn giữa lưới. Lề của khung trang bảng điều khiển khi in: UNKNOWN, phải in thử |
| 4 | Cảnh báo theo số ký tự không bắt được chữ bị cắt | MEDIUM | Đúng | Đo sau khi dàn trang (`scrollHeight`/`scrollWidth` > khung), viền đỏ + liệt kê số GCN. Chưa xem trình duyệt |
| 5 | Thiếu thử đua, thiếu thử vòng xác nhận qua API/client | MEDIUM | Đúng một phần | Đã thêm 2 ca đua. Thử API/client cần đăng nhập: NOT_RUN |
| 6 | Client có thể hỏi, gửi lại không giới hạn | LOW | Đúng | Chỉ gửi lại một lần khi body chưa có cờ xác nhận |

Bằng chứng sau vòng 2: bộ thử tầng máy chủ **61/61 PASS**; migration v9 **196/196 PASS**; `npm test` 505/505; kiểm kiểu 0 lỗi; ESLint sạch.
