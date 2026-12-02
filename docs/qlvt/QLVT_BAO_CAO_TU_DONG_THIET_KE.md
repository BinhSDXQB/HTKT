# VT-05. Báo cáo tự động số liệu QLVT trên phần mềm Sở (không cần mở Excel)

01/12/2026 · Claude Code · Bản nháp thiết kế **chờ phản biện và người dùng duyệt**. Chưa sửa mã, chưa tạo migration.

Nhãn:
- **VERIFIED**: đã đọc mã hoặc đo trên QLVT thật (chỉ đọc).
- **INFERRED**: suy luận.
- **UNKNOWN**: chưa rõ.
- **PROPOSED**: đề xuất.

## 1. Mục tiêu

Lãnh đạo Sở và cán bộ được phân quyền **mở phần mềm Sở (HTKT) là biết ngay**, không cần mở `Phuhieu_VBA.xlsm`:

| # | Người dùng cần biết | Nguồn trên QLVT (VERIFIED) | Quy mô (đo 19/11–01/12/2026) |
|---|---|---|---|
| 1 | Số doanh nghiệp, đơn vị kinh doanh vận tải; tình trạng | `T_DonViKinhDoanh` | 927 |
| 2 | Giấy phép kinh doanh vận tải (cấp trong kỳ, còn hiệu lực) | `T_GiayCapPhepKinhDoanh` | 867 mọi hiệu lực; 532 còn hiệu lực |
| 3 | Phù hiệu: theo loại, **theo từng doanh nghiệp**; cấp trong kỳ | `T_GiayCapPhepPhuongTien` (loại ≠ DL) | 20.296 mọi hiệu lực; khoảng 9.400 còn hiệu lực |
| 4 | Biển hiệu (xe du lịch) | `T_GiayCapPhepPhuongTien` (loại = DL) | 113 mọi hiệu lực; 31 còn hiệu lực |
| 5 | Giấy phép liên vận Việt–Lào (cơ quan cấp 44) | `T_GiayPhepLienVanQuocTe` | 6.205 bản ghi của cơ quan 44 |
| 6 | Thông báo khai thác tuyến | `T_GiayThongBao` | 370 |
| 7 | **Gia hạn giấy phép liên vận Việt–Lào** | Hồ sơ `T_HoSoQLVT`, mã `QLVTQT_GIA_HAN` (chỉ có số đếm, không có danh sách giấy) | 290 hồ sơ xong (01/01–30/11/2026) |
| 8 | Giấy phép vận tải quốc tế (cơ quan 44) | `T_GiayPhepVanTaiQuocTe` | 26 |
| 9 | Hồ sơ TTHC theo thủ tục (nhận, xong, rút, từ chối, trực tuyến) | `T_HoSoQLVT` (phép tổng hợp) | 25.444 |

Không đưa lên: **người điều hành vận tải** (`T_NguoiDieuHanh`), vì có số giấy tờ tùy thân (dữ liệu cá nhân, không cần cho mục tiêu này).

## 2. Ràng buộc (VERIFIED trừ khi ghi khác)

1. **QLVT chỉ trả dữ liệu cho trang đã đăng nhập.** Mỗi yêu cầu `vuejx.searchES` mang header `hash/tf/tu` do trang tự tính, nên không gọi được từ máy chủ ngoài trình duyệt (`G:\My Drive\QLVT\AGENTS.md` §3).
2. `QLVT_DOI_CHIEU_V14.md` §4 mục 3 khuyến nghị: **máy chủ HTKT không tự đăng nhập, không cào trang bằng tài khoản cán bộ**, không lưu mật khẩu. Việc dùng phiên cán bộ (công cụ Excel hiện có) vẫn cần **lãnh đạo phòng chấp thuận** (V14 §8).
3. HTKT đã có mẫu API nhận dữ liệu từ máy khác: `app/app/api/webhook/infrastructure/route.ts`. Mẫu này dùng `Authorization: Bearer`, so token bằng `timingSafeEqual`, thiếu biến môi trường thì từ chối mọi yêu cầu (fail-closed).
4. Phân quyền module phòng: `requireDeptAccess('PHONG_QL_VT')` (`app/app/dashboard/phong-ql-vt/layout.tsx`) và `isLeadership` (`lib/auth.ts`). Các trang hiện có của Phòng QLVT chỉ là trang giới thiệu, chưa có dữ liệu.
5. Bộ tải Excel (`qlvt_fetch.js` v2) đã có đối soát chặt: dấu vân tay, số lượng, từng `_id`. Nhưng tệp `data/*.json` và các sheet **không lưu `_id`**, nên chưa dùng làm khóa đồng bộ được.
6. Máy chủ HTKT: 6 GB RAM, chạy production; push `main` là triển khai thật; migration là việc mức HIGH, cần duyệt (CLAUDE.md).

## 3. Phương án so sánh

| Phương án | Cách làm | Ưu | Nhược | Kết luận |
|---|---|---|---|---|
| **A. Máy cán bộ đẩy ảnh chụp lên HTKT** | Trong Excel QLVT thêm nút "Đồng bộ lên phần mềm Sở": dùng lại phiên Chrome đã đăng nhập, lấy danh sách kèm `_id` và số tổng hợp theo ngày, rồi gửi `POST https://<htkt>/api/qlvt/dong-bo` với token | Máy chủ không giữ tài khoản QLVT; dùng lại bộ tải đã đối soát; cán bộ chủ động bấm | Số chỉ mới đến lần đồng bộ gần nhất; phụ thuộc người bấm | **Chọn** (PROPOSED) |
| B. Tải tệp Excel lên HTKT | Cán bộ upload `Phuhieu_VBA.xlsm`, HTKT đọc các sheet | Không cần token | Thủ công; tệp nặng; phụ thuộc bố cục sheet; không có `_id`, không có số theo ngày | Dự phòng |
| C. Máy chủ tự đăng nhập QLVT (trình duyệt không giao diện) | HTKT giữ tài khoản, tự lấy dữ liệu | Tự động hoàn toàn | Lưu thông tin đăng nhập trên máy chủ, trái khuyến nghị V14; rủi ro khóa tài khoản và trách nhiệm | **Loại** |
| D. Bookmarklet hoặc tiện ích trình duyệt | Mã chạy trên trang QLVT, gửi thẳng lên HTKT | Không qua Excel | Cần mở CORS trên HTKT; khó kiểm soát phiên bản; mất lớp đối soát của VBA | Không chọn |
| E. API chính thức của Bộ | Bộ cấp API hoặc tài khoản tích hợp | Đúng quy trình nhất | Chưa có (UNKNOWN) | Theo dõi; nếu có thì thay A |

