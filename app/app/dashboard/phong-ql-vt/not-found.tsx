import Link from 'next/link'
import { FileQuestion } from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'

// Hiện khi trang QLVT gọi notFound() (VD: mã bảng tổng hợp / lần đồng bộ không có) (QV-04).
export default function PhongQlVtNotFound() {
  return (
    <div className="mx-auto max-w-xl py-12 text-center space-y-4">
      <FileQuestion className="mx-auto h-10 w-10 text-muted-foreground" aria-hidden />
      <h2 className="text-lg font-semibold">Không tìm thấy dữ liệu</h2>
      <p className="text-sm text-muted-foreground">
        Bản ghi bạn mở không tồn tại hoặc đã bị xoá. Kiểm tra lại đường dẫn hoặc chọn từ danh sách.
      </p>
      <div className="flex justify-center gap-2">
        <Link href="/dashboard/phong-ql-vt/so-lieu-qlvt" className={buttonVariants()}>
          Số liệu QLVT
        </Link>
        <Link href="/dashboard/phong-ql-vt" className={buttonVariants({ variant: 'outline' })}>
          Về trang Phòng QLVT
        </Link>
      </div>
    </div>
  )
}
