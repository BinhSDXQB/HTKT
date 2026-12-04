# VT-07 — Danh sách từng giấy QLVT và dashboard (thiết kế)

Trạng thái: PROPOSED (03/12/2026). Mã viết xong, đã chạy thử trên bản sao CSDL. Migration 062 nằm ở `app/prisma/migrations_manual/062_qlvt_danh_sach.sql` (người dùng duyệt 03/12/2026); AutoDeploy sao lưu rồi áp khi push `main`.

## 1. Yêu cầu (người dùng chốt 03/12/2026)
- Bản VT-06 "chỉ có số, thiếu danh sách". Cần danh sách từng giấy giống các sheet Excel (Phuhieu, GPKD, GP quốc tế, GP_Lienvan). Mỗi dòng gồm số giấy, biển số, đơn vị, ngày cấp, ngày hết hạn. Danh sách phải tìm, lọc và xuất Excel được.
- Hiển thị đủ biển số và tên đơn vị, kể cả hộ kinh doanh. Chỉ Phòng QLVT, lãnh đạo Sở và quản trị được xem. Mỗi lần xem hoặc xuất đều ghi nhật ký.
- Dashboard gồm thẻ số tổng, biểu đồ cơ cấu, giấy sắp hết hạn và số cấp mới theo kỳ.
- Người dùng có báo "Số liệu sai/thiếu" nhưng chưa nêu cụ thể là số nào: UNKNOWN, cần hỏi lại.

## 2. Luồng
1. Trên trang Số liệu QLVT, cán bộ bấm **Lấy số từ QLVT**. Tiện ích 1.2.0 (`EXT_v3_20261203`) chạy hai việc trong tab QLVT đã đăng nhập, theo thứ tự:
   - gói số QLVT_SYNC_v3, như VT-06;
   - gói danh sách QLVT_DS_v1, do `G:\My Drive\QLVT\tools\qlvt_danhsach_v1.js` lập (VER `DS_JS_v1_20261203`, thuần ASCII).
2. Trang gửi gói số trước. Chỉ khi gói số được nhận (OK hoặc CHO_DUYET), trang mới gửi gói danh sách lên `POST /api/qlvt/danh-sach/phien?syncId=<syncId của gói số>`.
3. Danh sách luôn gắn với một lần đồng bộ v3. Nó chỉ hiện khi lần đó là lần đang công bố (`qlvt_phien_hien_hanh`). Nếu lần đó còn chờ duyệt, danh sách hiện sau khi lãnh đạo phòng duyệt.

## 3. Lấy dữ liệu (JS trong tab QLVT, chỉ đọc)
- Truy vấn Elasticsearch giống VT-06:
  - bộ lọc hiệu lực `['01','001']`;
  - giấy phép quốc tế (QT) và liên vận (LV) lọc theo cơ quan cấp 44;
  - phân trang search_after theo `id.keyword`, mỗi trang 2500 bản ghi, tối đa 40000 bản ghi mỗi loại.
- Dấu vân tay gồm số bản ghi, `modifiedAt` lớn nhất và `createdAt` lớn nhất, lấy trước và sau khi tải. Nếu hai dấu khác nhau (dữ liệu đổi trong lúc tải) thì tải lại, tối đa 3 lần.
- Cột của từng loại (thứ tự cố định trong `COT_DS`, `app/lib/qlvt/danh-sach.ts`):
  - PH: số giấy, biển số, MST, tên đơn vị, loại đơn vị, khu vực, mã loại, màu, ngày cấp, ngày hết hạn;
  - GPKD: số giấy, MST, tên đơn vị, loại đơn vị, khu vực, cấp lần thứ, ngày cấp, ngày hết hạn;
  - QT: số giấy, MST, tên đơn vị, loại đơn vị, khu vực, lĩnh vực, loại hình, ngày cấp, ngày hết hạn;
  - LV: số giấy, biển số, MST, tên đơn vị, loại đơn vị, khu vực, lĩnh vực, cửa khẩu, hạn ngạch, ngày cấp, ngày hết hạn.
