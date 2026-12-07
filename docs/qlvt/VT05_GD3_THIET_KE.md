# VT-05 giai đoạn 3: số liệu theo kỳ báo cáo (nghiên cứu và thiết kế)

Ngày 07/12/2026 · Claude Code · Bản 2 (sau Codex 1 vòng, §8 là bản chốt và **thắng** các mục trước nếu khác nhau) · **chưa viết mã, chưa đổi CSDL**.

Nhãn: **VERIFIED** (đã đọc mã hoặc đo CSDL thật ở chế độ chỉ đọc), **INFERRED** (suy luận), **UNKNOWN** (chưa rõ), **PROPOSED** (đề xuất).

Nguồn đầu vào:
- thiết kế gốc `QLVT_BAO_CAO_TU_DONG_THIET_KE.md` §7 (giai đoạn 3 = "Theo kỳ, Doanh nghiệp, Cảnh báo; xuất Excel");
- nghiên cứu chọn kỳ `G:\My Drive\QLVT\NGHIEN_CUU_CHON_KY_BAO_CAO.md` (bản 2, sau Codex 17 điểm);
- các việc đã triển khai VT-06 đến VT-10.

## 1. Kết luận nhanh

1. **Phần lớn giai đoạn 3 gốc đã có** qua VT-06 đến VT-10. Phần còn thiếu thật sự là **số cấp và số hồ sơ trong một kỳ báo cáo bất kỳ**: chọn kỳ theo nhiều kiểu cắt ngày, so với kỳ trước và cùng kỳ năm trước, rồi xuất Excel.
2. **Không cần migration** cho phần này. Dữ liệu theo ngày đã có sẵn trong `qlvt_thong_ke_ngay` và `qlvt_ho_so_ngay` từ giai đoạn 1.
3. **Không dùng cột "Cấp mới" của bảng tổng hợp VT-08b để đếm mọi giấy đã cấp trong kỳ.** Cột đó đếm trên danh sách giấy (đã hiệu chỉnh), nên không gồm giấy đã ra khỏi danh sách. Đo thật trên danh sách gốc (chưa hiệu chỉnh): phù hiệu taxi 2026 ít hơn 33% so với số theo ngày (§3.3). Nguyên nhân (thu hồi, hết hiệu lực…) chưa kiểm chứng.
4. **Điểm chặn:** đến 07/12/2026, **chưa lần đồng bộ nào được công bố** (11 lần chờ duyệt, 1 lần bị từ chối). Mọi trang chỉ hiện số của lần đang công bố, nên trang mới cũng sẽ trống cho tới khi lãnh đạo phòng duyệt lần đầu.

## 2. Đối chiếu giai đoạn 3 gốc với hiện trạng

| Mục gốc | Đã có (VERIFIED, đọc mã) | Còn thiếu |
|---|---|---|
| Theo kỳ | Dashboard: "Cấp mới theo tháng, 12 tháng gần nhất" (tháng lịch, cố định). Bảng tổng hợp VT-08b: có kỳ từ ngày đến ngày, nhưng chỉ tiêu tính trên danh sách giấy | Kỳ bất kỳ, nhiều kiểu cắt ngày, so sánh kỳ, hồ sơ nhận/xong theo kỳ, xuất Excel |
| Doanh nghiệp | VT-06 trang Tổng hợp (DN/HTX theo khu vực, trạng thái; danh sách DN/HTX còn số). VT-07 Danh sách tìm theo số giấy, biển số, MST, tên | Trang hồ sơ **một** đơn vị gom cả 4 loại giấy (đề xuất tùy chọn, §6) |
| Cảnh báo | VT-07 sắp hết hạn 30/60/90 ngày; VT-07.1 quá hạn vẫn ghi hiệu lực, nghi trùng | Cảnh báo chất lượng dữ liệu và vận hành (§6) |
| Xuất Excel | VT-06, VT-07, VT-08b, VT-09 đều có | Excel cho trang Theo kỳ |
| Chốt báo cáo (`qlvt_bao_cao_da_chot` dự kiến) | VT-08b có chốt bảng, bản sửa, kỳ mới, trigger chặn sửa | Chốt cho số theo kỳ: xem câu hỏi Q3 (§7) |

