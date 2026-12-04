import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ghepTrang, docPdfTheoTrang } from './pdf-trang.mjs'

/** PDF tối giản (Helvetica, ASCII), mỗi phần tử của `trang` là các dòng của một trang; [] = trang trống. */
function taoPdf(trang) {
  const esc = (s) => s.replace(/[\\()]/g, (m) => '\\' + m)
  const soTrang = trang.length
  const obj = ['<< /Type /Catalog /Pages 2 0 R >>', `<< /Type /Pages /Kids [${trang.map((_, i) => `${3 + i * 2} 0 R`).join(' ')}] /Count ${soTrang} >>`]
  trang.forEach((dong, i) => {
    const nd = dong.length ? 'BT /F1 11 Tf 50 780 Td 14 TL ' + dong.map((d) => `(${esc(d)}) Tj T*`).join(' ') + ' ET' : ''
    obj.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${3 + soTrang * 2} 0 R >> >> /Contents ${4 + i * 2} 0 R >>`)
    obj.push(`<< /Length ${nd.length} >>\nstream\n${nd}\nendstream`)
  })
  obj.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>')
  let out = '%PDF-1.4\n'; const vt = []
  obj.forEach((o, i) => { vt.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n` })
  const xref = out.length
  out += `xref\n0 ${obj.length + 1}\n0000000000 65535 f \n` + vt.map((v) => `${String(v).padStart(10, '0')} 00000 n \n`).join('')
  out += `trailer\n<< /Size ${obj.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(out, 'latin1')
}

test('ghepTrang: bỏ trang trống, giữ đúng số trang gốc', () => {
  assert.equal(ghepTrang(['', '  ', '']), '')
  assert.equal(ghepTrang(['', 'Dieu 1', ' ', 'Dieu 2']), '[Trang 2]\nDieu 1\n\n[Trang 4]\nDieu 2')
})

test('PDF có chữ đọc được; PDF chỉ toàn trang trống (như bản scan) ra chuỗi rỗng', async () => {
  const co = await docPdfTheoTrang(taoPdf([['Dieu 1. Pham vi'], [], ['Dieu 2. Doi tuong']]))
  assert.equal(co.soTrang, 3)
  assert.match(co.text, /^\[Trang 1\]\nDieu 1\. Pham vi\n\n\[Trang 3\]\nDieu 2\. Doi tuong$/)
  const scan = await docPdfTheoTrang(taoPdf([[], []]))
  assert.equal(scan.soTrang, 2)
  assert.equal(scan.text, '')
})
