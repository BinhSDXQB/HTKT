# V17 · Backlog ưu tiên QLVT (Phòng Quản lý vận tải)

Ngày 08/12/2026. Người dùng yêu cầu: "từ prompt này hãy ưu tiên QLVT". V17 chỉ nhắc QLVT ở phần kế thừa ("các prompt chuyên biệt QLVT…", `JAVIS_AI_OS_MASTER_PROMPT_V17.md:5`), nên tài liệu này áp khung V17 (khảo sát có bằng chứng → backlog → thiết kế → nghiệm thu) cho riêng phân hệ QLVT. Thay thứ tự `PRIORITIZED_BACKLOG.md` cho giai đoạn tới; NV-01 (đã viết mã, chưa commit) vẫn là cổng chung.

## 1. Hiện trạng QLVT (VERIFIED theo repo + `docs/ai/TASKS.md`, 08/12/2026)
| Mảng | Hiện trạng | Nhãn |
|---|---|---|
| Đồng bộ số liệu từ phần mềm QLVT (VT-05…VT-12b) | Đã lên production: kênh token + kênh phiên, duyệt lần đồng bộ, tổng hợp đơn vị, danh sách từng giấy, hiệu chỉnh, bảng tổng hợp, Sổ Excel, kết quả từng lần, số theo kỳ, giới hạn 3 lần chờ duyệt (mig 061–064, 066) | VERIFIED (TASKS + `deployed_sha`/log đã đọc ở V17-00) |
| API `app/api/qlvt/*` | 17 route; 15 dùng `xacThucApiQuyen`; 2 route `phien` dùng `xacThucApi` + kiểm phòng/token/Origin trong thân (ghi chú đầu tệp); `dong-bo` dùng Bearer băm | VERIFIED (grep) |
| Trang | 20 trang dưới `/dashboard/phong-ql-vt`; 11 trang số liệu thật; **5 trang nghiệp vụ là khung tĩnh 20 dòng** (`DeptSection`): đăng kiểm đường thuỷ, đào tạo/tập huấn, quản lý vận tải–bến xe–taxi, VT công cộng, HTX | VERIFIED |
| Tập huấn lái xe KDVT (VT-02) — nhiệm vụ Sở theo NĐ 218/2026 Đ4 từ 10/8/2026 (theo TASKS VT-00) | Thiết kế + hàm thuần + nháp mig 060 v7 (bản sao 187/187, Codex nhiều vòng); **chưa áp CSDL, chưa API/giao diện**; còn chờ định dạng số GCN cấp tay | VERIFIED trạng thái; hiệu lực NĐ 218: theo TASKS, chưa đối chiếu lại hôm nay |
| Lịch sử giấy (VT-12 B1, nháp mig 065 v2) | Chờ câu C5 (thời hạn lưu, ai được xem) | VERIFIED |
| Số theo kỳ (VT-11) | Đã lên prod; Q2–Q5 còn mở | VERIFIED |
| Kiểm tra khi đã đăng nhập | VT-07…VT-11 đều ghi "NOT_RUN xem trang khi đã đăng nhập" | VERIFIED |
| Chatbot | 0 tool QLVT | VERIFIED (V17-00) |
| CSDL | 16 bảng `qlvt_*` ngoài Prisma (mig tay) — chưa có danh mục/kiểm lệch | VERIFIED đếm repo; lệch CSDL thật UNKNOWN |
| Trang lỗi/đang tải | 0 `error.tsx`/`loading.tsx` toàn app, kể cả QLVT | VERIFIED |
| Ngoài HTKT | VT-03 (Sheets đăng kiểm `G:\My Drive\QLVT_Dangkiem`), VT-04 (Excel VBA `G:\My Drive\QLVT`) là dự án riêng | VERIFIED |

## 2. Backlog QLVT (PROPOSED — chờ duyệt)
Điểm theo công thức V17 `Score=(0.4V+0.2F+0.4R)*(C/5)/(0.7E+0.3D)` (V giá trị, F tần suất dùng, R giảm rủi ro, C độ chắc chắn, E công sức, D phụ thuộc; thang 1–5). Thứ tự cuối có điều chỉnh, ghi lý do.

