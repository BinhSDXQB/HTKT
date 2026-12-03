# Nghiên cứu VT-06: đưa số thống kê đơn vị, phương tiện, phù hiệu, GPKD trong nước và quốc tế từ QLVT vào HTKT

Ngày 02/12/2026. Người làm: Claude Code (phiên HTKT). Trạng thái: **nghiên cứu, chưa sửa mã sản phẩm**.

Nhãn dùng trong tài liệu:
- **VERIFIED**: đã đọc mã hoặc dữ liệu, hoặc đã chạy.
- **INFERRED**: suy luận, chưa kiểm chứng.
- **UNKNOWN**: chưa có dữ liệu.
- **PROPOSED**: đề xuất, chờ duyệt.

## 1. Yêu cầu (người dùng, 02/12/2026)

Đưa dữ liệu Phù hiệu, Giấy phép kinh doanh vận tải (GPKD) trong nước và giấy phép quốc tế vào `qlhtkt.htkt.com.vn`.
- **Một chiều**, không đẩy ngược dữ liệu lên `qlvt.moc.gov.vn`.
- **Chỉ để thống kê, tổng hợp**, gồm:
  - số doanh nghiệp, hợp tác xã (HTX), hộ kinh doanh;
  - số lượng phương tiện;
  - theo cách tệp Excel `Phuhieu_VBA.xlsm` đang tổng hợp.

## 2. Kết luận ngắn

1. **Làm được bằng cách mở rộng kênh VT-05 đã chạy.** VT-05 triển khai production ngày 02/12/2026, bản 992e596.
   - Kênh này vốn đã một chiều và chỉ gửi số tổng hợp.
   - CSDL (migration 061) lưu mã chỉ tiêu dạng chung: `CHECK ("chiTieu" ~ '^[A-Z][A-Z0-9_]{0,63}$')`, xem `app/prisma/migrations_manual/061_qlvt_dong_bo.sql:197,213`.
   - Vì vậy **thêm chỉ tiêu không cần migration mới**. Chỉ cần sửa danh sách mã trong `app/lib/qlvt/dong-bo.ts`, script JS lập gói và trang hiển thị. (VERIFIED)
2. **Khoảng trống chính là phân loại DN, HTX, hộ kinh doanh.**
   - Gói hiện gửi `donVi: []` (`G:\My Drive\QLVT\tools\qlvt_dongbo.js:240`), vì chưa chốt nguồn phân loại.
   - JS công khai của QLVT cho thấy bảng đơn vị có các trường phân loại chính thức: `GiayDangKyToChuc.LoaiGiayDangKyToChuc` (Loại giấy đăng ký), `LoaiHinhDoanhNghiep`, `HoatDongKinhDoanh.LoaiHinhKinhDoanh` (Loại hình vận tải). (VERIFIED, mục 4)
   - Đã chạy thăm dò ngày 02/12/2026 (VERIFIED, mục 8.1): `LoaiGiayDangKyToChuc` có 01 = DN, 02 = HTX, 03 = HKD. Kết hợp với `LoaiHinhDoanhNghiep`, 926 đơn vị chia thành DN 708, HTX 51, HKD 131, chưa phân loại 36.
   - Phù hiệu và GPKD không mang sẵn loại đơn vị, nên phải nối theo MST trong trình duyệt.
3. **Chưa rõ "số phương tiện" tính theo nguồn nào, cần nghiệp vụ chốt:**
   - xe có phù hiệu hoặc biển hiệu còn hiệu lực (cách sheet Tonghop đang đếm);
   - hay xe khai báo trong bảng `T_XeCoGioi` của QLVT.

## 3. Hiện trạng

### 3.1 Phía Excel (`G:\My Drive\QLVT`, VERIFIED đọc mã 02/12/2026)

`tools/qlvt_fetch.js` tải 8 nhóm bản ghi về các sheet:

| Mã | Collection QLVT | Lọc | Sheet |
|---|---|---|---|
| PH | `T_GiayCapPhepPhuongTien` | khác loại DL, còn hiệu lực | Phuhieu |
| BH | `T_GiayCapPhepPhuongTien` | loại DL (biển hiệu xe du lịch), còn hiệu lực | Bienhieu |
| GPKD | `T_GiayCapPhepKinhDoanh` | còn hiệu lực | GPKD |
| DV | `T_DonViKinhDoanh` | dữ liệu chính thức | Don vi KDVT |
| QT | `T_GiayPhepVanTaiQuocTe` | cơ quan cấp 44 (Sở QT), mọi hiệu lực | GP quốc tế |
| LV | `T_GiayPhepLienVanQuocTe` | cơ quan cấp 44, còn hiệu lực | GP_Lienvan |
| KT | `T_GiayThongBao` | thông báo khai thác tuyến | Khai thác tuyến |
| NDH | `T_NguoiDieuHanh` | người điều hành | **không dùng cho VT-06** (dữ liệu cá nhân) |

Các sheet tổng hợp:
- **Tonghop** (`ModTuDong_TongHop_v4.bas`): ma trận *đơn vị kinh doanh vận tải × loại xe (loại phù hiệu) + cột Biển hiệu + Cộng*, mục "I. ĐƠN VỊ VẬN TẢI TRONG NƯỚC".
  - Đơn vị nào trùng biển số hoặc số giấy giữa Bienhieu và Phuhieu thì **lấy theo Phuhieu** (người dùng chốt 02/12/2026).
- **Baocao** (`ModBaoCao.bas`): 11 chỉ tiêu theo kỳ, như tệp "Tổng hợp số liệu Phòng QLVT…xlsx":
  - báo cáo nửa tháng: số GPKD cấp, thông báo tuyến, phù hiệu taxi, tải, hợp đồng, tuyến cố định, GP liên vận Việt Lào, gia hạn liên vận, xe tập lái…;
  - báo cáo quý: xuất bến, kiểm định (không có trên QLVT).
- `tools/gpkd_phuongtien.py`: đối chiếu từng GPKD với phương tiện có phù hiệu.
- `tools/mst_doi_chieu.py`: phân loại theo mã số. 10 chữ số là MST; dạng `\d{2}[A-Z]\d{5,8}` là mã đăng ký hộ kinh doanh.

### 3.2 Phía HTKT (VT-05, VERIFIED)

Gói `QLVT_SYNC_v2` (`app/lib/qlvt/dong-bo.ts`) gồm:

| Phần | Nội dung | Trạng thái |
|---|---|---|
| `thongKe` | số giấy **cấp theo ngày**: GPKD, TB (thông báo tuyến), LV, LV_KHAC, PH_<loại> (XT, HD, CD, TX, TC, XB, DK, CO, DL, CH) | đang gửi |
| `hoSo` | hồ sơ TTHC nhận/xong theo ngày, theo mã thủ tục | đang gửi |
| `hienTai` | số **còn hiệu lực tại lúc lấy**: DV_HL, GPKD_HL, LV_HL, PH_*_HL, sắp hết hạn 30/60/90 ngày, LV quá hạn còn hiệu lực; số gộp hộ kinh doanh `HKD_*` | đang gửi |
| `donVi` | số theo từng DN/HTX (MST, tên, loại DN/HTX) × chỉ tiêu `_HL` | **gửi rỗng**: chưa có nguồn phân loại |

Kênh gửi hiện có:
- Excel (token);
- tiện ích trình duyệt (phiên đăng nhập HTKT + token còn hiệu lực).

Tiện ích chỉ gọi `vuejx.searchES` với `size:0` (chỉ đếm). HTKT không giữ mật khẩu QLVT và không có đường ghi lên QLVT. **Một chiều là đặc tính sẵn có của kiến trúc.** (VERIFIED, thiết kế §13)

## 4. Trường dữ liệu trên QLVT

Nguồn: JS công khai, tải không đăng nhập ngày 02/12/2026: `/assets/don_vi_kdvt.js`, `don_vi_kinh_doanh_van_tai_xem.js`, `quan_ly_phu_hieu.js`, `quan_ly_bien_hieu.js`, `quan_ly_gp_van_tai_quoc_te.js`.

