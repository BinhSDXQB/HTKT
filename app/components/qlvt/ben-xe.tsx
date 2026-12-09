'use client'

/**
 * QV-10 bến xe: giao diện nhập liệu Phòng QLVT. Máy chủ kiểm lại mọi dữ liệu (lib/qlvt/ben-xe) và quyền; CSDL (067)
 * kiểm ràng buộc và ghi nhật ký. Không hiển thị đường dẫn tệp gốc.
 */
import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, Plus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { hienNgay } from '@/lib/form-thong-minh/ngay-lam-viec'
import {
  NHAN_TINH_TRANG, GIAI_THICH_TINH_TRANG, NHAN_KIEU_QD, KIEU_THEO_LOAI, NHAN_KENH, KENH, NHAN_DANH_GIA, DANH_GIA, NHAN_CAM_KET,
  type TinhTrang, type LoaiBen, type BangHuy, type TrangThaiCamKet,
} from '@/lib/qlvt/ben-xe'
import type { ChiTietBen, ChuThe, TieuChi, ChiTieu, BaoCaoTom } from '@/lib/qlvt/ben-xe-may-chu'

type Dl = Record<string, string>
const API = '/api/qlvt/ben-xe'

async function gui(url: string, method: 'POST' | 'PUT', body: unknown): Promise<{ loi: string | null; canhBao: string[]; dl: Record<string, unknown> }> {
  try {
    const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const j = (await r.json().catch(() => ({}))) as Record<string, unknown>
    if (!r.ok) {
      const ct = Array.isArray(j.loi) ? `: ${(j.loi as string[]).join('; ')}` : ''
      return { loi: `${String(j.error ?? 'Lỗi ' + r.status)}${ct}`, canhBao: [], dl: j }
    }
    return { loi: null, canhBao: Array.isArray(j.canhBao) ? (j.canhBao as string[]) : [], dl: j }
  } catch {
    return { loi: 'Không gửi được yêu cầu (mất kết nối?)', canhBao: [], dl: {} }
  }
}

const rong = (d: Dl) => Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v.trim() === '' ? null : v]))

function O({ nhan, k, d, set, type = 'text', placeholder }: { nhan: string; k: string; d: Dl; set: (d: Dl) => void; type?: string; placeholder?: string }) {
  return (
    <label className="text-xs text-muted-foreground space-y-1 block">
      <span>{nhan}</span>
      <Input className="w-full h-8 text-sm text-foreground" type={type} value={d[k] ?? ''} placeholder={placeholder}
        onChange={(e) => set({ ...d, [k]: e.target.value })} />
    </label>
  )
}

function Chon({ nhan, k, d, set, ds }: { nhan: string; k: string; d: Dl; set: (d: Dl) => void; ds: [string, string][] }) {
  return (
    <label className="text-xs text-muted-foreground space-y-1 block">
      <span>{nhan}</span>
      <select className="w-full h-8 rounded-md border bg-background px-2 text-sm text-foreground" value={d[k] ?? ''}
        onChange={(e) => set({ ...d, [k]: e.target.value })}>
        {ds.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    </label>
  )
}

function ThongBao({ loi, canhBao }: { loi: string | null; canhBao: string[] }) {
  if (!loi && !canhBao.length) return null
  return (
    <div className="space-y-1 text-sm">
      {loi && <p className="rounded-md bg-red-50 text-red-700 px-3 py-2 dark:bg-red-950 dark:text-red-200">{loi}</p>}
      {canhBao.map((c) => <p key={c} className="rounded-md bg-amber-50 text-amber-800 px-3 py-2 dark:bg-amber-950 dark:text-amber-200">{c}</p>)}
    </div>
  )
}

/** Khung form gập/mở, gửi, báo lỗi/cảnh báo, tải lại trang khi xong. */
function useGui() {
  const router = useRouter()
  const [dang, setDang] = useState(false)
  const [tb, setTb] = useState<{ loi: string | null; canhBao: string[] }>({ loi: null, canhBao: [] })
  const chay = async (url: string, method: 'POST' | 'PUT', body: unknown, xong?: (dl: Record<string, unknown>) => void) => {
    setDang(true)
    const r = await gui(url, method, body)
    setDang(false)
    setTb({ loi: r.loi, canhBao: r.canhBao })
    if (!r.loi) { xong?.(r.dl); router.refresh() }
    return !r.loi
  }
  return { dang, tb, chay, setTb }
}

/** `tb`: kết quả lần gửi gần nhất. Form đóng sau khi lưu nhưng CẢNH BÁO vẫn hiện cạnh nút (Codex QV-10 API #2). */
function KhungForm({ tieuDe, mo, setMo, tb, children }: {
  tieuDe: string; mo: boolean; setMo: (b: boolean) => void; tb?: { loi: string | null; canhBao: string[] }; children: React.ReactNode
}) {
  if (!mo) {
    return (
      <div className="space-y-1">
        <Button size="sm" variant="outline" onClick={() => setMo(true)}><Plus className="h-4 w-4 mr-1" />{tieuDe}</Button>
        {!!tb?.canhBao.length && !tb.loi && (
          <div className="text-sm"><p className="text-emerald-700 text-xs">Đã lưu. Lưu ý:</p><ThongBao loi={null} canhBao={tb.canhBao} /></div>
        )}
      </div>
    )
  }
  return (
    <div className="rounded-lg border p-3 space-y-3 bg-muted/20">
      <div className="flex items-center justify-between"><h3 className="text-sm font-medium">{tieuDe}</h3>
        <button type="button" aria-label="Đóng" onClick={() => setMo(false)}><X className="h-4 w-4" /></button></div>
      {children}
    </div>
  )
}

function NutGui({ dang, onClick, nhan = 'Lưu' }: { dang: boolean; onClick: () => void; nhan?: string }) {
  return <Button size="sm" disabled={dang} onClick={onClick}>{dang && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}{nhan}</Button>
}

const MAU_NHAN: Record<'xanh' | 'vang' | 'do' | 'xam', string> = {
  xanh: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200',
  vang: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200',
  do: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200',
  xam: 'bg-muted text-muted-foreground',
}
export function NhanTinhTrang({ tt }: { tt: TinhTrang }) {
  const n = NHAN_TINH_TRANG[tt]
  return <span title={GIAI_THICH_TINH_TRANG[tt]} className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${MAU_NHAN[n.mau]}`}>{n.nhan}</span>
}
const MAU_CK: Record<TrangThaiCamKet, 'xanh' | 'vang' | 'do' | 'xam'> = { XONG: 'xanh', CON_HAN: 'xam', SAP_HAN: 'vang', QUA_HAN: 'do' }
function NhanCamKet({ tt }: { tt: TrangThaiCamKet }) {
  return <span className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${MAU_NHAN[MAU_CK[tt]]}`}>{NHAN_CAM_KET[tt]}</span>
}

