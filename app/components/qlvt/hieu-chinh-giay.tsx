'use client'

/**
 * VT-08a: nút hiệu chỉnh trên danh sách giấy QLVT (chỉ hiện với lãnh đạo Phòng QLVT) và thao tác trên trang Hiệu chỉnh.
 * Không import lib/qlvt/danh-sach|hieu-chinh (kéo node:crypto vào trình duyệt): danh mục nhãn do trang máy chủ truyền xuống.
 * Máy chủ kiểm lại mọi giá trị (kiemTraHcMoi / kiemThaoTac) và CSDL kiểm quyền bằng trigger 063.
 */
import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Layers, Loader2, PencilLine, Plus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

export type LuaChon = [string, string][]
export type CauHinhHc = {
  loaiDonVi: LuaChon
  khuVuc: LuaChon
  /** mã loại phù hiệu / lĩnh vực theo loại giấy */
  ma: Record<string, LuaChon>
  lyDoLoai: LuaChon
  truong: LuaChon
}
export type DongChon = {
  stt: number; soGiay: string | null; bienSo: string | null; tenDonVi: string | null; loaiDonVi: string; khuVuc: string
  ngayCap: string | null; ngayHetHan: string | null
}

async function gui(url: string, body: unknown): Promise<string | null> {
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const j = await r.json().catch(() => ({}))
    if (r.ok) return null
    return [j.error ?? `Lỗi ${r.status}`, ...(Array.isArray(j.loi) ? j.loi.slice(0, 5) : [])].join(' — ')
  } catch {
    return 'Không gửi được, kiểm tra mạng'
  }
}

function Khung({ tieuDe, dong, children }: { tieuDe: string; dong: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4" role="dialog" aria-modal="true" aria-label={tieuDe}>
      <div className="mt-8 w-full max-w-lg rounded-lg border bg-background p-4 shadow-lg">
        <div className="mb-3 flex items-center gap-2">
          <h2 className="font-semibold">{tieuDe}</h2>
          <button type="button" onClick={dong} className="ml-auto rounded p-1 hover:bg-muted" aria-label="Đóng"><X className="size-4" /></button>
        </div>
        {children}
      </div>
    </div>
  )
}

