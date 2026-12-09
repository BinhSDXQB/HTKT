import Link from 'next/link'
import { Route } from 'lucide-react'
import { DeptSection } from '@/components/phong/dept-section'

export default function Page() {
  return (
    <DeptSection
      title="Quản lý vận tải, bến xe, taxi"
      icon={Route}
      color="emerald"
      baseHref="/dashboard/phong-ql-vt"
      baseLabel="Phòng Quản lý vận tải"
      moTa="Quản lý hoạt động kinh doanh vận tải bằng xe ô tô, taxi"
      nhiemVu={[
        'Quản lý hoạt động kinh doanh vận tải bằng xe ô tô, taxi.',
        'Cấp phù hiệu, biển hiệu, giấy phép kinh doanh vận tải theo thẩm quyền.',
        'Theo dõi hoạt động bến xe, tuyến vận tải.',
      ]}
    >
      <Link href="/dashboard/phong-ql-vt/ben-xe" className="inline-block rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted">
        Mở phân hệ Bến xe: danh mục bến, QĐ công bố, biên bản kiểm tra, cam kết, báo cáo tháng →
      </Link>
    </DeptSection>
  )
}
