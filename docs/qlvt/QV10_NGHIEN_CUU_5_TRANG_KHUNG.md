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
| TT 36/2024/TT-BGTVT ngày 15/11/2024 | Hoạt động bến xe…; trình tự, thủ tục đưa bến xe vào khai thác; chế độ báo cáo của bến xe | Hiệu lực (đã sửa bởi TT 72/2025; phần sửa bởi TT 24/2026 tuỳ điều) | Hiệu lực | **Đã đọc bản gốc 15/11/2024** (người dùng tải về `G:\My Drive\Tailieu_VBPL\36_2024_TT-BGTVT_633950.docx` 08/12/2026), xem §4.1. Phần sửa đổi của TT 72/2025, TT 24/2026 vẫn NEED_VERIFICATION |
| TT 72/2025/TT-BXD ngày 31/12/2025 | Sửa một số điều TT 36/2024 | Hiệu lực (từ ngày ký 31/12/2025, Đ23 k1) | Hiệu lực | **Đã đọc** bản trong `G:\My Drive\Tailieu_VBPL\QLVT\72_2025_TT-BXD_690876.docx` (nguồn thứ cấp, chưa đối chiếu Công báo), xem §4.1 |
| TT 24/2026/TT-BXD ngày 20/5/2026 | Sửa nhiều thông tư để phân cấp, cắt giảm TTHC. **Chương V (Đ14, Đ15) sửa tiếp Đ38 k3b và k6a,b của TT 36** (đã được TT 72 sửa) | Hiệu lực (Chương V từ 01/6/2026; chỉ chương VII–VIII từ 01/7/2026) | Hiệu lực | **Đã đọc** bản `G:\My Drive\Tailieu_VBPL\24_2026_TT-BXD_707066.docx` (nguồn thứ cấp, chưa đối chiếu Công báo), xem §4.1 |
| QCVN 45:2024/BGTVT (kèm TT 56/2024/TT-BGTVT, hiệu lực 01/01/2025) | Quy chuẩn bến xe khách: 6 loại bến, 17 tiêu chí; kèm QCVN 114:2024 bến xe hàng | Hiệu lực | Hiệu lực | **Đã đọc** bản `G:\My Drive\Tailieu_VBPL\56_2024_TT-BGTVT_636942.docx` (nguồn thứ cấp), xem §4.3. Có văn bản sửa QCVN 45 sau 2024 không: UNKNOWN |
| QĐ công bố TTHC lĩnh vực đường bộ của Bộ XD; QĐ công bố của UBND tỉnh | Danh mục TTHC cấp tỉnh về bến xe, thời hạn, thành phần hồ sơ | UNKNOWN | UNKNOWN | Chưa đọc (tìm kiếm có kết quả "QĐ 2503/QĐ-BXD 31/12/2025") |

Không kết luận văn bản nào trong bảng đã hết hiệu lực. Trước khi thiết kế chi tiết (mẫu quyết định, thời hạn, thành phần hồ sơ, chế độ báo cáo) **phải** nạp vào kho và đối chiếu bản gốc: TT 36/2024 + các bản sửa (hoặc VBHN), QĐ công bố TTHC của Bộ và của tỉnh, QĐ 331 (skill `ra-soat-vbpl`). Không ghi thời hạn hay thành phần hồ sơ nào vào mã khi chưa đối chiếu.

### 4.1. Đối chiếu TT 36/2024 bản gốc (08/12/2026)

Nguồn: tệp người dùng tải về, đọc bằng `tools/doc_reader.py`. Tên tệp có số hiệu kiểu trang tra cứu văn bản, tức là **nguồn thứ cấp**: chưa đối chiếu với Công báo. Đây là **bản gốc ban hành 15/11/2024**, hiệu lực 01/01/2025 (Đ47 k1), **chưa gồm** phần sửa của TT 72/2025 và TT 24/2026 (nếu có). Mọi dòng dưới đây là VERIFIED theo bản gốc này, chưa phải văn bản hiện hành.

