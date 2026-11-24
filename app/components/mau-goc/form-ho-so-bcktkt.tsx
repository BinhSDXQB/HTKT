'use client'

import { useEffect, useMemo, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ChevronRight, Save, FileDown, Scale, ClipboardCheck, AlertTriangle, CheckCircle2, Trash2, CalendarClock } from 'lucide-react'
import { kiemTraForm, cacTruongHien, chuoi, type DuLieuForm, type PhatHien, type GiaTri } from '@/lib/form-thong-minh/kiem-tra'
import { hienNgay } from '@/lib/form-thong-minh/ngay-lam-viec'
import { FORM_HO_SO_BCKTKT, xacDinhThamQuyenBcktkt, xetDienBcktkt, dieuKienXuatBcktkt } from '@/lib/mau-goc/nd217-bcktkt'
import { saveHoSoBcktkt, xoaHoSoBcktkt } from '@/app/actions/ho-so-bcktkt'
import type { BanGhiBcnckt } from '@/lib/mau-goc/may-chu-bcnckt'
import { TruongNhap, DongPhatHien } from './truong-nhap'

const BASE = '/dashboard/phong-qlhd-xd/ho-so-bcktkt'
const MAC_DINH: DuLieuForm = { loaiDuAn: 'dau_tu_cong', capQuyetDinhDauTu: 'ubnd_tinh', phamViTrinh: 'toan_bo', hs_vanBanDeNghi: true }

