# VT-08 — Bảng làm việc dùng chung cho số liệu QLVT (thiết kế)

Ngày soạn: 03/12/2026 · Trạng thái: thiết kế **ĐÃ DUYỆT** (người dùng đồng ý cả 4 đề xuất ở §12, 03/12/2026).
**VT-08a đã viết mã** (063 đã vào `migrations_manual`, commit 0a6d9fa) — xem §13. **VT-08b đã viết mã** + migration 064 (04/12/2026: người dùng duyệt, đã vào `migrations_manual`, áp khi push main) — xem §14.
Tiền đề: VT-05 (061, đồng bộ số tổng hợp), VT-07/07.1 (062, danh sách từng giấy). Quyết định người dùng (AskUserQuestion 03/12/2026):

| Câu hỏi | Người dùng chọn |
|---|---|
| Phạm vi | **Cả hai**: hiệu chỉnh từng giấy + bảng tổng hợp tự lập |
| Ai được thêm/sửa/xoá | **Lãnh đạo Phòng QLVT**, theo chức vụ (không ghi cứng tên người) |
| QLVT đổi khác với số đã sửa | **Giữ của anh, báo xung đột** |

## 1. Vấn đề

Sau mỗi lần "Lấy số từ QLVT", cả phòng xem được ảnh chụp (VT-07). Nhưng ảnh chụp có số chưa dùng được ngay để báo cáo. Ví dụ ở lần #6 (VERIFIED, 03/12/2026):

- 3.292 giấy liên vận đã quá ngày hết hạn mà QLVT vẫn ghi còn hiệu lực.
- 51 xe mang 2 phù hiệu cùng loại.
- Có 6 số phù hiệu trùng và 5 số GPKD trùng.
- 3.005 giấy liên vận không có tên đơn vị/MST.

Lãnh đạo phòng cần sửa, loại hoặc bổ sung các giấy này một lần. Lần đồng bộ sau phải tự áp lại phần đã sửa, không được mất. Cả phòng cùng xem một bộ "số đã hiệu chỉnh", và số gốc QLVT vẫn còn để đối chiếu.

## 2. Nguyên tắc

1. **Ảnh chụp QLVT bất biến.** `qlvt_ds_giay` / `qlvt_so_*` không bao giờ bị sửa. Hiệu chỉnh nằm ở lớp riêng và được áp lúc đọc.
2. **Trạng thái suy ra động** (quy ước dự án). Các trạng thái "đang áp / đã khớp / xung đột / không tìm thấy" được tính khi đọc, bằng cách so hiệu chỉnh với lần đang công bố; không lưu cờ tay. Chỉ lưu hành động của con người: tạo, sửa, đóng, "đã xem xung đột".
3. **Không xoá cứng.** Xoá là khoá mềm (`daXoaLuc`, `daXoaBoi`, lý do). Bảng tổng hợp đã chốt thì không xoá, không sửa được.
4. **Mọi thay đổi đều có lý do, người, thời điểm**, ghi vào nhật ký chỉ-thêm.
5. **Không thêm dữ liệu cá nhân mới.** Không cho sửa hay nhập MST/số giấy tờ cá nhân. Ô chữ tự do (lý do, ghi chú) chặn chuỗi giống CCCD/CMND (9 hoặc 12 chữ số, kể cả có dấu phân cách) bằng `laGiayToCaNhan` sẵn có.

## 3. Ba lớp dữ liệu

```
Lớp 1  Ảnh chụp QLVT (062, đã có)   qlvt_ds_giay theo lần đồng bộ — chỉ đọc
Lớp 2  Hiệu chỉnh từng giấy (mới)   qlvt_hc_giay — gắn với giấy bằng KHOÁ NHẬN DIỆN, không gắn với lần
        ⇒ "Danh sách đã hiệu chỉnh" = Lớp 1 (lần đang công bố) ⊕ Lớp 2   (tính lúc đọc)
Lớp 3  Bảng tổng hợp tự lập (mới)    qlvt_bang_th + qlvt_bang_th_hang + qlvt_bang_th_o
        số tính từ danh sách đã hiệu chỉnh; lãnh đạo phòng sửa ô, thêm dòng; chốt = đông cứng
```

## 4. Lớp 2 — Hiệu chỉnh từng giấy

### 4.1 Khoá nhận diện giấy giữa các lần đồng bộ

`stt` chỉ có nghĩa trong một lần, nên hiệu chỉnh gắn với giấy bằng khoá ghép từ các trường đã chuẩn hoá:

- Chuẩn hoá số giấy và biển số: viết hoa, bỏ mọi ký tự không phải A–Z, 0–9 (giống quy tắc ở `sqlTrung`).
- MST lấy y như đã lưu. Bản lưu có thể đã che, nhưng phép che là tất định nên vẫn ổn định giữa các lần.

| Loại | Khoá |
|---|---|
| PH | loai + maLoai + số giấy + biển số |
| LV | loai + maLoai + số giấy + biển số |
| QT | loai + maLoai + số giấy + biển số |
| GPKD | loai + số giấy + MST |

