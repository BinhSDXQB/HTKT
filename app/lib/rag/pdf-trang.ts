// Bóc chữ PDF theo trang — tách khỏi extract.ts (có 'server-only') để test được bằng Node.
//
// Chỉ gắn nhãn "[Trang i]" cho trang CÓ chữ. Trước đây nhãn được chèn cho MỌI trang nên PDF scan
// (không có lớp văn bản) vẫn ra chuỗi khác rỗng, nhánh báo "cần OCR" không bao giờ chạy và tệp
// scan bị nạp vào kho RAG như tài liệu rỗng. Cách làm giống docPdf ở lib/danh-gia-nam/may-chu-minh-chung.ts.

/** Ghép chữ từng trang (chỉ số 0 = trang 1); bỏ trang trống, nhãn giữ đúng số trang gốc. */
export function ghepTrang(trang: string[]): string {
  const parts: string[] = []
  trang.forEach((s, i) => {
    const dong = (s ?? '').trim()
    if (dong) parts.push(`[Trang ${i + 1}]\n${dong}`)
  })
  return parts.join('\n\n')
}

type PdfTrang = { getTextContent: () => Promise<{ items: { str?: unknown }[] }>; cleanup: () => void }
type PdfDoc = { numPages: number; getPage: (i: number) => Promise<PdfTrang>; cleanup: () => Promise<void> }

/** Đọc PDF → text đã ghép (chuỗi rỗng nếu là bản scan) + số trang. */
export async function docPdfTheoTrang(buf: Buffer | Uint8Array): Promise<{ text: string; soTrang: number }> {
  // pdfjs-dist v6 là ESM; bản legacy chạy trong Node không cần worker thật.
  const pdfjs = (await import('pdfjs-dist/legacy/build/pdf.mjs')) as unknown as {
    getDocument: (o: unknown) => { promise: Promise<PdfDoc> }
  }
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buf), isEvalSupported: false, useSystemFonts: true }).promise
  const trang: string[] = []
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
