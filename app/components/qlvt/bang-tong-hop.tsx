'use client'

/**
 * VT-08b: thao tác trên bảng tổng hợp QLVT (chỉ hiện với lãnh đạo Phòng QLVT): tạo bảng, sửa ô, thêm/sửa/ẩn/đổi thứ tự dòng,
 * sửa tiêu đề, tính lại, chốt, xoá mềm, tạo bản sửa, lập kỳ mới. Không import lib/qlvt/* (kéo node:crypto vào trình duyệt):
 * danh mục nhãn do trang máy chủ truyền xuống. Máy chủ kiểm lại mọi giá trị, CSDL kiểm quyền bằng trigger 064.
 */
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowDown, ArrowUp, Eye, EyeOff, Loader2, PencilLine, Plus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

type LuaChon = [string, string][]
export type CauHinhBang = { loai: LuaChon; hang: Record<string, LuaChon>; cot: LuaChon; cotMacDinh: string[] }

async function gui(url: string, body: unknown): Promise<{ loi: string | null; j: Record<string, unknown> }> {
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const j = await r.json().catch(() => ({}))
    if (r.ok) return { loi: null, j }
    return { loi: [j.error ?? `Lỗi ${r.status}`, ...(Array.isArray(j.loi) ? j.loi.slice(0, 5) : [])].join(' — '), j }
  } catch {
    return { loi: 'Không gửi được, kiểm tra mạng', j: {} }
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
function Loi({ loi }: { loi: string }) {
  return loi ? <p className="text-sm text-destructive">{loi}</p> : null
}

/** Hộp thoại chung: nút mở + form + gửi một thao tác (POST url) rồi làm mới trang (hoặc chuyển trang theo `sau`). */
function useGui(url: string, sau?: (j: Record<string, unknown>) => string | null) {
  const router = useRouter()
  const [dang, setDang] = useState(false)
  const [loi, setLoi] = useState('')
  const chay = async (body: unknown, xong: () => void) => {
    setLoi(''); setDang(true)
    const r = await gui(url, body)
    setDang(false)
    if (r.loi) { setLoi(r.loi); return }
    xong()
    const toi = sau?.(r.j)
    if (toi) router.push(toi)
    else router.refresh()
  }
  return { dang, loi, setLoi, chay }
}

const GOC = '/dashboard/phong-ql-vt/so-lieu-qlvt/bang-tong-hop'

/** Tạo bảng mới: tên, kỳ, loại giấy, chiều hàng, chỉ tiêu cột. */
export function TaoBang({ cauHinh, kyGoiY }: { cauHinh: CauHinhBang; kyGoiY: { tu: string; den: string } }) {
  const [mo, setMo] = useState(false)
  const [ten, setTen] = useState('')
  const [kyTu, setKyTu] = useState(kyGoiY.tu)
  const [kyDen, setKyDen] = useState(kyGoiY.den)
  const [loai, setLoai] = useState(cauHinh.loai[0][0])
  const [hang, setHang] = useState(cauHinh.hang[cauHinh.loai[0][0]][0][0])
  const [cot, setCot] = useState<string[]>(cauHinh.cotMacDinh)
  const g = useGui('/api/qlvt/bang-tong-hop', (j) => (j.id ? `${GOC}/${j.id}` : null))
  const doiLoai = (l: string) => { setLoai(l); if (!cauHinh.hang[l].some(([v]) => v === hang)) setHang(cauHinh.hang[l][0][0]) }
  return (
    <>
      <Button size="sm" onClick={() => setMo(true)}><Plus className="mr-1 size-4" />Lập bảng mới</Button>
      {mo && (
        <Khung tieuDe="Lập bảng tổng hợp" dong={() => setMo(false)}>
          <div className="space-y-2">
            <O nhan="Tên bảng"><Input value={ten} maxLength={200} onChange={(e) => setTen(e.target.value)} placeholder="Ví dụ: Phù hiệu theo loại — tháng 11/2026" /></O>
            <div className="grid grid-cols-2 gap-2">
              <O nhan="Kỳ từ ngày"><Input type="date" value={kyTu} onChange={(e) => setKyTu(e.target.value)} /></O>
              <O nhan="Đến ngày"><Input type="date" value={kyDen} onChange={(e) => setKyDen(e.target.value)} /></O>
              <O nhan="Loại giấy">
                <select value={loai} onChange={(e) => doiLoai(e.target.value)} className="h-9 rounded-md border bg-background px-2">
                  {cauHinh.loai.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                </select>
              </O>
              <O nhan="Dòng theo">
                <select value={hang} onChange={(e) => setHang(e.target.value)} className="h-9 rounded-md border bg-background px-2">
                  {cauHinh.hang[loai].map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                </select>
              </O>
            </div>
            <fieldset className="text-sm">
              <legend className="mb-1 text-xs text-muted-foreground">Chỉ tiêu (cột)</legend>
              <div className="grid grid-cols-2 gap-1">
                {cauHinh.cot.map(([v, t]) => (
                  <label key={v} className="flex items-center gap-1.5">
                    <input type="checkbox" checked={cot.includes(v)} onChange={(e) => setCot(e.target.checked ? [...cot, v] : cot.filter((x) => x !== v))} />{t}
                  </label>
                ))}
              </div>
            </fieldset>
            <p className="text-xs text-muted-foreground">Số tính từ danh sách giấy ĐÃ HIỆU CHỈNH của lần đồng bộ đang công bố; ngày mốc = ngày cuối kỳ (không quá ngày lấy danh sách).</p>
            <Loi loi={g.loi} />
            <Button disabled={g.dang} onClick={() => g.chay({ ten, kyTu, kyDen, mau: { loai, hang, cot } }, () => setMo(false))}>
              {g.dang && <Loader2 className="mr-1 size-4 animate-spin" />}Lập bảng
            </Button>
          </div>
        </Khung>
      )}
    </>
  )
}

/** Sửa một ô: số mới + lý do (ô số tính); bỏ số sửa tay; dòng tự nhập: nhập số. */
export function SuaO({ bangId, phienBan, hangId, cot, tenCot, nhanHang, giaTri, tinh, suaTay, tuNhap, lyDo }: {
  bangId: string; phienBan: number; hangId: string; cot: string; tenCot: string; nhanHang: string
  giaTri: number | null; tinh: number | null; suaTay: boolean; tuNhap: boolean; lyDo: string | null
}) {
  const [mo, setMo] = useState(false)
  const [v, setV] = useState('')
  const [ld, setLd] = useState('')
  // phiên bản LÚC MỞ hộp thoại: trang làm mới khi hộp thoại đang mở (props đổi) thì lưu sẽ báo xung đột thay vì ghi đè
  const [pb, setPb] = useState(phienBan)
  const g = useGui(`/api/qlvt/bang-tong-hop/${bangId}`)
  const moHop = () => { setV(giaTri === null ? '' : String(giaTri)); setLd(lyDo ?? ''); setPb(phienBan); g.setLoi(''); setMo(true) }
  const luu = (boSua: boolean) => {
    const so = v.replace(/[.\s]/g, '')
    if (!boSua && so !== '' && !/^\d{1,10}$/.test(so)) { g.setLoi('Nhập số nguyên không âm'); return }
    g.chay({ phienBan: pb, thaoTac: 'SUA_O', hangId, cot, giaTri: boSua || so === '' ? null : Number(so), lyDo: boSua ? null : ld || null }, () => setMo(false))
  }
  return (
    <>
      <button type="button" onClick={moHop} className="rounded p-0.5 text-muted-foreground opacity-60 hover:bg-muted hover:opacity-100" title={`Sửa ô ${tenCot}`} aria-label={`Sửa ô ${tenCot} của dòng ${nhanHang}`}>
        <PencilLine className="size-3" />
      </button>
      {mo && (
        <Khung tieuDe={`${nhanHang} — ${tenCot}`} dong={() => setMo(false)}>
          <div className="space-y-2">
            {!tuNhap && <p className="text-sm">Số hệ thống tính: <b>{tinh === null ? '—' : tinh.toLocaleString('vi-VN')}</b></p>}
            <O nhan={tuNhap ? 'Số liệu (để trống = không có)' : 'Số sửa tay'}><Input inputMode="numeric" value={v} onChange={(e) => setV(e.target.value)} /></O>
            <O nhan={tuNhap ? 'Ghi chú (không bắt buộc)' : 'Lý do sửa (bắt buộc, không ghi số CCCD)'}><Input value={ld} maxLength={500} onChange={(e) => setLd(e.target.value)} /></O>
            <Loi loi={g.loi} />
            <div className="flex gap-2">
              <Button disabled={g.dang} onClick={() => luu(false)}>{g.dang && <Loader2 className="mr-1 size-4 animate-spin" />}Lưu</Button>
              {suaTay && !tuNhap && <Button variant="outline" disabled={g.dang} onClick={() => luu(true)}>Bỏ số sửa, dùng số tính</Button>}
            </div>
          </div>
        </Khung>
      )}
    </>
  )
}

/** Nút thao tác dòng: lên, xuống, ẩn/hiện, đổi tên (dòng tự nhập: cả nguồn). */
export function ThaoTacDong({ bangId, phienBan, hangId, an, laTong, tuNhap, nhan, nguon }: {
  bangId: string; phienBan: number; hangId: string; an: boolean; laTong: boolean; tuNhap: boolean; nhan: string; nguon: string | null
}) {
  const [mo, setMo] = useState(false)
  const [n, setN] = useState('')
  const [ng, setNg] = useState('')
  const [pb, setPb] = useState(phienBan)
  const g = useGui(`/api/qlvt/bang-tong-hop/${bangId}`)
  const moHop = () => { setN(nhan); setNg(nguon ?? ''); setPb(phienBan); g.setLoi(''); setMo(true) }
  const nut = 'rounded p-0.5 text-muted-foreground hover:bg-muted disabled:opacity-40'
  return (
    <span className="inline-flex items-center gap-0.5">
      {!laTong && <>
        <button type="button" className={nut} disabled={g.dang} title="Lên" aria-label="Chuyển dòng lên" onClick={() => g.chay({ phienBan, thaoTac: 'DOI_THU_TU', hangId, huong: 'LEN' }, () => {})}><ArrowUp className="size-3" /></button>
        <button type="button" className={nut} disabled={g.dang} title="Xuống" aria-label="Chuyển dòng xuống" onClick={() => g.chay({ phienBan, thaoTac: 'DOI_THU_TU', hangId, huong: 'XUONG' }, () => {})}><ArrowDown className="size-3" /></button>
        <button type="button" className={nut} disabled={g.dang} title={an ? 'Hiện dòng' : 'Ẩn dòng (không in, không cộng tổng)'} aria-label={an ? 'Hiện dòng' : 'Ẩn dòng'}
          onClick={() => g.chay({ phienBan, thaoTac: 'AN_HANG', hangId, an: !an }, () => {})}>{an ? <Eye className="size-3" /> : <EyeOff className="size-3" />}</button>
      </>}
      <button type="button" className={nut} title="Đổi tên dòng" aria-label="Đổi tên dòng" onClick={moHop}><PencilLine className="size-3" /></button>
      {g.loi && !mo && <span className="text-xs text-destructive">{g.loi}</span>}
      {mo && (
        <Khung tieuDe="Sửa dòng" dong={() => setMo(false)}>
          <div className="space-y-2">
            <O nhan="Tên dòng"><Input value={n} maxLength={200} onChange={(e) => setN(e.target.value)} /></O>
            {tuNhap && <O nhan="Nguồn số liệu"><Input value={ng} maxLength={500} onChange={(e) => setNg(e.target.value)} /></O>}
            <Loi loi={g.loi} />
            <Button disabled={g.dang} onClick={() => g.chay({ phienBan: pb, thaoTac: 'SUA_HANG', hangId, nhan: n, ...(tuNhap ? { nguon: ng } : {}) }, () => setMo(false))}>Lưu</Button>
          </div>
        </Khung>
      )}
    </span>
  )
}

/** Thêm dòng tự nhập (số ngoài QLVT): tên + nguồn số liệu bắt buộc. */
export function ThemDong({ bangId, phienBan }: { bangId: string; phienBan: number }) {
  const [mo, setMo] = useState(false)
  const [nhan, setNhan] = useState('')
  const [nguon, setNguon] = useState('')
  const g = useGui(`/api/qlvt/bang-tong-hop/${bangId}`)
  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setMo(true)}><Plus className="mr-1 size-4" />Thêm dòng tự nhập</Button>
      {mo && (
        <Khung tieuDe="Thêm dòng tự nhập" dong={() => setMo(false)}>
          <div className="space-y-2">
            <O nhan="Tên dòng"><Input value={nhan} maxLength={200} onChange={(e) => setNhan(e.target.value)} placeholder="Ví dụ: Xe buýt do UBND xã báo" /></O>
            <O nhan="Nguồn số liệu (bắt buộc)"><Input value={nguon} maxLength={500} onChange={(e) => setNguon(e.target.value)} placeholder="Ví dụ: Công văn số …/UBND ngày …" /></O>
            <p className="text-xs text-muted-foreground">Dòng tự nhập cộng vào cột cộng dồn của dòng tổng; không cộng vào số đơn vị (đếm không trùng).</p>
            <Loi loi={g.loi} />
            <Button disabled={g.dang} onClick={() => g.chay({ phienBan, thaoTac: 'THEM_HANG', nhan, nguon }, () => setMo(false))}>Thêm</Button>
          </div>
        </Khung>
      )}
    </>
  )
}

/** Sửa tên, kỳ, ghi chú (đổi kỳ thì tính lại luôn). */
export function SuaTieuDe({ bangId, phienBan, ten, kyTu, kyDen, ghiChu }: { bangId: string; phienBan: number; ten: string; kyTu: string; kyDen: string; ghiChu: string | null }) {
  const [mo, setMo] = useState(false)
  const [t, setT] = useState(ten), [tu, setTu] = useState(kyTu), [den, setDen] = useState(kyDen), [gc, setGc] = useState(ghiChu ?? '')
  const [pb, setPb] = useState(phienBan)
  const g = useGui(`/api/qlvt/bang-tong-hop/${bangId}`)
  const moHop = () => { setT(ten); setTu(kyTu); setDen(kyDen); setGc(ghiChu ?? ''); setPb(phienBan); g.setLoi(''); setMo(true) }
  const luu = () => {
    const b: Record<string, unknown> = { phienBan: pb, thaoTac: 'SUA_TIEU_DE' }
    if (t !== ten) b.ten = t
    if (tu !== kyTu || den !== kyDen) { b.kyTu = tu; b.kyDen = den }
    if (gc !== (ghiChu ?? '')) b.ghiChu = gc || null
    g.chay(b, () => setMo(false))
  }
  return (
    <>
      <Button size="sm" variant="outline" onClick={moHop}><PencilLine className="mr-1 size-4" />Sửa tên, kỳ</Button>
      {mo && (
        <Khung tieuDe="Sửa tên, kỳ, ghi chú" dong={() => setMo(false)}>
          <div className="space-y-2">
            <O nhan="Tên bảng"><Input value={t} maxLength={200} onChange={(e) => setT(e.target.value)} /></O>
            <div className="grid grid-cols-2 gap-2">
              <O nhan="Kỳ từ ngày"><Input type="date" value={tu} onChange={(e) => setTu(e.target.value)} /></O>
              <O nhan="Đến ngày"><Input type="date" value={den} onChange={(e) => setDen(e.target.value)} /></O>
            </div>
            <O nhan="Ghi chú"><Input value={gc} maxLength={2000} onChange={(e) => setGc(e.target.value)} /></O>
            <p className="text-xs text-muted-foreground">Đổi kỳ: hệ thống tính lại số theo kỳ mới (số sửa tay giữ nguyên, ô có số tính đổi sẽ báo xung đột).</p>
            <Loi loi={g.loi} />
            <Button disabled={g.dang} onClick={luu}>Lưu</Button>
          </div>
        </Khung>
      )}
    </>
  )
}

/** Nút một bước có xác nhận (Tính lại, Chốt) hoặc có lý do (Xoá). */
export function NutBang({ bangId, phienBan, thaoTac, nhan, xacNhan, canLyDo, bienThe = 'outline' }: {
  bangId: string; phienBan: number; thaoTac: 'TINH_LAI' | 'CHOT' | 'XOA'; nhan: string; xacNhan: string; canLyDo?: boolean
  bienThe?: 'outline' | 'default' | 'destructive'
}) {
  const [mo, setMo] = useState(false)
  const [lyDo, setLyDo] = useState('')
  // chốt/xoá đúng phiên bản đang xem lúc mở hộp thoại (bảng đổi trong lúc đó → 409, không chốt bản chưa xem)
  const [pb, setPb] = useState(phienBan)
  const g = useGui(`/api/qlvt/bang-tong-hop/${bangId}`, thaoTac === 'XOA' ? () => GOC : undefined)
  return (
    <>
      <Button size="sm" variant={bienThe} onClick={() => { setPb(phienBan); g.setLoi(''); setMo(true) }}>{nhan}</Button>
      {mo && (
        <Khung tieuDe={nhan} dong={() => setMo(false)}>
          <div className="space-y-2">
            <p className="text-sm">{xacNhan}</p>
            {canLyDo && <O nhan="Lý do (bắt buộc)"><Input value={lyDo} maxLength={1000} onChange={(e) => setLyDo(e.target.value)} /></O>}
            <Loi loi={g.loi} />
            <Button variant={bienThe === 'destructive' ? 'destructive' : 'default'} disabled={g.dang}
              onClick={() => g.chay({ phienBan: pb, thaoTac, ...(canLyDo ? { lyDo } : {}) }, () => setMo(false))}>
              {g.dang && <Loader2 className="mr-1 size-4 animate-spin" />}Đồng ý
            </Button>
          </div>
        </Khung>
      )}
    </>
  )
}

/** Nhân bản: "Tạo bản sửa" (bảng đã chốt) hoặc "Lập kỳ mới cùng mẫu". */
export function NhanBan({ tuBangId, cach, tenGoc }: { tuBangId: string; cach: 'BAN_SUA' | 'KY_MOI'; tenGoc: string }) {
  const [mo, setMo] = useState(false)
  const [ten, setTen] = useState(cach === 'BAN_SUA' ? `${tenGoc} (bản sửa)`.slice(0, 200) : tenGoc)
  const [tu, setTu] = useState(''), [den, setDen] = useState('')
  const g = useGui('/api/qlvt/bang-tong-hop', (j) => (j.id ? `${GOC}/${j.id}` : null))
  const nhan = cach === 'BAN_SUA' ? 'Tạo bản sửa' : 'Lập kỳ mới cùng mẫu'
  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setMo(true)}>{nhan}</Button>
      {mo && (
        <Khung tieuDe={nhan} dong={() => setMo(false)}>
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">{cach === 'BAN_SUA'
              ? 'Chép nguyên bảng đã chốt (kể cả số sửa tay) thành bản nháp mới để sửa; bảng đã chốt giữ nguyên và ghi "đã có bản sửa".'
              : 'Chép bố cục (tên dòng, thứ tự, dòng ẩn, dòng tự nhập — không kèm số) và tính số cho kỳ mới.'}</p>
            <O nhan="Tên bảng mới"><Input value={ten} maxLength={200} onChange={(e) => setTen(e.target.value)} /></O>
            {cach === 'KY_MOI' && (
              <div className="grid grid-cols-2 gap-2">
                <O nhan="Kỳ từ ngày"><Input type="date" value={tu} onChange={(e) => setTu(e.target.value)} /></O>
                <O nhan="Đến ngày"><Input type="date" value={den} onChange={(e) => setDen(e.target.value)} /></O>
              </div>
            )}
            <Loi loi={g.loi} />
            <Button disabled={g.dang} onClick={() => g.chay({ tuBangId, cach, ten, ...(cach === 'KY_MOI' ? { kyTu: tu, kyDen: den } : {}) }, () => setMo(false))}>
              {g.dang && <Loader2 className="mr-1 size-4 animate-spin" />}{nhan}
            </Button>
          </div>
        </Khung>
      )}
    </>
  )
}
