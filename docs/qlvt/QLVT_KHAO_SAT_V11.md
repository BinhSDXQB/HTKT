# QLVT — Khảo sát hiện trạng và đề xuất theo Master Prompt V11.0

Ngày khảo sát: 26/11/2026 · Nhánh `ai-content-m1` · Chế độ: **chỉ đọc** (không sửa mã, không ghi CSDL, không triển khai).
Nhãn: **VERIFIED** (đã đối chiếu tệp/CSDL/văn bản gốc) · **INFERRED** (suy luận, chưa kiểm) · **UNKNOWN** · **PROPOSED**.
Phân loại tính năng: EXISTING · PARTIAL · MISSING · DUPLICATE · DEPRECATED · OUT_OF_AUTHORITY · NEED_VERIFICATION.

Tài liệu này thay cho việc tạo cùng lúc 21 tệp ở mục 27 của V11.0: các tệp đó chỉ nên tạo khi có dữ liệu thật cho từng mảng (đúng nguyên tắc "không tạo tài liệu hình thức" của chính V11.0). Phần khảo sát nền dùng lại `docs/architecture/SYSTEM_INVENTORY.md` (11/11/2026) và `UPGRADE_V6_GAP.md` (12/11/2026), không lặp lại ở đây.

---

## 1. Tổng hợp các bản prompt V10.0 → V11.0

