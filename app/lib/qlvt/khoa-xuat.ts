/**
 * Khoá dựng tệp Excel NẶNG dùng chung trong MỘT tiến trình (VPS 6 GB, PM2 2 tiến trình): danh sách giấy (VT-07) và sổ QLVT
 * nhiều sheet (VT-09) không dựng đồng thời trên cùng tiến trình (Codex VT-09 #4: trước đây mỗi route một biến riêng).
 * Đặt khoá đồng bộ trước mọi `await`; người giữ khoá PHẢI trả trong `finally`.
 */
let dangXuat = false

/** true = đã giữ khoá; false = đang có tệp khác → trả 429. */
export function giuKhoaXuat(): boolean {
  if (dangXuat) return false
  dangXuat = true
  return true
}

export function traKhoaXuat(): void {
  dangXuat = false
}