## 4. Kiến trúc đề xuất (phương án A)

```
[Chrome QLVT của cán bộ, đã đăng nhập]
   │  vuejx.searchES (chỉ đọc): danh sách + phép tổng hợp theo ngày
   ▼
[Excel Phuhieu_VBA: nút "Đồng bộ lên phần mềm Sở"]
   │  JSON (gzip nếu cần) + token cá nhân từ biến môi trường Windows (không lưu trong tệp)
   ▼  HTTPS POST /api/qlvt/dong-bo
[HTKT: kiểm token, kiểm cấu trúc, ghi CSDL trong 1 giao dịch, lưu lịch sử lần đồng bộ]
   ▼
[Trang /dashboard/phong-ql-vt/so-lieu-qlvt: tổng quan, theo kỳ, theo doanh nghiệp, cảnh báo]
```

### 4.1 Gói dữ liệu một lần đồng bộ (PROPOSED)

```json
{
  "phienBan": "QLVT_SYNC_v1",
  "lucLay": "2026-12-01T16:30:00+07:00",
  "nguoiDay": "<tên đăng nhập HTKT, lấy từ token>",
  "nguon": { "vba": "QLVT_API_v02_...", "js": "TK_v2_20261201" },
  "danhSach": {
    "DV":   { "tong": 927,  "doiSoat": "KHOP", "rows": [{ "id": "...", "ten": "...", "mst": "...", "soGpkd": "...", "tinhTrang": "...", "xacThuc": "..." }] },
    "GPKD": { "tong": 532,  "doiSoat": "KHOP", "rows": [] },
    "PH":   { "tong": 9404, "doiSoat": "KHOP", "rows": [] },
    "BH": {}, "LV": {}, "KT": {}, "QT": {}
  },
  "theoNgay": [ { "ngay": "2026-11-03", "chiTieu": "PH_XT", "soCap": 12, "soConHieuLuc": 12 } ],
  "hoSoTheoNgay": [ { "ngay": "2026-11-03", "maThuTuc": "QLVTQT_GIA_HAN", "nhan": 2, "xong": 1 } ]
}
```

- **Danh sách** là các giấy **còn hiệu lực** (như bộ tải hiện nay, đã đối soát). Dùng cho câu hỏi "hiện có bao nhiêu" và "doanh nghiệp X có những gì".
- **Theo ngày** là phép tổng hợp `date_histogram` (giờ +07:00) theo **ngày cấp, mọi hiệu lực**, từ 01/01/2024. Dùng cho báo cáo **bất kỳ kỳ "từ ngày–đến ngày"** ngay trên HTKT, không phải đồng bộ lại. Cách đếm theo đúng từ điển chỉ tiêu `tools/dinh_nghia_chi_tieu.py`.
- **Hồ sơ theo ngày**: số hồ sơ nhận theo `receiveDate` và xong theo `finishDate`, theo mã thủ tục. Gia hạn liên vận lấy từ đây.
- Khối lượng ước tính (INFERRED): khoảng 11.000 dòng danh sách × 6–14 trường, cộng khoảng 1.000 ngày × 20 chỉ tiêu. Khoảng 3–5 MB JSON, gửi 1 lần.
- Đã thử trên QLVT thật (VERIFIED, 01/12/2026, chỉ đọc):
  - Phù hiệu theo ngày từ 01/01/2024: 785 ngày, 2.325 ô ngày × loại, tổng 11.859 = `hits.total` (khớp).
  - Hồ sơ theo ngày bằng `date_histogram` trên `finishDate` (kiểu chuỗi có format) chạy được: 1.427 ngày từ 16/11/2021. Cộng gia hạn liên vận ngày 01–15/11/2026 ra **14**, khớp số đã chốt.
  - Hai truy vấn mất khoảng 2,4 giây.
- **Ngày tương lai:** có một phù hiệu ngày cấp 05/06/2032 (lỗi nhập). Gói chỉ nhận ngày ≤ `lucLay`. Bản ghi ngày tương lai đếm riêng vào `batThuong` để hiện ở trang Cảnh báo, không cộng vào kỳ.

### 4.2 CSDL (PROPOSED, migration nháp `061_qlvt_dong_bo`, cần duyệt)

