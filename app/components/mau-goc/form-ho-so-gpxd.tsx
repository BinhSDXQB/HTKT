'use client'

import { useEffect, useMemo, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ChevronRight, Save, FileDown, Scale, CalendarClock, AlertTriangle, CheckCircle2, Trash2 } from 'lucide-react'
import { kiemTraForm, cacTruongHien, type DinhNghiaForm, type DuLieuForm, type PhatHien, type GiaTri } from '@/lib/form-thong-minh/kiem-tra'
import { hienNgay } from '@/lib/form-thong-minh/ngay-lam-viec'
import { FORM_HO_SO_GPXD, xacDinhThamQuyenGp, tinhMocGp, dieuKienXuatGpxd, mauCuaHoSo } from '@/lib/mau-goc/nd217-gpxd'
import { FORM_HO_SO_GPXD_DC, xacDinhThamQuyenDc, tinhMocDc, dieuKienXuatDc } from '@/lib/mau-goc/nd217-gpxd-dc'
import { saveHoSoGpxd, xoaHoSoGpxd } from '@/app/actions/ho-so-gpxd'
import { saveHoSoGpxdDc, xoaHoSoGpxdDc } from '@/app/actions/ho-so-gpxd-dc'
import type { BanGhiBcnckt } from '@/lib/mau-goc/may-chu-bcnckt'
import { TruongNhap, DongPhatHien } from './truong-nhap'

// Một form cho hai loại hồ sơ giấy phép xây dựng: cấp (Mẫu 01 → Mẫu 03/04) và điều chỉnh/gia hạn/cấp lại (Mẫu 02 →
// phụ lục Đ63 k3 c). Mỗi loại có định nghĩa form, quy tắc, action và mẫu xuất riêng.
type Moc = { ma: string; nhan: string; ngay: string | null; canCu: string; ghiChu?: string }
type CauHinh = {
  base: string; ten: string; moTa: string; form: DinhNghiaForm; macDinh: DuLieuForm
  thamQuyen: (d: DuLieuForm) => { coQuan: string; noiDung: string; canCu: string }
  moc: (d: DuLieuForm) => { moc: Moc[]; thieuLichNghi: boolean }
  mau: (d: DuLieuForm) => { ma: string; ten: string }
  chan: (ma: string, d: DuLieuForm, loi: PhatHien[], canhBao: PhatHien[]) => string[]
  luu: (input: { id?: string; updatedAt?: string; hoSo: unknown }) => Promise<{ ok: true; id: string; updatedAt: string } | { ok: false; error: string }>
  xoa: (id: string) => Promise<{ ok: boolean; error?: string }>
}

