# Nghiên cứu bổ sung bảng để hoàn thiện CSDL QLVT

Ngày 07/12/2026 · Claude Code · Bản 2 (sau Codex 11 điểm; §7 là bản chốt, **thắng** §4 nếu khác) · **chỉ nghiên cứu, chưa viết migration, chưa đổi CSDL**.

Phạm vi: các bảng `qlvt_*` (phân hệ số liệu QLVT, migration 061–064) và bản nháp 060 (tập huấn lái xe, VT-02). Không rà các phân hệ khác của HTKT.

Nhãn: **VERIFIED** (đọc mã hoặc đo CSDL thật, kết nối `default_transaction_read_only=on`), **INFERRED**, **UNKNOWN**, **PROPOSED**.

## 1. Kết luận nhanh

1. **Chưa phát hiện thiếu bảng cho các chức năng đã khảo sát** (trang VT-05 đến VT-11). Chưa rà chỉ mục theo truy vấn và chính sách lưu giữ token, nhật ký (§7 #10).
2. **Lỗ hổng lớn nhất là chưa có lịch sử từng giấy.** Mỗi lần đồng bộ chép lại trọn danh sách khoảng 16.200 giấy. Danh sách cũ bị dọn sau 2 lần, nên **mất luôn** dấu vết "giấy này có từ lần nào, mất khỏi QLVT lần nào". Đo thật: so hai đầu lần #6 và #12 theo khoá, chênh lệch ròng chỉ 20 giấy trên khoảng 16.240 (§3.2). Đề xuất **B1**: bảng lịch sử giấy theo khoảng lần.
3. **Danh sách của lần chờ duyệt không bao giờ được dọn.** Hiện có 7 danh sách (23 MB) vì chưa lần nào được duyệt. Đồng bộ mỗi ngày mà không duyệt thì tăng khoảng 3,3 MB một lần, không có giới hạn. Đề xuất **B2** (quy tắc giữ, không phải bảng mới).
4. Hai bảng khác chờ quyết định nghiệp vụ: **chốt số theo kỳ** (Q3 của VT-11) và **tập huấn lái xe** (nháp 060). Danh mục mã và người điều hành vận tải **không đề xuất** (§5).

## 2. Hiện trạng (VERIFIED, 07/12/2026)

| Bảng | Dòng (ước) | Dung lượng | Vai trò |
|---|---|---|---|
| `qlvt_lan_dong_bo` | 12 | 112 kB | Mỗi lần đồng bộ, trạng thái duyệt |
| `qlvt_pham_vi`, `qlvt_thong_ke_ngay`, `qlvt_ho_so_ngay` | 200 / 32.219 / 5.043 | 4,7 MB | Số theo ngày, theo lần |
| `qlvt_so_hien_tai`, `qlvt_so_theo_don_vi` | 2.146 / 14.424 | 2,8 MB | Số tại thời điểm lấy, theo lần |
| `qlvt_ds_lan`, `qlvt_ds_giay` | 7 / 113.731 | **23 MB** | Danh sách từng giấy, theo lần |
| `qlvt_hc_giay`, `qlvt_vt08_nhat_ky` | ít | | Hiệu chỉnh của lãnh đạo phòng (theo khoá giấy) |
| `qlvt_bang_th`, `_hang`, `_o` | ít | | Bảng tổng hợp tự lập, chốt |
| `qlvt_token`, `qlvt_phien_hien_hanh`, `qlvt_phien_lich_su` | ít | | Quyền đồng bộ, con trỏ công bố |

Toàn CSDL `ql_htkt` 518 MB. Đã áp 061, 062, 063, 064 (có hàm dấu phiên bản `qlvt_06x_phien_ban`). Bản nháp 060 (9 bảng `tap_huan_*`) chưa áp.

Quy tắc dọn danh sách (`app/lib/qlvt/danh-sach-may-chu.ts:135`): mỗi lần nhận gói thì xoá dòng giấy của các lần cũ. Giữ lại:
- lần đang công bố;
- **mọi lần `CHO_DUYET`**;
- lần vừa nhận;
- thêm `SO_DS_GIU_THEM = 2` lần mới nhất.

## 3. Số đo

### 3.1 Khoá giấy (`qlvt_khoa_giay`, migration 063)

Lần #12: 16.248 giấy, **không giấy nào thiếu khoá**, 2 phù hiệu trùng khoá (các giấy "nghi trùng" của VT-07.1).

### 3.2 Biến động giữa các lần (so theo khoá)

| Khoảng | Mới xuất hiện | Mất khỏi danh sách |
|---|---|---|
| Lần #6 (03/12 17:09) → #12 (04/12 13:43) | PH 4, LV 1 | PH 15 |
| Lần #11 → #12 | 0 | 0 |

Đây là chênh lệch ròng giữa hai đầu khoảng, theo khoá. Không phát hiện được giấy mất rồi xuất hiện lại, hay giấy đổi trường mà giữ khoá. Khoảng đo chỉ khoảng 20 giờ. Biến động theo tuần, tháng: **UNKNOWN**. Có thể suy gần đúng từ số cấp theo ngày: khoảng 30 giấy cấp mỗi ngày làm việc trong năm 2026.

## 4. Đề xuất

### B1. Lịch sử giấy theo khoảng lần (PROPOSED, cấp L, migration 065)

Mục đích: trả lời được các câu hỏi "giấy nào mới xuất hiện hoặc biến mất giữa hai lần", "giấy X có trên QLVT từ khi nào", "đầu kỳ có bao nhiêu giấy". Giữ được câu trả lời cả khi danh sách gốc đã dọn.

Lược đồ phác thảo:

```
qlvt_giay_ls (
  id            bigint identity PK,
  khoa          text   NOT NULL,          -- qlvt_khoa_giay(...)
  loai          text   NOT NULL CHECK (loai IN ('PH','GPKD','QT','LV')),
  vanTay        text   NOT NULL,          -- md5 các trường nghiệp vụ (số, biển, MST, tên, loại đơn vị, khu vực, mã, ngày cấp, hết hạn...)
  duLieu        jsonb  NOT NULL,          -- ảnh các trường như qlvt_ds_giay (không thêm trường cá nhân)
  tuLanId       bigint NOT NULL REFERENCES qlvt_lan_dong_bo,
  denLanId      bigint     REFERENCES qlvt_lan_dong_bo,  -- null = còn ở lần mới nhất đã ghi
  lanCuoiThayId bigint NOT NULL,          -- lần gần nhất còn thấy
  UNIQUE (khoa) WHERE denLanId IS NULL    -- mỗi khoá chỉ một phiên bản mở
)
```

Quy tắc:
- **Chỉ ghi khi một lần được CÔNG BỐ**, không ghi khi nhận gói, để lịch sử là chuỗi các lần đã duyệt.
  - Khoá mới → mở phiên bản.
  - Khoá còn, vân tay đổi → đóng bản cũ, mở bản mới.
  - Khoá không còn → đóng bản (`denLanId` = lần công bố).
- **Khoá trùng trong một lần** (hiện có 2): không gộp. Ghi một bản cho mỗi khoá kèm số bản trùng, hoặc bỏ qua và ghi cảnh báo. Cần chốt cách làm.
- **Công bố lại một lần cũ hơn** (con trỏ quay lui): phải chặn, hoặc định nghĩa lại cách tính. Cần chốt cách làm; Codex nên soi điểm này.
- Bất biến như các bảng 061–064: trigger chặn sửa và xoá, chỉ hàm công bố được ghi.
- Ước lượng: khoảng 16.300 bản mở đầu tiên, thêm khoảng 10.000 bản mỗi năm (INFERRED từ số cấp). Dưới 20 MB mỗi năm.

Tác động tới mã:
- hàm công bố (`nhan-goi.ts` / duyệt) thêm bước đối chiếu;
- trang mới "Biến động giữa hai lần";
- VT-11 có thể thêm cột "Đầu kỳ còn trên QLVT" khi có lịch sử.

Rủi ro: thêm việc vào giao dịch công bố (đối chiếu khoảng 16.000 dòng, INFERRED dưới 1 giây, phải đo). Khoá giấy đổi định nghĩa thì lịch sử đứt đoạn.

### B2. Giới hạn danh sách của lần chờ duyệt (PROPOSED, cấp M, không cần bảng)

- Giữ danh sách của **K lần chờ duyệt mới nhất** (đề xuất K = 3). Lần chờ duyệt cũ hơn vẫn giữ số tổng hợp và số theo ngày; chỉ dọn dòng giấy và ghi rõ "danh sách đã dọn, cần đồng bộ lại nếu muốn duyệt".
- Duyệt một lần đã dọn danh sách: trang VT-07 vẫn chỉ đọc lần công bố có danh sách. Cần kiểm luồng duyệt có cần danh sách hay không (UNKNOWN, phải đọc `nhan-goi.ts`).
- Hiện tại: khi lãnh đạo phòng duyệt lần đầu (người dùng đã đồng ý 07/12), lần chạy kế tiếp vẫn **không** dọn được các lần chờ duyệt cũ. Phải từ chối hoặc huỷ chúng, hoặc làm B2.

### B3. Chốt số theo kỳ (chờ Q3 của VT-11)

Nếu cần bản chốt dùng chung:
- mở rộng `qlvt_bang_th` (VT-08b): nới hàm kiểm mẫu, cho `nguonLanId` trỏ `qlvt_lan_dong_bo` thay vì `qlvt_ds_lan`;
- hoặc tạo bảng riêng `qlvt_bao_cao_ky` lưu ảnh chụp số theo kỳ (kỳ, lần nguồn, giá trị, trạng thái ô, người chốt).

Đánh giá cụ thể khi người dùng trả lời Q3.

### B4. Tập huấn lái xe (bản nháp 060, VT-02)

9 bảng `tap_huan_*` đã soạn và qua Codex nhiều vòng, nhưng chưa có trang dùng và chưa áp. Đây là việc riêng, cần người dùng chọn có làm tiếp không. Không gộp vào 065.

## 5. Không đề xuất (và lý do)

| Ý tưởng | Lý do không làm |
|---|---|
| Bảng danh mục mã (loại phù hiệu, thủ tục, loại kỳ, mốc độ phủ) | Mã đã được kiểm bằng CHECK trong CSDL và hằng số trong mã có test. Đưa vào bảng thì phải đồng bộ hai nơi. Mốc độ phủ là quyết định có căn cứ, nên để trong mã (qua review, git) |
| Bảng doanh nghiệp, phương tiện "gốc" | Suy được từ danh sách hoặc từ B1. Dữ liệu gốc thuộc QLVT; phần mềm Sở chỉ thống kê một chiều (người dùng chốt 02/12) |
| Lưu người điều hành vận tải, đơn vị KDVT đầy đủ | Có số CMND/CCCD, mà tiện ích hiện không lấy. Không lưu giấy tờ cá nhân nếu không có yêu cầu và quyền rõ |
| Bỏ lưu số theo ngày theo từng lần | Nhỏ (khoảng 3.400 dòng mỗi lần) và cần để so số giữa các lần (VT-10) |

## 6. Câu hỏi cho người dùng

- **C1.** Làm B1 (lịch sử giấy, migration 065, cấp L) không?
- **C2.** Làm B2 (giới hạn danh sách lần chờ duyệt) không? Nếu có thì K bằng mấy?
- **C3.** Trước khi duyệt lần đầu: 10 lần chờ duyệt còn lại xử lý thế nào? Từ chối có lý do, hay để B2 dọn?
- **C4.** Bản nháp 060 tập huấn lái xe: làm tiếp hay gác lại?

## 7. Phản biện Codex (1 vòng, cấp M) và bản chốt

Claude kiểm chứng bằng cách mở đúng tệp:dòng.

| # | Phát hiện | Mức | Kiểm chứng | Xử lý |
|---|---|---|---|---|
| 1 | B1 "ghi lúc công bố" không có dữ liệu: lần `OK` chuyển con trỏ ngay khi nhận gói tổng hợp, danh sách giấy tới sau bằng giao dịch riêng | BLOCKER | **Đúng** (`nhan-goi.ts:215`; `danh-sach-may-chu.ts:103`) | Thiết kế lại B1 theo **quan sát** (bên dưới) |
| 2 | B2: route duyệt không kiểm `daDonDong`; duyệt lần đã dọn làm VT-07 mất danh sách; gửi lại không khôi phục | HIGH | **Đúng** (route duyệt chỉ kiểm trạng thái, niêm phong, thời điểm) | B2 phải kèm **chặn duyệt lần đã dọn danh sách**; thông báo "đồng bộ lần mới" |
| 3 | Khoá trùng: một bản mở mỗi khoá không giữ được hai ảnh khác nhau | HIGH | Đúng | Mô hình đa tập: khoá + vân tay là đơn vị; khoá có nhiều vân tay trong một lần thì gắn cờ `MO_HO`, như cách VT-08a xử lý |
| 4 | Đổi định nghĩa khoá ảnh hưởng cả hiệu chỉnh `qlvt_hc_giay` | HIGH | Đúng (`hieu-chinh-may-chu.ts:49`) | Lưu `phienBanKhoa`; đổi khoá = migration riêng có ánh xạ được duyệt, không tự nối |
| 5 | Không khôi phục được lịch sử trước lần #6 | HIGH | Đúng | Ghi rõ **mốc bắt đầu quan sát**; trước đó là "không biết", không dựng giả |
| 6 | Khoảng theo `lanId` không biểu diễn được quay lui (`QUAY_VE`) | HIGH | **Đúng** (`061:533`) | Theo quan sát, thứ tự là `lucKetThucLay`; tách hẳn khỏi con trỏ công bố |
| 7 | Bất biến mâu thuẫn với cập nhật `denLanId`; vân tay chưa đặc tả; cú pháp UNIQUE ... WHERE | MEDIUM | Đúng | Chỉ hàm ghi được đóng khoảng; vân tay có phiên bản, chuẩn hoá rõ; dùng partial unique index |
| 8 | "99,8% mỗi lần lặp lại" vượt quá số đo | MEDIUM | Đúng | Đã sửa §1, §3.2 |
| 9 | Dung lượng, thời gian là giả thuyết; duyệt có timeout 15 giây | MEDIUM | Đúng (route duyệt `timeout: 15_000`) | Ghi lịch sử ở giao dịch nhận danh sách, không ở giao dịch duyệt; đo trên bản sao trước khi chốt |
| 10 | "Đủ, chặt" vượt phạm vi; thiếu đánh giá lưu giữ token/nhật ký | MEDIUM | Đúng | Đã thu hẹp §1; lưu giữ là câu hỏi C5 |
| 11 | Mô tả quy tắc dọn chưa chính xác | LOW | Đúng | Dọn chạy khi **nhận thành công danh sách**; 2 bản giữ thêm chọn sau khi đã loại lần công bố, lần chờ duyệt và lần vừa nhận |

### B1 bản 2: lịch sử giấy theo quan sát (PROPOSED, cấp L)

- **Ghi khi nhận thành công một danh sách** (cùng giao dịch chèn `qlvt_ds_giay`), không phụ thuộc duyệt hay công bố. Mỗi danh sách là một **quan sát** QLVT tại `lucKetThucLay`.
- Bảng `qlvt_giay_quan_sat`, mỗi dòng gồm:
  - khoá, loại, phiên bản khoá, vân tay (có phiên bản), ảnh trường (jsonb, không thêm trường cá nhân);
  - `thayDauLanId`, `thayCuoiLanId`, `matTaiLanId` (quan sát đầu tiên không còn thấy);
  - cờ `MO_HO` khi khoá có nhiều vân tay trong một quan sát.
- **Thứ tự theo `lucKetThucLay`.** Danh sách tới có thời điểm lấy cũ hơn quan sát mới nhất đã ghi thì **không cập nhật lịch sử**, chỉ ghi cảnh báo. Lịch sử là đơn điệu, không bị con trỏ quay lui ảnh hưởng.
- Trang đọc lịch sử chỉ hiện các thay đổi đến **thời điểm lấy của lần đang công bố**, để không lộ số của lần chưa duyệt.
- **Mốc bắt đầu quan sát** = danh sách đầu tiên được ghi sau khi cài. Dựng lại từ các danh sách còn giữ (#6 đến #12) nếu người dùng đồng ý, kèm nhãn nguồn. Trước mốc đó là "không biết".
- Dọn `qlvt_ds_giay` giữ nguyên; lịch sử không phụ thuộc dòng đã dọn.
- Còn mở trước khi viết migration: danh sách trường đưa vào vân tay; đo thời gian đối chiếu khoảng 16.000 dòng trong giao dịch nhận (hiện có khoá xuất, timeout); ước lượng dung lượng bằng đo thật.

### Việc cần làm ngay khi duyệt lần đầu (VERIFIED từ mã)

Route duyệt từ chối duyệt lần có thời điểm lấy không mới hơn phiên hiện hành (`CU_HON_PHIEN`). Khi lãnh đạo phòng duyệt **lần mới nhất (#12)**, các lần #1 đến #11 chỉ còn từ chối được, và danh sách của chúng vẫn bị giữ cho tới khi bị từ chối. Vì vậy nên:
1. duyệt #12;
2. từ chối các lần chờ duyệt còn lại, có lý do (ví dụ "đồng bộ thử, đã duyệt lần #12").

Lần nhận danh sách kế tiếp sẽ dọn được.

**Câu hỏi bổ sung:** **C5.** Có cần quy định thời hạn lưu cho token đã thu hồi, nhật ký đồng bộ và số theo từng lần không? Hiện chưa có quy định, và CSDL chặn xoá.

## 8. Nháp migration 065 và phản biện Codex (cấp L)

Tệp: `docs/database/nhap/065_qlvt_lich_su_giay.NHAP.sql` (NHÁP v2) và `065_qlvt_lich_su_giay_rollback.NHAP.sql`. Chưa áp CSDL thật, chưa nối mã nhận danh sách.

### 8.1 Codex vòng 1 (10 điểm) và kiểm chứng

| # | Phát hiện | Mức Codex | Kiểm chứng | Xử lý trong v2 |
|---|---|---|---|---|
| 1 | Dọn danh sách chạy song song giữa lúc kiểm `daDonDong` và lúc đọc dòng | HIGH | Đúng một phần: luồng ứng dụng đã có khoá tư vấn chung (`danh-sach-may-chu.ts:104`) nên chỉ xảy ra khi dựng lại chạy ngoài luồng. Thực tế MEDIUM | `SELECT ... FOR SHARE` dòng `qlvt_ds_lan`; thử hai phiên thật: phiên dọn bị `lock timeout` |
| 2 | Biến giao dịch không chứng minh lệnh đến từ hàm ghi | HIGH | Đúng, nhưng VERIFIED 07/12: ứng dụng nối CSDL bằng `postgres` (superuser), nên `SECURITY DEFINER` không thêm gì | Ghi giới hạn ở đầu tệp; thêm chặn quan sát có `lucLay` giả và chặn mở bản tại quan sát không áp dụng. Tách vai trò ít quyền là việc riêng toàn hệ thống |
| 3 | Khoảng trống triển khai / dựng lại | HIGH | Đúng (thủ tục) | Mục TRIỂN KHAI đầu tệp |
| 4 | `soBanCuoi`/`moHo` bị ghi đè nên không dựng lại được trạng thái tại lần công bố | HIGH | Đúng | `soBan` vào danh tính, bản bất biến trừ một lần đóng; mơ hồ suy ra bằng `qlvt_ls_tai(lan)` |
| 5 | Dòng thiếu khoá làm bản cũ bị đóng như "mất" | HIGH | Đúng về logic; CSDL thật 07/12: 7 danh sách, 0 dòng thiếu khoá | Quan sát có dòng thiếu khoá → `apDung = false`, lý do `THIEU_KHOA` |
| 6 | Cùng `lucLay` phụ thuộc thứ tự đến | MEDIUM | Đúng | Thứ tự `(lucLay, lanDongBoId)` ở hàm ghi, trigger và `qlvt_ls_tai` |
| 7 | Dựng lại trong một giao dịch giữ khoá lâu | MEDIUM | Đúng | Mỗi danh sách một giao dịch, chạy lại an toàn |
| 8 | Thời hạn lưu, quyền đọc | MEDIUM | Đúng, còn mở | Câu hỏi C5; không ghi dữ liệu thật trước khi chốt |
| 9 | Va chạm md5 gộp hai ảnh | MEDIUM | Xác suất rất thấp nhưng sửa rẻ | So khớp bằng `jsonb =`, md5 chỉ là chỉ mục; va chạm cùng khoá → lỗi chỉ mục duy nhất |
| 10 | Thứ tự hoàn tác, `lock_timeout` | MEDIUM | Đúng | Ghi trong cả hai tệp |

Chạy thử v2 (bản sao `ql_htkt_thu051`, áp 061–065 rồi hoàn tác): **39/39 đạt**, gồm trạng thái tại quan sát 901/902 không lộ quan sát sau, đổi số bản, `CU_HON` cùng giờ, `THIEU_KHOA`, khoá `FOR SHARE` hai phiên, giả biến. 16.000 giấy lần đầu 2,1 s, lượt thường ngày 1,4 s, 9,4 MB cho ~16.000 bản.

### 8.2 Codex vòng 2 (4 điểm) và kiểm chứng

| # | Phát hiện | Mức Codex | Kiểm chứng | Xử lý |
|---|---|---|---|---|
| 1 | Hướng dẫn "lần công bố → quan sát áp dụng gần nhất" trả trạng thái cũ như trạng thái tại lần bị bỏ qua (`CU_HON`, `THIEU_KHOA`) | HIGH | Đúng (đọc mã) | `qlvt_ls_tai` chỉ nhận đúng quan sát áp dụng, còn lại báo lỗi "không xác định"; quy tắc hiển thị cho tầng ứng dụng ghi tại hàm |
| 2 | Mã lần sai và tập giấy rỗng trả giống nhau | MEDIUM | Đúng | Cùng cách sửa #1 (lỗi `no_data_found` có lý do) |
| 3 | `THIEU_KHOA` kéo dài làm lịch sử đứng yên mà nhận danh sách vẫn báo thành công | MEDIUM | Đúng (tích hợp) | Yêu cầu khi nối mã: đưa `BO_QUA` + lý do vào `canhBao` của lượt nhận và nhật ký; ngưỡng cảnh báo lặp lại do vận hành chốt |
| 4 | Chưa đo tốc độ đọc | MEDIUM | Đúng | Đo bản sao: `qlvt_ls_tai` 15.990 bản trong 188 ms; 6 bản 3 ms |

Codex xác nhận: thứ tự `(lucLay, lanDongBoId)` nhất quán; không thấy chu trình deadlock giữa nhận/dọn và dựng lại; đóng trước khi mở nên đổi số bản không vướng chỉ mục duy nhất. Chạy lại: **44/44 đạt**.

**Còn lại trước khi đưa vào `migrations_manual` (cần người dùng duyệt):** chốt C5 (thời hạn lưu, ai được xem lịch sử); duyệt dựng lại #6–#12; viết mã gọi `qlvt_ls_ghi` trong `danh-sach-may-chu.ts` kèm cảnh báo `BO_QUA`; nên xử lý B2 và duyệt #12 trước để danh sách chờ duyệt được dọn.

## 9. QV-07: nối mã nhận danh sách với 065 (08/12/2026, cấp L, Codex 2 vòng)

Đầu vào đã có: C5 trả lời 08/12 (DECISIONS: dữ liệu đồng bộ lưu vĩnh viễn; ai xem lịch sử tạm PROPOSED người duyệt + admin); 066 (B2) đã ở `migrations_manual`.

**Đã làm (chưa áp CSDL thật, chưa commit):**
- `app/lib/qlvt/danh-sach-may-chu.ts`: `PHIEN_BAN_065`, `daCai065`, `ghiLichSuGiay`, `canhBaoLichSu`. `nhanDanhSach` gọi `qlvt_ls_ghi` sau `chenDong`, trước bước dọn, **chỉ khi CSDL có dấu `065_v2`** → mã lên trước migration vẫn nhận như cũ. `BO_QUA` → cảnh báo đầu tiên trả người đẩy (chỉ mã lý do + câu chung) + `auditLog.detail.lichSu` (lý do đầy đủ); gửi lại cùng gói trả lại cảnh báo đó.
- Nháp 065 (vẫn `065_v2`, không đổi đối tượng CSDL): tệp giữ khoá vận hành `qlvt_dong_bo` khi cài; mục TRIỂN KHAI viết lại (dừng nhận từ trước khi áp tới hết dựng lại; kiểm `qlvt_ls_quan_sat` rỗng trước khi dựng; dựng từng lần giữ cùng khoá, phải `AP_DUNG`); mục KHOẢNG TRỐNG CHẤP NHẬN; hoàn tác không cần gỡ mã (rollback xoá dấu phiên bản).
- Bộ thử trong kho `tools/qlvt/thu-065-ban-sao.mjs` (khôi phục từ bộ 07/12 ở thư mục tạm): áp 061→062→063→064→**066**→065 trên `ql_htkt_thu051`, **63/63** (chạy 2 lần liên tiếp), hoàn tác hết. Gồm: ca SQL cũ; lớp ứng dụng; tương tác 066 (dọn danh sách sau khi ghi lịch sử, trạng thái tại lần đó giống hệt); tích hợp `nhanDanhSach` với `Request` + gói `QLVT_DS_v1` thật (không qua route/xác thực); lỗi SAU `qlvt_ls_ghi` → hoàn tác toàn bộ (có dấu chứng minh lỗi xảy ra sau khi đã ghi quan sát); áp 065 khi có lượt nhận giữ khoá → lỗi khoá, chưa cài gì. Thời gian: 16.000 giấy lần đầu ~2,0 s, thường ngày ~1,4 s.

**Codex vòng 1 (5 điểm) — kiểm chứng:**

| # | Phát hiện | Mức | Kiểm chứng | Xử lý |
|---|---|---|---|---|
| 1 | Dựng lại sau khi đã có lượt nhận mới → CU_HON, mất hẳn khả năng dựng | HIGH | Đúng (đọc `qlvt_ls_ghi`: so với quan sát áp dụng mới nhất) | TRIỂN KHAI: dừng nhận tới hết dựng lại |
| 2 | `BO_QUA` để khoảng trống không khôi phục (danh sách gốc vẫn bị dọn) | HIGH | Đúng về sự thật; là lựa chọn thiết kế | Ghi KHOẢNG TRỐNG CHẤP NHẬN; giữ danh sách THIEU_KHOA = đổi 062/066 → việc riêng, trình người dùng |
| 3 | Gửi lại mất cảnh báo; lý do lộ mã/thời điểm lần khác | MEDIUM | Đúng (`daGuiTruoc` trả `[]`; `lyDo` chứa mã lần) | `canhBaoLichSu` + đọc lại quan sát khi gửi lại |
| 4 | Bộ thử chưa đi trọn luồng nhận, chưa thử lỗi sau ghi lịch sử | MEDIUM | Đúng | Thêm phần tích hợp `nhanDanhSach` |
| 5 | Nhãn thử mạnh hơn điều kiện | LOW | Đúng | So nội dung trước/sau dọn; kiểm đúng thông báo 066 |

**Codex vòng 2 (5 điểm) — kiểm chứng:**

| # | Phát hiện | Mức | Kiểm chứng | Xử lý |
|---|---|---|---|---|
| 1 | Lượt nhận ĐANG chạy (tới 120 s) vẫn chen được sau khi áp 065 | HIGH | Đúng (suy luận từ thời hạn giao dịch; dừng bấm không dừng lượt đang chạy) | 065 tự giữ khoá `qlvt_dong_bo` (mã nhận dùng try-lock → 503); thử: đang giữ khoá thì áp 065 lỗi sau 5 s, chưa cài gì; kiểm quan sát rỗng trước khi dựng |
| 2 | Ghi chú "khoảng trống chấp nhận" không thay quyết định người dùng | MEDIUM | Đúng | Liệt kê 4 điểm phải trình khi xin duyệt áp (dưới) |
| 3 | Ca lỗi sau ghi lịch sử chưa chứng minh lỗi đến đúng chỗ; chỉ đếm dòng | MEDIUM | Đúng | Dấu `setval` trong trigger thử khi thấy quan sát 912; so băm trạng thái từng bản + dấu dọn mọi danh sách + audit |
| 4 | Dọn đồ thử nuốt lỗi; xoá audit theo mã cố định | MEDIUM | Đúng | Dấu user-agent riêng mỗi lần chạy, chỉ xoá theo dấu; lỗi dọn tính trượt; phát hiện đồ thử sót thì dừng |
| 5 | Nhãn "đầu-cuối" rộng hơn thực tế | LOW | Đúng (không qua route/xác thực) | Đổi tên "tích hợp nhanDanhSach" |

Codex xác nhận không thấy lỗi: vị trí gọi (sau chèn, trước dọn; gửi lại/QUA_CU/LECH_SO thoát trước), không có `BO_QUA` với `lyDo` null, thứ tự hoàn tác khớp rollback.

**Trước khi áp 065 vào CSDL thật (HIGH, cần người dùng duyệt riêng), phải chốt:**
1. Có dựng lại từ các danh sách còn giữ không (mốc bắt đầu lịch sử).
2. Chấp nhận khoảng trống `BO_QUA` (đặc biệt `THIEU_KHOA`) hay làm việc riêng giữ danh sách đó khỏi bị dọn.
3. Ai xem lịch sử (tạm PROPOSED người duyệt + admin; chưa có trang đọc).
4. Lưu vĩnh viễn cả ảnh giấy (tên đơn vị, biển số) trong `qlvt_ls_giay` — khác `qlvt_ds_giay` vốn bị dọn.
Còn NOT_RUN: route `/api/qlvt/danh-sach` thật (xác thực token/phiên) với 065; chưa có trang đọc lịch sử.

→ Cả 4 điểm đã chốt 08/12/2026 (DECISIONS), xem §10.

## 10. 065 v3 theo 4 điểm người dùng chốt (08/12/2026, cấp L, Codex 1 vòng)

**Quyết định:** (1) CÓ dựng lại từ danh sách còn giữ; (2) giữ danh sách gốc có dòng thiếu khoá khỏi bị dọn; (3) người xem lịch sử = người duyệt đồng bộ + admin; (4) ảnh giấy lưu 10 năm tính từ quan sát giấy biến mất, tự xoá hằng tháng.

**Đã làm (chưa áp CSDL thật, chưa commit):**
- Nháp 065 lên `065_v3`: hàm `qlvt_ls_moc_xoa()` (now() − 10 năm); bảng nhật ký `qlvt_ls_xoa` (chỉ ghi qua hàm, không sửa/xoá/truncate); hàm `qlvt_ls_xoa_qua_han()` (khoá `qlvt_ls_ghi`; ≤1 lần/30 ngày, trả NULL nếu chưa tới hạn; xoá tối đa 50.000 bản ĐÃ ĐÓNG có quan sát "mất" cũ hơn mốc; luôn ghi nhật ký); nhánh DELETE của `qlvt_ls_giay_bv` chỉ cho xoá đúng loại bản đó khi đang trong hàm; `qlvt_ls_tai` từ chối quan sát cũ hơn mốc xoá ("không bảo đảm còn đủ"); `qlvt_ls_giu_ds(lan)` (quan sát có `soThieuKhoa > 0` và chưa quá 10 năm) + trigger `qlvt_ds_lan_giu_thieu_khoa` trên `qlvt_ds_lan` chặn dọn. Quan sát (chỉ số đếm) giữ mãi. Rollback gỡ trigger trên `qlvt_ds_lan` trước, xoá cả `qlvt_ls_xoa`, lấy khoá `qlvt_dong_bo`.
- `danh-sach-may-chu.ts`: `PHIEN_BAN_065 = '065_v3'`; `co065` tính một lần; `giuDs` (Prisma.sql) loại lần giữ khỏi 2 câu dọn và câu đếm `QUA_CU`; gọi `qlvt_ls_xoa_qua_han()` sau `ghiLichSuGiay`, ghi `xoaQuaHan` vào auditLog.
- Bộ thử bản sao **83/83** (thêm: xoá tay bị chặn; có biến xoá vẫn không xoá bản mở/bản đóng chưa quá hạn; xoá đúng 1 bản đóng năm 2016; gọi lại trong 30 ngày → NULL; `qlvt_ls_tai(880/881)` lỗi, `qlvt_ls_tai(901)` không đổi; nhật ký xoá bất biến; lần CU_HON + thiếu khoá được giữ; lượt nhận 910 không dọn 907/899, dọn các lần cũ khác; dọn tay 907 bị chặn). npm test 523/523; type check tệp ts 0 lỗi, ESLint sạch.

**Codex v3 (5 điểm) — kiểm chứng:**

| # | Phát hiện | Mức | Kiểm chứng | Xử lý |
|---|---|---|---|---|
| 1 | Không có lịch xoá độc lập: không có lượt nhận thì xoá trễ | HIGH | Đúng (chỉ gọi ở lượt nhận thành công) | Ghi rõ "hằng tháng" = ≤1 lần/30 ngày khi có lượt nhận; tác vụ hẹn giờ riêng trên production là HIGH → trình người dùng |
| 2 | Lần vừa CU_HON vừa thiếu khoá không được giữ (CU_HON xét trước) | HIGH | Đúng (đọc `qlvt_ls_ghi`; `soThieuKhoa` vẫn ghi) | `qlvt_ls_giu_ds` xét `soThieuKhoa > 0`; thêm ca 899 |
| 3 | Gói đến muộn bị `QUA_CU` từ chối trước khi biết thiếu khoá | MEDIUM | Đúng; gói không được nhận nên không có dữ liệu để giữ, người đẩy được báo đồng bộ lại | Chấp nhận, ghi chú; không sửa 066 |
| 4 | Một đợt xoá lớn trong giao dịch nhận có thể quá 120 s | MEDIUM | Đúng về nguyên tắc (chưa đo) | Giới hạn 50.000 bản/lần; đo khối lượng lớn: NOT_RUN |
| 5 | Ghi chú triển khai còn `065_v2`/"lưu vĩnh viễn" | LOW | Đúng | Sửa đầu tệp |

Codex xác nhận không thấy lỗi: mốc xoá không làm sai `qlvt_ls_tai` cho quan sát ≥ mốc; thứ tự khoá `qlvt_dong_bo` → `qlvt_ls_ghi`; nhúng `Prisma.sql`; thứ tự gỡ trong rollback. Giới hạn đã biết: người có quyền SQL trực tiếp vẫn đặt được biến xoá/chèn nhật ký giả (ứng dụng dùng vai trò superuser — mục GIỚI HẠN đầu tệp).

**Còn NOT_RUN / chưa làm:** áp 065 vào CSDL thật (HIGH); dựng lại; route thật có xác thực; trang đọc lịch sử (người duyệt + admin); đo xoá khối lượng lớn; tác vụ hẹn giờ xoá độc lập (nếu người dùng muốn).
