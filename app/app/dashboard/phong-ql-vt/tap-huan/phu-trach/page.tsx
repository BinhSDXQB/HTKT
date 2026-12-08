import Link from 'next/link'
import { redirect } from 'next/navigation'
import { requireDeptAccess } from '@/lib/auth'
import { PHONG_QLVT } from '@/lib/qlvt/dong-bo-may-chu'
import { daCai060, coTheGiaoPhuTrach, dsPhuTrach, ungVienPhuTrach } from '@/lib/qlvt/tap-huan-may-chu'
import { GiaoPhuTrach } from '@/components/qlvt/tap-huan'

export const dynamic = 'force-dynamic'

// Quyết định 8.6 (01/12/2026): chỉ người được giao phụ trách tập huấn và quản trị xem đủ số định danh lái xe, cấp và in GCN.
export default async function PhuTrachTapHuanPage() {
  const user = await requireDeptAccess(PHONG_QLVT)
  if (!(await coTheGiaoPhuTrach(user))) redirect('/forbidden')
  const daCai = await daCai060()
  const [ds, ungVien] = daCai ? await Promise.all([dsPhuTrach(), ungVienPhuTrach()]) : [[], []]
  return (
    <div className="p-6 space-y-4 max-w-3xl mx-auto">
      <nav className="text-xs text-muted-foreground">
        <Link className="underline" href="/dashboard/phong-ql-vt/tap-huan">Tập huấn lái xe KDVT</Link> › Người phụ trách
      </nav>
      <h1 className="text-xl font-semibold">Người phụ trách tập huấn</h1>
      <p className="text-sm text-muted-foreground">Người được giao xem đầy đủ số định danh của lái xe, cấp, in và thu hồi GCN. Chỉ giao cho cán bộ Phòng QLVT.</p>
      {daCai ? <GiaoPhuTrach ds={ds} ungVien={ungVien} /> : <p className="text-muted-foreground">Chưa cài migration 060.</p>}
    </div>
  )
}
