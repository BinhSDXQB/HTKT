// Tiện ích "QLVT - Lấy số tổng hợp cho phần mềm Sở" — service worker (MV3). VT-05 K2, 02/12/2026.
// VT-07 (03/12/2026, bản 1.2.0): sau gói số tổng hợp, chạy thêm lapDanhSach (qlvt_danhsach_v1.js) trong CÙNG tab để lấy
// danh sách từng giấy còn hiệu lực (phù hiệu, GPKD, GP quốc tế, liên vận) — có biển số, tên đơn vị; trả cả hai về trang Sở.
// Lập danh sách lỗi thì vẫn trả gói số (dsLoi) để trang gửi số tổng hợp như cũ.
// Nhận lệnh CHỈ từ trang phần mềm Sở (externally_connectable + kiểm sender.origin), tìm tab qlvt.moc.gov.vn đã đăng nhập,
// chạy lapGoi (chỉ đọc: size:0 + aggs) trong tab đó và TRẢ gói về trang phần mềm Sở. Tiện ích KHÔNG tự gửi đi đâu,
// không đọc cookie, không lưu gì. Trang phần mềm Sở gửi gói lên máy chủ bằng phiên đăng nhập của cán bộ.
import { lapGoi, lapDanhSach, PHIEN_BAN_JS, PHIEN_BAN_JS_DS } from './lap-goi.js'

const PHIEN_BAN_TIEN_ICH = 'EXT_v3_20261203'
const NGUON_HTKT = ["https://qlhtkt.htkt.com.vn"]
const QLVT = 'https://qlvt.moc.gov.vn/'
const TRANG_QLVT = 'https://qlvt.moc.gov.vn/group/bao_cao_ho_so'
let dangChay = false

chrome.runtime.onMessageExternal.addListener((msg, sender, sendResponse) => {
  if (!sender || !NGUON_HTKT.includes(sender.origin)) {
    sendResponse({ ok: false, ma: 'NGUON_LA', loi: 'Trang gọi không phải phần mềm Sở' })
    return false
  }
  const lenh = msg && typeof msg === 'object' ? msg.lenh : null
  if (lenh === 'PING') {
    sendResponse({ ok: true, phienBan: PHIEN_BAN_TIEN_ICH, js: PHIEN_BAN_JS, jsDs: PHIEN_BAN_JS_DS })
    return false
  }
  if (lenh !== 'LAP_GOI') {
    sendResponse({ ok: false, ma: 'SAI_LENH', loi: 'Lệnh không hỗ trợ' })
    return false
  }
  if (dangChay) {
    sendResponse({ ok: false, ma: 'DANG_CHAY', loi: 'Đang lập gói, đợi lần trước xong' })
    return false
  }
  dangChay = true
  lap()
    .then(sendResponse, (e) => sendResponse({ ok: false, ma: 'LOI', loi: String((e && e.message) || e).slice(0, 300) }))
    .finally(() => { dangChay = false })
  return true // trả lời bất đồng bộ
})

async function trangThaiTab(tabId) {
  try {
    const [r] = await chrome.scripting.executeScript({
      target: { tabId },
      world: 'MAIN',
      func: () => ({ href: location.href, auth: localStorage.getItem('isAuthenticated'), vuejx: !!(window.vuejx && window.vuejx.searchES) }),
    })
    return r && r.result
  } catch {
    return null // tab đang tải / bị đóng / trang lỗi
  }
}

function sanSang(s) {
  return !!s && s.auth === 'true' && s.vuejx && String(s.href).startsWith(QLVT) && !String(s.href).includes('/login')
}

async function lap() {
  // Xét MỌI tab QLVT, chọn tab đầu tiên đã đăng nhập và sẵn sàng (Codex K2 #9).
  const tabs = await chrome.tabs.query({ url: QLVT + '*' })
  if (!tabs.length) {
    await chrome.tabs.create({ url: TRANG_QLVT, active: true })
    return { ok: false, ma: 'CHUA_DANG_NHAP', loi: 'Đã mở trang QLVT trong tab mới. Hãy đăng nhập QLVT rồi bấm lại.' }
  }
  let tab = null
  for (const t of tabs) {
    if (t.url && t.url.includes('/login')) continue // trang đăng nhập: chắc chắn chưa sẵn sàng, không cần dò
    if (sanSang(await trangThaiTab(t.id))) { tab = t; break }
  }
  if (!tab) {
    await chrome.tabs.update(tabs[0].id, { active: true })
    return { ok: false, ma: 'CHUA_DANG_NHAP', loi: 'Phiên QLVT chưa đăng nhập hoặc trang chưa tải xong. Hãy đăng nhập QLVT (tab vừa hiện) rồi bấm lại.' }
  }
  const [r] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, world: 'MAIN', func: lapGoi, args: [PHIEN_BAN_TIEN_ICH] })
  const kq = r && r.result
  if (typeof kq !== 'string') return { ok: false, ma: 'LOI', loi: 'Không nhận được kết quả từ trang QLVT' }
  if (!kq.startsWith('OK;')) return { ok: false, ma: 'LOI_LAP_GOI', loi: kq.replace(/^ERR:/, '').slice(0, 300) }
  const goi = { ok: true, goiB64: kq.slice(3), phienBan: PHIEN_BAN_TIEN_ICH, js: PHIEN_BAN_JS, jsDs: PHIEN_BAN_JS_DS }
  try {
    const [d] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, world: 'MAIN', func: lapDanhSach, args: [] })
    const ds = d && d.result
    if (typeof ds === 'string' && ds.startsWith('OK;')) return { ...goi, dsB64: ds.slice(3) }
    return { ...goi, dsLoi: typeof ds === 'string' ? ds.replace(/^ERR:/, '').slice(0, 300) : 'không nhận được kết quả' }
  } catch (e) {
    return { ...goi, dsLoi: String((e && e.message) || e).slice(0, 300) }
  }
}