| Bảng | Nội dung | Khóa / ràng buộc |
|---|---|---|
| `qlvt_lan_dong_bo` | Mỗi lần đẩy: lúc lấy, lúc nhận, người đẩy, phiên bản VBA/JS, số bản ghi từng loại, kết quả đối soát, SHA-256 của gói, trạng thái (OK / BI_TU_CHOI) | PK `id`; giữ toàn bộ lịch sử |
| `qlvt_don_vi` | Đơn vị KDVT: `qlvt_id`, tên, MST, số GPKD, tình trạng, xác thực | `qlvt_id` UNIQUE; `lan_cuoi_thay`, `con_tren_qlvt` |
| `qlvt_giay` | Gộp GPKD, PH, BH, LV, QT, KT: `loai`, `qlvt_id`, số giấy, tên đơn vị, MST, ngày cấp, ngày hết hạn, hiệu lực, mã loại (loại phù hiệu / lĩnh vực / mã tuyến), biển số, `chi_tiet` jsonb | UNIQUE(`loai`, `qlvt_id`); CHECK `loai` ∈ {GPKD, PH, BH, LV, QT, KT} |
| `qlvt_thong_ke_ngay` | Ngày × chỉ tiêu: số cấp (mọi hiệu lực), số còn hiệu lực lúc đồng bộ | UNIQUE(`ngay`, `chi_tieu`); ghi đè theo lần đồng bộ mới nhất, lưu `lan_dong_bo_id` |
| `qlvt_ho_so_ngay` | Ngày × mã thủ tục: nhận, xong, rút, từ chối, trực tuyến | UNIQUE(`ngay`, `ma_thu_tuc`) |

Quy tắc đồng bộ:
- Upsert theo `qlvt_id`.
- Bản ghi không còn trong danh sách còn hiệu lực thì đặt `con_tren_qlvt = false`, **không xóa** (theo nguyên tắc xóa mềm).
- Mọi thứ chạy trong 1 transaction. Gói lỗi thì giữ nguyên dữ liệu cũ, như cách VBA đang làm.
- Trạng thái và tên đơn vị suy ra từ dữ liệu, không lưu cờ tay (quy ước HTKT).

### 4.3 API (PROPOSED)

- `POST /api/qlvt/dong-bo`.
- Xác thực: `Authorization: Bearer <token>`. Token **riêng từng cán bộ**: lưu dạng băm SHA-256 trong bảng `qlvt_token`, gắn `user_id`, có hạn dùng và thu hồi được. Không dùng một token chung kiểu `WEBHOOK_SECRET`. So sánh bằng `timingSafeEqual`; thiếu cấu hình thì từ chối (fail-closed).
- Kiểm tra trước khi ghi:
  - đúng phiên bản gói;
  - `doiSoat = KHOP` cho mọi loại;
  - số dòng = `tong`;
  - `qlvt_id` không trùng;
  - ngày hợp lệ;
  - `lucLay` không ở tương lai và không cũ hơn lần đồng bộ trước.

  Sai bất kỳ điều nào thì trả 422 kèm lý do.
- Giới hạn kích thước gói (ví dụ 20 MB) và tần suất (ví dụ 10 lần/giờ/người).
- Ghi `audit_log`: ai đẩy, lúc nào, kết quả.

### 4.4 Trang trên HTKT (PROPOSED)

Menu "Phòng Quản lý vận tải" (`sidebar-new.tsx`), thêm mục **"Số liệu QLVT"**:
1. **Tổng quan**:
   - thẻ số: đơn vị KDVT; GPKD còn hiệu lực; phù hiệu theo loại; biển hiệu; liên vận còn hiệu lực; tuyến đang khai thác; gia hạn liên vận trong tháng;
   - dải cảnh báo **"Cập nhật lúc …, cách đây N ngày"**, vàng nếu quá 7 ngày, đỏ nếu quá 30 ngày.
2. **Theo kỳ**:
   - chọn từ ngày–đến ngày (theo nghiên cứu `NGHIEN_CUU_CHON_KY_BAO_CAO.md`);
   - 8 chỉ tiêu tính từ `qlvt_thong_ke_ngay` và `qlvt_ho_so_ngay`; 3 chỉ tiêu ngoài QLVT để nhập tay;
   - xuất Excel;
   - ghi rõ "số theo lần đồng bộ lúc …".
3. **Doanh nghiệp**: tìm theo tên hoặc MST. Kết quả: GPKD, số phù hiệu theo loại, biển hiệu, liên vận, tuyến; danh sách biển số xe.
4. **Cảnh báo**: giấy sắp hết hạn (30/60/90 ngày); bất nhất dữ liệu (liên vận quá hạn vẫn "còn hiệu lực"…) theo `DE_XUAT_TINH_NANG_BAO_CAO_QLVT.md` §2.4–2.5.
5. **Lịch sử đồng bộ**: các lần đẩy, kết quả, người đẩy.

Phân quyền xem:
- cán bộ Phòng QLVT và lãnh đạo Sở (`isLeadership`): xem tất cả;
- phòng khác: không xem (mặc định đóng; mở thêm khi người dùng yêu cầu).

Biển số xe và tên hộ kinh doanh (có thể là tên cá nhân) chỉ hiện ở trang Doanh nghiệp, có ghi log truy cập.

### 4.5 Phía Excel (PROPOSED, dự án `G:\My Drive\QLVT`)

- JS mới `tools/qlvt_xuat_htkt.js`:
  - dùng lại `qlvt_fetch.js` (đối soát) nhưng trả thêm `_id`;
  - thêm phép tổng hợp theo ngày (mở rộng `qlvt_thongke.js` bằng `date_histogram`).
- VBA: hàm `QLVT_DongBoHTKT` trong mẫu API, gửi bằng WinHTTP.
  - Token đọc từ biến môi trường người dùng Windows `QLVT_HTKT_TOKEN` (`Environ$`), **không lưu trong workbook** (AGENTS.md §5 quy tắc 6).
  - Kết quả hiện MsgBox và ghi vào sheet `Log_DongBo`.
- Có thể chạy kèm sau "Tải tất cả" để cán bộ chỉ bấm một lần.

## 5. Kiểm chứng và nghiệm thu (PROPOSED)

