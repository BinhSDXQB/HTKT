import Link from 'next/link'
import { ChevronRight, Plus, FileCheck2, AlertTriangle } from 'lucide-react'
import { listHoSoBcnckt } from '@/app/actions/ho-so-bcnckt'
import { kiemTraForm, chuoi } from '@/lib/form-thong-minh/kiem-tra'
import { hienNgay } from '@/lib/form-thong-minh/ngay-lam-viec'
import { FORM_HO_SO_BCNCKT, tinhLichTrinh } from '@/lib/mau-goc/nd217-bcnckt'

// Danh sách hồ sơ thẩm định BCNCKT — layout phòng QLHĐ-XD đã chặn quyền; action kiểm lại.
export const dynamic = 'force-dynamic'

const BASE = '/dashboard/phong-qlhd-xd/ho-so-bcnckt'
const TRANG_THAI: Record<string, { label: string; mau: string }> = {
  MOI: { label: 'Mới tiếp nhận', mau: 'bg-slate-100 text-slate-700' },
  DANG_XU_LY: { label: 'Đang xử lý', mau: 'bg-amber-100 text-amber-800' },
  HOAN_THANH: { label: 'Đã thông báo kết quả', mau: 'bg-emerald-100 text-emerald-800' },
  HUY: { label: 'Dừng thẩm định', mau: 'bg-rose-100 text-rose-700' },
}

export default async function DanhSachHoSoBcncktPage() {
  const rows = await listHoSoBcnckt()
  const homNay = new Date().toISOString().slice(0, 10)
  const ds = rows.map((r) => {
    const kq = kiemTraForm(FORM_HO_SO_BCNCKT, r.hoSo)
    const lt = tinhLichTrinh(r.hoSo)
    const han = lt.moc.find((m) => m.ma === 'han_gia_han')?.ngay ?? lt.moc.find((m) => m.ma === 'han_thong_bao')?.ngay ?? null
    const quaHan = r.trangThai !== 'HOAN_THANH' && r.trangThai !== 'HUY' && !!han && han < homNay
    // Đang chờ bổ sung/khắc phục: thời hạn thẩm định chưa chạy → hiện hạn nộp của cơ quan chuẩn bị dự án.
    const hanCho = han ? null : lt.moc.find((m) => m.ma === 'han_khac_phuc')?.ngay ?? lt.moc.find((m) => m.ma === 'han_nop_bo_sung')?.ngay ?? null
    return { ...r, soLoi: kq.loi.length, soCanhBao: kq.canhBao.length, han, quaHan, hanCho }
  })

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto">
      <nav className="text-xs text-slate-500 mb-3 flex flex-wrap items-center gap-1.5">
        <Link href="/dashboard/phong-qlhd-xd" className="hover:text-indigo-700">Phòng QLHĐ-XD</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-slate-700 font-medium">Hồ sơ thẩm định BCNCKT</span>
      </nav>

      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0"><FileCheck2 className="w-6 h-6" /></div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Hồ sơ thẩm định Báo cáo nghiên cứu khả thi</h1>
            <p className="text-sm text-slate-500">Tiếp nhận theo Mẫu số 01, tự xác định thẩm quyền, kiểm thành phần hồ sơ, tính thời hạn và xuất Mẫu số 03, 15, 16 (NĐ 217/2026).</p>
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
                <th className="px-3 py-2">Dự án</th>
                <th className="px-3 py-2">Cơ quan chuẩn bị</th>
                <th className="px-3 py-2 whitespace-nowrap">Tiếp nhận</th>
                <th className="px-3 py-2 whitespace-nowrap">Hạn thông báo</th>
                <th className="px-3 py-2">Trạng thái</th>
                <th className="px-3 py-2">Kiểm tra</th>
              </tr>
            </thead>
            <tbody>
              {ds.map((r) => (
                <tr key={r.id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="px-3 py-2"><Link href={`${BASE}/${r.id}`} className="font-medium text-indigo-700 hover:underline">{chuoi(r.hoSo.tenDuAn) || r.maBanGhi}</Link><div className="text-xs text-slate-400">{r.maBanGhi}</div></td>
                  <td className="px-3 py-2">{chuoi(r.hoSo.coQuanChuanBi)}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{hienNgay(chuoi(r.hoSo.ngayTiepNhan))}</td>
                  <td className={`px-3 py-2 whitespace-nowrap ${r.quaHan ? 'text-rose-700 font-semibold' : ''}`}>{r.han ? hienNgay(r.han) : r.hanCho ? <span className="text-slate-500">Chờ bổ sung đến {hienNgay(r.hanCho)}</span> : '—'}{r.quaHan ? ' (quá hạn)' : ''}</td>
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
      <p className="mt-3 text-xs text-slate-500">Hạn tính theo ngày làm việc, đã trừ thứ Bảy, Chủ nhật và ngày lễ dương lịch cố định. Tết Âm lịch và ngày nghỉ bù CHƯA được trừ, nên phải đối chiếu lịch nghỉ chính thức.</p>
    </div>
  )
}
