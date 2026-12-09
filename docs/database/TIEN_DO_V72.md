# TIEN_DO_V72 — Tiến độ và quy tắc tự chạy kế hoạch CSDL V7.2

Tệp này là điểm vào cho mọi phiên làm tiếp (kể cả phiên tự bật theo lịch, không có trí nhớ của phiên trước). Đọc hết tệp này trước khi làm gì. Cập nhật tệp sau mỗi bước.

Kế hoạch gốc: `SCHEMA_EVOLUTION_PLAN.md` (các bước E0–E10). Quy tắc ánh xạ: `DATA_MAPPING_RULES.md`. Số liệu: `DATA_INTEGRITY_REPORT.md`, `DOI_SOAT_E0_2026-11-13.md`. Kết quả thử: `MIGRATION_TEST_REPORT.md`.

## Quy tắc tự chạy

Người dùng yêu cầu ngày 13/11/2026: tự làm theo kế hoạch, hết hạn mức thì dừng, đến giờ tự bật lại làm tiếp. Yêu cầu này KHÔNG thay ma trận phê duyệt trong `~/.claude/CLAUDE.md` (mức HIGH/CRITICAL hỏi riêng từng hành động).

ĐƯỢC tự làm, không hỏi:

- Đọc mã, đọc CSDL thật trong giao dịch `READ ONLY`.
- Soạn tài liệu và bản nháp migration trong `docs/database/nhap/` (tên `NNN_*.NHAP.sql`).
- Chạy thử trên bản sao `ql_htkt_thu051` (đã được duyệt tạo để thử; đã khử thông tin nhạy cảm). Mọi lệnh ghi phải đi qua hàm kiểm `current_database() = 'ql_htkt_thu051'`.
- Phản biện Codex cho việc cấp M/L (tối đa 2 vòng), tự kiểm chứng từng phát hiện. Codex hết hạn mức thì ghi lại và làm việc khác; không dùng `OPENAI_API_KEY` của dự án.
- `npm test` trong `app/`, ESLint tệp lẻ, smoke script.
- Commit CỤC BỘ trên nhánh `ai-content-m1` các tệp trong `docs/database/` và `docs/ai/`, thông điệp nêu lý do.

KHÔNG được tự làm; ghi vào mục "Chờ người dùng duyệt" rồi chuyển sang việc khác:

- Ghi bất kỳ thứ gì vào CSDL thật `ql_htkt` (migration, UPDATE, INSERT, DELETE).
- Đặt tệp vào `app/prisma/migrations_manual/` (thư mục này được tác vụ triển khai tự áp).
- `git push` dưới mọi hình thức, mở PR, đụng nhánh `main`.
- Xoá CSDL, xoá bảng, xoá tệp sao lưu, xoá bản sao thử.
- Sửa mã ứng dụng trong `app/` (ngoài bản nháp), sửa `schema.prisma`, chạy `prisma generate`, `tsc --noEmit`, `npm run build`.
- Restart PM2, IIS, PostgreSQL; sửa tác vụ lịch; đụng `.env`.
- Tạo CSDL mới ngoài bản sao đã có.

Dừng ngay và ghi lại nếu: bản sao `ql_htkt_thu051` không còn; `git status` có thay đổi lạ không do việc này tạo ra; health `http://localhost:3001/api/health` khác 200; RAM trống dưới 1 GB.

Không ghi CCCD, lương, họ tên cán bộ vào bất kỳ tệp nào trong repo. Nhận diện cán bộ bằng 8 ký tự cuối của `can_bo.id`.

## Đã xong

| Bước | Nội dung | Ngày | Bằng chứng |
|---|---|---|---|
| Khảo sát | 9 tài liệu trong `docs/database/` | 13/11/2026 | commit trên `ai-content-m1` |
| E0 | Báo cáo đối soát theo từng bản ghi | 13/11/2026 | `DOI_SOAT_E0_2026-11-13.md` |
| E4 | Mig 051 đồng bộ `phan_cong` theo `can_bo`: đã thử trên bản sao và ĐÃ ÁP vào CSDL thật (người dùng duyệt) | 13/11/2026 | `MIGRATION_TEST_REPORT.md` |
| E1 | Mig 052 index cho 4 khoá ngoại: ĐÃ ÁP vào CSDL thật (người dùng duyệt). Tệp đã chuyển sang `app/prisma/migrations_manual/052_*.sql` | 13/11/2026 | `MIGRATION_TEST_REPORT.md` |
| E3, E7, E8, E9 (chỉ phần nháp) | Nháp 054–057 đã thử trên bản sao và qua Codex; CHƯA áp vào CSDL thật | 16/11/2026 | `MIGRATION_TEST_REPORT.md`, `E3_VERSION_DUONG_GHI.md` |

## Việc tiếp theo (làm theo thứ tự; mỗi phiên làm được bao nhiêu thì làm)