| Kiểm tra | Tiêu chí đo được |
|---|---|
| Đối soát nguồn | Số dòng từng loại trên HTKT = `tong` của lần đồng bộ = số trên trang QLVT cùng thời điểm |
| Đối chiếu Excel | 11 chỉ tiêu kỳ 01–15/11/2026 trên HTKT = sheet Baocao (GPKD 7, tuyến 2, taxi 0, tải 116, hợp đồng 92, tuyến cố định 3, liên vận 236, gia hạn 14) |
| Tính đúng theo kỳ | Cộng `qlvt_thong_ke_ngay` theo kỳ bất kỳ = phép đếm trực tiếp `qlvt_thongke.js` cùng kỳ (thử 5 kỳ ngẫu nhiên) |
| An toàn | Thiếu hoặc sai token: 401; gói sai: 422 và dữ liệu cũ giữ nguyên; token đã thu hồi: 401; không có trường người điều hành hay CCCD trong CSDL |
| Hiệu năng | Nhận gói 5 MB dưới 30 giây; trang tổng quan dưới 1 giây (đo trên máy chủ thật, RAM 6 GB) |

## 6. Rủi ro

- **Quyền khai thác dữ liệu:** đưa dữ liệu hệ thống của Bộ sang máy chủ của Sở cần lãnh đạo phòng và Sở chấp thuận. Có thể cần thông báo cho đơn vị quản lý QLVT (UNKNOWN).
- **Dữ liệu cá nhân** (tên hộ kinh doanh, biển số): phân quyền, ghi log, chỉ lưu tối thiểu. Căn cứ bảo vệ dữ liệu cá nhân hiện hành cần đối chiếu.
- **Dữ liệu cũ:** HTKT chỉ đúng đến lần đồng bộ gần nhất. Dải cảnh báo độ mới là bắt buộc.
- **QLVT đổi cấu trúc:** JS báo lỗi và không đẩy (kiểm cấu trúc như P0 mục A).
- **Hai bên tính khác nhau:** dùng chung từ điển chỉ tiêu. Kiểm nghiệm thu "Tính đúng theo kỳ".

## 7. Giai đoạn

| Giai đoạn | Nội dung | Mức |
|---|---|---|
| 0 | Người dùng duyệt thiết kế; lãnh đạo phòng chấp thuận dùng phiên cán bộ và lưu số liệu trên máy chủ Sở | — |
| 1 | Migration nháp 061 + API nhận + trang Tổng quan và Lịch sử; thử trên CSDL thử, không đụng production | L (Codex 2 vòng) |
| 2 | Phía Excel: JS xuất kèm `_id` và số theo ngày, nút Đồng bộ; thử đẩy lên môi trường thử | M |
| 3 | Trang Theo kỳ, Doanh nghiệp, Cảnh báo; xuất Excel | M |
| 4 | Triển khai production (push `main`, chạy migration). **Duyệt riêng** | L / CRITICAL |

## 8. Câu hỏi cho người dùng

1. Lãnh đạo phòng hoặc Sở đã đồng ý đưa số liệu QLVT (lấy bằng phiên cán bộ) lên phần mềm Sở chưa?
2. Ngoài Phòng QLVT và lãnh đạo Sở, phòng nào cần xem? Có cần xem danh sách biển số theo doanh nghiệp không?
3. Tần suất đồng bộ mong muốn (mỗi ngày, mỗi tuần, trước mỗi kỳ báo cáo), và ai là người bấm?
4. Có muốn chatbot của phần mềm trả lời được ("có bao nhiêu phù hiệu xe tải còn hiệu lực") không? Việc này để sau giai đoạn 3.

## 9. Phản biện vòng 1 (Codex) và thiết kế chốt (bản 2)

Codex đọc bản 1 và mẫu webhook; không đọc mã, không chạy QLVT. Claude kiểm chứng:

| Phát hiện | Mức | Kiểm chứng | Xử lý |
|---|---|---|---|
| Máy chủ không kiểm được dữ liệu máy khách gửi có đúng của QLVT không; cờ `KHOP` do máy khách tự khai | BLOCKER | Đúng. Bộ tải VBA có đối soát dấu vân tay và từng `_id`, nhưng máy chủ không tự kiểm được | Gắn nhãn mọi số là **"do cán bộ đồng bộ từ phiên QLVT lúc …"**. Máy chủ kiểm **biến động bất thường** so với lần trước (ví dụ giảm quá 5% hoặc tăng quá 20% tổng còn hiệu lực); vượt ngưỡng thì giữ ở trạng thái **chờ duyệt**, chưa công bố |
| `con_tren_qlvt=false` hiểu sai: danh sách chỉ gồm giấy còn hiệu lực | BLOCKER | Đúng | Bỏ cột này. Bản 2 **chưa đồng bộ danh sách chi tiết** (xem dưới) |
| Ảnh chụp chưa chứng minh đầy đủ và nhất quán | BLOCKER | Đúng | Mỗi tập có manifest: bộ lọc, phiên bản truy vấn, lúc bắt đầu/kết thúc, `hits.total`, tổng các nhóm, `timed_out/_shards`. Tập rỗng phải khai rõ là rỗng hợp lệ |
| Số "cấp trong kỳ" và số "còn hiệu lực" là hai phép đo khác nhau | BLOCKER | Đúng (khớp nguyên tắc ở `DE_XUAT…` §1) | Tên đầy đủ trên giao diện và bản xuất; không tính "còn hiệu lực tại ngày quá khứ" |
| Chưa chứng minh quyền sao chép, xử lý dữ liệu của Bộ | BLOCKER | Đúng (vẫn UNKNOWN) | Giai đoạn 0 bắt buộc: pháp chế hoặc chủ quản xác định thẩm quyền, mục đích, phạm vi; hỏi đơn vị quản lý QLVT về API hoặc cơ chế chia sẻ |
| Token ở biến môi trường yếu | HIGH | Đúng | Token lưu mã hóa DPAPI theo tài khoản Windows (`CryptProtectData`; VBA gọi `crypt32` như đã dùng). Token riêng người và thiết bị, có hạn dùng, thu hồi được; kiểm tài khoản HTKT còn hoạt động mỗi lần gọi; không tắt kiểm tra chứng chỉ HTTPS |
| Phát lại gói cũ; hai người đồng bộ cùng lúc | HIGH | Đúng | `sync_id` ngẫu nhiên do máy khách tạo. Gửi lại cùng ID và cùng hash thì trả kết quả cũ; cùng ID khác hash thì từ chối. Khóa `pg_advisory_xact_lock` theo phạm vi; số thứ tự phiên do máy chủ cấp; `lucLay` chỉ để tham khảo |
| HMAC | HIGH | HMAC không chứng minh nguồn QLVT; lợi ích thêm hạn chế khi đã có TLS, token và `sync_id` | Chưa làm ở bản 2; xem lại nếu mở rộng cho nhiều máy |
| DoS, RAM 6 GB | HIGH | Đúng | IIS giới hạn body (ví dụ 2 MB cho bản 2), tốc độ và số kết nối. Ứng dụng xác thực token **trước khi đọc body**, giới hạn số dòng, độ sâu JSON, độ dài trường; mỗi lúc chỉ xử lý 1 phiên |
| Ghi đè thống kê làm mất khả năng tái lập | HIGH | Đúng | Thống kê lưu theo `lan_dong_bo_id` (bất biến). Thêm bảng **`qlvt_bao_cao_da_chot`**: kỳ, giá trị, phiên bản từ điển, lần đồng bộ nguồn, người chốt, bản xuất |
| Một giao dịch lớn | HIGH | Đúng về nguyên tắc; bản 2 gói nhỏ (khoảng 3.000 dòng thống kê) | Nạp vào staging rồi chuyển con trỏ "phiên hiện hành" trong giao dịch ngắn |
| Nhật ký từ chối mất khi rollback | MEDIUM | Đúng | Ghi kết quả bằng giao dịch riêng sau rollback; không ghi body hay token |
| Gia hạn: số hồ sơ, không phải số giấy | HIGH | Đúng (khớp từ điển CT8) | Tên hiển thị: "Số hồ sơ gia hạn liên vận Việt–Lào hoàn tất (theo ngày hoàn tất)" |
| Phạm vi dữ liệu; 0 khác với "không có dữ liệu" | HIGH | Đúng | Lưu phạm vi bao phủ từng chỉ tiêu; kỳ ngoài phạm vi hiện "không có dữ liệu"; báo số bản ghi ngày tương lai bị loại |
| "Hiện có" và "sắp hết hạn" bị đóng băng giữa hai lần | HIGH | Đúng | Ghi "theo ảnh chụp lúc X"; số sắp hết hạn là "chưa quá ngày hết hạn theo ảnh chụp X" |
| Dữ liệu cá nhân, `jsonb` tùy ý | HIGH | Đúng. Luật BVDLCN 91/2025/QH15 và NĐ 356/2025/NĐ-CP do Codex dẫn: **cần đối chiếu** | Danh sách trường cho phép; không nhận `jsonb` tùy ý. Bản 2 không có tên hộ kinh doanh, biển số |
| Kiểm quyền từng API; tách quyền xem tổng hợp / chi tiết / xuất / đồng bộ / quản trị token | HIGH | Đúng | Áp dụng; kiểm thử API bằng tài khoản không có quyền |
| Thời hạn lưu giữ | HIGH | Đúng | Câu hỏi cho chủ quản; không tự đặt số năm |
| Vận hành: người bấm, người thay thế, ngưỡng độ mới | HIGH | Đúng | Câu hỏi; ngưỡng do nghiệp vụ duyệt |
| Phiên bản client | HIGH | Đúng | Máy chủ giữ danh sách phiên bản JS/VBA/từ điển được chấp nhận; khác danh sách thì từ chối |
| Khôi phục, diễn tập sự cố | HIGH | Đúng | Kiểm thử: mất mạng trước/sau commit, gửi lại cùng `sync_id`, 2 người cùng lúc; thao tác "quay về phiên đã kiểm chứng" có ghi lý do |

### Thiết kế chốt (bản 2, PROPOSED)

**Bản đầu chỉ đồng bộ SỐ TỔNG HỢP, chưa đưa danh sách chi tiết** (theo gợi ý ưu tiên của phản biện):

1. **Gói** (khoảng 100–300 KB):
   - thống kê theo ngày cấp từng chỉ tiêu (mọi hiệu lực) từ 01/01/2024;
   - hồ sơ theo ngày theo mã thủ tục;
   - **số đếm hiện tại** theo loại (còn hiệu lực, sắp hết hạn 30/60/90 ngày, bất nhất dữ liệu);
   - **số theo đơn vị** dạng tổng hợp: đơn vị KDVT là *doanh nghiệp, HTX* (có MST) × loại phù hiệu.

   Hộ kinh doanh chỉ gộp vào một dòng "Hộ kinh doanh (n đơn vị)", không có tên. Đây là đề xuất, cần nghiệp vụ duyệt vì dữ liệu hộ kinh doanh có thể là dữ liệu cá nhân.
2. **Bảng:**
   - `qlvt_lan_dong_bo` (manifest, trạng thái OK / CHO_DUYET / BI_TU_CHOI, số thứ tự do máy chủ cấp);
   - `qlvt_thong_ke_ngay`, `qlvt_ho_so_ngay`, `qlvt_so_hien_tai`, `qlvt_so_theo_don_vi`, **tất cả gắn `lan_dong_bo_id`**;
   - `qlvt_phien_hien_hanh` (con trỏ);
   - `qlvt_bao_cao_da_chot`;
   - `qlvt_token` (băm, người, thiết bị, hạn, thu hồi).