| Collection | Trường (VERIFIED có trong JS) | Ý nghĩa (nhãn trên giao diện) |
|---|---|---|
| `T_DonViKinhDoanh` | `GiayDangKyToChuc.LoaiGiayDangKyToChuc` (danh mục `C_LoaiGiayDangKyToChuc`, có bộ lọc theo `MaMuc.keyword`) | "Loại giấy đăng ký". Ô mã số ghi "Mã số Doanh nghiệp / Hợp tác xã / Hộ kinh doanh", nên **nhiều khả năng đây là trường phân biệt DN/HTX/hộ kinh doanh** (INFERRED) |
| | `LoaiHinhDoanhNghiep` (`C_LoaiHinhDoanhNghiep`) | "Loại hình doanh nghiệp" |
| | `HoatDongKinhDoanh.LoaiHinhKinhDoanh` (`C_LoaiHinhKinhDoanh`, có bộ lọc) | "Loại hình vận tải" |
| | `HinhThucSoHuu`, `TinhTrangToChuc` | hình thức sở hữu, tình trạng hoạt động |
| | `DiaChiHoatDong` (+ `.TinhThanh`) | địa chỉ. Cấp xã/phường: UNKNOWN |
| | `MaSoDoanhNghiep` | khoá nối với phù hiệu, GPKD, giấy phép quốc tế |
| `T_GiayCapPhepPhuongTien` | `LoaiBienHieuPhuHieu`, `MauPhuHieu`, `XeCoGioi.BienSoXe`, `XeCoGioi.DonViKinhDoanh.MaSoDoanhNghiep`, `XeCoGioi.PhanLoaiXeCoGioi`, `HieuLucGiayToVanBan`, `NgayCap`, `NgayHetHan`, `ThuHoi.*` | phù hiệu và biển hiệu |
| `T_XeCoGioi` | `BienSoXe`, `NhanHieu`, `PhanLoaiXeCoGioi`, `DonViKinhDoanh.MaSoDoanhNghiep` | phương tiện của đơn vị |
| `T_GiayCapPhepKinhDoanh` | `ToChuc.*`, `HieuLucGiayToVanBan`, `NgayCap`, `CapLanThu` | GPKD. Có ghi loại hình vận tải hay không: UNKNOWN |
| `T_GiayPhepVanTaiQuocTe` | `LinhVuc` (`C_LinhVucQuocTe`), `LoaiHinhKinhDoanhVanTai`, `HieuLucGiayTo`, `ToChuc.MaSoDoanhNghiep` | giấy phép vận tải quốc tế (cấp cho đơn vị) |
| `T_GiayPhepLienVanQuocTe` | `LinhVuc` (01 = Việt Nam–Lào, VERIFIED 01/12), `PhuongTien.BienSoXe`, `CuaKhau`, `HanNgach`, `HieuLucGiayTo` | giấy phép liên vận (cấp cho xe) |

### 4.1 Đếm thử theo cách phân loại hiện có (INFERRED)

Dữ liệu: bản tải sheet đơn vị ngày 19/11/2026, `data/DV.json`, 927 đơn vị. Chỉ đếm, không in tên.

| Nhóm (đoán theo tên và dạng mã số) | Số đơn vị |
|---|---|
| Doanh nghiệp (tên có "công ty / doanh nghiệp / chi nhánh / DNTN / xí nghiệp") | 733 |
| HTX (tên có "hợp tác xã / HTX") | 50 |
| Hộ kinh doanh (mã đăng ký dạng `NNXnnnnn`) | 111 |
| Hộ kinh doanh (tên có "hộ kinh doanh") | 11 |
| Chưa rõ | 22 |

Tình trạng (cột QLVT): Đang hoạt động 724, trống 185, Ngừng hoạt động 15, Đã giải thể/sáp nhập 3.

Đoán theo tên **để sót 22 đơn vị (2,4%)** và không có căn cứ pháp lý. Phải dùng trường phân loại chính thức của QLVT. Đơn vị nào trường này trống thì để nhóm **"Chưa phân loại"** và hiện rõ trên báo cáo.

## 5. Bộ chỉ tiêu đề xuất (PROPOSED, chờ nghiệp vụ chốt)