**HẾT VIỆC TỰ LÀM ĐƯỢC** (ghi 16/11/2026). Cả bảng dưới đã "xong" hoặc "chờ duyệt". Phiên tự chạy sau: không làm gì, chỉ báo một dòng. Muốn làm tiếp thì người dùng duyệt một việc trong mục "Chờ người dùng duyệt" hoặc thêm việc mới vào bảng và xoá dòng này.

| # | Việc | Trạng thái |
|---|---|---|
| 1 | Sửa 3 tài liệu còn lệch sau E0: `SCHEMA_EVOLUTION_PLAN.md` (rủi ro trigger đã gỡ), `DATA_MAPPING_RULES.md` M5 (toạ độ trống), `DATA_SYNC_DESIGN.md` (trigger đã đọc) | xong 13/11/2026 |
| 2 | E1: nháp migration index cho 4 khoá ngoại thiếu index + rollback; thử trên bản sao | xong 13/11/2026: `nhap/052_*.NHAP.sql`, thử đạt (áp, áp lại, hoàn tác) |
| 3 | E2: nháp migration bảng `doi_soat_hang_doi` + rollback; thử trên bản sao | xong 13/11/2026: `nhap/053_*.NHAP.sql`, thử đạt 24 tình huống |
| 4 | Codex rà E1 + E2 (gộp một lượt), sửa theo phát hiện đã kiểm chứng, thử lại | xong 13/11/2026: 12 phát hiện, viết lại v2, thử đạt 37/37; chi tiết ở `MIGRATION_TEST_REPORT.md`. Áp vào CSDL thật: chờ duyệt |
| 5 | E6 chuẩn bị | xong 13/11/2026: mã đã có sẵn `napTuBieuMau` nên KHÔNG viết script nạp mới; việc còn lại là làm sạch dữ liệu và bấm nạp theo xã, xem mục E6 trong `SCHEMA_EVOLUTION_PLAN.md`. Chờ người dùng |
| 6 | E3: nháp cột `version` cho `htkt_doi_tuong`, `nghiep_vu_ban_ghi`, `cong_viec` + danh sách mọi đường ghi trong mã phải sửa (chỉ liệt kê, không sửa mã) | xong 16/11/2026: `nhap/054_*.NHAP.sql` (v2, hoàn tác v3), Codex 2 vòng, thử đạt 43/43; 20 đường ghi liệt kê ở `E3_VERSION_DUONG_GHI.md`. Áp vào CSDL thật và sửa mã: chờ duyệt |
| 7 | E7 chuẩn bị: nháp đưa 36 dự án GPMB vào `projects` theo M4; thử trên bản sao | xong 16/11/2026: `nhap/055_*.NHAP.sql` (v2), Codex 1 vòng, thử đạt 24/24. Chờ duyệt, kèm 2 điều kiện (quyết định nguồn chủ; sửa `import-duong-sat.mjs`) |
| 8 | E8: nháp bảng registry trường động + rollback; thử trên bản sao | xong 16/11/2026: `nhap/056_*.NHAP.sql` (v2), Codex 1 vòng, thử đạt 47/47. Chờ duyệt |
| 9 | E9: nháp bảng `thiet_bi`, `dong_bo_thao_tac` + rollback; thử trên bản sao | xong 16/11/2026: `nhap/057_*.NHAP.sql` (v2), Codex 1 vòng, thử đạt 68/68. Chờ duyệt; phụ thuộc 053 và 054 |
| 10 | Cập nhật `MIGRATION_TEST_REPORT.md`, `docs/ai/TASKS.md`, `docs/ai/DECISIONS.md`; commit cục bộ | xong 16/11/2026 cho việc 6–9 |

Khi cả bảng trên đã "xong" hoặc "chờ duyệt": ghi một dòng "HẾT VIỆC TỰ LÀM ĐƯỢC" ở đầu mục này và không làm gì thêm.

## Chờ người dùng duyệt

