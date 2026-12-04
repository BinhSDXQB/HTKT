# Nghiên cứu: lấy số liệu QLVT trực tiếp vào phần mềm Sở (không qua Excel)

Ngày 02/12/2026. Liên quan: VT-05 (`QLVT_BAO_CAO_TU_DONG_THIET_KE.md`). Nhãn: VERIFIED / INFERRED / UNKNOWN / PROPOSED.

## 1. Câu hỏi

Hiện nay (VT-05 giai đoạn 2), số liệu đi qua máy cán bộ:
- Excel gọi Chrome đã đăng nhập QLVT;
- JS lập gói;
- VBA gửi gói lên HTKT bằng token.

Người dùng muốn **phần mềm Sở tự lấy**, không cần Excel.

## 2. Đo thực tế (02/12/2026)

| # | Dữ kiện | Nhãn | Cách biết |
|---|---|---|---|
| 1 | QLVT do **Trung tâm Công nghệ thông tin, Bộ Xây dựng** vận hành | VERIFIED | Chân trang đăng nhập `qlvt.moc.gov.vn` |
| 2 | Mọi truy vấn dữ liệu đi qua `vuejx.searchES` trong trang đã đăng nhập, kèm header `hash/tf/tu` do trang tự tính. Gọi từ ngoài trình duyệt không được | VERIFIED (19/11) | `G:\My Drive\QLVT\AGENTS.md` §3 |
| 3 | Header bảo mật chỉ có `X-Frame-Options: SAMEORIGIN` và CSP `frame-ancestors 'self'`. **Không có** `connect-src` / `script-src`. Cookie phiên có `Secure; HttpOnly; SameSite=None` | VERIFIED | `curl -I` 3 địa chỉ, che giá trị cookie |
| 4 | Hệ quả của #3: HTKT **không nhúng được** trang QLVT vào khung. Mã chạy trên trang QLVT (do cán bộ khởi động) vẫn gửi được dữ liệu sang tên miền khác | INFERRED từ #3 | |
| 5 | **Phiên đăng nhập ngắn, không bền.** Phiên từ tối 01/12 hết trước sáng 02/12. Phiên đăng nhập sáng 02/12 mất ngay khi đóng rồi mở lại khung trình duyệt | VERIFIED | Trang chuyển về `/login` |
| 6 | Từ 10/8/2026, hồ sơ trực tuyến vận tải đường bộ nộp qua **Cổng Dịch vụ công quốc gia**, theo kế hoạch tích hợp hệ thống giải quyết TTHC của Bộ Xây dựng | VERIFIED (thông báo trên trang đăng nhập QLVT) | Có tài liệu "2026-07-VB-34SXD-TicHop-DVCĐB-DVCQG_HDTiepNhan_v1.2.pdf" (chưa tải về đọc) |
| 7 | Chưa tìm thấy API công khai hay hướng dẫn kết nối riêng cho QLVT | VERIFIED (tìm web) | Tìm web hai lượt, mở rộng |
| 8 | **NĐ 278/2025/NĐ-CP** (22/10/2025, thay NĐ 47/2020): kết nối, chia sẻ dữ liệu **bắt buộc** giữa các cơ quan, áp dụng cho bộ và UBND các cấp | Theo bài tin của Bộ XD; **cần đối chiếu toàn văn** | [moc.gov.vn](https://moc.gov.vn/vn/tin-tuc/1268/88969/quy-dinh-moi-ve-ket-noi-chia-se-du-lieu-bat-buoc-giua-cac-co-quan-nha-nuoc.aspx) |
| 9 | Theo bài tin trên, kết nối bắt buộc phải thống nhất qua **Nền tảng chia sẻ, điều phối dữ liệu chậm nhất 31/12/2026**. Phương thức gồm truy vấn theo yêu cầu và đồng bộ một phần hoặc toàn bộ | Cần đối chiếu toàn văn | Như trên. Toàn văn tại thuvienphapluat.vn chặn đọc tự động (403) |
| 10 | Khung kiến trúc số Bộ XD 4.0 (QĐ 305/QĐ-BXD, 03/3/2026): luồng chia sẻ dữ liệu đi qua nền tảng quốc gia và trục LGSP của Bộ | Theo kết quả tìm kiếm, chưa đọc nguyên văn | [Phụ lục QĐ 305](https://moc.gov.vn/Images/FileVanBan/BXD_305-QD-BXD_03032026_Phuluc.pdf) |
| 11 | Tiền lệ: Bộ XD đã công bố dữ liệu kèm hướng dẫn kết nối cho dữ liệu tàu biển, thuyền viên | Theo kết quả tìm kiếm | [QĐ 738/QĐ-BXD](https://luatvietnam.vn/hanh-chinh/quyet-dinh-738-qd-bxd-2026-cong-bo-du-lieu-va-huong-dan-ket-noi-khai-thac-su-dung-du-lieu-tau-bien-thuyen-vien-434857-d1.html), [tài liệu](https://moc.gov.vn/Images/FileVanBan/BXD_738-QD-BXD_16052026_Tailieu.pdf) |
| 12 | HTKT hiện chưa có bộ kết nối LGSP / nền tảng quốc gia | VERIFIED | Tìm `lgsp\|ndxp\|ndop` trong `app/lib`, `app/app` chỉ ra tài liệu nghiệp vụ |

## 3. Các cách để HTKT "tự lấy"

| Cách | Mô tả | Đánh giá |
|---|---|---|
| **K1. Kênh chính thức: Bộ chia sẻ dữ liệu cho Sở** | Sở đề nghị Bộ XD (Trung tâm CNTT) cho HTKT khai thác dữ liệu QLVT **của tỉnh** qua LGSP Bộ XD hoặc nền tảng chia sẻ dữ liệu quốc gia. Máy chủ HTKT gọi API máy-máy theo lịch, không cần cán bộ | **Đúng pháp luật và bền nhất.** Sở là cơ quan cấp phép, dữ liệu do chính Sở tạo ra. NĐ 278/2025 bắt buộc chia sẻ, hạn chót kết nối 31/12/2026 (#8, #9, cần đối chiếu). Thời gian Bộ trả lời: UNKNOWN. Cần tài khoản LGSP tỉnh (thường do Sở KH&CN quản lý: INFERRED) |
| **K2. Tiện ích trình duyệt "Lấy số QLVT" thay Excel** | Cán bộ bấm nút trên trang HTKT. Tiện ích Chrome/Edge chạy `qlvt_dongbo.js` (đã chạy thật ngày 02/12) trong tab QLVT đã đăng nhập, chỉ đọc, rồi gửi gói về HTKT bằng **phiên HTKT của chính cán bộ**. Không cần Excel, token hay DPAPI | **Làm được ngay** với mã đã có: JS lập gói, route nhận, kiểm gói, duyệt. Cần thêm: route nhận chấp nhận phiên HTKT + mã tiện ích cố định; cách cài tiện ích (nạp thủ công hoặc chính sách Chrome). Vẫn phụ thuộc cán bộ đăng nhập QLVT (#5). Chưa thử tiện ích có gửi kèm cookie `SameSite=Lax` của HTKT không: **UNKNOWN**, phải thử trước |
| K3. Máy chủ HTKT tự đăng nhập QLVT (trình duyệt không giao diện) | Lưu tài khoản cán bộ trên máy chủ, tự mở trang và lấy số | **Loại:** lưu mật khẩu trên máy chủ (trái quy tắc dự án và khuyến nghị V14); phiên ngắn (#5); trách nhiệm tài khoản; tốn RAM máy 6 GB |
| K4. Máy chủ gọi thẳng API `vuejx` bằng cách tái tạo `hash/tf/tu` | Tái tạo thuật toán ký của trang | **Loại:** vượt cơ chế bảo vệ của hệ thống Bộ; gãy khi Bộ đổi; không được phép |
| K5. Bookmarklet (dấu trang chạy mã) | Như K2 nhưng không cần cài tiện ích | Không chọn: phải mở CORS trên HTKT cho `qlvt.moc.gov.vn`; cookie HTKT `SameSite=Lax` không đi kèm yêu cầu khác trang, nên phải dán token vào dấu trang (lộ); khó quản lý phiên bản |

## 4. Đề xuất (PROPOSED)

1. **Làm ngay K1:** Sở gửi công văn đề nghị Bộ XD (Trung tâm CNTT) chia sẻ dữ liệu QLVT của tỉnh Quảng Trị qua LGSP Bộ hoặc nền tảng chia sẻ dữ liệu quốc gia.
   - Căn cứ: NĐ 278/2025/NĐ-CP (cần đối chiếu toàn văn trước khi trích), Khung kiến trúc số Bộ XD 4.0, tiền lệ QĐ 738/QĐ-BXD.
   - Dữ liệu đề nghị là **số tổng hợp** như gói `QLVT_SYNC_v2`; danh sách chi tiết chỉ khi cần và có căn cứ.
   - Khi Bộ mở kênh, HTKT dùng lại toàn bộ bảng, trang và quy trình duyệt của VT-05. Chỉ thay "người đẩy" bằng tác vụ máy chủ, và bước kiểm gói vẫn giữ.
2. **Song song, K2 thay Excel** cho tới khi K1 có kết quả. Bước đầu là một bản thử nhỏ để trả lời câu hỏi UNKNOWN về cookie. Nếu tiện ích không gửi được phiên HTKT, quay về dùng token như VBA (tiện ích lưu token trong vùng lưu trữ riêng của nó).
3. **Giữ VBA giai đoạn 2** làm phương án dự phòng; không xoá.

## 4b. Trạng thái (02/12/2026, sau khi người dùng chọn "làm cả hai")
- **K2 đã làm** (thiết kế VT-05 §13). Tiện ích không gửi gì đi, chỉ trả gói về trang HTKT. Trang gửi bằng phiên đăng nhập, nên câu hỏi UNKNOWN về cookie `SameSite=Lax` không còn: yêu cầu cùng tên miền. Quyền gửi = đang có token còn hiệu lực (người dùng đồng ý 02/12/2026). Chưa cài thử trên Chrome thật.
- **K1 đã có dự thảo** `docs/qlvt/du-thao/Du_thao_CV_de_nghi_chia_se_du_lieu_QLVT.docx`. Số, ngày, trích yếu của NĐ 278/2025 và QĐ 305/QĐ-BXD đã xác minh trên trang chính thức; toàn văn NĐ 278 vẫn chưa đọc.

## 5. Chưa làm / cần người dùng quyết định
- Chưa đọc toàn văn NĐ 278/2025 (thuvienphapluat chặn đọc tự động). Cần bản trong kho VBPL `G:\My Drive\Tailieu_VBPL` hoặc Công báo trước khi soạn công văn.
- Chưa tải tài liệu "HDTiepNhan" trên trang đăng nhập QLVT (tải tệp cần người dùng đồng ý).
- Chưa liên hệ Sở KH&CN về LGSP tỉnh.
- Chọn hướng: K1 (soạn công văn), K2 (làm bản thử tiện ích), hay cả hai.