// ── Danh sách: thêm bến, thêm đơn vị khai thác ──────────────────────────────────────────────────────────────
export function FormBen({ xa, chuThe }: { xa: { id: string; ten: string }[]; chuThe: ChuThe[] }) {
  const [mo, setMo] = useState(false)
  const [d, setD] = useState<Dl>({ loaiBen: 'KHACH' })
  const g = useGui()
  const luu = () => {
    const x = rong(d)
    const body = {
      loaiBen: x.loaiBen, ten: x.ten, diaChiGoc: x.diaChiGoc, xaId: x.xaId, ghiChu: x.ghiChu,
      ma: x.ma ? { ma: x.ma, tuNgay: x.maTuNgay, nguon: x.maNguon } : null,
      khaiThac: x.chuTheId ? { chuTheId: x.chuTheId, tuNgay: x.ktTuNgay, nguon: x.ktNguon } : null,
    }
    g.chay(API, 'POST', body, () => { setD({ loaiBen: 'KHACH' }); setMo(false) })
  }
  return (
    <KhungForm tieuDe="Thêm bến xe" mo={mo} setMo={setMo} tb={g.tb}>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        <Chon nhan="Loại bến *" k="loaiBen" d={d} set={setD} ds={[['KHACH', 'Bến xe khách'], ['HANG', 'Bến xe hàng']]} />
        <O nhan="Tên bến *" k="ten" d={d} set={setD} />
        <Chon nhan="Xã/phường" k="xaId" d={d} set={setD} ds={[['', '— chọn —'], ...xa.map((x) => [x.id, x.ten] as [string, string])]} />
        <div className="sm:col-span-2 lg:col-span-3"><O nhan="Địa chỉ (ghi như trên QĐ)" k="diaChiGoc" d={d} set={setD} /></div>
        <O nhan="Mã bến (nếu có)" k="ma" d={d} set={setD} />
        <O nhan="Mã dùng từ ngày" k="maTuNgay" d={d} set={setD} type="date" />
        <O nhan="Nguồn mã (số QĐ ghi mã)" k="maNguon" d={d} set={setD} />
        <Chon nhan="Đơn vị khai thác" k="chuTheId" d={d} set={setD} ds={[['', '— chưa nhập —'], ...chuThe.map((c) => [c.id, c.ten] as [string, string])]} />
        <O nhan="Khai thác từ ngày" k="ktTuNgay" d={d} set={setD} type="date" />
        <O nhan="Nguồn (văn bản giao khai thác)" k="ktNguon" d={d} set={setD} />
        <div className="sm:col-span-2 lg:col-span-3"><O nhan="Ghi chú" k="ghiChu" d={d} set={setD} /></div>
      </div>
      <ThongBao {...g.tb} />
      <NutGui dang={g.dang} onClick={luu} />
    </KhungForm>
  )
}

export function FormChuThe({ trungTam }: { trungTam: { id: string; ten: string }[] }) {
  const [mo, setMo] = useState(false)
  const [d, setD] = useState<Dl>({ dang: trungTam.length ? 'TT' : 'DN' })
  const g = useGui()
  const luu = () => {
    const x = rong(d)
    g.chay(`${API}/chu-the`, 'POST', x.dang === 'TT' ? { toChucId: x.toChucId } : { ten: x.ten, mst: x.mst }, () => { setD({ dang: 'DN' }); setMo(false) })
  }
  return (
    <KhungForm tieuDe="Thêm đơn vị khai thác" mo={mo} setMo={setMo} tb={g.tb}>
      <div className="grid gap-2 sm:grid-cols-3">
        <Chon nhan="Dạng" k="dang" d={d} set={setD} ds={[...(trungTam.length ? [['TT', 'Trung tâm trực thuộc Sở'] as [string, string]] : []), ['DN', 'Doanh nghiệp / HTX']]} />
        {d.dang === 'TT'
          ? <Chon nhan="Trung tâm *" k="toChucId" d={d} set={setD} ds={[['', '— chọn —'], ...trungTam.map((t) => [t.id, t.ten] as [string, string])]} />
          : <><O nhan="Tên doanh nghiệp/HTX *" k="ten" d={d} set={setD} /><O nhan="Mã số thuế" k="mst" d={d} set={setD} /></>}
      </div>
      <p className="text-xs text-muted-foreground">Tên trung tâm lấy theo danh mục tổ chức (đổi tên không tạo đơn vị mới). Tên ghi trên từng QĐ nhập ở QĐ.</p>
      <ThongBao {...g.tb} />
      <NutGui dang={g.dang} onClick={luu} />
    </KhungForm>
  )
}

// ── Chi tiết bến ─────────────────────────────────────────────────────────────────────────────────────────────
function NutHuy({ url, bang, id, ten, body }: { url: string; bang: BangHuy; id: string; ten: string; body?: Record<string, unknown> }) {
  const g = useGui()
  const bam = () => {
    const lyDo = window.prompt(`Huỷ ${ten} vì NHẬP SAI (không phải văn bản huỷ bỏ). Bản ghi vẫn lưu, chỉ không tính nữa.\nLý do:`)
    if (lyDo && lyDo.trim().length >= 3) g.chay(url, 'POST', { thaoTac: 'huy', bang, id, lyDo, ...body })
  }
  return (
    <span className="inline-flex items-center gap-1">
      <button type="button" className="text-xs text-red-600 underline disabled:opacity-50" disabled={g.dang} onClick={bam}>Huỷ (nhập sai)</button>
      {g.tb.loi && <span className="text-xs text-red-600">{g.tb.loi}</span>}
    </span>
  )
}

