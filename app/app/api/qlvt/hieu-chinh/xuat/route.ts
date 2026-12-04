import { NextResponse, type NextRequest } from 'next/server'
import ExcelJS from 'exceljs'
import { db } from '@/lib/db'
import { xacThucApiQuyen } from '@/lib/auth'
import { daCai061, coTheXem, ghiLoi } from '@/lib/qlvt/dong-bo-may-chu'
import { daCai062 } from '@/lib/qlvt/danh-sach-may-chu'
import { daCai063, docHieuChinh, type HcHienThi } from '@/lib/qlvt/hieu-chinh-may-chu'
import { LOAI_GIAY, TEN_LOAI_GIAY, luaChonMa, type LoaiGiay } from '@/lib/qlvt/danh-sach'
import {
  TEN_KIEU_HC, TEN_LY_DO, TEN_TRANG_THAI, THU_TU_TRANG_THAI, TEN_TRUONG, TRUONG_SO_SANH_BO_SUNG, hienGiaTri, type TruongSua,
} from '@/lib/qlvt/hieu-chinh'

// VT-08b: xuất Excel danh sách hiệu chỉnh QLVT (cùng bộ lọc với trang Hiệu chỉnh: loại giấy, trạng thái, đang hiệu lực /
// đã đóng). Chỉ giá trị, không công thức. Xem: như trang (coTheXem). Mỗi lần xuất ghi nhật ký QLVT_XUAT_HC (bộ lọc + số dòng,
// không kèm nội dung); không ghi được nhật ký thì không xuất.

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const VIEN = { top: { style: 'thin' }, bottom: { style: 'thin' }, left: { style: 'thin' }, right: { style: 'thin' } } as const
const gio = (s: string | null) => (s ? new Date(s).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour12: false }) : '')

function noiDung(x: HcHienThi): string {
  if (x.kieu === 'SUA' && x.truong) {
    return Object.entries(x.truong).filter(([, v]) => v).map(([f, v]) => {
      const qlvt = x.qlvt ? (x.qlvt as unknown as Record<string, string | null>)[f] : v!.goc
      const xd = x.truongXungDot.includes(f) ? ` [XUNG ĐỘT: lúc sửa QLVT ghi ${hienGiaTri(f, v!.goc)}]` : ''
      return `${TEN_TRUONG[f as TruongSua] ?? f}: QLVT ${hienGiaTri(f, qlvt)} → ${hienGiaTri(f, v!.moi)}${xd}`
    }).join('\n')
  }
  if (x.kieu === 'BO_SUNG' && x.giay) {
    return TRUONG_SO_SANH_BO_SUNG.filter((f) => x.giay![f]).map((f) => {
      const xd = x.qlvt && x.truongXungDot.includes(f)
        ? ` [XUNG ĐỘT: QLVT nay ghi ${hienGiaTri(f, (x.qlvt as unknown as Record<string, string | null>)[f])}]` : ''
      return `${TEN_TRUONG[f]}: ${hienGiaTri(f, x.giay![f])}${xd}`
    }).join('\n')
  }
  if (x.kieu === 'LOAI') return x.loaiBanSao ? 'Loại các bản sao (giữ 1 dòng)' : 'Loại khỏi thống kê'
  return 'Ghi chú'
}