| Nội dung | Điều khoản | Ảnh hưởng đến thiết kế (PROPOSED) |
|---|---|---|
| Sở công bố, công bố lại việc đưa bến xe khách vào khai thác; công bố tạm ngừng, chấm dứt hoạt động. Tạm ngừng/chấm dứt phải công bố trước thời điểm đó **tối thiểu 90 ngày**. Văn bản công bố gửi Cục Đường bộ VN và đăng trên trang thông tin điện tử của Sở | Đ37 k4a | Loại QĐ: công bố, công bố lại, tạm ngừng, chấm dứt. Cảnh báo nếu ngày tạm ngừng/chấm dứt < ngày ký + 90 ngày. Lưu ngày gửi Cục, ngày đăng trang Sở |
| Hồ sơ công bố lần đầu: 6 thành phần (văn bản đề nghị theo Phụ lục VII; chấp thuận đấu nối; bản vẽ mặt bằng; QĐ cho phép đầu tư + biên bản nghiệm thu; bản đối chiếu QCVN theo Phụ lục VIII; quy chế quản lý khai thác). Nộp trực tiếp, bưu chính hoặc trực tuyến | Đ38 k1–2 | Danh mục thành phần hồ sơ (nếu sau này làm luồng hồ sơ) |
| Thời hạn lần đầu: **10 ngày** (văn bản không ghi "làm việc") từ khi nhận đủ hồ sơ để kiểm tra, lập biên bản; không đạt thì thông báo trong 02 ngày làm việc; đạt thì ra QĐ trong 05 ngày làm việc theo Phụ lục X | Đ38 k3a–b | Chưa ghi vào mã: thời hạn có thể đã bị TT 24/2026 (cắt giảm TTHC) sửa |
| QĐ công bố **có hiệu lực từ ngày ký, giá trị không thời hạn** | Đ38 k3c | Không suy ra "hết hạn" cho QĐ công bố |
| Công bố lại khi (a) cải tạo làm thay đổi tiêu chí phân loại, (b) thay đổi đơn vị kinh doanh dịch vụ bến xe. Hồ sơ theo Phụ lục XI; kiểm tra trong 05 ngày làm việc, ra QĐ trong 03 ngày làm việc | Đ38 k4–6 | Khớp hướng §5 mục 2: lịch sử đơn vị khai thác; mỗi lần đổi đơn vị có một QĐ công bố lại |
| Mẫu QĐ (Phụ lục X): tên bến, **mã số**, đơn vị kinh doanh dịch vụ bến xe, vị trí, điện thoại, tổng diện tích đất, diện tích bãi đỗ xe chờ đón khách/xếp hàng, diện tích bãi đỗ phương tiện khác, diện tích phòng chờ (bến khách), **loại bến** theo QCVN, căn cứ QCVN và biên bản kiểm tra | Phụ lục X | Các cột của bảng QĐ. Diện tích lưu theo từng QĐ, không ghi đè: khớp vấn đề diện tích lệch giữa các nguồn ở §3.2 |
| **Mâu thuẫn trong văn bản**: Điều 2 của mẫu Phụ lục X có "hiệu lực từ ngày … đến ngày …", trái với Đ38 k3c "không thời hạn" | Phụ lục X Đ2 và Đ38 k3c | Lưu ngày hết hiệu lực dạng tuỳ chọn; để trống thì là không thời hạn. Nếu QĐ thật có ghi ngày hết hiệu lực thì hỏi phòng |
| Bến xe hàng: **đơn vị tự công bố** (theo Phụ lục IX, X) rồi gửi văn bản đến Sở trước khi khai thác; Sở tiếp nhận và công bố danh mục bến xe hàng trên trang thông tin điện tử | Đ39 k2, Đ40 | Bến xe hàng không có QĐ của Sở; dùng loại bản ghi "Sở tiếp nhận văn bản tự công bố". Không dùng chung quy tắc suy ra tình trạng với bến xe khách |
| Báo cáo của bến xe: **hằng tháng**, trước ngày 20 tháng sau, số liệu chốt từ ngày 01 đến cuối tháng; mẫu Phụ lục XIV–XVI. Ngoài ra bến xe khách báo cáo định kỳ ngày 15/12 hằng năm và báo cáo đột xuất | Đ46 k1, Đ37 k1h | Khớp báo cáo tháng 10/2026 ở §3.2. Hạn nộp = ngày 20 tháng sau, dùng để cảnh báo nộp muộn |
| Sở báo cáo Cục Đường bộ VN hằng năm trước 20/12, số liệu chốt từ 01/12 năm trước đến 30/11; mẫu Phụ lục XVII | Đ46 k2 | Bảng tổng hợp năm có thể sinh từ báo cáo tháng (làm sau) |
| Bến xe khách phải dùng phần mềm quản lý bến xe khách và cấp tài khoản cho cơ quan quản lý khi được yêu cầu; Sở khai thác dữ liệu phần mềm này | Đ37 k1e, Đ45 k5 | Có thể là nguồn dữ liệu xe xuất bến; ngoài phạm vi đợt đầu |

Văn bản gốc dùng tên "Sở Giao thông vận tải". Việc chuyển thành Sở Xây dựng trong TT 36: UNKNOWN (NĐ 218 chỉ sửa NĐ 158; TT 72/2025 chưa đọc).

