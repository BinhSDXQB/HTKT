# VT-05. Báo cáo tự động số liệu QLVT trên phần mềm Sở (không cần mở Excel)

> 02/12/2026: migration 061 chuyển từ `docs/database/nhap/061_*.NHAP.sql` sang `app/prisma/migrations_manual/061_qlvt_dong_bo.sql` (+ `_rollback.sql`) để AutoDeploy áp khi push `main`. Các mục cũ nhắc "nháp 061" chỉ cùng tệp này.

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

## 12. Giai đoạn 2: phía Excel (02/12/2026)

Dự án Excel `G:\My Drive\QLVT` (không có git riêng; đã sao lưu bản trước khi sửa vào `backup/truoc_dongbo_<giờ>/`).

**Tệp:**

| Tệp | Nội dung |
|---|---|
| `tools/qlvt_dongbo.js` (mới, `DB_JS_v1_20261202`) | Chạy trong trang QLVT đã đăng nhập, chỉ `size:0` + aggs. Lập gói `QLVT_SYNC_v2`, trả về `"OK;"` + base64. Sai bất kỳ kiểm tra nào thì throw, không gửi |
| `tools/ModQLVT_API.template.bas` (+ `gen_vba.py`) | Thêm `Public Function QLVT_GoiDongBo(verVba)`, nhúng JS qua `'@@JS_DONGBO@@`. `gen_vba.py` kiểm `TU_DIEN` của JS = `PHIEN_BAN` của từ điển. Macro cũ giữ nguyên |
| `tools/ModDongBoHTKT.template.bas` → `tools/gen_dongbo.py` (mới, `DB_VBA_v1_20261202`) | Macro `DongBoLenPhanMemSo`, `DB_NhapToken`, `DB_XoaToken`, `DB_KiemTraToken`. Token mã hoá DPAPI ở `%LOCALAPPDATA%\QLVT_HTKT\token.dpapi`. POST bằng WinHTTP: không theo chuyển hướng, thử lại cùng gói khi lỗi mạng hoặc 503. Nhật ký ở sheet `Log_DongBo`. `gen_dongbo.py` kiểm ASCII, cấu trúc khối, khai báo trước thủ tục, ghi CRLF |
| `20261119_API/ModQLVT_API.bas`, `20261119_API/ModDongBoHTKT.bas` | Bản sinh để Import; `HUONG_DAN.md` thêm mục cài đặt |

**Định nghĩa số trong gói (PROPOSED, chờ nghiệp vụ duyệt cùng từ điển):**
- **Phạm vi:** từ `2024-01-01` đến ngày lấy (giờ VN).
  - "Ngày tương lai" = ngày cấp **sau ngày lấy** (theo ngày lịch).
  - "Không có ngày" = thiếu trường ngày.
- **Thống kê cấp theo ngày** (mọi hiệu lực, `TrangThaiDuLieu = 02`):
  - `GPKD`: `NgayCap`.
  - `TB`: `NgayKyThongBao`.
  - `PH_<mã>`: `LoaiBienHieuPhuHieu.MaMuc` bỏ dấu, gồm cả `DL`. Mã lạ thì dừng, chờ cập nhật từ điển.
  - `LV`: cơ quan 44, lĩnh vực 01, mỗi lần chạy kiểm tên "Vận tải quốc tế Việt Nam - Lào".
  - `LV_KHAC`: lĩnh vực khác của cơ quan 44.
- **Số hiện tại:**
  - `<chỉ tiêu>_HL` = hiệu lực mã `01` hoặc `001`. Sheet GPKD và Phuhieu chỉ lấy `01`, nên số `GPKD_HL` có thể lớn hơn sheet nếu có mã `001`.
  - `_HH30/60/90` = còn hiệu lực, hết hạn trong (lúc lấy, lúc lấy + N ngày].
  - `_QUA_HAN_CON_HL` = còn hiệu lực nhưng `NgayHetHan` đã qua.
  - `DV_HL` = số đơn vị KDVT, cùng truy vấn với sheet "Đơn vị KDVT". QLVT chưa có trường hiệu lực của đơn vị.