| # | Mã | Việc | V | F | R | C | E | D | Điểm | Cấp |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | QV-01 | Kiểm tra QLVT trên production khi đã đăng nhập (chỉ đọc): 11 trang số liệu + 7 tệp Excel | 3 | 4 | 4 | 5 | 1 | 1 | **3,60** | S/M |
| 2 | QV-02 | Tập huấn lái xe KDVT (VT-02): áp mig 060 + API + giao diện + GCN | 5 | 3 | 4 | 4 | 5 | 3 | **0,76** ↑ | L |
| 3 | QV-03 | Trả lời các câu còn mở (VT-11 Q2–Q5, VT-12 C5, định dạng số GCN) — 1 phiên hỏi–đáp | 3 | 2 | 3 | 5 | 1 | 1 | **2,80** | S |
| 4 | QV-04 | Trang lỗi/đang tải/404 cho `/dashboard/phong-ql-vt/**` (tập con NV-03) | 2 | 4 | 3 | 5 | 1 | 1 | **2,80** | S |
| 5 | QV-05 | Danh mục 16 bảng `qlvt_*` + script kiểm lệch repo ↔ CSDL (chỉ đọc; tập con NV-07) | 2 | 2 | 4 | 4 | 2 | 1 | **1,32** | M |
| 6 | QV-06 | Sơ đồ QLVT sinh từ mã: luồng tiện ích → HTKT → duyệt → công bố; ERD `qlvt_*` (MVP NV-09 thu hẹp) | 3 | 2 | 2 | 4 | 2 | 2 | **0,96** | M |
| 7 | QV-07 | Lịch sử giấy (VT-12 B1, mig 065) sau khi có C5 | 4 | 2 | 3 | 4 | 4 | 3 | **0,69** | L |
| 8 | QV-08 | Chatbot pack QLVT chỉ đọc số đã công bố, chỉ Phòng QLVT + lãnh đạo (tập con NV-06) | 3 | 3 | 1 | 3 | 3 | 2 | **0,49** | M |
| 9 | QV-09 | Vận hành VT-05: cài tiện ích trên máy cán bộ, tách quyền CSDL cho kênh đồng bộ, giới hạn IIS | 3 | 2 | 4 | 3 | 3 | 3 | **0,64** | L (HIGH: quyền CSDL, IIS) |
| 10 | QV-10 | 5 trang khung tĩnh → nghiên cứu hồ sơ/TTHC thật (bắt đầu: bến xe–taxi hoặc HTX), chỉ khảo sát + thiết kế | 4 | 2 | 2 | 3 | 4 | 2 | **0,49** | M |

**Thứ tự đề xuất:** QV-01 → QV-03 → QV-04 → **QV-02** → QV-05 → QV-06 → QV-07 → QV-09 → QV-08 → QV-10 (theo điểm, trừ ngoại lệ QV-02; QV-08 và QV-10 bằng điểm, QV-08 trước vì công sức nhỏ hơn).
- QV-02 điểm thấp vì công sức lớn, nhưng là **nhiệm vụ pháp định đang có hiệu lực** (NĐ 218 Đ4) mà hệ thống chưa làm được → đưa lên ngay sau 3 việc rẻ (ngoại lệ có chủ ý, giống NV-08).
- QV-01, QV-03 rẻ và mở khoá: QV-03 gỡ chặn QV-02 (định dạng số GCN) và QV-07 (C5).
- **Không đụng VT-12 B2** (việc riêng theo chỉ đạo): QV-01 chỉ đọc trang của B2, không sửa mã/dữ liệu của nó.

## 3. Thiết kế và nghiệm thu
### QV-01 · Kiểm tra QLVT khi đã đăng nhập (chỉ đọc)
- **Cách làm:** người dùng đăng nhập trong trình duyệt của ứng dụng (Claude không nhập mật khẩu); Claude mở lần lượt 11 trang `so-lieu-qlvt/*`, đọc nội dung, so số liệu trang với CSDL (truy vấn chỉ đọc) cho lần công bố mới nhất; tải 7 tệp Excel (tổng hợp, danh sách, hiệu chỉnh, bảng tổng hợp, sổ theo lần, theo kỳ) — tải tệp là hành động cần người dùng đồng ý từng lần.
- **Không làm:** bấm duyệt/từ chối/hiệu chỉnh/thu hồi token.
- **Nghiệm thu:** bảng 11 trang × (tải được / số khớp / lỗi) có ảnh chụp; mọi lệch ghi VERIFIED kèm truy vấn; không có thao tác ghi (đối chiếu `audit_logs` trước/sau).