function NutDong({ benId, bang, id }: { benId: string; bang: 'ma' | 'khai_thac'; id: string }) {
  const g = useGui()
  const bam = () => {
    const den = window.prompt('Ngày kết thúc (YYYY-MM-DD), tính cả ngày này:')
    if (den) g.chay(`${API}/${benId}`, 'POST', { thaoTac: 'dong_khoang', bang, id, denNgay: den.trim() })
  }
  return (
    <span className="inline-flex items-center gap-1">
      <button type="button" className="text-xs underline disabled:opacity-50" disabled={g.dang} onClick={bam}>Kết thúc</button>
      {g.tb.loi && <span className="text-xs text-red-600">{g.tb.loi}</span>}
    </span>
  )
}

const hien = (s: string | null | undefined) => (s ? hienNgay(s) : '—')
const so = (n: number | null) => (n === null ? '—' : n.toLocaleString('vi-VN'))

function Muc({ tieuDe, children }: { tieuDe: string; children: React.ReactNode }) {
  return <section className="space-y-2"><h2 className="text-base font-semibold border-b pb-1">{tieuDe}</h2>{children}</section>
}

export function ChiTietBenView({ dl, ghi, chuThe, tieuChi, chiTieu }: {
  dl: ChiTietBen; ghi: boolean; chuThe: ChuThe[]; tieuChi: TieuChi[]; chiTieu: ChiTieu[]
}) {
  const b = dl.ben
  const url = `${API}/${b.id}`
  const qdCon = dl.qd.filter((q) => !q.daHuy)
  const tenCt = useMemo(() => Object.fromEntries(chiTieu.map((c) => [c.ma, c])), [chiTieu])
  return (
    <div className="space-y-6">
      <Muc tieuDe="Quyết định / văn bản">
        {ghi && <FormQd url={url} loaiBen={b.loaiBen} chuThe={chuThe} qd={qdCon} />}
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted-foreground border-b bg-muted/40"><tr>
              <th className="p-2">Văn bản</th><th className="p-2">Kiểu</th><th className="p-2">Hiệu lực</th><th className="p-2">Loại</th>
              <th className="p-2">Đơn vị khai thác</th><th className="p-2">Thay thế / bị thay</th><th className="p-2"></th></tr></thead>
            <tbody>
              {dl.qd.map((q) => (
                <tr key={q.id} className={`border-b align-top ${q.daHuy ? 'opacity-50 line-through' : ''} ${q.id === dl.tinhTrang.qdId ? 'bg-emerald-50/60 dark:bg-emerald-950/30' : ''}`}>
                  <td className="p-2"><div className="font-medium">{q.soQd}</div><div className="text-xs text-muted-foreground">{q.coQuanBanHanh} · ký {hien(q.ngayKy)}</div>
                    {q.tenDonViTrongQd && <div className="text-xs text-muted-foreground">Ghi trên QĐ: {q.tenDonViTrongQd}</div>}
                    {q.daHuy && <div className="text-xs no-underline">Đã huỷ (nhập sai): {q.lyDoHuy}</div>}</td>
                  <td className="p-2">{NHAN_KIEU_QD[q.kieu]}</td>
                  <td className="p-2 whitespace-nowrap">{hien(q.ngayHieuLuc)}{q.ngayHetHieuLuc && <div className="text-xs text-muted-foreground">đến {hien(q.ngayHetHieuLuc)}</div>}</td>
                  <td className="p-2">{q.loaiBenQuyChuan ?? '—'}</td>
                  <td className="p-2">{q.donViKhaiThac ?? '—'}</td>
                  <td className="p-2 text-xs">{q.thayTheSo && <div>Thay: {q.thayTheSo}</div>}{q.biThayBoi && <div>Bị thay bởi: {q.biThayBoi}</div>}</td>
                  <td className="p-2">{ghi && !q.daHuy && <NutHuy url={url} bang="qd" id={q.id} ten={`QĐ ${q.soQd}`} />}</td>
                </tr>
              ))}
              {!dl.qd.length && <tr><td colSpan={7} className="p-3 text-center text-muted-foreground">Chưa nhập QĐ nào.</td></tr>}
            </tbody>
          </table>
        </div>
        {(() => {
          const q = qdCon.find((x) => x.id === dl.tinhTrang.qdId)
          if (!q || q.dienTichTong === null) return null
          return <p className="text-xs text-muted-foreground">Theo QĐ đang căn cứ: tổng diện tích {so(q.dienTichTong)} m², bãi đỗ xe chờ {so(q.dtBaiDoCho)} m², bãi đỗ phương tiện khác {so(q.dtBaiDoKhac)} m², phòng chờ {so(q.dtPhongCho)} m².</p>
        })()}
      </Muc>

      {dl.chuyenTiep !== null && b.loaiBen === 'KHACH' && (
        <Muc tieuDe="Hạn chuyển tiếp QCVN 45:2024">
          {dl.chuyenTiep.length
            ? <ul className="text-sm list-disc pl-5">{dl.chuyenTiep.map((c) => <li key={c.ma}>{c.noiDung}: hạn {hien(c.hanChot)} <span className="text-xs text-muted-foreground">({c.canCu})</span></li>)}</ul>
            : <p className="text-sm text-muted-foreground">Hệ thống chưa có QĐ công bố nào của bến ký trước 01/01/2025. Nếu bến đã được công bố trước mốc đó
                mà QĐ cũ chưa nhập, hạn chuyển tiếp (QCVN 45:2024 mục 3.1.2) vẫn áp dụng — nhập QĐ cũ để hệ thống xác định đúng.</p>}
        </Muc>
      )}

      <Muc tieuDe="Cam kết / kiến nghị có hạn">
        {ghi && <FormCamKet url={url} bienBan={dl.bienBan.filter((x) => !x.daHuy)} />}
        <ul className="space-y-2">
          {dl.camKet.map((c) => (
            <li key={c.id} className={`rounded border p-2 text-sm ${c.daHuy ? 'opacity-50' : ''}`}>
              <div className="flex flex-wrap items-center gap-2">{c.trangThai && <NhanCamKet tt={c.trangThai} />}<span className="font-medium">{c.noiDung}</span></div>
              <div className="text-xs text-muted-foreground">Hạn {hien(c.hanChot)} ({c.canCuHan}){c.soVanBan && ` · Văn bản ${c.soVanBan} ngày ${hien(c.ngayVanBan)}`}</div>
              {c.ngayHoanThanh && <div className="text-xs">Hoàn thành {hien(c.ngayHoanThanh)}: {c.minhChungHoanThanh}</div>}
              {c.daHuy && <div className="text-xs">Đã huỷ (nhập sai): {c.lyDoHuy}</div>}
              {ghi && !c.daHuy && <div className="flex gap-3 mt-1">{!c.ngayHoanThanh && <NutHoanThanh url={url} id={c.id} />}<NutHuy url={url} bang="cam_ket" id={c.id} ten="cam kết" /></div>}
            </li>
          ))}
          {!dl.camKet.length && <li className="text-sm text-muted-foreground">Chưa có cam kết.</li>}
        </ul>
      </Muc>

      <Muc tieuDe="Biên bản kiểm tra">
        {ghi && <FormBienBan url={url} tieuChi={tieuChi} qd={qdCon} />}
        {dl.bienBan.map((bb) => (
          <details key={bb.id} className={`rounded border p-2 text-sm ${bb.daHuy ? 'opacity-50' : ''}`}>
            <summary className="cursor-pointer">
              Kiểm tra ngày {hien(bb.ngayKiemTra)}{bb.qdThanhLapDoan && ` · QĐ đoàn ${bb.qdThanhLapDoan}`} · đề nghị loại {bb.loaiDeNghi ?? '—'} · kết luận loại {bb.ketLuanLoai ?? '—'}
              {bb.goiYLoai !== null && <span className="text-muted-foreground"> · gợi ý theo 6 số đo: loại {bb.goiYLoai}</span>}
              {bb.daHuy && ` · đã huỷ: ${bb.lyDoHuy}`}
            </summary>
            <div className="mt-2 space-y-2">
              {bb.soQd && <p className="text-xs">QĐ ban hành sau kiểm tra: {bb.soQd}</p>}
              {bb.ketLuan && <p>{bb.ketLuan}</p>}
              {!!bb.tieuChi.length && (
                <table className="w-full text-xs"><thead className="text-left text-muted-foreground"><tr><th className="p-1">Tiêu chí</th><th className="p-1">Mức ghi trên BB</th><th className="p-1">Thực tế</th><th className="p-1">Đánh giá</th></tr></thead>
                  <tbody>{bb.tieuChi.map((t) => <tr key={t.maTieuChi} className="border-t"><td className="p-1">{t.maTieuChi}. {tieuChi.find((x) => x.ma === t.maTieuChi)?.ten}</td><td className="p-1">{t.mucGhiTrenBb ?? '—'}</td>
                    <td className="p-1">{t.thucTeSo !== null ? so(t.thucTeSo) : t.thucTeChu ?? '—'}</td><td className="p-1">{t.danhGia ? NHAN_DANH_GIA[t.danhGia as keyof typeof NHAN_DANH_GIA] : '—'}</td></tr>)}</tbody></table>
              )}
              {!!bb.nhom.length && <ul className="text-xs list-disc pl-5">{bb.nhom.map((n) => <li key={n.stt}>{n.ten}: {n.nhanXet ?? '—'}</li>)}</ul>}
              {ghi && !bb.daHuy && <NutHuy url={url} bang="bien_ban" id={bb.id} ten="biên bản" />}
            </div>
          </details>
        ))}
        {!dl.bienBan.length && <p className="text-sm text-muted-foreground">Chưa nhập biên bản.</p>}
      </Muc>

      <div className="grid gap-6 lg:grid-cols-2">
        <Muc tieuDe="Mã bến theo thời gian">
          {ghi && <FormKhoang url={url} loai="ma" />}
          <ul className="text-sm space-y-1">{dl.ma.map((m) => (
            <li key={m.id} className={m.daHuy ? 'opacity-50 line-through' : ''}>Mã <b>{m.ma}</b>: {hien(m.tuNgay)} – {m.denNgay ? hien(m.denNgay) : 'nay'} <span className="text-xs text-muted-foreground">({m.nguon})</span>{' '}
              {ghi && !m.daHuy && <>{!m.denNgay && <NutDong benId={b.id} bang="ma" id={m.id} />} <NutHuy url={url} bang="ma" id={m.id} ten={`mã ${m.ma}`} /></>}</li>))}
            {!dl.ma.length && <li className="text-muted-foreground">Chưa nhập mã.</li>}</ul>
        </Muc>
        <Muc tieuDe="Đơn vị khai thác theo thời gian">
          {ghi && <FormKhoang url={url} loai="khai_thac" chuThe={chuThe} />}
          <ul className="text-sm space-y-1">{dl.khaiThac.map((k) => (
            <li key={k.id} className={k.daHuy ? 'opacity-50 line-through' : ''}>{k.donVi}: {hien(k.tuNgay)} – {k.denNgay ? hien(k.denNgay) : 'nay'} <span className="text-xs text-muted-foreground">({k.nguon})</span>{' '}
              {ghi && !k.daHuy && <>{!k.denNgay && <NutDong benId={b.id} bang="khai_thac" id={k.id} />} <NutHuy url={url} bang="khai_thac" id={k.id} ten="khoảng khai thác" /></>}</li>))}
            {!dl.khaiThac.length && <li className="text-muted-foreground">Chưa nhập đơn vị khai thác.</li>}</ul>
        </Muc>
      </div>

      <Muc tieuDe="Số liệu báo cáo tháng (phiên bản mới nhất)">
        {dl.baoCao.length ? (
          <div className="overflow-x-auto"><table className="text-xs"><thead className="text-left text-muted-foreground"><tr><th className="p-1">Kỳ</th><th className="p-1">Chỉ tiêu</th><th className="p-1 text-right">Giá trị</th></tr></thead>
            <tbody>{dl.baoCao.map((r) => <tr key={`${r.ky}${r.maChiTieu}`} className="border-t"><td className="p-1 whitespace-nowrap">{r.ky.slice(5, 7)}/{r.ky.slice(0, 4)} (v{r.phienBan})</td>
              <td className="p-1">{tenCt[r.maChiTieu]?.ten ?? r.maChiTieu}</td><td className="p-1 text-right">{so(r.giaTri)} {tenCt[r.maChiTieu]?.donVi ?? ''}</td></tr>)}</tbody></table></div>
        ) : <p className="text-sm text-muted-foreground">Chưa có số liệu báo cáo cho bến này (24 tháng gần nhất).</p>}
      </Muc>

      {ghi && <div className="pt-4 border-t"><NutHuy url={url} bang="ben" id={b.id} ten={`bến "${b.ten}"`} /></div>}
    </div>
  )
}

