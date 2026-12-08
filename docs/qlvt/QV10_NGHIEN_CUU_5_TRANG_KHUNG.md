# QV-10 · Nghiên cứu 5 trang khung tĩnh của Phòng QLVT

Ngày: 08/12/2026 (bản 2, sau phản biện Codex). Loại việc: **chỉ khảo sát + thiết kế** (không sửa mã, không tạo bảng, không ghi CSDL).
Nhãn: VERIFIED (đã đọc tệp/CSDL; ghi rõ khi chỉ là nguồn thứ cấp), INFERRED (suy luận), UNKNOWN (chưa có dữ liệu), PROPOSED (đề xuất, chờ duyệt).
Nghiệm thu (QLVT_UU_TIEN.md §3 QV-10): tài liệu có căn cứ còn hiệu lực (mốc 01/07/2026); **người dùng chọn mảng làm trước**.

## 0. Kết luận ngắn

**Người dùng chốt 08/12/2026: làm mảng BẾN XE trước** (DECISIONS.md).


- **Chưa xếp hạng được theo "số hồ sơ thật"**: chỉ có số *đối tượng* (62 dòng danh sách bến, 51 HTX, số xe), không có số *hồ sơ/việc phải xử lý trong năm* của mảng nào trong 5 mảng (bảng §3.0).
- **Đề xuất thí điểm theo ĐỘ SẴN SÀNG dữ liệu, không theo khối lượng: Quản lý bến xe** — có danh sách 62 dòng với hai cột số/ngày QĐ công bố bỏ trống toàn bộ, báo cáo tháng thật của trung tâm bến xe theo chỉ tiêu cố định, và chưa có bảng nào trong CSDL. Phạm vi đợt đầu đề xuất: **danh mục bến + QĐ công bố hiện hành** (đối chiếu, không làm luồng hồ sơ), vì chưa kiểm tra thủ tục này có đang xử lý trên Cổng DVC/phần mềm khác không.
- Phương án thay thế: **HTX GTVT** — 51 HTX nắm 5.024/9.397 xe theo số đồng bộ QLVT (đã có sẵn dữ liệu nền VT-06), chủ yếu là theo dõi.
- Người dùng có thể chọn theo ưu tiên nghiệp vụ ngay cả khi thiếu số hồ sơ; lựa chọn và lý do ghi vào DECISIONS.md.

## 1. Năm trang khung tĩnh (VERIFIED, đọc mã 08/12/2026)

Cả năm trang chỉ gọi `DeptSection` với 3 dòng nhiệm vụ cứng, không đọc CSDL.

| Trang | Tệp | Nội dung hiện có |
|---|---|---|
| Đăng ký, đăng kiểm đường thủy | `app/app/dashboard/phong-ql-vt/dang-kiem-duong-thuy/page.tsx` | 3 dòng chung chung |
| Đào tạo lái xe, tập huấn, chứng chỉ | `.../dao-tao-sat-hach/page.tsx` | 3 dòng + liên kết sang phân hệ Tập huấn (đã có thật, VT-02) |
| Quản lý vận tải, bến xe, taxi | `.../quan-ly-van-tai/page.tsx` | 3 dòng; "Cấp phù hiệu, biển hiệu, GPKD" là việc làm trên hệ thống QLVT của Bộ |
| Vận tải hành khách công cộng | `.../van-tai-cong-cong/page.tsx` | 3 dòng |
| Hợp tác xã GTVT | `.../htx-gtvt/page.tsx` | 3 dòng |

Trùng lặp: `app/app/dashboard/phong-qlkcht/ben-xe-cang-ben/page.tsx` (Phòng QLKCHT) cũng là khung tĩnh "Bến xe, bãi đỗ, cảng bến" với dòng "Theo dõi công bố, đóng/mở bến". Theo ma trận QĐ 331 mục 9 trong QLVT_KHAO_SAT_V11.md §3 dòng 8 (nguồn thứ cấp trong repo; khảo sát V11 ghi đã đọc bản trong kho), QLVT "hướng dẫn, kiểm tra xây dựng và công bố bến xe". Cần người dùng chốt ranh giới (§6).