### QV-02 · Tập huấn lái xe KDVT
- **Đầu vào đã có:** `docs/qlvt/QLVT_BUOC1_TAP_HUAN_THIET_KE.md` (§8, §13, §14), `app/lib/qlvt/tap-huan.ts`, nháp `docs/database/nhap/060_tap_huan_lai_xe*.NHAP.sql` v7, danh mục TH-01…TH-13 (`docs/qlvt/DANH_MUC_THUAT_TOAN.md`).
- **Thiết kế:** (1) đối chiếu lại NĐ 158/2024 Đ12 + NĐ 218/2026 Đ4 bản gốc (skill `ra-soat-vbpl`); (2) chốt định dạng số GCN (QV-03); (3) chuyển 060 vào `migrations_manual` (HIGH, người dùng duyệt; AutoDeploy sao lưu trước khi áp); (4) API khoá học / học viên / kết quả / GCN theo quyền Phòng QLVT (lãnh đạo phòng duyệt kết quả); (5) giao diện thay khung tĩnh `dao-tao-sat-hach`; (6) in GCN theo mẫu Phụ lục; (7) nhập Khoá 01-2026 thực tế.
- **Nghiệm thu:** bản sao `ql_htkt_thu051` chạy đủ kịch bản TH-01…TH-13 đạt; test đơn vị đỏ→xanh; quyền: cán bộ ngoài phòng 403, cán bộ phòng không tự duyệt kết quả mình nhập; GCN: số không trùng, "giá trị đến" = cấp + 5 năm − 1 ngày, cấp lại giữ giá trị đến gốc; Codex 2 vòng (cấp L).

### QV-03 · Phiên trả lời câu mở
- Gom 1 lần hỏi: định dạng số GCN cấp tay (VT-02); Q2 xem theo lần chưa công bố, Q3 chốt số theo kỳ A/B, Q4 loại kỳ + sheet Baocao gửi ai, Q5 hồ sơ đơn vị/cảnh báo dữ liệu (VT-11); C5 thời hạn lưu + ai xem lịch sử (VT-12).
- **Nghiệm thu:** câu trả lời ghi vào `docs/ai/DECISIONS.md` kèm ngày; TASKS cập nhật bước kế tiếp.

### QV-04 · Trang lỗi/đang tải cho QLVT
- `app/dashboard/phong-ql-vt/error.tsx` (client, nút thử lại, không in stack), `loading.tsx` (skeleton có sẵn), `not-found.tsx`. Đọc `node_modules/next/dist/docs` về error/loading của bản Next này trước khi viết.
- **Nghiệm thu:** ném lỗi thử ở trang bản sao → hiện màn hình lỗi tiếng Việt, menu vẫn dùng được; ESLint; xem trang khi đã đăng nhập.

