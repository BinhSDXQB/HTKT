import Link from 'next/link'
import { ChevronRight, Plus, FileCheck2, AlertTriangle, Hourglass } from 'lucide-react'
import { listHoSoGpxd, listGpCoThoiHan } from '@/app/actions/ho-so-gpxd'
import { kiemTraForm, chuoi } from '@/lib/form-thong-minh/kiem-tra'
import { hienNgay, homNayVietNam } from '@/lib/form-thong-minh/ngay-lam-viec'
import { FORM_HO_SO_GPXD, tinhMocGp, theoDoiTonTai, SO_NGAY_SAP_HET_TON_TAI, type TheoDoiTonTai } from '@/lib/mau-goc/nd217-gpxd'

// Danh sách hồ sơ cấp giấy phép xây dựng — layout phòng QLHĐ-XD đã chặn quyền; action kiểm lại.
export const dynamic = 'force-dynamic'

const BASE = '/dashboard/phong-qlhd-xd/ho-so-gpxd'
const TRANG_THAI: Record<string, { label: string; mau: string }> = {
  MOI: { label: 'Mới tiếp nhận', mau: 'bg-slate-100 text-slate-700' },
  DANG_XU_LY: { label: 'Đang xử lý', mau: 'bg-amber-100 text-amber-800' },
  HOAN_THANH: { label: 'Đã cấp giấy phép', mau: 'bg-emerald-100 text-emerald-800' },
  HUY: { label: 'Không cấp', mau: 'bg-rose-100 text-rose-700' },
}

