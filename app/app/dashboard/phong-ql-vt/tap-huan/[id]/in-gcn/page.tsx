import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { requireDeptAccess } from '@/lib/auth'
import { PHONG_QLVT } from '@/lib/qlvt/dong-bo-may-chu'
import { daCai060, laPhuTrach, chiTietDot, gcnDeIn } from '@/lib/qlvt/tap-huan-may-chu'
import { maHopLe } from '@/lib/qlvt/tap-huan-vao'
import { parseNgay } from '@/lib/form-thong-minh/ngay-lam-viec'
import { NutIn, KiemTran } from './nut-in'

export const dynamic = 'force-dynamic'

/**
 * In GCN tập huấn nghiệp vụ theo mẫu Phụ lục VI NĐ 158/2024/NĐ-CP (NĐ 218/2026 không thay Phụ lục VI): khổ 90 × 60 mm,
 * ảnh 3×4 dán tay, đóng dấu giáp lai góc phải dưới ảnh; thủ trưởng ký, đóng dấu. Đọc nguyên văn mẫu ngày 08/12/2026
 * (G:\My Drive\Tailieu_VBPL\Phu luc Nghi dinh 158.docx). Chỉ người phụ trách tập huấn / quản trị (đủ số định danh).
 * In các GCN ĐANG HIỆU LỰC của đợt; GCN đã thu hồi không in.
 */
const DON_VI = 'SỞ XÂY DỰNG QUẢNG TRỊ'
const NOI_KY = 'Quảng Trị'

function ngayChu(s: string): { d: string; m: string; y: string } {
  const x = parseNgay(s)
  return x ? { d: String(x.getUTCDate()).padStart(2, '0'), m: String(x.getUTCMonth() + 1).padStart(2, '0'), y: String(x.getUTCFullYear()) } : { d: '…', m: '…', y: '…' }
}
const dmy = (s: string) => { const n = ngayChu(s); return `${n.d}/${n.m}/${n.y}` }

