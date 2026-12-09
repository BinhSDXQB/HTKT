# QV-10 — Thiết kế dữ liệu bến xe (đợt đầu) — NHÁP v2, 09/12/2026

Nghiên cứu và căn cứ: `docs/qlvt/QV10_NGHIEN_CUU_5_TRANG_KHUNG.md` (§4.1–4.4 văn bản, §5 hướng thiết kế, §6 câu trả lời người dùng).
Migration nháp: `docs/database/nhap/067_qlvt_ben_xe.NHAP.sql` (+ `_rollback`). **Chưa áp CSDL thật.**
Bộ thử bản sao: `tools/qlvt/thu-067-ban-sao.mjs`.
v2 = v1 sửa theo phản biện Codex (1 vòng, 24 phát hiện; §4).

## 1. Phạm vi (người dùng chốt 09/12/2026)

| Có trong đợt đầu | Chưa làm |
|---|---|
| Danh mục bến (khách, hàng), mã bến và đơn vị khai thác theo thời gian | Luồng hồ sơ (thủ tục xử lý cả trên Cổng DVC tỉnh và giấy) |
| QĐ công bố, công bố lại, tạm ngừng, chấm dứt, huỷ bỏ; văn bản tự công bố bến xe hàng | Tài khoản cho trung tâm tự nộp |
| Biên bản kiểm tra kèm 17 tiêu chí QCVN 45:2024 và nhận xét theo nhóm | Tiêu chí QCVN 114 (bến xe hàng): chưa đọc đủ bảng |
| Cam kết có hạn (ví dụ trạm sạc Hoàn Lão, hạn 31/12/2026); mốc chuyển tiếp QCVN 45 | Trang giao diện, API (bước sau, sau khi duyệt thiết kế) |
| Báo cáo tháng theo Phụ lục XVI TT 36, phòng nhập từ PDF, có phiên bản | Nhập 62 bến (chờ Phòng QLVT xác nhận danh sách) |

## 2. Bảng (15) và hàm

