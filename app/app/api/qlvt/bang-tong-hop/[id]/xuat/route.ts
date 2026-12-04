import { NextResponse, type NextRequest } from 'next/server'
import ExcelJS from 'exceljs'
import { db } from '@/lib/db'
import { xacThucApiQuyen } from '@/lib/auth'
import { daCai061, coTheXem, ghiLoi } from '@/lib/qlvt/dong-bo-may-chu'
import { daCai062 } from '@/lib/qlvt/danh-sach-may-chu'
import { daCai063 } from '@/lib/qlvt/hieu-chinh-may-chu'
import { daCai064, docBang } from '@/lib/qlvt/bang-tong-hop-may-chu'
import { dungBang, tenMau, tenChieuHang, TEN_CHI_TIEU, CACH_TINH, congDonDuoc } from '@/lib/qlvt/bang-tong-hop'
import { ngayVn } from '@/lib/qlvt/danh-sach'

// VT-08b: xuất Excel một bảng tổng hợp QLVT (chỉ giá trị, không công thức): dòng đang hiện + dòng tổng; ô sửa tay có ghi chú
// (số tính, lý do, người sửa); đầu tệp ghi trạng thái (NHÁP / ĐÃ CHỐT), kỳ, mốc, nguồn. Mỗi lần xuất ghi nhật ký QLVT_XUAT_BANG.

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const VIEN = { top: { style: 'thin' }, bottom: { style: 'thin' }, left: { style: 'thin' }, right: { style: 'thin' } } as const
const gio = (s: string | null) => (s ? new Date(s).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour12: false }) : '')

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^[1-9][0-9]{0,17}$/.test(id)) return NextResponse.json({ error: 'Mã bảng sai' }, { status: 400 })
  const xt = await xacThucApiQuyen('qlvt/bang-tong-hop/xuat', coTheXem)
  if (xt.phanHoi) return xt.phanHoi
  try {
    if (!(await daCai061()) || !(await daCai062()) || !(await daCai063()) || !(await daCai064())) {
      return NextResponse.json({ error: 'Chưa cài chức năng bảng tổng hợp QLVT (migration 064)' }, { status: 503 })
    }
    const b = await docBang(id)
    if (!b || b.daXoaLuc) return NextResponse.json({ error: 'Không có bảng này (hoặc đã xoá)' }, { status: 404 })
    try {
      await db.auditLog.create({
        data: { userId: xt.user.id, action: 'QLVT_XUAT_BANG', module: 'qlvt', targetType: 'qlvt_bang_th', targetId: id,
          detail: JSON.stringify({ trangThai: b.trangThai, phienBan: b.phienBan }) },
      })
    } catch (e) {
      ghiLoi('không ghi được nhật ký xuất bảng tổng hợp', e)
      return NextResponse.json({ error: 'Không ghi được nhật ký truy cập nên không xuất tệp' }, { status: 503 })
    }
    const cot = b.mau.cot
    const { dong, tong } = dungBang(b.hang, b.o, cot)
    const hien = dong.filter((d) => !d.hang.an)
    const soCot = cot.length + 2

    const wb = new ExcelJS.Workbook()
    wb.creator = 'QL HTKT - Sở Xây dựng Quảng Trị'
    const ws = wb.addWorksheet('Bang tong hop')
    const trangThai = b.trangThai === 'DA_CHOT'
      ? `ĐÃ CHỐT ngày ${gio(b.chotLuc)} (${b.chotBoi ?? ''})${b.banSauId ? ` — ĐÃ CÓ BẢN SỬA #${b.banSauId}, dùng bản sửa` : ''}`
      : 'BẢN NHÁP — chưa chốt, số có thể còn thay đổi'
    const dau = [
      b.ten.toUpperCase(),
      `${tenMau(b.mau)} · Kỳ ${ngayVn(b.kyTu)} – ${ngayVn(b.kyDen)} · Ngày mốc tính ${ngayVn(b.ngayMoc)} · ${trangThai}`,
      `Nguồn: danh sách giấy QLVT (qlvt.moc.gov.vn) lần đồng bộ #${b.nguonLanId}, đã áp hiệu chỉnh của lãnh đạo Phòng QLVT, tính lúc ${gio(b.tinhLuc)}. `
        + 'Ảnh chụp chỉ gồm giấy QLVT đang ghi hiệu lực lúc chụp: giấy đã thu hồi/hết hiệu lực trên QLVT trước lúc chụp không tính lại được.',
      `Bảng #${b.id}${b.banTruocId ? ` (bản sửa của bảng #${b.banTruocId})` : ''} · lập bởi ${b.taoBoi} lúc ${gio(b.taoLuc)}${b.ghiChu ? ` · Ghi chú: ${b.ghiChu}` : ''}`,
    ]
    dau.forEach((t, i) => {
      const r = ws.addRow([t])
      ws.mergeCells(r.number, 1, r.number, soCot)
      r.getCell(1).font = i === 0 ? { bold: true, size: 13 } : { italic: true, size: 10, color: { argb: i === 1 && b.trangThai !== 'DA_CHOT' ? 'FFB91C1C' : 'FF475569' } }
      r.getCell(1).alignment = { horizontal: 'center', wrapText: true }
      if (i > 1) r.height = 30
    })
    ws.addRow([])
    const hd = ws.addRow(['STT', tenChieuHang(b.mau.hang, b.mau.loai), ...cot.map((c) => TEN_CHI_TIEU[c])])
    hd.eachCell((c) => {
      c.font = { bold: true, color: { argb: 'FFFFFFFF' } }
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF047857' } }
      c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }
      c.border = VIEN
    })
    hd.height = 45
    const ghiO = (r: ExcelJS.Row, d: (typeof hien)[number]) => {
      cot.forEach((c, k) => {
        const o = d.o[c]
        const cell = r.getCell(k + 3)
        if (o.nguon === 'SUA') {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } }
          cell.note = `Sửa tay: ${o.giaTri} (số tính ${o.tinh ?? '—'}). Lý do: ${o.lyDo ?? ''}. ${o.suaBoi ?? ''} ${gio(o.suaLuc)}`
        }
      })
    }
    hien.forEach((d, i) => {
      const nhan = d.hang.tuNhap ? `${d.hang.nhan} (tự nhập — nguồn: ${d.hang.nguon ?? ''})` : d.hang.nhan
      const r = ws.addRow([i + 1, nhan, ...cot.map((c) => d.o[c].giaTri)])
      r.eachCell({ includeEmpty: true }, (c) => { c.border = VIEN })
      ghiO(r, d)
    })
    if (tong) {
      const r = ws.addRow(['', 'Tổng cộng', ...cot.map((c) => tong.o[c].giaTri)])
      r.eachCell({ includeEmpty: true }, (c) => { c.border = VIEN; c.font = { bold: true } })
      ghiO(r, tong)
    }
    for (let k = 3; k <= soCot; k++) ws.getColumn(k).numFmt = '#,##0'
    ws.getColumn(1).width = 6
    ws.getColumn(2).width = 40
    for (let k = 3; k <= soCot; k++) ws.getColumn(k).width = 16
    ws.addRow([])
    const ct = ws.addRow(['Cách tính (ngày mốc = ngày cuối kỳ, không quá ngày lấy danh sách):'])
    ct.getCell(1).font = { bold: true, size: 10 }
    for (const c of cot) {
      const r = ws.addRow([`- ${TEN_CHI_TIEU[c]}: ${CACH_TINH[c]}${congDonDuoc(c) ? '' : '. Dòng tổng là số đếm không trùng trên toàn bộ giấy, không phải tổng các dòng'}.`])
      ws.mergeCells(r.number, 1, r.number, soCot)
      r.getCell(1).font = { size: 10 }
      r.getCell(1).alignment = { wrapText: true }
    }
    const an = dong.filter((d) => d.hang.an)
    if (an.length) ws.addRow([`Dòng đã ẩn (không in, không cộng vào tổng): ${an.map((d) => d.hang.nhan).join('; ')}`]).getCell(1).font = { size: 10, italic: true }
    ws.addRow(['Ô nền vàng: số lãnh đạo Phòng QLVT sửa tay (xem ghi chú ô: số tính, lý do, người sửa).']).getCell(1).font = { size: 10, italic: true }

    const buffer = await wb.xlsx.writeBuffer()
    const ten = `Bang-tong-hop-QLVT_${b.id}_${b.trangThai === 'DA_CHOT' ? 'da-chot' : 'nhap'}_${b.kyTu}_${b.kyDen}.xlsx`
    return new NextResponse(buffer as ArrayBuffer, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(ten)}`,
        'Cache-Control': 'no-store',
      },
    })
  } catch (e) {
    console.error('[qlvt/bang-tong-hop/xuat]', String((e as Error)?.message ?? e).slice(0, 200))
    return NextResponse.json({ error: 'Lỗi máy chủ' }, { status: 500 })
  }
}