export default async function InGcnPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireDeptAccess(PHONG_QLVT)
  const { id } = await params
  if (!maHopLe(id) || !(await daCai060())) notFound()
  if (!(await laPhuTrach(user))) redirect('/forbidden')
  const ct = await chiTietDot(id, true)
  if (!ct) notFound()
  const ids = ct.gcn.filter((g) => !g.daThuHoi).map((g) => g.id)
  const ds = ids.length ? (await gcnDeIn(user, ids)).filter((g) => !g.daThuHoi) : []
  // 8 thẻ / tờ A4 (2 cột × 4 hàng). Mỗi tờ mặt trước rồi mặt sau; mặt sau đảo trái–phải từng hàng để in hai mặt lật cạnh dài.
  const to: (typeof ds)[] = []
  for (let i = 0; i < ds.length; i += 8) to.push(ds.slice(i, i + 8))
  const daoHang = (xs: typeof ds) => {
    const kq: ((typeof ds)[number] | null)[] = []
    for (let i = 0; i < xs.length; i += 2) kq.push(xs[i + 1] ?? null, xs[i])
    return kq
  }
  const dai = ds.filter((g) => g.hoTen.length > 32 || (g.diaChiThuongTru ?? '').length > 70 || (g.noiTapHuan ?? '').length > 60)
  return (
    <div className="p-6 space-y-4 print:p-0">
      <style>{`
        @page { size: A4; margin: 10mm 12mm; }
        .gcn { width: 90mm; height: 60mm; box-sizing: border-box; border: 0.3mm solid #000; padding: 2.5mm 3mm; font-family: 'Times New Roman', serif; color: #000; background: #fff; font-size: 6.6pt; line-height: 1.22; break-inside: avoid; display: flex; flex-direction: column; overflow: hidden; }
        .gcn-trong { border-style: dashed; border-color: transparent; }
        .gcn-luoi { display: grid; grid-template-columns: repeat(2, 90mm); grid-auto-rows: 60mm; gap: 6mm; justify-content: center; }
        @media screen { .gcn-tran { outline: 0.6mm solid #dc2626; } }
        .gcn-to + .gcn-to { break-before: page; }
        @media print { .khong-in { display: none !important; } body { background: #fff; } }
      `}</style>
      <div className="khong-in space-y-2">
        <nav className="text-xs text-muted-foreground"><Link className="underline" href={`/dashboard/phong-ql-vt/tap-huan/${id}`}>{ct.dot.ten}</Link> › In GCN</nav>
        <p className="text-sm">{ds.length} GCN đang hiệu lực, {to.length} tờ A4 (mỗi tờ 8 thẻ: mặt trước rồi mặt sau). Khổ 90 × 60 mm theo Phụ lục VI NĐ 158/2024. Dán ảnh 3×4 (chụp không quá 06 tháng), đóng dấu giáp lai góc phải phía dưới ảnh, thủ trưởng ký, đóng dấu.</p>
        <p className="text-xs text-muted-foreground">Khi in: tỷ lệ 100% (không co giãn), bỏ đầu trang/chân trang, lề mặc định của trang in, in hai mặt lật theo cạnh dài. Lưới thẻ được căn giữa khổ A4 để mặt sau trùng mặt trước; vẫn phải in thử một tờ trên máy in thật để kiểm độ lệch.</p>
        {dai.length > 0 && (
          <p className="text-sm rounded-md bg-amber-50 text-amber-800 px-3 py-2 dark:bg-amber-950 dark:text-amber-200">
            {dai.length} GCN có họ tên, địa chỉ hoặc nơi tập huấn dài, có thể bị cắt chữ trên thẻ: {dai.map((g) => g.soGcn).join(', ')}. Kiểm tra bản xem trước trước khi in.
          </p>
        )}
        <KiemTran />
        <NutIn />
      </div>
      {to.map((xs, t) => (
        <div key={t} className="gcn-to space-y-0">
          <div className="gcn-luoi">
            {xs.map((g) => {
              const c = ngayChu(g.ngayCap)
              return (
                <div key={g.id} className="gcn" data-gcn-so={g.soGcn}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', textAlign: 'center' }}>
                    <div style={{ width: '38%' }}><div>{DON_VI}</div><div>-------</div><div style={{ marginTop: '0.3mm' }}>Số: {g.soGcn}</div></div>
                    <div style={{ width: '60%', fontWeight: 700 }}><div>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div><div>Độc lập - Tự do - Hạnh phúc</div><div style={{ fontWeight: 400 }}>---------------</div></div>
                  </div>
                  <div style={{ textAlign: 'center', fontWeight: 700, fontSize: '7.6pt', margin: '0.5mm 0' }}>GIẤY CHỨNG NHẬN TẬP HUẤN NGHIỆP VỤ</div>
                  <div style={{ display: 'flex', gap: '2mm', flex: 1, minHeight: 0 }}>
                    <div style={{ width: '30mm', height: '40mm', border: '0.2mm dashed #555', display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', fontSize: '5.5pt', flexShrink: 0 }}>Ảnh 3 x 4<br />(có đóng dấu giáp lai)</div>
                    <div data-gcn-so={g.soGcn} style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                      <div>Họ và tên: <b>{g.hoTen}</b></div>
                      <div>Ngày, tháng, năm sinh: {dmy(g.ngaySinh)}</div>
                      <div>Địa chỉ thường trú: {g.diaChiThuongTru}</div>
                      <div>Giấy CCCD số: {g.soDinhDanh}</div>
                      <div>Đã qua lớp tập huấn tại: {g.noiTapHuan ?? '……………'}</div>
                      <div>Thời gian từ ngày {dmy(g.tuNgay)} đến ngày {dmy(g.denNgay)}</div>
                      <div>GCN có giá trị đến <b>{dmy(g.giaTriDen)}</b></div>
                      <div style={{ textAlign: 'center', marginTop: 'auto' }}>
                        <div style={{ fontStyle: 'italic' }}>{NOI_KY}, ngày {c.d} tháng {c.m} năm {c.y}</div>
                        <div style={{ fontWeight: 700 }}>Thủ trưởng đơn vị</div>
                        <div style={{ fontStyle: 'italic' }}>(Ký tên, đóng dấu)</div>
                        <div style={{ height: '5mm' }} />
                        {g.nguoiKy && <div style={{ fontWeight: 700 }}>{g.nguoiKy}</div>}
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
          <div className="gcn-luoi" style={{ breakBefore: 'page' }}>
            {daoHang(xs).map((g, i) => g ? (
              <div key={g.id} className="gcn" style={{ justifyContent: 'center' }}>
                <div style={{ textAlign: 'center', fontWeight: 700, marginBottom: '1.5mm' }}>NHỮNG ĐIỀU CẦN LƯU Ý</div>
                <div>- Kích thước Giấy chứng nhận: dài 90 mm, rộng 60 mm.</div>
                <div>- Ảnh chụp không quá 06 tháng. Đơn vị cấp Giấy đóng dấu giáp lai ở góc bên phải phía dưới ảnh.</div>
                <div>- Giấy chứng nhận này chỉ cấp cho lái xe, nhân viên phục vụ trên xe đã hoàn thành khóa tập huấn theo nội dung quy định.</div>
                <div>- Giấy chứng nhận có giá trị tối đa 05 năm, kể từ ngày cấp và không có giá trị thay thế giấy tờ tùy thân.</div>
                <div>- Giấy chứng nhận sẽ không có giá trị khi bị tẩy xoá hoặc có sự thay đổi nội dung.</div>
              </div>
            ) : <div key={`trong-${i}`} className="gcn gcn-trong" />)}
          </div>
        </div>
      ))}
    </div>
  )
}