Giấy thiếu số giấy (lần #6 có 5 PH): khoá thay thế = loai + maLoai + biển số + ngày cấp. Nếu vẫn thiếu thì **không hiệu chỉnh được theo khoá**; giao diện báo rõ lý do.

Khi đối chiếu với lần đang công bố:

- khớp 1 dòng → áp;
- khớp 0 dòng → `KHONG_TIM_THAY`;
- khớp từ 2 dòng trở lên **giống hệt nhau** (cùng "vân tay" md5 của 14 trường nghiệp vụ, `sqlVanTay`) → áp cho mọi dòng, gắn cờ "khớp nhiều giấy";
- khớp từ 2 dòng trở lên **khác nhau** → `MO_HO`, **không áp** (Codex VT-08 vòng 1 #2). Tạo mới SUA/LOAI trên khoá như vậy bị từ chối (chỉ ghi chú được).
  - Lý do: đo trên CSDL thật lần #6 (03/12/2026, chỉ đọc), khoá là duy nhất cho 16.254/16.258 giấy.
  - 2 khoá trùng còn lại = 4 dòng phù hiệu **giống hệt mọi trường** (QLVT ghi lặp), nên áp chung là đúng.
  - Để chỉ đếm một lần, kiểu `LOAI` có tuỳ chọn **"chỉ loại bản sao"** (`loaiBanSao`): giữ dòng đầu cùng khoá.

Khoá được lưu sẵn ở dạng đã chuẩn hoá (`khoa` text). Định nghĩa duy nhất là hàm SQL `qlvt_khoa_giay`, dùng cả lúc tạo hiệu chỉnh và lúc áp.

**GPKD bổ sung tay** không có MST (không cho nhập), nên khoá `GPKD|S<số>|M` không bao giờ bằng khoá của GPKD QLVT (có MST).
Vì vậy GPKD bổ sung so theo **số giấy, mọi MST** (cột `khoaBs`): QLVT đã có cùng số giấy → không thêm dòng (không đếm đôi), chặn
tạo mới (409); nhiều GPKD QLVT cùng số mà khác nhau → `MO_HO` (Codex #1).

Giới hạn chấp nhận (Codex #3): khoá bỏ mọi ký tự ngoài A–Z0–9 sau khi viết hoa, nên hai số giấy chỉ khác dấu/ký tự tiếng Việt
trùng khoá; QLVT đổi cách ghi số/biển số/MST (kể cả che MST) làm khoá đổi → hiệu chỉnh thành `KHONG_TIM_THAY` (hiện lên để lãnh
đạo phòng xem), không âm thầm trôi sang giấy khác.

### 4.2 Bốn kiểu hiệu chỉnh

| Kiểu | Ý nghĩa | Ảnh hưởng số |
|---|---|---|
| `SUA` | Sửa một vài trường của giấy. Danh sách trường được phép: `tenDonVi`, `loaiDonVi`, `khuVuc`, `ngayCap`, `ngayHetHan`, `maLoai` (PH/QT/LV). **Không** cho sửa `mst`, `soGiay`, `bienSo`, vì đó là khoá; sửa khoá = loại giấy cũ + bổ sung giấy đúng. | Thay giá trị khi đếm/lọc |
| `LOAI` | Loại khỏi thống kê. Lý do chọn từ danh mục (trùng — giấy cũ chưa thu hồi; đã quá hạn; cấp sai; khác) + diễn giải | Không đếm; vẫn hiện trong danh sách, gạch ngang |
| `BO_SUNG` | Thêm giấy mà QLVT thiếu: đủ trường như một dòng `qlvt_ds_giay` (trừ MST cá nhân), kèm căn cứ (số/ngày văn bản cấp) | Đếm như giấy QLVT, gắn nhãn "bổ sung tay" |
| `GHI_CHU` | Chỉ ghi chú, không đổi số | Không |

Mỗi hiệu chỉnh `SUA` lưu cho từng trường: `giaTriGoc` (giá trị QLVT lúc sửa) và `giaTriMoi`.

### 4.3 Trạng thái (tính động mỗi lần đọc, so với lần đang công bố)

| Trạng thái | Điều kiện | Có áp không |
|---|---|---|
| `DANG_AP` | Giá trị QLVT hiện tại = `giaTriGoc` (QLVT chưa đổi) | Có |
| `DA_KHOP` | Giá trị QLVT hiện tại = `giaTriMoi` (QLVT đã sửa theo). Với `LOAI` "chỉ loại bản sao": QLVT chỉ còn 1 dòng. Với `BO_SUNG`: QLVT đã có giấy cùng khoá, các trường trùng khớp | Không cần áp nữa; gợi ý "Đóng hiệu chỉnh" |
| `XUNG_DOT` | QLVT đổi sang giá trị thứ ba. Với `BO_SUNG`: QLVT có giấy cùng khoá nhưng khác trường | **Có** (giữ của lãnh đạo phòng), kèm biển cảnh báo |
| `KHONG_TIM_THAY` | `SUA`/`LOAI`/`GHI_CHU` mà giấy không còn trong lần đang công bố (hết hiệu lực/thu hồi, hoặc QLVT đổi số/biển số — nên `LOAI` cũng vào đây, không tự coi là khớp) | Không (không có gì để áp) |
| `MO_HO` | Khoá khớp từ 2 giấy KHÁC nhau trở lên | Không; xem rồi đóng |

Lãnh đạo phòng xử lý xung đột bằng một trong ba thao tác. Mỗi thao tác ghi nhật ký:

1. **Giữ của tôi**: đặt lại `giaTriGoc` = giá trị QLVT hiện tại. Từ lần sau, chỉ khi QLVT đổi tiếp mới báo lại.
2. **Theo QLVT**: đóng hiệu chỉnh.
3. **Sửa lại**: nhập giá trị mới.

Hiệu chỉnh có vòng đời lưu tay: `HIEU_LUC` → `DA_DONG`, kèm lý do đóng. `DA_DONG` không áp nữa nhưng vẫn giữ để tra lịch sử.

### 4.4 Áp hiệu chỉnh khi đọc

Viết một hàm SQL dựng sẵn (Prisma.sql, cùng kiểu `sqlTrung`) trả "danh sách đã hiệu chỉnh" của một lần:

```
base   = qlvt_ds_giay của lần L, kèm khoa đã chuẩn hoá
khop   = hiệu chỉnh HIEU_LUC join base theo khoa (đếm số dòng khớp để loại MO_HO)
ket    = base với coalesce(giaTriMoi của SUA đang áp/xung đột, giá trị gốc)
         trừ dòng bị LOAI (đang áp/xung đột)
         ∪ BO_SUNG chưa DA_KHOP
```

Mọi chỗ đang đếm hoặc lọc (thẻ dashboard, danh sách, xuất Excel, `demHetHan`, nghi trùng) nhận thêm tham số `cheDo = 'GOC' | 'HIEU_CHINH'`. Mặc định là **HIEU_CHINH** (xem câu hỏi Q2), và luôn hiện cột/ô "QLVT gốc" bên cạnh để đối chiếu.

Hiệu năng (INFERRED, chưa đo): khoảng 16 nghìn dòng mỗi lần, số hiệu chỉnh dự kiến vài trăm đến vài nghìn. Join theo `khoa` có chỉ mục nên đủ nhanh. Sẽ đo trên bản sao CSDL trước khi chốt.

### 4.5 Giao diện

- **Danh sách giấy** (trang VT-07):
  - công tắc "Số QLVT gốc / Đã hiệu chỉnh";
  - cột "Hiệu chỉnh" có nhãn trạng thái;
  - với lãnh đạo phòng: nút "Sửa / Loại / Ghi chú" trên từng dòng và nút "Bổ sung giấy";
  - bộ lọc mới "Có hiệu chỉnh / Xung đột".
- **Thao tác hàng loạt** (giai đoạn b):
  - từ bộ lọc "Nghi trùng" hoặc "Đã quá hạn", hệ thống *gợi ý* loại giấy cũ (giữ giấy mới nhất cùng khoá xe + loại);
  - lãnh đạo xem toàn bộ danh sách sẽ loại, nhập một lý do chung, xác nhận;
  - mỗi giấy vẫn thành một hiệu chỉnh riêng, ghi nhật ký riêng.
- **Trang "Hiệu chỉnh số liệu QLVT"** (mới):
  - danh sách mọi hiệu chỉnh, lọc theo trạng thái, xung đột lên đầu;
  - lịch sử từng hiệu chỉnh; xuất Excel.
- **Dashboard**:
  - mỗi thẻ hiện "đã hiệu chỉnh" kèm "(QLVT gốc: N)";
  - một dòng cảnh báo "K hiệu chỉnh xung đột, M không tìm thấy" dẫn tới trang hiệu chỉnh.

## 5. Lớp 3 — Bảng tổng hợp tự lập

Mục đích: lãnh đạo phòng tự dựng bảng thống kê theo kỳ (tháng/quý/năm, báo cáo đột xuất), sửa số khi cần, chốt để cả phòng dùng chung một bản.

- **Tạo bảng.**
  - Đặt tên, kỳ báo cáo, chọn **mẫu**: chiều hàng là loại đơn vị / khu vực / loại phù hiệu / lĩnh vực liên vận; chỉ tiêu cột là số giấy còn hạn, sắp hết hạn 30/60/90 ngày, cấp mới trong kỳ, số đơn vị.
  - Hệ thống tính ô từ **danh sách đã hiệu chỉnh** của lần đang công bố và ghi `nguonLanId`.
  - Có thể nhân bản từ bảng cũ.
- **Sửa bảng** (chỉ khi `NHAP`):
  - sửa ô: lưu `giaTriSua` + lý do, giữ `giaTriTinh` để đối chiếu, hiện cả hai;
  - thêm dòng tự nhập (số liệu ngoài QLVT, ví dụ số liệu của địa phương);
  - ẩn dòng (khoá mềm);
  - đổi thứ tự;
  - nút "Tính lại" lấy số mới từ lần đang công bố. Ô đã sửa tay vẫn giữ giá trị sửa. Nếu `giaTriTinh` đổi kể từ lúc sửa thì báo xung đột như mục 4.3 (giữ của lãnh đạo, có nhãn cảnh báo).
- **Chốt bảng**:
  - trạng thái `DA_CHOT`;
  - trigger CSDL chặn mọi sửa ô/dòng/tiêu đề của bảng đã chốt;
  - lưu người chốt, lúc chốt, `nguonLanId`.
  - Muốn sửa bảng đã chốt thì dùng "Tạo bản sửa": nhân bản thành bảng `NHAP` mới trỏ `banTruocId`; bản đã chốt giữ nguyên.
- **Xoá bảng**: chỉ bảng `NHAP`, xoá mềm có lý do. Bảng `DA_CHOT` không xoá được.
- **Xuất**:
  - giai đoạn b: Excel (tiêu đề, kỳ, nguồn lần, ghi chú ô sửa tay);
  - giai đoạn c: Word theo mẫu báo cáo của phòng, nếu người dùng cung cấp mẫu.

## 6. Phân quyền

| Việc | Ai | Cách kiểm |
|---|---|---|
| Xem danh sách đã hiệu chỉnh, hiệu chỉnh, bảng tổng hợp | Cán bộ Phòng QLVT, lãnh đạo Sở, quản trị | `coTheXem` sẵn có (`laThanhVienPhong(u, PHONG_QL_VT)`) |
| Thêm/sửa/loại/bổ sung/đóng hiệu chỉnh; tạo/sửa/chốt/xoá bảng | **Lãnh đạo Phòng QLVT** | Hàm mới `coTheHieuChinh(u)` = `u.isDepartmentLeader` **và** đơn vị của tài khoản là `PHONG_QL_VT` (đọc `toChuc.ma`). **Không** dùng `laThanhVienPhong`, vì hàm đó cho lãnh đạo Sở/quản trị qua luôn. |

- **Theo chức vụ:** cờ `users.isDepartmentLeader` do trang Quản lý tài khoản bật hoặc tắt. Khi phòng đổi trưởng hoặc phó, chỉ cần đổi cờ, không phải sửa mã.
- **UNKNOWN:** những tài khoản nào của phòng QLVT hiện đang bật cờ này. Sẽ đếm (chỉ đọc) trước khi triển khai và báo người dùng.
- Mọi API ghi dùng `kiemYeuCauGhi`: application/json và Origin về đúng host.

## 7. Đồng thời và xung đột giữa hai lãnh đạo phòng

- Mỗi hiệu chỉnh và mỗi bảng có cột `phienBan` (integer).
- Lệnh cập nhật kèm `WHERE phienBan = $cũ`. Nếu không dòng nào được cập nhật → trả 409 "Người khác vừa sửa, tải lại để xem".
- Tạo hiệu chỉnh trùng khoá + kiểu khi đã có bản `HIEU_LUC`: chặn bằng chỉ mục duy nhất một phần. Muốn thay đổi thì sửa bản đang có.

## 8. Nhật ký

- Bảng `qlvt_vt08_nhat_ky`, chỉ thêm:
  - trigger chặn UPDATE/DELETE;
  - các cột `luc`, `userId`, `hanhDong`, `doiTuong` (`HC`/`BANG`/`O`/`HANG`), `doiTuongId`, `truoc` jsonb, `sau` jsonb, `lyDo`.
- Ghi nhật ký **trong cùng giao dịch** với thao tác. Nhật ký lỗi thì thao tác lỗi.
- Hành động xem/xuất tiếp tục dùng `ghiNhatKyDs` của VT-07, thêm hành động `QLVT_XUAT_HC` và `QLVT_XUAT_BANG`.

## 9. Lược đồ đề xuất (migration nháp 063 — sẽ soạn SQL đầy đủ + rollback sau khi duyệt thiết kế)

```sql
-- Lớp 2
qlvt_hc_giay(
  id bigserial PK, kieu text CHECK (kieu IN ('SUA','LOAI','BO_SUNG','GHI_CHU')),
  loai text CHECK (loai IN ('PH','GPKD','QT','LV')), khoa text NOT NULL,          -- khoá đã chuẩn hoá (mục 4.1)
  soGiay text, bienSo text, maLoai text,                                          -- để hiển thị/tìm, không dùng làm khoá
  truong jsonb,        -- SUA: {"tenDonVi":{"goc":..,"moi":..}, ...}  (CHECK chỉ khoá thuộc danh sách cho phép)
  giayBoSung jsonb,    -- BO_SUNG: các trường của giấy (CHECK không có "mst" dạng cá nhân)
  lyDoMa text, lyDo text NOT NULL, canCu text,
  trangThai text CHECK (trangThai IN ('HIEU_LUC','DA_DONG')) DEFAULT 'HIEU_LUC',
  taoBoi, taoLuc, suaBoi, suaLuc, dongBoi, dongLuc, lyDoDong, phienBan int NOT NULL DEFAULT 1)
UNIQUE (loai, khoa, kieu) WHERE trangThai = 'HIEU_LUC' AND kieu <> 'GHI_CHU'
INDEX (loai, khoa)

-- Lớp 3
qlvt_bang_th(id, ten, kyTu date, kyDen date, mau jsonb, nguonLanId bigint REFERENCES qlvt_ds_lan,
  trangThai CHECK IN ('NHAP','DA_CHOT'), banTruocId REFERENCES qlvt_bang_th, ghiChu,
  taoBoi, taoLuc, chotBoi, chotLuc, daXoaLuc, daXoaBoi, lyDoXoa, phienBan)
qlvt_bang_th_hang(id, bangId, khoa text, nhan text, thuTu int, tuNhap bool, an bool, ...)
qlvt_bang_th_o(bangId, hangId, cot text, giaTriTinh numeric, giaTriTinhLucSua numeric,
  giaTriSua numeric, lyDo, suaBoi, suaLuc, PRIMARY KEY (bangId, hangId, cot))
trigger: chặn ghi vào bảng/hàng/ô khi qlvt_bang_th.trangThai = 'DA_CHOT' hoặc daXoaLuc IS NOT NULL

-- Nhật ký
qlvt_vt08_nhat_ky(id bigserial, luc timestamptz DEFAULT now(), userId REFERENCES users, hanhDong, doiTuong,
  doiTuongId, truoc jsonb, sau jsonb, lyDo)  + trigger chặn UPDATE/DELETE
hàm dấu phiên bản qlvt_063_phien_ban() = '063_v1'; daCai063() như daCai061/062
```

- **Tương thích ngược:** 063 chỉ thêm bảng mới, không đổi 061/062. Rollback = DROP các bảng mới, chỉ khi chưa có dữ liệu (chặn nếu đã có hiệu chỉnh, như rollback 062).
- **Triển khai:** đặt vào `app/prisma/migrations_manual`; AutoDeploy sao lưu rồi áp (HIGH, người dùng duyệt).
- **Giữ dữ liệu:** hiệu chỉnh gắn theo khoá, không theo lần, nên việc dọn dòng của lần cũ (`daDonDong`) không làm mất hiệu chỉnh. Bảng đã chốt lưu số đông cứng trong `qlvt_bang_th_o`, không phụ thuộc lần nguồn còn hay đã dọn.

## 10. Giai đoạn

| Giai đoạn | Nội dung | Mức |
|---|---|---|
| **VT-08a** | 063 (bảng hiệu chỉnh + nhật ký); `coTheHieuChinh`; áp hiệu chỉnh khi đọc; SUA/LOAI/GHI_CHU/BO_SUNG trên danh sách; trang hiệu chỉnh; dashboard hai cột gốc/hiệu chỉnh | L |
| **VT-08b** | Bảng tổng hợp (tạo, sửa ô, thêm dòng, chốt, nhân bản, xoá mềm, xuất Excel); gợi ý loại hàng loạt | L |
| VT-08c | Xuất Word theo mẫu phòng (khi có mẫu); suy đơn vị LV từ biển số PH (đề xuất C trước đây) | M |

Mỗi giai đoạn gồm:

- phản biện Codex (cấp L, tối đa 2 vòng) và tự kiểm chứng từng phát hiện;
- unit test hàm thuần (khoá, trạng thái, áp hiệu chỉnh);
- smoke trên bản sao CSDL `ql_htkt_thu051`;
- người dùng duyệt push.

## 11. Rủi ro

| Rủi ro | Cách giảm |
|---|---|
| Khoá nhận diện không ổn định (QLVT đổi định dạng số giấy/biển số) | Chuẩn hoá mạnh; trạng thái `KHONG_TIM_THAY`/`MO_HO` hiện rõ, không áp nhầm; thống kê tỷ lệ khớp sau mỗi lần đồng bộ |
| Số đã hiệu chỉnh lệch số QLVT gây hiểu nhầm khi báo cáo lên Bộ | Luôn hiện cả hai; tiêu đề xuất ghi rõ "đã hiệu chỉnh N giấy" |
| Lạm dụng loại hàng loạt | Chỉ lãnh đạo phòng; bắt buộc xem danh sách và lý do; mỗi giấy một bản ghi nhật ký; đóng được từng bản |
| Nhập dữ liệu cá nhân vào ô chữ tự do | Chặn bằng `laGiayToCaNhan`; không có trường MST cho giấy bổ sung của hộ kinh doanh |
| Cờ `isDepartmentLeader` sai người | Kiểm và báo danh sách trước khi bật chức năng; mọi thao tác có nhật ký |

## 12. Câu hỏi cần người dùng chốt

- **Q1.** Lãnh đạo Sở và quản trị có được sửa không?
  - Đề xuất: **không**, chỉ xem. Đúng lựa chọn "Lãnh đạo Phòng QLVT".
- **Q2.** Số mặc định trên dashboard, danh sách và bảng là "đã hiệu chỉnh" hay "QLVT gốc"?
  - Đề xuất: **đã hiệu chỉnh**, luôn kèm số gốc.
- **Q3.** Có cần người thứ hai duyệt hiệu chỉnh hoặc chốt bảng không?
  - Đề xuất: **không**. Lãnh đạo phòng chịu trách nhiệm; nhật ký đầy đủ.
- **Q4.** Làm VT-08a trước rồi mới VT-08b?
  - Đề xuất: **có**. VT-08a giải quyết ngay số liên vận quá hạn và phù hiệu trùng.

**Đã chốt (03/12/2026):** người dùng đồng ý cả 4 đề xuất — Q1 không; Q2 số đã hiệu chỉnh kèm số gốc; Q3 không; Q4 làm VT-08a trước.

## 13. VT-08a — đã làm (03/12/2026)

| Phần | Tệp |
|---|---|
| Migration 063 + rollback (người dùng duyệt áp 03/12/2026; AutoDeploy áp khi push main) | `app/prisma/migrations_manual/063_qlvt_hieu_chinh{,_rollback}.sql` |
| Hàm thuần (kiểm đầu vào, trạng thái, "giữ của tôi") + test | `app/lib/qlvt/hieu-chinh.ts`, `hieu-chinh.test.ts` |
| Phía máy chủ (quyền, tạo, cập nhật, đọc trạng thái) | `app/lib/qlvt/hieu-chinh-may-chu.ts` |
| Áp hiệu chỉnh lúc đọc (một nguồn chung `sqlNguon`) | `app/lib/qlvt/danh-sach-may-chu.ts` |
| API | `app/app/api/qlvt/hieu-chinh/route.ts` (tạo); `[id]/route.ts` (DONG / GIU_CUA_TOI / SUA_LAI) |
| Giao diện | Xem danh sách bên dưới |

Giao diện gồm:

- **Danh sách giấy:** công tắc "Đã hiệu chỉnh / QLVT gốc", lọc theo hiệu chỉnh, nút "Hiệu chỉnh", nút "Bổ sung giấy".
- **Trang mới** `/dashboard/phong-ql-vt/so-lieu-qlvt/hieu-chinh`.
- **Dashboard:** hiện số đã hiệu chỉnh kèm số gốc.
- **Xuất Excel:** ghi rõ đang xuất chế độ nào.

Khác với thiết kế ban đầu:

- `MO_HO` không chặn áp, và thêm tuỳ chọn "chỉ loại bản sao" (xem §4.1).
- `maLoai` **không** sửa được, vì là một phần của khoá. Sai loại phù hiệu/lĩnh vực thì loại giấy đó và bổ sung giấy đúng.
- CSDL tự làm hai việc bằng trigger:
  - kiểm quyền, qua hàm `qlvt_la_lanh_dao_qlvt`;
  - ghi nhật ký (trigger AFTER). Ứng dụng gắn tên hành động qua `set_config('qlvt.hanh_dong', …, true)`.
- Chuyển sang VT-08b: xuất Excel trang hiệu chỉnh và thao tác loại hàng loạt.

Bằng chứng:

- Unit test `lib/qlvt/*.test.ts`: 73/73 đạt.
- Smoke VT-08a trên bản sao `ql_htkt_thu051`: 85/85 đạt. Phạm vi:
  - tạo / sửa / đóng hiệu chỉnh;
  - quyền (401/403), trigger, nhật ký chỉ thêm;
  - sau đồng bộ mới: xung đột / đã khớp / không tìm thấy;
  - "giữ của tôi", "chỉ loại bản sao";
  - trang hiệu chỉnh, dashboard, xuất Excel, gỡ 063.
- Smoke VT-07 chạy lại: 67/67 đạt.
- Trang phù hiệu (PH) đã hiệu chỉnh mở trong 117 ms trên khoảng 16.000 giấy bịa.

### 13.1 Codex vòng 1 — kiểm chứng và sửa (03/12/2026)

| # | Phát hiện | Mức | Kiểm chứng | Xử lý |
|---|---|---|---|---|
| 1 | GPKD bổ sung (không MST) không bao giờ khớp GPKD QLVT (có MST) → đếm đôi | HIGH | Đúng (đọc `qlvt_khoa_giay`) | So theo số giấy (`khoaBs`); chặn 409; smoke |
| 2 | Khoá khớp nhiều giấy khác nhau vẫn áp; trạng thái chỉ xét dòng đầu | HIGH | Đúng | Vân tay; chỉ áp khi giống hệt; `MO_HO`; từ chối tạo |
| 3 | Khoá trôi; `LOAI` mất giấy → `DA_KHOP` | HIGH | Đúng một phần | `LOAI` → `KHONG_TIM_THAY`; ghi giới hạn chuẩn hoá §4.1 |
| 4 | Dashboard lấy số gốc làm số chính (trái Q2); tab danh sách đếm gốc | HIGH | Đúng | Số chính = đã hiệu chỉnh, gốc nhỏ; `demTongHc` cho tab |
| 5 | Xuất Excel cắt dòng âm thầm, tiêu đề vẫn ghi tổng | HIGH | Đúng | Vượt giới hạn → 413 ghi rõ số |
| 6 | Đọc lần công bố ngoài giao dịch → chạy đua với công bố lần mới | HIGH | Đúng | `docDsHienHanh(tx, true)`: FOR SHARE dòng `qlvt_phien_hien_hanh` |
| 7 | Trigger tin `taoBoi/suaBoi/dongBoi` do người gọi ghi | HIGH | Đúng, là giới hạn thiết kế (như 061/062) | Ghi rõ giới hạn trong 063 |
| 8 | Nhánh đóng vẫn đổi được `lyDoMa/canCu/loaiBanSao/gocQlvt` | MEDIUM | Đúng | Trigger cấm mọi cột nội dung; smoke |
| 9 | CHECK ra NULL thì đạt; JSON không kiểm kiểu; ngày sai làm hỏng `::date` | MEDIUM | Đúng | Hàm `qlvt_hc_hop_le` trả true/false; `qlvt_ngay_hop_le`; smoke |
| 10 | `SUA_LAI` bỏ trường không gửi; so với goc cũ | MEDIUM | Đúng | Vá từng trường; goc = QLVT hiện tại; UI chỉ gửi trường đổi; smoke |
| 11 | Lọc "Có hiệu chỉnh" gồm giấy đã loại | MEDIUM | Đúng | Bỏ giấy đã loại |
| 12 | Đọc tới 50.000 hiệu chỉnh vào bộ nhớ | MEDIUM | Đúng, rủi ro thấp (nhập tay) | Giữ; VT-08b (thao tác hàng loạt) phải phân trang |
| 13 | CCCD lọt qua `_`, `/`; không kiểm hết hạn ≥ cấp sau khi trộn | MEDIUM | Đúng | Thêm `_` (không nối qua `/` vì số văn bản); `loiThuTuNgay`; test |
| 14 | Prefill theo giá trị đã hiệu chỉnh; `NutBoSung` không reset khi đổi loại | MEDIUM | Prefill: không phải lỗi (máy chủ so với QLVT gốc); reset: đúng | `key={loai}` |
| 15 | Rollback chỉ kiểm khi đủ 2 bảng | LOW | Đúng | Kiểm từng bảng; xoá 2 hàm mới; 063_v2 |

Bằng chứng sau sửa: unit 74/74; smoke VT-08a 93/93 (thêm bài #1, #8, #9, #10, #13); smoke VT-07 67/67; kiểm kiểu 11 tệp 0 lỗi;
ESLint sạch. Trang PH đã hiệu chỉnh 209 ms (tăng từ 117 ms do tính vân tay), demHetHan 328 ms.

### 13.2 Codex vòng 2 (phần sửa) — kiểm chứng và sửa (03/12/2026)

| # | Phát hiện | Mức | Kiểm chứng | Xử lý |
|---|---|---|---|---|
| R2-1 | Ngày sửa ghép với ngày QLVT lần sau có thể ngược (hết hạn trước cấp) | HIGH | Đúng (đọc `sqlNguon`) | Cặp ngày ghép ngược → giữ ngày QLVT, báo `XUNG_DOT`; unit + smoke |
| R2-2 | Xuất Excel: đếm và lấy dòng là 2 truy vấn song song → vẫn có thể thiếu dòng | HIGH | Đúng | Lấy `toiDa + 1` dòng trong một truy vấn; tổng trên tệp = số dòng thực |
| R2-3 | FOR SHARE không khoá được khi chưa có dòng `qlvt_phien_hien_hanh` | MEDIUM | Đúng về kỹ thuật, hậu quả nhẹ: `sqlNguon` vẫn không đếm đôi giấy bổ sung trùng; CSDL thật đã có dòng này | Không sửa, ghi nhận |
| R2-4 | `GIU_CUA_TOI` khi khoá khớp nhiều giấy khác nhau ghi mốc theo giấy đầu | MEDIUM | Đúng | Từ chối 409 khi `MO_HO` |
| R2-5 | Form "Sửa lại" giữ state cũ sau khi tải lại | MEDIUM | Đúng | Đặt lại state từ dữ liệu mới mỗi lần mở form |

Ghi chú (Codex trả lời câu hỏi riêng): đổi hàm `qlvt_hc_hop_le` về sau phải bỏ rồi thêm lại ràng buộc (đã ghi trong 063).
Bằng chứng sau vòng 2: unit 75/75; smoke VT-08a 95/95; VT-07 67/67; kiểm kiểu 0 lỗi; ESLint sạch.

## 14. VT-08b — đã viết mã (04/12/2026, chưa áp CSDL, chưa commit)

Người dùng chọn làm VT-08b ngày 04/12/2026 (AskUserQuestion). Cấp L.

**Tệp:**
- Migration `app/prisma/migrations_manual/064_qlvt_bang_tong_hop.sql` (+ `_rollback`; viết nháp ở `docs/database/nhap`, người dùng duyệt chuyển 04/12/2026): 3 bảng `qlvt_bang_th`, `qlvt_bang_th_hang`, `qlvt_bang_th_o`; dấu `064_v1`; cần 061_v4, 062_v1, 063_v2. Hoàn tác 064 TRƯỚC 063 (064 ghi nhật ký vào bảng của 063). Rollback từ chối khi đã có dữ liệu, trừ khi đặt `qlvt.cho_phep_xoa_du_lieu = 'co'`; giữ dòng nhật ký.
- Thuần: `app/lib/qlvt/bang-tong-hop.ts` (+ test). Máy chủ: `app/lib/qlvt/bang-tong-hop-may-chu.ts`.
- API: `POST /api/qlvt/bang-tong-hop` (tạo / nhân bản), `POST /api/qlvt/bang-tong-hop/[id]` (một thao tác), `GET …/[id]/xuat` (Excel), `POST /api/qlvt/hieu-chinh/hang-loat` (loại hàng loạt), `GET /api/qlvt/hieu-chinh/xuat` (Excel hiệu chỉnh, nhật ký `QLVT_XUAT_HC`).
- Trang: `/dashboard/phong-ql-vt/so-lieu-qlvt/bang-tong-hop` (danh sách, đã xoá) và `…/bang-tong-hop/[id]`; trang Hiệu chỉnh thêm nút "Loại hàng loạt" và "Xuất Excel"; trang Số liệu QLVT thêm liên kết "Bảng tổng hợp".

**Chỉ tiêu** (mốc M = min(cuối kỳ, ngày lấy danh sách theo giờ VN); tập gốc = giấy không bị loại, ngày cấp trống hoặc ≤ M):
TONG = tập gốc · CON_HAN: hết hạn trống hoặc ≥ M · KHONG_HAN: hết hạn trống · QUA_HAN: hết hạn < M · HET_30/60/90: hết hạn trong [M, M+N] · CAP_MOI: ngày cấp trong [đầu kỳ, M] · SO_DON_VI: đếm KHÔNG TRÙNG đơn vị (MST chuẩn hoá, thiếu thì tên) trong giấy còn hạn — không cộng dồn.
Dòng tổng: cột cộng dồn = tổng các dòng đang hiện (kể cả dòng tự nhập), không sửa; SO_DON_VI dòng tổng là ô riêng (đếm không trùng toàn bảng), sửa được có lý do.

**Quy tắc CSDL (trigger 064):** chỉ lãnh đạo Phòng QLVT ghi; mỗi thao tác tăng `phienBan` đúng 1 và tự ghi một dòng `qlvt_vt08_nhat_ky` (`doiTuong = 'BANG'`); mọi ghi dòng/ô phải đi sau cập nhật bảng cha trong cùng giao dịch (biến `qlvt.bang_dang_sua`); bảng đã chốt / đã xoá không sửa gì; chỉ xoá mềm bảng nháp; không xoá cứng, không xoá sạch bảng; mẫu bảng không đổi sau khi tạo.
Giới hạn (ghi nhận, Codex #4): biến giao dịch chặn lỗi "quên cập nhật bảng cha", không bảo đảm nhật ký đủ nếu mã cố tình ghi nhiều ô sau một lần cập nhật cha; mỗi thao tác API hiện là đúng một cập nhật cha + ghi con của chính nó.

**Loại hàng loạt:** hai bước. Xem trước trả số khoá, số dòng, số khoá bỏ qua vì khớp nhiều giấy khác nhau, toàn bộ danh sách lượt này (≤ 2.000) và dấu vân tay (md5 của tham số lượt + từng giấy như người duyệt thấy). Ghi thật gửi lại dấu vân tay; kiểm và INSERT trong MỘT câu SQL, lệch → 409, không ghi gì. Mỗi giấy một hiệu chỉnh LOAI (`QUA_HAN`: lý do QUA_HAN; `BAN_SAO`: loaiBanSao, lý do TRUNG), hành động nhật ký `LOAI_HANG_LOAT`, đóng được từng cái. Bỏ qua giấy bổ sung tay, giấy thiếu khoá, khoá đã có LOAI, khoá MO_HO.

### 14.1 Codex vòng 1 — kiểm chứng và sửa (04/12/2026)

| # | Phát hiện | Mức | Kiểm chứng | Xử lý |
|---|---|---|---|---|
| 1 | Loại hàng loạt chỉ so số lượng; đếm và INSERT là hai câu | HIGH | Đúng (đọc mã) | Dấu vân tay tập khoá; kiểm + INSERT một câu SQL; xem trước REPEATABLE READ |
| 2 | `docBang` đọc bảng/dòng/ô không cùng ảnh chụp | HIGH | Đúng | Đọc trong giao dịch REPEATABLE READ |
| 3 | Nhân bản không khoá bảng nguồn | MEDIUM | Đúng | `FOR SHARE` dòng bảng nguồn |
| 4 | Biến `qlvt.bang_dang_sua` sống hết giao dịch | MEDIUM | Đúng, là giới hạn đã ghi ở đầu 064 | Không sửa, ghi nhận (Codex vòng 2: không thấy kịch bản để nâng HIGH) |
| 5 | Form giữ giá trị/phiên bản cũ sau khi tải lại → ghi đè không báo xung đột | MEDIUM | Đúng | Nạp lại từ props và chụp `phienBan` lúc mở (Sửa ô, Sửa dòng, Sửa tên/kỳ, Tính lại/Chốt/Xoá) |
| 6 | Tính lại không ghi số trước/sau | MEDIUM | Đúng | Nhật ký ghi mọi ô số tính đổi (trước → sau) + số ô đổi; đổi kỳ kèm chi tiết tiêu đề |

### 14.2 Codex vòng 2 (phần sửa) — kiểm chứng và sửa (04/12/2026)

| # | Phát hiện | Mức | Kiểm chứng | Xử lý |
|---|---|---|---|---|
| R2-1 | Đổi điều kiện khi xem trước đang chạy → kết quả cũ gắn vào điều kiện mới; dấu vân tay không gồm kiểu (QUA_HAN ↔ BAN_SAO) | HIGH | Đúng (đọc mã) | Dấu vân tay gồm kiểu, loại, mã, ngày, lần; khoá ô điều kiện khi đang gửi; bỏ phản hồi đã cũ |
| R2-2 | Dấu vân tay không gồm trường người duyệt thấy | MEDIUM | Đúng | Thêm số giấy, biển số, đơn vị, hết hạn |
| R2-3 | Nhật ký tính lại chỉ 40 ô | MEDIUM | Đúng (ngưỡng 4.000 ký tự do ứng dụng tự đặt; cột jsonb không giới hạn) | Ghi mọi ô; ngưỡng an toàn 20.000 ký tự |

Codex trả lời câu hỏi SQL (SUY LUẬN, chưa chạy): CTE INSERT đọc qua RETURNING đếm đúng; WHERE với dấu vân tay chặn chèn; ON CONFLICT khớp chỉ mục từng phần `qlvt_hc_mot_idx`. Khoá không chứa tab/xuống dòng (`qlvt_chuan` chỉ giữ `[A-Z0-9]`, mã theo danh mục) — đã đọc 063.

**Bằng chứng (04/12/2026):** kiểm kiểu giới hạn các tệp mới/sửa 0 lỗi; ESLint 0 lỗi; `npm test` 443/443 (gồm 8 test bảng tổng hợp, test `kiemHangLoat`, `route-auth-401` quét mọi route mới).
### 14.3 Chạy thử trên bản sao `ql_htkt_thu051` (04/12/2026, người dùng cho phép)

Bộ smoke gọi route/trang THẬT (bảng tổng hợp, loại hàng loạt, xuất Excel hiệu chỉnh) trên bản sao; tự kiểm `current_database()`; đầu và cuối gỡ 064→061 có cờ.
- Áp 064: sạch; áp lại bị từ chối; gỡ 062 bị chặn khi còn 064; trigger chặn ghi ô không qua bảng cha, xoá cứng, đổi mẫu, người sửa không phải lãnh đạo, phiên bản nhảy 2; gỡ 064 không cờ bị từ chối, có cờ thì gỡ và GIỮ nhật ký BANG.
- Số trong bảng khớp phép tính JS độc lập; xung đột sau tính lại chặn chốt (2 ô: loại một giấy DN có MST riêng làm đổi cả `TONG` lẫn `SO_DON_VI` của dòng tổng — đúng thiết kế); chốt, bản sửa, kỳ mới, Excel, phân quyền trang/route.
- **Lỗi tìm được và đã sửa:** lần xem trước hàng loạt ĐẦU TIÊN sau khi nạp danh sách mất 19,9–39,4 giây (các lần sau ~0,5 giây). Suy luận (INFERRED, không chạy EXPLAIN): bảng vừa nạp chưa có thống kê, kế hoạch nested loop chạy lại `sqlNguon` (có hàm cửa sổ) theo từng khoá của phép nối với CTE `vt` tự tính lại vân tay. Sửa: `sqlNguon` trả thêm cột `nd` (số giấy khác nhau cùng khoá — chính giá trị nó đã tính để quyết định áp hiệu chỉnh), `loaiHangLoat` bỏ CTE `vt` và phép nối. Sau sửa: lần đầu 302–326 ms (VERIFIED, 2 lần chạy).
- Phép thử "trang cán bộ không có nút sửa" từng báo sai: chữ "Sửa ô" nằm trong nhật ký. Đã đổi sang soi `aria-label` của nút, thêm phép đối chứng lãnh đạo phòng thấy nút khi bảng còn nháp.

**Kết quả cuối:** smoke 117/117; `npm test` 443/443; ESLint 2 tệp sửa 0 lỗi. Thời gian (2.230 giấy PH bịa): lập bảng 227 ms, xem trước hàng loạt 326 ms, ghi 236 ms.
**NOT_RUN:** trình duyệt thật; dữ liệu QLVT thật (bản sao chỉ có dữ liệu bịa).
**04/12/2026:** người dùng duyệt chuyển 064 vào `migrations_manual` và commit. Chạy lại với tệp ở vị trí mới: smoke 117/117, `npm test` 443/443. Chỉ đổi chú thích đầu tệp, SQL giữ nguyên.
**Việc còn lại:** push main (người dùng tự làm) → AutoDeploy pg_dump rồi áp 063 và 064 theo thứ tự tên.