**Phần TT 72/2025 và TT 24/2026 sửa (đã đọc 08/12/2026: TT 72 Đ1–Đ2, Đ23, Đ25; TT 24 Chương V Đ14–Đ15, hiệu lực, chuyển tiếp). Cột cuối là quy định đang áp dụng tại mốc 01/07/2026 và hiện nay:**

| Nội dung | Bản gốc TT 36 | Sau TT 72/2025 (từ 31/12/2025) | **Sau TT 24/2026 (từ 01/6/2026) = hiện hành** |
|---|---|---|---|
| Cơ quan | Sở Giao thông vận tải | **Sở Xây dựng** (Đ2 k3 thay cụm từ tại Đ37 k1h,i và k4; Đ38; Đ39; Đ40; Đ45; Đ46) | Sở Xây dựng |
| Công bố lần đầu: kiểm tra, lập biên bản | 10 ngày | **05 ngày làm việc** | 05 ngày làm việc (không sửa) |
| Không đạt: thông báo | 02 ngày làm việc | 02 ngày làm việc (giữ) | 02 ngày làm việc; nay so với "tiêu chí phân loại **theo hồ sơ đề nghị**" |
| Đạt: ra QĐ | 05 ngày làm việc | **03 ngày làm việc** | 03 ngày làm việc (Đ14 viết lại câu, giữ số ngày) |
| Công bố lại: kiểm tra / ra QĐ | 05 / 03 ngày làm việc | **03 / 03 ngày làm việc** | **02 / 02 ngày làm việc** (Đ15); không đạt vẫn thông báo trong 02 ngày làm việc |
| Trả kết quả | — | **Bản giấy và bản điện tử hợp lệ, tích hợp trên VNeID** (Đ38 k3d, k6c mới) | Giữ (TT 24 không sửa k3d, k6c) |
| QĐ cho phép đầu tư trong hồ sơ | Không nói loại bản | Bản chính, bản sao chứng thực, bản sao điện tử từ sổ gốc/chứng thực, hoặc bản sao kèm bản chính | Giữ |
| Mẫu đơn đề nghị | Phụ lục VII, XI | **Mẫu số 01, 02 Phụ lục I TT 72/2025** | Giữ |
| QĐ công bố | Không thời hạn | Không thời hạn (giữ nguyên câu) | Không thời hạn |
| Chuyển tiếp | — | Hồ sơ nộp trước 31/12/2025 chưa giải quyết thì giải quyết theo TT 36 bản gốc (Đ25 k1) | Hồ sơ đã tiếp nhận trước 01/6/2026 giải quyết theo quy định có hiệu lực lúc tiếp nhận |

Các thời hạn trong bảng §4.1 phía trên là **bản gốc, đã bị thay**; dùng cột cuối bảng này. Hồ sơ phải tính thời hạn theo **ngày tiếp nhận** (quy định chuyển tiếp của cả hai thông tư), nên khi làm luồng hồ sơ cần lưu ngày tiếp nhận và bộ thời hạn áp dụng.

Còn phải đối chiếu trước khi ghi thời hạn hoặc thành phần hồ sơ vào mã: Công báo hoặc VBHN chính thức của chuỗi TT 36 → TT 72 → TT 24 (ba tệp đang dùng là nguồn thứ cấp); văn bản nào sửa TT 36 sau 20/5/2026 (chưa tìm); TT 09/2025/TT-BXD (TT 72 bãi bỏ Đ27, Đ28 của văn bản này; chưa rõ có liên quan bến xe); QĐ công bố TTHC của Bộ và của tỉnh.

### 4.2. Hồ sơ mẫu trong `G:\My Drive\Tailieu_VBPL\QLVT` (đọc 08/12/2026)

Hai tệp là **của Sở Xây dựng Thanh Hóa** (tham khảo cách làm, không phải hồ sơ Quảng Trị), cùng một vụ công bố lại bến xe khách cấp huyện tháng 12/2026:

- `Mau bien ban va quyet dinh cong bo ben xe.pdf`: bản scan 4 trang, đọc bằng cách vẽ trang thành ảnh. Là **biên bản kiểm tra**, không có QĐ.
- `quyet_dinh_cong_bo_lai_ben_xe_khach__04122026074115_signed.pdf`: **QĐ công bố lại** đã ký số. Ô số và ngày để trống trong lớp văn bản (có thể nằm ở lớp chữ ký).

Trình tự thực tế thấy được: đơn vị khai thác gửi công văn đề nghị → Sở ra QĐ thành lập đoàn kiểm tra → đoàn kiểm tra tại bến và lập biên bản → QĐ công bố lại do Phó Giám đốc ký, "xét đề nghị của Trưởng phòng Quản lý vận tải". Trên giấy tờ, từ công văn đề nghị đến biên bản mất 5 ngày lịch.