Ký hiệu loại đơn vị: `DN`, `HTX`, `HKD`, `CPL` (chưa phân loại).

| Nhóm | Mã đề xuất | Cách đếm | Khớp với Excel |
|---|---|---|---|
| **A. Đơn vị KDVT** | `DV_<loại>_HL`, `DV_<loại>_<tình trạng>` | số đơn vị theo loại × tình trạng | sheet Don vi KDVT |
| | `DV_<loại>_CO_GPKD` | số đơn vị có GPKD còn hiệu lực | GPKD |
| | `DV_LHVT_<mã loại hình vận tải>` | số đơn vị theo loại hình vận tải (một đơn vị có thể nhiều loại hình, nên **không cộng dồn**) | — |
| **B. GPKD trong nước** | `GPKD_<loại>_HL` | GPKD còn hiệu lực theo loại đơn vị | GPKD |
| | `GPKD` (đã có) | cấp theo ngày | Baocao dòng 1 |
| **C. Phù hiệu, biển hiệu** | `PH_<mã>_HL` (đã có) | còn hiệu lực theo loại phù hiệu | Phuhieu |
| | `PH_<mã>_<loại>_HL` | còn hiệu lực theo loại phù hiệu × loại đơn vị | Tonghop (gộp theo loại đơn vị) |
| | `PH_*_HH30/60/90` (đã có) | sắp hết hạn | cảnh báo |
| **D. Phương tiện** | `XE_PH_<mã>_<loại>_HL` | số **biển số khác nhau** có phù hiệu/biển hiệu còn hiệu lực. Trùng giữa phù hiệu và biển hiệu thì tính theo phù hiệu (quy tắc Tonghop) | Tonghop cột Cộng |
| | `XE_KB_<loại>` | số xe khai báo trong `T_XeCoGioi` (chỉ nếu nghiệp vụ chọn) | — |
| **E. Quốc tế** | `QT_<lĩnh vực>_HL`, `QT_<lĩnh vực>` theo ngày | giấy phép vận tải quốc tế theo lĩnh vực (VN–Lào, VN–Campuchia, VN–Lào–Campuchia…) | GP quốc tế |
| | `LV_<lĩnh vực>_HL`, `LV` theo ngày (đã có `LV`, `LV_KHAC`) | giấy phép liên vận theo lĩnh vực | GP_Lienvan, Baocao dòng 7–8 |
| | `LV_CK_<mã cửa khẩu>_HL` | liên vận còn hiệu lực theo cửa khẩu (tuỳ chọn) | GP_Lienvan |
| **F. Bảng Tonghop trên HTKT** | `donVi[]` (đã có khung) | mỗi **DN/HTX**: MST, tên, loại × (PH_<mã>_HL, XE_HL, GPKD_HL, QT_HL, LV_HL) | sheet Tonghop |
| | `HKD_*` (đã có khung) | **hộ kinh doanh chỉ một dòng gộp**: số hộ, số xe theo loại phù hiệu; **không tên, không mã số** | Tonghop (gộp) |

Kiểm tra chéo bắt buộc (máy chủ từ chối gói nếu sai):
- Σ theo loại đơn vị = tổng tương ứng.
- Σ `donVi` + dòng hộ kinh doanh gộp ≤ tổng.
- `XE_PH_*` ≤ `PH_*_HL` + biển hiệu.

## 6. Cách tính (chạy trong trình duyệt đã đăng nhập QLVT, chỉ gửi số tổng hợp)

1. **Bảng loại đơn vị**: `terms` (hoặc `composite` theo trang) trên `T_DonViKinhDoanh.MaSoDoanhNghiep.keyword` kèm loại giấy đăng ký, khoảng 930 nhóm. Kết quả **chỉ nằm trong bộ nhớ trang**.
2. **Phù hiệu theo đơn vị**: `composite` trên `XeCoGioi.DonViKinhDoanh.MaSoDoanhNghiep.keyword × LoaiBienHieuPhuHieu.MaMuc.keyword`, lọc còn hiệu lực. Nối với bảng ở bước 1, rồi cộng theo loại đơn vị.
3. **Phương tiện**: `composite` trên `XeCoGioi.BienSoXe.keyword`, khoảng 9.400 nhóm, phân trang.
   - Biển số đã chuẩn hoá theo `TD_ChuanBien` của Excel.
   - Ghép phù hiệu và biển hiệu, trùng thì lấy phù hiệu.
   - **Không dùng `cardinality`**: ES chỉ đếm xấp xỉ (HyperLogLog), không dùng được cho số chính thức.