const CAU_HINH: Record<'cap' | 'dc', CauHinh> = {
  cap: {
    base: '/dashboard/phong-qlhd-xd/ho-so-gpxd', ten: 'Hồ sơ cấp giấy phép xây dựng', form: FORM_HO_SO_GPXD,
    moTa: 'Nhập theo đơn Mẫu số 01 Phụ lục II NĐ 217/2026: cấp mới, sửa chữa, cải tạo, di dời (công trình không theo tuyến / theo tuyến). Hệ thống kiểm thẩm quyền, miễn phép, hồ sơ, điều kiện, thời hạn và xuất giấy phép Mẫu số 03 hoặc 04.',
    macDinh: { hinhThucNop: 'truc_tuyen', loaiCapPhep: 'moi', loaiCongTrinhGp: 'khong_theo_tuyen', nhomDacThu: 'thong_thuong', loaiChuDauTu: 'to_chuc', hs_don: true },
    thamQuyen: xacDinhThamQuyenGp, moc: tinhMocGp,
    mau: (d) => (mauCuaHoSo(d) === 'pl2-03' ? { ma: 'pl2-03', ten: 'Mẫu 03 PL II — Giấy phép xây dựng mới' } : { ma: 'pl2-04', ten: 'Mẫu 04 PL II — Giấy phép sửa chữa, cải tạo, di dời' }),
    chan: (ma, d, l, c) => dieuKienXuatGpxd(ma as 'pl2-03' | 'pl2-04', d, l, c),
    luu: saveHoSoGpxd, xoa: xoaHoSoGpxd,
  },
  dc: {
    base: '/dashboard/phong-qlhd-xd/ho-so-gpxd-dieu-chinh', ten: 'Hồ sơ điều chỉnh, gia hạn, cấp lại GPXD', form: FORM_HO_SO_GPXD_DC,
    moTa: 'Nhập theo đơn Mẫu số 02 Phụ lục II NĐ 217/2026. Hệ thống kiểm thẩm quyền, trường hợp điều chỉnh/gia hạn/cấp lại, hồ sơ, thời hạn và xuất phụ lục điều chỉnh/gia hạn kèm giấy phép (Điều 63 khoản 3 điểm c).',
    macDinh: { hinhThucNop: 'truc_tuyen', loaiDeNghi: 'dieu_chinh', loaiChuDauTu: 'to_chuc', coQuanCapGp: 'so_xay_dung', hs_don: true },
    thamQuyen: xacDinhThamQuyenDc, moc: tinhMocDc,
    mau: () => ({ ma: 'pl2-dc', ten: 'Phụ lục điều chỉnh/gia hạn giấy phép' }),
    chan: (_ma, d, l, c) => dieuKienXuatDc('pl2-dc', d, l, c),
    luu: saveHoSoGpxdDc, xoa: xoaHoSoGpxdDc,
  },
}