3. **Trang:** Tổng quan + độ mới; Theo kỳ + xuất và **chốt báo cáo**; Lịch sử đồng bộ (kèm so sánh với lần trước); Doanh nghiệp (tổng hợp theo MST, không biển số).
4. **Để sau, khi đã có chấp thuận pháp lý và nghiệp vụ:** danh sách chi tiết (biển số, tên hộ kinh doanh), cảnh báo từng giấy, chatbot, thông báo Telegram (chỉ gửi mã sự cố).

**Giai đoạn 0 (bắt buộc trước khi viết mã):**
- (a) lãnh đạo phòng/Sở chấp thuận và pháp chế xác định phạm vi khai thác;
- (b) hỏi đơn vị quản lý QLVT về API hoặc chia sẻ chính thức;
- (c) cán bộ nghiệp vụ duyệt từ điển 11 chỉ tiêu;
- (d) chỉ định người đồng bộ chính, người thay thế và lịch đồng bộ.

## 10. Giai đoạn 1: migration nháp 061 + API nhận (02/12/2026)

**Giai đoạn 0:**
- (a) Lãnh đạo phòng/Sở đã đồng ý (người dùng báo 02/12/2026).
- Còn mở, nhưng không chặn việc viết nháp:
  - (b) hỏi đơn vị quản lý QLVT;
  - (c) nghiệp vụ duyệt từ điển và ngưỡng;
  - (d) chỉ định người đồng bộ;
  - thời hạn lưu giữ.

**Tệp:**

| Tệp | Nội dung |
|---|---|
| `docs/database/nhap/061_qlvt_dong_bo.NHAP.sql` (+ `_rollback`) | 9 bảng: `qlvt_token`, `qlvt_lan_dong_bo`, `qlvt_pham_vi`, `qlvt_thong_ke_ngay`, `qlvt_ho_so_ngay`, `qlvt_so_hien_tai`, `qlvt_so_theo_don_vi`, `qlvt_phien_hien_hanh`, `qlvt_phien_lich_su`. `qlvt_bao_cao_da_chot` để migration của giai đoạn 3 |
| `app/lib/qlvt/dong-bo.ts` (+ test) | Kiểm gói `QLVT_SYNC_v2`, so biến động, sinh/băm/đọc token |
| `app/app/api/qlvt/dong-bo/route.ts` | `POST`: token → tần suất → body ≤ 2 MB → gửi lại cùng `syncId` → kiểm gói → giao dịch có khoá → niêm phong → con trỏ |

**Gói `QLVT_SYNC_v2`:**

```json
{ "phienBanGoi": "QLVT_SYNC_v2", "syncId": "<uuid v4>",
  "nguon": { "vba": "...", "js": "...", "tuDien": "DN_v2_20261201" },
  "lucBatDau": "2026-12-02T09:50:00+07:00", "lucKetThuc": "2026-12-02T09:52:00+07:00",
  "thongKe": { "phamVi": [{ "ma": "PH_XT", "tuNgay": "2024-01-01", "denNgay": "2026-12-02", "tong": 11859, "soNgayTuongLai": 1, "soKhongNgay": 0 }],
               "rows": [["2026-11-03", "PH_XT", 12]] },
  "hoSo": { "phamVi": [{ "ma": "QLVTQT_GIA_HAN", "tuNgay": "...", "denNgay": "...", "tongNhan": 0, "tongXong": 0, "soNgayTuongLai": 0, "soKhongNgay": 0 }],
            "rows": [["2026-11-03", "QLVTQT_GIA_HAN", 2, 1]] },
  "hienTai": { "DV_HL": 927, "PH_XT_HL": 5000, "LV_QUA_HAN_CON_HL": 3283, "HKD_SO_DON_VI": 40 },
  "donVi": [{ "mst": "3100123456", "ten": "Công ty ...", "loai": "DN", "so": { "PH_XT_HL": 5 } }] }
```

- `tong` là `hits.total` của phép đếm cùng khoảng ngày. Máy chủ tự cộng các ngày để so, và CSDL đối chiếu lại một lần nữa khi niêm phong.
- Danh sách phiên bản VBA/JS được chấp nhận hiện **rỗng**, nên mọi gói đều bị từ chối (fail-closed) cho tới giai đoạn 2.
- **Ngưỡng chờ duyệt (PROPOSED, chờ nghiệp vụ):**
  - số còn hiệu lực giảm quá 5% hoặc tăng quá 20%; số nhỏ (dưới 20) lệch quá 10;
  - số cấp quá khứ lệch quá max(5, 2%), không tính 2 ngày cuối;
  - số doanh nghiệp/HTX giảm quá 10%;
  - lần đầu luôn chờ duyệt.

**Phản biện Codex 2 vòng (cấp L), Claude kiểm chứng từng điểm**