Biên bản kiểm tra:
- **17 tiêu chí phân loại theo QCVN 45:2024/BGTVT.** Mỗi tiêu chí có 3 cột: mức quy chuẩn (theo loại bến), hiện trạng thực tế, đánh giá (Đạt / Không quy định). Ví dụ: diện tích mặt bằng, bãi đỗ chờ đón khách, phòng chờ, số vị trí đón trả, số chỗ ngồi, đường ra vào, hệ thống kiểm soát xe ra vào (phần mềm quản lý bến), trạm sạc xe điện.
- **Kết luận** đạt loại bến nào.
- **Kiến nghị có hạn**: lắp trạm sạc xe điện trước 01/01/2027, theo QCVN 45.
- Thành phần: đoàn kiểm tra của phòng và đại diện đơn vị khai thác.

QĐ công bố lại có đủ các trường của Phụ lục X: mã số bến, đơn vị khai thác, vị trí, tổng diện tích, ba loại diện tích, loại bến.
- **Điều 2 ghi "hiệu lực từ ngày ký đến ngày 29/3/2057"**, dù luật nói không thời hạn. INFERRED: ngày này gắn với thời hạn thuê đất 50 năm từ QĐ thu hồi, giao đất 29/3/2007 được dẫn trong phần căn cứ.
- **Nơi nhận** gồm Cục Đường bộ VN và Văn phòng Sở để đăng website. Khớp Đ37 k4a.

Ảnh hưởng đến thiết kế (PROPOSED):
1. **QĐ**: ngày hết hiệu lực để không bắt buộc, có thêm ô "căn cứ thời hạn" (ví dụ thời hạn thuê đất). Không tự suy ra "hết hạn" nếu không có ngày.
2. **Biên bản kiểm tra là bản ghi riêng**, gắn với hồ sơ hoặc QĐ:
   - biên bản: ngày kiểm tra, QĐ thành lập đoàn, kết luận loại bến;
   - bảng con tiêu chí: mã tiêu chí theo QCVN, mức quy chuẩn, hiện trạng, đánh giá.
   Danh mục 17 tiêu chí lấy từ QCVN 45:2024 (đã đọc, §4.3), không chép từ biên bản Thanh Hóa.
3. **Kiến nghị có hạn** (như trạm sạc trước 01/01/2027) là danh sách việc phải theo dõi, cảnh báo khi gần hạn.
4. **Dữ liệu cá nhân**: biên bản và QĐ có tên, chức vụ người ký, chữ ký, con dấu, số điện thoại. Chỉ lưu tệp gốc có kiểm soát quyền; không chép họ tên vào cột tìm kiếm hay vào log.


### 4.3. QCVN 45:2024/BGTVT về bến xe khách (đọc 08/12/2026)

Nguồn: TT 56/2024/TT-BGTVT (ban hành QCVN 45, QCVN 114 và các quy chuẩn khác), hiệu lực 01/01/2025, thay QCVN 45:2012 và bản sửa 2015 (Đ2). Đây là nguồn thứ cấp, chưa đối chiếu Công báo. Chưa biết QCVN 45:2024 có bị sửa sau này không.

- **Bến xe khách có 6 loại** (loại 1 lớn nhất). Bảng mục 2.3.1 có **17 tiêu chí**:
  - **tiêu chí 1–6 là số đo có mức tối thiểu theo từng loại**: diện tích mặt bằng (15.000 → 500 m²), bãi đỗ xe chờ đón khách, bãi đỗ phương tiện khác, diện tích phòng chờ, số vị trí đón trả, số chỗ ngồi;
  - **tiêu chí 7–17 là yêu cầu định tính hoặc theo tỷ lệ**: điều hoà/quạt, văn phòng 4,5 m²/người, phòng y tế ≥ 10 m², khu vệ sinh ≥ 5% sàn và ≥ 10 m², cây xanh ≥ 2% mặt bằng, đường ra vào (riêng biệt với loại 1–3, chung rộng ≥ 7,5 m với loại 4–6), đường dẫn có mái che, mặt đường, hệ thống thông tin, kiểm soát xe ra vào (phần mềm quản lý bến; loại 1 thêm camera), trạm sạc xe điện.
- **Khớp với biên bản Thanh Hóa (§4.2)**: 17 dòng của biên bản trùng 17 tiêu chí này, các mức "quy chuẩn" loại 4 trùng bảng (2.500 / 500 / 400 / 100 / 20 / 20).
- **12 hạng mục công trình tối thiểu** (mục 2.2), trong đó có hệ thống sạc điện cho xe điện.
- **Chuyển tiếp (mục 3.1.2)**: bến xe khách đã công bố theo quy chuẩn cũ phải rà soát, hoàn thiện theo QCVN 45:2024 **trước 01/01/2026**; riêng **trạm sạc điện trước 01/01/2027**. Đây là gốc của kiến nghị "lắp trạm sạc trước 01/01/2027" trong biên bản Thanh Hóa.
- **Bến xe hàng (QCVN 114:2024)** cũng có 6 loại (diện tích 30.000 → 1.000 m²). Bến đã công bố phải hoàn thiện trước 01/07/2027; trạm sạc trước 01/01/2027.

