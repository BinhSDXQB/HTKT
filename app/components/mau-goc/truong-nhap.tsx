'use client'

import { AlertTriangle, Info } from 'lucide-react'
import type { TruongForm, PhatHien, GiaTri } from '@/lib/form-thong-minh/kiem-tra'

// Ô nhập và dòng phát hiện dùng chung cho các form hồ sơ mẫu gốc (BCNCKT, BCKTKT).

const o = 'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white'

export function TruongNhap({ t, v, loi, onChange }: { t: TruongForm; v: GiaTri; loi?: PhatHien; onChange: (v: GiaTri) => void }) {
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

export function DongPhatHien({ p }: { p: PhatHien }) {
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
