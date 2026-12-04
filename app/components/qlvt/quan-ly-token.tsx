'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { KeyRound, Loader2, Copy, Ban } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

/** Cấp token cho cán bộ Phòng QLVT. Token chỉ hiện MỘT LẦN ngay sau khi cấp; đóng là mất, phải cấp lại. */
export function CapToken({ canBo }: { canBo: { id: string; name: string }[] }) {
  const router = useRouter()
  const [userId, setUserId] = useState(canBo[0]?.id ?? '')
  const [thietBi, setThietBi] = useState('')
  const [soNgay, setSoNgay] = useState(90)
  const [dang, setDang] = useState(false)
  const [loi, setLoi] = useState('')
  const [moi, setMoi] = useState<{ token: string; hetHan: string } | null>(null)
  const [daChep, setDaChep] = useState(false)

  async function cap() {
    setDang(true); setLoi(''); setMoi(null); setDaChep(false)
    try {
      const r = await fetch('/api/qlvt/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, thietBi, soNgay }),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { setLoi(j.error ?? `Lỗi ${r.status}`); return }
      setMoi({ token: j.token, hetHan: j.hetHan })
      setThietBi('')
      router.refresh()
    } catch {
      setLoi('Không gửi được, kiểm tra mạng')
    } finally {
      setDang(false)
    }
  }

  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-[1fr_1fr_8rem_auto] sm:items-end">
        <label className="text-sm">Cán bộ
          <select className="mt-1 h-8 w-full rounded-md border bg-background px-2" value={userId} onChange={(e) => setUserId(e.target.value)}>
            {canBo.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label className="text-sm">Tên máy
          <Input className="mt-1" value={thietBi} maxLength={100} onChange={(e) => setThietBi(e.target.value)} placeholder="Ví dụ: Máy bàn phòng QLVT 1" />
        </label>
        <label className="text-sm">Số ngày (≤ 180)
          <Input className="mt-1" type="number" min={1} max={180} value={soNgay} onChange={(e) => setSoNgay(Number(e.target.value))} />
        </label>
        <Button disabled={dang || !userId || !thietBi.trim()} onClick={cap}>
          {dang ? <Loader2 className="animate-spin" /> : <KeyRound />}Cấp token
        </Button>
      </div>
      {loi && <p className="text-sm text-destructive">{loi}</p>}
      {moi && (
        <div className="space-y-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          <p><b>Chỉ hiện một lần.</b> Nhập token vào chức năng Đồng bộ của Excel QLVT trên đúng máy đã ghi.
            Không gửi qua Zalo, email, không lưu vào tệp; lộ thì thu hồi ngay. Hết hạn: {new Date(moi.hetHan).toLocaleString('vi-VN', { hour12: false })}.</p>
          <div className="flex gap-2">
            <code className="flex-1 break-all rounded bg-white px-2 py-1">{moi.token}</code>
            <Button size="sm" variant="outline" onClick={async () => { await navigator.clipboard.writeText(moi.token); setDaChep(true) }}>
              <Copy />{daChep ? 'Đã chép' : 'Chép'}
            </Button>
          </div>
          <Button size="sm" variant="ghost" onClick={() => setMoi(null)}>Đã chép xong, ẩn token</Button>
        </div>
      )}
    </div>
  )
}

/** Thu hồi một token (phải ghi lý do). */
export function ThuHoiToken({ id }: { id: string }) {
  const router = useRouter()
  const [mo, setMo] = useState(false)
  const [lyDo, setLyDo] = useState('')
  const [dang, setDang] = useState(false)
  const [loi, setLoi] = useState('')

  async function thuHoi() {
    if (!lyDo.trim()) { setLoi('Ghi lý do'); return }
    setDang(true); setLoi('')
    try {
      const r = await fetch(`/api/qlvt/token/${encodeURIComponent(id)}/thu-hoi`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lyDo }),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { setLoi(j.error ?? `Lỗi ${r.status}`); return }
      router.refresh()
    } catch {
      setLoi('Không gửi được, kiểm tra mạng')
    } finally {
      setDang(false)
    }
  }

  if (!mo) return <Button size="xs" variant="destructive" onClick={() => setMo(true)}><Ban />Thu hồi</Button>
  return (
    <div className="flex flex-col gap-1">
      <div className="flex gap-1">
        <Input className="h-7" value={lyDo} maxLength={300} onChange={(e) => setLyDo(e.target.value)} placeholder="Lý do thu hồi" />
        <Button size="sm" variant="destructive" disabled={dang} onClick={thuHoi}>{dang ? <Loader2 className="animate-spin" /> : 'Xác nhận'}</Button>
        <Button size="sm" variant="ghost" onClick={() => setMo(false)}>Huỷ</Button>
      </div>
      {loi && <p className="text-xs text-destructive">{loi}</p>}
    </div>
  )
}