| Bảng | Vai trò | Quy tắc chính (CSDL bảo đảm) |
|---|---|---|
| `qlvt_bx_chu_the` | Đơn vị khai thác: trung tâm (FK `to_chuc`) hoặc doanh nghiệp (tên + MST) | Một trong hai dạng; không trùng trung tâm, không trùng MST. Tên trung tâm suy ra từ `to_chuc` |
| `qlvt_bx_ben` | Bến: loại KHACH/HANG, tên, địa chỉ gốc, xã (FK `administrative_units`) | **Không có cột trạng thái, không có cột mã.** Loại bến không sửa được |
| `qlvt_bx_ma` | Mã bến theo khoảng ngày | Không chồng khoảng (ngày kết thúc tính vào khoảng, kể cả khoảng đã đóng) theo bến và theo mã; loại mã khớp loại bến (FK tổng hợp) |
| `qlvt_bx_khai_thac` | Đơn vị khai thác theo khoảng ngày | Không chồng khoảng; sửa/huỷ khoảng không được bỏ rơi dòng báo cáo đã nhập |
| `qlvt_bx_qd` | QĐ / văn bản: kiểu, cơ quan, số, ngày ký, ngày hiệu lực, ngày hết (tuỳ chọn, phải ghi căn cứ), loại bến, 4 diện tích Phụ lục X, **tên/địa chỉ nguyên văn trên QĐ**, QĐ bị thay thế, kênh (DVC/giấy), mã hồ sơ DVC, ngày tiếp nhận, ngày gửi Cục, ngày đăng web, tệp gốc | Không trùng (cơ quan, số, ngày ký) bỏ qua hoa/thường, khoảng trắng; công bố phải có loại + đơn vị khai thác; TIEP_NHAN_BXH chỉ cho bến hàng; HUY_BO phải trỏ QĐ bị huỷ; QĐ bị thay phải cùng bến, nhập trước, hiệu lực không muộn hơn (không tạo được vòng) |
| `qlvt_bx_tieu_chi` | Tiêu chí theo phiên bản quy chuẩn; nạp sẵn 17 tiêu chí QCVN 45:2024 | Không sửa; tiêu chí số đủ 6 mức, giảm dần theo loại |
| `qlvt_bx_chuyen_tiep` | Mốc chuyển tiếp QCVN 45 mục 3.1.2: hoàn thiện chung hạn 01/01/2026; trạm sạc (tiêu chí 17) hạn 01/01/2027; áp cho bến công bố trước 01/01/2025 | Không sửa |
| `qlvt_bx_bien_ban` | Biên bản: ngày kiểm tra, QĐ thành lập đoàn, loại đề nghị, kết luận loại, QĐ ban hành sau | QĐ phải cùng bến (FK tổng hợp); ngày QĐ thành lập đoàn ≤ ngày kiểm tra |
| `qlvt_bx_bb_tieu_chi` | Từng tiêu chí của biên bản: mức ghi trên biên bản, thực tế (số / chữ), đánh giá (tuỳ chọn) | Cùng phiên bản quy chuẩn với biên bản (FK tổng hợp) |
| `qlvt_bx_bb_nhom` | Nhận xét theo nhóm hạng mục (9 nhóm trong mẫu Quảng Trị) | — |
| `qlvt_bx_cam_ket` | Cam kết có hạn: nội dung, văn bản, hạn chót + căn cứ hạn, ngày hoàn thành + minh chứng | Biên bản phải cùng bến; hoàn thành phải có minh chứng |
| `qlvt_bx_chi_tieu` | Chỉ tiêu báo cáo theo mẫu; nạp sẵn Phụ lục XVI (16 bến khách, gồm 2 chỉ tiêu "kế hoạch" ngoài mẫu; 3 bến hàng) | Không sửa |
| `qlvt_bx_bc` | Báo cáo tháng: chủ thể, kỳ (ngày 1 của tháng), phiên bản, ngày nhận, tệp gốc | Phiên bản tuần tự 1, 2, 3… (không nhảy, không trùng); tổng hợp lấy phiên bản lớn nhất chưa huỷ |
| `qlvt_bx_bc_dong` | Giá trị từng chỉ tiêu, theo bến hoặc cả chủ thể (benId NULL) | Không trùng; chỉ tiêu đúng loại bến; bến do chủ thể khai thác trong kỳ; một chỉ tiêu không vừa nhập tổng vừa nhập từng bến |
| `qlvt_bx_nhat_ky` | Nhật ký mọi chèn/sửa ở 11 bảng nhập tay: bảng, thao tác, bản cũ, bản mới, người sửa (`SET LOCAL qlvt.nguoi_sua`) | Chỉ ghi thêm |

Chung cho mọi bảng nhập tay:
- `daHuy` + `lyDoHuy` = **nhập sai** (khoá mềm). Văn bản pháp lý huỷ bỏ một QĐ là QĐ kiểu HUY_BO, không phải `daHuy`.
- Cột định danh (bến của QĐ, loại bến, chủ thể/kỳ/phiên bản báo cáo…) không sửa được sau khi chèn: nhập sai thì huỷ rồi nhập lại.
- DELETE/TRUNCATE bị trigger chặn, trừ phiên đặt `qlvt.cho_phep_xoa_du_lieu = 'co'`.
- Không có cột họ tên người ký, thành viên đoàn hay số điện thoại cá nhân.

**Hàm:**
- `qlvt_bx_tinh_trang(ngày)` → (bến, tình trạng, QĐ căn cứ, ngày hiệu lực, QĐ sắp tới, ngày sắp tới):
  - xét QĐ chưa huỷ, đã hiệu lực, không bị QĐ đã hiệu lực khác thay thế; lấy nhóm có ngày hiệu lực mới nhất, **không dùng ngày ký để phân xử**;
  - nhóm đó > 1 QĐ → XUNG_DOT; HUY_BO → CAN_XEM; công bố lại mà còn tạm ngừng/chấm dứt cũ chưa bị thay → CAN_XEM;
  - còn lại: DANG_KHAI_THAC, DA_TU_CONG_BO (bến hàng), TAM_NGUNG, CHAM_DUT, HET_HIEU_LUC_GHI_TREN_QD;
  - không có QĐ hiệu lực: SAP_HIEU_LUC (có QĐ tương lai) hoặc **CHUA_CO_DU_LIEU_QD**.