| Nội dung | Kết quả | Nhãn |
|---|---|---|
| Master Prompt V10.0, QLVT V10.1, QLVT V10.2 | Không tìm thấy trong repo, `docs/`, `C:\Troly\**` (grep "MASTER PROMPT", "V10.1", "V10.2"). Chỉ có `C:\Troly\master_prompt_v2\` và tài liệu V4/V6/V7.x | UNKNOWN |
| Javis OS, n8n | Chưa có mã, cấu hình, adapter (`SYSTEM_INVENTORY.md:30-31`); quyết định 28/10/2026 là chưa xây bộ điều phối riêng | VERIFIED |
| Second Brain/RAG | Có `tai_lieu` + `tai_lieu_chunk` (pgvector HNSW), 2 mức phạm vi, cờ hiệu lực | VERIFIED |

Hệ quả: không thể xác định chỗ trùng/mâu thuẫn giữa V11.0 và V10.x. **Cần người dùng cung cấp văn bản V10.0/V10.1/V10.2** nếu muốn kế thừa đúng.

Mâu thuẫn nội tại của V11.0 (Critic):
- Mục 2 yêu cầu "hệ thống quản lý nhà nước toàn diện 5 phương thức", nhưng mục 6 yêu cầu khoá nghiệp vụ ngoài thẩm quyền. Theo QĐ 331 (mục 3 dưới đây), hàng không và hàng hải **không** thuộc Phòng QLVT.
- Mục 20 đặt 30 "skill" dạng lệnh `/expert`, `/critic`… Phần lớn là vai trò hội thoại, không phải năng lực nghiệp vụ. Tên `/review` trùng skill có sẵn của Claude Code. Đề xuất chỉ giữ các skill có đầu vào, đầu ra và nguồn dữ liệu kiểm chứng được (xem mục 7).
- Mục 25 (tinh gọn, đo tải thật) xung đột với mục 21-22 (10 agent, n8n, Digital Twin, Camera AI, IoT) trên VPS 6GB đang chạy production.

## 2. Hiện trạng phân hệ QLVT trong hệ thống

| Thành phần | Hiện trạng | Bằng chứng | Nhãn |
|---|---|---|---|
| Đơn vị | `to_chuc.ma = PHONG_QL_VT` có tồn tại; 9 cán bộ, 9 tài khoản | Truy vấn chỉ đọc 26/11/2026 | VERIFIED |
| Phân quyền | Layout chặn ở server bằng `requireDeptAccess('PHONG_QL_VT')` | `app/app/dashboard/phong-ql-vt/layout.tsx:5-7` | VERIFIED |
| Menu | 10 mục trong `sidebar-new.tsx:331-343` | tệp | VERIFIED |
| Trang lĩnh vực (5) | Khung `DeptSection` (20 dòng/trang), chỉ hiện mô tả nhiệm vụ cứng | `app/app/dashboard/phong-ql-vt/*/page.tsx` | VERIFIED |
| Hồ sơ nghiệp vụ động | Có schema 5 lĩnh vực (`lib/nghiep-vu/schema.ts:419-470`); **0 bản ghi** trong `nghiep_vu_ban_ghi` | truy vấn | VERIFIED |
| Quản lý công việc | Dùng chung module `cong_viec`; QLVT có 2 việc (trạng thái MOI), 0 loại việc, 0 phân công lĩnh vực, 0 mẫu định kỳ | truy vấn | VERIFIED |
| Cơ sở pháp lý | Danh mục tĩnh `lib/phong/phap-ly-phong.ts:731-830` | tệp | PARTIAL, có sai (mục 4) |
| Quy trình thẩm định | 3 quy trình tĩnh: GPKD vận tải, đăng ký PTTNĐ, GCN cơ sở đăng kiểm (`lib/phong/tham-dinh-phong.ts:773-845`) | tệp | PARTIAL |
| Tham mưu, công việc mẫu | Tĩnh: `tham-muu-phong.ts:551-618`, `cong-viec-phong.ts:264-298` | tệp | PARTIAL, có sai |
| Mẫu biểu | 1 mẫu riêng "Văn bản chấp thuận / cấp phép vận tải" + bộ mẫu hành chính chung (`lib/phong/mau-bieu.ts:76-79`) | tệp | PARTIAL |
| Kho RAG | 8 văn bản vận tải đã nạp (Luật Đường bộ 35/2024, NĐ 158/2024 + phụ lục, NĐ 218/2026, TT 14/2025, TT 21/2026, TT 35/2026, TT 43/2026), phạm vi CONG_KHAI, `con_hieu_luc` | truy vấn | VERIFIED |
| Bảng chuyên ngành (doanh nghiệp vận tải, phương tiện, phù hiệu, tuyến, bến xe, cơ sở đào tạo, đăng kiểm, tập huấn) | **Không có** trong 141 model Prisma | `prisma/schema.prisma` | MISSING |
| `permit_vehicles`, `oversized_vehicle_permits` | Giấy phép lưu hành xe quá khổ quá tải (Phòng QLKCHT), 1 bản ghi; có thể tái dùng làm danh mục phương tiện | schema:2512-2597 | EXISTING (phòng khác) |
| LMS, ngân hàng câu hỏi, thi trắc nghiệm | Không có (grep `trac_nghiem`, `ngan_hang_cau_hoi`, `de_thi` chỉ khớp chatbot hỏi đáp) | grep | MISSING |
| Báo cáo định kỳ, chỉ tiêu, snapshot | Không có cho QLVT; chỉ có mẫu sinh việc định kỳ `phan_cong_dinh_ky` (chưa dùng) | schema:3305 | MISSING / tái dùng được |
| Lấy ý kiến, kiểm tra, vi phạm QLVT | Không có | grep | MISSING |
| GIS vận tải | Không có lớp vận tải; `htkt_doi_tuong` rỗng | truy vấn | MISSING |

Kết luận: QLVT hiện là **khung menu + nội dung tĩnh**, chưa có dữ liệu nghiệp vụ. Không có gì để "phá vỡ", nhưng nội dung tĩnh đang hiển thị cho người dùng có chỗ sai pháp lý (mục 4).

## 3. Ma trận thẩm quyền — QĐ 331/QĐ-SXD, mục 9 Phòng QLVT

Nguồn: `G:\My Drive\Tailieu_VBPL\QĐ 331.pdf`. **Lưu ý: bản trong kho để trống số và ngày ("Số: /QĐ-SXD", "ngày tháng 9 năm 2025")**, còn mã nguồn ghi "05/9/2025". Cần bản đã ký để chốt (NEED_VERIFICATION).

Chức năng: tham mưu Giám đốc Sở quản lý nhà nước về **vận tải, phương tiện và người điều khiển phương tiện đường bộ, đường thủy nội địa**.

| # | Nhiệm vụ theo QĐ 331 | Loại thẩm quyền | Trong hệ thống | Phân loại |
|---|---|---|---|---|
| 1 | Đăng ký phương tiện thủy nội địa (của địa phương hoặc được phân cấp) | Trực tiếp thực hiện | Quy trình tĩnh + schema, 0 dữ liệu | PARTIAL |
| 2 | Kiểm tra an toàn kỹ thuật, bảo vệ môi trường phương tiện đường bộ, thủy (theo phân cấp) | Trực tiếp, theo phân cấp | Gộp chung vào "đăng kiểm đường thủy" | PARTIAL, NEED_VERIFICATION phạm vi phân cấp |
| 3 | Thẩm định thiết kế sửa chữa, hoán cải phương tiện, thiết bị xếp dỡ, thi công chuyên dùng | Trực tiếp, theo phân cấp | Không có | MISSING |
| 4 | Tham mưu cấp, cấp lại, thu hồi GCN cơ sở đủ điều kiện đào tạo thuyền viên, người lái PTTNĐ | Tham mưu | Chỉ có một dòng tham mưu | MISSING |
| 5 | Quản lý đào tạo, sát hạch, cấp/đổi/thu hồi giấy phép, GCN, chứng chỉ **thuộc phạm vi quản lý** | Trực tiếp | Menu ghi "sát hạch GPLX" | PARTIAL + OUT_OF_AUTHORITY (xem 4.2) |
| 6 | Chủ trì chính sách phát triển vận tải hành khách công cộng | Chủ trì phối hợp | Khung tĩnh | PARTIAL |
| 7 | Quản lý hoạt động vận tải, dịch vụ hỗ trợ vận tải đường bộ, thủy nội địa, **đường sắt** | Trực tiếp | Chỉ có đường bộ; đường sắt không có | PARTIAL / MISSING (đường sắt) |
| 8 | Hướng dẫn, kiểm tra xây dựng và công bố bến xe, điểm đỗ taxi, điểm đón trả khách | Trực tiếp | Trang bến xe lại nằm ở QLKCHT (`phong-qlkcht/ben-xe-cang-ben`) | DUPLICATE, cần phân định (4.3) |
| 9 | Hợp tác quốc tế về vận tải theo phân công, ủy quyền của UBND tỉnh | Theo ủy quyền | Không có (NĐ 158 Đ28-Đ65: GP liên vận Việt–Lào–Campuchia, sát cửa khẩu Lao Bảo) | MISSING |
| 10 | Quản lý nhà nước về kiểm định xe cơ giới theo thẩm quyền | Trực tiếp | Quy trình tĩnh GCN cơ sở đăng kiểm | PARTIAL, NEED_VERIFICATION căn cứ NĐ 89/2026 |
| 11 | Theo dõi, chỉ đạo kinh tế tập thể, HTX GTVT | Theo dõi | Khung tĩnh | PARTIAL |
| 12 | Thường trực Ban chỉ đạo bảo đảm vận tải của Sở | Thường trực | Không có | MISSING |
| — | Phụ trách địa bàn 15 xã + đặc khu Cồn Cỏ (Cam Lộ … A Dơi) | Phân công địa bàn | Không có | MISSING |

Nhiệm vụ V11.0 nêu nhưng **không thuộc Phòng QLVT** theo QĐ 331:

| V11.0 | Thuộc về (QĐ 331) | Phân loại cho QLVT |
|---|---|---|
| §7.4 Hàng không (Cảng HK Đồng Hới, Quảng Trị) | Không có phòng nào được giao quản lý vận tải hàng không; QLKCHT chỉ ứng phó sự cố, tìm kiếm cứu nạn hàng không | OUT_OF_AUTHORITY, chỉ khai thác dữ liệu/phối hợp |
| §7.5 Hàng hải, cảng cạn, phá dỡ tàu biển | QLKCHT: trình UBND tỉnh về cơ sở phá dỡ tàu biển, đổi tên cảng cạn (QĐ 331 mục 4) | OUT_OF_AUTHORITY |
| §7.3 Nhà ga, đường ngang, hành lang an toàn đường sắt; ĐSTĐC | QLKCHT (QLNN tại nhà ga); dự án ĐSTĐC đã có module GPMB riêng | Chỉ phần "hoạt động vận tải đường sắt" thuộc QLVT |
| §17 Xử phạt VPHC | NĐ 218/2026 bãi bỏ cụm "Thanh tra đường bộ" ở Đ17 NĐ 158; thẩm quyền xử phạt của Sở sau sắp xếp thanh tra 2025 chưa rõ | NEED_VERIFICATION; không đưa "Quyết định xử phạt" làm sản phẩm của phòng |
| §8 Sát hạch, cấp GPLX cơ giới đường bộ | Bộ Công an (Luật TTATGT 36/2024) | OUT_OF_AUTHORITY (V11.0 cũng tự nêu) |

## 4. Sai lệch pháp lý đang hiển thị trong mã (Critic)

### 4.1. Dẫn sai điều, chương NĐ 158/2024/NĐ-CP — VERIFIED trên bản PDF trong kho
Cấu trúc thật của NĐ 158/2024: 5 chương (I Quy định chung · II Vận tải đường bộ trong nước · III [vận tải quốc tế] · IV Tổ chức thực hiện · V Điều khoản thi hành). Đ4 tuyến cố định, Đ5 xe buýt, Đ6 taxi, Đ7 hợp đồng, Đ8 hàng hóa, Đ12 tập huấn nghiệp vụ, Đ20–21 giấy phép kinh doanh, Đ23 phù hiệu, Đ24–27 vận tải nội bộ, Đ28 trở đi giấy phép vận tải quốc tế. Văn bản **không chứa** cụm "đào tạo lái xe".

| Vị trí | Mã đang ghi | Thực tế |
|---|---|---|
| `lib/phong/phap-ly-phong.ts:743-747` | "Chương II (Đ3–11)… III (Đ12–18) hàng hóa… IV (Đ19–24) nội bộ… V (Đ25–31) bến xe… VI (Đ32–37) đào tạo lái xe" | Sai: không có chương VI; Đ12 là tập huấn; Đ25–31 là vận tải nội bộ và GP quốc tế; Đ32–37 là GP liên vận ASEAN/GMS |
| `phap-ly-phong.ts:788` | "Đ32–37: điều kiện cơ sở đào tạo, sân tập, xe tập lái…" | Sai như trên. Đào tạo lái xe quy định tại **NĐ 94/2026/NĐ-CP** (ký 31/3/2026, hiệu lực 01/7/2026, bãi bỏ NĐ 160/2024; VERIFIED trên bản trong kho, phát hiện nhờ Codex). TT 14/2025/TT-BXD căn cứ NĐ 160 nên cần kiểm tra lại hiệu lực |
| `phap-ly-phong.ts:799-800` | "Đ9–11 taxi", "Đ25–31 bến xe khách" | Sai: taxi là Đ6; Đ9–10 là xe bốn bánh có gắn động cơ |
| `phap-ly-phong.ts:459` (phòng khác) | "Đ25–31: bến xe khách, bãi đỗ, trạm dừng nghỉ" | Sai như trên |

### 4.2. Nhầm thẩm quyền
- `sidebar-new.tsx:340`, `phong-ql-vt/page.tsx:8`, `schema.ts:431-433`: nhãn "Đào tạo, **sát hạch GPLX**", lựa chọn "Trung tâm sát hạch / Kỳ sát hạch". Sát hạch và cấp GPLX cơ giới đường bộ đã chuyển sang Bộ Công an → OUT_OF_AUTHORITY. Đề xuất đổi thành "Đào tạo lái xe, chứng chỉ thuyền viên". Phần sát hạch người lái phương tiện thủy vẫn giữ (INFERRED, cần đối chiếu).
- `cong-viec-phong.ts:273`, `tham-muu-phong.ts:562`: ghi Sở "cấp giấy chứng nhận an toàn kỹ thuật" phương tiện thủy. GCN do cơ sở đăng kiểm cấp (V11.0 §9 cũng nêu) → OUT_OF_AUTHORITY.
- `tham-muu-phong.ts:590`: "Quyết định xử phạt vi phạm kinh doanh vận tải" là sản phẩm của phòng → NEED_VERIFICATION (xem bảng mục 3).

### 4.3. Thiếu thay đổi pháp lý lớn — VERIFIED trên NĐ 218/2026/NĐ-CP (Công báo, ký 19/6/2026, hiệu lực 10/8/2026)
- **Đ4 NĐ 218 sửa Đ12 NĐ 158: từ 10/8/2026, Sở Xây dựng trực tiếp tổ chức tập huấn nghiệp vụ vận tải cho lái xe kinh doanh vận tải**: thông báo kế hoạch trước 30 ngày; doanh nghiệp đăng ký danh sách trước 20 ngày; Sở **ban hành quyết định tổ chức tập huấn**, kiểm tra 120 phút (đạt từ 5/10), có thể thi trắc nghiệm trên máy tính với ngân hàng câu hỏi, trộn đề, chấm tự động; Sở **cấp Giấy chứng nhận tập huấn** (giá trị 05 năm, mẫu Phụ lục VI); lưu hồ sơ (biên bản tổng kết, danh sách hoàn thành, bài kiểm tra, **quyết định công nhận kết quả**) 05 năm. Giấy chứng nhận do doanh nghiệp hoặc hiệp hội cấp trước 10/8/2026 vẫn dùng đến hết hạn.
  → Mã hiện tại không phản ánh nội dung này. Đây là căn cứ pháp lý trực tiếp cho §8 (LMS) và §15 (mẫu quyết định tổ chức tập huấn, công nhận kết quả) của V11.0.
- Đ7 khoản 10 NĐ 158 (cụm "Sở GTVT" đã được thay bằng "Sở Xây dựng" theo Đ38 khoản 3 NĐ 218): **ngày 01–05 hằng tháng** Sở thông báo bằng văn bản danh sách xe được cấp mới phù hiệu xe hợp đồng tháng trước đến UBND cấp xã và đăng công khai. Đây là nghĩa vụ báo cáo/thông báo định kỳ đầu tiên đã kiểm chứng cho Reporting Engine.
- Đ21 NĐ 158, **sửa bởi Đ8 NĐ 218/2026**: thời hạn cấp GPKD **04 ngày làm việc** kể từ khi nhận đủ hồ sơ (bản gốc NĐ 158 là 05 ngày; bản khảo sát đầu ngày 26/11 ghi nhầm 05 ngày, đã sửa). Từ 15/9/2026, tiếp nhận, trả kết quả và gửi quyết định thu hồi GPKD trực tuyến. Quy trình trong mã chỉ ghi "theo quy định" (`tham-dinh-phong.ts:793`).

### 4.4. Căn cứ trong mã chưa kiểm chứng được (NEED_VERIFICATION, không có bản gốc trong kho)
NĐ 89/2026 (cơ sở đăng kiểm), NĐ 123/2026 (chi tiết Luật GTĐTNĐ), TT 28/2026, TT 24/2026, TT 17/2026, TT 38/2025, QĐ 821/QĐ-BXD, NĐ 238/2026, "thu hồi GPKD trực tuyến từ 15/9/2026", thời hạn "02 ngày làm việc" đăng ký PTTNĐ (`tham-dinh-phong.ts:816`). Đã có trong kho nhưng chưa đối chiếu nội dung: TT 09/2025/TT-BXD, TT 30/2026/TT-BXD.
`876/QĐ-TTg` (`phap-ly-phong.ts:812`) ghi là "Chiến lược phát triển GTVT 2030-2045". INFERRED: số này là Chương trình chuyển đổi năng lượng xanh ngành GTVT (2022). Cần tra.
Các văn bản V11.0 nêu chưa có trong kho: TT 44/2019/TT-BGTVT, TT 80/2026/TT-BXD (V11.0 nói hiệu lực 01/01/2027), TT 36/2024/TT-BGTVT (Đ46, PL XIV–XVIII), NĐ 118/2025/NĐ-CP, NĐ 30/2020/NĐ-CP (đã có ở phòng khác).

## 5. Đánh giá V11.0 theo từng engine

| Engine V11.0 | Tái dùng được | Đánh giá | Ưu tiên đề xuất |
|---|---|---|---|
| Legal Intelligence | RAG `tai_lieu` + cờ hiệu lực, skill `ra-soat-vbpl` | Có nền. Thiếu metadata từng điều khoản và quan hệ sửa đổi/thay thế dạng bảng | P0, làm hẹp: sửa 4.1–4.3 trước |
| Authority Engine | `to_chuc`, `requireDeptAccess`, `isLeadership` | Ma trận ở mục 3 là bản đầu. Khoá chức năng theo thẩm quyền = chưa có | P0 (dữ liệu tĩnh có căn cứ) |
| Government Task | Module `cong_viec` + `phan_cong_dinh_ky` đầy đủ CSDL/API/UI | **Không xây mới**. Chỉ cần cấu hình loại việc, phân công lĩnh vực cho QLVT. AI đề xuất giao việc = PROPOSED, cần người xác nhận | P0, rẻ |
| Reporting + Indicator | `phan_cong_dinh_ky` sinh việc theo kỳ | Thiếu danh mục nghĩa vụ báo cáo đã kiểm chứng (mới có 1 nghĩa vụ, xem 4.3) | P0: lập registry trước, chưa làm engine |
| Document/Decision | `OfficeGeneratedDocument`, mẫu .docx `mau-bieu` | Có nền sinh Word. Thiếu mẫu QĐ tổ chức/công nhận kết quả tập huấn | P1, gắn với tập huấn |
| Training & Certificate (LMS) | Không có | **Căn cứ mạnh nhất** (NĐ 218/2026 Đ4). Đã có hiệu lực từ 10/8/2026 | **P0/P1, đề xuất làm đầu tiên** |
| Procedure (TTHC) | `tham-dinh-phong.ts` tĩnh | Phải lấy từ QĐ công bố TTHC của Bộ XD/UBND tỉnh (UNKNOWN số QĐ cho lĩnh vực vận tải) | P1 |
| Master data (DN, phương tiện, phù hiệu) | `permit_vehicles` (QLKCHT) | Nguồn chuẩn là CSDL cấp phép vận tải quốc gia (NĐ 218 có nhắc). Không nên nhập tay song song khi chưa rõ quyền khai thác API | P1, sau khi xác minh nguồn |
| Đăng kiểm | Quy trình tĩnh | Căn cứ chưa kiểm (4.4) | P1 |
| Kiểm tra, vi phạm | Model `Inspection*` (HTKT) | Thẩm quyền xử phạt chưa rõ | P1, chỉ ghi nhận kiểm tra |
| Thủy, sắt, hàng không, hàng hải, logistics | — | Hàng không/hàng hải ngoài thẩm quyền (mục 3) | P2, chỉ phần thuộc QLVT |
| GIS | MapLibre, `htkt_doi_tuong` | Chưa có lớp vận tải | P2 |
| 30 Skills, Javis OS, 10 agent, n8n | — | Chưa có đặc tả, chưa có hạ tầng; VPS 6GB | P3 / cần quyết định |

## 6. Phương án đề xuất (PROPOSED)

So sánh 3 hướng:
- **A. Làm đủ 21 tài liệu + khung 19 menu trước.** Nhanh có "hình", nhưng phần lớn tài liệu sẽ rỗng. Mở thêm menu (hàng không, hàng hải) ngoài thẩm quyền. Không khuyến nghị.
- **B. Dựng Master Data vận tải trước** (DN, xe, phù hiệu). Nguồn chuẩn nằm ở hệ thống quốc gia, nhập tay sẽ trùng và lệch. Chờ xác minh quyền khai thác.
- **C. (Khuyến nghị) Làm hẹp theo căn cứ đã kiểm chứng:**
  1. **Bước 0, sửa nội dung sai đang hiển thị** (cấp S/M, chỉ sửa tệp tĩnh, không đổi CSDL): mục 4.1, 4.2, bổ sung 4.3 vào `phap-ly-phong.ts`, `tham-dinh-phong.ts`, `tham-muu-phong.ts`, `cong-viec-phong.ts`, nhãn menu và schema. Qua `phan-bien-codex` 1 vòng (pháp lý = cấp M).
  2. **Bước 1, Tập huấn nghiệp vụ vận tải lái xe KDVT** theo Đ12 NĐ 158 (sửa bởi NĐ 218/2026): kế hoạch tập huấn → doanh nghiệp đăng ký danh sách → lớp → kiểm tra (giấy hoặc trắc nghiệm) → dự thảo QĐ công nhận kết quả → cấp GCN theo mẫu Phụ lục VI → lưu hồ sơ 05 năm. AI chỉ hỗ trợ soạn câu hỏi nháp; người duyệt ngân hàng câu hỏi, người ký GCN. Cấp L (CSDL mới, mẫu pháp lý): migration tay + rollback, thử trên bản sao, Codex 2 vòng.
  3. **Bước 2, Registry nghĩa vụ báo cáo và nhiệm vụ QLVT**: cấu hình `cong_viec_loai` và `phan_cong_dinh_ky` cho QLVT (không thêm bảng), bắt đầu bằng nghĩa vụ ngày 01–05 hằng tháng (Đ7 khoản 10) và các nghĩa vụ khác sau khi có TT 44/2019, TT 36/2024, TT 80/2026.
  4. Các bước sau (TTHC, đăng kiểm, master data, GIS) chỉ mở khi đã có văn bản gốc trong kho.

Tiêu chí nghiệm thu **Bước 0** (đề xuất):
- Mọi dẫn điều NĐ 158 trong 4 tệp `lib/phong/*` khớp bản PDF trong kho. Kiểm bằng script so tên điều.
- Không còn chữ "sát hạch GPLX" ở menu QLVT. Không còn "cấp giấy chứng nhận an toàn kỹ thuật" là sản phẩm của Sở.
- Thêm NĐ 218/2026 Đ4 (tập huấn), Đ7 khoản 10 (thông báo hằng tháng), thời hạn 04 ngày Đ21 (sửa bởi Đ8 NĐ 218).
- ESLint các tệp đã sửa; `npm test` PASS; Codex 1 vòng, tự kiểm chứng từng phát hiện.

Tiêu chí nghiệm thu **Bước 1** (đề xuất, chi tiết khi được duyệt):
- Không có đường nào để AI tự cấp GCN hoặc tự duyệt câu hỏi (kiểm bằng test quyền).
- Điểm đạt ≥ 5/10 tính bằng mã có test, không dùng LLM. Kiểm tra lại sau tối thiểu 05 ngày làm việc.
- GCN hiển thị đúng mẫu Phụ lục VI, thời hạn 05 năm. Hồ sơ lớp khoá sửa sau khi có quyết định công nhận.
- Migration có rollback, đã chạy trên bản sao CSDL.

## 7. Việc cần người dùng quyết định

1. Cung cấp V10.0/V10.1/V10.2, hoặc xác nhận bỏ qua phần kế thừa.
2. Bản QĐ 331 đã ký (số, ngày); xác nhận cách phân định bến xe giữa QLVT (công bố, kiểm tra) và QLKCHT (QLNN tại bến).
3. Đồng ý phương án C, và cho làm **Bước 0** (sửa nội dung tĩnh, MEDIUM) ngay.
4. Bước 1 (tập huấn): Sở đã tổ chức lớp nào từ 10/8/2026 chưa; có mẫu Phụ lục VI và mẫu QĐ đang dùng không; có cần cho doanh nghiệp đăng nhập để đăng ký học viên không (ảnh hưởng phân quyền, dữ liệu cá nhân của lái xe).
5. Có quyền khai thác API "CSDL cấp phép hoạt động vận tải" hoặc Cổng DVC hay không (quyết định hướng Master Data).
6. Bổ sung vào kho VBPL (NĐ 94/2026 đã có trong kho): TT 44/2019, TT 36/2024, TT 80/2026, NĐ 118/2025, NĐ 89/2026, QĐ công bố TTHC lĩnh vực vận tải.

## 8. Rủi ro

| Mức | Rủi ro | Xử lý |
|---|---|---|
| HIGH | Nội dung pháp lý sai đang hiển thị cho cán bộ (4.1, 4.2) có thể bị dẫn vào văn bản | Bước 0 |
| HIGH | Sở đã có nghĩa vụ tập huấn và cấp GCN từ 10/8/2026, hệ thống chưa hỗ trợ | Bước 1 |
| MEDIUM | Dữ liệu lái xe (CCCD, ngày sinh) trong tập huấn là dữ liệu cá nhân | Che CCCD theo quy tắc hiện hành, không làm khoá công khai |
| MEDIUM | Phạm vi V11.0 quá rộng cho VPS 6GB và nhóm nhỏ (V3.0, V6.0 từng gặp) | Làm từng bước, mỗi bước có nghiệm thu |
| LOW | Bản QĐ 331 trong kho chưa có số, ngày | Xin bản đã ký |

## 9. Kết quả Bước 0 (26/11/2026, chưa commit)

Đã sửa nội dung tĩnh ở 8 tệp: `app/lib/phong/{phap-ly-phong,tham-dinh-phong,tham-muu-phong,cong-viec-phong}.ts`, `app/lib/nghiep-vu/schema.ts`, `app/components/dashboard/sidebar-new.tsx`, `app/app/dashboard/phong-ql-vt/{page,dao-tao-sat-hach/page}.tsx`. Không đổi route, khoá lĩnh vực, khoá trường; không đổi CSDL. Lựa chọn `loai` của biểu mẫu đào tạo đổi giá trị: 0 bản ghi đang dùng (truy vấn chỉ đọc 26/11/2026).

- Dẫn điều NĐ 158/2024 và Luật Đường bộ 35/2024 theo tiêu đề điều của bản gốc; bỏ mọi số điều của Luật TTATGT (bản gốc chưa có trong kho).
- Bổ sung NĐ 218/2026 (Đ2, Đ4, Đ8, Đ38, Đ39 k5 điểm d) và NĐ 94/2026 (Đ11, Đ15, Đ18, Đ21, Đ26, Đ38, Đ41, Đ42).
- Nhãn "Đào tạo, sát hạch GPLX" → "Đào tạo lái xe, tập huấn, chứng chỉ"; bỏ "Sở cấp GCN an toàn kỹ thuật"; "Quyết định xử phạt" → "Biên bản kiểm tra; văn bản kiến nghị xử lý".

Bằng chứng: script đối chiếu tiêu đề điều và cụm từ với bản gốc (NĐ 158, NĐ 218, NĐ 94, Luật ĐB): tất cả PASS. Smoke nạp module dữ liệu: 19/19 PASS. ESLint 8 tệp: 0 lỗi. `npm test`: 359/359. Chưa xem trên trình duyệt (NOT_RUN): máy chủ dev làm cạn RAM trên VPS đang chạy production.

Codex 1 vòng (12 phát hiện, tự kiểm chứng từng điểm):

| # | Phát hiện | Mức | Kiểm chứng | Xử lý |
|---|---|---|---|---|
| 1 | NĐ 160/2024 đã bị NĐ 94/2026 bãi bỏ | HIGH | ĐÚNG: NĐ 94 Đ41 k2, bản trong kho | Thay toàn bộ căn cứ |
| 2 | "Từ 15/9/2026 tiếp nhận trực tuyến" bị hiểu là bắt buộc | HIGH | ĐÚNG một phần: trực tuyến chỉ áp cho hồ sơ nộp trực tuyến; còn phần "gửi quyết định thu hồi trực tuyến" Codex cho là thiếu chứng cứ, nhưng đã có trong NĐ 218 Đ8 k5, k6 | Sửa câu, giữ ý thu hồi |
| 3 | "Không do Sở cấp" GCN an toàn kỹ thuật quá rộng | HIGH | ĐÚNG: đơn vị đăng kiểm có thể thuộc Sở | Sửa: "do đơn vị đăng kiểm có thẩm quyền cấp; Phòng QLVT không cấp" |
| 4 | Thẩm quyền chứng chỉ thủy nội địa khẳng định quá mức | HIGH | ĐÚNG: QĐ 331 chỉ nói "thuộc phạm vi quản lý hoặc được phân cấp" | Sửa: "theo thẩm quyền được giao, phân cấp" |
| 5–6 | Thiếu mốc tính 05, 30, 20 ngày; "doanh nghiệp" hẹp hơn "đơn vị KDVT" | MEDIUM | ĐÚNG | Bổ sung mốc tính, dùng đúng chủ thể |
| 7 | Thông báo hằng tháng thiếu nơi nhận, nơi đăng | MEDIUM | ĐÚNG | Bổ sung UBND xã nơi đặt trụ sở, trang TTĐT của Sở |
| 8 | Chuyển tiếp GCN tập huấn thiếu chủ thể | MEDIUM | ĐÚNG | Liệt kê đủ theo NĐ 218 Đ39 k5 điểm d |
| 9 | 04 ngày chỉ cho cấp mới | MEDIUM | ĐÚNG | Ghi "cấp mới" |
| 10 | "Xử lý vi phạm cơ sở đào tạo" còn sót | MEDIUM | ĐÚNG | Sửa: kiểm tra, kiến nghị, xử lý theo thẩm quyền |
| 11 | Khẳng định Bộ Công an chưa có chứng cứ trích | MEDIUM | Đã có chứng cứ: NĐ 94 Đ26 (Phòng CSGT cấp giấy phép sát hạch), Đ38 k5 | Viết lại theo NĐ 94 |
| 12 | Hai câu phủ định về toàn văn NĐ 158 | LOW | Câu "không có đào tạo lái xe" đã quét toàn văn (PASS); câu về bến xe chưa quét hết | Bỏ câu bến xe; câu kia đổi thành "quy định tại NĐ 94/2026" |

Còn mở: số điều Luật TTATGT 36/2024, Luật GTĐTNĐ; NĐ 89/2026, NĐ 123/2026, TT 28/2026, TT 17/2026 và hiệu lực TT 14/2025; `876/QĐ-TTg`; danh mục hồ sơ GPKD trong quy trình chưa đối chiếu Đ20; bản QĐ 331 đã ký.