### QV-05 · Danh mục bảng `qlvt_*`
- Script chỉ đọc so tên bảng/cột/trigger/hàm trong `app/prisma/migrations_manual/06*_qlvt*.sql` với `information_schema` + `pg_trigger` của CSDL thật (tài khoản chỉ đọc) → `docs/database/QLVT_DANH_MUC_BANG.md`.
- **Nghiệm thu:** 16/16 bảng có mô tả, chủ sở hữu, trigger; mọi lệch ghi rõ; không câu lệnh ghi (kiểm bằng quyền tài khoản).
- **Đã làm 08/12/2026:** `tools/qlvt/doi-chieu-danh-muc-qlvt.mjs` (+ test thuần `tools/doi-chieu-danh-muc-qlvt.test.mjs`). Hai tầng: so **định nghĩa** catalog với CSDL chuẩn dựng từ migration trên bản sao trong giao dịch ROLLBACK (436 đối tượng: cột kiểu/NOT NULL/mặc định, ràng buộc, chỉ mục, trigger, chữ ký + thân hàm) và so **tên** từ bộ tách SQL (mô tả, việc sở hữu). Kết quả trên `ql_htkt`: **KHỚP**, 16/16 bảng có mô tả + chủ CSDL + việc sở hữu + trigger. `--tu-thu`: 5/5 đột biến bị bắt. Chỉ đọc theo PHIÊN (`default_transaction_read_only`, kiểm `transaction_read_only=on`), chưa theo quyền: tài khoản `.env` có quyền ghi → vai trò chỉ đọc riêng là PROPOSED (HIGH, cần duyệt).
- **Codex 1 vòng (08/12):** đúng — so tên không đủ (trigger/hàm/chỉ mục/ràng buộc khác định nghĩa vẫn KHỚP) → thêm tầng định nghĩa; lexer thiếu E-string, chú thích lồng, `""` → đã thêm + test; mô tả nhóm gán nhầm bảng phiên hiện hành → mô tả riêng; báo cáo ghi rõ phạm vi so và phần KHÔNG so (GRANT, chủ sở hữu, ngoài `public`/`qlvt_`); lỗi in ra che chuỗi kết nối. Sau khi thêm tầng định nghĩa, lần chạy đầu báo 8 hàm 063 "khác thân": kiểm chứng = chỉ khác CR (tệp 063 trong kho là CRLF, bản đã cài là LF) → chuẩn hoá bỏ CR khi băm.

### QV-06 · Sơ đồ QLVT
- Sinh từ mã: route `app/api/qlvt/*` + `lib/qlvt/*` + mig 061–066 → JSON nguồn có version → SVG (tái dùng cách làm `docs/audit/v17/so-do/`). Sơ đồ luồng đồng bộ, trạng thái lần đồng bộ (OK/CHO_DUYET/TU_CHOI/QUA_CU), ERD.
- **Nghiệm thu:** mỗi cạnh dẫn tệp:dòng; Codex soi 1 vòng; mở được không cần mạng.
- **Đã làm 08/12/2026:** `tools/qlvt/so-do-qlvt.mjs` → `docs/qlvt/so-do/qlvt-graph.json` (schema `qlvt-graph` v1.0.0, commit + băm SHA-256 từng tệp đầu vào) + `so-do-qlvt.html` (SVG tĩnh, CSP `default-src 'none'`, không script; mở `file://` không tải tài nguyên nào). Bốn sơ đồ: luồng đồng bộ 35 nút/91 cạnh, toàn phân hệ 87/271, trạng thái lần 6/8, ERD 17 bảng/32 FK (khớp 32 `REFERENCES` trong 061–066). Trích tự động route/lib/giao diện/migration; trạng thái + biên ngoài theo NEO khớp đúng một dòng, kèm neo điều kiện. Sinh xong tự đọc lại từng tệp:dòng; lệch → thoát 1, không ghi. Test `tools/so-do-qlvt.test.mjs` 10/10, npm test 523/523.
- **Codex 1 vòng (08/12), kiểm chứng từng mục:**