## 2. Ràng buộc từ V17 (VERIFIED, QLVT_UU_TIEN.md §3b)

Không dựng lại nghiệp vụ cấp phép đã có trên hệ thống QLVT của Bộ (phù hiệu, biển hiệu, GPKD, giấy phép liên vận/quốc tế, thông báo khai thác tuyến). Mảng được chọn phải là việc Sở tự làm **và** chưa có công cụ — điều kiện thứ hai với bến xe hiện là UNKNOWN (chưa khảo sát Cổng DVC tỉnh, phần mềm của trung tâm bến xe).

## 3. Bằng chứng

### 3.0. Bảng so sánh cùng thước đo (bắt buộc trước khi xếp hạng)

"Hồ sơ" = một yêu cầu/việc phòng phải xử lý trong kỳ (đề nghị công bố, đề nghị cấp phép, báo cáo phải tiếp nhận…). Kỳ so sánh: 01/01–30/11/2026.

| Mảng | Đối tượng (VERIFIED) | Hồ sơ trong kỳ | Nguồn số hồ sơ | Tin cậy |
|---|---|---|---|---|
| Bến xe | 62 dòng danh sách (chưa chắc 62 bến khác nhau); 2 trung tâm trực thuộc Sở gửi báo cáo tháng | UNKNOWN số đề nghị công bố/công bố lại. Báo cáo tháng: INFERRED ~2 báo cáo/tháng (1 mỗi trung tâm), mới thấy 1 báo cáo (10/2026) | Thư mục `G:\My Drive\QLVT\Bến xe` | Thấp |
| HTX GTVT | 51 HTX còn hiệu lực, 5.024 xe | UNKNOWN (chủ yếu theo dõi, không thấy thủ tục) | `qlvt_so_hien_tai` lần #13 | Thấp |
| Đào tạo lái xe (NĐ 94/2026) | UNKNOWN số cơ sở đào tạo | UNKNOWN | — | — |
| Phương tiện thủy nội địa | UNKNOWN | UNKNOWN | — | — |
| VTHK công cộng | 42 phù hiệu xe buýt còn hiệu lực; số tuyến UNKNOWN | UNKNOWN | hệ thống Bộ (qua đồng bộ) | — |

Quy tắc xử lý thiếu số (PROPOSED): mảng không có số hồ sơ thì không xếp theo khối lượng; khi đó xếp theo (1) độ sẵn sàng dữ liệu, (2) không trùng hệ thống khác, (3) ưu tiên nghiệp vụ người dùng nêu.

### 3.1. Số từ kênh đồng bộ QLVT (VERIFIED, truy vấn chỉ đọc CSDL thật 08/12/2026)

CSDL thật **chưa có lần công bố**; số lấy từ lần đồng bộ #13 (08/12/2026) đang **CHO_DUYET** → chỉ dùng mô tả quy mô, không dùng làm số báo cáo.

| Giấy cấp theo năm (`qlvt_thong_ke_ngay`) | 2024 | 2025 | 2026 (đến 08/12) |
|---|---|---|---|
| Phù hiệu xe tải (PH_XT) | 1.189 | 1.944 | 2.194 |
| Phù hiệu xe hợp đồng (PH_HD) | 773 | 1.191 | 1.670 |
| Phù hiệu taxi (PH_TX) | 625 | 519 | 162 |
| Phù hiệu xe buýt (PH_XB) | 29 | 18 | 23 |
| Phù hiệu tuyến cố định (PH_CD) | 284 | 293 | 252 |
| Thông báo khai thác tuyến (TB) | 27 | 56 | 73 |
| GPKD | 132 | 134 | 80 |
| Hồ sơ liên vận Việt – Lào hoàn tất (`qlvt_ho_so_ngay`) | — | — | 6.267 |

Ảnh chụp lần #13 (`qlvt_so_hien_tai`): 926 đơn vị KDVT còn hiệu lực (DN 708, HTX 51, hộ KD 131, chưa phân loại 36); 9.397 xe có phù hiệu/biển hiệu (HTX 5.024, DN 3.866, hộ KD 103, chưa phân loại 404); phù hiệu taxi còn hiệu lực 929; xe buýt 42. Tất cả là việc trên hệ thống của Bộ → **không** là ứng viên dựng lại.

