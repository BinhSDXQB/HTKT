# DECISIONS

Mỗi quyết định: ngày · quyết định · lý do · nguồn. Chỉ ghi điều đã chốt; thêm mới ở cuối, không sửa lịch sử.
Các mục dưới đây trích từ bộ nhớ dự án (độ tin cậy: theo bộ nhớ, chưa kiểm lại từng mục).

| Ngày | Quyết định | Lý do | Nguồn |
|---|---|---|---|
| 2026 (tháng 9–10) | Không build trên VPS; GitHub Actions build, VPS tự kéo artifact | VPS 6GB RAM hay OOM | memory `github-actions-vps-auto-deploy` |
| 2026-09 | Khoá mềm tài khoản là hành động chính, không xoá cứng mặc định | An toàn dữ liệu, hoàn tác được | memory `quan-ly-tai-khoan-nguoi-dung-2026-09` |
| 2026-09 | Ban QLDA GT chuyển đơn vị: khoá đăng nhập, ẩn khỏi danh sách, KHÔNG xoá dữ liệu | Mẫu chuẩn cho đơn vị chuyển đi/giải thể | memory `khoa-dang-nhap-ban-qlda-gt` |
| 2026 | Trạng thái/tên đơn vị suy ra động từ FK `toChucId→to_chuc`, không lưu cờ tay | Tránh lệch dữ liệu | memory `nguyen-tac-trang-thai-dong` |
| 2026 | Luôn đưa Codex phản biện chéo trước khi chốt, nhưng phải kiểm chứng lại | Codex từng sai | memory `luon-dung-codex-phan-bien` |
| 2026-10 | Đổi nhà cung cấp AI qua `.env` (`lib/ai/cau-hinh.ts`); chatbot có chế độ không-AI | OpenAI từng hết credit | memory `ai-nha-cung-cap-va-che-do-khong-ai` |
| 2026-10-28 | Tích hợp master_prompt_v2 có chọn lọc: lấy máy trạng thái, hợp đồng bàn giao (schema + validator thật), ma trận phê duyệt 4 mức, cổng phát hành, 3 skill mới. KHÔNG lấy n8n/Qdrant/FastAPI/DB Task/staging riêng | Quá cỡ cho một dự án; đã có pgvector; VPS 6GB; chi tiết ở `ARCHITECTURE.md` | `C:\Troly\master_prompt_v2` |
| 2026-10-28 | Validator handoff tự viết (không thêm ajv vào dependencies) | ajv 8 chỉ có gián tiếp; thêm dependency đổi `package-lock` và kéo `npm install` trên VPS; đã đối chiếu 16 ca với ajv 8 — khớp | báo cáo phiên 28/10/2026 |
| 2026-10-28 | Xây lớp quy tắc AI tối thiểu (CLAUDE.md gốc, docs/ai), KHÔNG dựng framework đa-agent riêng | Dùng năng lực có thật của môi trường; giảm rủi ro | báo cáo đánh giá 28/10/2026 |
| 2026-11-11 | Tiến độ thẩm định khu TĐC/nghĩa trang đường sắt tốc độ cao lấy theo bảng QuanLyTienDo (Google Sheet "Tổng hợp thẩm định các Đường sắt TĐC 20261110"), quy đổi theo tình trạng THẬT: phê duyệt→Hoàn thành, đã thẩm định chờ UBND→Chờ duyệt, đang thẩm định→Đang làm, trả hồ sơ→Tạm dừng, chưa nộp→Mới. Bỏ chỉ đạo 04/11 "khớp tên là Hoàn thành" (script 31/10 không chạy). Gán đủ 77 khu về đúng 3 phòng chủ trì; khu tách từ việc cấp xã là việc con | Người dùng duyệt 11/11/2026: kiểm cả dòng ẩn để các phòng khác nắm | `app/prisma/import-dsct-qltd-111126.mjs` |
| 2026-11-16 | ĐỀ XUẤT (chưa duyệt): cột `version` của 3 bảng đồng bộ tablet do trigger `BEFORE UPDATE` của CSDL tăng, không do mã ứng dụng; `INSERT` giữ giá trị được gửi | 16 lời gọi Prisma + 4 script SQL thô ghi vào 3 bảng: tăng ở mã thì mỗi chỗ quên là một lỗ hổng âm thầm. Giữ `version` khi `INSERT` để khôi phục chỉ-dữ-liệu không làm mất số phiên bản | `docs/database/E3_VERSION_DUONG_GHI.md`, nháp 054 |
| 2026-11-16 | ĐỀ XUẤT (chưa duyệt): mã thao tác tablet duy nhất theo TỪNG thiết bị `(thiet_bi_id, ma_thao_tac)`, khoá chính do máy chủ cấp; registry trường động chỉ cho sửa tại chỗ nhãn / thứ tự, mọi thay đổi khác phải thêm phiên bản | Hai tablet sinh trùng mã không được trả nhầm kết quả của nhau; đổi lựa chọn hay quy tắc kiểm tra mà giữ số phiên bản làm dữ liệu cũ mất nghĩa | `docs/database/MIGRATION_TEST_REPORT.md`, nháp 056, 057 |
