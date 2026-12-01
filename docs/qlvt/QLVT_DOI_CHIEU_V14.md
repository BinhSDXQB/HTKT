# Đối chiếu Master Prompt V14.0 với hiện trạng (ưu tiên QLVT)

Ngày: 01/12/2026 · Nhánh `ai-content-m1` · Chế độ **chỉ đọc**: không sửa mã, không ghi CSDL, không mở tệp chứa dữ liệu cá nhân.
Nhãn: VERIFIED · INFERRED · UNKNOWN · PROPOSED. Kế thừa `QLVT_KHAO_SAT_V11.md` (26/11/2026), không lặp lại.

## 1. Tiền đề của V14 chưa đúng với thực tế

| V14 nói | Thực tế | Bằng chứng | Nhãn |
|---|---|---|---|
| §5 "Kế thừa kết nối qlvt.moc.gov.vn" | **Không có kết nối nào.** Chỉ có một dòng nhắc moc.gov.vn là nguồn tải văn bản pháp luật trong skill `ra-soat-vbpl` | grep `moc.gov.vn` toàn bộ `C:\Troly` (trừ node_modules) | VERIFIED |
| §5, P0 "toàn bộ file Excel/VBA QLVT" | **Không có tệp VBA nào của QLVT.** Các tệp `.xlsm` trên Drive là bảng tính kỹ thuật HTKT (lún nền, tường chắn, giá đất) | `find` đuôi `.xlsm/.xlsb/.bas` trên `C:\Troly` và `G:\My Drive` | VERIFIED |
| "File Excel tổng hợp, phân tích QLVT" | Thứ gần nhất là **dự án riêng** `G:\My Drive\QLVT`: Google Sheets "Tổng hợp số liệu đăng kiểm" (17 sheet, khoảng 700 công thức) cùng web app Apps Script nhập số liệu của 10 đơn vị đăng kiểm. Dự án này **đã được rà ngày 26/11/2026** (`REVIEW_SHEETS.md`, 13 phát hiện, trong đó Calc_Dashboard chỉ đọc đến dòng 40 nên bỏ sót số liệu) | `G:\My Drive\QLVT\REVIEW_SHEETS.md`, `apps-script/` | VERIFIED; **người dùng xác nhận 01/12/2026** đây là "file Excel QLVT" của V14 |
| P3 "từng chỉ tiêu QLVT" | Hệ thống HTKT **chưa có chỉ tiêu QLVT nào**. Chỉ tiêu đang có nằm ở dự án Sheets đăng kiểm (Tổng, Đạt, Miễn KĐ lần đầu, tỷ lệ đạt…) | Khảo sát V11 §2; schema Prisma | VERIFIED |
| §13 Gemini phản biện | Gemini CLI chỉ chạy bằng khoá AI Studio, bản flash; từng phản biện sai pháp lý | LESSONS 94–95 | VERIFIED |

Hệ quả: P0 và P1 của V14 không thể "kế thừa" cái chưa có. Cần người dùng xác nhận nguồn (mục 5).

## 2. Cái đã có, dùng lại được

| Yêu cầu V14 | Đã có | Nơi | Khoảng trống |
|---|---|---|---|
| §2 Thuật toán có định nghĩa, đầu vào, quy tắc, test, tài liệu, phiên bản | VT-02 tập huấn đã làm theo đúng khuôn này: hàm thuần có test, trigger CSDL, thiết kế ghi căn cứ từng điều, Codex 4 vòng | `lib/qlvt/tap-huan.ts`, `QLVT_BUOC1_TAP_HUAN_THIET_KE.md` | Chưa có danh mục chung |
| §4 Algorithm Registry | Chưa có | — | MISSING |
| §3 AUDIT, ROLLBACK | `audit_logs`, `cong_viec_nhat_ky`; migration tay kèm tệp hoàn tác | `prisma/schema.prisma:115`, `docs/database/` | Chưa có EXPLAIN/TRACE theo từng kết quả |
| §3 APPROVE, §8 con người quyết định | VT-02: AI không cấp GCN; QĐ công nhận do người ký; đính chính bắt buộc có văn bản | migration 060 v6 | — |
| §12 Cổng G1–G8 | Cổng phát hành và nhãn PASS/FAIL/NOT_RUN | `docs/ai/TESTING.md:29-33` | Chưa tách G7 (người hiểu được) |
| §13 vai trò AI | A0 điều phối, A1 nghiên cứu, A2 kỹ sư, A3 Codex phản biện, HUMAN duyệt; worktree khi chạy song song | `docs/ai/WORKFLOW.md` | Khớp; Gemini là phụ |
| §14 Second Brain | RAG `tai_lieu` (pgvector), memory, LESSONS_LEARNED | — | Đúng nguyên tắc "AI không tự thành tri thức chính thức" |
| §10 Không để agent tự xác minh sản phẩm của mình | WORKFLOW: "A3 không duyệt thay đổi do chính mình tạo" | `WORKFLOW.md:15` | — |