export function FormSuaBen({ ben, xa }: { ben: ChiTietBen['ben']; xa: { id: string; ten: string }[] }) {
  const [mo, setMo] = useState(false)
  const [d, setD] = useState<Dl>({ ten: ben.ten, diaChiGoc: ben.diaChiGoc ?? '', xaId: ben.xaId ?? '', ghiChu: ben.ghiChu ?? '' })
  const g = useGui()
  return (
    <KhungForm tieuDe="Sửa thông tin bến" mo={mo} setMo={setMo} tb={g.tb}>
      <div className="grid gap-2 sm:grid-cols-2">
        <O nhan="Tên bến *" k="ten" d={d} set={setD} />
        <Chon nhan="Xã/phường" k="xaId" d={d} set={setD} ds={[['', '— chọn —'], ...xa.map((x) => [x.id, x.ten] as [string, string])]} />
        <div className="sm:col-span-2"><O nhan="Địa chỉ" k="diaChiGoc" d={d} set={setD} /></div>
        <div className="sm:col-span-2"><O nhan="Ghi chú" k="ghiChu" d={d} set={setD} /></div>
      </div>
      <p className="text-xs text-muted-foreground">Loại bến không sửa được: nhập sai thì huỷ bến rồi thêm lại.</p>
      <ThongBao {...g.tb} />
      <NutGui dang={g.dang} onClick={() => g.chay(`${API}/${ben.id}`, 'PUT', rong(d), () => setMo(false))} />
    </KhungForm>
  )
}

