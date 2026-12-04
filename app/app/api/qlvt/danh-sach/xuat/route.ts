import { NextResponse, type NextRequest } from 'next/server'
import ExcelJS from 'exceljs'
import { xacThucApiQuyen } from '@/lib/auth'
import { daCai061, coTheXem } from '@/lib/qlvt/dong-bo-may-chu'
import { daCai062, docDsHienHanh, docDongDs, ghiNhatKyDs } from '@/lib/qlvt/danh-sach-may-chu'
import { docLoc, COT_HIEN_THI, TEN_LOAI_GIAY, oHienThi, GIOI_HAN_DS, moTaLoc } from '@/lib/qlvt/danh-sach'
import { daCai063 } from '@/lib/qlvt/hieu-chinh-may-chu'
import { giuKhoaXuat, traKhoaXuat } from '@/lib/qlvt/khoa-xuat'

// VT-07: xuất Excel danh sách giấy (lần đang công bố) theo đúng bộ lọc đang xem. Có biển số, tên đơn vị: chỉ coTheXem;
// mỗi lần xuất ghi nhật ký QLVT_XUAT_DS. Không công thức, chỉ giá trị.

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const VIEN = { top: { style: 'thin' }, bottom: { style: 'thin' }, left: { style: 'thin' }, right: { style: 'thin' } } as const

// Mỗi tiến trình chỉ dựng một tệp một lúc (tối đa 30.000 dòng trong RAM; VPS 6 GB, PM2 2 tiến trình) — Codex VT-07 #11;
// khoá dùng chung với sổ QLVT (lib/qlvt/khoa-xuat.ts, Codex VT-09 #4).

export async function GET(req: NextRequest) {
  const xt = await xacThucApiQuyen('qlvt/danh-sach/xuat', coTheXem)
  if (xt.phanHoi) return xt.phanHoi
  if (!giuKhoaXuat()) return NextResponse.json({ error: 'Đang xuất một tệp khác, thử lại sau ít giây' }, { status: 429, headers: { 'Retry-After': '5' } })
  try {
    if (!(await daCai061()) || !(await daCai062())) return NextResponse.json({ error: 'Chưa cài chức năng danh sách giấy QLVT' }, { status: 503 })
    const { ds } = await docDsHienHanh()
    if (!ds) return NextResponse.json({ error: 'Lần đang công bố chưa có danh sách giấy' }, { status: 404 })
    const l = docLoc(Object.fromEntries(req.nextUrl.searchParams))
    // VT-08a: xuất đúng chế độ đang xem (mặc định số đã hiệu chỉnh; cd=goc: ảnh chụp QLVT gốc).
    const apHc = !l.goc && (await daCai063())
    const toiDa = GIOI_HAN_DS.dong[l.loai] + 2_000
    // Không xuất tệp thiếu dòng (Codex VT-08 #5). Lấy toiDa + 1 dòng trong MỘT truy vấn: thừa dòng = vượt giới hạn; tổng ghi trên
    // tệp = số dòng thực có (không dùng số đếm của truy vấn đếm riêng — có thể lệch nếu vừa có hiệu chỉnh, vòng 2 #2).
    const { tong: tongDem, dong } = await docDongDs(ds.lanId, { ...l, trang: 1 }, toiDa + 1, 0, apHc)
    if (dong.length > toiDa) {
      return NextResponse.json({
        error: `Bộ lọc có khoảng ${Math.max(tongDem, dong.length).toLocaleString('vi-VN')} giấy, vượt giới hạn một tệp (${toiDa.toLocaleString('vi-VN')}): lọc hẹp hơn (khu vực, loại đơn vị, mã) rồi xuất từng phần`,
      }, { status: 413 })
    }
    const tong = dong.length
    if (!(await ghiNhatKyDs(xt.user.id, 'QLVT_XUAT_DS', ds.lanId, l, dong.length))) {
      return NextResponse.json({ error: 'Không ghi được nhật ký truy cập nên không xuất tệp' }, { status: 503 })
    }

    const luc = new Date(ds.lucLay).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour12: false })
    const cot = COT_HIEN_THI[l.loai]
    const wb = new ExcelJS.Workbook()
    wb.creator = 'QL HTKT - Sở Xây dựng Quảng Trị'
    const ws = wb.addWorksheet(l.loai)
    const tieuDe = [
      `DANH SÁCH ${TEN_LOAI_GIAY[l.loai].toUpperCase()} QLVT GHI CÒN HIỆU LỰC`,
      moTaLoc(l) + (apHc
        ? ' Số ĐÃ HIỆU CHỈNH của lãnh đạo Phòng QLVT (giấy đã loại không có trong tệp trừ khi lọc "Đã loại"; giấy bổ sung tay có ghi chú ở cột cuối).'
        : ' Số QLVT GỐC (không áp hiệu chỉnh).'),
      `Nguồn: hệ thống QLVT (qlvt.moc.gov.vn), ảnh chụp lúc ${luc}, lần đồng bộ #${ds.lanId} do ${ds.nguoiDay} thực hiện. ${tong.toLocaleString('vi-VN')} giấy theo bộ lọc.`,
      'Tài liệu có biển số, tên đơn vị (kể cả hộ kinh doanh): chỉ dùng cho công tác quản lý của Sở, không chia sẻ ra ngoài.',
    ]
    tieuDe.forEach((t, i) => {
      const r = ws.addRow([t])
      ws.mergeCells(r.number, 1, r.number, cot.length + (apHc ? 2 : 1))
      r.getCell(1).font = i === 0 ? { bold: true, size: 13 } : { italic: true, size: 10, color: { argb: 'FF475569' } }
      r.getCell(1).alignment = { horizontal: 'center', wrapText: true }
    })
    ws.addRow([])
    const dau = ws.addRow(['STT', ...cot.map((c) => c.ten), ...(apHc ? ['Hiệu chỉnh'] : [])])
    dau.eachCell((c) => {
      c.font = { bold: true, color: { argb: 'FFFFFFFF' } }
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF047857' } }
      c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }
      c.border = VIEN
    })
    ws.views = [{ state: 'frozen', ySplit: dau.number }]
    dong.forEach((d, i) => {
      const hc = !apHc ? [] : [[d.biLoai ? 'Đã loại khỏi thống kê' : '', d.nguon === 'BO_SUNG' ? 'Bổ sung tay' : '', d.coHc && !d.biLoai && d.nguon !== 'BO_SUNG' ? 'Có hiệu chỉnh' : ''].filter(Boolean).join('; ')]
      const r = ws.addRow([i + 1, ...cot.map((c) => oHienThi(l.loai, d as unknown as Record<string, unknown>, c.khoa)), ...hc])
      r.eachCell({ includeEmpty: true }, (c) => { c.border = VIEN })
    })
    ws.getColumn(1).width = 7
    cot.forEach((c, i) => { ws.getColumn(i + 2).width = c.khoa === 'tenDonVi' ? 45 : c.khoa === 'cuaKhau' ? 30 : 16 })

    const buffer = await wb.xlsx.writeBuffer()
    const ten = `Danh-sach-${l.loai}-QLVT${apHc ? '-hieu-chinh' : '-goc'}_lan-${ds.lanId}_${new Date().toISOString().slice(0, 10)}.xlsx`
    return new NextResponse(buffer as ArrayBuffer, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(ten)}`,
        'Cache-Control': 'no-store',
      },
    })
  } catch (e) {
    console.error('[qlvt/danh-sach/xuat]', e)
    return NextResponse.json({ error: 'Lỗi máy chủ' }, { status: 500 })
  } finally {
    traKhoaXuat()
  }
}