Ảnh hưởng đến thiết kế (PROPOSED):
1. **Danh mục tiêu chí** lưu thành bảng tham chiếu có phiên bản quy chuẩn (QCVN 45:2024; sau này có bản sửa thì thêm phiên bản, không ghi đè):
   - mã tiêu chí, tên, đơn vị;
   - mức tối thiểu theo từng loại (chỉ tiêu chí 1–6 là số);
   - tiêu chí 7–17 lưu yêu cầu dạng chữ.
   Biên bản kiểm tra tham chiếu đúng phiên bản quy chuẩn đã dùng.
2. **Gợi ý loại bến** từ các số đo 1–6 (loại cao nhất mà mọi số đo đều đạt) chỉ để **tham khảo cho cán bộ**. Kết luận loại bến vẫn theo biên bản và QĐ, vì tiêu chí 7–17 phải kiểm tra tại chỗ.
3. **Cảnh báo theo hạn chuyển tiếp**:
   - Bến xe khách có QĐ công bố trước 01/01/2025 mà chưa có biên bản/QĐ theo QCVN 45:2024 → "chưa có dữ liệu rà soát theo quy chuẩn mới". Hạn 01/01/2026 **đã qua**.
   - Trạm sạc: hạn **01/01/2027**, còn khoảng 3 tuần tính từ 08/12/2026.
   Chỉ là cảnh báo "chưa có dữ liệu", không kết luận bến vi phạm.
4. Hạn chuyển tiếp ghi trong bảng tham chiếu kèm điều khoản, không viết cứng trong mã.

### 4.4. Hồ sơ thật của Quảng Trị: công bố Bến xe Hoàn Lão (đọc 09/12/2026)

Tệp người dùng cung cấp trong `G:\My Drive\Tailieu_VBPL\QLVT`:
- `QD công bố bến xe Hoàn Lão 1.pdf`: QĐ ký số. Số và ngày nằm ở lớp chữ ký, chỉ đọc được khi vẽ trang có bật lớp biểu mẫu.
- `Biên bản kiểm tra BX hoàn Lão-công bố.pdf`: bản scan 5 trang.

**Trình tự và thời hạn thực tế (VERIFIED từ hai tệp):**

| Bước | Văn bản | Ngày | Đối chiếu thời hạn hiện hành (§4.1) |
|---|---|---|---|
| Đơn vị khai thác nộp đề nghị | Giấy đề nghị 192/GĐN-TTBX của Trung tâm DV&QL bến xe khách phía Bắc | 02/10/2026 (thứ Sáu) | — |
| Sở thành lập đoàn kiểm tra | QĐ 1186/QĐ-SXD | 06/10/2026 | — |
| Đơn vị cam kết lắp trạm sạc | Văn bản 197/CV-TTBX | 08/10/2026 | — |
| Kiểm tra tại bến, lập biên bản | Biên bản của đoàn (Trưởng phòng QLVT làm trưởng đoàn) | 09/10/2026 | Ngày làm việc thứ 5 sau ngày nộp: **đúng hạn 05 ngày làm việc** (nếu hồ sơ đủ ngay từ 02/10) |
| QĐ công bố | **QĐ 1214/QĐ-SXD**, Phó Giám đốc ký | 12/10/2026 (thứ Hai) | 1 ngày làm việc sau kiểm tra: **trong hạn 03 ngày làm việc** |

**Nội dung QĐ 1214:**
- Theo mẫu Phụ lục X: mã số bến **14**; đơn vị khai thác là Trung tâm DV&QL bến xe khách phía Bắc; vị trí tại xã Hoàn Lão.
- Diện tích: tổng **10.839,7 m²**; bãi đỗ xe chờ đón khách 4.200 m²; bãi đỗ phương tiện khác 1.552 m²; phòng chờ 127,8 m².
- Đạt **bến xe khách loại IV**.
- **Điều 2 "hiệu lực kể từ ngày ký", không có ngày hết hiệu lực**: khớp Đ38 k3c. Khác mẫu Thanh Hóa (§4.2).
- Có thêm câu: đơn vị khai thác không duy trì điều kiện thì Sở xem xét tạm ngừng, chấm dứt.
- Nơi nhận gồm Cục Đường bộ VN và Trang thông tin điện tử Sở. Khớp Đ37 k4a.
- Diện tích 10.839,7 m² khớp một trong hai số lệch nhau ở §3.2 (10.919 và 10.839,7). **QĐ là nguồn chuẩn để chốt số.**