## 3. Phản biện V14 (Critic)

- §9 (3D, 4D, Digital Twin), §10 (8 agent), §11 (TTHUE) đòi hạ tầng và dữ liệu chưa có, trên VPS 6GB đang chạy production. V14 tự xếp chúng ở P5–P6, nên **chưa làm**.
- "Machine Hermeneutics", "TTHUE" không phải tiêu chuẩn. V14 tự nêu "không coi nội dung giả tưởng là tiêu chuẩn". Chỉ lấy ý tưởng: mỗi số có nguồn, công thức, điều kiện lọc, bản ghi bị loại.
- §10 tám agent nên hiểu là **vai trò** (như WORKFLOW đã làm), không phải tám tiến trình chạy nền.
- §5 "không xây lại nghiệp vụ đã có trên hệ thống của Bộ" khớp với quyết định V11: chưa dựng dữ liệu gốc doanh nghiệp, phương tiện, phù hiệu khi chưa rõ quyền khai thác.
- §5 "không suy diễn bản ghi biến mất là bị thu hồi": đúng, và phải áp ngay khi có đối chiếu giữa các kỳ.

## 4. Phương án P0 đề xuất (PROPOSED)

Làm hẹp theo dữ liệu có thật:

1. **Danh mục thuật toán dạng tệp** (`docs/qlvt/DANH_MUC_THUAT_TOAN.md`): mỗi quy tắc nghiệp vụ một dòng gồm mã, phiên bản, công thức, đầu vào, điều kiện, căn cứ, tệp mã, tệp test, trạng thái duyệt, người chịu trách nhiệm. Nạp trước các quy tắc VT-02 (hạn thông báo 30 ngày, hạn danh sách 20 ngày, điểm đạt, kiểm tra lại, giá trị đến GCN, hạn lưu trữ, đính chính). Chưa làm bảng CSDL hay giao diện: lên bảng khi danh mục đủ lớn và có người dùng thật. Cấp S/M, rẻ.
2. **Kiểm toán chỉ tiêu Sheets đăng kiểm** (nếu người dùng xác nhận đây là "file Excel QLVT"): với từng chỉ tiêu, ghi công thức, điều kiện lọc, dòng bị loại; viết lại bằng hàm thuần có test; so với bản xuất `kiem_thu/sheets_dump.json`; chỉ ra ô lệch. Đây là bản thu nhỏ của Formula Inspector (§6) và tái lập chỉ tiêu (P3). Làm trong dự án `G:\My Drive\QLVT`, không đưa dữ liệu ra ngoài.
3. **qlvt.moc.gov.vn (P1)**: chỉ làm khi có quyền được cấp bằng văn bản. Thứ tự an toàn: (a) cán bộ tải bản xuất Excel từ hệ thống của Bộ, hệ thống chỉ nhập và đối chiếu; (b) API nếu Bộ cấp. Không tự đăng nhập hay cào trang bằng tài khoản cán bộ.

## 5. Việc cần người dùng quyết định

1. "File Excel tổng hợp, phân tích QLVT" là Sheets **đăng kiểm** ở `G:\My Drive\QLVT`, hay một tệp khác? Nếu khác, cần đường dẫn.
2. Sở có tài khoản hay API qlvt.moc.gov.vn không, và được phép lấy dữ liệu bằng cách nào (xuất Excel thủ công, hay API)?
3. Đồng ý làm P0 mục 1 (danh mục thuật toán) ngay không.

## 6. Khảo sát nhanh dự án Sheets đăng kiểm (01/12/2026, chỉ đọc)

