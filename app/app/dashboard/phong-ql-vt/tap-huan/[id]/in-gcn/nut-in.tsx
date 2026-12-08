'use client'

import { useEffect, useState } from 'react'
import { Printer } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function NutIn() {
  return <Button size="sm" onClick={() => window.print()}><Printer className="h-4 w-4 mr-1" />In</Button>
}

/**
 * Đo sau khi dàn trang: ô nội dung thẻ nào có chữ vượt khung (bị `overflow: hidden` cắt) thì liệt kê số GCN, tô đỏ viền
 * trên màn hình. Thay cho đếm ký tự (Codex QV-02 vòng 2): độ rộng chữ phụ thuộc phông, xuống dòng, tên người ký.
 */
export function KiemTran() {
  const [ds, setDs] = useState<string[]>([])
  useEffect(() => {
    const kiem = () => {
      const tran: string[] = []
      document.querySelectorAll<HTMLElement>('[data-gcn-so]').forEach((el) => {
        const qua = el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1
        el.classList.toggle('gcn-tran', qua)
        if (qua) tran.push(el.dataset.gcnSo ?? '')
      })
      setDs([...new Set(tran)])
    }
    kiem()
    void document.fonts?.ready.then(kiem)
    window.addEventListener('resize', kiem)
    return () => window.removeEventListener('resize', kiem)
  }, [])
  if (!ds.length) return null
  return (
    <p className="text-sm rounded-md bg-red-50 text-red-700 px-3 py-2 dark:bg-red-950 dark:text-red-200">
      {ds.length} GCN bị cắt chữ trên thẻ (viền đỏ bên dưới): {ds.join(', ')}. Không in các thẻ này cho tới khi rút gọn nội dung hoặc chỉnh mẫu.
    </p>
  )
}