function FormKhoang({ url, loai, chuThe }: { url: string; loai: 'ma' | 'khai_thac'; chuThe?: ChuThe[] }) {
  const [mo, setMo] = useState(false)
  const [d, setD] = useState<Dl>({})
  const g = useGui()
  return (
    <KhungForm tieuDe={loai === 'ma' ? 'Thêm mã' : 'Thêm đơn vị khai thác'} mo={mo} setMo={setMo} tb={g.tb}>
      <div className="grid gap-2 sm:grid-cols-2">
        {loai === 'ma' ? <O nhan="Mã bến *" k="ma" d={d} set={setD} />
          : <Chon nhan="Đơn vị *" k="chuTheId" d={d} set={setD} ds={[['', '— chọn —'], ...(chuThe ?? []).map((c) => [c.id, c.ten] as [string, string])]} />}
        <O nhan="Nguồn (số văn bản) *" k="nguon" d={d} set={setD} />
        <O nhan="Từ ngày *" k="tuNgay" d={d} set={setD} type="date" />
        <O nhan="Đến ngày (bỏ trống nếu còn dùng)" k="denNgay" d={d} set={setD} type="date" />
      </div>
      <ThongBao {...g.tb} />
      <NutGui dang={g.dang} onClick={() => g.chay(url, 'POST', { thaoTac: loai, ...rong(d) }, () => { setD({}); setMo(false) })} />
    </KhungForm>
  )
}

function FormQd({ url, loaiBen, chuThe, qd }: { url: string; loaiBen: LoaiBen; chuThe: ChuThe[]; qd: ChiTietBen['qd'] }) {
  const [mo, setMo] = useState(false)
  const kieuDau = KIEU_THEO_LOAI[loaiBen][0]
  const [d, setD] = useState<Dl>({ kieu: kieuDau, coQuanBanHanh: loaiBen === 'KHACH' ? 'Sở Xây dựng tỉnh Quảng Trị' : '' })
  const g = useGui()
  const coLoai = ['CONG_BO', 'CONG_BO_LAI', 'TIEP_NHAN_BXH'].includes(d.kieu)
  const ngung = d.kieu === 'TAM_NGUNG' || d.kieu === 'CHAM_DUT'
  return (
    <KhungForm tieuDe="Thêm QĐ / văn bản" mo={mo} setMo={setMo} tb={g.tb}>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <Chon nhan="Kiểu *" k="kieu" d={d} set={setD} ds={KIEU_THEO_LOAI[loaiBen].map((k) => [k, NHAN_KIEU_QD[k]] as [string, string])} />
        <O nhan={loaiBen === 'HANG' ? 'Đơn vị ban hành văn bản *' : 'Cơ quan ban hành *'} k="coQuanBanHanh" d={d} set={setD} />
        <O nhan="Số văn bản *" k="soQd" d={d} set={setD} placeholder="1214/QĐ-SXD" />
        <O nhan="Ngày ký *" k="ngayKy" d={d} set={setD} type="date" />
        <O nhan={ngung ? 'Ngày bắt đầu ngừng *' : 'Ngày hiệu lực *'} k="ngayHieuLuc" d={d} set={setD} type="date" />
        <Chon nhan={d.kieu === 'HUY_BO' ? 'QĐ bị huỷ bỏ *' : 'QĐ bị thay thế'} k="thayTheQdId" d={d} set={setD}
          ds={[['', '— không —'], ...qd.map((q) => [q.id, `${q.soQd} (${NHAN_KIEU_QD[q.kieu]}, ${hien(q.ngayHieuLuc)})`] as [string, string])]} />
        {coLoai && <>
          <Chon nhan="Đơn vị khai thác *" k="chuTheId" d={d} set={setD} ds={[['', '— chọn —'], ...chuThe.map((c) => [c.id, c.ten] as [string, string])]} />
          <Chon nhan="Loại bến (QCVN) *" k="loaiBenQuyChuan" d={d} set={setD} ds={[['', '—'], ...[1, 2, 3, 4, 5, 6].map((n) => [String(n), `Loại ${n}`] as [string, string])]} />
          <O nhan="Tên đơn vị ghi trên QĐ" k="tenDonViTrongQd" d={d} set={setD} />
          <O nhan="Địa chỉ ghi trên QĐ" k="diaChiTrongQd" d={d} set={setD} />
          <O nhan="Mã bến ghi trên QĐ" k="maBenTrongQd" d={d} set={setD} />
          <O nhan="Tổng diện tích (m²)" k="dienTichTong" d={d} set={setD} />
          <O nhan="Bãi đỗ xe chờ (m²)" k="dtBaiDoCho" d={d} set={setD} />
          <O nhan="Bãi đỗ phương tiện khác (m²)" k="dtBaiDoKhac" d={d} set={setD} />
          <O nhan="Phòng chờ (m²)" k="dtPhongCho" d={d} set={setD} />
        </>}
        <O nhan="Ngày hết hiệu lực (chỉ khi văn bản ghi)" k="ngayHetHieuLuc" d={d} set={setD} type="date" />
        {d.ngayHetHieuLuc && <O nhan="Căn cứ ngày hết *" k="canCuHetHieuLuc" d={d} set={setD} />}
        <Chon nhan="Kênh tiếp nhận" k="kenhTiepNhan" d={d} set={setD} ds={[['', '—'], ...KENH.map((k) => [k, NHAN_KENH[k]] as [string, string])]} />
        <O nhan="Mã hồ sơ DVC" k="maHoSoDvc" d={d} set={setD} />
        <O nhan="Ngày tiếp nhận" k="ngayTiepNhan" d={d} set={setD} type="date" />
        <O nhan="Ngày đăng trang Sở" k="ngayDangWeb" d={d} set={setD} type="date" />
        <O nhan="Ngày gửi Cục Đường bộ" k="ngayGuiCuc" d={d} set={setD} type="date" />
        <div className="sm:col-span-2 lg:col-span-4"><O nhan="Ghi chú" k="ghiChu" d={d} set={setD} /></div>
      </div>
      {ngung && <p className="text-xs text-muted-foreground">TT 36/2024 Đ37 k4a: tạm ngừng/chấm dứt phải công bố trên trang Sở và gửi Cục Đường bộ trước ít nhất 90 ngày.</p>}
      <ThongBao {...g.tb} />
      <NutGui dang={g.dang} onClick={() => g.chay(url, 'POST', { thaoTac: 'qd', ...rong(d) }, () => { setD({ kieu: kieuDau, coQuanBanHanh: d.coQuanBanHanh }); setMo(false) })} />
    </KhungForm>
  )
}