| # | Phát hiện | Mức | Kiểm chứng | Xử lý |
|---|---|---|---|---|
| 1 | Gọi `/tap-huan/phu-trach` bị nối vào route `[id]` | HIGH | Đúng (JSON cũ: tap-huan.tsx:413 → `[id]`; danh sách route sắp `[` trước `p`) | `khopRoute`: đoạn tĩnh thắng; URL không khớp route nào hoặc nhập nhằng → lỗi; bỏ đường lùi cắt đoạn cuối |
| 2 | ERD gộp FK cùng cặp bảng, mất tên cột; FK nhiều dòng nhãn `REFERENCES` | HIGH | Đúng (qlvt_token→users chỉ còn `userId`; 061:173 nhãn `REFERENCES`) | Tách mục theo độ sâu ngoặc, mỗi FK một cạnh, nhãn `(cột nguồn) → (cột đích)` + tên ràng buộc; 23 → 32 cạnh |
| 3 | Nhãn "gói sai/thiếu quyền → BI_TU_CHOI" sai: token sai trả 401 trước khi tạo lần | HIGH | Đúng (dong-bo/route.ts:33; 413/415/429/503 cũng không ghi lần) | Nhãn nêu đúng 4 nhánh có ghi (JSON hỏng, gói không hợp lệ, GOI_CU, lỗi ghi) và các nhánh KHÔNG ghi; neo điều kiện từng nhánh |
| 4 | Duyệt OK thiếu điều kiện chặn; QUA_CU mô tả quá rộng | MEDIUM | Đúng (duyet/route.ts: niêm phong, người đẩy, CU_HON_PHIEN, DS_DA_DON; danh-sach-may-chu.ts: chỉ khi đã cài 066 và đếm lần còn danh sách chưa dọn) | Thêm `chiTiet` + `dieuKien` (neo, được kiểm lại) |
| 5 | `import type` vẽ như phụ thuộc chạy; import nhiều dòng dễ sót | MEDIUM | Đúng một phần (hieu-chinh-may-chu.ts:13 là import type; import nhiều dòng hiện được bắt nhờ dòng `} from`, chưa có tệp tách `from`) | Quét cả tệp theo câu import; loại `kieu` (màu xám) riêng; import động tới lib/qlvt → lỗi |
| 6 | Quét SQL theo dòng; kiểm quyền chỉ theo tên hàm trong tệp | MEDIUM | Suy luận; Codex không chỉ ra cạnh sai cụ thể. `FOR UPDATE OF` đã được loại. Quyền: đúng là chỉ theo tệp | Quyền tính theo TỪNG phương thức (cả hàm cục bộ được gọi), test đòi mọi phương thức có kiểm quyền: đạt. Quét SQL nhiều dòng/CTE: CHƯA làm (giới hạn ghi nhận) |
| 7 | Nhãn `+chưa-commit` không tái lập được | MEDIUM | Đúng | JSON lưu SHA-256 từng tệp đầu vào + bộ sinh; thêm `tools/qlvt` vào kiểm tệp bẩn |
| 8 | Bảng cạnh chỉ hiện 6 vị trí phụ | LOW | Đúng | Hiện đủ; bằng chứng dài trích quanh đoạn khớp (trước bị cắt mất `DS_DA_DON`, `phu-trach`) |

- **Còn giới hạn (ghi nhận):** quét SQL theo dòng (không phân tích cú pháp, không CTE/tên bảng ghép); sơ đồ toàn phân hệ 271 cạnh dày, đọc bằng bảng cạnh. Không có dữ liệu nhạy cảm trong bằng chứng (đã quét số dài, mật khẩu, giá trị token).

### QV-07 · Lịch sử giấy (mig 065)
- Theo `docs/qlvt/NGHIEN_CUU_CSDL_QLVT_BO_SUNG.md` §7 ("B1 bản 2") và §8 (nháp 065, Codex 2 vòng), sau khi có C5; nối `qlvt_ls_ghi` trong `danh-sach-may-chu.ts`.
- **Nghiệm thu:** như nghiên cứu (bản sao, Codex 2 vòng, sao lưu trước áp).
- **Đã làm 08/12/2026 (chưa áp CSDL thật, chưa commit):** nối `qlvt_ls_ghi` vào `nhanDanhSach` (chỉ chạy khi CSDL có dấu `065_v2`; BO_QUA → cảnh báo + auditLog); nháp 065 tự giữ khoá `qlvt_dong_bo`, mục TRIỂN KHAI/KHOẢNG TRỐNG viết lại; bộ thử trong kho `tools/qlvt/thu-065-ban-sao.mjs` 63/63 (cùng 066, tích hợp `nhanDanhSach`, lỗi sau ghi lịch sử hoàn tác hết). Codex 2 vòng: 10 phát hiện, đều đúng, đã xử lý — chi tiết `docs/qlvt/NGHIEN_CUU_CSDL_QLVT_BO_SUNG.md` §9. **Cập nhật 08/12/2026:** người dùng chốt 4 điểm → 065 v3 (lưu ảnh giấy 10 năm, tự xoá ≤1 lần/30 ngày ở lượt nhận; giữ danh sách có dòng thiếu khoá; người duyệt + admin xem), mã dùng dấu `065_v3`, bộ thử 83/83, Codex vòng 3: 5 phát hiện, 2 HIGH (1 đã sửa, 1 trình người dùng: tác vụ hẹn giờ riêng) — §10. **Còn:** xin áp 065 + dựng lại vào CSDL thật (HIGH, ngoài giờ, sao lưu trước); trang đọc lịch sử.

