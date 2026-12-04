# E3 — Cột `version` và danh sách đường ghi phải sửa

Trạng thái: PROPOSED. Nháp migration `nhap/054_version_dong_bo.NHAP.sql` đã thử trên bản sao `ql_htkt_thu051`; CHƯA áp vào CSDL thật; CHƯA sửa dòng mã nào. Ngày lập: 16/11/2026.

## Quyết định thiết kế: tăng `version` bằng trigger

`SCHEMA_EVOLUTION_PLAN.md` để ngỏ hai cách (mã ứng dụng tăng, hoặc trigger tăng) và yêu cầu chọn một cách cho cả ba bảng. Nháp 054 (bản v2) chọn trigger `BEFORE UPDATE` dùng chung hàm `fn_tang_version()`; `INSERT` giữ `version` được gửi, mặc định 1.

| Tiêu chí | Mã ứng dụng tăng | Trigger tăng (đã chọn) |
|---|---|---|
| Đường ghi bỏ sót | mỗi đường ghi quên là một lỗ hổng âm thầm; hiện có 16 lời gọi Prisma và 4 script SQL thô | mọi `UPDATE` đi qua trigger đều được tính, kể cả migration sửa hàng loạt và script viết sau; ngoại lệ: phiên tắt trigger hoặc đặt `session_replication_role = replica` |
| Việc phải sửa ở mã để CSDL đúng | sửa hết 20 chỗ cùng lúc với migration | không phải sửa gì; áp migration xong `version` đã đúng |
| Việc phải sửa ở mã để KIỂM xung đột | thêm `AND version = $n` | thêm `AND version = $n` (như nhau) |
| `UPDATE` không đổi giá trị nào | tuỳ mã | vẫn tăng: có thể báo xung đột thừa, không bao giờ bỏ sót |
| Hàm `fn_htkt_truoc_ghi` sẵn có | không đụng | không đụng (trigger riêng, chạy trước theo thứ tự tên) |

Hệ quả: rủi ro "đường ghi cũ không tăng `version`" (mức HIGH trong `DATA_SYNC_DESIGN.md`) được loại ở tầng CSDL. Phần còn lại cho mã là kiểm xung đột, và chỉ cần làm ở những đường ghi có người dùng sửa đồng thời.

## Hiện trạng ba bảng (VERIFIED 16/11/2026, đọc CSDL thật trong giao dịch READ ONLY)

| Bảng | Số dòng | Trigger sẵn có | View phụ thuộc | Cột mốc |
|---|---:|---|---|---|
| `htkt_doi_tuong` | 0 | `trg_htkt_truoc_ghi` | `v_htkt_doi_tuong`, `v_htkt_doi_tuong_tong_hop`, `v_dai_so_hieu_xa` | `updated_at`, `deleted_at` |
| `nghiep_vu_ban_ghi` | 532 | không | không | `updatedAt`, `deletedAt` |
| `cong_viec` | 91 | không | không | `updatedAt`, `deletedAt` |

Chưa bảng nào trong ba bảng có cột `version`. Hàm `fn_htkt_truoc_ghi` trên bản sao trùng từng ký tự với CSDL thật.

## Đường ghi trong mã (VERIFIED bằng grep và đọc tệp, 16/11/2026)

Cột "Kiểm xung đột" là đề xuất (PROPOSED): **Cần** = người dùng sửa trên form từ dữ liệu đã đọc trước đó, hai người hoặc web và tablet có thể đè nhau; **Không** = tạo mới, hoặc thao tác hệ thống không dựa trên bản đã đọc.

### `cong_viec`

| # | Vị trí | Thao tác | Kiểm xung đột |
|---|---|---|---|
| 1 | `app/app/actions/cong-viec.ts:96` `createCongViecAction` | `create` | Không |
| 2 | `app/app/actions/cong-viec.ts:133` `updateCongViecAction` | `update` theo `id` | Cần |
| 3 | `app/app/actions/cong-viec.ts:181` `updateTrangThaiAction` | `update` trong `$transaction` cùng nhật ký | Cần |
| 4 | `app/app/actions/cong-viec.ts:314` `deleteCongViecAction` | xoá mềm (`deletedAt`) | Cần |
| 5 | `app/app/actions/phan-cong-htkt.ts:135` `sinhCongViecDinhKyAction` | `createMany` + `skipDuplicates` | Không |
| 6 | `app/prisma/import-dsct-qltd-111126.mjs:146`, `:187` | SQL thô: `insert ... on conflict`, `update ... where id` (có `for update`) | Không (script một lần, đã khoá dòng) |
| 7 | `app/prisma/import-dsct-tdc-bc-311026.mjs:125`, `:167` | SQL thô: `insert`, `update` | Không (script một lần) |