- **Hồ sơ theo ngày, theo mã thủ tục** (4 mã đã duyệt + `KHONGMA` = không có mã):
  - `nhan` = trạng thái thuộc {done, processing, unresolved, releasing, waiting} (cột "Nhận giải quyết" của trang báo cáo QLVT), theo `receiveDate_date`;
  - `xong` = `done`, theo `finishDate`.
  - Hồ sơ có nhiều mã được tính ở mỗi mã. Đo ngày 01/12/2026: không có hồ sơ như vậy.
  - Mã ngoài danh sách không gửi.
- **Số theo doanh nghiệp/HTX:** `donVi: []`, vì nguồn phân loại DN/HTX chưa chốt.

**Kiểm chứng:**

| Bộ thử | Kết quả | Ghi chú |
|---|---|---|
| JS trên ES giả lập (`scratchpad/dongbo/thu_dongbo.mjs`) | 15/15 VERIFIED | Gói qua `kiemTraGoi` của HTKT. Số khớp đếm độc lập: GPKD, PH_HD, PH_KHONGMA, LV, LV_KHAC, TB, DV, hồ sơ nhận/xong, HH30, quá hạn. Dừng khi: mã phù hiệu lạ, tên lĩnh vực đổi, `relation=gte`, shard lỗi, terms bị cắt hoặc xấp xỉ, thiếu ngày, ngày lệch múi giờ, `verVba` lạ |
| Route nhận thật trên bản sao `ql_htkt_thu051` với gói do JS sinh | 11/11 VERIFIED | Header như VBA (UTF-8, có charset). Ghi đủ dòng; lần đầu vào `CHO_DUYET`. Gửi lại cùng gói thì trả `daGuiTruoc`, không ghi thêm. Danh sách phiên bản rỗng thì 422 |
| Bộ kiểm cấu trúc VBA | VERIFIED | 0 lỗi giả trên 3 module thật đã Compile; bắt 6/6 đột biến; 2 module mới sạch |
| DPAPI (PowerShell, cùng hàm `crypt32`, cùng cờ và entropy, token giả) | 6/6 VERIFIED | Giải lại được bằng P/Invoke và bằng .NET `ProtectedData`; sai entropy thì không giải được |
| JS trên QLVT thật (02/12, khung trình duyệt ứng dụng, cán bộ tự đăng nhập; chỉ đọc) | VERIFIED | Xem "Chạy thật" dưới bảng |
| Compile / chạy VBA trong Excel, WinHTTP thật | **NOT_RUN** | Cần người dùng Import |

**Chạy thật trên QLVT (02/12/2026, VERIFIED):**
- **Lần 1 bắt được lỗi mà dữ liệu giả lập không bắt được:** ngày nhận hồ sơ nằm ở `ThongTinHoSo.receiveDate_date`, không phải `receiveDate_date` ở cấp gốc (dò bằng `exists`: 0 so với 320 hồ sơ gia hạn).
  - Đã sửa JS và sửa dữ liệu giả lập theo cấu trúc thật.
  - JS thêm chốt chặn: tổng hồ sơ "không có ngày nhận" lớn hơn tổng hồ sơ có ngày thì dừng (có test).
- **Lần 2:**
  - 6 truy vấn, 0,2–1,3 giây; gói 94 KB; 2.923 dòng thống kê, 500 dòng hồ sơ, 66 mã số hiện tại.
  - Mã chạy trong trang trùng SHA-256 với `tools/qlvt_dongbo.js` (sau khi đổi 5 ký tự `\uXXXX` bị công cụ chuyển thành ký tự thật về lại dạng cũ).
- **Đối chiếu với truy vấn đếm độc lập, khớp tất cả:**
  - tháng 11/2026: GPKD 8, TB 2, PH_XT 237, PH_HD 164, PH_CD 7, PH_TX 0, LV 480;
  - gia hạn liên vận 01–15/11 = **14**, đúng số đã chốt;
  - `LV_HL` 6.180, `DV_HL` 925.
- **Chênh lệch có giải thích:**
  - `GPKD_HL` 533 so với 532 của sheet (1 giấy mã `001`).
  - Phù hiệu còn hiệu lực trừ DL: 9.414 trong gói, truy vấn giống sheet Phuhieu ra 9.445.