const NHOM_MAC_DINH = ['Khu vực bán vé', 'Khu vực đón, trả khách', 'Bãi đỗ xe', 'Phòng chờ cho hành khách', 'Khu vệ sinh',
  'Hệ thống cung cấp thông tin', 'Hệ thống cấp, thoát nước', 'Phòng cháy, chữa cháy', 'Bảo vệ môi trường']

function FormBienBan({ url, tieuChi, qd }: { url: string; tieuChi: TieuChi[]; qd: ChiTietBen['qd'] }) {
  const [mo, setMo] = useState(false)
  const [d, setD] = useState<Dl>({ quyChuan: 'QCVN45_2024' })
  const [tc, setTc] = useState<Record<number, Dl>>({})
  const [nhom, setNhom] = useState<Dl[]>(NHOM_MAC_DINH.map((ten) => ({ ten, nhanXet: '' })))
  const g = useGui()
  const luu = () => g.chay(url, 'POST', {
    thaoTac: 'bien_ban', ...rong(d),
    tieuChi: tieuChi.map((t) => ({ maTieuChi: t.ma, ...rong(tc[t.ma] ?? {}) })),
    nhom: nhom.filter((n) => n.ten.trim()).map((n) => rong(n)),
  }, () => { setD({ quyChuan: 'QCVN45_2024' }); setTc({}); setMo(false) })
  return (
    <KhungForm tieuDe="Thêm biên bản kiểm tra" mo={mo} setMo={setMo} tb={g.tb}>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <O nhan="Ngày kiểm tra *" k="ngayKiemTra" d={d} set={setD} type="date" />
        <O nhan="Số QĐ thành lập đoàn" k="qdThanhLapDoan" d={d} set={setD} />
        <O nhan="Ngày QĐ thành lập đoàn" k="ngayQdThanhLap" d={d} set={setD} type="date" />
        <Chon nhan="QĐ ban hành sau kiểm tra" k="qdId" d={d} set={setD} ds={[['', '— chưa có —'], ...qd.map((q) => [q.id, q.soQd] as [string, string])]} />
        <Chon nhan="Loại đề nghị" k="loaiDeNghi" d={d} set={setD} ds={[['', '—'], ...[1, 2, 3, 4, 5, 6].map((n) => [String(n), `Loại ${n}`] as [string, string])]} />
        <Chon nhan="Kết luận loại" k="ketLuanLoai" d={d} set={setD} ds={[['', '—'], ...[1, 2, 3, 4, 5, 6].map((n) => [String(n), `Loại ${n}`] as [string, string])]} />
        <div className="sm:col-span-2"><O nhan="Kết luận" k="ketLuan" d={d} set={setD} /></div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs"><thead className="text-left text-muted-foreground"><tr><th className="p-1">Tiêu chí QCVN 45:2024</th><th className="p-1">Mức ghi trên BB</th><th className="p-1">Thực tế (số)</th><th className="p-1">Thực tế (chữ)</th><th className="p-1">Đánh giá</th></tr></thead>
          <tbody>{tieuChi.map((t) => {
            const r = tc[t.ma] ?? {}
            const dat = (k: string, v: string) => setTc({ ...tc, [t.ma]: { ...r, [k]: v } })
            return (
              <tr key={t.ma} className="border-t align-top">
                <td className="p-1 max-w-xs">{t.ma}. {t.ten}{t.donVi && ` (${t.donVi})`}</td>
                <td className="p-1"><Input className="h-7 text-xs" value={r.mucGhiTrenBb ?? ''} onChange={(e) => dat('mucGhiTrenBb', e.target.value)} /></td>
                <td className="p-1"><Input className="h-7 text-xs w-24" value={r.thucTeSo ?? ''} onChange={(e) => dat('thucTeSo', e.target.value)} /></td>
                <td className="p-1"><Input className="h-7 text-xs" value={r.thucTeChu ?? ''} onChange={(e) => dat('thucTeChu', e.target.value)} /></td>
                <td className="p-1"><select className="h-7 rounded border bg-background text-xs" value={r.danhGia ?? ''} onChange={(e) => dat('danhGia', e.target.value)}>
                  <option value="">—</option>{DANH_GIA.map((x) => <option key={x} value={x}>{NHAN_DANH_GIA[x]}</option>)}</select></td>
              </tr>
            )
          })}</tbody></table>
      </div>
      <p className="text-xs text-muted-foreground">Mẫu biên bản Quảng Trị không đánh giá từng tiêu chí: bỏ trống cột Đánh giá nếu biên bản không ghi. Dòng để trống hết không được lưu.</p>
      <div className="space-y-1">
        <div className="text-xs text-muted-foreground">Nhận xét theo nhóm hạng mục</div>
        {nhom.map((n, i) => (
          <div key={i} className="grid grid-cols-3 gap-2">
            <Input className="h-7 text-xs" value={n.ten} onChange={(e) => setNhom(nhom.map((x, j) => (j === i ? { ...x, ten: e.target.value } : x)))} />
            <Input className="h-7 text-xs col-span-2" value={n.nhanXet} placeholder="Nhận xét" onChange={(e) => setNhom(nhom.map((x, j) => (j === i ? { ...x, nhanXet: e.target.value } : x)))} />
          </div>
        ))}
      </div>
      <ThongBao {...g.tb} />
      <NutGui dang={g.dang} onClick={luu} />
    </KhungForm>
  )
}

