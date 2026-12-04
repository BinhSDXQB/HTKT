import { NextResponse } from 'next/server'
import ExcelJS from 'exceljs'
import { xacThucApiQuyen } from '@/lib/auth'
import { daCai061, coTheXem } from '@/lib/qlvt/dong-bo-may-chu'
import { docTongHopHienHanh } from '@/lib/qlvt/tong-hop-may-chu'
import { dungBangTongHop, dungBangDonVi } from '@/lib/qlvt/tong-hop-don-vi'

// VT-06: xuất Excel trang "Tổng hợp đơn vị" (lần đồng bộ đang công bố). Sheet "Tổng hợp": các bảng số; sheet "Đơn vị":
// từng DN/HTX (MST, tên) kiểu sheet Tonghop + dòng gộp hộ kinh doanh/chưa phân loại. Không có biển số, tên hộ kinh doanh.

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const VIEN = { top: { style: 'thin' }, bottom: { style: 'thin' }, left: { style: 'thin' }, right: { style: 'thin' } } as const
const XANH = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF047857' } } as const
const XAM = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } } as const

function hangDau(ws: ExcelJS.Worksheet, cot: (string | number)[]) {
  const r = ws.addRow(cot)
  r.eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } }
    c.fill = XANH
    c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }
    c.border = VIEN
  })
  return r
}

function hang(ws: ExcelJS.Worksheet, o: (string | number | null)[], dam = false) {
  const r = ws.addRow(o)
  r.eachCell({ includeEmpty: true }, (c) => {
    c.border = VIEN
    if (typeof c.value === 'number') c.numFmt = '#,##0'
    if (dam) { c.font = { bold: true }; c.fill = XAM }
  })
  return r
}

function tieuDe(ws: ExcelJS.Worksheet, soCot: number, dong: string[]) {
  dong.forEach((t, i) => {
    const r = ws.addRow([t])
    ws.mergeCells(r.number, 1, r.number, soCot)
    r.getCell(1).font = i === 0 ? { bold: true, size: 13 } : { italic: true, size: 10, color: { argb: 'FF475569' } }
    r.getCell(1).alignment = { horizontal: 'center', wrapText: true }
  })
  ws.addRow([])
}

export async function GET() {
  const xt = await xacThucApiQuyen('qlvt/tong-hop/xuat', coTheXem)
  if (xt.phanHoi) return xt.phanHoi
  try {
    if (!(await daCai061())) return NextResponse.json({ error: 'Chưa cài chức năng đồng bộ QLVT' }, { status: 503 })
    const d = await docTongHopHienHanh()
    if (!d) return NextResponse.json({ error: 'Chưa có lần đồng bộ nào được công bố' }, { status: 404 })
    if (!d.coTongHop) return NextResponse.json({ error: 'Lần đang công bố chưa có số tổng hợp theo đơn vị (gói cũ)' }, { status: 409 })

    const luc = new Date(d.lucLay).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour12: false })
    const nguon = `Nguồn: hệ thống QLVT (qlvt.moc.gov.vn), ảnh chụp lúc ${luc}, lần đồng bộ #${d.lanId} do ${d.nguoiDay} thực hiện. Số còn hiệu lực tại thời điểm chụp.`
    const wb = new ExcelJS.Workbook()
    wb.creator = 'QL HTKT - Sở Xây dựng Quảng Trị'

    const ws = wb.addWorksheet('Tổng hợp')
    const bang = dungBangTongHop(d.ht)
    const rong = Math.max(...bang.map((b) => b.cot.length))
    tieuDe(ws, rong, ['TỔNG HỢP ĐƠN VỊ KINH DOANH VẬN TẢI, PHƯƠNG TIỆN VÀ GIẤY PHÉP', nguon])
    ws.getColumn(1).width = 46
    for (let i = 2; i <= rong; i++) ws.getColumn(i).width = 16
    for (const b of bang) {
      const t = ws.addRow([b.tieuDe])
      t.getCell(1).font = { bold: true, size: 11, color: { argb: 'FF047857' } }
      if (b.ghiChu) ws.addRow([b.ghiChu]).getCell(1).font = { italic: true, size: 9, color: { argb: 'FF64748B' } }
      hangDau(ws, b.cot).height = 30
      if (!b.dong.length) hang(ws, ['Không có số'])
      for (const r of b.dong) hang(ws, [r.ten, ...r.so], r.tong)
      ws.addRow([])
    }

    const wd = wb.addWorksheet('Đơn vị')
    const dv = dungBangDonVi(d.ht, d.donVi)
    const cot = ['STT', 'Mã số thuế', 'Tên đơn vị', 'Loại', ...dv.cot]
    tieuDe(wd, cot.length, ['SỐ PHƯƠNG TIỆN, PHÙ HIỆU, GIẤY PHÉP THEO DOANH NGHIỆP / HỢP TÁC XÃ', nguon,
      'Danh sách gồm DN/HTX có MST, tên hợp lệ và còn ít nhất một xe, phù hiệu hoặc giấy phép còn hiệu lực. "Phần số chưa gán" là số của DN/HTX không đưa được vào danh sách. Hộ kinh doanh chỉ có số gộp (không ghi tên, mã). Giấy phép liên vận không chia theo đơn vị.'])
    const dau = hangDau(wd, cot)
    dau.height = 32
    wd.views = [{ state: 'frozen', ySplit: dau.number, xSplit: 3 }]
    ;[6, 15, 50, 14, ...dv.cot.map(() => 12)].forEach((w, i) => { wd.getColumn(i + 1).width = w })
    dv.dong.forEach((r, i) => hang(wd, [i + 1, r.mst, r.ten, r.loai, ...r.so]))
    for (const g of dv.gop) hang(wd, [null, null, g.ten, null, ...g.so], true)
    hang(wd, [null, null, dv.tong.ten, null, ...dv.tong.so], true)

    const buffer = await wb.xlsx.writeBuffer()
    const ten = `Tong-hop-don-vi-QLVT_lan-${d.lanId}_${new Date().toISOString().slice(0, 10)}.xlsx`
    return new NextResponse(buffer as ArrayBuffer, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(ten)}`,
        'Cache-Control': 'no-store',
      },
    })
  } catch (e) {
    console.error('[qlvt/tong-hop/xuat]', e)
    return NextResponse.json({ error: 'Lỗi máy chủ' }, { status: 500 })
  }
}