### QV-08 · Chatbot pack QLVT
- Tool chỉ đọc: số tổng hợp lần công bố mới nhất, số giấy sắp hết hạn theo loại, tra một biển số (chỉ Phòng QLVT + lãnh đạo). Không tool ghi.
- **Nghiệm thu:** tài khoản ngoài phòng không thấy tool (kiểm phía máy chủ như cơ chế hiện có); số khớp trang; không lộ dữ liệu cá nhân hộ kinh doanh ngoài phòng.
- **Trạng thái 08/12/2026: ĐÃ LÀM, đã commit trên nhánh ai-content-m1, CHƯA push, CHƯA triển khai.** Ba tool `tong_quan_so_lieu_qlvt`, `giay_qlvt_sap_het_han`, `tra_cuu_bien_so_qlvt` ở `app/lib/chatbot/qlvt-tools.ts` (thuần) + `qlvt-tools-may-chu.ts` (đọc CSDL); `route.ts` chỉ thêm 3 chỗ (nhập, nối tool khi `duocQlvt`, rẽ nhánh trong `executeTool`).
  - Quyền: `coTheXem` (= trang Số liệu QLVT: Phòng QLVT, lãnh đạo Sở, quản trị), loại thêm tài khoản phường/xã. Hai lớp: tool chỉ gửi cho mô hình khi có quyền; khi chạy kiểm lại, không quyền thì không đọc gì.
  - Số khớp trang: trang và tool dùng chung `lib/qlvt/tong-quan.ts` (`soThe`, `hetHanTuGoi`) và `demHetHan` (đã hiệu chỉnh khi đã cài 063, kèm số gốc khi khác).
  - Dữ liệu cá nhân (người dùng CHỐT 08/12/2026: giữ như hiện tại, tra biển số vẫn qua AI): kết quả tool đi ra dịch vụ AI bên ngoài và vào nhật ký chatbot, nên KHÔNG trả MST, chỉ trả tên đơn vị cho doanh nghiệp/HTX; hộ kinh doanh và chưa phân loại chỉ ghi loại, xem tên trên trang Danh sách giấy. Tra biển số khớp đúng cả biển (không tra một phần), ghi `audit_logs` `QLVT_XEM_DS` (nguồn chatbot, không ghi biển số) trước khi trả; ghi lỗi thì không trả.
  - Bằng chứng: `lib/chatbot/qlvt-tools.test.ts` 18/18; `npm test` 546/546; `tools/qlvt/thu-qv08-chatbot-ban-sao.mjs` trên bản sao 31/31 (bản sao trả về như cũ, không sót nhật ký thử); ESLint 0 lỗi; kiểm kiểu tệp đổi 0 lỗi.
  - Codex 1 vòng (cấp M), đã tự kiểm chứng từng điểm:

    | # | Phát hiện | Mức | Kiểm chứng | Xử lý |
    |---|---|---|---|---|
    | 1 | Câu trả lời nối tiếp (không gọi tool) nhắc lại số QLVT/biển số, được LIKE → thành "gợi ý đã học" chèn vào prompt người phòng khác | HIGH | ĐÚNG: `getLearnedKnowledge` chỉ lọc `toolsUsed` rỗng; bộ lọc `MAU_DU_KIEN_DONG` không chặn số đếm, biển số | Đã sửa: thêm mẫu QLVT/biển số vào `MAU_DU_KIEN_DONG`; test |
    | 2 | Lịch sử 90 phút vẫn chứa câu trả lời QLVT nếu người dùng vừa mất quyền | LOW (Codex xếp HIGH) | ĐÚNG về cơ chế, nhưng chỉ là chính người đó xem lại thứ họ đã được xem trong 90 phút; cơ chế lịch sử có sẵn, áp cho mọi tool | Không sửa; ghi nhận |
    | 3 | Biển số + số giấy + ngày của xe hộ kinh doanh vẫn đi ra dịch vụ AI và nhật ký chatbot (định danh gián tiếp) | Người dùng quyết | ĐÚNG | Người dùng chốt 08/12: GIỮ như hiện tại (đã ẩn tên hộ KD, MST); không làm phương án bỏ qua AI |
    | 4 | Tên đơn vị/số giấy/cửa khẩu từ QLVT nối nguyên văn → chèn chỉ thị | MEDIUM | ĐÚNG (chưa thấy dữ liệu độc) | Đã sửa: `chuDuLieu` bỏ xuống dòng, markdown, ký tự ẩn, cắt độ dài; hướng dẫn mô hình coi là dữ liệu; test |
    | 5 | Loại chỉ có giấy bổ sung tay không ghi "gốc 0" | LOW | ĐÚNG | Đã sửa; test |

  - NOT_RUN: hỏi thật qua giao diện chatbot (cần build + dịch vụ AI); CSDL thật chưa có lần công bố nào nên hiện tool sẽ trả "chưa có lần công bố"; đo thời gian tra biển số trên danh sách thật cỡ 16.000 giấy (chạy `sqlNguon` áp hiệu chỉnh cho 4 loại).