- **Phát hiện ở dự án Excel (VERIFIED; xử lý theo người dùng, xem dòng dưới):** `qlvt_fetch.js` CFG PH dùng `must_not term "LoaiBienHieuPhuHieu.MaMuc":"DL"` trên trường văn bản. Lọc này không loại gì (9.445 = không lọc), nên sheet Phuhieu đang chứa 31 biển hiệu DL. Dùng `.keyword` thì loại đúng (9.414 + 31).
  - **Người dùng chốt (02/12/2026):** trang `quan_ly_phu_hieu` của QLVT cũng hiện "Tổng số: 9445", nên giữ bộ tải và sheet Phuhieu khớp trang web. Tonghop đổi quy tắc trùng: dòng Bienhieu trùng Phuhieu (cùng biển kiểm soát hoặc cùng số giấy) thì **lấy theo Phuhieu**, bỏ dòng Bienhieu (`ModTuDong_TongHop_v4.bas`, hàm `TD_ChuanBien`). Mô phỏng trên dữ liệu đã tải: 31/31 trùng, tổng không đổi.
- **Gói thật đạt các điều kiện chính của `kiemTraGoi`** (kiểm trong trang):
  - khoá, mã số hiện tại, mã bắt buộc;
  - ngày trong phạm vi, cộng ngày bằng tổng;
  - `syncId` v4, ASCII, không có tên/biển số/MST.
- **Số hồ sơ** (nhận/xong từ 2024): GIA_HAN 320/290, VN_LAO 6.902/6.187 (9 hồ sơ thiếu ngày nhận), VN_CPC 10/8, VN_LCPC 43/14, không mã 0/0.

**Phản biện Codex (1 vòng, cấp M), Claude kiểm chứng:**

| # | Phát hiện | Mức Codex | Kiểm chứng | Xử lý |
|---|---|---|---|---|
| 1 | Danh sách phiên bản rỗng, mọi gói bị từ chối | BLOCKER | Đúng, nhưng **có chủ đích** (route đóng tới khi duyệt) | Giữ. Điền `DB_VBA_v1_20261202` / `DB_JS_v1_20261202` chỉ sau khi chạy thật đạt và được duyệt |
| 2 | Mã thủ tục ngoài danh sách bị bỏ lặng lẽ | HIGH | Đúng là không gửi; không làm sai số của mã đã gửi. Mã bị đổi tên sẽ làm chuỗi quá khứ giảm, ngưỡng biến động bắt được | Ghi vào định nghĩa; không đổi mã |
| 3 | Hồ sơ nhiều mã bị tính ở nhiều mã | HIGH | Đúng về logic (suy luận); dữ liệu đo 01/12: 0 hồ sơ | Ghi vào định nghĩa |
| 4 | Báo "dữ liệu giữ nguyên" khi máy chủ có thể đã ghi | HIGH | Đúng | Phân loại lỗi: chắc chắn chưa gửi / **không rõ**. Mọi thông báo kèm `syncId` để tra Lịch sử trước khi chạy lại |
| 5 | Chạy chồng do `DoEvents` | HIGH | Đúng | Khoá `mDangChay`, nhả ở mọi đường thoát |
| 6 | Sáu truy vấn không phải một ảnh chụp nguyên tử | HIGH | Đúng, giới hạn vốn có | Ghi giới hạn; số là "ảnh chụp trong khoảng `lucBatDau`–`lucKetThuc`" |
| 7 | `KHONGMA` phụ thuộc mapping (`ignore_above`…) | MEDIUM | Suy luận, chưa có mapping | Kiểm khi chạy thật |
| 8 | Trường ngày đa trị | MEDIUM | Suy luận; phép kiểm "cộng ngày = tổng" bắt phần lớn | Kiểm khi chạy thật |
| 9 | Không kiểm `doc_count_error_upper_bound` | MEDIUM | Đúng (chỉ mục đo được 1 shard, nhưng nên kiểm) | Thêm kiểm, có test |
| 10 | Ngày tương lai theo ngày lịch | MEDIUM | Đúng; khớp hợp đồng (`denNgay` = ngày lấy) | Ghi định nghĩa |
| 11 | `finishDate` có mili giây | MEDIUM | Sai: chuỗi `dd/MM/yyyy HH:mm:ss` (đo 01/12) | Không đổi |
| 12 | `key_as_string` chưa chứng minh đúng múi giờ | MEDIUM | Đúng (thiếu kiểm) | Kiểm `key` = 00:00 +07 của ngày, có test |
| 13 | Giới hạn 2 MB đếm ký tự | MEDIUM | Đúng | Đếm byte UTF-8, ngưỡng = máy chủ (2.097.152) |
| 14 | Lỗi đọc phản hồi bị coi là lỗi kết nối | MEDIUM | Đúng | Có mã HTTP thì luôn là "có phản hồi" |
| 15 | Đọc JSON bằng tìm chuỗi, không chịu khoảng trắng | MEDIUM | Đúng một phần (máy chủ không chèn khoảng trắng) | `DB_JsonVal` chịu khoảng trắng |
| 16 | Ô log có thể bị hiểu là công thức; lộ token qua phản hồi | MEDIUM | Đúng phần công thức; máy chủ không phản chiếu token | Mọi ô log định dạng văn bản |
| 17 | Không xoá sạch token khỏi bộ nhớ; InputBox hiện token | MEDIUM | Đúng, giới hạn của VBA | Ghi rõ giới hạn trong module; nhắc xoá clipboard |
| 18 | Lỗi ghi log bị nuốt | MEDIUM | Đúng | `DB_GhiLog` trả kết quả, thông báo khi không ghi được |
| 19 | `verVba` nối vào JS trước khi kiểm | LOW | Đúng (hàm Public) | Lọc ký tự trong VBA trước khi nối |
| 20 | Thông báo không dấu, giờ log theo máy | LOW | Đúng, giới hạn | Tiêu đề cột ghi "đồng hồ máy này" |