4. **GPKD, GP quốc tế, liên vận**: `terms` theo lĩnh vực × hiệu lực, cộng với `date_histogram` theo ngày như VT-05.
5. Lập gói `QLVT_SYNC_v3`:
   - chỉ gồm mã chỉ tiêu, số, và MST + tên của DN/HTX;
   - biển số, mã hộ kinh doanh, tên hộ kinh doanh **không rời trình duyệt**.

Nối và đếm làm ở máy cán bộ, nên máy chủ HTKT (RAM 6 GB) chỉ nhận vài nghìn dòng số. Gói hiện tại giới hạn 2 MB và 5.000 dòng đơn vị, vẫn đủ.

## 7. Dữ liệu cá nhân, pháp lý

- Tên, mã số của **hộ kinh doanh** và **biển số xe** có thể là dữ liệu cá nhân, nên chỉ gửi số gộp, không gửi danh sách.
  - Căn cứ: Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 và NĐ 356/2025/NĐ-CP. **Cần đối chiếu văn bản gốc**: chưa có trong kho VBPL của dự án, đây là thông tin Codex dẫn ở VT-05.
- MST và tên **doanh nghiệp, HTX** là thông tin đăng ký công khai (INFERRED). Vẫn chỉ cho nhóm được xem VT-05 truy cập.
- Không lấy `T_NguoiDieuHanh` (người điều hành) và thông tin người đại diện.
- Kênh đề nghị Bộ chia sẻ dữ liệu chính thức (K1, dự thảo công văn `docs/qlvt/du-thao/`) vẫn là hướng lâu dài. VT-06 chỉ là cách tạm, dựa trên phiên đăng nhập của cán bộ.

## 8. Script thăm dò (ĐÃ chạy thật 02/12/2026, kết quả ở mục 8.1)

`G:\My Drive\QLVT\tools\thamdo_phan_loai_don_vi.js`:
- tệp ASCII, đã kiểm cú pháp bằng `node --check`;
- đã chạy với `vuejx` giả lập, kết quả đúng khuôn.

Script chỉ gọi `size:0` với `terms` trên mã danh mục và `cardinality`. Không lấy MST, tên hay biển số. Cho 6 nhóm: DV, GPKD_HL, PH_HL, XE, QT, LV.

Chạy trên máy đã đăng nhập QLVT:

```
python tools/cdp.py qlvt tools/thamdo_phan_loai_don_vi.js
```

Cũng có thể chạy trong khung trình duyệt của ứng dụng Claude sau khi cán bộ tự đăng nhập.

Kết quả sẽ trả lời các câu hỏi:
- mã nào của `LoaiGiayDangKyToChuc` là DN/HTX/hộ kinh doanh, và bao nhiêu đơn vị bị trống trường này;
- GPKD và phù hiệu có kèm loại đơn vị không. Nếu có thì không cần nối theo MST;
- `T_XeCoGioi` có bao nhiêu xe, bao nhiêu xe không gắn đơn vị;
- lĩnh vực của giấy phép quốc tế và liên vận;
- trường xã/phường có tồn tại không.

### 8.1 Kết quả chạy thật (VERIFIED, 02/12/2026)

Cách chạy: khung trình duyệt của ứng dụng Claude, cán bộ tự đăng nhập. Chỉ dùng `size:0` (đếm, aggs); không có MST, tên hay biển số trong kết quả. Chạy script ở mục 8, cộng thêm một truy vấn đếm chéo (loại giấy × loại hình doanh nghiệp × tình trạng) và một truy vấn dò trường khoá của liên vận. Số `~` là `cardinality` (xấp xỉ), chỉ để thăm dò.

**a. Đơn vị KDVT (`T_DonViKinhDoanh`, 926 đơn vị)**