**Kiểm thử quy tắc gợi ý loại bến (§4.3 mục 2) trên số liệu thật:**
- Tổng diện tích, bãi chờ, bãi phương tiện khác đều đạt mức loại 2.
- Phòng chờ 127,8 m² (< 150 của loại 3), 20 vị trí đón trả (< 30) và 20 chỗ ngồi (< 30) chỉ đạt loại 4.
- Gợi ý ra **loại 4, khớp kết luận của đoàn và QĐ**.

**Mẫu biên bản Quảng Trị khác Thanh Hóa:**
- Bảng 17 tiêu chí chỉ có 2 cột: "Quy định của bến loại 4" và "Theo thực tế". **Không có cột đánh giá từng dòng**; các dòng 9 và 13–16 để trống cột quy định.
- Phần 2 kiểm 9 nhóm hạng mục (bán vé, đón trả khách, bãi đỗ, phòng chờ, vệ sinh, thông tin, cấp thoát nước, PCCC, môi trường), mỗi nhóm một dòng "Nhận xét: Đạt yêu cầu".
- Phần 3: đề nghị (hoàn thiện trạm sạc theo văn bản cam kết) và kết luận loại bến kèm tên bến, mã số, địa chỉ, đơn vị khai thác.
- Thành phần: 3 người của đoàn (phòng QLVT) và 2 người của Trung tâm.

**Điểm cần phòng QLVT xem lại.** Đây là quan sát từ văn bản, KHÔNG phải kết luận vi phạm; không đề xuất sửa văn bản đã ký:
1. Dòng 9 "Diện tích văn phòng dành cho Y tế" ghi thực tế **8,7 m²**. QCVN 45 bảng 2.3.1 ghi "Tối thiểu 10 m²", đọc là áp chung mọi loại; biên bản Thanh Hóa loại 4 cũng ghi mức 10 m². Biên bản Hoàn Lão để trống cột quy định và không nhận xét dòng này.
2. Dòng 17 trạm sạc "đang triển khai". Kết luận đạt loại IV dựa trên cam kết 197/CV-TTBX.
   - Hạn 01/01/2027 ở QCVN 45 mục 3.1.2 dành cho bến **đã công bố trước** khi quy chuẩn có hiệu lực.
   - QĐ 1214 là "công bố đưa vào khai thác", không phải "công bố lại".
   - Nếu Hoàn Lão là bến cũ, chỉ đổi đơn vị khai thác sang Trung tâm phía Bắc, thì theo Đ38 k4b đó là trường hợp công bố lại. UNKNOWN: cần phòng cho biết lịch sử bến.
3. Căn cứ của QĐ 1214 dẫn TT 72/2025 nhưng không dẫn TT 24/2026 (sửa Đ38 k3b từ 01/6/2026). Chỉ ghi nhận.
4. Dòng 8 (4,5 m²/người) và dòng 10 (≥ 5% diện tích sàn) không tự kiểm được: biên bản không ghi số người và diện tích sàn.

**Văn bản cam kết 197/CV-TTBX ngày 08/10/2026** (tệp `Văn bến xe Hoàn Lão-trạm xạc.pdf`, bản chụp 2 trang, đọc 09/12/2026):
- Trung tâm phía Bắc gửi Sở, cam kết **hoàn thành lắp trạm sạc điện tại Bến xe Hoàn Lão trong tháng 12/2026**. Hạn này sớm hơn hạn 01/01/2027 của QCVN 45.
- Lý do chưa xong: đang thương thảo, chọn đối tác. Văn bản dẫn "Thông tư 61/2026/TT-BCT ngày 29/9/2026 của Bộ Công Thương ban hành quy chuẩn về trụ sạc, trạm sạc xe điện". Văn bản này **chưa kiểm chứng** (UNKNOWN, không có trong kho).
- Tính từ 09/12/2026, **còn 22 ngày** đến 31/12/2026. Đây đúng là loại việc mà cảnh báo "cam kết có hạn" (mục 4 bên dưới) cần theo dõi.

