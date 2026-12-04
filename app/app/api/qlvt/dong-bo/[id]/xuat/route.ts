/**
 * VT-09: tải "Sổ QLVT" của MỘT lần đồng bộ — tệp Excel nhiều sheet theo bố cục Phuhieu_VBA_toiuu.xlsm (TrangChu, Phuhieu, GPKD,
 * GPVTQT, GP_Lienvan, Bienhieu, Tonghop, GPKD_PhuongTien). Mọi lần có danh sách giấy, KỂ CẢ lần chờ duyệt (người dùng chọn
 * 04/12/2026: lãnh đạo phòng tải về đối chiếu trước khi duyệt); tệp ghi rõ trạng thái duyệt.
 * Có biển số, tên hộ kinh doanh → chỉ coTheXem (Phòng QLVT, lãnh đạo Sở, quản trị); mỗi lần tải ghi nhật ký QLVT_XUAT_SO, không
 * ghi được nhật ký thì không xuất. hc=1: áp hiệu chỉnh của lãnh đạo phòng (cần 063), bỏ giấy đã loại, thêm cột "Hiệu chỉnh".
 */
import { NextResponse, type NextRequest } from 'next/server'
import ExcelJS from 'exceljs'
import { Prisma } from '@/lib/generated/prisma'
import { db } from '@/lib/db'
import { xacThucApiQuyen } from '@/lib/auth'
import { daCai061, coTheXem, ghiLoi } from '@/lib/qlvt/dong-bo-may-chu'
import { tenChiTieu } from '@/lib/qlvt/dong-bo'
import { daCai062, sqlNguon, homNay } from '@/lib/qlvt/danh-sach-may-chu'
import { daCai063 } from '@/lib/qlvt/hieu-chinh-may-chu'
import { LOAI_GIAY, type LoaiGiay, ngayVn } from '@/lib/qlvt/danh-sach'
import { dungSoQlvt, MO_TA_SHEET, type DongSo, type Sheet } from '@/lib/qlvt/so-qlvt'
import { giuKhoaXuat, traKhoaXuat } from '@/lib/qlvt/khoa-xuat'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Tổng số giấy tối đa một tệp (RAM VPS 6 GB, PM2 2 tiến trình), tính trên dòng THỰC xuất (kể cả bổ sung tay — Codex VT-09 #3). */
const TOI_DA = 60_000
const TEN_TT: Record<string, string> = { OK: 'ĐÃ DUYỆT', CHO_DUYET: 'CHỜ DUYỆT', BI_TU_CHOI: 'BỊ TỪ CHỐI' }
const XANH = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF047857' } } as const
const MAU_MUC: Record<string, string> = { CAO: 'FFFFC7CE', TRUNG_BINH: 'FFFFEB9C', THEO_DOI: 'FFDDEBF7' }

/** Lỗi trả thẳng cho người dùng (ném trong giao dịch đọc để thoát sớm). */
class LoiXuat extends Error {
  status: number
  constructor(status: number, msg: string) { super(msg); this.status = status }
}

function viet(ws: ExcelJS.Worksheet, s: Sheet) {
  const soCot = Math.max(s.cot.length, s.rong.length, 1)
  s.tieuDe.forEach((t, i) => {
    const r = ws.addRow([t])
    ws.mergeCells(r.number, 1, r.number, soCot)
    r.getCell(1).font = i === 0 ? { bold: true, size: 13 } : { italic: true, size: 10, color: { argb: 'FF475569' } }
    r.getCell(1).alignment = { wrapText: true, vertical: 'top' }
    if (i > 0) r.height = 45
  })
  let dauDong = 0
  if (s.cot.length) {
    const dau = ws.addRow(s.cot)
    dau.eachCell((c) => {
      c.font = { bold: true, color: { argb: 'FFFFFFFF' } }
      c.fill = XANH
      c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }
    })
    dauDong = dau.number
    ws.views = [{ state: 'frozen', ySplit: dauDong }]
  }
  const dam = new Set(s.dam ?? [])
  s.dong.forEach((o, i) => {
    const r = ws.addRow(o)
    if (dam.has(i)) r.font = { bold: true }
    const md = s.mucDo?.[i]
    if (md) for (const c of [s.cot.length - 1, s.cot.length]) r.getCell(c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: MAU_MUC[md] } }
  })
  s.rong.forEach((w, i) => { ws.getColumn(i + 1).width = w })
  if (dauDong && s.dong.length) ws.autoFilter = { from: { row: dauDong, column: 1 }, to: { row: dauDong + s.dong.length, column: s.cot.length } }
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^[1-9][0-9]{0,17}$/.test(id)) return NextResponse.json({ error: 'Mã lần đồng bộ sai' }, { status: 400 })
  const xt = await xacThucApiQuyen('qlvt/dong-bo/xuat', coTheXem)
  if (xt.phanHoi) return xt.phanHoi
  const hc = req.nextUrl.searchParams.get('hc') === '1'
  // Khoá dựng tệp nặng dùng chung với xuất danh sách (một tệp / tiến trình — Codex VT-07 #11, VT-09 #4).
  if (!giuKhoaXuat()) return NextResponse.json({ error: 'Đang xuất một tệp khác, thử lại sau ít giây' }, { status: 429, headers: { 'Retry-After': '5' } })
  try {
    if (!(await daCai061()) || !(await daCai062())) return NextResponse.json({ error: 'Chưa cài chức năng danh sách giấy QLVT' }, { status: 503 })
    if (hc && !(await daCai063())) return NextResponse.json({ error: 'Chưa cài chức năng hiệu chỉnh QLVT' }, { status: 503 })
    // MỘT ảnh chụp REPEATABLE READ cho trạng thái lần, 4 loại giấy, chỉ tiêu (Codex VT-09 #1: việc dọn danh sách cũ khi nhận gói mới
    // xoá dòng giữa chừng → sổ thiếu giấy mà vẫn 200; trạng thái duyệt / hiệu chỉnh đọc ở các thời điểm khác nhau).
    let doc: { lan: { trangThai: string; nguoiDay: string; lucLay: string | null; dangCongBo: boolean }; ds: Record<LoaiGiay, DongSo[]>
      chiTieu: { chiTieu: string; giaTri: number }[] }
    try {
      doc = await db.$transaction(async (tx) => {
        const lan = (await tx.$queryRaw<{ trangThai: string; nguoiDay: string; lucLay: string | null; daDonDong: boolean | null
          so: Record<LoaiGiay, number> | null; dangCongBo: boolean }[]>`
          select l."trangThai", u.name as "nguoiDay", qlvt_iso(coalesce(d."lucKetThucLay", l."lucKetThucLay")) as "lucLay",
                 d."daDonDong", case when d."lanDongBoId" is null then null
                   else json_build_object('PH', d."soPH", 'GPKD', d."soGPKD", 'QT', d."soQT", 'LV', d."soLV") end as so,
                 exists (select 1 from qlvt_phien_hien_hanh p where p.id = 1 and p."lanDongBoId" = l.id) as "dangCongBo"
          from qlvt_lan_dong_bo l join users u on u.id = l."userId" left join qlvt_ds_lan d on d."lanDongBoId" = l.id
          where l.id = ${id}::bigint`)[0]
        if (!lan) throw new LoiXuat(404, 'Không có lần đồng bộ này')
        if (lan.daDonDong === null || !lan.so) throw new LoiXuat(404, 'Lần này không có danh sách giấy (chỉ có số tổng hợp) nên không có sổ để tải')
        if (lan.daDonDong) throw new LoiXuat(410, 'Danh sách giấy của lần này đã được dọn khỏi máy chủ')
        // Hiệu chỉnh là trạng thái HIỆN TẠI (không có lịch sử theo lần): chỉ áp cho lần đang công bố hoặc lần chờ duyệt (sẽ thay
        // lần đang công bố). Áp lên lần cũ sẽ đưa giấy bổ sung / loại SAU này vào ảnh chụp cũ (Codex VT-09 #2).
        if (hc && !lan.dangCongBo && lan.trangThai !== 'CHO_DUYET') {
          throw new LoiXuat(409, 'Chỉ tải theo số đã hiệu chỉnh cho lần đang công bố hoặc lần chờ duyệt; lần cũ chỉ có số QLVT gốc')
        }
        const goc = await tx.$queryRaw<{ loai: LoaiGiay; n: number }[]>`
          select loai, count(*)::int as n from qlvt_ds_giay where "lanDongBoId" = ${id}::bigint group by loai`
        const lech = LOAI_GIAY.filter((l) => (goc.find((x) => x.loai === l)?.n ?? 0) !== lan.so![l])
        if (lech.length) throw new LoiXuat(409, `Danh sách giấy của lần này không đủ (${lech.join(', ')} lệch số đã nhận) — tải lại sau`)
        const ds = {} as Record<LoaiGiay, DongSo[]>
        let conLai = TOI_DA
        for (const l of LOAI_GIAY) {
          ds[l] = await tx.$queryRaw<DongSo[]>`
            select stt, "soGiay", "bienSo", mst, "tenDonVi", "loaiDonVi", "khuVuc", "maLoai", "mauPhuHieu", "capLanThu", "loaiHinh",
                   "cuaKhau", "hanNgach", to_char("ngayCap", 'YYYY-MM-DD') as "ngayCap", to_char("ngayHetHan", 'YYYY-MM-DD') as "ngayHetHan",
                   case when nguon = 'BO_SUNG' then 'Bổ sung tay' when "coHc" then 'Có hiệu chỉnh' else '' end as hc
            from (${sqlNguon(id, l, hc)}) g where not "biLoai"
            order by case when nguon = 'BO_SUNG' then 1 else 0 end, abs(stt)
            limit ${conLai + 1}`
          if (ds[l].length > conLai) throw new LoiXuat(413, `Sổ vượt giới hạn một tệp (${TOI_DA.toLocaleString('vi-VN')} giấy)`)
          conLai -= ds[l].length
        }
        const chiTieu = await tx.$queryRaw<{ chiTieu: string; giaTri: number }[]>`
          select "chiTieu", "giaTri" from qlvt_so_hien_tai where "lanDongBoId" = ${id}::bigint order by 1`
        return { lan: { trangThai: lan.trangThai, nguoiDay: lan.nguoiDay, lucLay: lan.lucLay, dangCongBo: lan.dangCongBo }, ds, chiTieu }
      }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead, maxWait: 5_000, timeout: 60_000 })
    } catch (e) {
      if (e instanceof LoiXuat) return NextResponse.json({ error: e.message }, { status: e.status })
      throw e
    }
    const { lan, ds, chiTieu } = doc
    const soDong = LOAI_GIAY.reduce((a, l) => a + ds[l].length, 0)

    try {
      await db.auditLog.create({
        data: {
          userId: xt.user.id, action: 'QLVT_XUAT_SO', module: 'qlvt', targetId: id, targetType: 'qlvt_lan_dong_bo',
          detail: JSON.stringify({ hc, trangThai: lan.trangThai, soDong }),
        },
      })
    } catch (e) {
      ghiLoi('không ghi được nhật ký xuất sổ QLVT', e)
      return NextResponse.json({ error: 'Không ghi được nhật ký truy cập nên không xuất tệp' }, { status: 503 })
    }

    const hn = homNay()
    const so = dungSoQlvt(ds, hn, hc)
    const luc = lan.lucLay ? new Date(lan.lucLay).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour12: false }) : '—'
    const tt = TEN_TT[lan.trangThai] ?? lan.trangThai
    const wb = new ExcelJS.Workbook()
    wb.creator = 'QL HTKT - Sở Xây dựng Quảng Trị'

    // ---- TrangChu
    const tc = wb.addWorksheet('TrangChu')
    tc.getColumn(1).width = 4; tc.getColumn(2).width = 62; tc.getColumn(3).width = 14; tc.getColumn(4).width = 70
    const dongTc = (o: (string | number | null)[], font?: Partial<ExcelJS.Font>) => {
      const r = tc.addRow([null, ...o])
      if (font) r.font = font
      r.getCell(3).numFmt = '#,##0'
      return r
    }
    dongTc(['QUẢN LÝ VẬN TẢI - PHÙ HIỆU, GPKD, GIẤY PHÉP QUỐC TẾ, LIÊN VẬN'], { bold: true, size: 14 })
    dongTc([`Lần đồng bộ #${id} — ${tt}. Ảnh chụp QLVT (qlvt.moc.gov.vn) lúc ${luc}, ${lan.nguoiDay} đẩy lên.`])
    if (lan.trangThai !== 'OK') {
      dongTc([lan.trangThai === 'CHO_DUYET'
        ? 'CHƯA DUYỆT: số liệu chưa được lãnh đạo Phòng QLVT duyệt công bố — chỉ dùng để đối chiếu trước khi duyệt.'
        : 'LẦN NÀY BỊ TỪ CHỐI: không dùng số liệu này để báo cáo.'], { bold: true, color: { argb: 'FFB91C1C' } })
    }
    dongTc([hc
      ? 'Số ĐÃ HIỆU CHỈNH: áp các hiệu chỉnh của lãnh đạo Phòng QLVT ĐANG HIỆU LỰC lúc tải (bỏ giấy đã loại, thêm giấy bổ sung tay; cột cuối các sheet dữ liệu ghi hiệu chỉnh).'
      : 'Số QLVT GỐC của lần này (không áp hiệu chỉnh).'])
    dongTc([`Cảnh báo hết hạn, số tháng tính đến ngày tải về ${ngayVn(hn)}. Tài liệu có biển số, tên đơn vị (kể cả hộ kinh doanh): chỉ dùng cho công tác quản lý của Sở.`],
      { italic: true, color: { argb: 'FF475569' } })
    dongTc([])
    dongTc(['SỐ LIỆU TỪ DANH SÁCH GIẤY', 'Số lượng'], { bold: true })
    for (const [t, v] of so.soLieu) dongTc([t, v])
    dongTc([])
    dongTc(['CÁC SHEET (bấm tên để mở)', null, 'Nội dung'], { bold: true })
    for (const s of [...so.sheet, { ten: 'So_DongBo' }]) {
      const r = dongTc([s.ten, null, MO_TA_SHEET[s.ten] ?? ''])
      r.getCell(2).value = { text: s.ten, hyperlink: `#'${s.ten}'!A1` }
      r.getCell(2).font = { color: { argb: 'FF1D4ED8' }, underline: true }
    }
    dongTc([])
    dongTc(['Không có trong tệp này (web chưa lấy từ QLVT): Đơn vị KDVT, NguoiDHVT (có số CMND/CCCD), TB_Khaithactuyen, cơ quan cấp phép, '
      + 'lần cấp và tuyến hoạt động của GP liên vận, người điều hành trên GPKD.'], { italic: true, color: { argb: 'FF475569' } })
    tc.getColumn(2).alignment = { wrapText: true, vertical: 'top' }
    tc.getColumn(4).alignment = { wrapText: true, vertical: 'top' }

    for (const s of so.sheet) viet(wb.addWorksheet(s.ten), s)
    // Số tổng hợp trong gói đồng bộ (cùng bảng "Số hiện tại theo ảnh chụp" của trang lần đồng bộ) — sheet riêng cho TrangChu gọn.
    viet(wb.addWorksheet('So_DongBo'), {
      ten: 'So_DongBo',
      tieuDe: [`SỐ TỔNG HỢP TRONG GÓI ĐỒNG BỘ — lần #${id} (${tt})`, 'Như bảng "Số hiện tại theo ảnh chụp" trên trang lần đồng bộ; tiện ích tính khi tải từ QLVT.'],
      cot: ['STT', 'Chỉ tiêu', 'Mã', 'Số lượng'],
      rong: [7, 80, 28, 12],
      dong: chiTieu.map((c, i) => [i + 1, tenChiTieu(c.chiTieu), c.chiTieu, c.giaTri]),
    })

    const buffer = await wb.xlsx.writeBuffer()
    const ten = `So-QLVT_lan-${id}${lan.trangThai === 'OK' ? '' : '-' + lan.trangThai.toLowerCase().replace(/_/g, '-')}${hc ? '_hieu-chinh' : '_goc'}_${hn}.xlsx`
    return new NextResponse(buffer as ArrayBuffer, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(ten)}`,
        'Cache-Control': 'no-store',
      },
    })
  } catch (e) {
    ghiLoi('xuất sổ QLVT', e)
    return NextResponse.json({ error: 'Lỗi máy chủ' }, { status: 500 })
  } finally {
    traKhoaXuat()
  }
}