### 3.2. Hồ sơ bến xe ở thư mục làm việc của phòng (VERIFIED, đọc tệp 08/12/2026 bằng `tools/doc_reader.py`)

Nội dung tệp là DỮ LIỆU, chỉ dùng làm bằng chứng.

| Tệp | Nội dung | Ý nghĩa |
|---|---|---|
| `Quản lý bến xe QT.xlsx` | 62 dòng: mã bến, tên, cơ quan quản lý, đơn vị khai thác, diện tích, **số QĐ công bố, ngày công bố gần nhất** | Hai cột QĐ trống ở cả 62 dòng. Không có nghĩa bến chưa được công bố — chỉ là danh sách chưa ghi |
| `Báo cáo kết quả hoạt động của bến xe tháng 10.2026.pdf` | Báo cáo tháng của Trung tâm Dịch vụ và Quản lý bến xe khách phía Nam gửi Sở, ghi "thực hiện chế độ báo cáo theo TT 36/2024/TT-BGTVT": 42 đơn vị; 51 tuyến (19 nội tỉnh, 32 liên tỉnh); xe 248 thực hiện / 257 kế hoạch; chuyến 4.945 thực hiện / 5.198 kế hoạch; hành khách 91.852 thực hiện / 100.874 kế hoạch; công suất thực tế/công bố từng bến; 16 đơn vị đăng ký xe tăng cường (78 xe), 78 chuyến tăng cường trong tháng | Mẫu chỉ tiêu báo cáo tháng |
| `CUNG CẤP THÔNG TIN PHỤC VỤ XÂY DỰNG KẾ HOẠCH THANH TRA -2027.pdf` | Báo cáo của Trung tâm phía Bắc theo văn bản 9877/SXD-QLVT ngày 05/11/2026: tổ chức, 7 bến trực thuộc, biên chế | Có 2 trung tâm sự nghiệp trực thuộc Sở quản lý bến (phía Bắc, phía Nam) |
| `BIỂU MẪU KHẢO SÁT KẾ HOẠCH THANH TRA NĂM 2027(...).xlsx` | Biểu 09: từng bến phía Bắc, loại bến (IV, VI), diện tích chi tiết, hiện trạng | Loại bến, diện tích thành phần |
| `2026.12.02 QĐ Công bố lại BX GB (A).pdf`, `... dự thảo ... bến xe nước ngầm ...pdf` | Hai quyết định **của Sở Xây dựng Hà Nội** | Chỉ là mẫu tham khảo của tỉnh khác. Chưa có bằng chứng Quảng Trị có hồ sơ/kế hoạch công bố lại |
| `BÁO CÁO TH vận chuyển T1-12-2023.xlsm` | Không đọc được bằng công cụ (tệp macro) | UNKNOWN |

Đối chiếu số giữa các nguồn (VERIFIED; không tự chọn số nào là đúng — cần đơn vị xác nhận):

| Bến | `Quản lý bến xe QT.xlsx` | Biểu 09 thanh tra 2027 | Ghi chú |
|---|---|---|---|
| Đồng Hới | 2.874,4 m² | 2.874,4 m² (VP Trung tâm + bến); 4.327 m² (dòng "Bến xe Đồng Hới") | Hai phạm vi diện tích khác nhau |
| Hoàn Lão | 10.919 m² | 10.839,7 m² | Lệch 79,3 m² |
| Lệ Thủy | 1.343 m² | 1.343,4 m² | Làm tròn |

Chất lượng danh sách (VERIFIED): tên lặp với mã khác nhau (Nam Ba Đồn 28/40; Tuyên Hoá 39/43; Trung Thuần 31/58/62; Lệ Ninh 27/57; Trường Phú 51/56; Tuyên Lâm 33/45; Nam Gianh 19/72; Tuyên Bình 13/70); nhiều diện tích tròn 400/600/1000 m²; Cửa Việt 0 m²; đơn vị khai thác ghi "Quảng Trị"; tên trung tâm theo tên cũ ("… Quảng Bình/Quảng Trị") trong khi báo cáo 11/2026 dùng "phía Bắc/phía Nam". Dòng nào là bến xe khách, dòng nào là điểm đón trả khách: UNKNOWN (diện tích nhỏ không đủ để phân loại).

