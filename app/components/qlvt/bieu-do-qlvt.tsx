/**
 * VT-07: biểu đồ đơn giản cho dashboard Số liệu QLVT — vẽ bằng HTML/CSS phía máy chủ (không JS phía trình duyệt, không thư
 * viện biểu đồ). Số luôn hiện kèm thanh, nên đọc được cả khi in hoặc màu nhạt.
 */
import Link from 'next/link'

const so = (n: number) => n.toLocaleString('vi-VN')

export type MucCot = { ten: string; n: number; href?: string }

/** Thanh ngang: mỗi mục một dòng, độ dài theo giá trị lớn nhất; phần trăm theo tổng các mục. */
export function CotNgang({ muc, mau = 'bg-emerald-500', anSo0 = true }: { muc: MucCot[]; mau?: string; anSo0?: boolean }) {
  const ds = anSo0 ? muc.filter((m) => m.n > 0) : muc
  const max = Math.max(1, ...ds.map((m) => m.n))
  const tong = ds.reduce((a, m) => a + m.n, 0)
  if (!ds.length) return <p className="text-sm text-muted-foreground">Không có số</p>
  return (
    <ul className="space-y-1.5 text-sm">
      {ds.map((m) => {
        const ten = m.href ? <Link href={m.href} className="hover:underline">{m.ten}</Link> : m.ten
        return (
          <li key={m.ten} className="grid grid-cols-[minmax(0,10rem)_1fr_auto] items-center gap-2">
            <span className="truncate" title={m.ten}>{ten}</span>
            <span className="h-3 rounded-sm bg-muted">
              <span className={`block h-3 rounded-sm ${mau}`} style={{ width: `${Math.max(1, (m.n / max) * 100)}%` }} />
            </span>
            <span className="w-24 text-right tabular-nums">
              {so(m.n)} <span className="text-xs text-muted-foreground">{tong ? Math.round((m.n / tong) * 100) : 0}%</span>
            </span>
          </li>
        )
      })}
    </ul>
  )
}

/** Cột theo tháng cho một chuỗi (12 tháng): cột cao theo giá trị lớn nhất của chuỗi, số in trên cột. */
export function CotThang({ ten, thang, so: chuoi, mau = 'bg-sky-500' }: { ten: string; thang: string[]; so: number[]; mau?: string }) {
  const max = Math.max(1, ...chuoi)
  const tong = chuoi.reduce((a, b) => a + b, 0)
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between text-sm">
        <span className="font-medium">{ten}</span>
        <span className="text-xs text-muted-foreground">cộng 12 tháng: <b className="tabular-nums">{so(tong)}</b></span>
      </div>
      <div className="grid grid-cols-12 items-end gap-1" style={{ height: '6.5rem' }}>
        {chuoi.map((n, i) => (
          <div key={thang[i]} className="flex h-full flex-col items-center justify-end gap-0.5" title={`${thang[i]}: ${so(n)}`}>
            <span className="text-[10px] tabular-nums leading-none text-muted-foreground">{n ? so(n) : ''}</span>
            <span className={`w-full rounded-t-sm ${n ? mau : 'bg-muted'}`} style={{ height: `${n ? Math.max(3, (n / max) * 80) : 2}%` }} />
          </div>
        ))}
      </div>
      <div className="mt-0.5 grid grid-cols-12 gap-1 text-center text-[10px] text-muted-foreground">
        {thang.map((t) => <span key={t}>{t.slice(5, 7)}/{t.slice(2, 4)}</span>)}
      </div>
    </div>
  )
}