export function FormHoSoBcktkt({ banGhi }: { banGhi?: BanGhiBcnckt }) {
  const router = useRouter()
  const [d, setD] = useState<DuLieuForm>(banGhi?.hoSo ?? MAC_DINH)
  const [id, setId] = useState(banGhi?.id)
  const [updatedAt, setUpdatedAt] = useState(banGhi?.updatedAt)
  const [daSua, setDaSua] = useState(false)
  const [thongBao, setThongBao] = useState<{ loai: 'ok' | 'loi'; text: string } | null>(null)
  const [dangLuu, startLuu] = useTransition()
  // Bản đang hiển thị mới nhất: sửa tiếp trong lúc đang lưu thì không được đánh dấu "đã lưu" (Codex 24/11/2026).
  const dMoiNhat = useRef(d)
  useEffect(() => { dMoiNhat.current = d }, [d])

  const kq = useMemo(() => kiemTraForm(FORM_HO_SO_BCKTKT, d), [d])
  const tq = useMemo(() => xacDinhThamQuyenBcktkt(d), [d])
  const dien = useMemo(() => xetDienBcktkt(d), [d])
  const hien = useMemo(() => new Set(cacTruongHien(FORM_HO_SO_BCKTKT, d).map((t) => t.key)), [d])
  // Lỗi từng ô chỉ hiện khi ô đã được chạm, đã bấm Lưu, hoặc hồ sơ mở lại từ CSDL.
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
    const guiDi = d
    const r = await saveHoSoBcktkt({ id, updatedAt, hoSo: guiDi })
    if (!r.ok) { setThongBao({ loai: 'loi', text: r.error }); return }
    setDaSua(dMoiNhat.current !== guiDi); setUpdatedAt(r.updatedAt)
    setThongBao({ loai: 'ok', text: 'Đã lưu hồ sơ.' })
    if (!id) { setId(r.id); router.replace(`${BASE}/${r.id}`) } else router.refresh()
  })

  const xoa = () => {
    if (!id || !confirm('Xoá hồ sơ này? (xoá mềm, quản trị có thể khôi phục)')) return
    startLuu(async () => {
      const r = await xoaHoSoBcktkt(id)
      if (!r.ok) { setThongBao({ loai: 'loi', text: r.error ?? 'Không xoá được.' }); return }
      router.push(BASE)
    })
  }

  const mauKhoi = (ok: boolean | null) => ok === true ? 'border-emerald-300 bg-emerald-50 text-emerald-900' : ok === null ? 'border-slate-300 bg-slate-50 text-slate-700' : 'border-rose-300 bg-rose-50 text-rose-900'
  const chanXuat = !id ? ['Lưu hồ sơ trước.'] : daSua ? ['Có thay đổi chưa lưu — lưu trước để văn bản khớp hồ sơ.'] : dieuKienXuatBcktkt('06', d, kq.loi, kq.canhBao)
  const han = chuoi(d.hanTheoQuyTrinh)

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto">
      <nav className="text-xs text-slate-500 mb-3 flex flex-wrap items-center gap-1.5">
        <Link href="/dashboard/phong-qlhd-xd" className="hover:text-indigo-700">Phòng QLHĐ-XD</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <Link href={BASE} className="hover:text-indigo-700">Hồ sơ thẩm định BCKTKT</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-slate-700 font-medium">{banGhi ? banGhi.maBanGhi : 'Tiếp nhận mới'}</span>
      </nav>
      <h1 className="text-xl font-bold text-slate-900 mb-1">{(d.tenDuAn as string) || 'Hồ sơ thẩm định Báo cáo kinh tế - kỹ thuật'}</h1>
      <p className="text-sm text-slate-500 mb-4">Nhập theo văn bản đề nghị Mẫu số 04 Phụ lục I NĐ 217/2026. Sở thẩm định khi được UBND tỉnh (người quyết định đầu tư) giao chủ trì; kết quả theo Mẫu số 06.</p>

      <div className="grid lg:grid-cols-[1fr_360px] gap-5 items-start">
        <div className="space-y-4 min-w-0">
          {FORM_HO_SO_BCKTKT.nhom.filter((n) => !n.hienKhi || n.hienKhi(d)).map((n) => (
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
            <p className="text-[11px] text-slate-500">Lưu được cả khi còn lỗi nghiệp vụ (để ghi nhận hồ sơ bị trả lại). Lỗi sai định dạng thì chặn lưu.</p>
            {id && <button onClick={xoa} disabled={dangLuu} className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs text-slate-600 hover:bg-slate-50 flex items-center justify-center gap-1"><Trash2 className="w-3.5 h-3.5" /> Xoá hồ sơ</button>}
          </div>

          <div className={`rounded-xl border p-4 ${mauKhoi(tq.coQuan === 'so_duoc_giao' ? true : tq.coQuan === 'chua_du_thong_tin' ? null : false)}`}>
            <h3 className="font-semibold text-sm flex items-center gap-1.5 mb-1"><Scale className="w-4 h-4" /> Thẩm quyền thẩm định</h3>
            <p className="text-sm">{tq.noiDung}</p>
            <p className="text-[11px] opacity-70 mt-1">{tq.canCu}</p>
          </div>

          <div className={`rounded-xl border p-4 ${mauKhoi(dien.hopLe)}`}>
            <h3 className="font-semibold text-sm flex items-center gap-1.5 mb-1"><ClipboardCheck className="w-4 h-4" /> Diện lập Báo cáo kinh tế - kỹ thuật</h3>
            <p className="text-sm">{dien.noiDung}</p>
            <p className="text-[11px] opacity-70 mt-1">{dien.canCu}</p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <h3 className="font-semibold text-sm flex items-center gap-1.5 mb-1"><CalendarClock className="w-4 h-4" /> Thời hạn</h3>
            {han
              ? <p className="text-xs text-slate-700">Hạn thông báo theo quy trình của UBND tỉnh: <span className="font-semibold">{hienNgay(han)}</span></p>
              : <p className="text-xs text-slate-500">NĐ 217 không quy định thời hạn cho thẩm định của người quyết định đầu tư. Nhập hạn theo quy trình UBND tỉnh ở mục 5.</p>}
            <p className="text-[11px] text-slate-400 mt-1">Điều 73 khoản 4 điểm b NĐ 217/2026/NĐ-CP</p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <h3 className="font-semibold text-sm mb-2 flex items-center gap-1.5">
              {kq.loi.length === 0 && kq.canhBao.length === 0 ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <AlertTriangle className="w-4 h-4 text-amber-600" />}
              Kiểm tra: {kq.loi.length} lỗi · {kq.canhBao.length} cảnh báo
            </h3>
            <ul className="space-y-2 max-h-80 overflow-y-auto">
              {[...kq.loi, ...kq.canhBao, ...kq.thongTin.filter((x) => x.ma !== 'tham_quyen' && x.ma !== 'dien_bcktkt')].map((p, i) => <DongPhatHien key={p.ma + i} p={p} />)}
            </ul>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
            <h3 className="font-semibold text-sm flex items-center gap-1.5"><FileDown className="w-4 h-4" /> Xuất văn bản (.docx)</h3>
            {chanXuat.length === 0
              ? <a href={`/api/mau-goc/nd217/06?id=${id}`} className="block w-full px-3 py-1.5 rounded-lg border border-indigo-300 text-indigo-700 text-xs hover:bg-indigo-50 text-center">Mẫu 06 — Thông báo kết quả thẩm định BCKTKT</a>
              : <span title={chanXuat.join('\n')} className="block w-full px-3 py-1.5 rounded-lg border border-slate-200 text-slate-400 text-xs text-center cursor-not-allowed">Mẫu 06 — Thông báo kết quả thẩm định BCKTKT</span>}
            {chanXuat.length > 0 && <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">{chanXuat[0]}{chanXuat.length > 1 ? ` (+${chanXuat.length - 1})` : ''}</p>}
            <p className="text-[11px] text-slate-500">Mẫu 06 là mẫu THAM KHẢO; văn bản là DỰ THẢO, người ký kiểm tra lại trước khi phát hành.</p>
          </div>
        </aside>
      </div>
    </div>
  )
}
