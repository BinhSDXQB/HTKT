import Link from 'next/link'
import { GraduationCap } from 'lucide-react'
import { DeptSection } from '@/components/phong/dept-section'

export default function Page() {
  return (
    <DeptSection
      title="Đào tạo lái xe, tập huấn, chứng chỉ"
      icon={GraduationCap}
      color="emerald"
      baseHref="/dashboard/phong-ql-vt"
      baseLabel="Phòng Quản lý vận tải"
      moTa="Quản lý đào tạo lái xe; tập huấn nghiệp vụ vận tải cho lái xe kinh doanh vận tải; chứng chỉ thuộc thẩm quyền của Sở. Sát hạch lái xe do cơ quan Công an tổ chức; Sở phối hợp."
      nhiemVu={[
        'Cấp giấy phép đào tạo lái xe ô tô, Giấy chứng nhận giáo viên dạy thực hành lái xe, giấy phép xe tập lái; kiểm tra điều kiện cơ sở đào tạo (NĐ 94/2026/NĐ-CP, hiệu lực 01/7/2026).',
        'Tổ chức tập huấn nghiệp vụ vận tải, cấp Giấy chứng nhận tập huấn cho lái xe kinh doanh vận tải (Điều 12 NĐ 158/2024, sửa bởi NĐ 218/2026, từ 10/8/2026).',
        'Quản lý chứng chỉ thuyền viên, người lái phương tiện thủy nội địa theo thẩm quyền được giao, phân cấp; tham mưu cấp, cấp lại, thu hồi giấy chứng nhận cơ sở đào tạo thuyền viên (QĐ 331/QĐ-SXD mục 9).',
      ]}
    >
      <Link href="/dashboard/phong-ql-vt/tap-huan" className="inline-block rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted">
        Mở phân hệ Tập huấn lái xe KDVT: đợt, lớp, học viên, kết quả, QĐ công nhận, cấp và in GCN →
      </Link>
    </DeptSection>
  )
}