Bảng con của công việc (`cong_viec_nhat_ky`, thành viên, checklist: `addBinhLuanAction`, `setThanhVienAction`, `removeThanhVienAction`, `addCheckListAction`, `toggleCheckListAction`, `deleteCheckListAction`) ghi vào bảng riêng và KHÔNG chạm dòng `cong_viec`, nên không làm tăng `version` của công việc. Nếu tablet cần biết "công việc có bình luận mới" thì bước E9 phải đồng bộ các bảng con như loại bản ghi riêng, hoặc chạm dòng cha. UNKNOWN: chưa có quyết định.

### `nghiep_vu_ban_ghi`

| # | Vị trí | Thao tác | Kiểm xung đột |
|---|---|---|---|
| 8 | `app/app/actions/nghiep-vu.ts:151` `saveNghiepVu` | `update` theo `id` | Cần |
| 9 | `app/app/actions/nghiep-vu.ts:159` `saveNghiepVu` | `create` | Không |
| 10 | `app/app/actions/nghiep-vu.ts:184` `deleteNghiepVu` | xoá mềm | Cần |
| 11 | `app/app/actions/bao-tri-tuyen.ts:108` `saveBaoTriTuyen` | `update` theo `id` | Cần |
| 12 | `app/app/actions/bao-tri-tuyen.ts:110` `saveBaoTriTuyen` | `create` | Không |
| 13 | `app/app/actions/bao-tri-tuyen.ts:142` `deleteBaoTriTuyen` | xoá mềm | Cần |
| 14 | `app/prisma/import-tuyen-duong-bao-tri.cjs:75`, `:78` | SQL thô: `DELETE` cứng theo (lĩnh vực, đơn vị) rồi `INSERT` lại | xem cảnh báo dưới |
| 15 | `app/scripts/import-trung-tam-tai-san.mjs:164`, `:170` | SQL thô: `delete` cứng rồi `insert` lại | xem cảnh báo dưới |

Cảnh báo cho #14 và #15: hai script xoá cứng cả nhóm rồi chèn lại. Sau khi có đồng bộ tablet, chạy lại hai script này làm mất dấu vết xoá (tablet không nhận được tin "đã xoá") và mọi dòng chèn lại có `version = 1`. Trước bước E9 phải đổi hai script sang cập nhật tại chỗ / xoá mềm, hoặc cấm chạy lại. Việc này là sửa mã trong `app/`, cần người dùng duyệt.

### `htkt_doi_tuong`

| # | Vị trí | Thao tác | Kiểm xung đột |
|---|---|---|---|
| 16 | `app/app/actions/htkt-doi-tuong.ts:180` `luuDoiTuong` | `update` theo `id` | Cần |
| 17 | `app/app/actions/htkt-doi-tuong.ts:181` `luuDoiTuong` | `create` | Không |
| 18 | `app/app/actions/htkt-doi-tuong.ts:210` `xoaDoiTuong` | `updateMany` gỡ `tuyen_duong_id` của các đối tượng nằm trên tuyến | Không (thao tác hệ thống; `version` các dòng con vẫn tự tăng) |
| 19 | `app/app/actions/htkt-doi-tuong.ts:211` `xoaDoiTuong` | xoá mềm | Cần |
| 20 | `app/app/actions/htkt-doi-tuong.ts:288` `napTuBieuMau` | `create` trong transaction | Không |

Không có lệnh ghi nào vào ba bảng ở `app/app/api/`, `app/lib/` (đã grep `INSERT INTO`, `UPDATE`, `DELETE FROM`, `.create(`, `.update(`, `.upsert(`, `.delete(`, `createMany`, `updateMany`, `deleteMany`, ghi lồng qua quan hệ, `$executeRaw`). Không nơi nào dùng `upsert` hay `delete` cứng qua Prisma trên ba bảng.