export async function GET(req: NextRequest) {
  const xt = await xacThucApiQuyen('qlvt/hieu-chinh/xuat', coTheXem)
  if (xt.phanHoi) return xt.phanHoi
  const q = req.nextUrl.searchParams
  const loaiQ = q.get('loai') ?? ''
  const loai = (LOAI_GIAY as readonly string[]).includes(loaiQ) ? (loaiQ as LoaiGiay) : null
  const xemDong = q.get('xem') === 'dong'
  const ttQ = q.get('tt') ?? ''
  const tt = !xemDong && (THU_TU_TRANG_THAI as readonly string[]).includes(ttQ) ? ttQ : null
  try {
    if (!(await daCai061()) || !(await daCai062()) || !(await daCai063())) {
      return NextResponse.json({ error: 'Chưa cài chức năng hiệu chỉnh số liệu QLVT (migration 063)' }, { status: 503 })
    }
    const { lanId, ds } = await docHieuChinh({ dong: xemDong, loai })
    const dong = tt ? ds.filter((x) => x.trangThai === tt) : ds
    try {
      await db.auditLog.create({
        data: { userId: xt.user.id, action: 'QLVT_XUAT_HC', module: 'qlvt', targetType: 'qlvt_hc_giay', targetId: lanId,
          detail: JSON.stringify({ loai, xemDong, tt, soDong: dong.length }) },
      })
    } catch (e) {
      ghiLoi('không ghi được nhật ký xuất hiệu chỉnh', e)
      return NextResponse.json({ error: 'Không ghi được nhật ký truy cập nên không xuất tệp' }, { status: 503 })
    }

    const wb = new ExcelJS.Workbook()
    wb.creator = 'QL HTKT - Sở Xây dựng Quảng Trị'
    const ws = wb.addWorksheet('Hieu chinh QLVT')
    const tieuDe = ['STT', 'Trạng thái', 'Kiểu', 'Loại giấy', 'Số giấy', 'Biển số', 'Đơn vị (QLVT)', 'Nội dung hiệu chỉnh',
      'Lý do', 'Diễn giải', 'Căn cứ', 'Người tạo', 'Lúc tạo', 'Người sửa / đóng', 'Lúc sửa / đóng', 'Lý do đóng']
    const loc = [
      xemDong ? 'Đã đóng (200 gần nhất)' : 'Đang hiệu lực',
      tt ? `trạng thái ${TEN_TRANG_THAI[tt as keyof typeof TEN_TRANG_THAI]}` : null,
      loai ? TEN_LOAI_GIAY[loai] : 'mọi loại giấy',
    ].filter(Boolean).join(' · ')
    const dau = [
      'DANH SÁCH HIỆU CHỈNH SỐ LIỆU QLVT',
      `${loc} · ${dong.length.toLocaleString('vi-VN')} hiệu chỉnh · xuất lúc ${gio(new Date().toISOString())}`,
      `Trạng thái so với lần đồng bộ đang công bố ${lanId ? `#${lanId}` : '(chưa có lần công bố kèm danh sách)'}, tính lúc xuất. `
        + 'Ảnh chụp QLVT không bị sửa; số trong các báo cáo "đã hiệu chỉnh" là số QLVT sau khi áp các hiệu chỉnh đang hiệu lực.',
    ]
    dau.forEach((t, i) => {
      const r = ws.addRow([t])
      ws.mergeCells(r.number, 1, r.number, tieuDe.length)
      r.getCell(1).font = i === 0 ? { bold: true, size: 13 } : { italic: true, size: 10, color: { argb: 'FF475569' } }
      r.getCell(1).alignment = { horizontal: 'center', wrapText: true }
      if (i === 2) r.height = 30
    })
    ws.addRow([])
    const hd = ws.addRow(tieuDe)
    hd.eachCell((c) => {
      c.font = { bold: true, color: { argb: 'FFFFFFFF' } }
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF047857' } }
      c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }
      c.border = VIEN
    })
    hd.height = 32
    dong.forEach((x, i) => {
      const ma = x.maLoai ? luaChonMa(x.loai).find((m) => m.ma === x.maLoai)?.ten ?? x.maLoai : ''
      const r = ws.addRow([
        i + 1,
        x.trangThaiHienThi === 'DA_DONG' ? 'Đã đóng' : TEN_TRANG_THAI[x.trangThai],
        TEN_KIEU_HC[x.kieu],
        `${TEN_LOAI_GIAY[x.loai]}${ma ? ` · ${ma}` : ''}`,
        x.soGiay ?? '', x.bienSo ?? '', x.qlvt?.tenDonVi ?? '',
        noiDung(x), TEN_LY_DO[x.lyDoMa], x.lyDo, x.canCu ?? '',
        x.taoBoi, gio(x.taoLuc),
        x.dongLuc ? x.dongBoi ?? '' : x.suaBoi ?? '', gio(x.dongLuc ?? x.suaLuc), x.lyDoDong ?? '',
      ])
      r.eachCell({ includeEmpty: true }, (c) => { c.border = VIEN; c.alignment = { vertical: 'top', wrapText: true } })
      if (x.trangThai === 'XUNG_DOT' && x.trangThaiHienThi !== 'DA_DONG') {
        r.getCell(2).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } }
      }
    })
    const rong = [6, 16, 18, 22, 18, 14, 30, 45, 24, 36, 24, 20, 18, 20, 18, 28]
    rong.forEach((w, k) => { ws.getColumn(k + 1).width = w })
    ws.views = [{ state: 'frozen', ySplit: dau.length + 2 }]

    const buffer = await wb.xlsx.writeBuffer()
    const ngay = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' })
    const ten = `Hieu-chinh-QLVT_${xemDong ? 'da-dong' : 'hieu-luc'}${loai ? `_${loai}` : ''}${tt ? `_${tt}` : ''}_${ngay}.xlsx`
    return new NextResponse(buffer as ArrayBuffer, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(ten)}`,
        'Cache-Control': 'no-store',
      },
    })
  } catch (e) {
    console.error('[qlvt/hieu-chinh/xuat]', String((e as Error)?.message ?? e).slice(0, 200))
    return NextResponse.json({ error: 'Lỗi máy chủ' }, { status: 500 })
  }
}