- Loại đơn vị (DN/HTX/HKD/CPL) và khu vực (QB/QT/KXD) suy theo cùng thứ tự điều kiện của gói v3, rồi chốt theo đa số bản ghi của mỗi MST. Mã phù hiệu lấy theo `khoa(MaMuc)`; mã lạ thì JS dừng với lỗi chứ không đoán.
- Ngày được đổi sang `YYYY-MM-DD` theo giờ Việt Nam.
- **Che giấy tờ cá nhân:** MST có dạng 9 hoặc 12 chữ số (tức là CMND/CCCD của hộ kinh doanh) được che ngay trong trình duyệt, chỉ giữ 3 số đầu và 3 số cuối. Máy chủ từ chối số chưa che, và CSDL có CHECK `qlvt_dsg_mst_chk` chặn thêm một lớp.

## 4. Máy chủ nhận gói (`app/lib/qlvt/danh-sach-may-chu.ts`)
- **Điều kiện vào:**
  - phải có phiên đăng nhập, có Origin, và người gửi là cán bộ Phòng QLVT còn hoạt động, có token đồng bộ hợp lệ;
  - mỗi người tối đa 10 danh sách mỗi giờ;
  - thân gói tối đa 12 MB;
  - mỗi tiến trình chỉ xử lý một gói tại một thời điểm, và giao dịch giữ khoá `KHOA_DONG_BO`.
- **Lần đồng bộ được gắn:**
  - phải tồn tại, cùng người đẩy, là gói v3 và không bị từ chối;
  - nếu lần đã có danh sách: cùng sha256 thì trả `daGuiTruoc`, khác thì trả 409 `DA_CO_DS`;
  - danh sách phải lấy xong trong vòng 30 phút quanh lần đó (nếu không: 422 `LECH_THOI_DIEM`).
- **Đối chiếu với gói số (`doiChieuDs`):**
  - lệch cứng thì trả 422 `LECH_SO` và không ghi gì: số phù hiệu hiệu lực theo từng mã, số GPKD hiệu lực, số QT và số LV theo từng lĩnh vực;
  - lệch mềm thì vẫn nhận nhưng ghi `canhBao` và trang báo "lệch nhẹ": phân bổ theo loại đơn vị và theo khu vực. Hai cách phân loại (gói số và danh sách) có thể khác nhau ở biên.
- **Ghi dữ liệu:** dòng được chèn theo lô 5000 bằng `unnest` trong cùng giao dịch, sau đó ghi `auditLog` `QLVT_DANH_SACH`.
- **Giữ lại:** danh sách của lần đang công bố, mọi danh sách đang chờ duyệt, danh sách vừa nhận và 2 danh sách mới nhất khác. Các danh sách cũ hơn được đánh dấu `daDonDong` và xoá dòng trong cùng giao dịch; bản ghi `qlvt_ds_lan` vẫn giữ để tra lịch sử.

## 5. CSDL (`app/prisma/migrations_manual/062_qlvt_danh_sach.sql`, cần có 061_v4 trước)
- **Bảng `qlvt_ds_lan`:** khoá là `lanDongBoId`. Bảng lưu người gửi, sha256, kích thước gói, phiên bản JS, thời điểm lấy, số dòng khai cho mỗi loại, cảnh báo và cờ dọn.
- **Bảng `qlvt_ds_giay`:** khoá là `(lanDongBoId, loai, stt)`. CHECK ràng buộc loại, mã theo loại, MST đã che, độ dài trường và ngày.
- **Trigger chống sửa tay:**
  - chỉ thêm được danh sách cho lần OK/CHO_DUYET đã niêm phong, cùng người đẩy;
  - không sửa và không xoá được danh sách, chỉ được đổi `daDonDong` từ false sang true, và không áp cho lần đang công bố hay đang chờ duyệt;
  - dòng giấy chỉ được thêm hoặc xoá trong chính giao dịch tạo hoặc dọn danh sách. Không được sửa dòng, không được truncate;
  - trigger ràng buộc trì hoãn kiểm lúc commit rằng số dòng thật bằng số khai, hoặc bằng 0 nếu danh sách đã dọn.
- **Hoàn tác:** `062_qlvt_danh_sach_rollback.sql` từ chối khi đã có dữ liệu, trừ khi chạy `SET qlvt.cho_phep_xoa_du_lieu='co'` trước. Dữ liệu này chỉ là bản chụp nên lấy lại được.

## 6. Hiển thị
- **Trang `/dashboard/phong-ql-vt/so-lieu-qlvt/danh-sach`:**
  - 4 tab có số lượng, bộ lọc (tìm theo số giấy, MST, tên, biển số; lọc theo mã, loại đơn vị, khu vực, hạn: đã quá hạn, 30, 60 hoặc 90 ngày), mỗi trang 50 dòng;
  - nút xuất Excel theo bộ lọc, có dòng ghi chú mật;
  - mỗi lần xem ghi `QLVT_XEM_DS`, mỗi lần xuất ghi `QLVT_XUAT_DS`.
  - Tìm biển số không phân biệt gạch nối và khoảng trắng.