export default async function DanhSachHoSoGpxdPage() {
  const [rows, gpCoThoiHan] = await Promise.all([listHoSoGpxd(), listGpCoThoiHan()])
  const homNay = homNayVietNam()
  const ds = rows.map((r) => {
    const kq = kiemTraForm(FORM_HO_SO_GPXD, r.hoSo)
    const han = tinhMocGp(r.hoSo).moc.find((m) => m.ma === 'han_cap')?.ngay ?? null
    // Chưa xác nhận ngày nhận đủ hồ sơ hợp lệ → hạn chỉ là TẠM tính (Codex #9).
    const tamTinh = !chuoi(r.hoSo.ngayHoSoHopLe)
    const quaHan = r.trangThai !== 'HOAN_THANH' && r.trangThai !== 'HUY' && !!han && han < homNay
    return { ...r, soLoi: kq.loi.length, soCanhBao: kq.canhBao.length, han, quaHan, tamTinh, tonTai: theoDoiTonTai(r.hoSo, homNay) }
  })
  // Giấy phép có thời hạn đã cấp: hết / sắp hết thời hạn tồn tại → cơ quan cấp phép thông báo gia hạn (Đ52 k3 NĐ 217).
  // Lấy từ truy vấn riêng (không giới hạn 300); thiếu/sai ngày → "cần rà soát" lên đầu.
  const canTheoDoi = gpCoThoiHan
    .map((r) => ({ ...r, tonTai: theoDoiTonTai(r.hoSo, homNay) }))
    .filter((r): r is typeof r & { tonTai: TheoDoiTonTai } => !!r.tonTai && r.tonTai.muc !== 'con_han')
    .sort((a, b) => (a.tonTai.conNgay ?? -1e9) - (b.tonTai.conNgay ?? -1e9))

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto">
      <nav className="text-xs text-slate-500 mb-3 flex flex-wrap items-center gap-1.5">
        <Link href="/dashboard/phong-qlhd-xd" className="hover:text-indigo-700">Phòng QLHĐ-XD</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-slate-700 font-medium">Hồ sơ cấp giấy phép xây dựng</span>
      </nav>

      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0"><FileCheck2 className="w-6 h-6" /></div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Hồ sơ cấp giấy phép xây dựng</h1>
            <p className="text-sm text-slate-500">Công trình không theo tuyến / theo tuyến thuộc thẩm quyền Sở (Điều 53 khoản 3 NĐ 217/2026): cấp mới, sửa chữa, cải tạo, di dời, có thời hạn — tiếp nhận theo Mẫu số 01, kiểm miễn phép, hồ sơ, điều kiện, thời hạn, xuất giấy phép Mẫu số 03 / 04 / 05 Phụ lục II.</p>
          </div>
        </div>
        <Link href={`${BASE}/moi`} className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm hover:bg-indigo-700 flex items-center gap-1.5">
          <Plus className="w-4 h-4" /> Tiếp nhận hồ sơ mới
        </Link>
      </div>

      {canTheoDoi.length > 0 && (
        <div className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm">
          <div className="font-semibold text-amber-900 flex items-center gap-1.5"><Hourglass className="w-4 h-4" />Giấy phép có thời hạn cần xem xét thông báo gia hạn thời gian tồn tại ({canTheoDoi.length})</div>
          <ul className="mt-1.5 space-y-1">
            {canTheoDoi.map((r) => (
              <li key={r.id} className="flex flex-wrap gap-x-2">
                <Link href={`${BASE}/${r.id}`} className="text-indigo-700 hover:underline">{chuoi(r.hoSo.tenCongTrinh) || r.maBanGhi}</Link>
                <span className={r.tonTai.muc === 'sap_het' ? 'text-amber-800' : 'text-rose-700 font-medium'}>
                  {r.tonTai.muc === 'can_ra_soat' || r.tonTai.conNgay == null
                    ? 'thiếu hoặc sai ngày "được tồn tại đến" — cần rà soát hồ sơ'
                    : <>tồn tại đến {hienNgay(r.tonTai.den)}{r.tonTai.daGiaHan ? ' (đã gia hạn)' : ''} — {r.tonTai.muc === 'het_han' ? `đã hết ${-r.tonTai.conNgay} ngày` : `còn ${r.tonTai.conNgay} ngày`}</>}
                  {r.tonTai.giaHanChuaDuCanCu ? ' · ngày gia hạn chưa đủ căn cứ (số, ngày thông báo, xác nhận quy hoạch) nên chưa tính' : ''}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-1.5 text-xs text-amber-800">Điều 52 khoản 3 NĐ 217/2026: hết thời hạn tồn tại mà quy hoạch chưa thực hiện thì cơ quan đã cấp giấy phép thông báo gia hạn. Danh sách gồm giấy phép đã hết hạn hoặc còn ≤ {SO_NGAY_SAP_HET_TON_TAI} ngày (mốc {SO_NGAY_SAP_HET_TON_TAI} ngày là quy ước hệ thống, Nghị định không quy định). Đã có quyết định thu hồi đất hoặc đã phá dỡ: đánh dấu ở mục 7 của hồ sơ để ngừng theo dõi.</p>
        </div>
      )}

      {ds.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">Chưa có hồ sơ nào.</div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600 text-left">
              <tr>
                <th className="px-3 py-2">Công trình</th>
                <th className="px-3 py-2">Chủ đầu tư</th>
                <th className="px-3 py-2 whitespace-nowrap">Tiếp nhận</th>
                <th className="px-3 py-2 whitespace-nowrap">Hạn cấp phép</th>
                <th className="px-3 py-2">Trạng thái</th>
                <th className="px-3 py-2">Kiểm tra</th>
              </tr>
            </thead>
            <tbody>
              {ds.map((r) => (
                <tr key={r.id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="px-3 py-2"><Link href={`${BASE}/${r.id}`} className="font-medium text-indigo-700 hover:underline">{chuoi(r.hoSo.tenCongTrinh) || r.maBanGhi}</Link><div className="text-xs text-slate-400">{r.maBanGhi}</div></td>
                  <td className="px-3 py-2">{chuoi(r.hoSo.chuDauTu)}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{hienNgay(chuoi(r.hoSo.ngayTiepNhan))}</td>
                  <td className={`px-3 py-2 whitespace-nowrap ${r.quaHan ? 'text-rose-700 font-semibold' : ''}`}>{r.han ? hienNgay(r.han) : '—'}{r.quaHan ? ' (quá hạn)' : ''}{r.han && r.tamTinh ? <span className="block text-[11px] font-normal text-slate-400">tạm tính từ ngày tiếp nhận</span> : null}</td>
                  <td className="px-3 py-2"><span className={`px-2 py-0.5 rounded-full text-xs ${TRANG_THAI[r.trangThai]?.mau ?? ''}`}>{TRANG_THAI[r.trangThai]?.label ?? r.trangThai}</span>{r.tonTai ? <span className={`block mt-1 text-[11px] whitespace-nowrap ${r.tonTai.muc === 'sap_het' ? 'text-amber-700' : r.tonTai.muc === 'con_han' ? 'text-slate-500' : 'text-rose-700'}`}>Có thời hạn: {r.tonTai.den ? `đến ${hienNgay(r.tonTai.den)}` : 'cần rà soát ngày tồn tại'}</span> : null}</td>
                  <td className="px-3 py-2 text-xs whitespace-nowrap">
                    {r.soLoi > 0 && <span className="text-rose-700 inline-flex items-center gap-1 mr-2"><AlertTriangle className="w-3.5 h-3.5" />{r.soLoi} lỗi</span>}
                    {r.soCanhBao > 0 && <span className="text-amber-700">{r.soCanhBao} cảnh báo</span>}
                    {r.soLoi === 0 && r.soCanhBao === 0 && <span className="text-emerald-700">Hợp lệ</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-3 text-xs text-slate-500">Hạn cấp phép: mới, di dời 10 ngày làm việc; sửa chữa, cải tạo 09; nhà ở riêng lẻ 07 — kể từ ngày nhận đủ hồ sơ hợp lệ (Điều 54 khoản 1 điểm b); đã trừ thứ Bảy, Chủ nhật, lễ dương lịch cố định — Tết Âm lịch và nghỉ bù CHƯA trừ.</p>
    </div>
  )
}