export function FormHoSoGpxd({ banGhi, loai = 'cap' }: { banGhi?: BanGhiBcnckt; loai?: 'cap' | 'dc' }) {
  const ch = CAU_HINH[loai]
  const BASE = ch.base
  const router = useRouter()
  const [d, setD] = useState<DuLieuForm>(banGhi?.hoSo ?? ch.macDinh)
  const [id, setId] = useState(banGhi?.id)
  const [updatedAt, setUpdatedAt] = useState(banGhi?.updatedAt)
  const [daSua, setDaSua] = useState(false)
  const [thongBao, setThongBao] = useState<{ loai: 'ok' | 'loi'; text: string } | null>(null)
  const [dangLuu, startLuu] = useTransition()
  // Sửa tiếp trong lúc đang lưu thì không được đánh dấu "đã lưu".
  const dMoiNhat = useRef(d)
  useEffect(() => { dMoiNhat.current = d }, [d])

  const kq = useMemo(() => kiemTraForm(ch.form, d), [ch, d])
  const tq = useMemo(() => ch.thamQuyen(d), [ch, d])
  const moc = useMemo(() => ch.moc(d), [ch, d])
  const hien = useMemo(() => new Set(cacTruongHien(ch.form, d).map((t) => t.key)), [ch, d])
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
    const r = await ch.luu({ id, updatedAt, hoSo: guiDi })
    if (!r.ok) { setThongBao({ loai: 'loi', text: r.error }); return }
    setDaSua(dMoiNhat.current !== guiDi); setUpdatedAt(r.updatedAt)
    setThongBao({ loai: 'ok', text: 'Đã lưu hồ sơ.' })
    if (!id) { setId(r.id); router.replace(`${BASE}/${r.id}`) } else router.refresh()
  })

  const xoa = () => {
    if (!id || !confirm('Xoá hồ sơ này? (xoá mềm, quản trị có thể khôi phục)')) return
    startLuu(async () => {
      const r = await ch.xoa(id)
      if (!r.ok) { setThongBao({ loai: 'loi', text: r.error ?? 'Không xoá được.' }); return }
      router.push(BASE)
    })
  }

  const tqMau = tq.coQuan === 'so_xay_dung' ? 'border-emerald-300 bg-emerald-50 text-emerald-900' : tq.coQuan === 'chua_du_thong_tin' ? 'border-slate-300 bg-slate-50 text-slate-700' : 'border-rose-300 bg-rose-50 text-rose-900'
  const mau = ch.mau(d)
  const chanXuat = !id ? ['Lưu hồ sơ trước.'] : daSua ? ['Có thay đổi chưa lưu — lưu trước để văn bản khớp hồ sơ.'] : ch.chan(mau.ma, d, kq.loi, kq.canhBao)

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto">
      <nav className="text-xs text-slate-500 mb-3 flex flex-wrap items-center gap-1.5">
        <Link href="/dashboard/phong-qlhd-xd" className="hover:text-indigo-700">Phòng QLHĐ-XD</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <Link href={BASE} className="hover:text-indigo-700">{ch.ten}</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-slate-700 font-medium">{banGhi ? banGhi.maBanGhi : 'Tiếp nhận mới'}</span>
      </nav>
      <h1 className="text-xl font-bold text-slate-900 mb-1">{(d.tenCongTrinh as string) || ch.ten}</h1>
      <p className="text-sm text-slate-500 mb-4">{ch.moTa}</p>

      <div className="grid lg:grid-cols-[1fr_360px] gap-5 items-start">
        <div className="space-y-4 min-w-0">
          {ch.form.nhom.filter((n) => !n.hienKhi || n.hienKhi(d)).map((n) => (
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
            <p className="text-[11px] text-slate-500">Lưu được cả khi còn lỗi nghiệp vụ (để ghi nhận hồ sơ không cấp). Lỗi sai định dạng thì chặn lưu.</p>
            {id && <button onClick={xoa} disabled={dangLuu} className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs text-slate-600 hover:bg-slate-50 flex items-center justify-center gap-1"><Trash2 className="w-3.5 h-3.5" /> Xoá hồ sơ</button>}
          </div>

          <div className={`rounded-xl border p-4 ${tqMau}`}>
            <h3 className="font-semibold text-sm flex items-center gap-1.5 mb-1"><Scale className="w-4 h-4" /> Thẩm quyền giải quyết</h3>
            <p className="text-sm">{tq.noiDung}</p>
            <p className="text-[11px] opacity-70 mt-1">{tq.canCu}</p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <h3 className="font-semibold text-sm flex items-center gap-1.5 mb-2"><CalendarClock className="w-4 h-4" /> Mốc thời hạn (dự kiến)</h3>
            {moc.moc.length === 0 ? <p className="text-xs text-slate-500">Nhập ngày tiếp nhận để tính hạn.</p> : (
              <ul className="space-y-1.5">
                {moc.moc.map((m) => (
                  <li key={m.ma} className="text-xs">
                    <div className="flex justify-between gap-2"><span className="text-slate-700">{m.nhan}</span><span className="font-semibold whitespace-nowrap">{hienNgay(m.ngay)}</span></div>
                    <div className="text-[11px] text-slate-400">{m.canCu}{m.ghiChu ? ` · ${m.ghiChu}` : ''}</div>
                  </li>
                ))}
              </ul>
            )}
            {moc.thieuLichNghi && <p className="mt-2 text-[11px] text-amber-700">Chưa trừ Tết Âm lịch và ngày nghỉ bù, nên phải đối chiếu lịch nghỉ chính thức.</p>}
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
            {chanXuat.length === 0
              ? <a href={`/api/mau-goc/nd217/${mau.ma}?id=${id}`} className="block w-full px-3 py-1.5 rounded-lg border border-indigo-300 text-indigo-700 text-xs hover:bg-indigo-50 text-center">{mau.ten}</a>
              : <span title={chanXuat.join('\n')} className="block w-full px-3 py-1.5 rounded-lg border border-slate-200 text-slate-400 text-xs text-center cursor-not-allowed">{mau.ten}</span>}
            {chanXuat.length > 0 && <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">{chanXuat[0]}{chanXuat.length > 1 ? ` (+${chanXuat.length - 1})` : ''}</p>}
            <p className="text-[11px] text-slate-500">Văn bản là DỰ THẢO theo mẫu gốc; người ký kiểm tra trước khi phát hành (giấy phép: đóng dấu bản vẽ theo Mẫu 06).</p>
          </div>
        </aside>
      </div>
    </div>
  )
}