- `qlvt_bx_goi_y_loai(...)` → loại bến gợi ý từ 6 số đo, chỉ để tham khảo; thiếu số đo → NULL.

## 3. Đã thử (bản sao `ql_htkt_thu051`, 09/12/2026)

`cd app && node ../tools/qlvt/thu-067-ban-sao.mjs` → **91 PASS, 0 FAIL** (v1: 57). Bộ thử dừng nếu máy chủ CSDL không phải localhost hoặc tên CSDL không phải bản sao. Gồm:
- cài; cài lại bị từ chối; mọi ràng buộc ở bảng trên;
- cột bất biến (loại bến, bến của QĐ, QĐ bị thay, quy chuẩn biên bản, kỳ báo cáo, bến của khoảng khai thác);
- khoảng ngày: chồng nhau, chạm đúng ngày kết thúc, khoảng liền kề;
- tình trạng theo ngày: QĐ 1214 thay QĐ cũ, QĐ sắp tới, tạm ngừng tương lai, công bố lại có/không thay tạm ngừng, HUY_BO, huỷ nhập sai, xung đột cùng ngày hiệu lực khác ngày ký, bến hàng tự công bố, ngày hết ghi trên văn bản;
- liên kết chéo bến (biên bản, cam kết) bị chặn; báo cáo: phiên bản nhảy/trùng, chỉ tiêu sai loại, trộn tổng và chi tiết, rút ngắn khai thác bỏ rơi báo cáo;
- nhật ký có bản cũ + người sửa; nhật ký không sửa được;
- gợi ý loại: Hoàn Lão = 4, Thanh Hóa = 4;
- hoàn tác: có dữ liệu → từ chối; chỉ có cờ xoá dòng → vẫn từ chối; có cờ hoàn tác riêng → sạch; danh mục có dòng bổ sung → từ chối; rỗng → không cần cờ.

Bản sao sau thử: 0 bảng `qlvt_bx_*`, 0 hàm (kiểm bằng truy vấn `pg_tables`/`pg_proc`).

## 4. Phản biện Codex (1 vòng, 09/12/2026) — Claude tự kiểm từng điểm

Kiểm chứng = đọc đúng dòng mã v1 và lập kịch bản; các điểm đã sửa đều có ca thử ở §3.

