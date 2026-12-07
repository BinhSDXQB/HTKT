import { createHash } from 'node:crypto'
import { NextResponse, type NextRequest } from 'next/server'
import ExcelJS from 'exceljs'
import { db } from '@/lib/db'
import { xacThucApiQuyen } from '@/lib/auth'
import { daCai061, coTheXem, ghiLoi } from '@/lib/qlvt/dong-bo-may-chu'
import { docKy, kyTruoc, cungKyNamTruoc, nhanKy, LOAI_KY, type Ky } from '@/lib/qlvt/ky-bao-cao'
import { chenh, DONG, TEN_TRANG_THAI, type O } from '@/lib/qlvt/theo-ky'
import { docTheoKyHienHanh } from '@/lib/qlvt/theo-ky-may-chu'
import { giuKhoaXuat, traKhoaXuat } from '@/lib/qlvt/khoa-xuat'

// VT-11: xuất Excel trang "Số liệu theo kỳ" (lần đang công bố). Sheet "Theo kỳ": bảng số + trạng thái từng ô; sheet
// "Số theo ngày": mọi dòng theo ngày phủ CẢ BA khoảng (kỳ này, kỳ trước, cùng kỳ năm trước) để tự cộng lại (Codex GĐ3 #15).
// Không có dữ liệu cá nhân. "Xuất có dấu kiểm tra", KHÔNG phải chốt báo cáo: SHA-256 của byte tệp ghi vào nhật ký QLVT_XUAT_THEO_KY.

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const VIEN = { top: { style: 'thin' }, bottom: { style: 'thin' }, left: { style: 'thin' }, right: { style: 'thin' } } as const
const XANH = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF047857' } } as const
const XAM = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } } as const
const vn = (s: string) => `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`
const khoang = (k: Ky | null) => (k ? `${vn(k.tu)} – ${vn(k.den)}` : '—')
const gio = (s: string) => new Date(s).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour12: false })

function dau(ws: ExcelJS.Worksheet, cot: string[]) {
  const r = ws.addRow(cot)
  r.height = 32
  r.eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } }
    c.fill = XANH
    c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }
    c.border = VIEN
  })
  return r
}
const oSo = (o: O) => o.giaTri
const oTt = (o: O) => TEN_TRANG_THAI[o.trangThai] || 'đủ'
const oCh = (a: O, b: O) => {
  const c = chenh(a, b)
  return c ? `${c.so > 0 ? '+' : ''}${c.so} (${c.phanTram === null ? '—' : (c.phanTram > 0 ? '+' : '') + c.phanTram}%)` : '—'
}

