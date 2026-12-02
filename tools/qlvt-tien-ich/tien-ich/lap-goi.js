// SINH TỰ ĐỘNG bởi tools/qlvt-tien-ich/gen.mjs từ G:/My Drive/QLVT/tools/qlvt_dongbo.js — KHÔNG sửa tay.
// sha256 nguồn: 33690e8e18633f94187be8b491a9d99e69160ee7c24d63a8655c6a921b47398d
export const PHIEN_BAN_JS = 'DB_JS_v1_20261202'
export const SHA256_NGUON = '33690e8e18633f94187be8b491a9d99e69160ee7c24d63a8655c6a921b47398d'
// Chạy trong tab QLVT (world MAIN) qua chrome.scripting.executeScript: hàm phải tự chứa, không tham chiếu biến ngoài.
export const lapGoi = async function (VER) {
  try {
    return await ((async function(VBA_VER) {
  // qlvt_dongbo.js (02/12/2026) - VT-05 giai doan 2: lap goi QLVT_SYNC_v2 (CHI SO TONG HOP) de day len phan mem So (HTKT).
  // CHI DOC: size:0 + aggs, khong tai tung ban ghi, khong ghi gi len QLVT. Goi KHONG chua ten, bien so, MST.
  // Nhung vao ModQLVT_API (ham Q_JsDongBo) boi tools/gen_vba.py; VBA goi QLVT_GoiDongBo(verVba) -> "OK;" + base64 UTF-8 cua JSON.
  // Hop dong goi = HTKT app/lib/qlvt/dong-bo.ts (kiemTraGoi). Moi kiem tra o day sai -> throw (KHONG gui goi do).
  // Truong da kiem chung tren may chu that 01/12/2026 (NGHIEN_CUU_API_THONG_KE_TTHC.md muc 7a, thiet ke VT-05 muc 4.1):
  //  - giay: NgayCap / NgayKyThongBao / NgayHetHan la epoch ms; date_histogram calendar_interval 'day' + time_zone +07:00 chay duoc;
  //  - ho so: ThongTinHoSo.receiveDate_date la epoch ms (kiem that 02/12/2026; receiveDate_date o cap goc KHONG ton tai); finishDate la CHUOI dd/MM/yyyy HH:mm:ss (range phai co format + time_zone).
  // Dinh nghia (PROPOSED, cho nghiep vu duyet): xem thiet ke VT-05 muc 12 (HTKT docs/qlvt/QLVT_BAO_CAO_TU_DONG_THIET_KE.md).
  var VER = 'DB_JS_v1_20261202';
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

  var uuid = (crypto.randomUUID ? crypto.randomUUID() : (function() {
    var b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    var h = Array.prototype.map.call(b, function(x) { return (x + 256).toString(16).slice(1); }).join('');
    return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
  })()).toLowerCase();
  var goi = {
    phienBanGoi: 'QLVT_SYNC_v2',
    syncId: uuid,
    nguon: { vba: String(VBA_VER), js: VER, tuDien: TU_DIEN },
    kiemTraNguon: { soTruyVan: soTruyVan, timedOut: false, shardLoi: 0, tongChinhXac: true },
    lucBatDau: lucBatDau.toISOString(),
    lucKetThuc: lucKetThuc.toISOString(),
    thongKe: { phamVi: pvTK, rows: rowsTK },
    hoSo: { phamVi: pvHS, rows: rowsHS },
    hienTai: hienTai,
    donVi: [] // so theo doanh nghiep/HTX: CHUA gui cho toi khi nghiep vu chot nguon phan loai DN/HTX (thiet ke VT-05 muc 12)
  };
  var u8 = new TextEncoder().encode(JSON.stringify(goi)), bin = '';
  for (var i = 0; i < u8.length; i += 8192) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 8192));
  return 'OK;' + btoa(bin);
}))(VER)
  } catch (e) {
    return 'ERR:' + String((e && e.message) || e).slice(0, 300)
  }
}