function FormCamKet({ url, bienBan }: { url: string; bienBan: ChiTietBen['bienBan'] }) {
  const [mo, setMo] = useState(false)
  const [d, setD] = useState<Dl>({})
  const g = useGui()
  return (
    <KhungForm tieuDe="Thêm cam kết" mo={mo} setMo={setMo} tb={g.tb}>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        <div className="sm:col-span-2 lg:col-span-3"><O nhan="Nội dung *" k="noiDung" d={d} set={setD} /></div>
        <O nhan="Số văn bản cam kết" k="soVanBan" d={d} set={setD} />
        <O nhan="Ngày văn bản" k="ngayVanBan" d={d} set={setD} type="date" />
        <O nhan="Hạn chót *" k="hanChot" d={d} set={setD} type="date" />
        <div className="sm:col-span-2"><O nhan="Căn cứ của hạn *" k="canCuHan" d={d} set={setD} placeholder="VD: văn bản cam kết; QCVN 45:2024 mục 3.1.2" /></div>
        <Chon nhan="Gắn với biên bản" k="bienBanId" d={d} set={setD} ds={[['', '— không —'], ...bienBan.map((b) => [b.id, `Kiểm tra ${hien(b.ngayKiemTra)}`] as [string, string])]} />
      </div>
      <ThongBao {...g.tb} />
      <NutGui dang={g.dang} onClick={() => g.chay(url, 'POST', { thaoTac: 'cam_ket', ...rong(d) }, () => { setD({}); setMo(false) })} />
    </KhungForm>
  )
}

function NutHoanThanh({ url, id }: { url: string; id: string }) {
  const [mo, setMo] = useState(false)
  const [d, setD] = useState<Dl>({})
  const g = useGui()
  if (!mo) return <button type="button" className="text-xs underline" onClick={() => setMo(true)}>Ghi hoàn thành</button>
  return (
    <div className="flex flex-wrap items-end gap-2">
      <O nhan="Ngày hoàn thành" k="ngayHoanThanh" d={d} set={setD} type="date" />
      <O nhan="Minh chứng (văn bản, biên bản)" k="minhChung" d={d} set={setD} />
      <NutGui dang={g.dang} onClick={() => g.chay(url, 'POST', { thaoTac: 'hoan_thanh', id, ...rong(d) }, () => setMo(false))} />
      <ThongBao {...g.tb} />
    </div>
  )
}