| # | Phát hiện | Mức | Kiểm chứng | Xử lý |
|---|---|---|---|---|
| 1 | Chuyển phòng giữa lúc ghi vẫn đẩy được | HIGH | Đúng (trigger chỉ kiểm `isActive`) | Trigger khoá dòng user và kiểm lại `to_chuc.ma = PHONG_QL_VT` lúc ghi. Còn lại: sửa mã phòng đồng thời (rất khó xảy ra; mã phòng không đổi) |
| 2 | Số theo đơn vị mâu thuẫn số tổng | HIGH | Đúng | Σ DN/HTX + hộ kinh doanh gộp ≤ tổng; thiếu tổng thì từ chối |
| 3 | Thu hẹp phạm vi làm mất lịch sử | HIGH | Đúng | Phạm vi bắt buộc từ ≤ 01/01/2024 (≥ 2015) đến đúng ngày lấy; so sánh bắt thu hẹp |
| 4, 17 | Không so hồ sơ, phân bổ; lệch ngược chiều che nhau | HIGH, LOW | Đúng | So chuỗi hồ sơ nhận/xong; phân bổ MST × chỉ tiêu, cả khi nền bằng 0 (lỗi mới vòng 2); lệch tính từng ngày |
| 5 | Lần bị từ chối chiếm `syncId` | HIGH | Đúng | Lần từ chối không gắn `syncId`; đọc lại trong khoá; bận → 503 `Retry-After` |
| 6 | Giới hạn tần suất không nguyên tử | HIGH | Đúng một phần | Mỗi tiến trình nhận 1 gói một lúc. **Còn mở:** giới hạn IIS (kết nối, tốc độ, thời gian đọc), thử tải 2 tiến trình |
| 7 | Nhãn DN/HTX do máy khách tự khai | HIGH | Đúng, chưa đóng | Tên phải chứa từ khoá tổ chức (giảm rủi ro, không chứng minh). **Còn mở:** nghiệp vụ chốt nguồn phân loại trên QLVT |
| 8 | Chèn giả lịch sử con trỏ | HIGH | Đúng | Trigger chỉ cho ghi qua trigger của con trỏ và đúng giá trị con trỏ. **Còn mở:** tách quyền CSDL khi triển khai |
| 9 | Duyệt lần tồn đọng đẩy con trỏ lùi | HIGH | Đúng | Lùi phải có lý do `QUAY_VE: …`. **Còn mở:** API duyệt phải dùng cùng khoá, đọc lại phiên hiện hành, quyền riêng cho quay về |
| 10 | Mã thủ tục tuỳ ý | MEDIUM | Đúng | Danh sách đóng 5 mã đã thấy; mở rộng khi từ điển được duyệt |
| 11 | `String()` trên đối tượng độc làm ném lỗi | MEDIUM | Đúng | Chỉ nhận chuỗi; bộ kiểm bọc `try`; test đầu vào dị dạng |
| 12 | Phản chiếu dữ liệu máy khách vào nhật ký | MEDIUM | Đúng một phần | Chỉ giữ ký tự `[A-Za-z0-9_.-]`; không chèn MST (ghi `donVi[i]`). Log: mã lỗi + 200 ký tự thông điệp, thông điệp do trigger của ta sinh |
| 13 | Phát hiện migration chưa cài không tin cậy | MEDIUM | Đúng | Kiểm đủ 9 bảng + hàm `qlvt_061_phien_ban() = '061_v2'` → 503 |
| 14 | Route chưa chạy thật | MEDIUM | Đúng | Đã chạy route thật trên bản sao (dưới). **Còn mở:** gói gần 2 MB, mất kết nối quanh commit |
| 15 | Thứ tự khoá | MEDIUM | Đúng một phần | Cập nhật token (khoá độc quyền) trước khi chèn lần. **Còn mở:** thứ tự khoá với API thu hồi/khoá tài khoản (chưa viết), thử tranh chấp |
| 16 | Manifest thiếu dấu chất lượng truy vấn | MEDIUM | Đúng một phần | Bắt buộc khai `kiemTraNguon` sạch; vẫn là lời khai máy khách |
| 18 | Hoàn tác xoá token không cần cờ | LOW | Đúng | Đếm từng bảng độc lập, gồm token |
| mới | `tuNgay` trước 2015 → 500 thay vì 422 | MEDIUM | Đúng | Bộ kiểm khớp CHECK CSDL |

**Kiểm chứng:**
- VERIFIED:
  - test hàm thuần: 25/25;
  - ESLint 3 tệp: sạch;
  - migration trên bản sao `ql_htkt_thu051`: 70/70 tình huống, gồm áp, áp lại bị từ chối, token, niêm phong đối chiếu, bất biến, chặn xoá sạch, duyệt khác người, con trỏ, lùi con trỏ, lịch sử giả, người phòng khác, tài khoản khoá, token thu hồi, hoàn tác có và không có cờ;
  - route thật (Prisma + adapter pg) trên bản sao: 20/20 tình huống. Gói 98 KB (2.310 dòng thống kê, 400 hồ sơ, 600 đơn vị) nhận trong 280–361 ms. `tongXong` NULL qua `int[]` giữ đúng NULL.
- Lỗi bắt được trong lúc thử, đã sửa:
  - hậu tố `LV_QUA_HAN_CON_HL` khớp nhầm `_HL`;
  - CHECK `lyDo` NULL lọt.
- NOT_RUN:
  - kiểm chỉ đọc rằng `ql_htkt` không có bảng `qlvt_*` (bị chặn kết nối CSDL thật). Các script thử có chốt kiểm tên CSDL `ql_htkt_thu051`;
  - gói gần 2 MB; mất kết nối quanh commit; thử tải 2 tiến trình.

**Còn thiếu trước khi MỞ NHẬN** (danh sách phiên bản VBA/JS đang rỗng, nên route từ chối mọi gói):
- API cấp và thu hồi token (quản trị);
- API duyệt lần CHO_DUYET: cùng khoá với API nhận, đọc lại phiên hiện hành, quyền riêng cho "quay về";
- trang Tổng quan và Lịch sử;
- giới hạn IIS cho `/api/qlvt/dong-bo` (body 2 MB, kết nối, thời gian đọc) và thử tải;
- tách quyền CSDL (vai trò ứng dụng không phải chủ bảng);
- nghiệp vụ chốt: nguồn phân loại DN/HTX, danh sách thủ tục, ngưỡng, người đồng bộ, thời hạn lưu giữ.

## 11. Giai đoạn 1 (tiếp): token, duyệt, trang xem (02/12/2026)

**Tệp mới:**