## Việc phải làm ở mã khi được duyệt (PROPOSED, chưa làm)

1. `app/prisma/schema.prisma`: thêm `version Int @default(1)` vào ba model `CongViec` (dòng 3120), `NghiepVuBanGhi` (3249), `htkt_doi_tuong` (4276); chạy `prisma generate` (việc cần duyệt riêng).
2. Chín đường ghi đánh dấu "Cần" (#2, 3, 4, 8, 10, 11, 13, 16, 19): form gửi kèm `version` đã đọc; đổi `update({ where: { id } })` thành `updateMany({ where: { id, version } })` và coi `count === 0` là xung đột (báo người dùng tải lại), hoặc dùng `update` với `where: { id, version }` và bắt lỗi P2025. Không tự ghi `version` trong `data`: trigger sẽ ghi đè.
3. Các hàm đọc cho form phải trả thêm `version`: `findUnique`/`findFirst`/`findMany` tương ứng, và `chuyen()` trong `app/lib/htkt-doi-tuong/truy-van.ts` (đọc qua view).
4. View `v_htkt_doi_tuong` không tự có cột `version` (dấu `*` trong định nghĩa view được khai triển lúc tạo). Muốn màn hình danh sách đối tượng có `version` thì cần một migration riêng `CREATE OR REPLACE VIEW` thêm cột vào CUỐI danh sách. Chưa soạn.
5. Hai script #14, #15: xem cảnh báo ở trên.

Thứ tự an toàn: áp 054 trước (mã hiện tại chạy bình thường vì Prisma chỉ đọc/ghi các cột nó biết) → sửa schema và mã → triển khai. Không có giai đoạn nào mã mới chạy trên CSDL chưa có cột.

## Tác động tới mã hiện có khi chỉ áp 054, chưa sửa mã

| Điểm | Đánh giá | Căn cứ |
|---|---|---|
| Prisma `create` / `update` / `createMany` trên ba bảng | không ảnh hưởng | INFERRED: Prisma sinh danh sách cột tường minh theo schema; cột lạ có mặc định không cản `INSERT`. NOT_RUN với ứng dụng thật (cần chạy ứng dụng trỏ vào bản sao) |
| `SELECT * FROM v_htkt_doi_tuong` (`truy-van.ts:101`) | không ảnh hưởng | VERIFIED trên bản sao: view vẫn đọc được, không có cột `version` |
| Xuất Excel theo thứ tự cột | không ảnh hưởng | VERIFIED bằng grep: không có `SELECT *` trực tiếp trên ba bảng |
| Script nhập SQL thô | không ảnh hưởng | VERIFIED: cả 4 script liệt kê cột tường minh trong `INSERT` |
| Sao lưu / khôi phục toàn bộ (`pg_dump` rồi nạp vào CSDL mới) | giữ nguyên `version` | INFERRED: trigger được tạo sau khi nạp dữ liệu; NOT_RUN |
| Khôi phục chỉ-dữ-liệu vào bảng đã có trigger | giữ nguyên `version` | VERIFIED trên bản sao: `INSERT` gửi `version = 50` được giữ 50 (bản v2 chỉ tăng khi `UPDATE`) |

## Phản biện Codex vòng 1 cho nháp 054 (16/11/2026)

Cấp L. 11 phát hiện; từng cái đã tự kiểm chứng.

| # | Phát hiện | Mức Codex | Kiểm chứng | Xử lý |
|---|---|---|---|---|
| 1 | Lỗi giữa tệp để kết nối kẹt trong giao dịch lỗi nếu runner trả kết nối về pool | HIGH | SAI với dự án: `apply-migration.mjs:19-28` tạo một `pg.Client` riêng và luôn `client.end()` trong `finally`, không dùng pool (đã đọc tệp) | không đổi |
| 2 | Hoàn tác: `DROP COLUMN` tự xoá index và ràng buộc có dùng cột dù không ghi `CASCADE`; chú thích nói "tự lỗi" là sai | HIGH | ĐÚNG (tái hiện trên bản sao ở bản v2: tạo index `(version, id)`) | v2 tự kiểm index, ràng buộc, view, trigger dùng cột và từ chối; sửa chú thích |
| 3 | Hoàn tác xoá cả cột `version` không do 054 tạo (ví dụ sau khi 054 từ chối vì cột có sẵn) | HIGH | ĐÚNG (đọc SQL v1: `DROP COLUMN IF EXISTS` không kiểm nguồn gốc) | v2 chỉ gỡ khi bảng có đủ bộ của 054 (cột integer + CHECK tên riêng + trigger trỏ `fn_tang_version`); lẫn lộn thì từ chối; đã thử |
| 4 | Xoá cứng rồi chèn lại cùng id làm `(id, version)` lặp lại, bản tablet cũ vượt kiểm tra | HIGH | ĐÚNG về nguyên tắc; hiện không xảy ra vì ba bảng xoá mềm và 2 script nhập sinh id ngẫu nhiên mới (`import-tuyen-duong-bao-tri.cjs:81`, `import-trung-tam-tai-san.mjs`) | ghi thành giới hạn trong tệp 054 và cảnh báo #14, #15 ở trên; việc đổi script cần duyệt |
| 5 | Khôi phục chỉ-dữ-liệu vào bảng đã có trigger làm mọi `version` về 1 | HIGH | ĐÚNG với v1 (trigger `INSERT` ép về 1) | v2 bỏ nhánh `INSERT`: trigger chỉ `BEFORE UPDATE`; đã thử `INSERT` giữ 50 |
| 6 | Kiểm "đã có E9" trong hoàn tác có điều kiện đua với phiên đang áp 057 | MEDIUM | ĐÚNG về lý thuyết (hai migration do một người chạy tuần tự, khó xảy ra) | khoá advisory chung `htkt_v72_dong_bo` trong 054, 057 và hai tệp hoàn tác |
| 7 | `lock_timeout` tính từng lần chờ; chú thích "không ghi lại bảng" chưa chính xác với CHECK | MEDIUM | ĐÚNG; ảnh hưởng nhỏ (bảng 0 / 532 / 91 dòng) | sửa chú thích; khuyến nghị áp ngoài giờ. Thử dưới tải thật: NOT_RUN |
| 8 | "Không đường nào bỏ sót" nói quá: `session_replication_role = replica`, tắt trigger, logical replication | MEDIUM | ĐÚNG | hạ mức cam kết trong chú thích và tài liệu này |
| 9 | Tương tác với `fn_htkt_truoc_ghi` chưa được chứng minh | MEDIUM | SAI: đã đọc toàn bộ hàm, không so cả dòng `NEW`/`OLD`, không `to_jsonb(NEW)`, không `RETURN OLD`/`NULL`. Đúng một phần ở ý "0 dòng không chỉ là xung đột" | sửa câu chữ: 0 dòng = bản ghi không còn hoặc đã đổi `version` |
| 10 | `SELECT *` trực tiếp trên bảng có thể lỗi "cached plan must not change result type" sau khi thêm cột | MEDIUM | SAI với mã hiện có: grep không thấy `SELECT *` trực tiếp trên ba bảng, chỉ trên view (hình dạng kết quả không đổi) | không đổi |
| 11 | Mã ứng dụng cần nhiều hơn "thêm WHERE": đường đọc `version`, trả `version` sau ghi, xử lý gửi lại | MEDIUM | ĐÚNG; đã có ở mục "Việc phải làm ở mã" | bổ sung: lấy `version` mới bằng `RETURNING`; gửi lại do mất phản hồi được xử lý bằng mã thao tác ở E9 (`dong_bo_thao_tac.id`) |

Vòng 2 (cùng ngày, gộp với 055–057) nêu thêm 4 điểm cho 054, đều đúng: hoàn tác không thấy trigger khác đọc `NEW.version` trong thân hàm; bỏ sót statistics mở rộng và các loại phụ thuộc khác; nhận diện đối tượng chỉ theo tên; kéo theo mốc `updated_at` có thể sót bản ghi (vấn đề thiết kế, chưa giải quyết). Ba điểm đầu đã sửa trong tệp hoàn tác v3; chi tiết ở `MIGRATION_TEST_REPORT.md`. Thử lại: 43/43.

Bài học: Codex đúng 8/11 (trong đó 3 lỗi thật của tệp hoàn tác mà bộ thử v1 không bắt được), sai 3/11 vì không đọc được runner, hàm trigger và mã ứng dụng.