function O({ nhan, children }: { nhan: string; children: React.ReactNode }) {
  return <label className="flex flex-col gap-1 text-sm"><span className="text-xs text-muted-foreground">{nhan}</span>{children}</label>
}
function Chon({ giaTri, doi, lua, rong }: { giaTri: string; doi: (v: string) => void; lua: LuaChon; rong?: string }) {
  return (
    <select value={giaTri} onChange={(e) => doi(e.target.value)} className="h-9 rounded-md border bg-background px-2">
      {rong !== undefined && <option value="">{rong}</option>}
      {lua.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
    </select>
  )
}

const LY_DO_NHAP = 'Diễn giải lý do (bắt buộc, không ghi số CCCD)'

/** Nút "Hiệu chỉnh" trên một dòng giấy QLVT: Sửa thông tin / Loại khỏi thống kê / Ghi chú. */
export function NutHieuChinh({ lanId, loai, dong, cauHinh }: { lanId: string; loai: string; dong: DongChon; cauHinh: CauHinhHc }) {
  const router = useRouter()
  const [mo, setMo] = useState(false)
  const [kieu, setKieu] = useState<'SUA' | 'LOAI' | 'GHI_CHU'>('SUA')
  const goc = { tenDonVi: dong.tenDonVi ?? '', loaiDonVi: dong.loaiDonVi, khuVuc: dong.khuVuc, ngayCap: dong.ngayCap ?? '', ngayHetHan: dong.ngayHetHan ?? '' }
  const [gt, setGt] = useState(goc)
  const [lyDoMa, setLyDoMa] = useState(cauHinh.lyDoLoai[0]?.[0] ?? 'KHAC')
  const [banSao, setBanSao] = useState(false)
  const [lyDo, setLyDo] = useState('')
  const [canCu, setCanCu] = useState('')
  const [dang, setDang] = useState(false)
  const [loi, setLoi] = useState('')

  async function luu() {
    setLoi('')
    const body: Record<string, unknown> = { kieu, loai, lanId, stt: dong.stt, lyDo, canCu: canCu || null }
    if (kieu === 'SUA') {
      const moi: Record<string, string> = {}
      for (const [k, v] of Object.entries(gt)) if (v !== goc[k as keyof typeof goc] && v !== '') moi[k] = v
      if (!Object.keys(moi).length) { setLoi('Chưa đổi trường nào'); return }
      body.moi = moi
    }
    if (kieu === 'LOAI') { body.lyDoMa = lyDoMa; body.loaiBanSao = banSao }
    setDang(true)
    const l = await gui('/api/qlvt/hieu-chinh', body)
    setDang(false)
    if (l) { setLoi(l); return }
    setMo(false); router.refresh()
  }

  return (
    <>
      <button type="button" onClick={() => setMo(true)} className="inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-xs hover:bg-muted" title="Hiệu chỉnh giấy này">
        <PencilLine className="size-3" />Hiệu chỉnh
      </button>
      {mo && (
        <Khung tieuDe={`Hiệu chỉnh giấy ${dong.soGiay ?? ''} ${dong.bienSo ?? ''}`.trim()} dong={() => setMo(false)}>
          <div className="mb-3 flex gap-1.5 text-sm">
            {([['SUA', 'Sửa thông tin'], ['LOAI', 'Loại khỏi thống kê'], ['GHI_CHU', 'Ghi chú']] as const).map(([k, t]) => (
              <button key={k} type="button" onClick={() => setKieu(k)}
                className={`rounded-md border px-2 py-1 ${kieu === k ? 'border-emerald-600 bg-emerald-600 text-white' : 'hover:bg-muted'}`}>{t}</button>
            ))}
          </div>
          <div className="space-y-2">
            {kieu === 'SUA' && (
              <>
                <p className="text-xs text-muted-foreground">Số giấy, biển số, loại/lĩnh vực, mã số là thông tin nhận diện: không sửa ở đây (sai thì loại giấy này và bổ sung giấy đúng).</p>
                <O nhan="Tên đơn vị"><Input value={gt.tenDonVi} maxLength={300} onChange={(e) => setGt({ ...gt, tenDonVi: e.target.value })} /></O>
                <div className="grid grid-cols-2 gap-2">
                  <O nhan="Loại đơn vị"><Chon giaTri={gt.loaiDonVi} doi={(v) => setGt({ ...gt, loaiDonVi: v })} lua={cauHinh.loaiDonVi} /></O>
                  <O nhan="Khu vực"><Chon giaTri={gt.khuVuc} doi={(v) => setGt({ ...gt, khuVuc: v })} lua={cauHinh.khuVuc} /></O>
                  <O nhan="Ngày cấp"><Input type="date" value={gt.ngayCap} onChange={(e) => setGt({ ...gt, ngayCap: e.target.value })} /></O>
                  <O nhan="Ngày hết hạn"><Input type="date" value={gt.ngayHetHan} onChange={(e) => setGt({ ...gt, ngayHetHan: e.target.value })} /></O>
                </div>
              </>
            )}
            {kieu === 'LOAI' && (
              <>
                <O nhan="Lý do loại"><Chon giaTri={lyDoMa} doi={setLyDoMa} lua={cauHinh.lyDoLoai} /></O>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={banSao} onChange={(e) => setBanSao(e.target.checked)} />
                  Chỉ loại các bản sao y hệt của giấy này (giữ lại 1 dòng)
                </label>
                <p className="text-xs text-muted-foreground">Giấy bị loại không tính vào thống kê &quot;đã hiệu chỉnh&quot; nhưng vẫn xem được (lọc &quot;Đã loại khỏi thống kê&quot;); số QLVT gốc giữ nguyên.</p>
              </>
            )}
            <O nhan={kieu === 'GHI_CHU' ? 'Nội dung ghi chú (không ghi số CCCD)' : LY_DO_NHAP}>
              <textarea value={lyDo} maxLength={1000} rows={3} onChange={(e) => setLyDo(e.target.value)} className="rounded-md border bg-background px-2 py-1" />
            </O>
            <O nhan="Căn cứ (văn bản, sổ cấp… — không bắt buộc)"><Input value={canCu} maxLength={300} onChange={(e) => setCanCu(e.target.value)} /></O>
            {loi && <p className="text-xs text-destructive">{loi}</p>}
            <div className="flex justify-end gap-2 pt-1">
              <Button variant="outline" size="sm" onClick={() => setMo(false)}>Huỷ</Button>
              <Button size="sm" disabled={dang} onClick={luu}>{dang && <Loader2 className="animate-spin" />}Lưu hiệu chỉnh</Button>
            </div>
          </div>
        </Khung>
      )}
    </>
  )
}

/** Nút "Bổ sung giấy" (giấy QLVT thiếu): cần căn cứ; không có ô mã số thuế/CCCD. */
export function NutBoSung({ loai, tenLoai, cauHinh }: { loai: string; tenLoai: string; cauHinh: CauHinhHc }) {
  const router = useRouter()
  const [mo, setMo] = useState(false)
  const ma = cauHinh.ma[loai] ?? []
  const trong = { soGiay: '', bienSo: '', tenDonVi: '', loaiDonVi: cauHinh.loaiDonVi[0]?.[0] ?? '', khuVuc: cauHinh.khuVuc[0]?.[0] ?? '', maLoai: ma[0]?.[0] ?? '', ngayCap: '', ngayHetHan: '' }
  const [g, setG] = useState(trong)
  const [lyDo, setLyDo] = useState('')
  const [canCu, setCanCu] = useState('')
  const [dang, setDang] = useState(false)
  const [loi, setLoi] = useState('')
  const coBien = loai === 'PH' || loai === 'LV' || loai === 'QT'

  async function luu() {
    setLoi('')
    const giay: Record<string, string> = {}
    for (const [k, v] of Object.entries(g)) {
      if (v === '') continue
      if (k === 'bienSo' && !coBien) continue
      if (k === 'maLoai' && !ma.length) continue
      giay[k] = v
    }
    setDang(true)
    const l = await gui('/api/qlvt/hieu-chinh', { kieu: 'BO_SUNG', loai, lyDo, canCu, giay })
    setDang(false)
    if (l) { setLoi(l); return }
    setMo(false); setG(trong); setLyDo(''); setCanCu(''); router.refresh()
  }

  return (
    <>
      <Button type="button" variant="outline" size="sm" onClick={() => setMo(true)}><Plus />Bổ sung giấy</Button>
      {mo && (
        <Khung tieuDe={`Bổ sung ${tenLoai.toLowerCase()} mà QLVT thiếu`} dong={() => setMo(false)}>
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <O nhan="Số giấy"><Input value={g.soGiay} maxLength={100} onChange={(e) => setG({ ...g, soGiay: e.target.value })} /></O>
              {coBien && <O nhan={loai === 'QT' ? 'Biển số (nếu có)' : 'Biển số'}><Input value={g.bienSo} maxLength={100} onChange={(e) => setG({ ...g, bienSo: e.target.value })} /></O>}
              {ma.length > 0 && <O nhan={loai === 'PH' ? 'Loại phù hiệu' : 'Lĩnh vực'}><Chon giaTri={g.maLoai} doi={(v) => setG({ ...g, maLoai: v })} lua={ma} /></O>}
              <O nhan="Loại đơn vị"><Chon giaTri={g.loaiDonVi} doi={(v) => setG({ ...g, loaiDonVi: v })} lua={cauHinh.loaiDonVi} /></O>
              <O nhan="Khu vực"><Chon giaTri={g.khuVuc} doi={(v) => setG({ ...g, khuVuc: v })} lua={cauHinh.khuVuc} /></O>
              <O nhan="Ngày cấp"><Input type="date" value={g.ngayCap} onChange={(e) => setG({ ...g, ngayCap: e.target.value })} /></O>
              <O nhan="Ngày hết hạn"><Input type="date" value={g.ngayHetHan} onChange={(e) => setG({ ...g, ngayHetHan: e.target.value })} /></O>
            </div>
            <O nhan="Tên đơn vị"><Input value={g.tenDonVi} maxLength={300} onChange={(e) => setG({ ...g, tenDonVi: e.target.value })} /></O>
            <O nhan="Căn cứ (bắt buộc: số/ngày văn bản cấp, sổ cấp…)"><Input value={canCu} maxLength={300} onChange={(e) => setCanCu(e.target.value)} /></O>
            <O nhan={LY_DO_NHAP}>
              <textarea value={lyDo} maxLength={1000} rows={2} onChange={(e) => setLyDo(e.target.value)} className="rounded-md border bg-background px-2 py-1" />
            </O>
            <p className="text-xs text-muted-foreground">Không nhập mã số thuế / CCCD. Khi QLVT cập nhật giấy này, hệ thống báo &quot;đã khớp&quot; hoặc &quot;xung đột&quot;.</p>
            {loi && <p className="text-xs text-destructive">{loi}</p>}
            <div className="flex justify-end gap-2 pt-1">
              <Button variant="outline" size="sm" onClick={() => setMo(false)}>Huỷ</Button>
              <Button size="sm" disabled={dang} onClick={luu}>{dang && <Loader2 className="animate-spin" />}Lưu giấy bổ sung</Button>
            </div>
          </div>
        </Khung>
      )}
    </>
  )
}

/** Thao tác trên trang Hiệu chỉnh: giữ của tôi (khi xung đột), sửa lại (lý do; giá trị với kiểu Sửa), đóng (có lý do). */
export function ThaoTacHc({ id, phienBan, kieu, xungDot, truong, cauHinh }: {
  id: string; phienBan: number; kieu: string; xungDot: boolean
  truong: Record<string, string> | null; cauHinh: CauHinhHc
}) {
  const router = useRouter()
  const [mo, setMo] = useState<null | 'DONG' | 'SUA_LAI'>(null)
  const [lyDo, setLyDo] = useState('')
  const [gt, setGt] = useState<Record<string, string>>(truong ?? {})
  const [dang, setDang] = useState(false)
  const [loi, setLoi] = useState('')

  async function chay(body: Record<string, unknown>) {
    setDang(true); setLoi('')
    const l = await gui(`/api/qlvt/hieu-chinh/${id}`, { ...body, phienBan })
    setDang(false)
    if (l) { setLoi(l); return }
    setMo(null); router.refresh()
  }

  // Chỉ gửi trường ĐÃ ĐỔI: máy chủ vá từng trường; gửi lại trường không đổi sẽ không làm mất mốc xung đột.
  function guiSuaLai() {
    const moi: Record<string, string> = {}
    for (const [k, v] of Object.entries(gt)) if (v !== '' && v !== truong?.[k]) moi[k] = v
    if (!lyDo && !Object.keys(moi).length) { setLoi('Chưa đổi gì'); return }
    chay({ thaoTac: 'SUA_LAI', ...(lyDo ? { lyDo } : {}), ...(Object.keys(moi).length ? { moi } : {}) })
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap justify-end gap-1">
        {xungDot && <Button size="sm" variant="outline" disabled={dang} onClick={() => chay({ thaoTac: 'GIU_CUA_TOI' })} title="Giữ số đã sửa; ghi nhận giá trị QLVT hiện tại, chỉ báo lại khi QLVT đổi tiếp">Giữ của tôi</Button>}
        <Button size="sm" variant="outline" disabled={dang} onClick={() => { setGt(truong ?? {}); setLyDo(''); setLoi(''); setMo('SUA_LAI') }}>Sửa lại</Button>
        <Button size="sm" variant="outline" disabled={dang} onClick={() => { setLyDo(''); setLoi(''); setMo('DONG') }} title="Thôi áp hiệu chỉnh này (vẫn giữ trong lịch sử)">{xungDot ? 'Theo QLVT (đóng)' : 'Đóng'}</Button>
      </div>
      {loi && <p className="max-w-80 text-right text-xs text-destructive">{loi}</p>}
      {mo && (
        <Khung tieuDe={mo === 'DONG' ? 'Đóng hiệu chỉnh' : 'Sửa lại hiệu chỉnh'} dong={() => setMo(null)}>
          <div className="space-y-2">
            {mo === 'SUA_LAI' && kieu === 'SUA' && Object.keys(gt).map((k) => (
              <O key={k} nhan={cauHinh.truong.find(([f]) => f === k)?.[1] ?? k}>
                {k === 'loaiDonVi' ? <Chon giaTri={gt[k]} doi={(v) => setGt({ ...gt, [k]: v })} lua={cauHinh.loaiDonVi} />
                  : k === 'khuVuc' ? <Chon giaTri={gt[k]} doi={(v) => setGt({ ...gt, [k]: v })} lua={cauHinh.khuVuc} />
                  : <Input type={k.startsWith('ngay') ? 'date' : 'text'} value={gt[k]} onChange={(e) => setGt({ ...gt, [k]: e.target.value })} />}
              </O>
            ))}
            <O nhan={mo === 'DONG' ? 'Lý do đóng (bắt buộc)' : 'Diễn giải lý do mới (để trống = giữ lý do cũ)'}>
              <textarea value={lyDo} maxLength={1000} rows={2} onChange={(e) => setLyDo(e.target.value)} className="rounded-md border bg-background px-2 py-1" />
            </O>
            <div className="flex justify-end gap-2 pt-1">
              <Button variant="outline" size="sm" onClick={() => setMo(null)}>Huỷ</Button>
              <Button size="sm" disabled={dang} onClick={() => mo === 'DONG'
                ? chay({ thaoTac: 'DONG', lyDoDong: lyDo })
                : guiSuaLai()}>
                {dang && <Loader2 className="animate-spin" />}{mo === 'DONG' ? 'Đóng hiệu chỉnh' : 'Lưu'}
              </Button>
            </div>
          </div>
        </Khung>
      )}
    </div>
  )
}

type KqHangLoat = {
  soKhoa: number; dauVan: string; soGiay: number; boQuaMoHo: number; daLoai: number; conLai: number
  mau: { soGiay: string | null; bienSo: string | null; maLoai: string | null; tenDonVi: string | null; ngayHetHan: string | null; soDong: number }[]
}

/**
 * VT-08b: loại hàng loạt (giấy đã hết hạn trước một ngày mà QLVT còn ghi hiệu lực; bản sao trùng cùng khoá). Bắt buộc xem
 * trước (đếm + toàn bộ danh sách của lượt) rồi mới loại; mỗi lần tối đa 2.000 hiệu chỉnh, còn lại thì xem trước lại và loại tiếp.
 */
export function NutLoaiHangLoat({ lanId, loaiGiay, homNay, cauHinh }: { lanId: string; loaiGiay: LuaChon; homNay: string; cauHinh: CauHinhHc }) {
  const router = useRouter()
  const [mo, setMo] = useState(false)
  const [kieu, setKieu] = useState<'QUA_HAN' | 'BAN_SAO'>('QUA_HAN')
  const [loai, setLoai] = useState(loaiGiay[0]?.[0] ?? 'PH')
  const [ma, setMa] = useState('')
  const [hetHanTruoc, setHetHanTruoc] = useState(homNay)
  const [lyDo, setLyDo] = useState('')
  const [canCu, setCanCu] = useState('')
  const [dang, setDang] = useState(false)
  const [loi, setLoi] = useState('')
  const [xem, setXem] = useState<KqHangLoat | null>(null)
  const [xong, setXong] = useState('')
  const dsMa = cauHinh.ma[loai] ?? []
  // số lượt yêu cầu: đổi điều kiện hoặc gửi yêu cầu mới làm phản hồi đang chờ thành cũ → bỏ qua (Codex VT-08b vòng 2: phản hồi
  // xem trước đến muộn không được gắn vào điều kiện đã đổi)
  const luot = useRef(0)
  // đổi điều kiện → bỏ kết quả xem trước (phải xem lại)
  const doi = <T,>(f: (v: T) => void) => (v: T) => { f(v); luot.current++; setXem(null); setXong('') }

  async function goi(xemTruoc: boolean) {
    const toi = ++luot.current
    setLoi(''); setDang(true)
    try {
      const r = await fetch('/api/qlvt/hieu-chinh/hang-loat', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kieu, loai, ma: ma || null, lanId, hetHanTruoc: kieu === 'QUA_HAN' ? hetHanTruoc : null, lyDo, canCu,
          xemTruoc, dauVan: xemTruoc ? undefined : xem?.dauVan }),
      })
      const j = await r.json().catch(() => ({}))
      if (toi !== luot.current && xemTruoc) return
      if (!r.ok) { setLoi([j.error ?? `Lỗi ${r.status}`, ...(Array.isArray(j.loi) ? j.loi.slice(0, 5) : [])].join(' — ')); return }
      const kq = j as KqHangLoat
      if (xemTruoc) { setXem(kq); setXong('') }
      else {
        setXem(null)
        setXong(`Đã loại ${kq.daLoai.toLocaleString('vi-VN')} giấy.${kq.conLai > 0 ? ` Còn ${kq.conLai.toLocaleString('vi-VN')}: bấm "Xem trước" để loại tiếp.` : ''}`)
        router.refresh()
      }
    } catch {
      setLoi('Không gửi được, kiểm tra mạng')
    } finally {
      setDang(false)
    }
  }

  return (
    <>
      <Button type="button" variant="outline" size="sm" onClick={() => setMo(true)}><Layers />Loại hàng loạt</Button>
      {mo && (
        <Khung tieuDe="Loại hàng loạt khỏi thống kê" dong={() => setMo(false)}>
          <div className="space-y-2">
            {/* khoá điều kiện khi đang gửi: kết quả xem trước luôn ứng với điều kiện đang hiện */}
            <fieldset disabled={dang} className="space-y-2">
            <O nhan="Loại theo">
              <Chon giaTri={kieu} doi={doi((v: string) => setKieu(v as 'QUA_HAN' | 'BAN_SAO'))}
                lua={[['QUA_HAN', 'Giấy đã hết hạn (QLVT còn ghi hiệu lực)'], ['BAN_SAO', 'Bản sao trùng cùng giấy (giữ 1 dòng)']]} />
            </O>
            <div className="grid grid-cols-2 gap-2">
              <O nhan="Loại giấy"><Chon giaTri={loai} doi={doi((v: string) => { setLoai(v); setMa('') })} lua={loaiGiay} /></O>
              {dsMa.length > 0 && <O nhan={loai === 'PH' ? 'Loại phù hiệu' : 'Lĩnh vực'}><Chon giaTri={ma} doi={doi(setMa)} lua={dsMa} rong="Tất cả" /></O>}
              {kieu === 'QUA_HAN' && (
                <O nhan="Hết hạn trước ngày"><Input type="date" value={hetHanTruoc} max={homNay} onChange={(e) => doi(setHetHanTruoc)(e.target.value)} /></O>
              )}
            </div>
            <O nhan="Căn cứ (nếu có)"><Input value={canCu} maxLength={300} onChange={(e) => setCanCu(e.target.value)} /></O>
            <O nhan={`${LY_DO_NHAP} — ghi cho mọi giấy bị loại`}>
              <textarea value={lyDo} maxLength={1000} rows={2} onChange={(e) => setLyDo(e.target.value)} className="rounded-md border bg-background px-2 py-1" />
            </O>
            </fieldset>
            <p className="text-xs text-muted-foreground">
              Áp trên danh sách đang công bố (đã tính hiệu chỉnh hiện có). Bỏ qua giấy bổ sung tay, giấy đã có hiệu chỉnh loại, giấy
              thiếu thông tin nhận diện và khoá khớp nhiều giấy khác nhau. Mỗi giấy thành một hiệu chỉnh riêng, đóng được từng cái.
            </p>
            {xem && (
              <div className="rounded-md border bg-muted/40 p-2 text-sm">
                <p>
                  Sẽ tạo <b>{xem.soKhoa.toLocaleString('vi-VN')}</b> hiệu chỉnh, đưa <b>{xem.soGiay.toLocaleString('vi-VN')}</b> dòng giấy ra khỏi thống kê
                  {xem.soKhoa > 2000 && <> (lần này loại 2.000 đầu tiên)</>}.
                  {xem.boQuaMoHo > 0 && <> Bỏ qua {xem.boQuaMoHo.toLocaleString('vi-VN')} khoá khớp nhiều giấy khác nhau.</>}
                </p>
                {xem.mau.length > 0 && (
                  <div className="mt-2 max-h-64 overflow-y-auto">
                  <table className="w-full text-xs">
                    <thead><tr className="text-left text-muted-foreground"><th className="py-0.5 font-medium">Số giấy · biển số</th><th className="font-medium">Đơn vị</th><th className="font-medium">Hết hạn</th><th className="font-medium">Dòng</th></tr></thead>
                    <tbody>
                      {xem.mau.map((m, i) => (
                        <tr key={i} className="border-t align-top">
                          <td className="py-0.5">{m.soGiay ?? '(không số)'}{m.bienSo ? ` · ${m.bienSo}` : ''}</td>
                          <td>{m.tenDonVi}</td><td className="whitespace-nowrap">{m.ngayHetHan ?? '—'}</td><td>{m.soDong}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  </div>
                )}
                {xem.soKhoa > xem.mau.length && <p className="mt-1 text-xs text-muted-foreground">(danh sách {xem.mau.length.toLocaleString('vi-VN')} giấy của lượt này; phần còn lại xem ở lượt sau)</p>}
              </div>
            )}
            {xong && <p className="text-sm text-emerald-700">{xong}</p>}
            {loi && <p className="text-xs text-destructive">{loi}</p>}
            <div className="flex justify-end gap-2 pt-1">
              <Button variant="outline" size="sm" onClick={() => setMo(false)}>Đóng</Button>
              <Button variant="outline" size="sm" disabled={dang} onClick={() => goi(true)}>{dang && !xem && <Loader2 className="animate-spin" />}Xem trước</Button>
              <Button size="sm" disabled={dang || !xem || xem.soKhoa === 0} onClick={() => goi(false)}>
                {dang && xem && <Loader2 className="animate-spin" />}Loại {xem ? Math.min(xem.soKhoa, 2000).toLocaleString('vi-VN') : ''} giấy
              </Button>
            </div>
          </div>
        </Khung>
      )}
    </>
  )
}
