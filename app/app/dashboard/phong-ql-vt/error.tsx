'use client' // Error boundary bắt buộc là Client Component

import { useEffect } from 'react'
import Link from 'next/link'
import { AlertTriangle } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'

// Trang lỗi chung cho mọi trang Phòng Quản lý vận tải (QV-04).
// Không hiện error.message: lỗi từ server đã bị Next che, lỗi phía trình duyệt có thể
// chứa chi tiết nội bộ. Chỉ hiện mã tham chiếu (digest) để đối chiếu với log máy chủ.
export default function PhongQlVtError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string }
  unstable_retry: () => void
}) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <div className="mx-auto max-w-xl py-12 text-center space-y-4">
      <AlertTriangle className="mx-auto h-10 w-10 text-amber-500" aria-hidden />
      <h2 className="text-lg font-semibold">Không tải được trang Quản lý vận tải</h2>
      <p className="text-sm text-muted-foreground">
        Hệ thống gặp lỗi khi lấy dữ liệu. Số liệu không bị thay đổi. Hãy thử lại; nếu vẫn lỗi,
        báo quản trị viên kèm mã tham chiếu bên dưới.
      </p>
      {error.digest && (
        <p className="text-xs text-muted-foreground">
          Mã tham chiếu: <code className="font-mono">{error.digest}</code>
        </p>
      )}
      <div className="flex justify-center gap-2">
        <Button onClick={() => unstable_retry()}>Thử lại</Button>
        <Link href="/dashboard/phong-ql-vt" className={buttonVariants({ variant: 'outline' })}>
          Về trang Phòng QLVT
        </Link>
      </div>
    </div>
  )
}
