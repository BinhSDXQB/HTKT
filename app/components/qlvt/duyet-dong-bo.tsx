'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, X, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

/**
 * Duyệt (công bố) hoặc từ chối một lần đồng bộ QLVT đang chờ duyệt. Ghi chú căn cứ là bắt buộc.
 * `chiTuChoi`: lý do không còn công bố được (VT-12 B2: danh sách đã dọn) → ẩn nút duyệt, hiện lý do.
 */
export function DuyetDongBo({ lanId, chiTuChoi }: { lanId: string; chiTuChoi?: string }) {
  const router = useRouter()
  const [ghiChu, setGhiChu] = useState('')
  const [dang, setDang] = useState<'OK' | 'BI_TU_CHOI' | null>(null)
  const [loi, setLoi] = useState('')

  async function gui(quyetDinh: 'OK' | 'BI_TU_CHOI') {
    if (!ghiChu.trim()) { setLoi('Ghi chú căn cứ (ví dụ: đã đối chiếu trang QLVT ngày …)'); return }
    setDang(quyetDinh); setLoi('')
    try {
      const r = await fetch(`/api/qlvt/dong-bo/${lanId}/duyet`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quyetDinh, ghiChu }),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { setLoi(j.error ?? `Lỗi ${r.status}`); return }
      router.refresh()
    } catch {
      setLoi('Không gửi được, kiểm tra mạng')
    } finally {
      setDang(null)
    }
  }

  return (
    <div className="flex min-w-64 flex-col gap-1.5">
      <Input value={ghiChu} maxLength={300} onChange={(e) => setGhiChu(e.target.value)} placeholder="Ghi chú căn cứ duyệt" />
      {chiTuChoi && <p className="text-xs text-amber-700">{chiTuChoi}</p>}
      <div className="flex gap-1.5">
        {!chiTuChoi && (
          <Button size="sm" disabled={dang !== null} onClick={() => gui('OK')}>
            {dang === 'OK' ? <Loader2 className="animate-spin" /> : <Check />}Duyệt công bố
          </Button>
        )}
        <Button size="sm" variant="destructive" disabled={dang !== null} onClick={() => gui('BI_TU_CHOI')}>
          {dang === 'BI_TU_CHOI' ? <Loader2 className="animate-spin" /> : <X />}Từ chối
        </Button>
      </div>
      {loi && <p className="text-xs text-destructive">{loi}</p>}
    </div>
  )
}