## 3. Dữ liệu thật (VERIFIED, đo 07/12/2026, CSDL thật, kết nối `default_transaction_read_only=on`)

### 3.1 Các lần đồng bộ

- 12 lần, từ 02/12 đến 04/12/2026. Lần #4 `BI_TU_CHOI`, 11 lần còn lại `CHO_DUYET`. **Không có lần đang công bố.**
- Lần #12 (gói `QLVT_SYNC_v3`, kênh PHIEN): 20 dòng phạm vi, 2.932 dòng thống kê theo ngày, 505 dòng hồ sơ theo ngày.

### 3.2 Dữ liệu theo ngày của lần #12

Phạm vi lấy: 01/01/2024 đến 04/12/2026 cho mọi mã. Ngày = **ngày cấp** (giấy) hoặc **ngày nhận / ngày hoàn tất** (hồ sơ), giờ Việt Nam (đọc `tools/qlvt_dongbo_v3.js`).

| Chỉ tiêu | Số ngày có dữ liệu | Ngày đầu | Ngày cuối | Tổng |
|---|---|---|---|---|
| GPKD | 242 | 08/01/2024 | 30/11/2026 | 346 |
| PH_XT (xe tải) | 703 | 02/01/2024 | 03/12/2026 | 5.313 |
| PH_HD (hợp đồng) | 669 | 03/01/2024 | 04/12/2026 | 3.616 |
| PH_TX (taxi) | 236 | 03/01/2024 | 15/10/2026 | 1.306 |
| PH_CD (tuyến cố định) | 359 | 03/01/2024 | 02/12/2026 | 829 |
| PH_DK, PH_CO; PH_DL (biển hiệu xe du lịch, dashboard tách riêng) | — | 01/2024 | **01/2025** | 404, 275, 67 |
| PH_XB, PH_TC, PH_CH, PH_KHONGMA | ít | | | 70, 15, 2, 7 |
| TB (thông báo khai thác tuyến) | 111 | 10/01/2024 | 12/11/2026 | 156 |
| LV, LV_KHAC (liên vận) | 231 + 18 | **06/01/2026** | 03/12/2026 | 6.213 + 20 |
| Hồ sơ gia hạn LV (nhận / xong) | 180 | **07/01/2026** | 03/12/2026 | 322 / 291 |
| Hồ sơ VN–Lào (nhận / xong) | 263 | **05/01/2026** | 04/12/2026 | 6.932 / 6.220 |
| Hồ sơ VN–CPC, VN–Lào–CPC | 17, 45 | 2026 | 2026 | 10/8, 43/14 |

Hệ quả:
- **Liên vận và hồ sơ chỉ có dữ liệu từ đầu 2026** (đã ghi nhận ở nghiên cứu chọn kỳ: mã cơ quan 44 không có bản ghi trước 2026). Không phân biệt được "0" với "chưa có dữ liệu". So sánh cùng kỳ năm 2025 cho các chỉ tiêu này **không có nghĩa** và phải ghi rõ, không hiện số 0 trơn.
- **PH_DK, PH_CO, PH_DL không còn cấp mới sau 01/2025.** INFERRED: thay đổi danh mục phù hiệu khi NĐ 158/2024 có hiệu lực 01/01/2025. Chưa đối chiếu văn bản. Trang vẫn hiện các dòng này, ghi "không phát sinh".
- Lần #12 có **1 phù hiệu xe tải ngày cấp tương lai** (danh sách có giấy XT ngày cấp 05/06/2032). Dữ liệu QLVT nhập sai, nên đưa vào cảnh báo chất lượng dữ liệu.

### 3.3 Số cấp: dữ liệu theo ngày khác danh sách giấy

Kỳ 01/01/2026 đến 30/11/2026, lần #12:

| Loại | Theo ngày (mọi giấy đã cấp) | Danh sách (giấy còn trong danh sách) | Thiếu |
|---|---|---|---|
| PH xe tải | 2.154 | 2.094 | 60 (2,8%) |
| PH hợp đồng | 1.617 | 1.480 | 137 (8,5%) |
| PH tuyến cố định | 249 | 187 | 62 (24,9%) |
| PH taxi | 162 | 109 | 53 (32,7%) |
| GPKD | 80 | 78 | 2 |
| Liên vận | 6.180 | 6.175 | 5 |