| `LoaiGiayDangKyToChuc` | Số | `LoaiHinhDoanhNghiep` trong nhóm | Tình trạng trong nhóm |
|---|---|---|---|
| 01 = GCN đăng ký doanh nghiệp | 683 | 001: 615, 004: 34, trống: 30, **003 (HKD): 2, 006 (HTX): 2** | 01: 574, trống: 95, 02: 14 |
| 02 = GCN đăng ký hợp tác xã | 48 | 006: 31, 002: 15, trống: 2 | 01: 40, trống: 4, 03: 3, 02: 1 |
| 03 = GCN đăng ký hộ kinh doanh | 128 | 005: 92, 003: 21, trống: 15 | 01: 72, trống: 56 |
| trống | 67 | **trống: 36**, 001: 24, 005: 3, 006: 3, 004: 1 | 01: 36, trống: 31 |

- **Trường phân loại chính thức là `LoaiGiayDangKyToChuc`: 01 = DN, 02 = HTX, 03 = HKD** (VERIFIED).
- Danh mục `LoaiHinhDoanhNghiep` **có mã trùng nghĩa**: 001 = Công ty CP/TNHH, 004 = DNTN, 002 và 006 = HTX, 003 và 005 = Hộ kinh doanh.
- Quy tắc đề xuất (PROPOSED): lấy theo loại giấy; trống thì lấy theo loại hình doanh nghiệp; trống cả hai thì "Chưa phân loại". Kết quả:

  | DN | HTX | HKD | Chưa phân loại | Cộng |
  |---|---|---|---|---|
  | 708 | 51 | 131 | 36 | 926 |

  Có 4 đơn vị loại giấy 01 (DN) nhưng loại hình ghi HKD (2) hoặc HTX (2): theo quy tắc thì lấy loại giấy, và nên liệt kê cho cán bộ rà.
- Tình trạng: 01 Đang hoạt động 722, trống 186, 02 Ngừng hoạt động 15, 03 Đã giải thể/sáp nhập 3.
- Loại hình vận tải (`HoatDongKinhDoanh.LoaiHinhKinhDoanh`): một đơn vị có nhiều loại hình (tổng 1.222 > 926), nên **không cộng dồn**. Danh mục cũng có mã trùng nghĩa (01, 05, 07 đều là "hành khách theo hợp đồng"), nên phải gộp theo tên. Hàng hoá ô tô 719, hợp đồng 189 + 56 + 37, công-ten-nơ 166, taxi 33, buýt 9, xe 4 bánh có động cơ chở khách 6 và chở hàng 1, trống 86.
- Tỉnh (`DiaChiHoatDong.TinhThanh`): 44 = Quảng Bình 698, 45 = Quảng Trị 227, trống 1. Đây là **mã tỉnh trước sáp nhập**, nên có thể tách "khu vực Quảng Bình cũ / Quảng Trị cũ".
- Xã/phường (`DiaChiHoatDong.XaPhuong`): có trường, khoảng 53 giá trị, nhưng **trống 586/926 (63%)**, nên chưa đủ để thống kê theo xã.
- `HoatDongKinhDoanh.GiayCapPhepKinhDoanh.HieuLucGiayToVanBan` trống toàn bộ: hiệu lực GPKD phải lấy từ `T_GiayCapPhepKinhDoanh`.

**b. GPKD còn hiệu lực (`T_GiayCapPhepKinhDoanh`, 533 giấy, khoảng 530 MST)**: bản chụp đơn vị trên giấy gần như không có loại (496/533 trống loại giấy, các trường loại hình đều trống). Vì vậy **phải nối theo MST với bảng đơn vị** (mục 6, bước 1).

**c. Phù hiệu, biển hiệu còn hiệu lực (`T_GiayCapPhepPhuongTien`, 9.461 giấy)**
- Theo loại: XT 4.772, HĐ 2.628, TX 933, CĐ 411, ĐK 398, CO 233, XB 42, DL (biển hiệu) 31, TC 6, CH 2, trống 5.
- Bản chụp đơn vị trên giấy không có loại giấy đăng ký (9.459 trống), và `XeCoGioi.PhanLoaiXeCoGioi` trống toàn bộ. Nên phải **nối theo MST**; loại xe lấy theo loại phù hiệu.
- MST trống: 8 giấy. Đây là ngoại lệ, phải đưa vào dòng "Chưa gắn đơn vị".