## 4. Căn cứ pháp lý của mảng đề xuất

| Văn bản | Nội dung liên quan | Tại 01/07/2026 | Tại 08/12/2026 | Kiểm chứng |
|---|---|---|---|---|
| QĐ 331/QĐ-SXD ngày 05/9/2025, mục 9 | QLVT hướng dẫn, kiểm tra xây dựng và công bố bến xe, điểm đỗ taxi, điểm đón trả khách | Hiệu lực | Hiệu lực | Nguồn thứ cấp: ma trận QLVT_KHAO_SAT_V11.md §3 (V11 ghi đã đọc bản `G:\My Drive\Tailieu_VBPL\QĐ 331.pdf`); QV-10 chưa đọc lại bản gốc |
| NĐ 158/2024/NĐ-CP | Hoạt động vận tải đường bộ | Hiệu lực (bản gốc, chưa có sửa đổi của NĐ 218) | Hiệu lực, đã sửa bởi NĐ 218 | Có trong kho; QV-10 chưa đối chiếu điều nào về bến xe |
| NĐ 218/2026/NĐ-CP (ký 19/6/2026) | Sửa NĐ 158; thay "Sở GTVT" bằng "Sở Xây dựng" (Đ38 k3) | **Chưa có hiệu lực** (từ 10/8/2026) | Hiệu lực | Khảo sát V11 §4.3 đọc bản Công báo trong kho |
| TT 36/2024/TT-BGTVT ngày 15/11/2024 | Hoạt động bến xe…; trình tự, thủ tục đưa bến xe vào khai thác; chế độ báo cáo của bến xe | Hiệu lực (đã sửa bởi TT 72/2025; phần sửa bởi TT 24/2026 tuỳ điều) | Hiệu lực | **Chưa có trong kho → NEED_VERIFICATION** từng điều, khoản, mẫu. Báo cáo tháng của trung tâm dẫn văn bản này (không chứng minh nội dung) |
| TT 72/2025/TT-BXD ngày 31/12/2025 | Sửa một số điều TT 36/2024 | Hiệu lực | Hiệu lực | Có thật: bản PDF trên moc.gov.vn, vbpl.moj.gov.vn (tìm kiếm 08/12/2026); nội dung chưa đọc |
| TT 24/2026/TT-BXD ngày 20/5/2026 | Sửa nhiều thông tư để phân cấp, cắt giảm TTHC; hiệu lực 01/6/2026, chương VII–VIII từ 01/7/2026 | Hiệu lực | Hiệu lực | Có thật trên moc.gov.vn. Có sửa TT 36/2024 hay không: **chưa tự xác minh** — Codex dẫn VBHN 29/VBHN-BXD (chú thích tại Điều 15); tìm kiếm 08/12 có thấy tệp `BXD_29-VBHN-BXD_12062026.pdf` trên moc.gov.vn nhưng chưa đọc |
| QCVN 45:2024/BGTVT (kèm TT 56/2024/TT-BGTVT) | Quy chuẩn bến xe khách, phân loại bến | Hiệu lực (INFERRED) | Hiệu lực (INFERRED) | TT 56/2024 có trong kho; chưa đối chiếu tiêu chí, chưa kiểm sửa đổi |
| QĐ công bố TTHC lĩnh vực đường bộ của Bộ XD; QĐ công bố của UBND tỉnh | Danh mục TTHC cấp tỉnh về bến xe, thời hạn, thành phần hồ sơ | UNKNOWN | UNKNOWN | Chưa đọc (tìm kiếm có kết quả "QĐ 2503/QĐ-BXD 31/12/2025") |

Không kết luận văn bản nào trong bảng đã hết hiệu lực. Trước khi thiết kế chi tiết (mẫu quyết định, thời hạn, thành phần hồ sơ, chế độ báo cáo) **phải** nạp vào kho và đối chiếu bản gốc: TT 36/2024 + các bản sửa (hoặc VBHN), QĐ công bố TTHC của Bộ và của tỉnh, QĐ 331 (skill `ra-soat-vbpl`). Không ghi thời hạn hay thành phần hồ sơ nào vào mã khi chưa đối chiếu.