| Việc | Mức | Ghi chú |
|---|---|---|
| Áp migration 053 (bảng `doi_soat_hang_doi`) vào CSDL thật | HIGH | nháp v2 đã thử trên bản sao; khi duyệt: sao lưu, chuyển tệp vào `migrations_manual` bỏ đuôi `.NHAP`, áp bằng `apply-migration.mjs`, ghi sổ. Chưa có mã nào dùng nên có thể chờ đến khi làm E7/E9 |
| Codex rà 053 v3 (1 vòng) trước khi áp vào CSDL thật | MEDIUM | 17/11/2026 đã sửa nháp thành v3 (ngoại lệ "khoá ngoại tự về NULL" trên dòng đã xử lý chỉ nhận khi bản ghi cha đã mất thật, cùng cách với 056, 057) và thử trên bản sao ĐẠT 37/37 (người dùng duyệt chạy). Phần sửa v3 chưa qua Codex |
| Áp migration 054 (cột `version` + trigger tự tăng) vào CSDL thật | HIGH | nháp v2 đã thử; khoá ACCESS EXCLUSIVE 3 bảng trong chốc lát, nên áp ngoài giờ. Mã hiện tại chạy tiếp được (Prisma không đọc cột lạ): INFERRED, chưa thử với ứng dụng thật |
| Sau 054: sửa `schema.prisma` (3 model thêm `version`), `prisma generate`, sửa 9 đường ghi cần kiểm xung đột | HIGH | danh sách và cách sửa ở `E3_VERSION_DUONG_GHI.md`; chỉ cần khi bắt đầu làm tablet |
| Quyết định cho E7 rồi áp 055: (1) `projects` là nguồn chủ dự án; (2) chấp nhận 3 giá trị gán `GIAO_THONG` / `KHAC` / `CHUAN_BI` cho 36 dự án GPMB (thống kê theo trạng thái sẽ đếm 36 dự án là "chuẩn bị"); (3) 36 dự án sẽ hiện ở trang Dự án và báo cáo xuất | HIGH | ghi dữ liệu thật; không chép tiền và địa bàn |
| Sửa `app/prisma/import-duong-sat.mjs` để giữ `projectId` theo mã dự án (hoặc cấm chạy lại) TRƯỚC khi áp 055 | MEDIUM | script hiện xoá sạch rồi chèn lại không có `projectId`: chạy lại sau 055 là mất 36 liên kết |
| Áp migration 056 (bảng `truong_dinh_nghia`) vào CSDL thật | HIGH | bảng mới, rỗng, chưa mã nào dùng; có thể chờ đến khi cần. Việc nạp định nghĩa từ `app/lib/nghiep-vu/schema.ts` vào bảng: chưa soạn |
| Áp migration 057 (bảng `thiet_bi`, `dong_bo_thao_tac`) vào CSDL thật | HIGH | chỉ sau 053 và 054. Nên chờ chốt 4 câu hỏi mở của `DATA_SYNC_DESIGN.md` (xác thực thiết bị, hạn ngoại tuyến) vì sẽ phải thêm cột |
| Quyết định thiết kế đồng bộ: cách đánh mốc kéo (mốc `updated_at` có thể sót bản ghi); bảng con của công việc đồng bộ thế nào | — | xem mục Rủi ro của `DATA_SYNC_DESIGN.md` |
| Sửa 2 script nhập của Trung tâm Bảo trì (`import-tuyen-duong-bao-tri.cjs`, `import-trung-tam-tai-san.mjs`) sang cập nhật tại chỗ / xoá mềm trước khi bật đồng bộ | MEDIUM | hiện xoá cứng cả nhóm rồi chèn lại |
| Thử ứng dụng thật trên bản sao sau 054 / 055 (Prisma ghi 3 bảng; trang Dự án) | HIGH | cần chạy ứng dụng trỏ vào bản sao |
| E6: làm sạch dữ liệu báo cáo rồi bấm "Nạp từ biểu mẫu" theo xã | — | việc của cán bộ phụ trách xã; xem mục E6 trong `SCHEMA_EVOLUTION_PLAN.md` |
| Thử `napTuBieuMau` trên bản sao | HIGH | cần chạy ứng dụng trỏ vào bản sao |
| `git push --force-with-lease origin ai-content-m1` | CRITICAL | Remote đang ở commit cũ `8b4d391` còn họ tên cán bộ trong báo cáo E0; bản cục bộ đã gỡ |
| Mở PR `ai-content-m1` → `ra-soat-csdl-chatbot-phap-ly` | — | cần `gh auth login`; PR gồm 41+ commit |
| Xoá bản sao `ql_htkt_thu051` | CRITICAL | đang dùng để thử; xoá khi xong toàn bộ kế hoạch |
| 18 cán bộ thiếu chức danh; 3 trường hợp lệch đơn vị hồ sơ / tài khoản | — | chờ Văn phòng Sở; danh sách ở `DOI_SOAT_E0_2026-11-13.md` M1.1, M1.3 |
| Quyết định: nguồn chủ dự án (đề xuất `projects`); số phận 15 bảng mạng lưới rỗng; nguồn chủ nhà thầu; tablet PWA hay ứng dụng riêng | — | xem `DATA_MAPPING_RULES.md`, `DATA_SYNC_DESIGN.md` |

## Nhật ký phiên

