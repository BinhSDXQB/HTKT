import Link from 'next/link'
import { GraduationCap } from 'lucide-react'
import { requireDeptAccess } from '@/lib/auth'
import { PHONG_QLVT } from '@/lib/qlvt/dong-bo-may-chu'
import { daCai060, dsDot, quyenTapHuan } from '@/lib/qlvt/tap-huan-may-chu'
import { hienNgay } from '@/lib/form-thong-minh/ngay-lam-viec'
import { FormDot, NhanTrangThai } from '@/components/qlvt/tap-huan'

export const dynamic = 'force-dynamic'

// QV-02 / VT-02: tập huấn nghiệp vụ vận tải cho lái xe KDVT (NĐ 158/2024 Đ12, sửa bởi NĐ 218/2026 Đ4, từ 10/8/2026).
export default async function TapHuanPage() {
  const user = await requireDeptAccess(PHONG_QLVT)
  if (!(await daCai060())) {
    return (
      <Khung>
        <p className="text-muted-foreground">Chức năng tập huấn lái xe chưa được cài trên máy chủ (migration 060). Liên hệ quản trị.</p>
      </Khung>
    )
  }
  const [ds, quyen] = await Promise.all([dsDot(), quyenTapHuan(user)])
  return (
    <Khung>
      <div className="flex flex-wrap items-center gap-3">
        {quyen.ghi && <FormDot />}
        {quyen.giao && <Link className="text-sm underline" href="/dashboard/phong-ql-vt/tap-huan/phu-trach">Giao người phụ trách (xem đủ số định danh, cấp GCN)</Link>}
      </div>
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-muted-foreground border-b bg-muted/40">
            <tr><th className="p-2">Đợt</th><th className="p-2">Thời gian</th><th className="p-2">Nơi / đơn vị phối hợp</th><th className="p-2">Trạng thái</th><th className="p-2 text-right">Học viên</th><th className="p-2 text-right">Đạt</th><th className="p-2 text-right">GCN</th></tr>
          </thead>
          <tbody>
            {ds.map((d) => (
              <tr key={d.id} className="border-b hover:bg-muted/30">
                <td className="p-2"><Link className="underline" href={`/dashboard/phong-ql-vt/tap-huan/${d.id}`}>{d.ten}</Link>{d.soQdToChuc && <div className="text-xs text-muted-foreground">QĐ {d.soQdToChuc}</div>}</td>
                <td className="p-2 whitespace-nowrap">{hienNgay(d.ngayBatDau)} – {hienNgay(d.ngayKetThuc)}</td>
                <td className="p-2">{d.diaDiem ?? d.donViPhoiHop ?? '—'}</td>
                <td className="p-2"><NhanTrangThai tt={d.trangThai} /></td>
                <td className="p-2 text-right">{d.soHocVien}</td>
                <td className="p-2 text-right">{d.soDat}</td>
                <td className="p-2 text-right">{d.soGcn}</td>
              </tr>
            ))}
            {!ds.length && <tr><td colSpan={7} className="p-4 text-center text-muted-foreground">Chưa có đợt tập huấn nào trên hệ thống. Khoá 01-2026 tổ chức ngoài hệ thống, không nhập lại (quyết định 01/12/2026).</td></tr>}
          </tbody>
        </table>
      </div>
    </Khung>
  )
}

function Khung({ children }: { children: React.ReactNode }) {
  return (
    <div className="p-6 space-y-4 max-w-6xl mx-auto">
      <nav className="text-xs text-muted-foreground"><Link className="underline" href="/dashboard/phong-ql-vt">Phòng Quản lý vận tải</Link> › Tập huấn lái xe KDVT</nav>
      <div className="flex items-center gap-2">
        <GraduationCap className="h-6 w-6 text-emerald-600" aria-hidden />
        <h1 className="text-xl font-semibold">Tập huấn nghiệp vụ vận tải cho lái xe KDVT</h1>
      </div>
      <p className="text-sm text-muted-foreground">
        Căn cứ Điều 12 NĐ 158/2024/NĐ-CP, sửa đổi bởi Điều 4 NĐ 218/2026/NĐ-CP (hiệu lực 10/8/2026): thông báo kế hoạch trước 30 ngày;
        kiểm tra thang 10, từ 5 điểm là đạt; kiểm tra lại sau tối thiểu 05 ngày làm việc; GCN theo Phụ lục VI NĐ 158, giá trị 05 năm.
      </p>
      {children}
    </div>
  )
}