**Còn lại trước khi mở nhận:**
- người dùng Import, Compile, chạy thử `DB_NhapToken`;
- điền danh sách phiên bản;
- các việc ở §11 (IIS, tách quyền CSDL, nghiệp vụ, migration 061, triển khai).

## 13. Lấy trực tiếp không qua Excel: K1 công văn + K2 tiện ích trình duyệt (02/12/2026)

Nghiên cứu và lý do chọn: `docs/qlvt/NGHIEN_CUU_LAY_TRUC_TIEP_QLVT.md`. Người dùng chọn làm cả hai.

### K2. Tiện ích trình duyệt (kênh PHIEN)

**Luồng:**
1. Cán bộ bấm **"Lấy số từ QLVT"** trên trang Tổng quan.
2. Trang gọi tiện ích có mã cố định `mkkllbgoadnbgmeianjbhcniaahdbnhb`.
3. Tiện ích chọn tab `qlvt.moc.gov.vn` đã đăng nhập, rồi chạy JS lập gói (cùng tệp `qlvt_dongbo.js` đã chạy thật, SHA-256 `33690e8e…`) ở world `MAIN`. JS chỉ đọc.
4. Tiện ích trả gói (base64) **về trang HTKT**.
5. Trang gửi gói lên `POST /api/qlvt/dong-bo/phien` bằng phiên đăng nhập của cán bộ. Không token, không CORS.

**Tệp:**

| Tệp | Nội dung |
|---|---|
| `app/lib/qlvt/nhan-goi.ts` (mới) | Lõi nhận gói, tách từ route token cũ, dùng chung hai kênh. Tần suất tính **theo người, mọi kênh** (trước tính theo token) |
| `app/app/api/qlvt/dong-bo/route.ts` | Kênh TOKEN: chỉ còn phần xác thực token, rồi gọi lõi |
| `app/app/api/qlvt/dong-bo/phien/route.ts` (mới) | Kênh PHIEN. Điều kiện: đã đăng nhập; **bắt buộc có Origin**, đúng host, JSON; tài khoản đang hoạt động thuộc **trực tiếp** Phòng QLVT; **đang có token còn hiệu lực** |
| `app/components/qlvt/lay-tu-qlvt.tsx`, trang Tổng quan | Nút chỉ hiện khi đủ điều kiện như API. Kết quả không chắc chắn (mất mạng, 5xx) thì báo "không rõ" và cho **gửi lại đúng gói** (cùng `syncId`). Khoá chống bấm lặp |
| `app/lib/qlvt/tien-ich.ts` | Mã tiện ích, phiên bản `EXT_v1_20261202` |
| `tools/qlvt-tien-ich/` | `gen.mjs` sinh thư mục `tien-ich/` (manifest MV3 có khoá công khai, `background.js`, `lap-goi.js`) từ `background.src.js` + JS nguồn; `HUONG_DAN.md` (cài đặt). Không lưu khoá riêng |
| Migration nháp 061 **v5** (dấu `061_v4`) | Cột `kenh` TOKEN/PHIEN, `tokenId` được để trống, `CHECK ((kenh='TOKEN') = (tokenId is not null))`, `kenh` bất biến, index `(userId, lucNhan)`. Trigger kênh PHIEN: (a) **mọi dòng**, kể cả bị từ chối, phải của cán bộ đang hoạt động thuộc Phòng QLVT; (b) lần có dữ liệu phải có token còn hiệu lực (khoá chia sẻ dòng token để thu hồi phải chờ) |