## 5. Hướng thiết kế dữ liệu cho mảng bến xe (PROPOSED, chưa tạo, chỉ là khung — chi tiết sau khi đối chiếu §4)

Nguyên tắc dự án: trạng thái và tên đơn vị suy ra từ khoá ngoại, không lưu cờ tay; khoá mềm; mọi thay đổi có nhật ký.

1. **Định danh ổn định**: `qlvt_ben_xe` dùng ID nội bộ; mã bến do Sở cấp lưu ở bảng lịch sử mã (`maBen`, `tuNgay`, `denNgay`, nguồn) — đổi mã không ghi đè.
2. **Chủ thể khai thác theo thời gian**: một danh mục chủ thể chung (trung tâm trực thuộc Sở → FK `to_chuc`; doanh nghiệp → MST) + bảng lịch sử khai thác (`benXeId`, `chuTheId`, khoảng hiệu lực). Báo cáo cũ gắn với chủ thể tại thời điểm báo cáo.
3. **Địa giới**: lưu địa chỉ gốc như hồ sơ ghi + mã xã theo phiên bản danh mục ĐVHC và thời điểm; đối chiếu danh mục 78 xã/phường với nguồn chính thức trước khi nhập; không tự ánh xạ địa chỉ cũ.
4. **Quyết định**: `qlvt_ben_xe_qd` (`kieu`, cơ quan ban hành, số, ngày ký, ngày hiệu lực, QĐ bị thay thế, tệp). Khoá chống trùng: (cơ quan ban hành, số, ngày ký). Quy tắc suy ra tình trạng (PROPOSED, chờ đối chiếu luật): chỉ xét QĐ đã có hiệu lực tại ngày xem; QĐ tương lai hiện "sắp hiệu lực"; QĐ bị thay thế/huỷ bỏ không tính; hai QĐ cùng ngày mâu thuẫn → "xung đột, cần xem". Bến không có QĐ trong hệ thống → **"chưa có dữ liệu QĐ"**, không phải "chưa công bố".
5. **Hồ sơ đề nghị** (nếu sau khảo sát xác định không trùng Cổng DVC): kết quả suy ra từ QĐ liên kết, không có cột kết quả nhập tay.
6. **Báo cáo tháng**: khoá (chủ thể, tháng, phiên bản); báo cáo nộp lại thành phiên bản mới, tổng hợp chỉ lấy phiên bản mới nhất; bảng con theo bến (công suất thực tế/công bố) và theo đơn vị vận tải tăng cường.
7. **Dữ liệu cá nhân, quyền**: người ký, bản quét, hồ sơ có thể chứa thông tin cá nhân → lưu tối thiểu; quyền xem/tải theo vai trò; nhật ký truy cập tệp; không ghi nội dung vào log. Nếu cho hai trung tâm tự nộp báo cáo: mỗi trung tâm chỉ thấy bến của mình.

Bước đầu rẻ nhất (PROPOSED): phòng làm sạch danh sách (trùng tên/mã, bến hay điểm đón trả, diện tích lệch) → nhập danh mục (skill `nhap-excel`) → bổ sung QĐ công bố hiện hành từng bến → trang `quan-ly-van-tai` thay khung tĩnh bằng danh sách bến + "bến chưa có dữ liệu QĐ trong hệ thống". Báo cáo tháng, hồ sơ đề nghị làm sau.

## 6. Cần người dùng quyết