| # | Phát hiện | Mức | Kiểm chứng | Xử lý |
|---|---|---|---|---|
| 7 | Sửa cột định danh ở bảng cha (bến của QĐ, loại bến…) qua mặt kiểm tra ở bảng con | BLOCKER | Đúng (trigger v1 chỉ kiểm khi chèn bảng con) | Sửa: trigger bất biến + FK tổng hợp |
| 1, 2 | Hai QĐ cùng ngày hiệu lực được phân xử bằng ngày ký / min() → che xung đột | HIGH | Đúng | Sửa: chỉ dùng ngày hiệu lực; > 1 QĐ → XUNG_DOT |
| 3 | Chuỗi thay thế có thể tạo vòng | HIGH | Đúng (UPDATE thayTheQdId) | Sửa: QĐ bị thay phải nhập trước và hiệu lực không muộn hơn; cột bất biến |
| 4 | Không có cách ghi văn bản huỷ bỏ QĐ (khác nhập sai) | HIGH | Đúng | Sửa: kiểu HUY_BO → CAN_XEM |
| 5 | Công bố lại sau tạm ngừng mà không trỏ QĐ tạm ngừng → báo đang khai thác | HIGH | Đúng | Sửa: → CAN_XEM |
| 6 | Không báo QĐ tương lai khi đang có QĐ hiệu lực | HIGH | Đúng | Sửa: cột qdSapToiId, ngaySapToi |
| 8 | Unique "đang dùng" không chặn chồng khoảng đã đóng | HIGH | Đúng | Sửa: trigger kiểm chồng khoảng [ ] có khoá dòng |
| 9 | Phiên bản báo cáo nhảy số | HIGH | Đúng | Sửa: phải = max + 1, khoá tư vấn |
| 10 | Chỉ tiêu sai loại bến; trộn tổng + chi tiết gây đếm trùng | HIGH | Đúng | Sửa: trigger kiểm |
| 11 | Biên bản/cam kết trỏ QĐ/biên bản của bến khác | HIGH | Đúng | Sửa: FK tổng hợp |
| 14 | Bến hàng tự công bố bị báo "đang khai thác" như QĐ Sở; thiếu ngày tiếp nhận | HIGH | Đúng | Sửa: DA_TU_CONG_BO + ngayTiepNhan |
| 15 | Mốc chuyển tiếp chỉ nằm trong chữ | HIGH | Đúng | Sửa: bảng qlvt_bx_chuyen_tiep |
| 17 | Không có nhật ký sửa; bảng con thiếu daHuy | HIGH | Đúng | Sửa: qlvt_bx_nhat_ky + daHuy mọi bảng |
| 18 | Không lưu tên/địa chỉ nguyên văn trên QĐ | MEDIUM | Đúng (tên trung tâm đã đổi) | Sửa: tenDonViTrongQd, diaChiTrongQd |
| 19 | Hoàn tác không thấy danh mục bổ sung, không khoá bảng danh mục | MEDIUM | Đúng | Sửa: khoá 15 bảng, so số dòng danh mục |
| 20 | Hoàn tác dùng chung cờ xoá dòng | MEDIUM | Đúng | Sửa: cờ riêng qlvt.cho_phep_hoan_tac_067 |
| 21 | Bộ thử có thể nối máy chủ khác theo .env | MEDIUM | Đúng | Sửa: dừng nếu không phải localhost |
| 22 | Thiếu ca thử | MEDIUM | Đúng | Sửa: 57 → 91 ca |
| 12 | Chủ thể trung tâm có thể chọn nhầm phòng ban trong to_chuc | MEDIUM | Đúng | Để tầng ứng dụng lọc (ghi chú trong mã) |
| 13 | Không ép thông báo trước 90 ngày (TT 36 Đ37 k4a) | MEDIUM | Đúng về luật; ép ở CSDL sẽ chặn nhập văn bản cũ | Cảnh báo ở tầng ứng dụng |
| 16 | Chưa cảnh báo cam kết quá hạn | LOW | Đúng | Tầng ứng dụng (suy ra từ ngày) |
| 23 | Tệp gốc (đường dẫn) có thể lộ nếu để thư mục tĩnh | MEDIUM | Đúng | Phục vụ qua API kiểm quyền (tầng ứng dụng) |
| 24 | Ứng dụng nối bằng superuser → trigger chỉ chặn lỗi lập trình | LOW | Đúng, giới hạn toàn hệ thống | Ghi giới hạn trong mã; tách vai trò là việc riêng |

## 5. Còn mở

- Tiêu chí 13 (đường dẫn có mái che): ô gộp của bảng gốc không rõ áp cho loại nào. Biên bản Thanh Hóa loại 4 ghi "không quy định". Cần đối chiếu bản gốc.
- QCVN 114 (bến xe hàng): chưa nạp tiêu chí.
- QĐ công bố TTHC của Bộ và tỉnh: chỉ cần khi làm luồng hồ sơ.
- Tầng ứng dụng: quyền (Phòng QLVT + lãnh đạo sửa; QLKCHT chỉ xem; tệp gốc qua API kiểm quyền), cảnh báo 90 ngày, cam kết quá hạn, lọc chủ thể là trung tâm bến xe, đặt `qlvt.nguoi_sua` mỗi giao dịch.
- Áp CSDL thật: HIGH, hỏi riêng, ngoài giờ, pg_dump trước.

