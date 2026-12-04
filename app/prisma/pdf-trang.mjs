// Bóc chữ PDF theo trang cho các script .mjs (import-vbpl, doc-van-ban-goc) — cùng cách với lib/rag/pdf-trang.ts.
// Chỉ gắn nhãn "[Trang i]" cho trang CÓ chữ. Trước đây nhãn được chèn cho MỌI trang nên PDF scan (không có lớp
// văn bản) vẫn ra chuỗi khác rỗng, nhánh báo "cần OCR" không bao giờ chạy và tệp scan bị nạp như tài liệu rỗng.

/** Ghép chữ từng trang (chỉ số 0 = trang 1); bỏ trang trống, nhãn giữ đúng số trang gốc. */
export function ghepTrang(trang) {
  const parts = []
  trang.forEach((s, i) => {
    const dong = (s ?? '').trim()
    if (dong) parts.push(`[Trang ${i + 1}]\n${dong}`)
  })
  return parts.join('\n\n')
}

/** Đọc PDF → { text (chuỗi rỗng nếu là bản scan), soTrang }. */
export async function docPdfTheoTrang(buf) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buf), isEvalSupported: false, useSystemFonts: true }).promise
  const trang = []
  try {
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i)
      const content = await page.getTextContent()
      trang.push(content.items.map((it) => (typeof it.str === 'string' ? it.str : '')).join(' '))
      page.cleanup()
    }
  } finally {
    await doc.cleanup()
  }
  return { text: ghepTrang(trang), soTrang: doc.numPages }
}