- **Dashboard `/dashboard/phong-ql-vt/so-lieu-qlvt`:**
  - 6 thẻ số tổng lấy từ mã TH_ của gói số;
  - biểu đồ cơ cấu: phù hiệu theo mã, xe theo loại và khu vực, đơn vị theo loại, liên vận theo cửa khẩu;
  - bảng sắp hết hạn tính từ danh sách theo ngày hôm nay (giờ VN). Nếu chưa có danh sách thì dùng HH30/60/90 của gói số;
  - cấp mới theo tháng trong 12 tháng, lấy từ `qlvt_thong_ke_ngay`.
  - Biểu đồ dựng bằng HTML/CSS phía máy chủ, không thêm thư viện.
- Gói v2 cũ vẫn hiện theo kiểu thẻ số như trước.

## 7. Giới hạn đã biết
- Danh sách chỉ hiện cho lần đang công bố. Nếu lần mới được công bố mà danh sách của nó bị từ chối (ví dụ lệch số), trang danh sách báo chưa có. Muốn có lại thì bấm lấy số lại.
- Giới hạn số dòng (PH 30k, GPKD 5k, QT 2k, LV 20k) lấy theo quy mô Quảng Trị hiện nay. Vượt giới hạn thì gói bị từ chối, phải nâng hằng số trong `GIOI_HAN_DS`.
- Phân loại loại đơn vị và khu vực trong danh sách là suy luận theo đa số (INFERRED). Khi trường nguồn là mảng, JS chỉ lấy phần tử đầu, nên kết quả có thể khác vài đơn vị so với số tổng của gói v3. Chênh lệch này được báo qua cảnh báo mềm, có ghi số cụ thể.
- Phản biện Codex vòng 1 (03/12/2026), các rủi ro chấp nhận và ghi nhận ở đây:
  - **Không phải ảnh chụp nhất quán tuyệt đối.** QLVT chỉ cho truy vấn qua `vuejx.searchES`, không có PIT/snapshot. Dấu vân tay (số bản ghi, `modifiedAt` lớn nhất, `createdAt` lớn nhất) cộng với đối chiếu cứng với gói v3 chỉ phát hiện được các trường hợp thông thường.
  - **Phân trang theo `id.keyword`.** Nếu khoá trùng hoặc thiếu, số dòng không khớp tổng hoặc có `_id` trùng, và JS dừng với lỗi chứ không trả danh sách sai.
  - **Trigger "cùng giao dịch" so `xmin`.** Cách này không hỗ trợ savepoint (luồng ứng dụng không dùng savepoint), và nếu gặp savepoint thì trigger từ chối thao tác hợp lệ. Còn một xác suất trùng XID sau wraparound, rất nhỏ.
  - **Giới hạn tốc độ chỉ đếm lần gửi thành công.** Lần thất bại không bị đếm. Chỉ cán bộ QLVT có token mới gọi được, và mỗi tiến trình chỉ xử lý một gói tại một thời điểm.
  - **Danh sách và gói số do cùng một lần chạy tiện ích lập ra, nên được ghép theo cặp.** Người gửi là cán bộ có quyền, vì vậy cách ghép này không được coi là ranh giới bảo mật.
- Đã sửa sau vòng 1:
  - nhận diện CMND/CCCD cả khi có dấu phân cách;
  - không ghi được nhật ký thì không trả dữ liệu;
  - CHECK bắt buộc mã loại;
  - rollback khoá bảng trước khi kiểm;
  - giới hạn mỗi tiến trình xuất một tệp Excel tại một thời điểm;
  - ngày hết hạn trống hiện "Không ghi hạn";
  - dashboard chỉ dùng danh sách của đúng lần đang hiển thị;
  - thẻ phù hiệu gồm cả biển hiệu du lịch để khớp tab PH;
  - trang vượt tổng thì chuyển về trang cuối;
  - từ chối danh sách nếu gần hết dòng trống số giấy hoặc biển số.