## 6. Tầng API + giao diện (09/12/2026, CHƯA commit, CHƯA áp CSDL thật)

- Hàm thuần `app/lib/qlvt/ben-xe.ts` (kiểm dữ liệu vào, cảnh báo 90 ngày, hạn gửi báo cáo, trạng thái cam kết; đọc số kiểu VN, từ chối số mơ hồ "1.234").
- Máy chủ `app/lib/qlvt/ben-xe-may-chu.ts`: `daCai067()`; quyền xem = QLVT, QLKCHT, lãnh đạo Sở, quản trị (tài khoản xã không xem); quyền ghi = cán bộ QLVT đang hoạt động, quản trị. Mọi ghi trong giao dịch có `set_config('qlvt.nguoi_sua')`, thử lại 40P01/40001; báo cáo giữ khoá tư vấn trước khi tính phiên bản.
- API `app/app/api/qlvt/ben-xe/**` (503 khi chưa cài 067): danh sách/tạo bến, chi tiết/sửa/thao tác (mã, khai thác, đóng khoảng, QĐ, biên bản, cam kết, hoàn thành, huỷ), chủ thể, báo cáo tháng.
- Trang `/dashboard/phong-ql-vt/ben-xe` (+ `[id]`, `bao-cao`); menu trong `sidebar-new.tsx`; liên kết từ trang Quản lý vận tải và trang QLKCHT (chỉ xem). Không trả đường dẫn tệp gốc.
- Đã chạy: `ben-xe.test.ts` 14/14; ESLint 0 lỗi; kiểm kiểu 13 tệp 0 lỗi; `tools/qlvt/thu-ben-xe-may-chu.mjs` 57/57 trên bản sao (bản sao sạch sau thử). CHƯA chạy: giao diện trong trình duyệt, build.
- Phản biện Codex (1 vòng): 10 phát hiện, Claude tự kiểm, sửa cả 10 — #1 bảng báo cáo giữ số cũ khi đổi đơn vị/kỳ (gắn giá trị theo khoá đơn vị|kỳ|gộp, chỉ gửi ô đang hiện); #2 cảnh báo bị ẩn khi form đóng (hiện cạnh nút); #3 số "1.234" mơ hồ (từ chối, yêu cầu ghi rõ); #4 nộp đồng thời bị từ chối (khoá trước max+1, thử đồng thời 3/4); #5 hạn là hạn GỬI, ngày nhận chỉ để đối chiếu; #6 chuyển tiếp không khẳng định khi thiếu QĐ cũ; #7 tài khoản xã gắn phòng vẫn xem (chặn); #8 ngày không có thật → 400; #9 trang chi tiết chưa cài báo rõ thay vì 404; #10 thêm ca thử.

## 7. Đã áp lên CSDL thật (09/12/2026 07:4x, người dùng duyệt "1. Áp tay ngay")

- Sao lưu trước: `C:\Backup_QLHTKT\pre067-20261209003555..dump` (185,3 MB, 1.508 mục; tên theo giờ UTC).
- Áp `app/prisma/migrations_manual/067_qlvt_ben_xe.sql` (giống hệt bản nháp v2, cùng mã băm) bằng script riêng: 443 ms.
- Kiểm sau áp: 15 bảng, `qlvt_067_phien_ban()` = 067_v2, danh mục 17/19/2, 0 bến; `/api/health` 200.
- Đã ghi `067_qlvt_ben_xe.sql` vào sổ AutoDeploy `C:\Troly\deploy\applied_migrations.txt` (bản cũ: `applied_migrations.txt.bak-067`) để lần push sau không áp lại.
- Web đang chạy CHƯA có giao diện bến xe cho đến khi push `main` (cần duyệt riêng).
- Hoàn tác: `067_qlvt_ben_xe_rollback.sql` (chỉ khi chưa có dữ liệu) hoặc khôi phục bản sao lưu trên; nhớ xoá dòng 067 khỏi sổ AutoDeploy.