**Quyết định thiết kế** (quy tắc quyền gửi: **người dùng đồng ý 02/12/2026**, ghi ở `DECISIONS.md`):
- Quyền gửi qua tiện ích = **đang có token còn hiệu lực** do lãnh đạo phòng cấp. Tiện ích **không dùng giá trị token**; token chỉ là "giấy phép đồng bộ", nên cửa cấp và thu hồi quyền của kênh Excel được giữ nguyên.
- Máy chủ **không chứng minh được** gói đến từ QLVT, kênh token cũng vậy. Số là "do cán bộ đồng bộ"; lớp kiểm soát là ngưỡng biến động và việc duyệt của lãnh đạo phòng.

**Kiểm chứng trên bản sao `ql_htkt_thu051` (VERIFIED):**

| Bộ thử | Kết quả |
|---|---|
| Kênh PHIEN: route thật + phiên giả (`smoke/thu_route_phien.ts`) | **23/23**. Gồm: 401; thiếu Origin / Origin lạ 403; chưa có token 403 `CHUA_CO_QUYEN`; người ngoài phòng 403; 415; 200 `CHO_DUYET` với `kenh=PHIEN`, `tokenId` NULL; gửi lại thì `daGuiTruoc`; `syncId` của người khác 409; gói sai 422 + `BI_TU_CHOI`. Ràng buộc CSDL: PHIEN mang token, TOKEN thiếu token, kênh lạ, người ngoài phòng (có dữ liệu và bị từ chối), đổi kênh, token bị thu hồi (CSDL và API) |
| `background.js` với API `chrome` giả + trang QLVT giả (`dongbo/thu_tien_ich.mjs`) | **10/10**. Gồm: trang lạ hoặc thiếu origin bị chặn; PING; chưa có tab thì mở trang đăng nhập; tab `/login`; nhiều tab thì chọn tab sẵn sàng; chạy ở world `MAIN`; gói qua `kiemTraGoi`; hai lệnh cùng lúc thì `DANG_CHAY`; QLVT hỏng thì `LOI_LAP_GOI` |
| Hồi quy | SQL 70/70; route token 20/20; gói từ JS 11/11; API + trang **48/48** (thêm: nút chỉ hiện cho cán bộ thuộc phòng, lãnh đạo Sở ngoài phòng không thấy); JS giả lập 15/15; `npm test` 399/399; ESLint sạch |
| Nạp tiện ích thật vào Chrome/Edge; thử service worker bị tắt giữa chừng | **NOT_RUN** (cần máy cán bộ) |

### K1. Dự thảo công văn

`docs/qlvt/du-thao/Du_thao_CV_de_nghi_chia_se_du_lieu_QLVT.docx` (+ bản `.md` để rà soát), sinh bằng helper thể thức `app/lib/htkt/van-ban-docx.ts`.
- **Kính gửi:** Bộ Xây dựng.
- **Đề nghị:** Bộ giao cơ quan quản lý dữ liệu và đơn vị kỹ thuật; kết nối qua LGSP Bộ hoặc nền tảng chia sẻ, điều phối dữ liệu quốc gia; danh mục 6 nhóm số tổng hợp khớp gói `QLVT_SYNC_v2`, không yêu cầu trường thông tin cá nhân.
- **Căn cứ, đã xác minh số, ngày, trích yếu:**
  - NĐ 278/2025/NĐ-CP ngày 22/10/2025, "giữa các cơ quan **thuộc** hệ thống chính trị" (vanban.chinhphu.vn);
  - QĐ 305/QĐ-BXD ngày 03/03/2026, Khung kiến trúc số Bộ XD phiên bản 4.0 (moc.gov.vn).
- **Chưa đọc toàn văn NĐ 278**, nên công văn không dẫn số điều và không suy ra nghĩa vụ cụ thể.

### Phản biện Codex (1 vòng, cấp M), Claude kiểm chứng