| Tệp | Nội dung |
|---|---|
| `app/lib/qlvt/dong-bo-may-chu.ts` | Dùng chung phía máy chủ: `daCai061`, quyền `coTheXem` / `coTheDuyet`, kiểm `Origin` + JSON cho yêu cầu ghi bằng cookie, đọc body đối tượng |
| `app/app/api/qlvt/token/route.ts` | `GET` danh sách (quản lý xem hết, cán bộ xem của mình; token còn hiệu lực xếp trước, kèm tổng); `POST` cấp (token đọc được trả **một lần**, `no-store`) |
| `app/app/api/qlvt/token/[id]/thu-hoi/route.ts` | Thu hồi (quản lý hoặc chính chủ), bắt buộc lý do |
| `app/app/api/qlvt/dong-bo/[id]/duyet/route.ts` | Duyệt `CHO_DUYET` → `OK` (công bố) / `BI_TU_CHOI`; cùng khoá với API nhận; không công bố lần cũ hơn phiên đang công bố |
| `app/app/dashboard/phong-ql-vt/so-lieu-qlvt/` | Trang Tổng quan, `lich-su` (mục Chờ duyệt riêng + 100 lần gần nhất + lịch sử công bố), `lich-su/[id]` (chi tiết, so với lần đang công bố, nút duyệt), `token` |
| `app/components/qlvt/` | Nút duyệt; form cấp và thu hồi token |
| `sidebar-new.tsx`, `next.config.ts` | Mục menu "Số liệu QLVT (đồng bộ)"; header chống nhúng khung cho các trang này |

**Ma trận quyền (PROPOSED, chờ nghiệp vụ xác nhận):**

| Việc | Ai được |
|---|---|
| Xem số liệu, lịch sử | Cán bộ Phòng QLVT, lãnh đạo Sở, quản trị |
| Đồng bộ (đẩy gói) | Cán bộ Phòng QLVT có token còn hạn |
| Duyệt, cấp token, thu hồi mọi token | Lãnh đạo Phòng QLVT, lãnh đạo Sở, quản trị; người đẩy không tự duyệt |
| Thu hồi token của mình | Chính chủ (khi còn thuộc phòng) |
| "Quay về" phiên cũ | Chưa có giao diện; CSDL chỉ cho khi lý do bắt đầu `QUAY_VE:` |

**Lỗi lệch giờ (tự phát hiện, VERIFIED):** đọc `timestamptz` qua `$queryRaw` của Prisma (adapter pg) lệch 7 giờ. Lỗi này dự án đã ghi ở `lib/ai-content/kho.ts`. Phép kiểm hạn token (180 ngày) trên bản sao bắt được. Sửa:
- migration thêm `qlvt_iso(timestamptz)`, và mọi thời điểm đọc ra JS đều đi qua hàm này;
- so sánh thời điểm làm trong SQL;
- ghi thời điểm bằng chuỗi ISO `::timestamptz`.

Sau khi sửa, phép kiểm hạn đạt. Dấu phiên bản migration nâng lên `061_v3`.

**Phản biện Codex vòng 3 (cấp M), Claude kiểm chứng:**

| # | Phát hiện | Mức | Kiểm chứng | Xử lý |
|---|---|---|---|---|
| 1 | Token còn hiệu lực bị đẩy khỏi giới hạn 500 dòng | HIGH | Đúng | Xếp token còn hiệu lực trước, hiện tổng số |
| 2 | Lần chờ duyệt cũ rơi khỏi 100 dòng, mất nút duyệt | HIGH | Đúng | Mục "Chờ duyệt" riêng (tối đa 200, cũ trước) |
| 3 | Người duyệt không xem được số của lần đang chờ | MEDIUM | Đúng | Trang chi tiết `lich-su/[id]`: số hiện tại so với lần đang công bố, phạm vi và tổng |
| 4 | Clickjacking | MEDIUM | Đúng (ứng dụng không đặt header) | `X-Frame-Options: DENY` + `frame-ancestors 'none'` cho các trang này. **Còn mở:** kiểm header thật qua IIS |
| 5 | CSRF chỉ dựa SameSite=Lax + JSON | MEDIUM | Đúng một phần | Kiểm `Origin` theo danh sách host (dùng lại `nguonGocHopLe` của dự án) cho 3 POST dùng cookie |
| 6 | Body `null` → 500 | MEDIUM | Đúng | `docDoiTuong` chỉ nhận đối tượng → 400 |
| 7 | Nhãn "trong tháng" mơ hồ | LOW | Đúng | Ghi rõ "tháng MM/YYYY (từ ngày 01 đến dd/mm)" theo ngày lấy |
| 8 | Kiểm người nhận token không nguyên tử | LOW | Đúng | Kiểm trong giao dịch, khoá dòng user |

**Kiểm chứng (VERIFIED, bản sao `ql_htkt_thu051`):**

| Bộ thử | Kết quả | Ghi chú |
|---|---|---|
| API token, duyệt, 4 trang (render HTML thật) | 46/46 | Gồm `Origin` lạ 403, body `null` 400, hạn token đúng 179–180 ngày |
| Route nhận gói | 20/20 | |
| Kịch bản SQL | 70/70 | |
| Test hàm thuần | 26/26 | |
| Toàn bộ test dự án (`npm test`) | 399/399 | |
| ESLint các tệp mới | sạch | |

Kịch bản thử giữ lại các dòng nhật ký kiểm toán của lần thử trên bản sao. Script có xoá các dòng đó bị bộ phân loại auto mode chặn; tôi không lách.

**Còn thiếu trước khi MỞ NHẬN:**
- giai đoạn 2 phía Excel (JS xuất gói, nút Đồng bộ, lưu token mã hoá DPAPI) và điền danh sách phiên bản được chấp nhận;
- giới hạn IIS, header thật qua IIS, tách quyền CSDL;
- nghiệp vụ xác nhận ma trận quyền, ngưỡng, nguồn phân loại DN/HTX, danh sách thủ tục, thời hạn lưu giữ;
- áp migration 061 vào CSDL thật (HIGH, hỏi riêng) và triển khai (push `main`, CRITICAL, hỏi riêng).