**d. Xe khai báo (`T_XeCoGioi`)**
- 20.646 bản ghi, khoảng 18.267 biển khác nhau.
- 1.284 xe không gắn MST.
- Các xe gắn khoảng **1.960 MST khác nhau, nhiều hơn 926 đơn vị trong danh sách**: bảng này gồm cả xe của đơn vị ngoài danh sách hoặc đơn vị cũ.
- Phân loại xe có ở bảng này (ô tô tải 5.982, ô tô con 3.981, ô tô khách 2.290, đầu kéo 1.765…; trống 5.724).
- Kết luận (INFERRED): `T_XeCoGioi` **không hợp làm "số phương tiện kinh doanh vận tải" của tỉnh**. Điều này củng cố đề xuất đếm xe có phù hiệu/biển hiệu còn hiệu lực (câu hỏi 1, mục 9).

**e. Quốc tế (cơ quan cấp 44)**
- Giấy phép vận tải quốc tế: 26, đều là 01 = Việt Nam–Lào, đều còn hiệu lực. `LoaiHinhKinhDoanhVanTai` trống.
- Liên vận: 6.217 giấy (còn hiệu lực 6.212, hết hiệu lực 5).
  - Theo lĩnh vực: 01 = VN–Lào 6.197, 02 = VN–Campuchia 6, 03 = VN–Lào–Campuchia 14.
  - Theo cửa khẩu: "Tất cả cửa khẩu" 5.177, Lao Bảo–Densavanh 925, La Lay 75, Cha Lo–Na Phao 34, còn lại vài giấy.
  - Biển số khoảng 3.368 xe khác nhau.
  - **3.001/6.212 giấy còn hiệu lực trống `ToChuc.MaSoDoanhNghiep`.** Đã thử 6 trường khoá khác, đều trống. Vì vậy số liên vận **theo từng đơn vị** chỉ nối được khoảng một nửa. Số tổng theo lĩnh vực và cửa khẩu vẫn đúng. Liên vận trống MST thuộc về ai: UNKNOWN.

## 9. Câu hỏi cần nghiệp vụ chốt

1. "Số phương tiện" là **xe có phù hiệu/biển hiệu còn hiệu lực** (như Tonghop, đề xuất) hay **xe khai báo trong `T_XeCoGioi`**? → **ĐÃ CHỐT 02/12/2026 (người dùng): xe có phù hiệu/biển hiệu còn hiệu lực**, đếm theo biển số khác nhau, trùng thì lấy theo phù hiệu. Không dùng `T_XeCoGioi`.
2. Trên HTKT có hiện **danh sách từng DN/HTX** (MST, tên, số xe) không, hay chỉ số tổng theo loại?
3. Phần quốc tế gồm cả **giấy phép vận tải quốc tế** (cấp cho đơn vị) và **giấy phép liên vận** (cấp cho xe)?
4. Có cần thống kê theo **xã/phường** không? Trường có nhưng trống 63% (mục 8.1a). Đề xuất thay bằng **khu vực Quảng Bình cũ / Quảng Trị cũ** (mã tỉnh 44/45, gần đủ).
5. Đơn vị trống loại giấy đăng ký: dùng quy tắc mục 8.1a (loại giấy → loại hình DN → "Chưa phân loại": còn 36 đơn vị), hay đoán thêm theo tên như Excel?
6. Liên vận: chấp nhận **chỉ thống kê tổng** theo lĩnh vực và cửa khẩu, và không chia theo đơn vị, vì gần nửa giấy trống MST?

**Người dùng chốt 02/12/2026** (VERIFIED theo tin nhắn "2a, 3a, còn lại đồng ý"):