## 8. Kiểm thử (03/12/2026)
- `app/lib/qlvt/danh-sach.test.ts`: 15/15 đạt. Toàn bộ test qlvt: 63/63 đạt.
- Mock Elasticsearch cho JS danh sách: 23/23 đạt, có cả CCCD chứa dấu gạch và MST chi nhánh dạng 10-3 số.
- Thử trên bản sao CSDL (`ql_htkt_thu051`): 57/57 đạt. Phạm vi gồm cài và gỡ 062, gửi, duyệt, lọc, Excel, phân quyền, các trường hợp từ chối, CCCD có dấu gạch, biểu thức CHECK, trigger và cơ chế giữ lại.
- Kiểm kiểu 11 tệp đổi: 0 lỗi. ESLint sạch.
- CSDL thật (chỉ đọc, 03/12/2026): `ql_htkt`, PostgreSQL 16.14, 061 đúng `061_v4`, chưa có 062.
- NOT_RUN: chạy thật trên qlvt.moc.gov.vn với tiện ích 1.2.0; áp 062 lên CSDL thật (AutoDeploy làm khi push `main`).

## 9. VT-07.1 — Còn hạn theo ngày và nghi trùng (03/12/2026)
Rà số liệu thật của lần #6 (17:09, 03/12/2026; chỉ đọc, chỉ số đếm) cho thấy:
- Danh sách khớp số tổng ở mọi mã phù hiệu, GPKD, QT và LV theo lĩnh vực. Số biển số khác nhau cũng bằng `TH_XE` (9.409).
- **Liên vận:** 3.292/6.227 giấy đã quá ngày hết hạn nhưng QLVT vẫn ghi còn hiệu lực. QLVT không tự chuyển trạng thái khi hết hạn.
- **Phù hiệu:** 51 xe có 2 phù hiệu cùng loại. Ngoài ra có 6 số phù hiệu và 5 số GPKD bị lặp.
- 48% liên vận không có MST/tên đơn vị. Toàn bộ 26 GP quốc tế không có ngày hết hạn: UNKNOWN, cần xem cấu trúc bản ghi trên QLVT.

Đã thêm:
- **A — Còn hạn theo ngày:**
  - bộ lọc `hh=0`: `ngayHetHan` trống hoặc từ hôm nay (giờ VN) trở đi;
  - dashboard có cột "QLVT ghi còn hiệu lực", "Còn hạn theo ngày" và "Đã quá hạn"; thẻ PH/LV ghi thêm số còn hạn;
  - quy tắc: còn hạn + đã quá hạn = tổng.
- **B — Nghi trùng:** `sqlTrung` gom các dòng cùng số giấy, hoặc cùng biển số (bỏ ký tự phân cách) và cùng mã loại/lĩnh vực, trong cùng loại giấy. Cùng một định nghĩa dùng cho bộ lọc `trung=1`, cho số đếm trên dashboard và cho thứ tự sắp xếp (các dòng trùng đứng cạnh nhau).
- Tiêu đề tệp Excel ghi bộ lọc đang áp dụng.

Chưa làm (PROPOSED):
- C: suy đơn vị cho liên vận thiếu MST từ phù hiệu cùng biển số;
- kiểm hạn của GP quốc tế;
- loại giấy trùng hoặc quá hạn khỏi thống kê: thuộc lớp hiệu chỉnh của VT-08.

Codex phản biện VT-07.1 (1 vòng, cấp M), 4 điểm, đã kiểm chứng và sửa cả 4:
- "Còn hạn theo ngày" gồm cả giấy không ghi hạn. Dashboard giờ ghi riêng "gồm N không ghi hạn" (GPKD thật: 526/534).
- Khi lọc trùng kết hợp với "còn hạn", nhóm trùng chỉ xét giữa các giấy còn hạn (tham số `chiConHanTu` của `sqlTrung`).
- Thứ tự sắp: biển số → mã loại → số giấy. Trang ghi rõ cách sắp.
- Tệp Excel ghi đủ mọi bộ lọc (`moTaLoc`).

Kiểm thử:
- Test đơn vị qlvt: 64/64.
- Bản sao CSDL: 67/67. Có ca 2 cặp trùng, trong đó 1 cặp chứa giấy quá hạn: khi lọc còn hạn thì cặp này không bị tính.
- NOT_RUN: đo hiệu năng truy vấn trùng trên dữ liệu thật (lệnh chỉ đọc bị chặn, chờ người dùng quyết). Mỗi lần đếm là một hàm cửa sổ trên tối đa 30.000 dòng của một loại giấy.