// ── Báo cáo tháng ────────────────────────────────────────────────────────────────────────────────────────────
export function FormBaoCao({ chuThe, chiTieu }: { chuThe: ChuThe[]; chiTieu: ChiTieu[] }) {
  const [mo, setMo] = useState(false)
  const [d, setD] = useState<Dl>({})
  // Kết quả tải gắn với (đơn vị, kỳ) đã hỏi: đổi đơn vị/kỳ thì kết quả cũ tự không còn dùng (không setState trong effect).
  const [kqBen, setKqBen] = useState<{ khoa: string; ben?: { id: string; ten: string; loaiBen: LoaiBen }[]; loi?: string } | null>(null)
  const [tong, setTong] = useState(false)
  // Giá trị đã nhập gắn với (đơn vị, kỳ, gộp/tách): đổi một trong ba thì bảng nhập trống lại (Codex QV-10 API #1).
  const [gtTheo, setGtTheo] = useState<{ khoa: string; gt: Dl }>({ khoa: '', gt: {} })
  const g = useGui()
  const khoaHoi = d.chuTheId && /^\d{4}-\d{2}$/.test(d.ky ?? '') ? `${d.chuTheId}|${d.ky}` : null
  useEffect(() => {
    if (!khoaHoi) return
    const [ct, ky] = khoaHoi.split('|')
    let huy = false
    fetch(`${API}/bao-cao?chuTheId=${encodeURIComponent(ct)}&ky=${encodeURIComponent(ky)}`)
      .then((r) => r.json().then((j) => ({ ok: r.ok, j })))
      .then(({ ok, j }) => { if (!huy) setKqBen(ok ? { khoa: khoaHoi, ben: j.ben } : { khoa: khoaHoi, loi: String(j.error ?? 'Lỗi') }) })
      .catch(() => { if (!huy) setKqBen({ khoa: khoaHoi, loi: 'Không tải được danh sách bến' }) })
    return () => { huy = true }
  }, [khoaHoi])
  const ben = kqBen && kqBen.khoa === khoaHoi ? kqBen.ben ?? null : null
  const loiBen = kqBen && kqBen.khoa === khoaHoi ? kqBen.loi ?? null : null
  const khoaGt = `${khoaHoi ?? ''}|${tong ? 'TONG' : 'BEN'}`
  const gt: Dl = gtTheo.khoa === khoaGt ? gtTheo.gt : {}
  const setGt = (x: Dl) => setGtTheo({ khoa: khoaGt, gt: x })
  const cot: { id: string | null; ten: string; loai: LoaiBen | null }[] = tong ? [{ id: null, ten: 'Cả đơn vị', loai: null }] : (ben ?? []).map((b) => ({ id: b.id, ten: b.ten, loai: b.loaiBen }))
  const loaiCo = new Set((ben ?? []).map((b) => b.loaiBen))
  const dongCt = chiTieu.filter((c) => loaiCo.has(c.loaiBen))
  const khoa = (benId: string | null, ma: string) => `${benId ?? 'TONG'}|${ma}`
  const luu = () => {
    if (!ben?.length) return
    // Chỉ gửi các ô ĐANG hiển thị (cột × dòng chỉ tiêu đúng loại bến).
    const dong = cot.flatMap((c) => dongCt.filter((ct) => c.loai === null || c.loai === ct.loaiBen).map((ct) => ({ c, ct, v: gt[khoa(c.id, ct.ma)] ?? '' })))
      .filter(({ v }) => v.trim() !== '').map(({ c, ct, v }) => ({ benId: c.id, maChiTieu: ct.ma, giaTri: v }))
    g.chay(`${API}/bao-cao`, 'POST', { ...rong(d), dong }, () => { setGtTheo({ khoa: '', gt: {} }); setMo(false) })
  }
  return (
    <KhungForm tieuDe="Nhập báo cáo tháng (từ PDF đơn vị gửi)" mo={mo} setMo={setMo} tb={g.tb}>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <Chon nhan="Đơn vị báo cáo *" k="chuTheId" d={d} set={setD} ds={[['', '— chọn —'], ...chuThe.map((c) => [c.id, c.ten] as [string, string])]} />
        <O nhan="Kỳ (tháng) *" k="ky" d={d} set={setD} type="month" />
        <O nhan="Ngày Sở nhận *" k="ngayNhan" d={d} set={setD} type="date" />
        <O nhan="Số văn bản" k="soVanBan" d={d} set={setD} />
        <O nhan="Ngày văn bản" k="ngayVanBan" d={d} set={setD} type="date" />
        <div className="sm:col-span-2 lg:col-span-3"><O nhan="Thuận lợi, khó khăn" k="thuanLoiKhoKhan" d={d} set={setD} /></div>
        <div className="sm:col-span-2 lg:col-span-4"><O nhan="Đề xuất, kiến nghị" k="deXuat" d={d} set={setD} /></div>
      </div>
      {loiBen && <ThongBao loi={loiBen} canhBao={[]} />}
      {ben && !ben.length && <p className="text-sm text-amber-700">Đơn vị này không khai thác bến nào trong kỳ (theo dữ liệu khai thác). Nhập khoảng khai thác ở trang bến trước.</p>}
      {ben && !!ben.length && (
        <>
          <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={tong} onChange={(e) => setTong(e.target.checked)} />
            Đơn vị báo cáo gộp (không tách từng bến)</label>
          <div className="overflow-x-auto">
            <table className="text-xs"><thead className="text-left text-muted-foreground"><tr><th className="p-1">Chỉ tiêu (Phụ lục XVI TT 36/2024)</th>{cot.map((c) => <th key={c.id ?? 'TONG'} className="p-1">{c.ten}</th>)}</tr></thead>
              <tbody>{dongCt.map((ct) => (
                <tr key={ct.ma} className="border-t"><td className="p-1">{ct.stt}. {ct.ten}{ct.donVi && ` (${ct.donVi})`}{ct.ngoaiMau && <span className="text-muted-foreground"> — ngoài mẫu</span>}</td>
                  {cot.map((c) => (c.loai === null || c.loai === ct.loaiBen)
                    ? <td key={c.id ?? 'TONG'} className="p-1"><Input className="h-7 w-28 text-xs" inputMode="decimal" value={gt[khoa(c.id, ct.ma)] ?? ''}
                        onChange={(e) => setGt({ ...gt, [khoa(c.id, ct.ma)]: e.target.value })} /></td>
                    : <td key={c.id ?? 'TONG'} className="p-1 text-muted-foreground">—</td>)}
                </tr>))}</tbody></table>
          </div>
          <p className="text-xs text-muted-foreground">Ô bỏ trống = đơn vị không báo chỉ tiêu đó. Nộp lại cho cùng kỳ tạo phiên bản mới; tổng hợp lấy phiên bản mới nhất.</p>
        </>
      )}
      <ThongBao {...g.tb} />
      <NutGui dang={g.dang || !ben?.length} onClick={luu} />
    </KhungForm>
  )
}

export function BangBaoCao({ ds, ghi }: { ds: BaoCaoTom[]; ghi: boolean }) {
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-muted-foreground border-b bg-muted/40"><tr><th className="p-2">Kỳ</th><th className="p-2">Đơn vị</th><th className="p-2">Phiên bản</th>
          <th className="p-2">Văn bản</th><th className="p-2">Ngày nhận</th><th className="p-2 text-right">Số chỉ tiêu</th><th className="p-2"></th></tr></thead>
        <tbody>
          {ds.map((b) => (
            <tr key={b.id} className={`border-b ${b.daHuy ? 'opacity-50 line-through' : ''}`}>
              <td className="p-2 whitespace-nowrap">{b.ky.slice(5, 7)}/{b.ky.slice(0, 4)}</td><td className="p-2">{b.donVi}</td>
              <td className="p-2">v{b.phienBan}{b.laMoiNhat && <span className="ml-1 text-xs text-emerald-700">(đang dùng)</span>}</td>
              <td className="p-2">{b.soVanBan ?? '—'}</td><td className="p-2">{hien(b.ngayNhan)}</td><td className="p-2 text-right">{b.soDong}</td>
              <td className="p-2">{ghi && !b.daHuy && <NutHuy url={`${API}/bao-cao`} bang="bc" id={b.id} ten={`báo cáo v${b.phienBan}`} />}</td>
            </tr>
          ))}
          {!ds.length && <tr><td colSpan={7} className="p-3 text-center text-muted-foreground">Chưa nhập báo cáo nào.</td></tr>}
        </tbody>
      </table>
    </div>
  )
}