| # | Phát hiện | Mức | Kiểm chứng | Xử lý |
|---|---|---|---|---|
| 1 | Kênh PHIEN mở quyền gửi cho mọi cán bộ trong phòng, bỏ qua cửa cấp token; gói có thể tự tạo | HIGH | Đúng. Phần tự tạo gói thì kênh token cũng vậy (giới hạn vốn có) | Bắt buộc có token còn hiệu lực ở API, CSDL và điều kiện hiện nút; ghi rõ "số do cán bộ đồng bộ" |
| 2 | Giới hạn tần suất không nguyên tử, không đếm 413/415 | HIGH | Đúng một phần: có từ kênh token; hai tiến trình có thể vượt 1–2 lần | Giữ nguyên; giới hạn IIS là lớp bắt buộc (§10). Ghi là hạn chế |
| 3 | Giao diện khẳng định "không đổi" khi gặp 5xx từ proxy; lỗi giải mã bị gọi là lỗi gửi | HIGH | Đúng | 5xx/mất mạng: "không rõ" + gửi lại đúng gói; `503 BAN` thì chắc chắn chưa ghi; lỗi trước khi gửi ghi rõ "chưa gửi gì" |
| 4 | Không có Origin vẫn qua; tin `X-Forwarded-Host` | MEDIUM | Đúng phần Origin | Kênh PHIEN bắt buộc có Origin. `X-Forwarded-Host` là mẫu chung của dự án, kiểm khi cấu hình IIS |
| 5 | Dòng `BI_TU_CHOI` của kênh PHIEN không kiểm người | MEDIUM | Đúng | Trigger kiểm người cho mọi dòng PHIEN; có test |
| 6 | Ghi nhật ký từ chối không bảo đảm | MEDIUM | Đúng (cố gắng ghi, lỗi chỉ log) | Giữ nguyên, ghi là hạn chế |
| 7 | World `MAIN` chịu ảnh hưởng của mã trên trang QLVT | MEDIUM | Đúng, vốn có (cần `vuejx` của trang) | Ghi là giới hạn; bảo đảm nguồn mạnh chỉ có qua K1 |
| 8 | Vòng đời service worker MV3 chưa thử | MEDIUM | Chưa rõ (chưa thử thật) | NOT_RUN; thử khi cài trên máy cán bộ |
| 9 | Bấm lặp; chọn tab đầu chưa đăng nhập; thông báo PING mơ hồ | MEDIUM | Đúng | Khoá `useRef`; dò mọi tab, bỏ qua `/login`; thông báo liệt kê nguyên nhân |
| 10 | Công văn khẳng định Trung tâm CNTT "quản lý, vận hành" | MEDIUM | Đúng (chỉ có chân trang đăng nhập) | Kính gửi Bộ, đề nghị Bộ giao đơn vị; Trung tâm CNTT để ở Nơi nhận |
| 11 | Căn cứ cần đối chiếu; "trong" sai, đúng là "thuộc" | MEDIUM | Đúng; Claude mở lại hai liên kết Codex dẫn: khớp | Sửa trích yếu; ghi rõ chưa đọc toàn văn |
| 12 | Câu "không bao gồm thông tin cá nhân" tuyệt đối | MEDIUM | Đúng | Sửa thành "không yêu cầu trường thông tin cá nhân", thêm "trong phạm vi tỉnh" |
| 13 | Gửi lại tạo `syncId` mới | LOW | Đúng | Nút "Gửi lại gói vừa rồi" |
| 14 | Câu "API hoặc đồng bộ định kỳ" ghép hai loại khác nhau | LOW | Đúng | Viết lại: "qua API, theo hình thức truy vấn theo yêu cầu hoặc đồng bộ định kỳ hằng ngày" |

**Còn lại:**
- cài thử tiện ích trên máy cán bộ (Chrome hoặc Edge, truy cập bằng tên miền);
- đưa `EXT_v1_20261202` / `DB_JS_v1_20261202` vào danh sách phiên bản khi mở nhận;
- K1: điền đầu mối, người ký, đọc toàn văn NĐ 278 rồi trình ký;
- các việc ở §11–12 (IIS, tách quyền CSDL, migration thật, triển khai).

## 14. Chuẩn bị triển khai (02/12/2026)

Người dùng yêu cầu làm việc 2 (thử tiện ích trên máy cán bộ) và việc 3 (danh sách phiên bản, migration, triển khai). Làm theo `docs/ai/RUNBOOK_DEPLOY.md`.

