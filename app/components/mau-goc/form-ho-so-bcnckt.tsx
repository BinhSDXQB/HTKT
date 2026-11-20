'use client'

import { useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ChevronRight, Save, FileDown, Scale, CalendarClock, AlertTriangle, Info, CheckCircle2, Trash2 } from 'lucide-react'
import { kiemTraForm, cacTruongHien, type DuLieuForm, type TruongForm, type PhatHien, type GiaTri } from '@/lib/form-thong-minh/kiem-tra'
import { hienNgay } from '@/lib/form-thong-minh/ngay-lam-viec'
import { FORM_HO_SO_BCNCKT, xacDinhThamQuyen, tinhLichTrinh, dieuKienXuat, laChuTriMau08, type MauXuat } from '@/lib/mau-goc/nd217-bcnckt'
import { saveHoSoBcnckt, xoaHoSoBcnckt } from '@/app/actions/ho-so-bcnckt'
import type { BanGhiBcnckt } from '@/lib/mau-goc/may-chu-bcnckt'

const BASE = '/dashboard/phong-qlhd-xd/ho-so-bcnckt'
const MAC_DINH: DuLieuForm = { hinhThucNop: 'truc_tiep', hinhThucThamDinh: 'co_quan', phamViTrinh: 'toan_bo' }
const o = 'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white'

const MAU_XUAT: { mau: MauXuat; ten: string }[] = [
  { mau: '15', ten: 'Mẫu 15 — Phiếu bổ sung hồ sơ' },
  { mau: '16', ten: 'Mẫu 16 — Phiếu tạm dừng thẩm định' },
  { mau: '03', ten: 'Mẫu 03 — Thông báo kết quả thẩm định' },
  { mau: '08', ten: 'Mẫu 08 — Thông báo kết quả (Sở được giao chủ trì)' },
]

const THAM_QUYEN_MAU: Record<string, string> = {
  so_xay_dung: 'border-emerald-300 bg-emerald-50 text-emerald-900',
  chua_du_thong_tin: 'border-slate-300 bg-slate-50 text-slate-700',
}

function TruongNhap({ t, v, loi, onChange }: { t: TruongForm; v: GiaTri; loi?: PhatHien; onChange: (v: GiaTri) => void }) {
  const id = `f_${t.key}`
  const batBuoc = t.batBuoc
  const nhan = (
    <label htmlFor={id} className="block text-sm font-medium text-slate-700 mb-1">
      {t.label}{batBuoc && <span className="text-rose-600"> *</span>}{t.donVi && <span className="text-slate-400 font-normal"> ({t.donVi})</span>}
    </label>
  )
  const phu = (
    <>
      {t.goiY && <p className="mt-1 text-xs text-slate-500">{t.goiY}</p>}
      {(t.canCu || t.viTriMau) && <p className="mt-0.5 text-[11px] text-slate-400">{[t.viTriMau, t.canCu].filter(Boolean).join(' · ')}</p>}
      {loi && <p className="mt-1 text-xs text-rose-700">{loi.noiDung}</p>}
    </>
  )
  const vien = loi ? ' border-rose-400' : ''
  if (t.kieu === 'checkbox') {
    return (
      <div className="sm:col-span-2">
        <label className="flex items-start gap-2 text-sm text-slate-700 cursor-pointer">
          <input id={id} type="checkbox" className="mt-0.5 h-4 w-4 accent-indigo-600" checked={v === true} onChange={(e) => onChange(e.target.checked)} />
          <span>{t.label}{t.canCu && <span className="block text-[11px] text-slate-400">{t.canCu}</span>}</span>
        </label>
        {loi && <p className="mt-1 text-xs text-rose-700">{loi.noiDung}</p>}
      </div>
    )
  }
  if (t.kieu === 'radio') {
    return (
      <div className="sm:col-span-2">
        {nhan}
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {t.luaChon?.map((lc) => (
            <label key={lc.value} className="flex items-center gap-1.5 text-sm cursor-pointer">
              <input type="radio" name={id} className="accent-indigo-600" checked={v === lc.value} onChange={() => onChange(lc.value)} /> {lc.label}
            </label>
          ))}
        </div>
        {phu}
      </div>
    )
  }
  if (t.kieu === 'multiselect') {
    const ds = Array.isArray(v) ? v : []
    return (
      <div className="sm:col-span-2">
        {nhan}
        <div className="grid sm:grid-cols-2 gap-1">
          {t.luaChon?.map((lc) => (
            <label key={lc.value} className="flex items-center gap-1.5 text-sm cursor-pointer">
              <input type="checkbox" className="accent-indigo-600" checked={ds.includes(lc.value)}
                onChange={(e) => onChange(e.target.checked ? [...ds, lc.value] : ds.filter((x) => x !== lc.value))} /> {lc.label}
            </label>
          ))}
        </div>
        {phu}
      </div>
    )
  }
  if (t.kieu === 'select') {
    return (
      <div className="sm:col-span-2">
        {nhan}
        <select id={id} className={o + vien} value={typeof v === 'string' ? v : ''} onChange={(e) => onChange(e.target.value)}>
          <option value="">— Chọn —</option>
          {t.luaChon?.map((lc) => <option key={lc.value} value={lc.value}>{lc.label}</option>)}
        </select>
        {phu}
      </div>
    )
  }
  if (t.kieu === 'textarea') {
    return (
      <div className="sm:col-span-2">
        {nhan}
        <textarea id={id} rows={3} className={o + vien} value={v == null ? '' : String(v)} onChange={(e) => onChange(e.target.value)} />
        {phu}
      </div>
    )
  }
  return (
    <div>
      {nhan}
      <input id={id} className={o + vien} type={t.kieu === 'date' ? 'date' : 'text'} inputMode={t.kieu === 'number' || t.kieu === 'mst' ? 'numeric' : undefined}
        value={v == null ? '' : String(v)} onChange={(e) => onChange(e.target.value)} />
      {phu}
    </div>
  )
}

