import Link from 'next/link'
import { ChevronRight, Plus, FileCheck2, AlertTriangle } from 'lucide-react'
import { listHoSoGpxdDc } from '@/app/actions/ho-so-gpxd-dc'
import { kiemTraForm, chuoi } from '@/lib/form-thong-minh/kiem-tra'
import { hienNgay, homNayVietNam } from '@/lib/form-thong-minh/ngay-lam-viec'
import { FORM_HO_SO_GPXD_DC, tinhMocDc, LOAI_DE_NGHI } from '@/lib/mau-goc/nd217-gpxd-dc'

// Danh sách hồ sơ điều chỉnh, gia hạn, cấp lại giấy phép xây dựng — layout phòng QLHĐ-XD đã chặn quyền; action kiểm lại.
export const dynamic = 'force-dynamic'

const BASE = '/dashboard/phong-qlhd-xd/ho-so-gpxd-dieu-chinh'
const TRANG_THAI: Record<string, { label: string; mau: string }> = {
  MOI: { label: 'Mới tiếp nhận', mau: 'bg-slate-100 text-slate-700' },
  DANG_XU_LY: { label: 'Đang xử lý', mau: 'bg-amber-100 text-amber-800' },
  HOAN_THANH: { label: 'Đã chấp thuận', mau: 'bg-emerald-100 text-emerald-800' },
  HUY: { label: 'Không chấp thuận', mau: 'bg-rose-100 text-rose-700' },
}

export default async function DanhSachHoSoGpxdDcPage() {
  const rows = await listHoSoGpxdDc()
  const homNay = homNayVietNam()
  const ds = rows.map((r) => {
    const kq = kiemTraForm(FORM_HO_SO_GPXD_DC, r.hoSo)
    const han = tinhMocDc(r.hoSo).moc.find((m) => m.ma === 'han_ket_qua')?.ngay ?? null
    // Chưa xác nhận ngày nhận đủ hồ sơ hợp lệ → hạn chỉ là TẠM tính (Codex #9).
    const tamTinh = !chuoi(r.hoSo.ngayHoSoHopLe)
    const quaHan = r.trangThai !== 'HOAN_THANH' && r.trangThai !== 'HUY' && !!han && han < homNay
    return { ...r, soLoi: kq.loi.length, soCanhBao: kq.canhBao.length, han, quaHan, tamTinh }
  })

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto">
      <nav className="text-xs text-slate-500 mb-3 flex flex-wrap items-center gap-1.5">
        <Link href="/dashboard/phong-qlhd-xd" className="hover:text-indigo-700">Phòng QLHĐ-XD</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-slate-700 font-medium">Điều chỉnh, gia hạn, cấp lại GPXD</span>
      </nav>

      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0"><FileCheck2 className="w-6 h-6" /></div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Hồ sơ điều chỉnh, gia hạn, cấp lại giấy phép xây dựng</h1>
            <p className="text-sm text-slate-500">Giấy phép do Sở cấp (Điều 53 khoản 4 điểm a NĐ 217/2026): tiếp nhận theo Mẫu số 02 Phụ lục II, kiểm trường hợp điều chỉnh (Điều 63 khoản 1), gia hạn (tối đa 02 lần), cấp lại (Điều 64), thời hạn, xuất phụ lục kèm giấy phép.</p>
          </div>
        </div>
        <Link href={`${BASE}/moi`} className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm hover:bg-indigo-700 flex items-center gap-1.5">
          <Plus className="w-4 h-4" /> Tiếp nhận hồ sơ mới
        </Link>
      </div>

      {ds.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">Chưa có hồ sơ nào.</div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600 text-left">
              <tr>
                <th className="px-3 py-2">Công trình</th>
                <th className="px-3 py-2">Đề nghị</th>
                <th className="px-3 py-2">Chủ đầu tư</th>
                <th className="px-3 py-2 whitespace-nowrap">Tiếp nhận</th>
                <th className="px-3 py-2 whitespace-nowrap">Hạn trả kết quả</th>
                <th className="px-3 py-2">Trạng thái</th>
                <th className="px-3 py-2">Kiểm tra</th>
              </tr>
            </thead>
            <tbody>
              {ds.map((r) => (
                <tr key={r.id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="px-3 py-2"><Link href={`${BASE}/${r.id}`} className="font-medium text-indigo-700 hover:underline">{chuoi(r.hoSo.tenCongTrinh) || r.maBanGhi}</Link><div className="text-xs text-slate-400">{r.maBanGhi}</div></td>
                  <td className="px-3 py-2 whitespace-nowrap">{LOAI_DE_NGHI.find((x) => x.value === chuoi(r.hoSo.loaiDeNghi))?.label ?? '—'}</td>
                  <td className="px-3 py-2">{chuoi(r.hoSo.chuDauTu)}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{hienNgay(chuoi(r.hoSo.ngayTiepNhan))}</td>
                  <td className={`px-3 py-2 whitespace-nowrap ${r.quaHan ? 'text-rose-700 font-semibold' : ''}`}>{r.han ? hienNgay(r.han) : '—'}{r.quaHan ? ' (quá hạn)' : ''}{r.han && r.tamTinh ? <span className="block text-[11px] font-normal text-slate-400">tạm tính từ ngày tiếp nhận</span> : null}</td>
                  <td className="px-3 py-2"><span className={`px-2 py-0.5 rounded-full text-xs ${TRANG_THAI[r.trangThai]?.mau ?? ''}`}>{TRANG_THAI[r.trangThai]?.label ?? r.trangThai}</span></td>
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
      <p className="mt-3 text-xs text-slate-500">Hạn trả kết quả: điều chỉnh 09 ngày làm việc (nhà ở riêng lẻ 07); gia hạn, cấp lại 05 — kể từ ngày nhận đủ hồ sơ hợp lệ (Điều 54 khoản 1 điểm b); đã trừ thứ Bảy, Chủ nhật, lễ dương lịch cố định — Tết Âm lịch và nghỉ bù CHƯA trừ.</p>
    </div>
  )
}