Vì vậy:
- "Số giấy theo ngày cấp" lấy từ **dữ liệu theo ngày**. Không gọi là "số TTHC đã giải quyết": giấy và hồ sơ chưa chứng minh quan hệ 1–1.
- "Hiện còn bao nhiêu" lấy từ **danh sách** (VT-07, VT-08b).
- Hai con số trả lời hai câu hỏi khác nhau, nên trang phải ghi định nghĩa ngay dưới tiêu đề cột. Số theo ngày khớp cách đếm của sheet Baocao Excel (người dùng đã chốt "đếm MỌI giấy cấp", VT-04).

### 3.4 Độ ổn định của số kỳ đã qua giữa các lần

Tổng số cấp tháng 10/2026 bằng 1.009 ở cả 11 lần có dữ liệu (02/12 đến 04/12). Đây là bằng chứng hẹp: chỉ trong 3 ngày. Hồ sơ nhập muộn hoặc sửa ngày vẫn có thể làm số của kỳ đã qua thay đổi. Trang và tệp Excel phải ghi **lần nguồn và lúc lấy số**.

## 4. Đề xuất GĐ3a: trang "Số liệu theo kỳ" (PROPOSED, cấp M, không migration)

### 4.1 Chọn kỳ

Nguyên tắc lấy từ nghiên cứu chọn kỳ (đã qua Codex):
- **Từ ngày, đến ngày là nguồn sự thật.** Loại kỳ chỉ sinh ra hai ngày này.
- Loại kỳ 15→14 **bắt buộc nhập kỳ số**, không đoán từ ngày.
- **Tên loại kỳ trung tính**, mô tả cách cắt ngày. Căn cứ pháp lý chỉ hiện ở chú thích khi đã đối chiếu mẫu báo cáo cụ thể.

| Mã | Tên hiển thị | Kỳ số | Từ ngày | Đến ngày | Ghi chú căn cứ (chú thích) |
|---|---|---|---|---|---|
| TC | Tùy chọn | — | nhập | nhập | — |
| N1 | Nửa đầu tháng (01–15) | MM/YYYY | 01 | 15 | Quy ước phòng (INFERRED từ sheet cán bộ) |
| N2 | Nửa cuối tháng (16–cuối tháng) | MM/YYYY | 16 | cuối tháng | Như trên |
| TL | Tháng (01–cuối tháng) | MM/YYYY | 01 | cuối tháng | |
| T15 | Tháng 15→14 | MM/YYYY | 15 tháng trước | 14 | NĐ 09/2019 Đ12 k1 (chưa xác định áp cho báo cáo nào) |
| QL | Quý | Qn/YYYY | đầu quý | cuối quý | |
| Q15 | Quý 15→14 | Qn/YYYY | 15 tháng trước quý | 14 tháng cuối quý | NĐ 09/2019 Đ12 k2 |
| S6 | 6 tháng (01/01–30/06, 01/07–31/12) | 6T1 hoặc 6T2/YYYY | | | TT 37/2023 Đ27 (liên vận, bản hợp nhất 25/VBHN-BXD) |
| S15 | 6 tháng 15→14 | 6T1 hoặc 6T2/YYYY | 15/12 năm trước; 15/06 | 14/06; 14/12 | NĐ 09/2019 Đ12 k3 |
| NL | Năm (01/01–31/12) | YYYY | | | |
| N12 | Năm 01/12→30/11 | YYYY | 01/12 năm trước | 30/11 | TT 36/2024 Đ46 k2 (**cần đối chiếu bản chính thức**) |
| N15 | Năm 15/12→14/12 | YYYY | 15/12 năm trước | 14/12 | NĐ 09/2019 Đ12 k4 |

