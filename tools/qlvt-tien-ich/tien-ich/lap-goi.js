// SINH TỰ ĐỘNG bởi tools/qlvt-tien-ich/gen.mjs từ G:/My Drive/QLVT/tools/qlvt_dongbo_v3.js — KHÔNG sửa tay.
// sha256 nguồn: beb83e1678c4f024b4ff5f48936e73139d49c3730e96d72449bb14b0dc8fc930
// sha256 nguồn danh sách (G:/My Drive/QLVT/tools/qlvt_danhsach_v1.js): 1ebfa233e9693ceb296b167b8b8a5ee0e4b3b8082d5425e0e02dbc13e17c23f0
export const PHIEN_BAN_JS = 'DB_JS_v2_20261202'
export const SHA256_NGUON = 'beb83e1678c4f024b4ff5f48936e73139d49c3730e96d72449bb14b0dc8fc930'
export const PHIEN_BAN_JS_DS = 'DS_JS_v1_20261203'
export const SHA256_NGUON_DS = '1ebfa233e9693ceb296b167b8b8a5ee0e4b3b8082d5425e0e02dbc13e17c23f0'
// Chạy trong tab QLVT (world MAIN) qua chrome.scripting.executeScript: hàm phải tự chứa, không tham chiếu biến ngoài.
export const lapGoi = async function (VER) {
  try {
    return await ((async function(VBA_VER) {
  // qlvt_dongbo_v3.js (02/12/2026) - VT-06: lap goi QLVT_SYNC_v3 = goi v2 (qlvt_dongbo.js, giu nguyen tung dong)
  // + so tong hop theo loai don vi (DN/HTX/ho kinh doanh/chua phan loai), khu vuc, phuong tien, quoc te + so theo DN/HTX.
  // La nguon JS cua tien ich HTKT tools/qlvt-tien-ich (gen.mjs). Excel (ModDongBoHTKT) van dung qlvt_dongbo.js (goi v2).
  // CHI DOC: size:0 + aggs/composite, khong tai tung ban ghi, khong ghi gi len QLVT. Goi CO MST + ten DN/HTX (nguoi dung
  // chot 02/12/2026); KHONG co bien so, ten/ma ho kinh doanh, don vi chua phan loai.
  // Tien ich goi ham nay (gen.mjs nhung vao lap-goi.js) -> "OK;" + base64 UTF-8 cua JSON. KHONG nhung vao VBA.
  // Hop dong goi = HTKT app/lib/qlvt/dong-bo.ts (kiemTraGoi). Moi kiem tra o day sai -> throw (KHONG gui goi do).
  // Truong da kiem chung tren may chu that 01/12/2026 (NGHIEN_CUU_API_THONG_KE_TTHC.md muc 7a, thiet ke VT-05 muc 4.1):
  //  - giay: NgayCap / NgayKyThongBao / NgayHetHan la epoch ms; date_histogram calendar_interval 'day' + time_zone +07:00 chay duoc;
  //  - ho so: ThongTinHoSo.receiveDate_date la epoch ms (kiem that 02/12/2026; receiveDate_date o cap goc KHONG ton tai); finishDate la CHUOI dd/MM/yyyy HH:mm:ss (range phai co format + time_zone).
  // Dinh nghia (PROPOSED, cho nghiep vu duyet): xem thiet ke VT-05 muc 12 (HTKT docs/qlvt/QLVT_BAO_CAO_TU_DONG_THIET_KE.md).
  var VER = 'DB_JS_v2_20261202';
  var TU_DIEN = 'DN_v2_20261201'; // phai = PHIEN_BAN trong tools/dinh_nghia_chi_tieu.py (gen_vba.py kiem)
  var TU = '2024-01-01';          // dau pham vi chuoi theo ngay (may chu doi <= 2024-01-01)
  var MA_PH = ['XT', 'HD', 'CD', 'TX', 'TC', 'XB', 'DK', 'CO', 'DL', 'CH', 'KHONGMA']; // = MA_PHU_HIEU cua HTKT
  var MA_TT = ['QLVTQT_GIA_HAN', 'QLVTQT_VN_LAO', 'QLVTQT_VN_CPC', 'QLVTQT_VN_LCPC'];  // + KHONGMA (= MA_THU_TUC cua HTKT)
  var TT_NHAN = ['done', 'processing', 'unresolved', 'releasing', 'waiting']; // cot "Nhan giai quyet" cua trang bao cao QLVT
  var HL = ['01', '001'];          // ma con hieu luc (nhu qlvt_thongke.js)
  var NGAY = 86400000, GIO7 = 7 * 3600000;
  if (!/^[A-Za-z0-9_.\-]{1,60}$/.test(String(VBA_VER))) throw new Error('phien ban VBA khong hop le');

  var soTruyVan = 0;
  function sleep(n) { return new Promise(function(r) { setTimeout(r, n); }); }
  // Goi may chu: toi da 3 lan, moi lan cho 30 giay. Phan hoi phai DAY DU (timed_out=false, _shards.failed=0,
  // khong terminated_early, hits.total chinh xac) - giong qlvt_thongke.js; khong day du -> throw, khong gui goi.
  async function es(col, body) {
    var last = '';
    for (var k = 0; k < 3; k++) {
      try {
        soTruyVan++;
        var x = await Promise.race([vuejx.searchES(col, body), sleep(30000).then(function() { return null; })]);
        var s = x && x.search;
        if (s) {
          if (s.timed_out !== false) last = 'timed_out=' + s.timed_out;
          else if (!s._shards || s._shards.failed !== 0) last = 'shard loi/thieu _shards';
          else if (s.terminated_early === true) last = 'may chu dung som (terminated_early)';
          else if (!s.hits || !s.hits.total || typeof s.hits.total.value !== 'number') last = 'thieu hits.total';
          else if (s.hits.total.relation !== 'eq') last = 'tong khong chinh xac (relation=' + s.hits.total.relation + ')';
          else return s;
        } else last = x ? 'tra rong' : 'qua 30 giay';
      } catch (e) { last = String((e && e.message) || e).slice(0, 120); }
      await sleep(800 * (k + 1));
    }
    throw new Error(col + ': khong co phan hoi day du sau 3 lan (' + last + '; het phien dang nhap?)');
  }
  function sub(o, n, ten) { // aggregation con (filter/missing): phai co doc_count
    var a = o ? o[n] : null;
    if (!a || typeof a.doc_count !== 'number') throw new Error(ten + ': thieu aggregation ' + n);
    return a;
  }
  function bks(o, n, ten) { // terms: buckets day du, khong bi cat
    var a = o ? o[n] : null;
    if (!a || !Array.isArray(a.buckets)) throw new Error(ten + ': thieu buckets ' + n);
    if (a.sum_other_doc_count) throw new Error(ten + ': terms bi cat (' + a.sum_other_doc_count + ' ban ghi ngoai danh sach)');
    if (a.doc_count_error_upper_bound) throw new Error(ten + ': terms dem xap xi (sai so ' + a.doc_count_error_upper_bound + ')'); // Codex VT-05 GD2 #9
    return a.buckets;
  }
  // Ngay cua bucket date_histogram: key_as_string yyyy-MM-dd trong pham vi VA key (epoch) dung 00:00 gio VN cua ngay do (Codex #12)
  function ngayBk(b, ten) {
    var k = b.key_as_string;
    if (typeof k !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(k) || k < TU || k > DEN) throw new Error(ten + ': ngay ngoai pham vi ' + k);
    if (typeof b.key !== 'number' || b.key !== dauNgay(k)) throw new Error(ten + ': bucket ' + k + ' khong dung 00:00 gio VN (key=' + b.key + ')');
    if (!(b.doc_count > 0)) throw new Error(ten + ': bucket rong ' + k);
    return k;
  }
  function khoa(s) { // bo dau, viet hoa, chi giu A-Z0-9: "H\u0110" -> "HD"
    return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\u0111/g, 'd').replace(/\u0110/g, 'D')
      .toUpperCase().replace(/[^A-Z0-9]/g, '');
  }
  function ngayVN(t) { return new Date(t + GIO7).toISOString().slice(0, 10); }
  function dauNgay(s) { return Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) - GIO7; }
  function dmy(s) { return s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4); }
  function r(f, o) { var x = {}; x[f] = o; return { range: x }; }
  function q(m) { return { bool: { filter: { match: { site: 'guest' } }, must: [{ match: { 'TrangThaiDuLieu.MaMuc': '02' } }].concat(m) } }; }
  function hist(f) { return { date_histogram: { field: f, calendar_interval: 'day', time_zone: '+07:00', format: 'yyyy-MM-dd', min_doc_count: 1 } }; }

  for (var w = 0; w < 40 && !(window.vuejx && vuejx.searchES); w++) await sleep(500);
  if (!(window.vuejx && vuejx.searchES)) throw new Error('vuejx chua san sang (chua dang nhap?)');

  var lucBatDau = new Date(), BAY_GIO = lucBatDau.getTime();
  var DEN = ngayVN(BAY_GIO), A = dauNgay(TU), B = dauNgay(DEN) + NGAY - 1;

  // Bo aggregation cho mot nhom giay theo truong ngay F: chuoi theo ngay trong [A,B], so ngay tuong lai, so thieu ngay.
  // hlF/hhF: truong hieu luc / ngay het han (null = khong tinh so hien tai).
  function aggGiay(F, hlF, hhF) {
    var a = { trong: { filter: r(F, { gte: A, lte: B }), aggs: { d: hist(F) } },
              tl: { filter: r(F, { gt: B }) },
              kn: { missing: { field: F } } };
    if (hlF) {
      var hl = { terms: {} }; hl.terms[hlF] = HL;
      a.hl = { filter: hl, aggs: {
        hh30: { filter: r(hhF, { gt: BAY_GIO, lte: BAY_GIO + 30 * NGAY }) },
        hh60: { filter: r(hhF, { gt: BAY_GIO, lte: BAY_GIO + 60 * NGAY }) },
        hh90: { filter: r(hhF, { gt: BAY_GIO, lte: BAY_GIO + 90 * NGAY }) },
        qh: { filter: r(hhF, { lt: BAY_GIO }) } } };
    }
    return a;
  }
  // Doc mot nhom: tra {tong, tl, kn, ngay:{yyyy-MM-dd: so}, hl?}; tu kiem cong cac ngay = tong trong pham vi.
  function docGiay(o, ten, coHL) {
    var t = sub(o, 'trong', ten), ngay = {}, cong = 0;
    bks(t, 'd', ten).forEach(function(b) {
      var k = ngayBk(b, ten);
      ngay[k] = (ngay[k] || 0) + b.doc_count; cong += b.doc_count;
    });
    if (cong !== t.doc_count) throw new Error(ten + ': cong theo ngay ' + cong + ' khac tong trong pham vi ' + t.doc_count);
    var kq = { tong: t.doc_count, tl: sub(o, 'tl', ten).doc_count, kn: sub(o, 'kn', ten).doc_count, ngay: ngay };
    if (coHL) {
      var h = sub(o, 'hl', ten);
      kq.hl = { HL: h.doc_count, HH30: sub(h, 'hh30', ten).doc_count, HH60: sub(h, 'hh60', ten).doc_count,
                HH90: sub(h, 'hh90', ten).doc_count, QUA_HAN_CON_HL: sub(h, 'qh', ten).doc_count };
    }
    return kq;
  }

  var HS_DOMAIN = 'C_QuyTrinhXuLy.ThuTucHanhChinh.domain.keyword';
  var nhom = {};
  MA_TT.forEach(function(m) { var t = {}; t[HS_DOMAIN] = m; nhom[m] = { term: t }; });
  nhom.KHONGMA = { bool: { must_not: { exists: { field: HS_DOMAIN } } } };
  var NHAN = { terms: { 'ThongTinHoSo.dossierStatus.keyword': TT_NHAN } };
  var LV_TEN = 'VAN TAI QUOC TE VIET NAM - LAO';

  var res = await Promise.all([
    es('T_GiayCapPhepKinhDoanh', { size: 0, track_total_hits: true, query: q([]),
      aggs: aggGiay('NgayCap', 'HieuLucGiayToVanBan.MaMuc.keyword', 'NgayHetHan') }),
    es('T_GiayThongBao', { size: 0, track_total_hits: true, query: q([]), aggs: aggGiay('NgayKyThongBao', null, null) }),
    es('T_GiayCapPhepPhuongTien', { size: 0, track_total_hits: true, query: q([]),
      aggs: { l: { terms: { field: 'LoaiBienHieuPhuHieu.MaMuc.keyword', size: 100, missing: 'KHONGMA' },
        aggs: aggGiay('NgayCap', 'HieuLucGiayToVanBan.MaMuc.keyword', 'NgayHetHan') } } }),
    es('T_GiayPhepLienVanQuocTe', { size: 0, track_total_hits: true,
      query: q([{ match: { 'CoQuanCap.MaSoCoQuan.keyword': '44' } }]),
      aggs: { l: { terms: { field: 'LinhVuc.MaMuc.keyword', size: 100, missing: 'KHONGMA' },
        aggs: Object.assign({ ten: { terms: { field: 'LinhVuc.TenMuc.keyword', size: 5, missing: 'KHONGTEN' } } },
          aggGiay('NgayCap', 'HieuLucGiayTo.MaMuc.keyword', 'NgayHetHan')) } } }),
    es('T_DonViKinhDoanh', { size: 0, track_total_hits: true, query: q([]) }),
    es('T_HoSoQLVT', { size: 0, track_total_hits: true, query: q([]),
      aggs: { t: { filters: { filters: nhom }, aggs: {
        nhan: { filter: { bool: { must: [NHAN, r('ThongTinHoSo.receiveDate_date', { gte: A, lte: B })] } }, aggs: { d: hist('ThongTinHoSo.receiveDate_date') } },
        tl: { filter: { bool: { must: [NHAN, r('ThongTinHoSo.receiveDate_date', { gt: B })] } } },
        kn: { filter: { bool: { must: [NHAN], must_not: { exists: { field: 'ThongTinHoSo.receiveDate_date' } } } } },
        xong: { filter: { bool: { must: [{ term: { 'ThongTinHoSo.dossierStatus.keyword': 'done' } },
          r('ThongTinHoSo.finishDate', { gte: dmy(TU) + ' 00:00:00', lte: dmy(DEN) + ' 23:59:59', format: 'dd/MM/yyyy HH:mm:ss', time_zone: '+07:00' })] } },
          aggs: { d: hist('ThongTinHoSo.finishDate') } } } } } })
  ]);

  var lucKetThuc = new Date();
  if (ngayVN(lucKetThuc.getTime()) !== DEN) throw new Error('qua nua dem trong luc lay so: chay lai');

  var pvTK = [], rowsTK = [], hienTai = {};
  function themTK(ma, g) {
    pvTK.push({ ma: ma, tuNgay: TU, denNgay: DEN, tong: g.tong, soNgayTuongLai: g.tl, soKhongNgay: g.kn });
    Object.keys(g.ngay).sort().forEach(function(k) { rowsTK.push([k, ma, g.ngay[k]]); });
  }
  function themHT(ma, hl) { Object.keys(hl).forEach(function(k) { hienTai[ma + '_' + k] = hl[k]; }); }
  function rong() { return { tong: 0, tl: 0, kn: 0, ngay: {}, hl: { HL: 0, HH30: 0, HH60: 0, HH90: 0, QUA_HAN_CON_HL: 0 } }; }
  function gop(a, b) { // cong hai nhom (gom nhieu bucket vao mot chi tieu)
    a.tong += b.tong; a.tl += b.tl; a.kn += b.kn;
    Object.keys(b.ngay).forEach(function(k) { a.ngay[k] = (a.ngay[k] || 0) + b.ngay[k]; });
    if (b.hl) Object.keys(b.hl).forEach(function(k) { a.hl[k] += b.hl[k]; });
    return a;
  }
  function tongHits(s) { return s.hits.total.value; }

  // GPKD
  var g = docGiay(res[0].aggregations, 'GPKD', true);
  if (g.tong + g.tl + g.kn > tongHits(res[0])) throw new Error('GPKD: tong cac phan vuot tong so ban ghi');
  themTK('GPKD', g); themHT('GPKD', g.hl);
  // Thong bao khai thac tuyen
  g = docGiay(res[1].aggregations, 'TB', false);
  if (g.tong + g.tl + g.kn > tongHits(res[1])) throw new Error('TB: tong cac phan vuot tong so ban ghi');
  themTK('TB', g);
  // Phu hieu theo loai (ma la LoaiBienHieuPhuHieu.MaMuc bo dau; ma la -> throw, cho cap nhat tu dien)
  var ph = {}, cong = 0;
  MA_PH.forEach(function(m) { ph[m] = rong(); });
  bks(res[2].aggregations, 'l', 'PH').forEach(function(b) {
    var m = b.key === 'KHONGMA' ? 'KHONGMA' : khoa(b.key);
    if (!ph[m]) throw new Error('PH: loai phu hieu chua co trong tu dien: ' + String(b.key).slice(0, 20) + ' (' + b.doc_count + ')');
    gop(ph[m], docGiay(b, 'PH_' + m, true)); cong += b.doc_count;
  });
  if (cong !== tongHits(res[2])) throw new Error('PH: tong theo loai ' + cong + ' khac tong ' + tongHits(res[2]));
  MA_PH.forEach(function(m) { themTK('PH_' + m, ph[m]); themHT('PH_' + m, ph[m].hl); });
  // Lien van (co quan 44): ma linh vuc 01 = Viet Nam - Lao (kiem ten moi lan); ma khac gop LV_KHAC
  var lv = rong(), lvk = rong(); cong = 0;
  bks(res[3].aggregations, 'l', 'LV').forEach(function(b) {
    var x = docGiay(b, 'LV_' + khoa(b.key), true);
    if (b.key === '01') {
      var tb = bks(b, 'ten', 'LV'), nTen = 0;
      tb.forEach(function(t) {
        if (khoa(t.key) !== khoa(LV_TEN)) throw new Error('LV: ma linh vuc 01 co ten khac ten da duyet: ' + String(t.key).slice(0, 60));
        nTen += t.doc_count;
      });
      if (nTen !== b.doc_count) throw new Error('LV: ma 01 co ' + b.doc_count + ' ban ghi nhung ' + nTen + ' ban ghi co ten');
      gop(lv, x);
    } else gop(lvk, x);
    cong += b.doc_count;
  });
  if (cong !== tongHits(res[3])) throw new Error('LV: tong theo linh vuc ' + cong + ' khac tong ' + tongHits(res[3]));
  themTK('LV', lv); themHT('LV', lv.hl); themTK('LV_KHAC', lvk);
  // Don vi KDVT (cung truy van voi sheet "Don vi KDVT"; may chu chua co truong hieu luc don vi -> dem moi don vi)
  hienTai.DV_HL = tongHits(res[4]);

  // Ho so theo ngay theo ma thu tuc: nhan (ThongTinHoSo.receiveDate_date, trang thai "nhan giai quyet") va xong (finishDate, done)
  var pvHS = [], rowsHS = [], t = res[5].aggregations && res[5].aggregations.t;
  if (!t || !t.buckets || Array.isArray(t.buckets)) throw new Error('HoSo: thieu filters t');
  MA_TT.concat(['KHONGMA']).forEach(function(m) {
    var b = t.buckets[m], ten = 'HS_' + m;
    if (!b || typeof b.doc_count !== 'number') throw new Error(ten + ': thieu bucket');
    var nh = sub(b, 'nhan', ten), xo = sub(b, 'xong', ten), ngay = {}, cn = 0, cx = 0;
    bks(nh, 'd', ten).forEach(function(d) {
      var k = ngayBk(d, ten + ' nhan');
      ngay[k] = ngay[k] || [0, 0]; ngay[k][0] += d.doc_count; cn += d.doc_count;
    });
    bks(xo, 'd', ten).forEach(function(d) {
      var k = ngayBk(d, ten + ' xong');
      ngay[k] = ngay[k] || [0, 0]; ngay[k][1] += d.doc_count; cx += d.doc_count;
    });
    if (cn !== nh.doc_count || cx !== xo.doc_count) throw new Error(ten + ': cong theo ngay ' + cn + '/' + cx + ' khac tong ' + nh.doc_count + '/' + xo.doc_count);
    pvHS.push({ ma: m, tuNgay: TU, denNgay: DEN, tongNhan: cn, tongXong: cx,
      soNgayTuongLai: sub(b, 'tl', ten).doc_count, soKhongNgay: sub(b, 'kn', ten).doc_count });
    Object.keys(ngay).sort().forEach(function(k) { if (ngay[k][0] + ngay[k][1] > 0) rowsHS.push([k, m, ngay[k][0], ngay[k][1]]); });
  });
  // Chan sai ten truong ngay nhan (02/12/2026: 'receiveDate_date' cap goc -> moi ma "nhan" = 0, "khong ngay" = toan bo)
  var tongNhan = 0, tongKhongNgay = 0;
  pvHS.forEach(function(p) { tongNhan += p.tongNhan; tongKhongNgay += p.soKhongNgay; });
  if (tongKhongNgay > tongNhan) throw new Error('HoSo: ' + tongKhongNgay + ' ho so khong co ngay nhan, nhieu hon ' + tongNhan + ' ho so co ngay: truong ngay nhan sai?');

  // ===== VT-06 (goi v3): tong hop theo loai don vi, khu vuc, phuong tien, quoc te =====
  // Nguoi dung chot 02/12/2026 (HTKT docs/qlvt/NGHIEN_CUU_THONG_KE_DON_VI_PHUONG_TIEN_QLVT.md muc 9). Danh sach ma =
  // HTKT app/lib/qlvt/tong-hop-don-vi.ts (MA_TONG_HOP, 142 ma, gui DU ke ca so 0).
  // Bien so, ma va ten ho kinh doanh / don vi chua phan loai CHI nam trong bo nho trang, KHONG vao goi.
  // Truong va ma danh muc da tham do that 02/12/2026 (muc 8.1): loai giay 01 DN / 02 HTX / 03 HKD; loai hinh DN
  // 001,004 DN / 002,006 HTX / 003,005 HKD; tinh trang 01/02/03; tinh 44 Quang Binh cu / 45 Quang Tri cu.
  var LOAI = ['DN', 'HTX', 'HKD', 'CPL'], KV = ['QB', 'QT', 'KXD'], TTC = ['HD', 'NGUNG', 'GIAI_THE', 'KXD'];
  var LVQ = ['LAO', 'CPC', 'LAO_CPC', 'KHAC'];
  var CK = ['TAT_CA', 'LAO_BAO', 'LA_LAY', 'CHA_LO', 'CAU_TREO', 'NAM_CAN', 'MOC_BAI', 'KHAC', 'KXD'];
  var MA_GIAY = { '01': 'DN', '02': 'HTX', '03': 'HKD' };
  var MA_LHDN = { '001': 'DN', '004': 'DN', '002': 'HTX', '006': 'HTX', '003': 'HKD', '005': 'HKD' };
  var MA_TTC = { '01': 'HD', '02': 'NGUNG', '03': 'GIAI_THE' };
  var MA_KV = { '44': 'QB', '45': 'QT' };
  var MA_LVQ = { '01': ['LAO', 'VAN TAI QUOC TE VIET NAM - LAO'], '02': ['CPC', 'VAN TAI QUOC TE VIET NAM - CAMPUCHIA'],
                 '03': ['LAO_CPC', 'VAN TAI QUOC TE VIET NAM - LAO - CAMPUCHIA'] };
  var CK_DAU = [['LAOBAO', 'LAO_BAO'], ['LALAY', 'LA_LAY'], ['CHALO', 'CHA_LO'], ['CAUTREO', 'CAU_TREO'], ['NAMCAN', 'NAM_CAN'], ['MOCBAI', 'MOC_BAI']];
  // = RE_MST, RE_TEN_DN, RE_TEN_HTX cua HTKT dong-bo.ts: don vi khong qua -> khong liet ke (so van nam trong tong theo loai)
  var RE_MST = /^[0-9]{10}(-[0-9]{3})?$/;
  var RE_TEN_DN = /(c\u00f4ng ty|doanh nghi\u1ec7p|chi nh\u00e1nh|dntn|t\u1ed5ng c\u00f4ng ty|x\u00ed nghi\u1ec7p)/iu;
  var RE_TEN_HTX = /(h\u1ee3p t\u00e1c x\u00e3|htx|li\u00ean hi\u1ec7p h\u1ee3p t\u00e1c x\u00e3)/iu;
  var CQ44 = { match: { 'CoQuanCap.MaSoCoQuan.keyword': '44' } };
  function hlq(f) { var t = {}; t[f] = HL; return { terms: t }; }
  function nguon(ten, f) { var o = {}; o[ten] = { terms: { field: f, missing_bucket: true } }; return o; }

  var TH = {};
  function dat0(k) { TH[k] = 0; }
  LOAI.forEach(function(l) {
    dat0('TH_DV_' + l);
    TTC.forEach(function(t) { dat0('TH_DV_' + l + '_TT_' + t); });
    KV.forEach(function(k) { dat0('TH_DV_' + l + '_KV_' + k); });
  });
  LOAI.forEach(function(l) { dat0('TH_GPKD_' + l); });
  MA_PH.forEach(function(m) {
    LOAI.forEach(function(l) { dat0('TH_PH_' + m + '_' + l); });
    KV.forEach(function(k) { dat0('TH_PH_' + m + '_KV_' + k); });
  });
  dat0('TH_XE'); LOAI.forEach(function(l) { dat0('TH_XE_' + l); }); KV.forEach(function(k) { dat0('TH_XE_KV_' + k); });
  LVQ.forEach(function(x) { dat0('TH_QT_' + x); }); LOAI.forEach(function(l) { dat0('TH_QT_' + l); });
  LVQ.forEach(function(x) { dat0('TH_LV_' + x); }); CK.forEach(function(c) { dat0('TH_LV_CK_' + c); });
  function cong1(k, n) {
    if (!Object.prototype.hasOwnProperty.call(TH, k)) throw new Error('ma tong hop ngoai danh sach: ' + k);
    TH[k] += n;
  }

  // Lay MOI nhom cua composite (phan trang 1000); tong so ban ghi phai giu nguyen giua cac trang va bang cong cac nhom.
  async function tatCa(col, query, sources, aggs, ten) {
    var after = null, ds = [], tong = -1, trang = 0;
    do {
      var c = { size: 1000, sources: sources };
      if (after) c.after = after;
      var a = { c: { composite: c } };
      if (aggs) a.c.aggs = aggs;
      var s = await es(col, { size: 0, track_total_hits: true, query: query, aggs: a });
      if (tong < 0) tong = s.hits.total.value;
      else if (s.hits.total.value !== tong) throw new Error(ten + ': du lieu doi trong luc lay (' + tong + ' -> ' + s.hits.total.value + '): chay lai');
      var x = s.aggregations && s.aggregations.c;
      if (!x || !Array.isArray(x.buckets)) throw new Error(ten + ': thieu composite');
      ds = ds.concat(x.buckets);
      after = x.buckets.length ? x.after_key : null;
      if (++trang > 100) throw new Error(ten + ': qua 100 trang');
    } while (after);
    var cg = 0;
    ds.forEach(function(b) { cg += b.doc_count; });
    if (cg !== tong) throw new Error(ten + ': cong cac nhom ' + cg + ' khac tong ' + tong);
    return ds;
  }

  // 1. Don vi KDVT: loai, tinh trang, khu vuc theo MST (ket qua chi trong bo nho trang)
  var DV = {}, SO = {}, cdv = 0;
  var dvB = await tatCa('T_DonViKinhDoanh', q([]), [nguon('m', 'MaSoDoanhNghiep.keyword')], {
    g: { terms: { field: 'GiayDangKyToChuc.LoaiGiayDangKyToChuc.MaMuc.keyword', size: 10 } },
    h: { terms: { field: 'LoaiHinhDoanhNghiep.MaMuc.keyword', size: 20 } },
    t: { terms: { field: 'TinhTrangToChuc.MaMuc.keyword', size: 10, missing: '_' } },
    k: { terms: { field: 'DiaChiHoatDong.TinhThanh.MaMuc.keyword', size: 20, missing: '_' } },
    n: { terms: { field: 'TenCoSoToChuc.keyword', size: 3 } } }, 'DV_v3');
  dvB.forEach(function(b) {
    var ten = 'DV_v3', g = bks(b, 'g', ten), h = bks(b, 'h', ten), l = 'CPL', ct = 0, ck = 0, kv = 'KXD';
    g.forEach(function(x) { if (!MA_GIAY[x.key]) throw new Error('DV: loai giay dang ky chua co trong tu dien: ' + String(x.key).slice(0, 10)); });
    h.forEach(function(x) { if (!MA_LHDN[x.key]) throw new Error('DV: loai hinh doanh nghiep chua co trong tu dien: ' + String(x.key).slice(0, 10)); });
    if (g.length) l = MA_GIAY[g[0].key]; else if (h.length) l = MA_LHDN[h[0].key];
    cong1('TH_DV_' + l, b.doc_count); cdv += b.doc_count;
    bks(b, 't', ten).forEach(function(x) {
      var t = x.key === '_' ? 'KXD' : MA_TTC[x.key];
      if (!t) throw new Error('DV: tinh trang chua co trong tu dien: ' + String(x.key).slice(0, 10));
      cong1('TH_DV_' + l + '_TT_' + t, x.doc_count); ct += x.doc_count;
    });
    var kb = bks(b, 'k', ten);
    kb.forEach(function(x) { cong1('TH_DV_' + l + '_KV_' + (MA_KV[x.key] || 'KXD'), x.doc_count); ck += x.doc_count; });
    if (kb.length) kv = MA_KV[kb[0].key] || 'KXD';
    if (ct !== b.doc_count || ck !== b.doc_count) throw new Error('DV: tinh trang/khu vuc khong khop so ban ghi cua mot MST');
    if (b.key.m !== null) {
      var nb = bks(b, 'n', ten);
      DV[b.key.m] = { loai: l, kv: kv, ten: nb.length === 1 ? nb[0].key : '' };
    }
  });
  if (cdv !== hienTai.DV_HL) throw new Error('DV: tong theo loai ' + cdv + ' khac so don vi ' + hienTai.DV_HL + ' (du lieu doi trong luc lay?)');
  function dvCua(m) {
    return (m !== null && Object.prototype.hasOwnProperty.call(DV, m)) ? DV[m] : { loai: 'CPL', kv: 'KXD', ten: '' };
  }
  function themSo(m, ma, n) { // so theo don vi: CHI doanh nghiep / HTX
    var u = dvCua(m);
    if (m === null || (u.loai !== 'DN' && u.loai !== 'HTX')) return;
    var o = SO[m] || (SO[m] = {});
    o[ma] = (o[ma] || 0) + n;
  }

  // 2. Phu hieu, bien hieu con hieu luc theo (bien so, MST, loai) + ngay cap moi nhat
  var phB = await tatCa('T_GiayCapPhepPhuongTien', q([hlq('HieuLucGiayToVanBan.MaMuc.keyword')]),
    [nguon('b', 'XeCoGioi.BienSoXe.keyword'), nguon('m', 'XeCoGioi.DonViKinhDoanh.MaSoDoanhNghiep.keyword'),
     nguon('l', 'LoaiBienHieuPhuHieu.MaMuc.keyword')], { nc: { max: { field: 'NgayCap' } } }, 'PH_v3');
  var XE = {}, xeKhongBien = [];
  phB.forEach(function(b) {
    var M = b.key.l === null ? 'KHONGMA' : khoa(b.key.l), n = b.doc_count, u = dvCua(b.key.m);
    if (MA_PH.indexOf(M) < 0) throw new Error('PH_v3: loai phu hieu chua co trong tu dien: ' + String(b.key.l).slice(0, 20));
    cong1('TH_PH_' + M + '_' + u.loai, n); cong1('TH_PH_' + M + '_KV_' + u.kv, n);
    themSo(b.key.m, 'PH_' + M + '_HL', n);
    var x = { m: b.key.m, ph: M !== 'DL', nc: b.nc && typeof b.nc.value === 'number' ? b.nc.value : 0 };
    var bien = b.key.b === null ? '' : khoa(b.key.b);
    if (!bien) { for (var i = 0; i < n; i++) xeKhongBien.push(x); } // khong co bien: moi giay tinh mot xe
    else (XE[bien] = XE[bien] || []).push(x);
  });
  MA_PH.forEach(function(m) {
    var c = 0;
    LOAI.forEach(function(l) { c += TH['TH_PH_' + m + '_' + l]; });
    if (c !== hienTai['PH_' + m + '_HL']) throw new Error('PH_' + m + ': tong theo loai don vi ' + c + ' khac so con hieu luc ' + hienTai['PH_' + m + '_HL'] + ' (du lieu doi trong luc lay?)');
  });
  // Mot bien so = mot xe. Chu xe: uu tien phu hieu hon bien hieu (quy tac Tonghop); roi giay cap moi nhat; roi MST nho nhat.
  function chuXe(ds) {
    var co = ds.filter(function(x) { return x.ph; });
    if (!co.length) co = ds;
    co.sort(function(a, b) {
      return (b.nc - a.nc) || ((a.m === null) - (b.m === null)) || (a.m < b.m ? -1 : a.m > b.m ? 1 : 0);
    });
    return co[0];
  }
  function demXe(x) {
    var u = dvCua(x.m);
    cong1('TH_XE', 1); cong1('TH_XE_' + u.loai, 1); cong1('TH_XE_KV_' + u.kv, 1);
    themSo(x.m, 'XE_HL', 1);
  }
  Object.keys(XE).forEach(function(k) { demXe(chuXe(XE[k])); });
  xeKhongBien.forEach(demXe);

  // 3. GPKD con hieu luc theo MST
  var gpB = await tatCa('T_GiayCapPhepKinhDoanh', q([hlq('HieuLucGiayToVanBan.MaMuc.keyword')]),
    [nguon('m', 'ToChuc.MaSoDoanhNghiep.keyword')], null, 'GPKD_v3');
  var cgp = 0;
  gpB.forEach(function(b) {
    cong1('TH_GPKD_' + dvCua(b.key.m).loai, b.doc_count); themSo(b.key.m, 'GPKD_HL', b.doc_count); cgp += b.doc_count;
  });
  if (cgp !== hienTai.GPKD_HL) throw new Error('GPKD_v3: ' + cgp + ' khac so con hieu luc ' + hienTai.GPKD_HL + ' (du lieu doi trong luc lay?)');

  // 4. Quoc te (co quan cap 44, con hieu luc): ten linh vuc phai dung ten da duyet
  function aggTenLV() {
    return { l: { terms: { field: 'LinhVuc.MaMuc.keyword', size: 100, missing: 'KHONGMA' },
      aggs: { ten: { terms: { field: 'LinhVuc.TenMuc.keyword', size: 5, missing: 'KHONGTEN' } } } } };
  }
  function theoLinhVuc(s, ten) {
    var kq = {}, cg = 0;
    bks(s.aggregations, 'l', ten).forEach(function(b) {
      var d = MA_LVQ[b.key];
      if (d) bks(b, 'ten', ten).forEach(function(t) {
        if (khoa(t.key) !== khoa(d[1])) throw new Error(ten + ': ma linh vuc ' + b.key + ' co ten khac ten da duyet: ' + String(t.key).slice(0, 60));
      });
      var x = d ? d[0] : 'KHAC';
      kq[x] = (kq[x] || 0) + b.doc_count; cg += b.doc_count;
    });
    if (cg !== s.hits.total.value) throw new Error(ten + ': tong theo linh vuc ' + cg + ' khac tong ' + s.hits.total.value);
    return kq;
  }
  var qtQ = q([CQ44, hlq('HieuLucGiayTo.MaMuc.keyword')]);
  var qtB = await tatCa('T_GiayPhepVanTaiQuocTe', qtQ,
    [nguon('m', 'ToChuc.MaSoDoanhNghiep.keyword'), nguon('v', 'LinhVuc.MaMuc.keyword')], null, 'QT_v3');
  qtB.forEach(function(b) {
    var x = b.key.v !== null && MA_LVQ[b.key.v] ? MA_LVQ[b.key.v][0] : 'KHAC';
    cong1('TH_QT_' + x, b.doc_count); cong1('TH_QT_' + dvCua(b.key.m).loai, b.doc_count); themSo(b.key.m, 'QT_HL', b.doc_count);
  });
  var qtL = theoLinhVuc(await es('T_GiayPhepVanTaiQuocTe', { size: 0, track_total_hits: true, query: qtQ, aggs: aggTenLV() }), 'QT_v3');
  LVQ.forEach(function(x) {
    if ((qtL[x] || 0) !== TH['TH_QT_' + x]) throw new Error('QT_v3: linh vuc ' + x + ' lech giua hai truy van (du lieu doi trong luc lay?)');
  });
  // Lien van: chi so tong theo linh vuc va cua khau (gan nua giay trong MST - nguoi dung chot cau 6)
  var lvS = await es('T_GiayPhepLienVanQuocTe', { size: 0, track_total_hits: true, query: q([CQ44, hlq('HieuLucGiayTo.MaMuc.keyword')]),
    aggs: Object.assign(aggTenLV(), { ck: { terms: { field: 'CuaKhau.TenGoi.keyword', size: 200, missing: '_' } } }) });
  var lvL = theoLinhVuc(lvS, 'LV_v3');
  LVQ.forEach(function(x) { cong1('TH_LV_' + x, lvL[x] || 0); });
  if (TH.TH_LV_LAO !== hienTai.LV_HL) throw new Error('LV_v3: Viet Nam - Lao ' + TH.TH_LV_LAO + ' khac so con hieu luc ' + hienTai.LV_HL + ' (du lieu doi trong luc lay?)');
  function maCK(ten) {
    if (ten === '_') return 'KXD';
    var k = khoa(ten);
    if (k === 'TATCACUAKHAU') return 'TAT_CA';
    for (var i = 0; i < CK_DAU.length; i++) if (k.indexOf(CK_DAU[i][0]) === 0) return CK_DAU[i][1];
    return 'KHAC';
  }
  var cck = 0;
  bks(lvS.aggregations, 'ck', 'LV_v3').forEach(function(b) { cong1('TH_LV_CK_' + maCK(b.key), b.doc_count); cck += b.doc_count; });
  if (cck < lvS.hits.total.value) throw new Error('LV_v3: tong theo cua khau ' + cck + ' nho hon so giay ' + lvS.hits.total.value);

  Object.keys(TH).forEach(function(k) { hienTai[k] = TH[k]; });
  // So theo DN/HTX (MST + ten la thong tin dang ky cong khai; nguoi dung chot cau 2). Ten phai cho thay la DN/HTX.
  // MST tren QLVT co khi dinh khoang trang/tab o dau, cuoi (that 02/12/2026: ~18 DN/HTX): bo khoang trang roi gop cac
  // ban ghi cung MST sach; MST sach trung nhung khac loai -> khong liet ke (van nam trong tong theo loai).
  var GOP = {}, donVi = [];
  Object.keys(SO).sort().forEach(function(m) {
    var u = DV[m], goc = u ? u.ten : '', ms = m.replace(/\s+/g, '');
    if (!u || !RE_MST.test(ms) || typeof goc !== 'string' || /[\u0000-\u001f\u007f]/.test(goc)) return;
    var ten = goc.normalize('NFC').replace(/\s+/g, ' ').trim();
    if (!ten || ten.length > 300 || !(u.loai === 'DN' ? RE_TEN_DN : RE_TEN_HTX).test(ten)) return;
    var g = GOP[ms] || (GOP[ms] = { loai: u.loai, ten: ten, so: {}, xungDot: false });
    if (g.loai !== u.loai) g.xungDot = true;
    Object.keys(SO[m]).forEach(function(k) { g.so[k] = (g.so[k] || 0) + SO[m][k]; });
  });
  Object.keys(GOP).sort().forEach(function(ms) {
    var g = GOP[ms], so = {}, co = false;
    if (g.xungDot) return;
    Object.keys(g.so).sort().forEach(function(k) { if (g.so[k] > 0) { so[k] = g.so[k]; co = true; } });
    if (co) donVi.push({ mst: ms, ten: g.ten, loai: g.loai, so: so });
  });

  lucKetThuc = new Date();
  if (ngayVN(lucKetThuc.getTime()) !== DEN) throw new Error('qua nua dem trong luc lay so: chay lai');

  var uuid = (crypto.randomUUID ? crypto.randomUUID() : (function() {
    var b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    var h = Array.prototype.map.call(b, function(x) { return (x + 256).toString(16).slice(1); }).join('');
    return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
  })()).toLowerCase();
  var goi = {
    phienBanGoi: 'QLVT_SYNC_v3',
    syncId: uuid,
    nguon: { vba: String(VBA_VER), js: VER, tuDien: TU_DIEN },
    kiemTraNguon: { soTruyVan: soTruyVan, timedOut: false, shardLoi: 0, tongChinhXac: true },
    lucBatDau: lucBatDau.toISOString(),
    lucKetThuc: lucKetThuc.toISOString(),
    thongKe: { phamVi: pvTK, rows: rowsTK },
    hoSo: { phamVi: pvHS, rows: rowsHS },
    hienTai: hienTai,
    donVi: donVi
  };
  var u8 = new TextEncoder().encode(JSON.stringify(goi)), bin = '';
  for (var i = 0; i < u8.length; i += 8192) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 8192));
  return 'OK;' + btoa(bin);
}))(VER)
  } catch (e) {
    return 'ERR:' + String((e && e.message) || e).slice(0, 300)
  }
}
export const lapDanhSach = async function () {
  try {
    return await ((async function() {
  // qlvt_danhsach_v1.js (03/12/2026) - VT-07: lap goi QLVT_DS_v1 = DANH SACH TUNG GIAY con hieu luc tren QLVT:
  //   PH   phu hieu + bien hieu (T_GiayCapPhepPhuongTien)        - cung bo loc voi PH_<ma>_HL cua goi v3
  //   GPKD giay phep kinh doanh van tai (T_GiayCapPhepKinhDoanh) - cung bo loc voi GPKD_HL
  //   QT   giay phep van tai quoc te, co quan cap 44              - cung bo loc voi TH_QT_*
  //   LV   giay phep lien van quoc te, co quan cap 44             - cung bo loc voi TH_LV_*
  // Nguoi dung (lanh dao Phong QLVT) chot 03/12/2026: dua DU danh sach (bien so, ten don vi ke ca ho kinh doanh),
  // chi Phong QLVT / lanh dao So / quan tri xem tren phan mem So.
  // CHI DOC: search + search_after, khong ghi gi len QLVT. Chay trong tab QLVT da dang nhap (tien ich HTKT goi sau goi v3).
  // Tra "OK;" + base64 UTF-8 cua JSON. Moi kiem tra o day sai -> throw (khong gui goi do).
  // Hop dong goi = HTKT app/lib/qlvt/danh-sach.ts (kiemTraGoiDs). Cot cua tung loai: COT ben duoi = COT_DS cua HTKT.
  var VER = 'DS_JS_v1_20261203';
  var MA_PH = ['XT', 'HD', 'CD', 'TX', 'TC', 'XB', 'DK', 'CO', 'DL', 'CH', 'KHONGMA']; // = MA_PHU_HIEU cua HTKT
  var HL = ['01', '001'];
  var GIO7 = 7 * 3600000, TRANG = 2500, TOI_DA = 40000;
  var COT = {
    PH: ['soGiay', 'bienSo', 'mst', 'tenDonVi', 'loaiDonVi', 'khuVuc', 'maLoai', 'mauPhuHieu', 'ngayCap', 'ngayHetHan'],
    GPKD: ['soGiay', 'mst', 'tenDonVi', 'loaiDonVi', 'khuVuc', 'capLanThu', 'ngayCap', 'ngayHetHan'],
    QT: ['soGiay', 'mst', 'tenDonVi', 'loaiDonVi', 'khuVuc', 'maLinhVuc', 'loaiHinh', 'ngayCap', 'ngayHetHan'],
    LV: ['soGiay', 'bienSo', 'mst', 'tenDonVi', 'loaiDonVi', 'khuVuc', 'maLinhVuc', 'cuaKhau', 'hanNgach', 'ngayCap', 'ngayHetHan']
  };
  var MA_GIAY = { '01': 'DN', '02': 'HTX', '03': 'HKD' };
  var MA_LHDN = { '001': 'DN', '004': 'DN', '002': 'HTX', '006': 'HTX', '003': 'HKD', '005': 'HKD' };
  var MA_KV = { '44': 'QB', '45': 'QT' };
  var MA_LVQ = { '01': 'LAO', '02': 'CPC', '03': 'LAO_CPC' };

  function sleep(n) { return new Promise(function(r) { setTimeout(r, n); }); }
  // Phan hoi phai DAY DU (nhu qlvt_dongbo_v3.js): khong timed_out, khong loi shard, hits.total chinh xac.
  async function es(col, body) {
    var last = '';
    for (var k = 0; k < 3; k++) {
      try {
        var x = await Promise.race([vuejx.searchES(col, body), sleep(30000).then(function() { return null; })]);
        var s = x && x.search;
        if (s) {
          if (s.timed_out !== false) last = 'timed_out=' + s.timed_out;
          else if (!s._shards || s._shards.failed !== 0) last = 'shard loi/thieu _shards';
          else if (s.terminated_early === true) last = 'may chu dung som';
          else if (!s.hits || !s.hits.total || typeof s.hits.total.value !== 'number') last = 'thieu hits.total';
          else if (s.hits.total.relation !== 'eq') last = 'tong khong chinh xac';
          else return s;
        } else last = x ? 'tra rong' : 'qua 30 giay';
      } catch (e) { last = String((e && e.message) || e).slice(0, 120); }
      await sleep(800 * (k + 1));
    }
    throw new Error(col + ': khong co phan hoi day du sau 3 lan (' + last + '; het phien dang nhap?)');
  }
  function q(m) { return { bool: { filter: { match: { site: 'guest' } }, must: [{ match: { 'TrangThaiDuLieu.MaMuc': '02' } }].concat(m) } }; }
  function hlq(f) { var t = {}; t[f] = HL; return { terms: t }; }
  var CQ44 = { match: { 'CoQuanCap.MaSoCoQuan.keyword': '44' } };
  function khoa(s) {
    return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\u0111/g, 'd').replace(/\u0110/g, 'D')
      .toUpperCase().replace(/[^A-Z0-9]/g, '');
  }
  // Gia tri dau tien theo duong dan (qua mang lay phan tu dau) - nhu g() cua qlvt_fetch.js; null neu khong co.
  function g1(o, p) {
    var a = p.split('.');
    for (var i = 0; i < a.length; i++) {
      if (o == null) return null;
      if (Array.isArray(o)) o = o[0];
      if (o == null) return null;
      o = o[a[i]];
    }
    if (Array.isArray(o)) o = o[0];
    return o == null || o === '' ? null : o;
  }
  // Moi gia tri theo duong dan (qua mang o bat ky cap nao), bo trung, noi ', ' - nhu ga() cua qlvt_fetch.js.
  function ga(o, p) {
    var a = p.split('.'), out = [];
    (function w(x, i) {
      if (x == null) return;
      if (Array.isArray(x)) { x.forEach(function(y) { w(y, i); }); return; }
      if (i === a.length) { var s = chu(x); if (s && out.indexOf(s) < 0) out.push(s); return; }
      w(x[a[i]], i + 1);
    })(o, 0);
    return out.length ? out.join(', ') : null;
  }
  function chu(v, max) {
    if (v == null) return null;
    var s = String(v).replace(/\s+/g, ' ').trim();
    if (!s) return null;
    return s.slice(0, max || 300);
  }
  // Ngay -> 'YYYY-MM-DD' theo gio VN: so epoch ms, chuoi so, dd/mm/yyyy, ISO (thieu mui gio coi la +07:00). Khong doc duoc -> null.
  function ngay(v) {
    if (v == null || v === '') return null;
    var s = String(v).trim(), m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s);
    if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
    var n = Number(s);
    if (!isFinite(n)) {
      if (/^\d{4}-\d{2}-\d{2}T[\d:.]+$/.test(s)) s += '+07:00';
      n = Date.parse(s);
    }
    if (!isFinite(n) || n <= 0) return null;
    var d = new Date(n + GIO7).toISOString().slice(0, 10);
    return d >= '1990-01-01' && d <= '2100-12-31' ? d : null;
  }

  // Lay MOI ban ghi cua truy van: search_after theo id.keyword. Dau van tay (so luong + max modifiedAt/createdAt)
  // truoc va sau phai giong nhau, so dong = tong, khong trung _id; khong khop thi thu lai toi 3 lan roi throw.
  async function dauVanTay(col, query) {
    var s = await es(col, { size: 0, track_total_hits: true, query: query,
      aggs: { m: { max: { field: 'modifiedAt' } }, c: { max: { field: 'createdAt' } } } });
    var a = s.aggregations || {};
    return { n: s.hits.total.value, key: s.hits.total.value + '/' + (a.m ? a.m.value : '') + '/' + (a.c ? a.c.value : '') };
  }
  async function tatCa(col, query, truong, ten) {
    var why = '';
    for (var lan = 1; lan <= 3; lan++) {
      var f1 = await dauVanTay(col, query);
      if (f1.n > TOI_DA) throw new Error(ten + ': ' + f1.n + ' ban ghi, vuot gioi han ' + TOI_DA);
      var ds = [], ids = {}, sau = null, trung = 0;
      for (var t = 0; t < 100; t++) {
        var b = { size: TRANG, track_total_hits: true, query: query, _source: { includes: truong }, sort: [{ 'id.keyword': 'asc' }] };
        if (sau) b.search_after = sau;
        var s = await es(col, b), h = s.hits.hits;
        if (!Array.isArray(h)) throw new Error(ten + ': thieu hits');
        for (var j = 0; j < h.length; j++) {
          if (ids[h[j]._id]) { trung++; continue; }
          ids[h[j]._id] = 1; ds.push(h[j]._source || {});
        }
        if (h.length < TRANG) break;
        sau = h[h.length - 1].sort;
      }
      var f2 = await dauVanTay(col, query);
      if (f1.key !== f2.key) why = 'du lieu thay doi trong luc tai';
      else if (trung) why = trung + ' ban ghi trung';
      else if (ds.length !== f2.n) why = 'tai ' + ds.length + ' dong, tong ' + f2.n;
      else return ds;
      await sleep(1500);
    }
    throw new Error(ten + ': doi soat khong khop sau 3 lan (' + why + '): chay lai');
  }

  for (var w = 0; w < 40 && !(window.vuejx && vuejx.searchES); w++) await sleep(500);
  if (!(window.vuejx && vuejx.searchES)) throw new Error('vuejx chua san sang (chua dang nhap?)');
  var lucBatDau = new Date();

  // 1. Phan loai don vi theo MST (nhu qlvt_dongbo_v3.js buoc 1): loai giay dang ky -> loai hinh DN -> CPL; khu vuc theo tinh.
  // MST trung nhieu ban ghi: dem tung ma trong nhom MST, chon ma nhieu nhat, hoa thi ma nho nhat - dung thu tu bucket
  // "terms" (doc_count giam, key tang) ma v3 lay g[0]/h[0]/k[0]. Khu vuc tinh ca ban ghi trong tinh ('_' -> KXD) nhu v3.
  var DV = {}, NHOM = {};
  var dvDs = await tatCa('T_DonViKinhDoanh', q([]), ['MaSoDoanhNghiep', 'GiayDangKyToChuc.LoaiGiayDangKyToChuc.MaMuc',
    'LoaiHinhDoanhNghiep.MaMuc', 'DiaChiHoatDong.TinhThanh.MaMuc'], 'DV');
  function dem(o, k) { if (k != null) o[String(k)] = (o[String(k)] || 0) + 1; }
  function nhat(o) {
    var ks = Object.keys(o);
    ks.sort(function(a, b) { return (o[b] - o[a]) || (a < b ? -1 : a > b ? 1 : 0); });
    return ks.length ? ks[0] : null;
  }
  dvDs.forEach(function(s) {
    var m = g1(s, 'MaSoDoanhNghiep');
    if (m == null) return;
    var lg = g1(s, 'GiayDangKyToChuc.LoaiGiayDangKyToChuc.MaMuc'), lh = g1(s, 'LoaiHinhDoanhNghiep.MaMuc');
    if (lg != null && !MA_GIAY[lg]) throw new Error('DV: loai giay dang ky chua co trong tu dien: ' + String(lg).slice(0, 10));
    if (lh != null && !MA_LHDN[lh]) throw new Error('DV: loai hinh doanh nghiep chua co trong tu dien: ' + String(lh).slice(0, 10));
    var o = NHOM[String(m)] || (NHOM[String(m)] = { g: {}, h: {}, k: {} });
    dem(o.g, lg); dem(o.h, lh);
    var t = g1(s, 'DiaChiHoatDong.TinhThanh.MaMuc'); dem(o.k, t == null ? '_' : t);
  });
  Object.keys(NHOM).forEach(function(m) {
    var o = NHOM[m], lg = nhat(o.g), lh = nhat(o.h), k = nhat(o.k);
    DV[m] = { l: lg != null ? MA_GIAY[lg] : (lh != null ? MA_LHDN[lh] : 'CPL'), kv: (k != null && MA_KV[k]) || 'KXD' };
  });
  function dvCua(m) {
    return (m != null && Object.prototype.hasOwnProperty.call(DV, String(m))) ? DV[String(m)] : { l: 'CPL', kv: 'KXD' };
  }
  // MST hien thi: bo khoang trang; ma 9 hoac 12 chu so (CMND/CCCD nhap nham vao o MST) CHE NGAY TAI DAY, khong roi trinh duyet.
  function mst(v) {
    if (v == null) return null;
    // Bo ca dau phan cach . - / _ truoc khi nhan dien (MST that la 10 so hoac 10-3 so nen khong bi bat nham).
    var s = chu(String(v).replace(/\s+/g, ''), 20), so = s ? s.replace(/[.\-\/_]/g, '') : '';
    if (/^(\d{9}|\d{12})$/.test(so)) s = so.slice(0, 3) + new Array(so.length - 5).join('*') + so.slice(-3);
    return s;
  }

  // 2. Phu hieu, bien hieu con hieu luc
  var phDs = await tatCa('T_GiayCapPhepPhuongTien', q([hlq('HieuLucGiayToVanBan.MaMuc.keyword')]),
    ['SoGiay', 'XeCoGioi.BienSoXe', 'XeCoGioi.DonViKinhDoanh.MaSoDoanhNghiep', 'XeCoGioi.DonViKinhDoanh.TenCoSoToChuc',
     'LoaiBienHieuPhuHieu.MaMuc', 'MauPhuHieu.TenMuc', 'NgayCap', 'NgayHetHan'], 'PH');
  var PH = phDs.map(function(s) {
    var l = g1(s, 'LoaiBienHieuPhuHieu.MaMuc'), M = l == null ? 'KHONGMA' : khoa(l);
    if (MA_PH.indexOf(M) < 0) throw new Error('PH: loai phu hieu chua co trong tu dien: ' + String(l).slice(0, 20));
    var m = g1(s, 'XeCoGioi.DonViKinhDoanh.MaSoDoanhNghiep'), u = dvCua(m);
    return [chu(g1(s, 'SoGiay'), 100), chu(g1(s, 'XeCoGioi.BienSoXe'), 30), mst(m), chu(g1(s, 'XeCoGioi.DonViKinhDoanh.TenCoSoToChuc')),
      u.l, u.kv, M, chu(g1(s, 'MauPhuHieu.TenMuc'), 100), ngay(g1(s, 'NgayCap')), ngay(g1(s, 'NgayHetHan'))];
  });

  // 3. GPKD con hieu luc
  var gpDs = await tatCa('T_GiayCapPhepKinhDoanh', q([hlq('HieuLucGiayToVanBan.MaMuc.keyword')]),
    ['SoGiay', 'ToChuc.MaSoDoanhNghiep', 'ToChuc.TenCoSoToChuc', 'CapLanThu', 'NgayCap', 'NgayHetHan'], 'GPKD');
  var GPKD = gpDs.map(function(s) {
    var m = g1(s, 'ToChuc.MaSoDoanhNghiep'), u = dvCua(m);
    return [chu(g1(s, 'SoGiay'), 100), mst(m), chu(g1(s, 'ToChuc.TenCoSoToChuc')), u.l, u.kv, chu(g1(s, 'CapLanThu'), 20),
      ngay(g1(s, 'NgayCap')), ngay(g1(s, 'NgayHetHan'))];
  });

  // 4. GP van tai quoc te (co quan 44, con hieu luc)
  var qtDs = await tatCa('T_GiayPhepVanTaiQuocTe', q([CQ44, hlq('HieuLucGiayTo.MaMuc.keyword')]),
    ['SoGiayPhep', 'ToChuc.MaSoDoanhNghiep', 'ToChuc.TenCoSoToChuc', 'LinhVuc.MaMuc', 'LoaiHinhKinhDoanhVanTai.TenMuc', 'NgayCap', 'NgayHetHan'], 'QT');
  var QT = qtDs.map(function(s) {
    var m = g1(s, 'ToChuc.MaSoDoanhNghiep'), u = dvCua(m);
    return [chu(g1(s, 'SoGiayPhep'), 100), mst(m), chu(g1(s, 'ToChuc.TenCoSoToChuc')), u.l, u.kv,
      MA_LVQ[g1(s, 'LinhVuc.MaMuc')] || 'KHAC', ga(s, 'LoaiHinhKinhDoanhVanTai.TenMuc'), ngay(g1(s, 'NgayCap')), ngay(g1(s, 'NgayHetHan'))];
  });

  // 5. GP lien van (co quan 44, con hieu luc). Gan nua giay trong MST (tham do 02/12/2026): loai don vi = CPL.
  var lvDs = await tatCa('T_GiayPhepLienVanQuocTe', q([CQ44, hlq('HieuLucGiayTo.MaMuc.keyword')]),
    ['SoGiayPhep', 'PhuongTien.BienSoXe', 'ToChuc.MaSoDoanhNghiep', 'ToChuc.TenCoSoToChuc', 'LinhVuc.MaMuc', 'CuaKhau.TenGoi',
     'HanNgach.TenHanNgach', 'NgayCap', 'NgayHetHan'], 'LV');
  var LV = lvDs.map(function(s) {
    var m = g1(s, 'ToChuc.MaSoDoanhNghiep'), u = dvCua(m);
    return [chu(g1(s, 'SoGiayPhep'), 100), chu(ga(s, 'PhuongTien.BienSoXe'), 100), mst(m), chu(g1(s, 'ToChuc.TenCoSoToChuc')), u.l, u.kv,
      MA_LVQ[g1(s, 'LinhVuc.MaMuc')] || 'KHAC', chu(ga(s, 'CuaKhau.TenGoi'), 300), chu(ga(s, 'HanNgach.TenHanNgach'), 200),
      ngay(g1(s, 'NgayCap')), ngay(g1(s, 'NgayHetHan'))];
  });

  var goi = {
    phienBanGoi: 'QLVT_DS_v1',
    verJs: VER,
    lucBatDau: lucBatDau.toISOString(),
    lucKetThuc: new Date().toISOString(),
    cot: COT,
    ds: { PH: PH, GPKD: GPKD, QT: QT, LV: LV }
  };
  Object.keys(COT).forEach(function(k) {
    goi.ds[k].forEach(function(r) { if (r.length !== COT[k].length) throw new Error(k + ': dong sai so cot'); });
  });
  var u8 = new TextEncoder().encode(JSON.stringify(goi)), bin = '';
  for (var i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return 'OK;' + btoa(bin);
}))()
  } catch (e) {
    return 'ERR:' + String((e && e.message) || e).slice(0, 300)
  }
}