**Bằng chứng về lịch sử bến (trả lời một phần điểm 2):**
- `Quản lý bến xe QT.xlsx` (§3.2) có dòng **mã 14 – Hoàn Lão**, đơn vị khai thác ghi "Trung tâm Dịch vụ và Quản lý bến xe khách **Quảng Bình**" (tên cũ), diện tích 10.919 m².
- Biểu 09 thanh tra 2027 ghi bến loại IV thuộc Trung tâm phía Bắc, diện tích 10.839,7 m².
- INFERRED: bến đã tồn tại với **cùng mã 14** từ trước, dưới tên trung tâm cũ.
- Văn bản 197 nói Trung tâm "đang triển khai các thủ tục cần thiết để thực hiện công bố đưa Bến xe Hoàn Lão vào hoạt động khai thác". Câu này không cho biết bến từng có QĐ công bố hay chưa.
- UNKNOWN (cần phòng QLVT xác nhận): (a) Bến từng có QĐ công bố trước 01/01/2025 không. (b) Việc đổi từ "Trung tâm … Quảng Bình" sang "Trung tâm … phía Bắc" là đổi tên cùng một đơn vị, hay là đơn vị mới. Nếu là đơn vị mới thì thuộc trường hợp công bố lại theo Đ38 k4b.
- **Người dùng xác nhận 09/12/2026: (b) là đổi tên, cùng một đơn vị.** Vậy việc đổi tên trung tâm **không** phải trường hợp "thay đổi đơn vị kinh doanh dịch vụ bến xe" ở Đ38 k4b. Câu hỏi còn lại chỉ là (a):
  - Nếu bến **đã có QĐ công bố trước 01/01/2025**: bến thuộc diện chuyển tiếp của QCVN 45 mục 3.1.2, hạn trạm sạc 01/01/2027 áp dụng được, khớp với cách đoàn kiểm tra chấp nhận cam kết 197.
  - Nếu bến **chưa từng có QĐ**: QĐ 1214 là công bố lần đầu. Khi đó, trên câu chữ, mục 3.1.2 không áp dụng, và trạm sạc (hạng mục tối thiểu mục 2.2.12) phải có ngay khi công bố. Cần phòng xem lại.
  - **Người dùng xác nhận 09/12/2026: (a) bến ĐÃ có QĐ công bố trước 01/01/2025** (số, ngày QĐ cũ chưa có trong thư mục). Vậy Hoàn Lão thuộc diện chuyển tiếp QCVN 45 mục 3.1.2. Hạn trạm sạc 01/01/2027 áp dụng được; cách đoàn kiểm tra chấp nhận cam kết 197 là khớp quy chuẩn. **Điểm 2 khép lại.** Cam kết riêng của Trung tâm là xong trong tháng 12/2026.
  - Ghi chú dữ liệu: một bến có thể có nhiều QĐ "công bố đưa vào khai thác" qua các thời kỳ (QĐ cũ trước 2025 và QĐ 1214/2026). Tình trạng suy ra từ QĐ mới nhất đã có hiệu lực. Khi nhập cần lưu cả QĐ cũ để biết bến có thuộc diện chuyển tiếp hay không.
  - Dữ liệu: tên đơn vị khai thác lưu theo FK đến danh mục đơn vị, có lịch sử tên. Không tạo đơn vị mới khi đổi tên (đúng nguyên tắc tên suy ra động từ khoá ngoại).

**Ảnh hưởng đến thiết kế (PROPOSED, bổ sung §4.2–4.3):**
1. Bảng con tiêu chí của biên bản:
   - cột "đánh giá" để **không bắt buộc**, vì mẫu Quảng Trị không có;
   - hệ thống tự so số đo 1–6 với mức của loại được đề nghị;
   - tiêu chí 7–17 để cán bộ ghi.
2. Thêm bảng "nhóm hạng mục" của biên bản (9 nhóm, nhận xét từng nhóm).
3. Lưu số và ngày của từng văn bản trong chuỗi: giấy đề nghị, QĐ thành lập đoàn, biên bản, văn bản cam kết, QĐ công bố. Từ đó tự tính số ngày làm việc từng bước để đối chiếu thời hạn.
4. Cam kết có hạn (trạm sạc) gắn với số văn bản cam kết và hạn 01/01/2027, rồi cảnh báo. Bến Hoàn Lão là trường hợp đầu tiên cần theo dõi.
5. Họ tên, chức vụ thành viên đoàn và chữ ký chỉ nằm trong tệp gốc có kiểm soát quyền, không đưa vào cột tìm kiếm.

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

**Người dùng trả lời 09/12/2026:**

