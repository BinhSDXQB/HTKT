'use client'

/**
 * VT-05 K2: nút "Lấy số từ QLVT". Gọi tiện ích trình duyệt (tools/qlvt-tien-ich) lập gói số TỔNG HỢP trong tab
 * qlvt.moc.gov.vn đã đăng nhập; nhận gói về trang này rồi gửi lên /api/qlvt/dong-bo/phien bằng phiên đăng nhập hiện tại.
 * Tiện ích chỉ nhận lệnh từ https://qlhtkt.htkt.com.vn (externally_connectable), nên truy cập qua IP sẽ không gọi được.
 * Kết quả gửi không rõ (mất mạng, 5xx) → giữ NGUYÊN gói để "Gửi lại gói vừa rồi" (cùng syncId: máy chủ không ghi hai lần).
 */
import { useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { DownloadCloud, Loader2, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { MA_TIEN_ICH_QLVT } from '@/lib/qlvt/tien-ich'

type PhanHoiTienIch = { ok: boolean; ma?: string; loi?: string; goiB64?: string; dsB64?: string; dsLoi?: string; phienBan?: string; js?: string } | null
type KetQua = { loai: 'ok' | 'canh-bao' | 'loi'; text: string; lanId?: string }
type PhanHoiMayChu = { lanDongBoId?: string; trangThai?: string; daGuiTruoc?: boolean; error?: string; loi?: string[]; ma?: string }
type PhanHoiDs = { so?: Record<string, number>; canhBao?: string[]; daGuiTruoc?: boolean; error?: string; loi?: string[]; ma?: string }
/** Gói danh sách chờ gửi (VT-07): gắn với syncId của gói số tổng hợp. */
type DsCho = { json: string; syncId: string }

/** Gửi lệnh tới tiện ích; null nếu không liên lạc được (chưa cài, không phải Chrome/Edge, sai địa chỉ, quá thời gian). */
function goiTienIch(lenh: 'PING' | 'LAP_GOI', choMs: number): Promise<PhanHoiTienIch> {
  return new Promise((res) => {
    const c = (globalThis as { chrome?: { runtime?: { sendMessage?: (...a: unknown[]) => void; lastError?: unknown } } }).chrome
    if (!c?.runtime?.sendMessage) { res(null); return }
    const hen = setTimeout(() => res(null), choMs)
    try {
      c.runtime.sendMessage(MA_TIEN_ICH_QLVT, { lenh }, (r: unknown) => {
        clearTimeout(hen)
        res(c.runtime?.lastError ? null : ((r as PhanHoiTienIch) ?? null))
      })
    } catch {
      clearTimeout(hen); res(null)
    }
  })
}

function giaiMa(b64: string): string {
  const bin = atob(b64)
  const u8 = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i)
  return new TextDecoder('utf-8', { fatal: true }).decode(u8)
}

const NHAN: Record<string, string> = { OK: 'đã được CÔNG BỐ', CHO_DUYET: 'đang CHỜ lãnh đạo phòng duyệt', BI_TU_CHOI: 'bị TỪ CHỐI' }

export function LayTuQlvt() {
  const router = useRouter()
  const khoa = useRef(false) // chặn bấm lặp trước khi state kịp cập nhật
  const [dang, setDang] = useState<string | null>(null)
  const [kq, setKq] = useState<KetQua | null>(null)
  const [goiCho, setGoiCho] = useState<{ json: string; syncId: string; ds: string | null } | null>(null)
  const [dsCho, setDsCho] = useState<DsCho | null>(null)
  const [kqDs, setKqDs] = useState<KetQua | null>(null)

  /**
   * VT-07: gửi danh sách giấy sau khi gói số tổng hợp đã được nhận (OK/CHO_DUYET). Kết quả không rõ → giữ để gửi lại;
   * gửi lại cùng nội dung thì máy chủ trả "đã gửi trước" (không ghi hai lần).
   */
  async function guiDs(d: DsCho): Promise<void> {
    setDang('Đang gửi danh sách giấy…')
    let r: Response
    try {
      r = await fetch('/api/qlvt/danh-sach/phien?syncId=' + encodeURIComponent(d.syncId), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: d.json })
    } catch {
      setDsCho(d)
      setKqDs({ loai: 'canh-bao', text: 'Mất kết nối khi gửi danh sách giấy: bấm "Gửi lại danh sách".' })
      return
    }
    const j = await r.json().catch(() => ({})) as PhanHoiDs
    if (r.ok && j.so) {
      setDsCho(null)
      const so = Object.entries(j.so).map(([k, n]) => `${k} ${n.toLocaleString('vi-VN')}`).join(', ')
      setKqDs({
        loai: j.canhBao?.length ? 'canh-bao' : 'ok',
        text: `Danh sách giấy đã nhận (${so}).${j.daGuiTruoc ? ' (Đã gửi trước đó.)' : ''}${j.canhBao?.length ? ` Có ${j.canhBao.length} cảnh báo (thiếu thông tin hoặc chênh lệch với bảng tổng hợp; xem đủ ở trang danh sách): ` + j.canhBao.slice(0, 2).join('; ') : ''}`,
      })
      router.refresh()
      return
    }
    if (r.status >= 500 || (r.status === 503 && j.ma === 'BAN')) {
      setDsCho(d)
      setKqDs({ loai: 'canh-bao', text: `${j.error ?? 'Máy chủ trả lỗi ' + r.status}. Bấm "Gửi lại danh sách" sau ít phút.` })
      return
    }
    setDsCho(null)
    const chiTiet = Array.isArray(j.loi) && j.loi.length ? ': ' + j.loi.slice(0, 3).join('; ') : ''
    setKqDs({ loai: 'loi', text: `Danh sách giấy bị từ chối — ${j.error ?? 'lỗi ' + r.status}${chiTiet}. Số tổng hợp không bị ảnh hưởng; bấm "Lấy số từ QLVT" lần nữa để lấy lại cả hai.` })
  }

  /** Gửi một gói đã lập; kết quả không chắc chắn thì giữ gói trong goiCho để gửi lại đúng gói đó. */
  async function gui(json: string, syncId: string, ds: string | null = null): Promise<void> {
    setDang('Đang gửi lên phần mềm Sở…')
    let r: Response
    try {
      r = await fetch('/api/qlvt/dong-bo/phien', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: json })
    } catch {
      setGoiCho({ json, syncId, ds })
      setKq({ loai: 'canh-bao', text: `Mất kết nối khi gửi: KHÔNG RÕ máy chủ đã nhận chưa. Bấm "Gửi lại gói vừa rồi" (máy chủ không ghi hai lần), hoặc xem Lịch sử đồng bộ (syncId ${syncId}).` })
      return
    }
    const j = await r.json().catch(() => ({})) as PhanHoiMayChu
    if (r.ok && j.trangThai) {
      setGoiCho(null)
      if (ds && (j.trangThai === 'OK' || j.trangThai === 'CHO_DUYET')) await guiDs({ json: ds, syncId })
      const lanId = j.lanDongBoId ? String(j.lanDongBoId) : undefined
      setKq({
        loai: j.trangThai === 'OK' ? 'ok' : 'canh-bao',
        text: `Lần đồng bộ #${lanId ?? '?'} ${NHAN[j.trangThai] ?? j.trangThai}.${j.daGuiTruoc ? ' (Gói này đã gửi trước đó; máy chủ không ghi lại.)' : ''}`,
        lanId,
      })
      router.refresh()
      return
    }
    if (r.status === 503 && j.ma === 'BAN') {
      // Ứng dụng báo bận TRƯỚC khi ghi: chắc chắn chưa ghi; có thể gửi lại đúng gói.
      setGoiCho({ json, syncId, ds })
      setKq({ loai: 'canh-bao', text: `${j.error ?? 'Máy chủ đang bận'}. Đợi ít phút rồi bấm "Gửi lại gói vừa rồi".` })
      return
    }
    if (r.status >= 500) {
      // 5xx có thể đến từ proxy sau khi ứng dụng đã ghi: không khẳng định "không đổi" (Codex K2 #3).
      setGoiCho({ json, syncId, ds })
      setKq({ loai: 'canh-bao', text: `Máy chủ trả lỗi ${r.status}: KHÔNG RÕ đã ghi chưa. Xem Lịch sử đồng bộ (syncId ${syncId}) hoặc bấm "Gửi lại gói vừa rồi".` })
      return
    }
    setGoiCho(null)
    const chiTiet = Array.isArray(j.loi) && j.loi.length ? ': ' + j.loi.slice(0, 3).join('; ') : ''
    setKq({ loai: 'loi', text: `${j.error ?? 'Lỗi ' + r.status}${chiTiet}. Máy chủ đã từ chối gói này; số đang công bố không đổi.` })
  }

  async function batDau(guiLai: boolean) {
    if (khoa.current) return
    khoa.current = true
    setKq(null)
    if (!guiLai) { setKqDs(null); setDsCho(null) }
    try {
      if (guiLai && goiCho) { await gui(goiCho.json, goiCho.syncId, goiCho.ds); return }
      setDang('Đang tìm tiện ích…')
      const ping = await goiTienIch('PING', 3000)
      if (!ping?.ok) {
        setKq({ loai: 'loi', text: 'Không liên lạc được tiện ích "QLVT - Lấy số tổng hợp cho phần mềm Sở". Kiểm tra: đã cài tiện ích chưa; đang dùng Chrome/Edge; trang mở bằng https://qlhtkt.htkt.com.vn (không phải địa chỉ IP). Hướng dẫn: tools/qlvt-tien-ich/HUONG_DAN.md.' })
        return
      }
      setDang('Đang lấy số và danh sách trên QLVT (chỉ đọc, 1–3 phút)…')
      const g = await goiTienIch('LAP_GOI', 300_000)
      if (!g) { setKq({ loai: 'loi', text: 'Tiện ích không trả lời trong 5 phút (chưa gửi gì lên phần mềm Sở). Thử lại.' }); return }
      if (!g.ok || !g.goiB64) {
        setKq({ loai: g.ma === 'CHUA_DANG_NHAP' ? 'canh-bao' : 'loi', text: (g.loi ?? 'Tiện ích báo lỗi') + ' (chưa gửi gì lên phần mềm Sở)' })
        return
      }
      let json: string
      try {
        json = giaiMa(g.goiB64)
      } catch {
        setKq({ loai: 'loi', text: 'Gói tiện ích trả về không giải mã được (chưa gửi gì lên phần mềm Sở).' })
        return
      }
      const syncId = /"syncId":"([0-9a-f-]{36})"/.exec(json)?.[1] ?? ''
      // VT-07: tiện ích 1.2.0 trả thêm danh sách giấy; bản cũ hoặc lập danh sách lỗi thì chỉ gửi số tổng hợp.
      let ds: string | null = null
      if (g.dsB64) {
        try { ds = giaiMa(g.dsB64) } catch { setKqDs({ loai: 'loi', text: 'Danh sách giấy tiện ích trả về không giải mã được; chỉ gửi số tổng hợp.' }) }
      } else if (g.dsLoi) {
        setKqDs({ loai: 'canh-bao', text: `Không lập được danh sách giấy (${g.dsLoi}); chỉ gửi số tổng hợp. Bấm lại sau ít phút.` })
      } else {
        setKqDs({ loai: 'canh-bao', text: 'Tiện ích bản cũ: chỉ gửi số tổng hợp, chưa có danh sách từng giấy. Cài tiện ích bản 1.2.0 (TienIch_QLVT_HTKT_v3.zip).' })
      }
      await gui(json, syncId, ds)
    } finally {
      setDang(null)
      khoa.current = false
    }
  }

  const mau = kq?.loai === 'ok' ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
    : kq?.loai === 'canh-bao' ? 'border-amber-300 bg-amber-50 text-amber-800' : 'border-red-300 bg-red-50 text-red-800'
  return (
    <div className="flex flex-col items-end gap-1.5">
      <div className="flex gap-1.5">
        {dsCho && !goiCho && (
          <Button size="sm" variant="outline" onClick={async () => {
            if (khoa.current) return
            khoa.current = true
            try { await guiDs(dsCho) } finally { setDang(null); khoa.current = false }
          }} disabled={dang !== null}>
            <RotateCcw />Gửi lại danh sách
          </Button>
        )}
        {goiCho && (
          <Button size="sm" variant="outline" onClick={() => batDau(true)} disabled={dang !== null}>
            <RotateCcw />Gửi lại gói vừa rồi
          </Button>
        )}
        <Button size="sm" onClick={() => batDau(false)} disabled={dang !== null}>
          {dang ? <Loader2 className="animate-spin" /> : <DownloadCloud />}{dang ?? 'Lấy số từ QLVT'}
        </Button>
      </div>
      {kqDs && (
        <p className={`max-w-md rounded-md border px-2 py-1 text-xs ${kqDs.loai === 'ok' ? 'border-emerald-300 bg-emerald-50 text-emerald-800' : kqDs.loai === 'canh-bao' ? 'border-amber-300 bg-amber-50 text-amber-800' : 'border-red-300 bg-red-50 text-red-800'}`}>
          {kqDs.text}
        </p>
      )}
      {kq && (
        <p className={`max-w-md rounded-md border px-2 py-1 text-xs ${mau}`}>
          {kq.text}{' '}
          {kq.lanId && <Link className="underline" href={`/dashboard/phong-ql-vt/so-lieu-qlvt/lich-su/${kq.lanId}`}>Xem chi tiết</Link>}
        </p>
      )}
    </div>
  )
}