Kiểm thử bắt buộc (ví dụ từ Codex #15 của nghiên cứu chọn kỳ):
- T15 01/2026 → 15/12/2025–14/01/2026;
- Q15 Q1/2026 → 15/12/2025–14/03/2026;
- S15 6T1/2026 → 15/12/2025–14/06/2026;
- N12 2026 → 01/12/2025–30/11/2026;
- N2 02/2028 → 16/02–29/02/2028 (năm nhuận).

Kiểm tra khi chọn kỳ:
- từ ngày sau đến ngày → lỗi;
- từ ngày sau ngày lấy số → lỗi "kỳ chưa bắt đầu";
- đến ngày sau ngày lấy số → nhãn **"SỐ TẠM TÍNH ĐẾN dd/mm/yyyy"**;
- kỳ ra ngoài phạm vi lấy (`qlvt_pham_vi.tuNgay`, hiện là 01/01/2024) → nhãn "ngoài phạm vi lấy" cho phần thiếu, không hiện số 0.

### 4.2 Bảng số

Hàng là chỉ tiêu, gom theo nhóm:
- Phù hiệu theo mã: XT, HD, CD, TX, TC, XB, DK, CO, DL, CH, KHONGMA, cộng nhóm;
- GPKD;
- thông báo khai thác tuyến;
- liên vận (LV, LV_KHAC);
- hồ sơ theo thủ tục, hai cột nhận / hoàn tất.

| Cột | Cách tính |
|---|---|
| Kỳ này | Tổng theo ngày trong [từ, min(đến, ngày lấy số)] |
| Kỳ trước liền kề | Cùng loại kỳ, kỳ số trước đó. Loại "Tùy chọn": cùng độ dài, liền trước |
| Cùng kỳ năm trước | Lùi 1 năm. Ngày 29/02 lùi thành 28/02 |
| Chênh lệch | Số và %. Mẫu số bằng 0 thì ghi "—" |

Quy tắc hiển thị:
- Kỳ so sánh nằm trước ngày đầu có dữ liệu của nhóm (LV, hồ sơ: 2026) thì ghi **"chưa có dữ liệu"**, không ghi 0, không tính chênh lệch.
- Kỳ so sánh chỉ phủ một phần phạm vi thì ghi "thiếu một phần".
- Kỳ này là "tạm tính" thì cột chênh lệch có chú thích "so kỳ chưa trọn".
- Dưới bảng: định nghĩa từng nhóm (ngày cấp / ngày nhận / ngày hoàn tất; gồm cả giấy sau đó hết hiệu lực), lần nguồn, lúc lấy số, đường dẫn sang Danh sách để xem số "hiện còn".

### 4.3 Nguồn và quyền

- Chỉ đọc **lần đang công bố** (giữ quy tắc của VT-05). Chưa có lần công bố thì hiện như các trang khác, kèm liên kết tới trang Kết quả từng lần để duyệt.
- Có thể chọn **"xem theo lần #N" (chỉ người được duyệt)**: dùng để đối chiếu trước khi duyệt lần đầu. Nhãn đỏ "CHƯA CÔNG BỐ". PROPOSED, xem Q2.
- Quyền xem: `coTheXem` như trang Tổng quan. Không có dữ liệu cá nhân (chỉ số đếm).

### 4.4 Xuất Excel

- Một sheet: tiêu đề, kỳ (mã, kỳ số, từ ngày, đến ngày, nhãn tạm tính), lần nguồn, lúc lấy số, bảng số, định nghĩa.
- Sheet thứ hai: số theo ngày của kỳ, để người dùng tự cộng lại.
- Dùng khoá xuất chung `lib/qlvt/khoa-xuat.ts`; ghi nhật ký xuất như VT-09.

### 4.5 Tệp dự kiến

- `app/lib/qlvt/ky-bao-cao.ts`: hàm thuần sinh ngày từ loại kỳ + kỳ số, kỳ trước, cùng kỳ năm trước; kèm test.
- `app/lib/qlvt/theo-ky.ts`: hàm thuần cộng số, xác định "chưa có dữ liệu / thiếu một phần"; kèm test.
- `app/lib/qlvt/theo-ky-may-chu.ts`: truy vấn (1 câu SQL gom theo chỉ tiêu cho 3 khoảng ngày).
- Trang `app/app/dashboard/phong-ql-vt/so-lieu-qlvt/theo-ky/page.tsx`; route `api/qlvt/theo-ky/xuat`; liên kết từ trang Số liệu QLVT.

Hiệu năng (INFERRED): mỗi lần khoảng 3.400 dòng theo ngày, có khoá chính theo lần; một câu SQL đủ nhanh. Sẽ đo trên bản sao.

## 5. Chốt số theo kỳ (chưa làm, chờ Q3)

Ba cách:

| Cách | Làm gì | Cần migration | Ghi chú |
|---|---|---|---|
| A. Chỉ Excel + nhật ký | Tệp Excel kèm SHA-256 nội dung, ghi vào nhật ký xuất | Không | Đơn giản. Không có bản "chính thức" dùng chung trên web |
| B. Mở rộng bảng tổng hợp VT-08b | Thêm mẫu "số cấp theo kỳ" lấy từ dữ liệu theo ngày; dùng lại chốt, bản sửa, sửa ô có lý do, trigger | Có (065: nới `qlvt_bang_mau_hop_le`, thêm cách tính) | Cấp L. Tận dụng hạ tầng đã kiểm thử |
| C. Bảng mới `qlvt_bao_cao_da_chot` (thiết kế gốc) | Bảng riêng | Có | Trùng chức năng với VT-08b, **không đề xuất** |

Đề xuất (bản 2): A chỉ là **xuất có dấu kiểm tra**, không phải chốt. Việc chốt (B hoặc C) chờ Q3; B không phải tái sử dụng đơn giản (§8 #13).

## 6. Ngoài phạm vi chính, đề xuất tùy chọn

- **Hồ sơ một đơn vị:** gõ MST hoặc tên, thấy cả 4 loại giấy, số xe, giấy sắp hết hạn, liên kết Danh sách đã lọc. Không cần migration (đọc `qlvt_ds_giay` của lần công bố). Cấp M.
- **Cảnh báo dữ liệu và vận hành**, gom vào trang Tổng quan:
  - lần đang công bố cũ hơn N ngày (N do phòng chốt);
  - có lần chờ duyệt quá N ngày;
  - giấy ngày cấp sau ngày lấy số (đo được 1 giấy, năm 2032);
  - `soNgayTuongLai`, `soKhongNgay` khác 0 trong phạm vi (VN–Lào: 9 hồ sơ không có ngày nhận).

  Không cần migration.
- **Chatbot hỏi số QLVT:** để sau. Khi làm thì chatbot dùng chung hàm thuần của GĐ3a, không tự viết truy vấn riêng.

## 7. Câu hỏi cho người dùng

- **Q1.** Lãnh đạo phòng có duyệt lần đồng bộ đầu tiên không? Nếu chưa duyệt thì mọi trang QLVT, kể cả trang mới, đều trống. Lần mới nhất là #12 (04/12/2026).
- **Q2.** Có cho người duyệt xem trang Theo kỳ trên một lần chưa công bố (nhãn đỏ) để đối chiếu trước khi duyệt không?
- **Q3.** Chốt số theo kỳ: chỉ Excel + nhật ký (A), hay cần bản chốt dùng chung, sửa được có lý do (B)?
- **Q4.** Danh sách loại kỳ ở §4.1 có thừa hoặc thiếu không? Sheet Baocao gửi ai (câu hỏi còn mở của VT-04)? Câu trả lời quyết định loại kỳ mặc định.
- **Q5.** Có làm thêm "Hồ sơ một đơn vị" và "Cảnh báo dữ liệu" (§6) không?

## 8. Phản biện Codex vòng 1 (07/12/2026, cấp M) và thiết kế chốt bản 2

Codex đọc tài liệu và mã ở chế độ chỉ đọc; không có CSDL. Claude kiểm chứng từng điểm bằng cách mở đúng tệp:dòng.

| # | Phát hiện | Mức | Kiểm chứng | Xử lý |
|---|---|---|---|---|
| 1 | Không suy "chưa có dữ liệu" từ `qlvt_pham_vi` hay `min(ngay)` | HIGH | **Đúng.** `dong-bo.ts:56` ép mọi phạm vi bắt đầu ≤ 01/01/2024, nên phạm vi luôn là 2024 dù nguồn không có lịch sử | Bỏ quy tắc suy từ dữ liệu. Dùng **bảng mốc độ phủ cấu hình tay** theo nhóm (LV, hồ sơ: từ 01/01/2026, căn cứ thăm dò mã cơ quan 44 ngày 01/12). Ngoài mốc ghi "chưa xác định độ đầy đủ", không ghi 0, không tính chênh lệch |
| 2 | Mã không bắt buộc có thể thiếu trong gói; tổng nhóm thành đủ giả | HIGH | **Đúng.** `dong-bo.ts:61` chỉ bắt buộc 7 chỉ tiêu | Kiểm từng `(nhóm, mã)` có phạm vi trong lần đó; thiếu thì ô ghi "không có trong gói", tổng nhóm ghi "thiếu thành phần" |
| 3 | Ngày lấy số không bảo đảm đủ cả ngày | HIGH | Đúng (suy luận hợp lý) | Kỳ có đến ngày ≥ ngày lấy số → "tạm tính" (≥ thay cho >); hiện giờ bắt đầu và kết thúc lấy |
| 4 | So kỳ chưa trọn với kỳ trọn | HIGH | Đúng | Kỳ tạm tính: **không tính chênh lệch**; chỉ hiện số |
| 5 | Xem lần chưa công bố: ranh giới quyền | HIGH | Đúng (`coTheDuyet` khác `coTheXem`, `dong-bo-may-chu.ts:30,38`) | Mặc định bỏ. Nếu Q2 = có: kiểm phía máy chủ trên trang **và** route xuất (quyền duyệt, trạng thái, niêm phong), nhãn "CHƯA CÔNG BỐ" ở web và Excel, nhật ký |
| 6 | Phương án A không phải chốt | HIGH | Đúng | Đổi tên thành "xuất có dấu kiểm tra" (SHA-256 của byte tệp, lưu trong nhật ký xuất) |
| 7 | "Số cấp = TTHC đã giải quyết" vượt quá bằng chứng; so sánh §3.3 dùng danh sách gốc, `CAP_MOI` dùng danh sách đã hiệu chỉnh | HIGH | **Đúng** (`bang-tong-hop-may-chu.ts:64` gọi nguồn có hiệu chỉnh) | Đã sửa §1, §3.3 |
| 8 | Chênh lệch §3.3 không chắc do thu hồi/hết hiệu lực | MEDIUM | Đúng | Đã ghi "nguyên nhân chưa kiểm chứng" |
| 9 | Cùng kỳ năm trước quanh 29/02 | MEDIUM | Đúng | Kỳ có mã: sinh lại từ cùng loại, kỳ số năm trước. Tùy chọn: lùi từng đầu mút, 29/02 → 28/02, hiện khoảng thực tế |
| 10 | Kỳ trước chưa đặc tả | MEDIUM | Đúng | N1 tháng M → N2 tháng M−1; N2 → N1 cùng tháng; tùy chọn: dài `đến − từ + 1` ngày liền trước. Kiểm kỳ số (tháng 1–12, quý 1–4, 6T1/6T2, năm 2015–2100). Thêm test 12→01, nhuận, 1 ngày, qua năm |
| 11 | Thiếu một phần: cách tính và truyền trạng thái | MEDIUM | Đúng | Trạng thái trên **từng ô** (đủ / tạm tính / thiếu thành phần / chưa xác định độ đầy đủ); không tính chênh lệch nếu một bên không "đủ" |
| 12 | Bản ghi không có ngày | MEDIUM | Đúng (`soKhongNgay`, VN–Lào 9) | Ghi "không có bản ghi có ngày trong kỳ" thay "không phát sinh"; hiện số không ngày theo mã, không phân bổ vào kỳ |
| 13 | B cần đổi khoá nguồn, không đơn giản | MEDIUM | **Đúng** (`064:85` `nguonLanId` → `qlvt_ds_lan`) | Ghi vào §5; đánh giá lại B và C khi có Q3 |
| 14 | PH_DL là biển hiệu xe du lịch; `daDonDong` chỉ áp danh sách | LOW | **Đúng** (`page.tsx:32`) | Đã sửa §3.2. Dữ liệu theo ngày không bị dọn, đọc được ở mọi lần |
| 15 | Excel, múi giờ, hiệu năng, khoá xuất chỉ theo tiến trình | LOW | Đúng (`khoa-xuat.ts:6` biến trong bộ nhớ; PM2 2 tiến trình) | Excel ghi trạng thái từng ô và số theo ngày của **cả ba** khoảng; đọc con trỏ công bố và số trong **một** giao dịch; ngày lấy số tính theo `Asia/Ho_Chi_Minh`; đo trên bản sao gần giới hạn gói |

Thiết kế chốt bản 2 (PROPOSED): GĐ3a như §4 kèm các sửa ở cột "Xử lý". Chỉ đọc lần đang công bố cho tới khi người dùng trả lời Q2. Không chốt số theo kỳ cho tới khi có Q3.

## 9. GĐ3a đã viết mã (07/12/2026, chưa commit, chưa triển khai)

Người dùng trả lời Q1 (07/12/2026): **có, sẽ duyệt** lần đồng bộ đầu. Q2–Q5 chưa trả lời, nên dùng mặc định an toàn:
- Q2: chỉ lần đang công bố;
- Q3: chỉ "xuất có dấu kiểm tra", không chốt;
- Q4: đủ 12 loại kỳ;
- Q5: chưa làm.

**Tệp:**
- `app/lib/qlvt/ky-bao-cao.ts`: sinh kỳ, kỳ trước, cùng kỳ năm trước.
- `app/lib/qlvt/theo-ky.ts`: ô, trạng thái, tổng nhóm, chênh lệch, mốc độ phủ `MOC_DO_PHU`.
- `app/lib/qlvt/theo-ky.test.ts`: 8 test.
- `app/lib/qlvt/theo-ky-may-chu.ts`: một giao dịch REPEATABLE READ, chỉ đọc.
- Trang `/dashboard/phong-ql-vt/so-lieu-qlvt/theo-ky`; route `GET /api/qlvt/theo-ky/xuat`. Route ghi nhật ký `QLVT_XUAT_THEO_KY` kèm SHA-256 của byte tệp, dùng khoá xuất chung, trả 409 nếu lần công bố đổi so với lúc xem.
- Liên kết "Theo kỳ báo cáo" trên trang Số liệu QLVT.

**Kiểm (VERIFIED):**
- `npm test` 460/460; ESLint 7 tệp sạch; kiểm kiểu giới hạn 7 tệp 0 lỗi.
- Chạy thử hàm thuần trên số theo ngày của lần #12, CSDL thật, giao dịch chỉ đọc: 13/13 số và trạng thái khớp phép đo độc lập (ví dụ PH tải 01/01–30/11 = 2.154; tải tháng 10 cắt 15→14 = 352; taxi năm 01/12→30/11 = 202; LV năm trước "chưa xác định"; tháng 12 "tạm tính").
- Giao dịch Prisma: `transaction_isolation = repeatable read`, `transaction_read_only = on`.

**NOT_RUN:**
- xem trang và tải Excel qua HTTP: chưa triển khai, chưa lần nào công bố;
- đo tải gần giới hạn gói.

**Codex vòng mã (cấp M):** 5 phát hiện, kiểm chứng bằng đọc mã, đúng cả 5, đã sửa:

| # | Phát hiện | Mức | Xử lý |
|---|---|---|---|
| 1 | Route Excel không dùng khoá xuất chung | HIGH | Dùng `giuKhoaXuat` / `traKhoaXuat`, trả 429 |
| 2 | Sheet "Số theo ngày" có dòng ngoài ba khoảng | MEDIUM | Lọc theo ba khoảng (cắt tại ngày lấy số), thêm cột "Thuộc kỳ" |
| 3 | Tệp có thể khác lần đang xem | MEDIUM | Liên kết mang `lan`; khác lần đang công bố thì trả 409 |
| 4 | Tham số lặp xử lý khác nhau giữa trang và route | LOW | Cả hai đều từ chối |
| 5 | Mẫu số 0 không hiện "—%" | LOW | Hiện `(—%)` trên trang và Excel |