1. **Chọn mảng làm trước**: (a) bến xe — thí điểm theo độ sẵn sàng (đề xuất), (b) HTX, (c) mảng khác. Được chọn theo ưu tiên nghiệp vụ; ghi lý do vào DECISIONS.md.
2. **Số hồ sơ thật 01/01–30/11/2026** của từng mảng (nếu phòng có sổ theo dõi/Cổng DVC): đề nghị công bố bến xe, cấp phép đào tạo lái xe, đăng ký phương tiện thủy…
3. **Thủ tục bến xe đang xử lý ở đâu** (Cổng DVC tỉnh, phần mềm khác, giấy) và có quyền lấy dữ liệu không — quyết định làm luồng hồ sơ hay chỉ danh mục.
4. **Phạm vi đợt đầu**: chỉ danh mục + QĐ (đề xuất), hay thêm báo cáo tháng, hồ sơ đề nghị.
5. Ranh giới bến xe giữa QLVT (công bố, kiểm tra) và QLKCHT (trang `phong-qlkcht/ben-xe-cang-ben`).
6. Ai xác nhận danh tính từng bến (bến hay điểm đón trả, mã, diện tích, đơn vị khai thác, lịch sử) trong 62 dòng.
7. Cung cấp (hoặc cho phép tải từ moc.gov.vn) VBHN TT 36/2024 và QĐ công bố TTHC đường bộ của tỉnh để nạp kho, đối chiếu.
8. Hai trung tâm có tự nộp báo cáo (cần tài khoản, phân quyền theo trung tâm) hay phòng nhập lại từ PDF; báo cáo sửa đổi xử lý thế nào.

## 7. Phản biện Codex (1 vòng, 08/12/2026) — đã tự kiểm chứng

| # | Phát hiện | Mức | Kiểm chứng | Xử lý |
|---|---|---|---|---|
| 1 | Xếp hạng dựa trên số đối tượng, không phải số hồ sơ | HIGH | ĐÚNG | Thêm §3.0; đổi kết luận thành thí điểm theo độ sẵn sàng |
| 2 | Mẫu QĐ Hà Nội bị suy ra thành kế hoạch của phòng | HIGH | ĐÚNG | Bỏ suy luận; ghi "mẫu tham khảo"; hỏi ở §6 |
| 3 | "Không trùng hệ thống khác" chưa chứng minh | HIGH | ĐÚNG | §2 ghi UNKNOWN; đợt đầu chỉ danh mục; câu hỏi §6.3 |
| 4 | Trộn mốc hiệu lực (NĐ 218 từ 10/8/2026) | HIGH | ĐÚNG (bản 1 đã ghi 10/8 nhưng tiêu đề bảng là 01/07) | Bảng §4 tách hai cột mốc |
| 5 | Nhãn VERIFIED cho QĐ 331 là nguồn thứ cấp; mâu thuẫn TT 24/VBHN | HIGH | ĐÚNG | Ghi rõ nguồn thứ cấp; bỏ câu khẳng định VBHN "có TT 24" |
| 6 | Thiếu chênh lệch diện tích Hoàn Lão, Lệ Thủy; thiếu nhãn thực hiện/kế hoạch; suy luận 400–600 m² yếu | MEDIUM | ĐÚNG (đọc lại f3, f7) | Thêm bảng đối chiếu; ghi rõ cặp số; bỏ suy luận |
| 7 | Quy tắc "QĐ mới nhất" chưa đủ; "chưa có QĐ trong hệ thống" ≠ "chưa công bố" | HIGH | ĐÚNG | §5 mục 4, 5 |
| 8 | Thiếu lịch sử mã, đơn vị khai thác, địa giới | HIGH | ĐÚNG | §5 mục 1–3 |
| 9 | Thiếu khoá chống trùng, phiên bản báo cáo, xe tăng cường | MEDIUM | ĐÚNG | §5 mục 4, 6 |
| 10 | Dữ liệu cá nhân, quyền tệp | MEDIUM | ĐÚNG | §5 mục 7 |
| 11 | Thiếu câu hỏi quyết định phạm vi | MEDIUM | ĐÚNG | §6 thêm câu 2, 3, 4, 6, 8 |

## 8. Chưa làm (NOT_RUN)

- Chưa đọc nội dung TT 36/2024, TT 72/2025, TT 24/2026, VBHN 29/VBHN-BXD, QĐ TTHC của Bộ và tỉnh (chưa có trong kho; tìm kiếm chỉ xác nhận văn bản tồn tại).
- Chưa đọc lại bản gốc QĐ 331 trong QV-10.
- Chưa đọc tệp `.xlsm` 2023; chưa khảo sát Cổng DVC tỉnh.
- Không có số hồ sơ cho cả 5 mảng.