- Tệp gốc có công thức: `Phuong tien dang kiem.xlsx` (17 sheet: 10 sheet đơn vị, TONGHOP, Dashboard, Calc_Dashboard, RA_SOAT, HUONGDAN, USER, Thongtindonvi). Sheet USER (mật khẩu chữ thường) và Thongtindonvi (số điện thoại) **không đọc**, không đưa vào script hay Codex.
- Bản xuất từ Google còn giữ **giá trị đã tính** của từng ô công thức (trong `__xludf.DUMMYFUNCTION(..., giá trị)`). Vì vậy so được từng ô Sheets với phép tính lại độc lập từ các dòng nhập.
- Ba nhóm cách tính đang cùng tồn tại cho một chỉ tiêu:
  1. Sheet đơn vị C4:J5 và TONGHOP C7:R16: `SUM(FILTER(...))`, chỉ cộng dòng có `Từ ngày ≥ đầu kỳ` **và** `Đến ngày ≤ cuối kỳ`. Dòng giao một phần bị loại âm thầm (REVIEW B3).
  2. Calc_Dashboard: `SUMIFS` theo **năm của Từ ngày**, vùng chỉ đến **dòng 40** (REVIEW B2, B4).
  3. Web app (`Stats.gs` `statRows_`): phân bổ dòng vắt kỳ theo số ngày, làm tròn phần dư lớn nhất (quy ước người dùng chốt 26/11/2026).
- Dự án **chưa có git** lúc khảo sát; người dùng cho phép khởi tạo (01/12/2026): `.git` đặt ở `C:\Troly\_git\QLVT`, không đưa `*.xlsx`, `Seed.gs`, bản gộp `dan_vao_sheets/Code.gs`, `sheets_dump.json`, ảnh giao diện vào git.

**Kết quả P0 mục 2 (01/12/2026)**: danh mục 7 chỉ tiêu và công cụ đối soát chỉ đọc ở `G:\My Drive\QLVT\DANH_MUC_CHI_TIEU.md`, `doi_soat/`. Trên bản xuất 25/11/2026: tái lập đúng 424/424 ô công thức; 15 ô lệch quy ước (Calc_Dashboard dồn 77.710 lượt vào Tháng 1; 7403D bằng 0 do loại dòng giao một phần). Công thức của cả 424 ô trùng khớp công thức mẫu. Web app: số thô của `statRows_` khớp 980/980 với cách tính viết lại (Python và JS), nhưng `aggregatePeriod_` (số trả về giao diện) cả năm 2026 lệch 1–3 lượt ở 8/10 đơn vị so với số nhập, do làm tròn từng tháng rồi cộng (ĐS-03; cần người dùng chọn bất biến trước khi sửa). Codex 1 vòng: 18 phát hiện, đã kiểm chứng và xử lý. Chưa sửa Sheets hay web app.

## 7. Phát hiện phụ liên quan VT-02

Trên Drive có `Tailieu_VBPL\QLVT\Tập huấn nghiệp vị lái xe\`: **QĐ tổ chức tập huấn Lớp 01-2026** (.doc), Kế hoạch tập huấn 2026 (.pdf), QĐ nội quy, quy chế lớp (.pdf), Danh sách học viên khoá 01 (.xlsx, có dữ liệu cá nhân, **chưa mở**). Có thể dùng QĐ Lớp 01 làm mẫu thật cho "QĐ tổ chức tập huấn" thay vì tự soạn mẫu (việc còn chờ của VT-02). Chưa đọc nội dung.

## 8. Cập nhật 01/12/2026 (chiều): đã có kết nối qlvt.moc.gov.vn ở dự án Excel VBA

Bảng §1 dòng "§5 Kế thừa kết nối" và "toàn bộ file Excel/VBA QLVT" đúng **tại thời điểm rà** (sáng 01/12/2026, VPS). Chiều 01/12/2026 người dùng đổi tên thư mục Sheets đăng kiểm thành `G:\My Drive\QLVT_Dangkiem` (git vẫn ở `C:\Troly\_git\QLVT`, sạch) và đưa vào `G:\My Drive\QLVT` dự án **Excel VBA** `Phuhieu_VBA.xlsm`:
- lấy dữ liệu qlvt.moc.gov.vn bằng phiên đăng nhập của cán bộ (Chrome profile riêng, CDP cổng 9222, `vuejx.searchES` trong trang);
- có AGENTS.md riêng, phối hợp Claude và Codex.

Nghiên cứu lấy số cấp phép và TTHC bằng phép tổng hợp trên máy chủ (collection `T_HoSoQLVT`, trang `bao_cao_ho_so_thu_tuc`), cùng thiết kế nút "Lấy số từ QLVT": `G:\My Drive\QLVT\NGHIEN_CUU_API_THONG_KE_TTHC.md`. Script thăm dò chỉ đọc: `tools/thongke_tthc_probe.js` (NOT_RUN trên máy chủ thật).

Khuyến nghị §5 mục 3 ("không tự đăng nhập hay cào trang bằng tài khoản cán bộ") vẫn là rủi ro cần lãnh đạo phòng chấp thuận. Công cụ hiện có do người dùng tự chọn dùng phiên của mình; Claude không đăng nhập, chỉ đọc JS công khai `/assets/<trang>.js`.