function DongPhatHien({ p }: { p: PhatHien }) {
  const Icon = p.mucDo === 'loi' ? AlertTriangle : p.mucDo === 'canh_bao' ? AlertTriangle : Info
  const mau = p.mucDo === 'loi' ? 'text-rose-700' : p.mucDo === 'canh_bao' ? 'text-amber-700' : 'text-sky-700'
  return (
    <li className={`flex gap-2 text-xs ${mau}`}>
      <Icon className="w-3.5 h-3.5 mt-0.5 shrink-0" />
      <span>
        {p.truong ? <a href={`#f_${p.truong}`} className="hover:underline">{p.noiDung}</a> : p.noiDung}
        {p.canCu && <span className="block text-slate-400">{p.canCu}</span>}
      </span>
    </li>
  )
}

export function FormHoSoBcnckt({ banGhi }: { banGhi?: BanGhiBcnckt }) {
  const router = useRouter()
  const [d, setD] = useState<DuLieuForm>(banGhi?.hoSo ?? MAC_DINH)
  const [id, setId] = useState(banGhi?.id)
  const [updatedAt, setUpdatedAt] = useState(banGhi?.updatedAt)
  const [daSua, setDaSua] = useState(false)
  const [thongBao, setThongBao] = useState<{ loai: 'ok' | 'loi'; text: string } | null>(null)
  const [dangLuu, startLuu] = useTransition()

  const kq = useMemo(() => kiemTraForm(FORM_HO_SO_BCNCKT, d), [d])
  const tq = useMemo(() => xacDinhThamQuyen(d), [d])
  const lt = useMemo(() => tinhLichTrinh(d), [d])
  const hien = useMemo(() => new Set(cacTruongHien(FORM_HO_SO_BCNCKT, d).map((t) => t.key)), [d])
  // Lỗi từng ô chỉ hiện khi ô đã được chạm, đã bấm Lưu, hoặc hồ sơ mở lại từ CSDL — tránh tô đỏ cả form trống.
  const [daCham, setDaCham] = useState<Set<string>>(new Set())
  const [hienHet, setHienHet] = useState(!!banGhi)
  const loiTheoTruong = useMemo(() => {
    const m = new Map<string, PhatHien>()
    for (const l of kq.loi) if (l.truong && !m.has(l.truong) && (hienHet || daCham.has(l.truong))) m.set(l.truong, l)
    return m
  }, [kq, daCham, hienHet])

  const dat = (k: string, v: GiaTri) => {
    setD((x) => ({ ...x, [k]: v })); setDaSua(true); setThongBao(null)
    setDaCham((s) => (s.has(k) ? s : new Set(s).add(k)))
  }

  const luu = () => startLuu(async () => {
    setHienHet(true)
    const r = await saveHoSoBcnckt({ id, updatedAt, hoSo: d })
    if (!r.ok) { setThongBao({ loai: 'loi', text: r.error }); return }
    setDaSua(false); setUpdatedAt(r.updatedAt)
    setThongBao({ loai: 'ok', text: 'Đã lưu hồ sơ.' })
    if (!id) { setId(r.id); router.replace(`${BASE}/${r.id}`) } else router.refresh()
  })

  const xoa = () => {
    if (!id || !confirm('Xoá hồ sơ này? (xoá mềm, quản trị có thể khôi phục)')) return
    startLuu(async () => {
      const r = await xoaHoSoBcnckt(id)
      if (!r.ok) { setThongBao({ loai: 'loi', text: r.error ?? 'Không xoá được.' }); return }
      router.push(BASE)
    })
  }

  const tqMau = THAM_QUYEN_MAU[tq.coQuan] ?? 'border-rose-300 bg-rose-50 text-rose-900'

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto">
      <nav className="text-xs text-slate-500 mb-3 flex flex-wrap items-center gap-1.5">
        <Link href="/dashboard/phong-qlhd-xd" className="hover:text-indigo-700">Phòng QLHĐ-XD</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <Link href={BASE} className="hover:text-indigo-700">Hồ sơ thẩm định BCNCKT</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-slate-700 font-medium">{banGhi ? banGhi.maBanGhi : 'Tiếp nhận mới'}</span>
      </nav>
      <h1 className="text-xl font-bold text-slate-900 mb-1">{(d.tenDuAn as string) || 'Hồ sơ thẩm định Báo cáo nghiên cứu khả thi'}</h1>
      <p className="text-sm text-slate-500 mb-4">Nhập theo Tờ trình Mẫu số 01 Phụ lục I NĐ 217/2026. Mục chỉ hiện khi dự án thuộc trường hợp đó; hệ thống kiểm tra ngay khi nhập.</p>

      <div className="grid lg:grid-cols-[1fr_360px] gap-5 items-start">
        <div className="space-y-4 min-w-0">
          {FORM_HO_SO_BCNCKT.nhom.filter((n) => !n.hienKhi || n.hienKhi(d)).map((n) => (
            <section key={n.key} className="rounded-xl border border-slate-200 bg-white p-4">
              <h2 className="font-semibold text-slate-800">{n.tieuDe}</h2>
              {n.moTa && <p className="text-xs text-slate-500 mb-3">{n.moTa}</p>}
              <div className="grid sm:grid-cols-2 gap-3">
                {n.truong.filter((t) => hien.has(t.key)).map((t) => (
                  <TruongNhap key={t.key} t={{ ...t, batBuoc: t.batBuoc || (t.batBuocKhi ? t.batBuocKhi(d) : false) }} v={d[t.key]} loi={loiTheoTruong.get(t.key)} onChange={(v) => dat(t.key, v)} />
                ))}
              </div>
            </section>
          ))}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
            <button onClick={luu} disabled={dangLuu} className="w-full px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm hover:bg-indigo-700 disabled:opacity-60 flex items-center justify-center gap-1.5">
              <Save className="w-4 h-4" /> {dangLuu ? 'Đang lưu…' : daSua || !id ? 'Lưu hồ sơ' : 'Đã lưu'}
            </button>
            {thongBao && <p className={`text-xs ${thongBao.loai === 'ok' ? 'text-emerald-700' : 'text-rose-700'}`}>{thongBao.text}</p>}
            <p className="text-[11px] text-slate-500">Lưu được cả khi còn lỗi nghiệp vụ (để ghi nhận hồ sơ bị từ chối). Lỗi sai định dạng thì chặn lưu.</p>
            {id && <button onClick={xoa} disabled={dangLuu} className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs text-slate-600 hover:bg-slate-50 flex items-center justify-center gap-1"><Trash2 className="w-3.5 h-3.5" /> Xoá hồ sơ</button>}
          </div>

          <div className={`rounded-xl border p-4 ${tqMau}`}>
            <h3 className="font-semibold text-sm flex items-center gap-1.5 mb-1"><Scale className="w-4 h-4" /> Thẩm quyền thẩm định</h3>
            <p className="text-sm">{tq.noiDung}</p>
            <p className="text-[11px] opacity-70 mt-1">{tq.canCu}</p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <h3 className="font-semibold text-sm flex items-center gap-1.5 mb-2"><CalendarClock className="w-4 h-4" /> Mốc thời hạn (dự kiến)</h3>
            {lt.moc.length === 0 ? <p className="text-xs text-slate-500">Nhập ngày tiếp nhận, nhóm dự án và cấp công trình để tính hạn.</p> : (
              <ul className="space-y-1.5">
                {lt.moc.map((m) => (
                  <li key={m.ma} className="text-xs">
                    <div className="flex justify-between gap-2"><span className="text-slate-700">{m.nhan}</span><span className="font-semibold whitespace-nowrap">{hienNgay(m.ngay)}</span></div>
                    <div className="text-[11px] text-slate-400">{m.canCu}{m.ghiChu ? ` · ${m.ghiChu}` : ''}</div>
                  </li>
                ))}
              </ul>
            )}
            {lt.thieuLichNghi && <p className="mt-2 text-[11px] text-amber-700">Chưa trừ Tết Âm lịch và ngày nghỉ bù, nên phải đối chiếu lịch nghỉ chính thức.</p>}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <h3 className="font-semibold text-sm mb-2 flex items-center gap-1.5">
              {kq.loi.length === 0 && kq.canhBao.length === 0 ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <AlertTriangle className="w-4 h-4 text-amber-600" />}
              Kiểm tra: {kq.loi.length} lỗi · {kq.canhBao.length} cảnh báo
            </h3>
            <ul className="space-y-2 max-h-80 overflow-y-auto">
              {[...kq.loi, ...kq.canhBao, ...kq.thongTin.filter((x) => x.ma !== 'tham_quyen')].map((p, i) => <DongPhatHien key={p.ma + i} p={p} />)}
            </ul>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
            <h3 className="font-semibold text-sm flex items-center gap-1.5"><FileDown className="w-4 h-4" /> Xuất văn bản (.docx)</h3>
            {MAU_XUAT.filter(({ mau }) => mau !== '08' || laChuTriMau08(d)).map(({ mau, ten }) => {
              const chan = !id ? ['Lưu hồ sơ trước.'] : daSua ? ['Có thay đổi chưa lưu — lưu trước để văn bản khớp hồ sơ.'] : dieuKienXuat(mau, d, kq.loi, kq.canhBao)
              return (
                <div key={mau}>
                  {chan.length === 0
                    ? <a href={`/api/mau-goc/nd217/${mau}?id=${id}`} className="block w-full px-3 py-1.5 rounded-lg border border-indigo-300 text-indigo-700 text-xs hover:bg-indigo-50 text-center">{ten}</a>
                    : <span title={chan.join('\n')} className="block w-full px-3 py-1.5 rounded-lg border border-slate-200 text-slate-400 text-xs text-center cursor-not-allowed">{ten}</span>}
                  {chan.length > 0 && <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">{chan[0]}{chan.length > 1 ? ` (+${chan.length - 1})` : ''}</p>}
                </div>
              )
            })}
            <p className="text-[11px] text-slate-500">Văn bản là DỰ THẢO theo mẫu gốc; người ký kiểm tra lại trước khi phát hành.</p>
          </div>
        </aside>
      </div>
    </div>
  )
}