| Câu | Trả lời | Hệ quả (PROPOSED) |
|---|---|---|
| 1 | Bến xe | (DECISIONS 08/12) |
| 3 | Thủ tục xử lý **cả trên Cổng DVC tỉnh và giấy** | Không làm luồng hồ sơ thay Cổng DVC. Mỗi QĐ ghi kênh tiếp nhận (Cổng DVC hay giấy) và mã hồ sơ DVC nếu có |
| 4 | Đợt đầu gồm danh mục, QĐ **và báo cáo tháng** | Đợt đầu: danh mục bến, QĐ, biên bản và tiêu chí, cam kết có hạn, báo cáo tháng (§5 mục 6). Luồng hồ sơ để sau |
| 5 | **QLVT giữ bến xe** | Bảng bến xe do QLVT sở hữu. Trang `phong-qlkcht/ben-xe-cang-ben` chỉ xem hoặc dẫn sang, không sửa |
| 6 | **Cán bộ Phòng QLVT xác nhận** danh sách 62 dòng | Bước làm sạch (§5 "Bước đầu") do phòng làm, đối chiếu với QĐ công bố từng bến (như Hoàn Lão: QĐ 1214 chốt mã 14, diện tích 10.839,7 m²). Nhập bằng skill `nhap-excel` sau khi phòng xác nhận |
| 7 | Đã cung cấp văn bản (§4.1–4.4) | Còn QĐ công bố TTHC của Bộ và tỉnh |
| 8 | **Phòng nhập báo cáo tháng từ PDF** | Không cấp tài khoản cho trung tâm ở đợt đầu. Báo cáo lưu kèm tệp PDF gốc; nộp lại thì thành phiên bản mới |

Còn chờ: câu 2 (số hồ sơ thật). Câu này không chặn thiết kế, vì đã chọn không làm luồng hồ sơ ở đợt đầu.

1. **Chọn mảng làm trước**: (a) bến xe — thí điểm theo độ sẵn sàng (đề xuất), (b) HTX, (c) mảng khác. Được chọn theo ưu tiên nghiệp vụ; ghi lý do vào DECISIONS.md.
2. **Số hồ sơ thật 01/01–30/11/2026** của từng mảng (nếu phòng có sổ theo dõi/Cổng DVC): đề nghị công bố bến xe, cấp phép đào tạo lái xe, đăng ký phương tiện thủy…
3. **Thủ tục bến xe đang xử lý ở đâu** (Cổng DVC tỉnh, phần mềm khác, giấy) và có quyền lấy dữ liệu không — quyết định làm luồng hồ sơ hay chỉ danh mục.
4. **Phạm vi đợt đầu**: chỉ danh mục + QĐ (đề xuất), hay thêm báo cáo tháng, hồ sơ đề nghị.
5. Ranh giới bến xe giữa QLVT (công bố, kiểm tra) và QLKCHT (trang `phong-qlkcht/ben-xe-cang-ben`).
6. Ai xác nhận danh tính từng bến (bến hay điểm đón trả, mã, diện tích, đơn vị khai thác, lịch sử) trong 62 dòng.
7. ~~TT 36/2024, TT 72/2025, TT 24/2026~~ đã đọc (§4.1). ~~QCVN 45:2024~~ đã đọc (§4.3). Còn cần: QĐ công bố TTHC đường bộ của Bộ và của tỉnh; ~~một bộ hồ sơ công bố bến xe của Quảng Trị~~ đã có (Hoàn Lão, §4.4); cần thêm **lịch sử Bến xe Hoàn Lão** (QĐ công bố trước đây, đơn vị khai thác trước khi giao Trung tâm phía Bắc) để trả lời điểm 2 của §4.4.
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

- TT 36/2024: đã đọc bản gốc Đ37–40, 45–47 và Phụ lục X (08/12/2026); chưa đọc các Phụ lục VII, VIII, IX, XI, XIV–XVII; chưa đối chiếu với Công báo.
- TT 72/2025: đã đọc Đ1, Đ2, Đ23, Đ25 (phần TT 36); chưa đọc Mẫu số 01, 02 chi tiết.
- TT 24/2026: đã đọc Chương V, điều hiệu lực, chuyển tiếp; chưa đọc các chương khác (đăng kiểm, đường sắt, quy hoạch).
- QCVN 45:2024: đã đọc phần bến xe khách (mục 1–3); QCVN 114 chỉ đọc bảng phân loại và chuyển tiếp; chưa tìm văn bản sửa QCVN 45.
- Chưa đọc VBHN 29/VBHN-BXD, TT 09/2025, QĐ TTHC của Bộ và tỉnh.
- Chưa đọc lớp chữ ký của QĐ Thanh Hóa (số, ngày ký).
- Hoàn Lão: đã đọc văn bản cam kết 197/CV-TTBX; chưa xem giấy đề nghị 192/GĐN-TTBX, QĐ 1186, QĐ công bố cũ (nếu có); chưa kiểm TT 61/2026/TT-BCT; chưa kiểm chữ ký số có hợp lệ không (chỉ thấy 5 vùng ký).
- Chưa đọc lại bản gốc QĐ 331 trong QV-10.
- Chưa đọc tệp `.xlsm` 2023; chưa khảo sát Cổng DVC tỉnh.
- Không có số hồ sơ cho cả 5 mảng.