**Đã làm (chưa push):**
- **Mở nhận:** `PHIEN_BAN_CHAP_NHAN` = vba `DB_VBA_v1_20261202` (Excel) + `EXT_v1_20261202` (tiện ích); js `DB_JS_v1_20261202`; từ điển `DN_v2_20261201`. Thêm test: nhận đúng các bản này, từ chối bản khác.
- **Migration:** chuyển `docs/database/nhap/061_*.NHAP.sql` sang `app/prisma/migrations_manual/061_qlvt_dong_bo.sql` + `_rollback.sql`. AutoDeploy chỉ đọc thư mục này, chạy `pg_dump` trước, áp nguyên khối (tệp tự có `BEGIN`/`COMMIT`), bỏ qua `*_rollback.sql`.
- **Gói cài tiện ích:** `G:\My Drive\QLVT\20261119_API\TienIch_QLVT_HTKT_v1.zip`, gồm thư mục `tien-ich` sinh từ `gen.mjs`.

**Kiểm trước khi push (VERIFIED, bản sao `ql_htkt_thu051`, migration lấy từ vị trí mới):** SQL 70/70; route token 20/20 + 11/11; kênh phiên 23/23; API + trang 48/48; tiện ích 10/10; `npm test` 400/400; ESLint sạch.

**Lần push `main` mang theo 20 commit** (`origin/main` = `5d83465` = bản đang chạy, là tổ tiên):
- mã VT-05 (API, trang, menu, `next.config.ts` header chống nhúng khung);
- thư viện hàm thuần VT-02 `lib/qlvt/tap-huan.ts`, chưa có route dùng;
- `tools/qlvt-tien-ich`;
- còn lại là tài liệu.

Migration nháp 060 (VT-02) vẫn ở `docs/database/nhap`, nên **không** được áp.

**Rủi ro:**
- Migration 061 chỉ THÊM 9 bảng, hàm và trigger; không sửa bảng cũ nên tương thích ngược. Có bảng `qlvt_*` sẵn thì từ chối. Lỗi giữa chừng thì PostgreSQL tự hoàn tác và AutoDeploy dừng, web giữ bản cũ.
- Sau triển khai, API nhận **mở** cho người có token (kênh Excel) và cán bộ có token (kênh tiện ích). Lần đầu luôn vào `CHO_DUYET`.
- Tiện ích chỉ dùng được khi vào bằng `https://qlhtkt.htkt.com.vn`.

**Hoàn tác:**
1. Mã: `git revert` các commit rồi push `main` (cần duyệt).
2. CSDL: `061_qlvt_dong_bo_rollback.sql`. Script từ chối nếu đã có token hoặc lần đồng bộ, trừ khi `SET qlvt.cho_phep_xoa_du_lieu = 'co'` (mất bằng chứng đồng bộ). Hoặc khôi phục bản `C:\Backup_QLHTKT\predeploy-<sha7>-*.dump`.
3. Gỡ CSDL khi web vẫn chạy mã VT-05 thì các trang báo "chưa cài migration 061" (503), không sập.

**Kiểm sau triển khai (chỉ đọc):**
- nhật ký `C:\Troly\deploy\logs\deploy-YYYYMMDD.log` có "Da ap migration 061_qlvt_dong_bo.sql" và "HOAN TAT trien khai <sha7>";
- `deployed_sha.txt`;
- `/api/health`, `pm2 list` (2 tiến trình);
- trang `/dashboard/phong-ql-vt/so-lieu-qlvt` hiện "Chưa có lần đồng bộ nào".

**Việc 2, thử trên máy cán bộ (sau khi triển khai):**
1. Lãnh đạo phòng cấp token cho cán bộ (trang Token đồng bộ). Cán bộ không cần nhập token vào tiện ích.
2. Cán bộ giải nén gói cài, rồi vào `chrome://extensions` → Chế độ nhà phát triển → Tải tiện ích đã giải nén. Mã tiện ích phải là `mkkllbgoadnbgmeianjbhcniaahdbnhb`.
3. Đăng nhập QLVT trong Chrome đó, mở `https://qlhtkt.htkt.com.vn` → Số liệu QLVT → **Lấy số từ QLVT**.
4. Kết quả mong đợi: lần #1 `CHO_DUYET` (lần đầu). Lãnh đạo phòng mở chi tiết, đối chiếu rồi duyệt; trang Tổng quan hiện số.