| Câu | Chốt |
|---|---|
| 1 | Số phương tiện = biển số khác nhau có phù hiệu/biển hiệu còn hiệu lực; trùng thì lấy phù hiệu |
| 2 | **Có danh sách từng DN/HTX** (MST, tên, số xe theo loại phù hiệu, như Tonghop). Hộ kinh doanh chỉ một dòng gộp, không tên, không mã |
| 3 | Quốc tế gồm **cả** giấy phép vận tải quốc tế và giấy phép liên vận |
| 4 | Thống kê theo khu vực **Quảng Bình cũ (44) / Quảng Trị cũ (45)**, không theo xã/phường |
| 5 | Phân loại: loại giấy đăng ký → loại hình doanh nghiệp → "Chưa phân loại" |
| 6 | Liên vận chỉ thống kê tổng theo lĩnh vực và cửa khẩu, không chia theo đơn vị |

## 10. Các bước tiếp theo

| Bước | Việc | Mức | Ghi chú |
|---|---|---|---|
| 1 | Chạy script thăm dò, ghi kết quả vào mục 8 | LOW | **XONG 02/12/2026** (mục 8.1) |
| 2 | Nghiệp vụ trả lời mục 9; chốt từ điển chỉ tiêu | — | **XONG 02/12/2026** (bảng chốt cuối mục 9). Danh sách 142 mã nằm ở `app/lib/qlvt/tong-hop-don-vi.ts`, không thêm vào `dinh_nghia_chi_tieu.py` (Excel vẫn lập gói v2) |
| 3 | JS lập gói v3 (mở rộng `qlvt_dongbo.js` qua template) và tiện ích. Thử với ES giả lập | M | **XONG**: `G:\My Drive\QLVT\tools\qlvt_dongbo_v3.js` (DB_JS_v2_20261202), tiện ích 1.1.0 `EXT_v2_20261202`, gói `G:\My Drive\QLVT61119_API\TienIch_QLVT_HTKT_v2.zip`. ES giả lập 5/5; chạy thật mục 11 |
| 4 | HTKT: mở danh sách mã trong `dong-bo.ts`, kiểm tra chéo mục 5, trang "Tổng hợp đơn vị" (bảng như Tonghop + xuất Excel) | M | **XONG** (chưa thử trên CSDL bản sao): `/dashboard/phong-ql-vt/so-lieu-qlvt/tong-hop`, `GET /api/qlvt/tong-hop/xuat`. Không cần migration |
| 5 | Phản biện Codex 1 vòng, thử trên bản sao CSDL, push `main` (người dùng duyệt) | M / CRITICAL | |

## 11. Kết quả triển khai mã (02/12/2026, chưa lên production)

- Chạy thật JS v3 trên QLVT, **không gửi** (VERIFIED, 02/12/2026): đơn vị 926 (DN 708, HTX 51, HKD 131, chưa phân loại 36); phương tiện 9.400 (DN 3.862, HTX 5.027, HKD 104, chưa phân loại 407; Quảng Bình cũ 8.370, Quảng Trị cũ 475, chưa xác định 555); GPKD còn hiệu lực DN 424, HTX 30, HKD 60, chưa phân loại 20; GP vận tải quốc tế Việt – Lào 26; liên vận Việt – Lào 6.192, Việt Nam – Campuchia 6, Việt – Lào – Campuchia 14. `kiemTongHop` trên số thật: 142/142 mã, 0 lỗi. Gói khoảng 209 KB.
- Liệt kê được 447 DN (3.842/3.862 xe) và 32 HTX (4.459/5.027 xe). Phần còn lại hiện ở dòng "không liệt kê được". Nguyên nhân (thăm dò chỉ đếm): 14 HTX có MST sai dạng thật trên QLVT. Trong đó 4 mã 12 chữ số (khả năng là CCCD, nên không được lưu), 3 mã 9 chữ số (CMND cũ), 2 mã 6 chữ số, 1 mã 3 chữ số, 1 mã 13 chữ số, 3 mã có hậu tố chữ. Đề nghị Phòng QLVT sửa MST các đơn vị này trên QLVT.
- MST trên QLVT có khi dính khoảng trắng hoặc tab ở đầu, cuối. JS bỏ khoảng trắng rồi gộp các bản ghi cùng MST; trùng MST mà khác loại thì không liệt kê.