export async function GET(req: NextRequest) {
  const xt = await xacThucApiQuyen('qlvt/theo-ky/xuat', coTheXem)
  if (xt.phanHoi) return xt.phanHoi
  try {
    if (!(await daCai061())) return NextResponse.json({ error: 'Chưa cài chức năng đồng bộ QLVT' }, { status: 503 })
    const q = req.nextUrl.searchParams
    // Tham số lặp → từ chối, như trang (Codex VT-11 #4).
    if (['loai', 'kySo', 'tu', 'den', 'lan'].some((k) => q.getAll(k).length > 1)) return NextResponse.json({ error: 'Tham số lặp' }, { status: 400 })
    const r = docKy({ loai: q.get('loai') ?? undefined, kySo: q.get('kySo') ?? undefined, tu: q.get('tu') ?? undefined, den: q.get('den') ?? undefined })
    if (!r.ok) return NextResponse.json({ error: r.loi }, { status: 400 })
    const ky = r.ky
    // Khoá xuất chung trong tiến trình (Codex VT-11 #1); giữ trước mọi await đọc CSDL, trả trong finally.
    if (!giuKhoaXuat()) return NextResponse.json({ error: 'Đang có tệp khác được xuất, thử lại sau ít giây' }, { status: 429 })
    try {
    const kys: [Ky, Ky | null, Ky | null] = [ky, kyTruoc(ky), cungKyNamTruoc(ky)]
    const d = await docTheoKyHienHanh(kys)
    if (!d) return NextResponse.json({ error: 'Chưa có lần đồng bộ nào được công bố' }, { status: 404 })
    if (ky.tu > d.ngayLay) return NextResponse.json({ error: 'Kỳ bắt đầu sau ngày lấy số của lần đang công bố' }, { status: 400 })
    // Trang gửi kèm lần đã xem; con trỏ công bố đổi giữa lúc xem và lúc tải → yêu cầu tải lại trang (Codex VT-11 #3).
    const lanXem = q.get('lan')
    if (lanXem && lanXem !== d.lanId) {
      return NextResponse.json({ error: `Lần đang công bố đã đổi (#${lanXem} → #${d.lanId}). Tải lại trang rồi xuất lại.` }, { status: 409 })
    }
    const tamTinh = ky.den >= d.ngayLay

    const wb = new ExcelJS.Workbook()
    wb.creator = 'QL HTKT - Sở Xây dựng Quảng Trị'
    const ws = wb.addWorksheet('Theo kỳ')
    const tieuDe = [
      'SỐ LIỆU QLVT THEO KỲ BÁO CÁO',
      `${nhanKy(ky)}${tamTinh ? ` - SỐ TẠM TÍNH ĐẾN ${gio(d.lucLay)}` : ''}`,
      `Nguồn: hệ thống QLVT (qlvt.moc.gov.vn), lần đồng bộ #${d.lanId} đang công bố, do ${d.nguoiDay} lấy ${d.lucBatDau ? `từ ${gio(d.lucBatDau)} ` : ''}đến ${gio(d.lucLay)}.`,
      ...(LOAI_KY[ky.ma].chuThich ? [`Ghi chú loại kỳ: ${LOAI_KY[ky.ma].chuThich}.`] : []),
      'Giấy: theo ngày cấp, gồm cả giấy sau đó hết hiệu lực/bị thu hồi. Hồ sơ: theo ngày nhận / ngày hoàn tất. Chênh lệch chỉ tính khi cả hai kỳ đủ số. Tệp xuất để tham khảo, không phải báo cáo đã chốt.',
    ]
    tieuDe.forEach((t, i) => {
      const row = ws.addRow([t])
      ws.mergeCells(row.number, 1, row.number, 9)
      row.getCell(1).font = i === 0 ? { bold: true, size: 13 } : { italic: true, size: 10, color: { argb: 'FF475569' } }
      row.getCell(1).alignment = { horizontal: i === 0 ? 'center' : 'left', wrapText: true }
      if (i > 0) row.height = 30
    })
    ws.addRow([])
    const h = dau(ws, ['Chỉ tiêu', `Kỳ này\n${khoang(kys[0])}`, 'Trạng thái', `Kỳ trước\n${khoang(kys[1])}`, 'Trạng thái', 'So kỳ trước',
      `Cùng kỳ năm trước\n${khoang(kys[2])}`, 'Trạng thái', 'So cùng kỳ'])
    ws.views = [{ state: 'frozen', ySplit: h.number }]
    ;[46, 14, 20, 14, 20, 14, 16, 20, 14].forEach((w, i) => { ws.getColumn(i + 1).width = w })
    for (const n of d.bang.nhom) {
      const g = ws.addRow([`${n.ten}: ${n.dinhNghia}`])
      ws.mergeCells(g.number, 1, g.number, 9)
      g.getCell(1).font = { bold: true, color: { argb: 'FF047857' } }
      for (const x of n.dong) {
        const row = ws.addRow([x.ten, oSo(x.o[0]), oTt(x.o[0]), oSo(x.o[1]), oTt(x.o[1]), oCh(x.o[0], x.o[1]), oSo(x.o[2]), oTt(x.o[2]), oCh(x.o[0], x.o[2])])
        row.eachCell({ includeEmpty: true }, (c) => {
          c.border = VIEN
          if (typeof c.value === 'number') c.numFmt = '#,##0'
          if (x.laTong) { c.font = { bold: true }; c.fill = XAM }
        })
      }
    }
    if (d.bang.ghiChuGoi.length) {
      ws.addRow([])
      for (const t of d.bang.ghiChuGoi) ws.addRow([t]).getCell(1).font = { italic: true, size: 9 }
    }

    const wn = wb.addWorksheet('Số theo ngày')
    const tenKhoa = new Map(DONG.map((x) => [x.khoa, x.ten]))
    // Chỉ dòng thuộc ít nhất một khoảng đã tính (đến ngày lấy số), kèm cột thuộc kỳ nào (Codex VT-11 #2).
    const khoangTinh = (['Kỳ này', 'Kỳ trước', 'Cùng kỳ năm trước'] as const).flatMap((ten, i) => {
      const k = kys[i]
      return k ? [{ ten, tu: k.tu, den: k.den < d.ngayLay ? k.den : d.ngayLay }] : []
    })
    const wd = wn
    const hn = dau(wd, ['Mã', 'Chỉ tiêu', 'Ngày', 'Số', 'Thuộc kỳ'])
    wd.views = [{ state: 'frozen', ySplit: hn.number }]
    ;[26, 50, 12, 10, 36].forEach((w, i) => { wd.getColumn(i + 1).width = w })
    const dong = d.dongNgay
      .map((x) => ({ ...x, thuoc: khoangTinh.filter((k) => x.ngay >= k.tu && x.ngay <= k.den).map((k) => k.ten) }))
      .filter((x) => x.thuoc.length > 0)
      .sort((a, b) => (a.khoa === b.khoa ? a.ngay.localeCompare(b.ngay) : a.khoa.localeCompare(b.khoa)))
    for (const x of dong) wd.addRow([x.khoa, tenKhoa.get(x.khoa) ?? x.khoa, vn(x.ngay), x.so, x.thuoc.join('; ')])

    const buffer = Buffer.from(await wb.xlsx.writeBuffer())
    const sha256 = createHash('sha256').update(buffer).digest('hex')
    try {
      await db.auditLog.create({
        data: {
          userId: xt.user.id, action: 'QLVT_XUAT_THEO_KY', module: 'qlvt', targetId: d.lanId, targetType: 'qlvt_lan_dong_bo',
          detail: JSON.stringify({ loai: ky.ma, tu: ky.tu, den: ky.den, tamTinh, sha256, soDongNgay: dong.length }),
        },
      })
    } catch (e) {
      ghiLoi('không ghi được nhật ký xuất số theo kỳ QLVT', e)
      return NextResponse.json({ error: 'Không ghi được nhật ký nên không xuất tệp' }, { status: 503 })
    }
    const ten = `QLVT_theo-ky_${ky.tu}_${ky.den}_lan-${d.lanId}.xlsx`
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(ten)}`,
        'Cache-Control': 'no-store',
        'X-Sha256': sha256,
      },
    })
    } finally {
      traKhoaXuat()
    }
  } catch (e) {
    console.error('[qlvt/theo-ky/xuat]', e)
    return NextResponse.json({ error: 'Lỗi máy chủ' }, { status: 500 })
  }
}
