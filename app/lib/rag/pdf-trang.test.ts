// Test bóc chữ PDF theo trang. Chạy: node --experimental-strip-types lib/rag/pdf-trang.test.ts
// Không cần test runner (Node 24 strip-types). Dựng PDF tối giản ngay trong test, không cần tệp mẫu.
import { ghepTrang, docPdfTheoTrang } from './pdf-trang.ts'

let pass = 0, fail = 0
function eq(ten: string, thuc: unknown, mong: unknown) {
  if (thuc === mong) { pass++ }
  else { fail++; console.error(`✗ ${ten}: nhận ${JSON.stringify(thuc)} ≠ mong ${JSON.stringify(mong)}`) }
}

/** PDF hợp lệ tối giản; mỗi phần tử là chữ của một trang ('' = trang không có lớp chữ, như bản scan). */
function taoPdf(trang: string[]): Buffer {
  const obj: string[] = []
  const n = trang.length
  const idTrang = (i: number) => 4 + i * 2
  obj[1] = `<< /Type /Catalog /Pages 2 0 R >>`
  obj[2] = `<< /Type /Pages /Kids [${trang.map((_, i) => `${idTrang(i)} 0 R`).join(' ')}] /Count ${n} >>`
  obj[3] = `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>`
  trang.forEach((s, i) => {
    const luong = s ? `BT /F1 12 Tf 72 720 Td (${s}) Tj ET` : ''
    obj[idTrang(i)] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${idTrang(i) + 1} 0 R >>`
    obj[idTrang(i) + 1] = `<< /Length ${luong.length} >>\nstream\n${luong}\nendstream`
  })
  let out = '%PDF-1.4\n'
  const viTri: number[] = []
  for (let k = 1; k < obj.length; k++) { viTri[k] = out.length; out += `${k} 0 obj\n${obj[k]}\nendobj\n` }
  const xref = out.length
  out += `xref\n0 ${obj.length}\n0000000000 65535 f \n`
  for (let k = 1; k < obj.length; k++) out += `${String(viTri[k]).padStart(10, '0')} 00000 n \n`
  out += `trailer\n<< /Size ${obj.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(out, 'latin1')
}

// ghepTrang (hàm thuần)
eq('mọi trang trống → rỗng', ghepTrang(['', '  ', '\n\t']), '')
eq('mảng rỗng → rỗng', ghepTrang([]), '')
eq('giữ số trang gốc, bỏ trang trống', ghepTrang(['', 'Điều 1', ' ', 'Điều 2 ']), '[Trang 2]\nĐiều 1\n\n[Trang 4]\nĐiều 2')

// docPdfTheoTrang với PDF thật qua pdfjs
const scan = await docPdfTheoTrang(taoPdf(['', '', '']))
eq('PDF scan: text rỗng', scan.text, '')
eq('PDF scan: vẫn đếm đủ trang', scan.soTrang, 3)

const tron = await docPdfTheoTrang(taoPdf(['Dieu 1 Pham vi', '', 'Dieu 3 Hieu luc']))
eq('PDF trộn: chỉ nhãn trang có chữ', tron.text, '[Trang 1]\nDieu 1 Pham vi\n\n[Trang 3]\nDieu 3 Hieu luc')
eq('PDF trộn: số trang', tron.soTrang, 3)
eq('PDF trộn: không có nhãn trang trống', tron.text.includes('[Trang 2]'), false)

console.log(`${fail ? '✗' : '✓'} pdf-trang: ${pass} đạt, ${fail} lỗi`)
if (fail) process.exit(1)
