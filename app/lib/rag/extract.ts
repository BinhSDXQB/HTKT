import 'server-only'
import { docPdfTheoTrang } from './pdf-trang'

export type ExtractResult = { text: string; soTrang?: number }

/**
 * Trích xuất văn bản thuần từ buffer theo định dạng. Hỗ trợ PDF, DOCX, TXT.
 * Trả về text đã ghép; lỗi định dạng sẽ ném Error để caller ghi trạng thái 'loi'.
 */
export async function extractText(
  buf: Buffer,
  filename: string,
  mimetype?: string
): Promise<ExtractResult> {
  const ext = (filename.split('.').pop() || '').toLowerCase()
  const mt = (mimetype || '').toLowerCase()

  if (ext === 'pdf' || mt.includes('pdf')) return extractPdf(buf)
  if (ext === 'docx' || mt.includes('officedocument.wordprocessingml')) return extractDocx(buf)
  if (ext === 'doc' || mt === 'application/msword') {
    throw new Error('Định dạng .doc (Word cũ) chưa hỗ trợ — vui lòng lưu lại thành .docx hoặc PDF.')
  }
  // Mặc định coi là văn bản thuần (txt/md/dán text đã ghi ra file tạm).
  return { text: buf.toString('utf-8') }
}

async function extractPdf(buf: Buffer): Promise<ExtractResult> {
  // Chỉ trang có chữ mới được gắn nhãn "[Trang i]" → PDF scan ra chuỗi rỗng và bị chặn ở đây.
  const { text, soTrang } = await docPdfTheoTrang(buf)
  if (!text) {
    throw new Error('PDF không có lớp văn bản (có thể là bản scan ảnh). Cần OCR trước khi nạp.')
  }
  return { text, soTrang }
}

async function extractDocx(buf: Buffer): Promise<ExtractResult> {
  const mammoth: any = await import('mammoth')
  const res = await mammoth.extractRawText({ buffer: buf })
  const text = (res.value || '').trim()
  if (!text) throw new Error('Tệp Word rỗng hoặc không đọc được nội dung.')
  return { text }
}