### QV-09 · Vận hành VT-05
- Cài tiện ích 1.2.0 trên máy cán bộ (người dùng làm, Claude hướng dẫn); vai trò CSDL riêng cho kênh đồng bộ (chỉ ghi bảng `qlvt_*`); giới hạn kích thước/tần suất tại IIS.
- **Nghiệm thu:** một lần đồng bộ thật từ máy cán bộ; vai trò CSDL không ghi được bảng khác (thử trên bản sao); IIS trả 413/429 đúng ngưỡng.
- **Cập nhật 08/12/2026** (`docs/qlvt/QV09_VAN_HANH_KENH_DONG_BO.md`). Người dùng chốt:
  - **Tiện ích:** ĐẠT theo 12 lần đồng bộ thật qua tiện ích (03–08/12, CSDL thật, đọc chỉ-đọc).
  - **IIS:** chỉ giới hạn kích thước — `api/qlvt` 3 MB, `api/qlvt/danh-sach` 13 MB. IIS trả 404.13 chứ không phải 413; 429 giữ trong mã theo từng người, không chặn theo IP vì cả Sở dùng chung một IP.
  - **Vai trò CSDL ít quyền:** chỉ thiết kế PROPOSED cho toàn hệ thống.
- **Đã chuẩn bị:**
  - Script `tools/qlvt/iis/gioi-han-iis-qv09.ps1`. Thử trên bản chép: áp rồi hoàn tác trả lại đúng từng byte; hoàn tác từ chối thẻ không đúng mẫu. Mốc trên site thật trước khi áp: 8/8.
  - Vá mã theo Codex: `docDoiTuong` có trần 3 MiB đếm theo luồng (`lib/qlvt/doc-doi-tuong.ts`); route tập huấn `[id]` xác thực trước khi đọc body. `npm test` 528/528.
  - Codex 1 vòng: 9 phát hiện, đều đúng, đã xử lý (§4 tài liệu QV-09).
- **Còn:** áp lên IIS production (HIGH, cần duyệt riêng) rồi chạy `-Thu -KyVong SauAp`.

