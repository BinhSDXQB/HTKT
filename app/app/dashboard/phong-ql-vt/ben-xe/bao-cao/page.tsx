import Link from 'next/link'
import { redirect } from 'next/navigation'
import { requireDeptAccessAny } from '@/lib/auth'
import { PHONG_QLVT } from '@/lib/qlvt/dong-bo-may-chu'
import { daCai067, coTheXemBenXe, dsBaoCao, dsChuThe, dsChiTieu, coTheGhiBenXe, PHONG_QLKCHT } from '@/lib/qlvt/ben-xe-may-chu'
import { BangBaoCao, FormBaoCao } from '@/components/qlvt/ben-xe'

export const dynamic = 'force-dynamic'

// QV-10: báo cáo tháng của đơn vị khai thác bến xe (TT 36/2024 Đ46 k1, Phụ lục XVI) — Phòng QLVT nhập từ PDF.
export default async function BaoCaoBenXePage() {
  const user = await requireDeptAccessAny(PHONG_QLVT, PHONG_QLKCHT)
  if (!(await coTheXemBenXe(user))) redirect('/forbidden')
  const ok = await daCai067()
  const [ds, ghi] = ok ? await Promise.all([dsBaoCao(), coTheGhiBenXe(user)]) : [[], false]
  const [chuThe, chiTieu] = ok && ghi ? await Promise.all([dsChuThe(), dsChiTieu()]) : [[], []]
  return (
    <div className="p-6 space-y-4 max-w-6xl mx-auto">
      <nav className="text-xs text-muted-foreground">
        <Link className="underline" href="/dashboard/phong-ql-vt">Phòng Quản lý vận tải</Link> ›{' '}
        <Link className="underline" href="/dashboard/phong-ql-vt/ben-xe">Bến xe</Link> › Báo cáo tháng
      </nav>
      <h1 className="text-xl font-semibold">Báo cáo tháng của đơn vị khai thác bến xe</h1>
      <p className="text-sm text-muted-foreground">
        TT 36/2024/TT-BGTVT Đ46 k1: đơn vị kinh doanh khai thác bến xe báo cáo Sở trước ngày 20 tháng sau, theo mẫu Phụ lục XVI.
        Phòng QLVT nhập số liệu từ văn bản (PDF) đơn vị gửi.
      </p>
      {!ok ? <p className="text-muted-foreground">Chức năng bến xe chưa được cài trên máy chủ (migration 067). Liên hệ quản trị.</p> : (
        <>
          {ghi && <FormBaoCao chuThe={chuThe} chiTieu={chiTieu} />}
          <BangBaoCao ds={ds} ghi={ghi} />
        </>
      )}
    </div>
  )
}
