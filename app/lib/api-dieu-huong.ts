// Phản hồi từ chối cho route API vừa được gọi bằng fetch, vừa được mở TRỰC TIẾP bằng liên kết <a href> (tải tệp).
// fetch cần 401/403 JSON (AI-10); trình duyệt mở trực tiếp khi phiên hết hạn thì nên về trang đăng nhập như trước,
// thay vì hiện chuỗi JSON (26/11/2026). Hàm thuần — có kiểm thử.

/** Yêu cầu là điều hướng của trình duyệt (gõ URL / bấm liên kết), không phải fetch/XHR. */
export function laDieuHuongTrinhDuyet(headers: Headers): boolean {
  const mode = headers.get('sec-fetch-mode')
  if (mode) return mode === 'navigate'
  // Trình duyệt cũ không gửi Sec-Fetch-*: dựa vào Accept ưu tiên HTML
  return /text\/html/i.test(headers.get('accept') ?? '')
}

/**
 * Nếu là điều hướng của trình duyệt và phản hồi là 401/403 → chuyển hướng tới /login hoặc /forbidden (303);
 * ngược lại giữ nguyên phản hồi JSON.
 */
export function dieuHuongNeuTrinhDuyet(req: Request, phanHoi: Response): Response {
  if (!laDieuHuongTrinhDuyet(req.headers)) return phanHoi
  if (phanHoi.status === 401) return Response.redirect(new URL('/login', req.url), 303)
  if (phanHoi.status === 403) return Response.redirect(new URL('/forbidden', req.url), 303)
  return phanHoi
}