### QV-10 · Nghiên cứu 5 trang khung tĩnh
- Chỉ khảo sát: TTHC thuộc Phòng QLVT theo QĐ 331 mục 9 + bộ TTHC hiện hành; chọn 1 mảng có hồ sơ thật nhiều nhất; đề xuất bảng dữ liệu.
- **Nghiệm thu:** tài liệu nghiên cứu có căn cứ còn hiệu lực (mốc 01/07/2026), người dùng chọn mảng làm trước.
- **Trạng thái 08/12/2026: ĐÃ NGHIÊN CỨU; người dùng CHỌN bến xe làm trước.** Tài liệu `docs/qlvt/QV10_NGHIEN_CUU_5_TRANG_KHUNG.md` (bản 2 sau Codex 11 điểm, đều đúng, đã sửa). Chưa xếp hạng được theo số hồ sơ (không mảng nào có số hồ sơ thật); đề xuất thí điểm **bến xe** theo độ sẵn sàng dữ liệu (danh sách 62 dòng thiếu số/ngày QĐ công bố, báo cáo tháng thật của trung tâm bến xe), đợt đầu chỉ danh mục + QĐ. Căn cứ TT 36/2024 và sửa đổi chưa có trong kho: NEED_VERIFICATION.

## 3b. Đối chiếu yêu cầu V17 cho QLVT (đọc lại toàn văn V17, 08/12/2026)
| Điều V17 | Yêu cầu | Áp vào QLVT | Nhãn |
|---|---|---|---|
| §7 | Nghĩa vụ bắt buộc đi cổng ưu tiên riêng; một vertical slice nhỏ nhất; không backlog vô hạn | QV-02 (tập huấn, NĐ 218 Đ4) đi cổng nghĩa vụ — lý do đưa lên vị trí 4; backlog dừng ở 10 việc | PROPOSED |
| §8 | Mỗi ứng dụng có chatbot + domain pack riêng (nêu tên QLVT) | QV-08 là yêu cầu V17, không phải tuỳ chọn | VERIFIED (văn bản V17:40) |
| §8 | Không sao chép nghiệp vụ cấp phép từ hệ thống Bộ; tích hợp API được cấp quyền, Excel đối chứng/dự phòng | Ràng buộc QV-10: 5 trang khung tĩnh KHÔNG dựng lại cấp phù hiệu/GPKD của qlvt.moc.gov.vn; chỉ nghiệp vụ Sở tự làm (tập huấn, theo dõi, báo cáo). Kênh đồng bộ VT-05 (tiện ích đọc, Excel đối chứng) đã đúng hướng | VERIFIED (V17:40); áp dụng: PROPOSED |
| §8 | AI không cấp phép, ký, ban hành | QV-02: GCN do người ký; QV-08: tool chỉ đọc | PROPOSED |
| §8 | Không hiển thị số liệu giả như thật | Trang QLVT chỉ hiện lần đang công bố; xem lần chưa công bố phải có nhãn đỏ (VT-11 Q2) | VERIFIED (thiết kế VT-05 §4.3) |
| §8 | loading/empty/error states | QV-04 | VERIFIED thiếu (0 `error.tsx`/`loading.tsx`) |
| §8 | Locale vi-VN, múi giờ Asia/Ho_Chi_Minh | Đã xử lý: `lib/qlvt/dong-bo.ts:132-134` ngày lịch +07:00; `lib/qlvt/theo-ky-may-chu.ts:25` `at time zone 'Asia/Ho_Chi_Minh'`; phép cộng ngày làm trên chuỗi ngày UTC | VERIFIED (grep 08/12) |
| §5, §12 | MVP: khảo sát chỉ đọc → inventory → sơ đồ → phản biện → export; đồ thị JSON có version, provenance | QV-06 = MVP V17 thu hẹp về QLVT (lát cắt nhỏ nhất của chính MVP V17) | PROPOSED |
| §9 | Không ghi production trực tiếp; backup/restore test | QV-02, QV-07 áp migration qua AutoDeploy có sao lưu; NV-02 (sao lưu ngoài máy) vẫn là cổng chung — ổ C: chỉ còn vài GB (sự cố 08/12, bài học #158) | VERIFIED |
| §13 | Mỗi gói: PLAN → DESIGN → IMPLEMENT → REVIEW → TEST → APPROVE → DEPLOY → MONITOR | Áp cho từng QV | — |

## 4. Cần người dùng quyết
1. Duyệt thứ tự trên (đặc biệt: đưa QV-02 tập huấn lên vị trí 4).
2. QV-01: anh/chị đăng nhập trong trình duyệt của ứng dụng để Claude kiểm chỉ đọc.
3. QV-03: chọn thời điểm trả lời 7 câu mở.