| Thời điểm | Phiên | Đã làm | Dừng vì |
|---|---|---|---|
| 13/11/2026 | phiên gốc | khảo sát, E0, E4, lập tệp này | — |
| 13/11/2026 tối | phiên gốc | việc 1–5: sửa 3 tài liệu; nháp + thử 052, 053 (Codex 1 vòng, v2 đạt 37/37); E6 chuyển sang tái sử dụng `napTuBieuMau` | hết phần việc của lượt; việc 6–9 để phiên sau |
| 16/11/2026 21:2x–22:xx | phiên tự chạy theo lịch | điều kiện dừng đều đạt (git sạch, bản sao còn, health 200, RAM trống 2,2 GB). Việc 6–10: soạn nháp 054, 055, 056, 057 kèm hoàn tác; thử trên bản sao; Codex 2 lượt (11 + 15 phát hiện, tự kiểm từng cái: 23 đúng, 3 sai); sửa và thử lại đạt 43/43, 24/24, 47/47, 68/68; lập `E3_VERSION_DUONG_GHI.md`; cập nhật báo cáo thử, thiết kế đồng bộ, `docs/ai`. Không ghi gì vào CSDL thật, không sửa mã trong `app/`, không push | hết việc tự làm được; phần còn lại chờ duyệt |
| 17/11/2026 | phiên có người dùng ("tiếp tục") | điều kiện dừng đều đạt (git sạch, health 200, RAM trống 2,3 GB). Sửa nháp 053 thành v3; người dùng duyệt chạy thử trên bản sao: hoàn tác 057 → hoàn tác 053 → áp 053 v3 → tình huống trong một giao dịch rồi ROLLBACK → áp lại 057; ĐẠT 37/37 (lần chạy đầu dừng giữa chừng do bộ thử nhân bản địa bàn đụng ràng buộc `ex_au_dai_dth`, lỗi của bộ thử, đã sửa và chạy lại). Không ghi gì vào CSDL thật | xong phần việc |
| 17/11/2026 (phiên tự chạy theo lịch) | phiên tự chạy | mục "Việc tiếp theo" ghi HẾT VIỆC TỰ LÀM ĐƯỢC; git sạch. Không làm gì thêm, không kiểm thêm health/RAM | hết việc tự làm được |
| 18/11/2026 (phiên tự chạy theo lịch) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. Ghi nhận: cây làm việc có thay đổi chưa commit trong `app/` (đánh giá cuối năm, biểu mẫu), `docs/ai/TASKS.md`, `docs/database/nhap/058_*` — của việc khác, không phải V7.2; phiên này không đụng tới | hết việc tự làm được |
| 19/11/2026 (phiên tự chạy theo lịch) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. Ghi nhận: cây làm việc có `app/app/dashboard/ho-so-ca-nhan/page.tsx` đã sửa chưa commit — của việc khác, phiên này không đụng tới | hết việc tự làm được |
| 20/11/2026 (phiên tự chạy theo lịch) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. Ghi nhận: cây làm việc có thay đổi chưa commit trong `app/` (mẫu gốc, form thông minh, hồ sơ BCNCKT, sidebar) và `docs/ai/` (DECISIONS, LESSONS_LEARNED, TASKS) — của việc khác, phiên này không đụng tới | hết việc tự làm được |
| 21/11/2026 (phiên tự chạy theo lịch) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC; git sạch. Không làm gì thêm, không kiểm health/RAM/bản sao | hết việc tự làm được |
| 22/11/2026 (phiên tự chạy theo lịch) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC; git sạch. Không làm gì thêm, không kiểm health/RAM/bản sao | hết việc tự làm được |
| 23/11/2026 (phiên tự chạy theo lịch) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC; git sạch. Không làm gì thêm, không kiểm health/RAM/bản sao | hết việc tự làm được |
| 24/11/2026 (phiên tự chạy theo lịch) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC; git sạch. Không làm gì thêm, không kiểm health/RAM/bản sao | hết việc tự làm được |
| 24/11/2026 (phiên tự chạy theo lịch, lần 2) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC; git sạch. Không làm gì thêm, không kiểm health/RAM/bản sao | hết việc tự làm được |
| 25/11/2026 (phiên tự chạy theo lịch) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC; git sạch. Không làm gì thêm, không kiểm health/RAM/bản sao | hết việc tự làm được |
| 25/11/2026 (phiên tự chạy theo lịch, lần 2) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC; git sạch. Không làm gì thêm, không kiểm health/RAM/bản sao | hết việc tự làm được |
| 25/11/2026 (phiên tự chạy theo lịch, lần 3) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC; git sạch. Không làm gì thêm, không kiểm health/RAM/bản sao | hết việc tự làm được |
| 25/11/2026 (phiên tự chạy theo lịch, lần 4) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. Ghi nhận: cây làm việc có thay đổi chưa commit trong `app/` (dashboard, bản đồ GIS, `lib/gis/hanh-lang*`) và `docs/ai/` (LESSONS_LEARNED, TASKS) — của việc khác, phiên này không đụng tới | hết việc tự làm được |
| 25/11/2026 (phiên tự chạy theo lịch, lần 5) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. Thay đổi chưa commit trong `app/` và `docs/ai/` giống lần 4 — của việc khác, không đụng tới | hết việc tự làm được |
| 25/11/2026 (phiên tự chạy theo lịch, lần 6) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. Thay đổi chưa commit trong `app/` và `docs/ai/` giống lần 4 — của việc khác, không đụng tới | hết việc tự làm được |
| 25/11/2026 (phiên tự chạy theo lịch, lần 7) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. Thay đổi chưa commit trong `app/` và `docs/ai/` giống lần 4 — của việc khác, không đụng tới | hết việc tự làm được |
| 25/11/2026 (phiên tự chạy theo lịch, lần 8) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. Thay đổi chưa commit trong `app/` và `docs/ai/` giống lần 4 — của việc khác, không đụng tới | hết việc tự làm được |
| 26/11/2026 (phiên tự chạy theo lịch) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. Thay đổi chưa commit trong `app/` và `docs/ai/` giống lần 4 — của việc khác, không đụng tới | hết việc tự làm được |
| 26/11/2026 (phiên tự chạy theo lịch, lần 2) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. Thay đổi chưa commit trong `app/` và `docs/ai/` giống lần 4 — của việc khác, không đụng tới | hết việc tự làm được |
| 26/11/2026 (phiên tự chạy theo lịch, lần 3) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. Thay đổi chưa commit trong `app/` và `docs/ai/` giống lần 4 — của việc khác, không đụng tới | hết việc tự làm được |
| 26/11/2026 (phiên tự chạy theo lịch, lần 4) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. Thay đổi chưa commit trong `app/` và `docs/ai/` giống lần 4 ngày 25/11 — của việc khác, không đụng tới | hết việc tự làm được |
| 26/11/2026 (phiên tự chạy theo lịch, lần 5) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. Thay đổi chưa commit trong `app/` và `docs/ai/` giống lần 4 ngày 25/11 — của việc khác, không đụng tới | hết việc tự làm được |
| 26/11/2026 (phiên tự chạy theo lịch, lần 6) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. Thay đổi chưa commit trong `app/` và `docs/ai/` giống lần 4 ngày 25/11 — của việc khác, không đụng tới | hết việc tự làm được |
| 26/11/2026 (phiên tự chạy theo lịch, lần 7) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. Ghi nhận: cây làm việc có ~50 tệp `app/` sửa chưa commit (API trả 401, `lib/api-dieu-huong*` mới, BIM, office…) và `docs/ai/TASKS.md` — của việc khác (commit AI-10), không đụng tới | hết việc tự làm được |
| 27/11/2026 (phiên tự chạy theo lịch) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. Ghi nhận: cây làm việc có `docs/ai/LESSONS_LEARNED.md`, `docs/ai/TASKS.md` sửa chưa commit — của việc khác, không đụng tới | hết việc tự làm được |
| 27/11/2026 (phiên tự chạy theo lịch, lần 2) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. `docs/ai/LESSONS_LEARNED.md`, `docs/ai/TASKS.md` vẫn sửa chưa commit — của việc khác, không đụng tới | hết việc tự làm được |
| 27/11/2026 (phiên tự chạy theo lịch, lần 3) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. `docs/ai/LESSONS_LEARNED.md`, `docs/ai/TASKS.md` vẫn sửa chưa commit — của việc khác, không đụng tới | hết việc tự làm được |
| 27/11/2026 (phiên tự chạy theo lịch, lần 4) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. `docs/ai/LESSONS_LEARNED.md`, `docs/ai/TASKS.md` vẫn sửa chưa commit — của việc khác, không đụng tới | hết việc tự làm được |
| 01/12/2026 (phiên tự chạy theo lịch) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. `docs/ai/LESSONS_LEARNED.md`, `docs/ai/TASKS.md` vẫn sửa chưa commit — của việc khác, không đụng tới | hết việc tự làm được |
| 01/12/2026 (phiên tự chạy theo lịch, lần 2) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. Ghi nhận: cây làm việc có `docs/ai/` (DECISIONS, LESSONS_LEARNED, TASKS) sửa chưa commit và tệp mới chưa theo dõi `app/lib/qlvt/`, `docs/database/nhap/060_tap_huan_lai_xe*.NHAP.sql`, `docs/qlvt/` — của việc khác (VT-02 tập huấn lái xe), không đụng tới | hết việc tự làm được |
| 01/12/2026 (phiên tự chạy theo lịch, lần 3) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. Ghi nhận: `docs/ai/TASKS.md` sửa chưa commit và tệp mới chưa theo dõi `docs/qlvt/QLVT_DOI_CHIEU_V14.md` — của việc khác (QLVT), không đụng tới | hết việc tự làm được |
| 01/12/2026 (phiên tự chạy theo lịch, lần 4) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. Ghi nhận: `docs/ai/` (LESSONS_LEARNED, TASKS), `docs/database/nhap/060_tap_huan_lai_xe*.NHAP.sql`, `docs/qlvt/QLVT_BUOC1_TAP_HUAN_THIET_KE.md` sửa chưa commit và tệp mới `docs/qlvt/DANH_MUC_THUAT_TOAN.md` — của việc khác (VT-02/QLVT), không đụng tới | hết việc tự làm được |
| 01/12/2026 (phiên tự chạy theo lịch, lần 5) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. Ghi nhận: `docs/ai/` (LESSONS_LEARNED, TASKS) và `docs/qlvt/` (DANH_MUC_THUAT_TOAN, QLVT_BUOC1_TAP_HUAN_THIET_KE, QLVT_DOI_CHIEU_V14, QLVT_KHAO_SAT_V11) sửa chưa commit — của việc khác (QLVT), không đụng tới | hết việc tự làm được |
| 02/12/2026 (phiên tự chạy theo lịch) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. Ghi nhận: `docs/ai/` (LESSONS_LEARNED, TASKS) sửa chưa commit và tệp mới `docs/qlvt/QLVT_BAO_CAO_TU_DONG_THIET_KE.md` — của việc khác (QLVT), không đụng tới | hết việc tự làm được |
| 02/12/2026 (phiên tự chạy theo lịch, lần 2) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. `docs/ai/` (LESSONS_LEARNED, TASKS) và `docs/qlvt/QLVT_BAO_CAO_TU_DONG_THIET_KE.md` vẫn chưa commit — của việc khác (QLVT), không đụng tới | hết việc tự làm được |
| 02/12/2026 (phiên tự chạy theo lịch, lần 3) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. Ghi nhận: `app/` (sidebar-new.tsx, next.config.ts sửa; mới `app/api/qlvt/`, `components/qlvt/`, `lib/qlvt/dong-bo*`, trang `so-lieu-qlvt`), `docs/ai/` (DECISIONS, LESSONS_LEARNED, TASKS), `docs/database/nhap/061_qlvt_dong_bo*.NHAP.sql`, `docs/qlvt/QLVT_BAO_CAO_TU_DONG_THIET_KE.md` chưa commit — của việc khác (QLVT đồng bộ), không đụng tới | hết việc tự làm được |
| 02/12/2026 (phiên tự chạy theo lịch, lần 4) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. Ghi nhận: `docs/ai/` (LESSONS_LEARNED, TASKS) và `docs/qlvt/QLVT_BAO_CAO_TU_DONG_THIET_KE.md` sửa chưa commit — của việc khác (QLVT), không đụng tới | hết việc tự làm được |
| 02/12/2026 (phiên tự chạy theo lịch, lần 5) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC; git sạch. Không làm gì thêm, không kiểm health/RAM/bản sao | hết việc tự làm được |
| 02/12/2026 (phiên tự chạy theo lịch, lần 6) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC; git sạch. Không làm gì thêm, không kiểm health/RAM/bản sao | hết việc tự làm được |
| 02/12/2026 (phiên tự chạy theo lịch, lần 7) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. Ghi nhận: `docs/ai/TASKS.md` sửa chưa commit và tệp mới `docs/qlvt/NGHIEN_CUU_THONG_KE_DON_VI_PHUONG_TIEN_QLVT.md` — của việc khác (QLVT), không đụng tới | hết việc tự làm được |
| 02/12/2026 (phiên tự chạy theo lịch, lần 8) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. `docs/ai/TASKS.md` và `docs/qlvt/NGHIEN_CUU_THONG_KE_DON_VI_PHUONG_TIEN_QLVT.md` vẫn chưa commit — của việc khác (QLVT), không đụng tới | hết việc tự làm được |
| 03/12/2026 (phiên tự chạy theo lịch) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. Ghi nhận: `app/` (trang `so-lieu-qlvt`, `lib/qlvt/dong-bo*`, `tien-ich.ts`; mới `api/qlvt/tong-hop/`, `so-lieu-qlvt/tong-hop/`, `lib/qlvt/tong-hop-*`), `docs/ai/` (DECISIONS, LESSONS_LEARNED, TASKS), `tools/qlvt-tien-ich/`, `docs/qlvt/NGHIEN_CUU_*` chưa commit — của việc khác (QLVT tổng hợp), không đụng tới | hết việc tự làm được |
| 03/12/2026 (phiên tự chạy theo lịch, lần 2) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. Thay đổi chưa commit trong `app/`, `docs/ai/`, `tools/qlvt-tien-ich/`, `docs/qlvt/` giống phiên trước — của việc khác (QLVT tổng hợp), không đụng tới | hết việc tự làm được |
| 03/12/2026 (phiên tự chạy theo lịch, lần 3) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. Thay đổi chưa commit trong `app/`, `docs/ai/`, `tools/qlvt-tien-ich/`, `docs/qlvt/` giống phiên trước — của việc khác (QLVT tổng hợp), không đụng tới | hết việc tự làm được |
| 03/12/2026 (phiên tự chạy theo lịch, lần 4) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. Thay đổi chưa commit trong `app/`, `docs/ai/`, `tools/qlvt-tien-ich/`, `docs/qlvt/` giống phiên trước — của việc khác (QLVT tổng hợp), không đụng tới | hết việc tự làm được |
| 03/12/2026 (phiên tự chạy theo lịch, lần 5) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. Ghi nhận: `docs/ai/DECISIONS.md`, `docs/ai/TASKS.md` sửa chưa commit — của việc khác (sau commit VT-06), không đụng tới | hết việc tự làm được |
| 03/12/2026 (phiên tự chạy theo lịch, lần 6) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. `docs/ai/DECISIONS.md`, `docs/ai/TASKS.md` vẫn sửa chưa commit — của việc khác, không đụng tới | hết việc tự làm được |
| 03/12/2026 (phiên tự chạy theo lịch, lần 7) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. Ghi nhận: `app/` (VT-07 `api/qlvt/danh-sach/xuat`, `so-lieu-qlvt`, `lib/qlvt/danh-sach*`), `docs/ai/` (DECISIONS, LESSONS_LEARNED, TASKS), `docs/qlvt/VT07_DANH_SACH_GIAY_THIET_KE.md` sửa chưa commit — của việc khác (QLVT VT-07), không đụng tới | hết việc tự làm được |
| 03/12/2026 (phiên tự chạy theo lịch, lần 8) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. Ghi nhận: `app/lib/qlvt/danh-sach*.ts` sửa chưa commit và tệp mới `app/lib/qlvt/hieu-chinh.ts`, `docs/database/nhap/063_qlvt_hieu_chinh*.NHAP.sql`, `docs/qlvt/VT08_BANG_LAM_VIEC_THIET_KE.md` — của việc khác (QLVT VT-08), không đụng tới | hết việc tự làm được |
| 04/12/2026 (phiên tự chạy theo lịch) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC; git sạch. Không làm gì thêm, không kiểm health/RAM/bản sao | hết việc tự làm được |
| 04/12/2026 (phiên tự chạy theo lịch, lần 2) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC; git sạch. Không làm gì thêm, không kiểm health/RAM/bản sao | hết việc tự làm được |
| 04/12/2026 (phiên tự chạy theo lịch, lần 3) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC; git sạch. Không làm gì thêm, không kiểm health/RAM/bản sao | hết việc tự làm được |
| 04/12/2026 (phiên tự chạy theo lịch, lần 4) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. Ghi nhận: `app/` (VT-08 hiệu chỉnh; mới `api/qlvt/bang-tong-hop/`, `hieu-chinh/hang-loat|xuat/`, `lib/qlvt/bang-tong-hop*`), `docs/ai/` (DECISIONS, LESSONS_LEARNED, TASKS), `docs/qlvt/VT08_*`, `docs/database/nhap/064_qlvt_bang_tong_hop*.NHAP.sql` chưa commit — của việc khác (QLVT VT-08b), không đụng tới | hết việc tự làm được |
| 04/12/2026 (phiên tự chạy theo lịch, lần 5) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. Ghi nhận: thư mục mới chưa theo dõi `docs/qlvt/mau/` — của việc khác (QLVT), không đụng tới | hết việc tự làm được |
| 04/12/2026 (phiên tự chạy theo lịch, lần 6) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. Ghi nhận: `docs/ai/TASKS.md` sửa chưa commit và `docs/qlvt/mau/` chưa theo dõi — của việc khác (QLVT), không đụng tới | hết việc tự làm được |
| 07/12/2026 (phiên tự chạy theo lịch) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. Ghi nhận: `docs/ai/TASKS.md` sửa chưa commit, `.vs/` và `docs/qlvt/mau/` chưa theo dõi — của việc khác, không đụng tới | hết việc tự làm được |
| 08/12/2026 (phiên tự chạy theo lịch) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. `docs/ai/TASKS.md` sửa chưa commit, `.vs/` và `docs/qlvt/mau/` chưa theo dõi — giống phiên 07/12, của việc khác, không đụng tới | hết việc tự làm được |
| 08/12/2026 (phiên tự chạy theo lịch, lần 2) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. `docs/ai/TASKS.md` sửa chưa commit, `.vs/` và `docs/qlvt/mau/` chưa theo dõi — giống phiên trước, của việc khác, không đụng tới | hết việc tự làm được |
| 08/12/2026 (phiên tự chạy theo lịch, lần 3) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. Ghi nhận: `app/` (QLVT duyệt đồng bộ: `api/qlvt/dong-bo/[id]/duyet`, `so-lieu-qlvt/lich-su/[id]`, `components/qlvt/duyet-dong-bo.tsx`, `lib/qlvt/danh-sach-may-chu.ts`), `docs/ai/TASKS.md` sửa chưa commit; `.vs/`, `docs/qlvt/mau/`, `docs/database/nhap/066_qlvt_gioi_han_ds_cho_duyet*.NHAP.sql` chưa theo dõi — của việc khác (QLVT), không đụng tới | hết việc tự làm được |
| 08/12/2026 (phiên tự chạy theo lịch, lần 4) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. Ghi nhận: ~24 tệp `app/` sửa chưa commit (tài sản, chatbot, GIS, import, tích hợp congdanso…) và tệp mới `app/lib/chatbot/xac-nhan-ghi*`, `thuc-hien-ghi.ts`, `api/chatbot/xac-nhan/`, các test; `docs/ai/` (LESSONS_LEARNED, TASKS) sửa; `.vs/`, `docs/audit/`, `docs/qlvt/mau/`, `JAVIS_AI_OS_MASTER_PROMPT_V17.md` chưa theo dõi — của việc khác, không đụng tới | hết việc tự làm được |
| 08/12/2026 (phiên tự chạy theo lịch, lần 5) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. Thay đổi chưa commit trong `app/` và `docs/ai/` (DECISIONS, LESSONS_LEARNED, TASKS) cùng tệp chưa theo dõi giống phiên lần 4 (thêm `app/app/dashboard/phong-ql-vt/{error,loading,not-found}.tsx`, `app/lib/congdanso-client.test.ts`, `app/lib/nv01-quyen-route.test.ts`) — của việc khác, không đụng tới | hết việc tự làm được |
| 08/12/2026 (phiên tự chạy theo lịch, lần 6) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. Thay đổi chưa commit trong `app/`, `docs/ai/`, `docs/database/nhap/06x_*`, `docs/qlvt/` và tệp chưa theo dõi giống phiên lần 5 — của việc khác, không đụng tới | hết việc tự làm được |
| 08/12/2026 (phiên tự chạy theo lịch, lần 7) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. Thay đổi chưa commit trong `app/`, `docs/ai/`, `docs/database/nhap/060_*`/`065_*`, `docs/qlvt/` và tệp chưa theo dõi (`.vs/`, `JAVIS_AI_OS_MASTER_PROMPT_V17.md`, `docs/audit/`, `docs/database/QLVT_DANH_MUC_BANG.md`, `tools/qlvt/`…) — của việc khác, không đụng tới | hết việc tự làm được |
| 09/12/2026 (phiên tự chạy theo lịch) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. Thay đổi chưa commit: ~24 tệp `app/` (tài sản, chatbot, GIS, import, congdanso), `docs/ai/` (LESSONS_LEARNED, TASKS); chưa theo dõi: `.vs/`, `JAVIS_AI_OS_MASTER_PROMPT_V17.md`, `app/lib/chatbot/xac-nhan-ghi*`, `docs/audit/v17/`, `docs/database/nhap/067_qlvt_ben_xe*.NHAP.sql`, `docs/qlvt/mau/` — của việc khác, không đụng tới | hết việc tự làm được |
| 09/12/2026 (phiên tự chạy theo lịch, lần 2) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. Thay đổi chưa commit trong `app/`, `docs/ai/` và tệp chưa theo dõi giống phiên 09/12 lần 1 — của việc khác, không đụng tới | hết việc tự làm được |
| 09/12/2026 (phiên tự chạy theo lịch, lần 3) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. Thay đổi chưa commit trong `app/`, `docs/ai/` và tệp chưa theo dõi giống phiên 09/12 lần 1 — của việc khác, không đụng tới | hết việc tự làm được |
| 09/12/2026 (phiên tự chạy theo lịch, lần 4) | phiên tự chạy | mục "Việc tiếp theo" vẫn ghi HẾT VIỆC TỰ LÀM ĐƯỢC. Không làm gì thêm, không kiểm health/RAM/bản sao. Thay đổi chưa commit trong `app/`, `docs/ai/` và tệp chưa theo dõi giống phiên 09/12 lần 1 — của việc khác, không đụng tới | hết việc tự làm được |

Trạng thái bản sao `ql_htkt_thu051` sau phiên 17/11/2026 (như sau phiên 16/11/2026, riêng 053 nay là v3): ĐÃ áp 052 v2, 053 v2, 054 v2, 056 v2, 057 v2 (các bảng mới đều rỗng; 3 bảng có cột `version`, mọi dòng bằng 1); CHƯA áp 051 (`phan_cong` 103 dòng) và 055 (`projects` 0 dòng, `ds_du_an_gpmb.projectId` trống). Phiên sau cần biết điều này khi so số liệu. Nếu sửa 053 thì phải hoàn tác 057 trước (057 có khoá ngoại sang `doi_soat_hang_doi`).

## Công cụ thử trên bản sao

Chuỗi kết nối lấy từ `app/.env` (`DIRECT_DATABASE_URL` hoặc `DATABASE_URL`), đổi tên CSDL thành `ql_htkt_thu051`. Không in chuỗi kết nối. Áp một tệp SQL theo đúng cách của dự án: `client.query(nguyên tệp)` qua thư viện `pg` (xem `app/scripts/deploy/apply-migration.mjs`); tệp migration không được chứa lệnh riêng của psql. Script thử đặt trong thư mục scratchpad của phiên, không đặt trong repo.
