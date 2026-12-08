/**
 * QV-09 (Codex #3): đọc body JSON của các API ghi QLVT với trần byte, khớp ngưỡng IIS `api/qlvt` (3 MiB). Đếm khi đọc luồng
 * nên chặn được cả body chunked (không có Content-Length); vượt → null (route trả 400), dừng đọc ngay.
 * Không import next/* để test được bằng node --test.
 */
export const GIOI_HAN_JSON_BYTES = 3 * 1024 * 1024

/** Đọc body JSON phải là đối tượng (không null, không mảng); sai hoặc quá `max` byte → null. */
export async function docDoiTuong(req: Request, max = GIOI_HAN_JSON_BYTES): Promise<Record<string, unknown> | null> {
  try {
    const khai = Number(req.headers.get('content-length') ?? NaN)
    if (Number.isFinite(khai) && khai > max) return null
    const reader = req.body?.getReader()
    if (!reader) return null
    const phan: Uint8Array[] = []
    let n = 0
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      n += value.byteLength
      if (n > max) { await reader.cancel().catch(() => {}); return null }
      phan.push(value)
    }
    const b: unknown = JSON.parse(Buffer.concat(phan).toString('utf8'))
    return typeof b === 'object' && b !== null && !Array.isArray(b) ? (b as Record<string, unknown>) : null
  } catch {
    return null
  }
}
