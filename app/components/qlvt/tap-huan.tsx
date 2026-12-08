'use client'

/**
 * QV-02 / VT-02: giao diện tập huấn lái xe KDVT. Máy chủ kiểm lại mọi dữ liệu (tap-huan-vao) và quyền; CSDL kiểm ràng
 * buộc bằng trigger 060. Số định danh nhận từ máy chủ đã che với người không phụ trách.
 */
import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Loader2, Plus, Printer, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { hienNgay } from '@/lib/form-thong-minh/ngay-lam-viec'
import { NHAN_TRANG_THAI_DOT, type TrangThaiDot } from '@/lib/qlvt/tap-huan-vao'

type Dl = Record<string, string>
export type Quyen = { xem: boolean; ghi: boolean; congNhan: boolean; phuTrach: boolean; giao: boolean }

async function gui(url: string, method: 'POST' | 'PUT', body: unknown): Promise<{ loi: string | null; canhBao: string[]; dl: Record<string, unknown> }> {
  try {
    const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const j = (await r.json().catch(() => ({}))) as Record<string, unknown>
    // Chỉ hỏi và gửi lại MỘT lần; đã gửi kèm xác nhận mà máy chủ vẫn trả mã này thì báo lỗi.
    if (!r.ok && j.ma === 'CAN_XAC_NHAN_LICH_NGHI' && body && typeof body === 'object'
      && (body as Record<string, unknown>).xacNhanLichNghi !== true && window.confirm(`${String(j.error ?? '')}\n\nBấm OK nếu đã tự kiểm lịch nghỉ lễ, Tết và vẫn muốn lưu.`)) {
      return gui(url, method, { ...(body as Record<string, unknown>), xacNhanLichNghi: true })
    }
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

function O({ nhan, k, d, set, type = 'text', w = 'w-full', placeholder }: {
  nhan: string; k: string; d: Dl; set: (d: Dl) => void; type?: string; w?: string; placeholder?: string
}) {
  return (
    <label className="text-xs text-muted-foreground space-y-1 block">
      <span>{nhan}</span>
      <Input className={`${w} h-8 text-sm text-foreground`} type={type} value={d[k] ?? ''} placeholder={placeholder}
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

function useGui() {
  const router = useRouter()
  const [dang, setDang] = useState(false)
  const [loi, setLoi] = useState<string | null>(null)
  const [canhBao, setCanhBao] = useState<string[]>([])
  async function chay(url: string, method: 'POST' | 'PUT', body: unknown, xong?: (dl: Record<string, unknown>) => void) {
    setDang(true); setLoi(null); setCanhBao([])
    const r = await gui(url, method, body)
    setDang(false); setLoi(r.loi); setCanhBao(r.canhBao)
    if (!r.loi) { xong?.(r.dl); router.refresh() }
    return !r.loi
  }
  return { dang, loi, canhBao, chay }
}

// ── Form đợt ────────────────────────────────────────────────────────────────────────────────────────────────
const TRUONG_DOT_TRONG: Dl = {
  ten: '', ngayBatDau: '', ngayKetThuc: '', diaDiem: '', hinhThuc: 'TRUC_TIEP', kinhPhiHocVien: '', donViPhoiHop: '',
  soVbDeNghi: '', ngayVbDeNghi: '', soVbThongBao: '', ngayThongBao: '', soQdToChuc: '', ngayQdToChuc: '',
  ngayBienBanTongKet: '', noiLuuHoSo: '', ghiChu: '',
}

export function FormDot({ dotId, banDau }: { dotId?: string; banDau?: Dl }) {
  const router = useRouter()
  const [mo, setMo] = useState(false)
  const [d, setD] = useState<Dl>({ ...TRUONG_DOT_TRONG, ...(banDau ?? {}) })
  const g = useGui()
  if (!mo) {
    return <Button size="sm" variant={dotId ? 'outline' : 'default'} onClick={() => setMo(true)}>{dotId ? 'Sửa thông tin đợt' : <><Plus className="h-4 w-4 mr-1" />Tạo đợt tập huấn</>}</Button>
  }
  return (
    <div className="rounded-lg border p-4 space-y-3 bg-card">
      <div className="flex items-center justify-between">
        <h3 className="font-medium">{dotId ? 'Sửa thông tin đợt' : 'Đợt tập huấn mới'}</h3>
        <button onClick={() => setMo(false)} aria-label="Đóng"><X className="h-4 w-4" /></button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <O nhan="Tên đợt *" k="ten" d={d} set={setD} placeholder="Khoá 02-2026" />
        <O nhan="Ngày bắt đầu *" k="ngayBatDau" d={d} set={setD} type="date" />
        <O nhan="Ngày kết thúc *" k="ngayKetThuc" d={d} set={setD} type="date" />
        <O nhan="Địa điểm (nơi tập huấn in trên GCN)" k="diaDiem" d={d} set={setD} />
        <Chon nhan="Hình thức" k="hinhThuc" d={d} set={setD} ds={[['TRUC_TIEP', 'Trực tiếp'], ['TRUC_TUYEN', 'Trực tuyến']]} />
        <O nhan="Kinh phí / học viên (đồng)" k="kinhPhiHocVien" d={d} set={setD} type="number" />
        <O nhan="Đơn vị phối hợp (trường, cơ sở đào tạo)" k="donViPhoiHop" d={d} set={setD} />
        <O nhan="Số VB đề nghị của đơn vị phối hợp" k="soVbDeNghi" d={d} set={setD} />
        <O nhan="Ngày VB đề nghị" k="ngayVbDeNghi" d={d} set={setD} type="date" />
        <O nhan="Số VB thông báo kế hoạch" k="soVbThongBao" d={d} set={setD} />
        <O nhan="Ngày thông báo (trước 30 ngày)" k="ngayThongBao" d={d} set={setD} type="date" />
        <O nhan="Số QĐ tổ chức" k="soQdToChuc" d={d} set={setD} />
        <O nhan="Ngày QĐ tổ chức" k="ngayQdToChuc" d={d} set={setD} type="date" />
        <O nhan="Ngày biên bản tổng kết" k="ngayBienBanTongKet" d={d} set={setD} type="date" />
        <O nhan="Nơi lưu hồ sơ giấy" k="noiLuuHoSo" d={d} set={setD} />
      </div>
      <O nhan="Ghi chú" k="ghiChu" d={d} set={setD} />
      <ThongBao loi={g.loi} canhBao={g.canhBao} />
      <Button size="sm" disabled={g.dang} onClick={() => g.chay(dotId ? `/api/qlvt/tap-huan/${dotId}` : '/api/qlvt/tap-huan', dotId ? 'PUT' : 'POST', rong(d),
        (dl) => { if (!dotId && typeof dl.id === 'string') router.push(`/dashboard/phong-ql-vt/tap-huan/${dl.id}`) })}>
        {g.dang && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}Lưu
      </Button>
    </div>
  )
}

// ── Chi tiết đợt ────────────────────────────────────────────────────────────────────────────────────────────
type Lop = { id: string; ten: string; chuyenNganh: string; tongGioHoc: number; canBoTapHuan: string[]; soHocVien: number }
type DangKy = { id: string; tenDonVi: string; soGiayPhepKd: string | null; ngayNhanDanhSach: string }
type HocVien = {
  id: string; hoTen: string; ngaySinh: string | null; diaChiThuongTru: string | null; soDinhDanh: string | null; lopId: string | null
  dangKyId: string | null; soGioDu: number | null; ghiChu: string | null; dinhChi: boolean; daKhoa: boolean
}
type KetQua = { id: string; hocVienId: string; lan: number; ngayKiemTra: string; diem: number; qdCongNhanId: string | null; soQd: string | null; nhapBoiId: string | null; daHuy: boolean }
type Qd = { id: string; soQd: string; ngayQd: string; nguoiKy: string | null; soKetQua: number }
type Gcn = { id: string; ketQuaId: string; soGcn: string; ngayCap: string; giaTriDen: string; daThuHoi: boolean; lyDoThuHoi: string | null }
export type DuLieuDot = {
  dot: { id: string; ten: string; ngayBatDau: string; ngayKetThuc: string; trangThai: TrangThaiDot; daChot: boolean } & Record<string, unknown>
  lop: Lop[]; dangKy: DangKy[]; hocVien: HocVien[]; ketQua: KetQua[]; qd: Qd[]; gcn: Gcn[]
  ngaySomNhatKiemTraLai: string | null; thieuLichNghi: boolean
}

const TEN_CN: Record<string, string> = { CHUNG: 'Chung', HANG_HOA: 'Hàng hoá', HANH_KHACH: 'Hành khách' }

export function ChiTietDot({ dl, quyen, userId }: { dl: DuLieuDot; quyen: Quyen; userId: string }) {
  const { dot, lop, dangKy, hocVien, ketQua, qd, gcn } = dl
  const url = `/api/qlvt/tap-huan/${dot.id}`
  const g = useGui()
  const [lopMoi, setLopMoi] = useState<Dl>({ ten: '', chuyenNganh: 'CHUNG', tongGioHoc: '22', canBo: '' })
  const [dkMoi, setDkMoi] = useState<Dl>({ tenDonVi: '', soGiayPhepKd: '', ngayNhanDanhSach: '' })
  const [hvMoi, setHvMoi] = useState<Dl>({ hoTen: '', ngaySinh: '', diaChiThuongTru: '', soDinhDanh: '', lopId: '', dangKyId: '', soGioDu: '' })
  const [diem, setDiem] = useState<Record<string, Dl>>({})
  const [chon, setChon] = useState<Set<string>>(new Set())
  const [qdMoi, setQdMoi] = useState<Dl>({ soQd: '', ngayQd: '', nguoiKy: '' })
  const [gcnMoi, setGcnMoi] = useState<Dl>({ ngayCap: '', nguoiKy: '' })
  const [chonGcn, setChonGcn] = useState<Set<string>>(new Set())

  const kqTheoHv = useMemo(() => {
    const m = new Map<string, KetQua[]>()
    for (const k of ketQua) m.set(k.hocVienId, [...(m.get(k.hocVienId) ?? []), k])
    return m
  }, [ketQua])
  const gcnTheoKq = useMemo(() => new Map(gcn.filter((x) => !x.daThuHoi).map((x) => [x.ketQuaId, x])), [gcn])
  const tenLop = (id: string | null) => lop.find((l) => l.id === id)?.ten ?? '—'
  const lopChon: [string, string][] = [['', '— chưa xếp —'], ...lop.map((l): [string, string] => [l.id, l.ten])]
  const dkChon: [string, string][] = [['', '— tự đăng ký —'], ...dangKy.map((x): [string, string] => [x.id, x.tenDonVi])]

  // Kết quả cuối, chưa công nhận, chưa huỷ, không do mình nhập → chọn để công nhận
  const choCongNhan = hocVien.flatMap((h) => {
    const ds = kqTheoHv.get(h.id) ?? []
    const cuoi = ds[ds.length - 1]
    return cuoi && !cuoi.qdCongNhanId && !cuoi.daHuy ? [{ h, k: cuoi }] : []
  })
  const choCapGcn = hocVien.flatMap((h) => (kqTheoHv.get(h.id) ?? []).filter((k) => k.qdCongNhanId && k.diem >= 5 && !gcnTheoKq.has(k.id) && !gcn.some((x) => x.ketQuaId === k.id)).map((k) => ({ h, k })))

  return (
    <div className="space-y-6">
      <ThongBao loi={g.loi} canhBao={g.canhBao} />

      {/* Lớp + đơn vị đăng ký */}
      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-lg border p-4 space-y-3">
          <h3 className="font-medium">Lớp ({lop.length})</h3>
          <ul className="text-sm space-y-1">
            {lop.map((l) => <li key={l.id}>{l.ten} · {TEN_CN[l.chuyenNganh] ?? l.chuyenNganh} · {l.tongGioHoc} giờ học · {l.soHocVien} học viên{l.canBoTapHuan.length ? ` · ${l.canBoTapHuan.join(', ')}` : ''}</li>)}
            {!lop.length && <li className="text-muted-foreground">Chưa có lớp.</li>}
          </ul>
          {quyen.ghi && !dot.daChot && (
            <div className="grid gap-2 sm:grid-cols-2">
              <O nhan="Tên lớp" k="ten" d={lopMoi} set={setLopMoi} />
              <Chon nhan="Chuyên ngành" k="chuyenNganh" d={lopMoi} set={setLopMoi} ds={[['CHUNG', 'Chung'], ['HANG_HOA', 'Hàng hoá'], ['HANH_KHACH', 'Hành khách']]} />
              <O nhan="Tổng giờ học (≥ 22)" k="tongGioHoc" d={lopMoi} set={setLopMoi} type="number" />
              <O nhan="Cán bộ tập huấn (cách nhau dấu ;)" k="canBo" d={lopMoi} set={setLopMoi} />
              <Button size="sm" disabled={g.dang} onClick={() => g.chay(url, 'POST', {
                thaoTac: 'lop', ten: lopMoi.ten, chuyenNganh: lopMoi.chuyenNganh, tongGioHoc: lopMoi.tongGioHoc,
                canBoTapHuan: lopMoi.canBo.split(';').map((s) => s.trim()).filter(Boolean),
              }, () => setLopMoi({ ten: '', chuyenNganh: 'CHUNG', tongGioHoc: '22', canBo: '' }))}>Thêm lớp</Button>
            </div>
          )}
        </div>
        <div className="rounded-lg border p-4 space-y-3">
          <h3 className="font-medium">Đơn vị KDVT gửi danh sách ({dangKy.length})</h3>
          <ul className="text-sm space-y-1">
            {dangKy.map((x) => <li key={x.id}>{x.tenDonVi}{x.soGiayPhepKd ? ` · GPKD ${x.soGiayPhepKd}` : ''} · nhận {hienNgay(x.ngayNhanDanhSach)}</li>)}
            {!dangKy.length && <li className="text-muted-foreground">Chưa có.</li>}
          </ul>
          {quyen.ghi && (
            <div className="grid gap-2 sm:grid-cols-3">
              <O nhan="Tên đơn vị" k="tenDonVi" d={dkMoi} set={setDkMoi} />
              <O nhan="Số GPKD" k="soGiayPhepKd" d={dkMoi} set={setDkMoi} />
              <O nhan="Ngày nhận danh sách" k="ngayNhanDanhSach" d={dkMoi} set={setDkMoi} type="date" />
              <Button size="sm" disabled={g.dang} onClick={() => g.chay(url, 'POST', { thaoTac: 'dang_ky', ...rong(dkMoi) },
                () => setDkMoi({ tenDonVi: '', soGiayPhepKd: '', ngayNhanDanhSach: '' }))}>Thêm đơn vị</Button>
            </div>
          )}
        </div>
      </section>

      {/* Học viên + kết quả */}
      <section className="rounded-lg border p-4 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-medium">Học viên và kết quả kiểm tra ({hocVien.length})</h3>
          <p className="text-xs text-muted-foreground">
            Đạt khi từ 5 điểm. Kiểm tra lại sớm nhất {hienNgay(dl.ngaySomNhatKiemTraLai)}{dl.thieuLichNghi ? ' (chưa khai lịch nghỉ năm này: kiểm tra tay)' : ''}.
            {!quyen.phuTrach && ' Số định danh đã che.'}
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted-foreground border-b">
              <tr><th className="py-2 pr-2">Họ tên</th><th className="pr-2">Ngày sinh</th><th className="pr-2">Số định danh</th><th className="pr-2">Lớp</th><th className="pr-2">Giờ dự</th><th className="pr-2">Kết quả</th>{quyen.ghi && <th className="pr-2">Nhập điểm</th>}</tr>
            </thead>
            <tbody>
              {hocVien.map((h) => {
                const ds = kqTheoHv.get(h.id) ?? []
                const cuoi = ds[ds.length - 1]
                const choNhap = quyen.ghi && !h.dinhChi && (!cuoi || (cuoi.diem < 5 && !cuoi.daHuy && !cuoi.qdCongNhanId))
                const v = diem[h.id] ?? { ngayKiemTra: '', diem: '' }
                return (
                  <tr key={h.id} className="border-b align-top">
                    <td className="py-2 pr-2">{h.hoTen}{h.dinhChi && <span className="ml-1 text-xs text-red-600">(đình chỉ)</span>}{h.daKhoa && <span className="ml-1 text-xs text-muted-foreground">(đã khoá)</span>}</td>
                    <td className="pr-2">{h.ngaySinh ? hienNgay(h.ngaySinh) : '—'}</td>
                    <td className="pr-2 font-mono text-xs">{h.soDinhDanh ?? '—'}</td>
                    <td className="pr-2">{tenLop(h.lopId)}</td>
                    <td className="pr-2">{h.soGioDu ?? '—'}</td>
                    <td className="pr-2">
                      {ds.map((k) => (
                        <div key={k.id} className={k.daHuy ? 'line-through text-muted-foreground' : ''}>
                          Lần {k.lan}: <b className={k.diem >= 5 ? 'text-emerald-700' : 'text-red-700'}>{k.diem}</b> ({hienNgay(k.ngayKiemTra)})
                          {k.soQd && <span className="text-xs text-muted-foreground"> · QĐ {k.soQd}</span>}
                          {gcnTheoKq.get(k.id) && <span className="text-xs text-emerald-700"> · GCN {gcnTheoKq.get(k.id)!.soGcn}</span>}
                        </div>
                      ))}
                      {!ds.length && <span className="text-muted-foreground">—</span>}
                    </td>
                    {quyen.ghi && (
                      <td className="pr-2">
                        {choNhap && (
                          <div className="flex gap-1 items-center">
                            <Input className="h-7 w-32 text-xs" type="date" value={v.ngayKiemTra} onChange={(e) => setDiem({ ...diem, [h.id]: { ...v, ngayKiemTra: e.target.value } })} />
                            <Input className="h-7 w-16 text-xs" placeholder="điểm" value={v.diem} onChange={(e) => setDiem({ ...diem, [h.id]: { ...v, diem: e.target.value } })} />
                            <Button size="sm" className="h-7 text-xs" disabled={g.dang} onClick={() => g.chay(url, 'POST', { thaoTac: 'ket_qua', hocVienId: h.id, ...rong(v) },
                              () => setDiem({ ...diem, [h.id]: { ngayKiemTra: '', diem: '' } }))}>{cuoi ? 'Kiểm tra lại' : 'Lưu'}</Button>
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {quyen.ghi && !dot.daChot && (
          <div className="rounded-md bg-muted/40 p-3 space-y-2">
            <p className="text-xs font-medium">Thêm học viên (nhập từ danh sách đơn vị gửi)</p>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <O nhan="Họ tên *" k="hoTen" d={hvMoi} set={setHvMoi} />
              <O nhan="Ngày sinh" k="ngaySinh" d={hvMoi} set={setHvMoi} type="date" />
              <O nhan="Địa chỉ thường trú" k="diaChiThuongTru" d={hvMoi} set={setHvMoi} />
              <O nhan="Số định danh (9 hoặc 12 số)" k="soDinhDanh" d={hvMoi} set={setHvMoi} />
              <Chon nhan="Lớp" k="lopId" d={hvMoi} set={setHvMoi} ds={lopChon} />
              <Chon nhan="Đơn vị gửi" k="dangKyId" d={hvMoi} set={setHvMoi} ds={dkChon} />
              <O nhan="Số giờ đã dự" k="soGioDu" d={hvMoi} set={setHvMoi} type="number" />
              <div className="flex items-end">
                <Button size="sm" disabled={g.dang} onClick={() => g.chay(url, 'POST', { thaoTac: 'hoc_vien', ...rong(hvMoi) },
                  () => setHvMoi({ hoTen: '', ngaySinh: '', diaChiThuongTru: '', soDinhDanh: '', lopId: hvMoi.lopId, dangKyId: hvMoi.dangKyId, soGioDu: hvMoi.soGioDu }))}>Thêm học viên</Button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* QĐ công nhận */}
      <section className="rounded-lg border p-4 space-y-3">
        <h3 className="font-medium">Quyết định công nhận kết quả ({qd.length})</h3>
        <ul className="text-sm space-y-1">
          {qd.map((q) => <li key={q.id}>QĐ {q.soQd} ngày {hienNgay(q.ngayQd)}{q.nguoiKy ? ` · ${q.nguoiKy}` : ''} · {q.soKetQua} kết quả</li>)}
          {!qd.length && <li className="text-muted-foreground">Chưa có.</li>}
        </ul>
        {quyen.congNhan && choCongNhan.length > 0 && (
          <div className="rounded-md bg-muted/40 p-3 space-y-2">
            <p className="text-xs">Chọn kết quả để ghi QĐ công nhận (không chọn được kết quả do chính bạn nhập):</p>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
              {choCongNhan.map(({ h, k }) => {
                const minh = k.nhapBoiId === userId
                return (
                  <label key={k.id} className={`flex items-center gap-1 ${minh ? 'opacity-50' : ''}`}>
                    <input type="checkbox" disabled={minh} checked={chon.has(k.id)} onChange={(e) => {
                      const s = new Set(chon); if (e.target.checked) s.add(k.id); else s.delete(k.id); setChon(s)
                    }} />
                    {h.hoTen} ({k.diem})
                  </label>
                )
              })}
            </div>
            <div className="grid gap-2 sm:grid-cols-4">
              <O nhan="Số QĐ *" k="soQd" d={qdMoi} set={setQdMoi} />
              <O nhan="Ngày QĐ *" k="ngayQd" d={qdMoi} set={setQdMoi} type="date" />
              <O nhan="Người ký" k="nguoiKy" d={qdMoi} set={setQdMoi} />
              <div className="flex items-end">
                <Button size="sm" disabled={g.dang || !chon.size} onClick={() => g.chay(url, 'POST', { thaoTac: 'cong_nhan', ...rong(qdMoi), ketQuaIds: [...chon] },
                  () => { setChon(new Set()); setQdMoi({ soQd: '', ngayQd: '', nguoiKy: '' }) })}>Ghi QĐ công nhận ({chon.size})</Button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* GCN */}
      <section className="rounded-lg border p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-medium">Giấy chứng nhận ({gcn.filter((x) => !x.daThuHoi).length} đang hiệu lực)</h3>
          {quyen.phuTrach && gcn.some((x) => !x.daThuHoi) && (
            <Link className="text-sm inline-flex items-center gap-1 underline" href={`/dashboard/phong-ql-vt/tap-huan/${dot.id}/in-gcn`}><Printer className="h-4 w-4" />In GCN</Link>
          )}
        </div>
        <ul className="text-sm space-y-1">
          {gcn.map((x) => (
            <li key={x.id} className={x.daThuHoi ? 'text-muted-foreground line-through' : ''}>
              {x.soGcn} · cấp {hienNgay(x.ngayCap)} · giá trị đến {hienNgay(x.giaTriDen)}
              {x.daThuHoi && ` · đã thu hồi (${x.lyDoThuHoi})`}
              {quyen.phuTrach && !x.daThuHoi && (
                <button className="ml-2 text-xs text-red-700 underline" disabled={g.dang} onClick={() => {
                  const lyDo = window.prompt(`Lý do thu hồi GCN ${x.soGcn}?`)
                  if (lyDo?.trim()) void g.chay(url, 'POST', { thaoTac: 'thu_hoi_gcn', gcnId: x.id, lyDo })
                }}>Thu hồi</button>
              )}
            </li>
          ))}
          {!gcn.length && <li className="text-muted-foreground">Chưa cấp.</li>}
        </ul>
        {quyen.phuTrach && choCapGcn.length > 0 && (
          <div className="rounded-md bg-muted/40 p-3 space-y-2">
            <p className="text-xs">Kết quả đạt đã công nhận, chưa có GCN. Số GCN do hệ thống cấp tuần tự (NNNN/năm/GCNTH-SXD); giá trị đến = ngày cấp + 05 năm − 01 ngày.</p>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
              {choCapGcn.map(({ h, k }) => (
                <label key={k.id} className="flex items-center gap-1">
                  <input type="checkbox" checked={chonGcn.has(k.id)} onChange={(e) => {
                    const s = new Set(chonGcn); if (e.target.checked) s.add(k.id); else s.delete(k.id); setChonGcn(s)
                  }} />
                  {h.hoTen}
                </label>
              ))}
              <button className="text-xs underline" onClick={() => setChonGcn(new Set(choCapGcn.map((x) => x.k.id)))}>Chọn tất cả</button>
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              <O nhan="Ngày cấp *" k="ngayCap" d={gcnMoi} set={setGcnMoi} type="date" />
              <O nhan="Người ký" k="nguoiKy" d={gcnMoi} set={setGcnMoi} />
              <div className="flex items-end">
                <Button size="sm" disabled={g.dang || !chonGcn.size} onClick={() => g.chay(url, 'POST', { thaoTac: 'cap_gcn', ...rong(gcnMoi), ketQuaIds: [...chonGcn] },
                  () => setChonGcn(new Set()))}>Cấp GCN ({chonGcn.size})</Button>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}

export function NhanTrangThai({ tt }: { tt: TrangThaiDot }) {
  const mau: Record<TrangThaiDot, string> = {
    KE_HOACH: 'bg-slate-100 text-slate-700', DA_CO_QD_TO_CHUC: 'bg-sky-100 text-sky-800', DANG_HOC: 'bg-amber-100 text-amber-800',
    DA_KET_THUC: 'bg-violet-100 text-violet-800', DA_CONG_NHAN: 'bg-emerald-100 text-emerald-800',
  }
  return <span className={`rounded px-2 py-0.5 text-xs ${mau[tt]}`}>{NHAN_TRANG_THAI_DOT[tt]}</span>
}

// ── Giao phụ trách ─────────────────────────────────────────────────────────────────────────────────────────
type PT = { userId: string; ten: string; email: string; giaoLuc: string; daKhoaMem: boolean }
export function GiaoPhuTrach({ ds, ungVien }: { ds: PT[]; ungVien: { id: string; ten: string }[] }) {
  const g = useGui()
  const [chon, setChon] = useState('')
  const dangGiao = new Set(ds.filter((x) => !x.daKhoaMem).map((x) => x.userId))
  return (
    <div className="space-y-4">
      <ThongBao loi={g.loi} canhBao={g.canhBao} />
      <ul className="text-sm space-y-1">
        {ds.map((x) => (
          <li key={x.userId} className={x.daKhoaMem ? 'text-muted-foreground' : ''}>
            {x.ten} · {x.email} · giao {x.giaoLuc}{x.daKhoaMem ? ' · đã thôi' : ''}
            {!x.daKhoaMem && <button className="ml-2 text-xs text-red-700 underline" disabled={g.dang} onClick={() => g.chay('/api/qlvt/tap-huan/phu-trach', 'POST', { userId: x.userId, giao: false })}>Thôi giao</button>}
          </li>
        ))}
        {!ds.length && <li className="text-muted-foreground">Chưa giao ai. Hiện chỉ quản trị xem đủ số định danh và cấp được GCN.</li>}
      </ul>
      <div className="flex gap-2 items-end">
        <select className="h-8 rounded-md border bg-background px-2 text-sm" value={chon} onChange={(e) => setChon(e.target.value)}>
          <option value="">— chọn cán bộ Phòng QLVT —</option>
          {ungVien.filter((u) => !dangGiao.has(u.id)).map((u) => <option key={u.id} value={u.id}>{u.ten}</option>)}
        </select>
        <Button size="sm" disabled={g.dang || !chon} onClick={() => g.chay('/api/qlvt/tap-huan/phu-trach', 'POST', { userId: chon, giao: true }, () => setChon(''))}>Giao phụ trách</Button>
      </div>
    </div>
  )
}
