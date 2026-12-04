// Khung "Tệp đính kèm, nghiên cứu, phân tích, tổng hợp, kết luận" của hồ sơ đánh giá cuối năm (server component).
// Dùng chung cho hồ sơ cá nhân và hồ sơ tập thể phòng. Phân tích chạy cục bộ: không gửi tệp ra AI ngoài.
import type { TepMinhChung } from '@/lib/danh-gia-nam/may-chu-minh-chung'
import { LOAI_TEP_LABEL, MUC_DAY_DU_LABEL, GIOI_HAN_TEP, type LoaiTep, type KetQuaTongHop, type PhanTichTep } from '@/lib/danh-gia-nam/minh-chung'

const TIN_CAY: Record<PhanTichTep['doTinCay'], { nhan: string; mau: string }> = {
  CAO: { nhan: 'Tin cậy cao', mau: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  TRUNG_BINH: { nhan: 'Cần xem thêm', mau: 'bg-amber-50 text-amber-800 border-amber-200' },
  THAP: { nhan: 'Tin cậy thấp', mau: 'bg-red-50 text-red-700 border-red-200' },
}
const MAU_KET_LUAN: Record<KetQuaTongHop['ketLuan']['muc'], string> = {
  DAY_DU: 'border-emerald-300 bg-emerald-50 text-emerald-900',
  TUONG_DOI: 'border-amber-300 bg-amber-50 text-amber-900',
  CHUA_DU: 'border-red-300 bg-red-50 text-red-900',
  CHUA_CO: 'border-slate-200 bg-slate-50 text-slate-700',
}
const kb = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`)

export function KhungMinhChung(p: {
  tieuDe: string
  tep: TepMinhChung[]
  kq: KetQuaTongHop
  phanTichMoi: Map<string, PhanTichTep>
  loaiChoPhep: LoaiTep[]
  congViec: { id: string; tieuDe: string }[]
  duocThem: boolean
  duocGo: (t: TepMinhChung) => boolean
  lyDoKhongThem?: string
  an: React.ReactNode
  actionTai: (f: FormData) => Promise<void>
  actionGo: (f: FormData) => Promise<void>
  phuLuc?: React.ReactNode
}) {
  const tenViec = new Map(p.congViec.map((c) => [c.id, c.tieuDe]))
  const { kq } = p
  return (
    <section id="minh-chung" className="rounded-xl border bg-white p-5 space-y-4 scroll-mt-20">
      <div>
        <h2 className="font-bold text-slate-900">{p.tieuDe}</h2>
        <p className="text-xs text-slate-500">Hệ thống đọc chữ trong tệp và đối chiếu bằng từ khoá TRÊN MÁY CHỦ (không gửi ra dịch vụ AI bên ngoài): năm, họ tên, số hiệu văn bản, nhiệm vụ khớp, tệp trùng giữa các hồ sơ. Kết quả chỉ là đề xuất về mức đầy đủ của minh chứng, không thay nhận xét và không quyết định xếp loại.</p>
      </div>

      {/* Kết luận đề xuất */}
      <div className={`rounded-lg border p-3 text-sm space-y-1 ${MAU_KET_LUAN[kq.ketLuan.muc]}`}>
        <div className="font-semibold">Kết luận đề xuất: {MUC_DAY_DU_LABEL[kq.ketLuan.muc]}</div>
        <ul className="list-disc pl-5 space-y-0.5">{kq.ketLuan.noiDung.slice(0, -2).map((x, i) => <li key={i}>{x}</li>)}</ul>
        <p className="text-xs opacity-80">{kq.ketLuan.noiDung[kq.ketLuan.noiDung.length - 1]}</p>
      </div>
      {p.phuLuc}

      {/* Tổng hợp */}
      {(kq.nhiemVuXongChuaMinhChung.length > 0 || kq.yChuaCanCu.length > 0 || kq.nhiemVuCoMinhChung.length > 0) && (
        <details className="rounded-lg border p-3 text-sm" open={kq.nhiemVuXongChuaMinhChung.length > 0 || kq.yChuaCanCu.length > 0}>
          <summary className="cursor-pointer font-semibold text-slate-800">Tổng hợp đối chiếu</summary>
          <div className="grid md:grid-cols-2 gap-3 mt-2">
            <div>
              <div className="text-xs font-semibold text-emerald-700">Nhiệm vụ có minh chứng ({kq.nhiemVuCoMinhChung.length})</div>
              <ul className="list-disc pl-5 text-xs text-slate-700">{kq.nhiemVuCoMinhChung.slice(0, 30).map((x) => <li key={x.id}>{x.tieuDe}{x.chiCoTepCongViec ? <span className="text-slate-400"> — chỉ có tệp ở mục Công việc (chưa đọc nội dung)</span> : <span className="text-slate-400"> — {x.tep.join(', ')}</span>}</li>)}</ul>
            </div>
            <div>
              <div className="text-xs font-semibold text-red-700">Nhiệm vụ đã hoàn thành chưa có minh chứng ({kq.nhiemVuXongChuaMinhChung.length})</div>
              <ul className="list-disc pl-5 text-xs text-slate-700">{kq.nhiemVuXongChuaMinhChung.slice(0, 30).map((x) => <li key={x.id}>{x.tieuDe}</li>)}</ul>
            </div>
            {(kq.yCoCanCu.length + kq.yChuaCanCu.length) > 0 && (<>
              <div>
                <div className="text-xs font-semibold text-emerald-700">Ý tự đánh giá có căn cứ trong tệp ({kq.yCoCanCu.length})</div>
                <ul className="list-disc pl-5 text-xs text-slate-700">{kq.yCoCanCu.slice(0, 20).map((x, i) => <li key={i}>{x.cau} <span className="text-slate-400">— {x.tep}</span></li>)}</ul>
              </div>
              <div>
                <div className="text-xs font-semibold text-red-700">Ý tự đánh giá chưa thấy căn cứ ({kq.yChuaCanCu.length})</div>
                <ul className="list-disc pl-5 text-xs text-slate-700">{kq.yChuaCanCu.slice(0, 20).map((x, i) => <li key={i}>{x}</li>)}</ul>
              </div>
            </>)}
          </div>
          <p className="text-xs text-slate-400 mt-2">Khớp từ khoá có thể bỏ sót (diễn đạt khác) hoặc khớp nhầm; người nhận xét xác nhận bằng cách xem tệp gốc.</p>
        </details>
      )}

      {/* Danh sách tệp + phân tích từng tệp */}
      {p.tep.length === 0 ? <p className="text-sm text-slate-400">Chưa có tệp đính kèm.</p> : (
        <ul className="space-y-2">
          {p.tep.map((t) => {
            const pt = p.phanTichMoi.get(t.id) ?? t.phanTich
            const tc = TIN_CAY[pt.doTinCay] ?? TIN_CAY.TRUNG_BINH
            return (
              <li key={t.id} className="rounded-lg border p-3 text-sm space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <a href={`/api/office/danh-gia-nam/minh-chung/${t.id}`} className="font-medium text-indigo-700 hover:underline break-all">{t.tenTep}</a>
                  <span className="text-xs text-slate-500">{LOAI_TEP_LABEL[t.loai]} · {kb(t.kichThuoc)}{t.soTrang ? ` · ${t.soTrang} trang` : ''} · {t.nguoiTaiLen ?? '—'} · {new Date(t.createdAt).toLocaleDateString('vi-VN')}</span>
                  <span className={`text-xs px-2 py-0.5 rounded-full border ${tc.mau}`}>{tc.nhan}</span>
                </div>
                {t.moTa && <p className="text-xs text-slate-600">Mô tả: {t.moTa}</p>}
                {t.congViecId && <p className="text-xs text-slate-600">Gắn với nhiệm vụ: {tenViec.get(t.congViecId) ?? t.congViecId}{pt.ganDungViec === false ? <b className="text-red-700"> — nội dung không nhắc nhiệm vụ này</b> : null}</p>}
                {pt.trichYeu && <p className="text-xs text-slate-700">Trích yếu: {pt.trichYeu}</p>}
                <p className="text-xs text-slate-500">
                  Năm nhắc đến: {pt.namNhac?.length ? pt.namNhac.join(', ') : '—'}
                  {' · '}Nhắc tên: {pt.coTen === null ? '—' : pt.coTen ? 'có' : 'không'}
                  {' · '}Số hiệu văn bản: {pt.soHieu?.length ? pt.soHieu.slice(0, 5).join('; ') : '—'}
                  {pt.nhiemVuKhop?.length ? <> · Nhiệm vụ khớp: {pt.nhiemVuKhop.slice(0, 5).map((x) => `${x.tieuDe} (${Math.round(x.tyLe * 100)}%)`).join('; ')}</> : null}
                </p>
                {pt.lyDo?.length > 0 && <p className="text-xs text-amber-700">{pt.lyDo.join(' ')}</p>}
                {p.duocGo(t) && (
                  <form action={p.actionGo} className="flex flex-wrap gap-2 items-center pt-1">{p.an}<input type="hidden" name="tepId" value={t.id} />
                    <input name="lyDo" required placeholder="Lý do gỡ tệp" className="border rounded-lg h-8 px-2 text-xs w-60" />
                    <button className="px-2.5 py-1 rounded-lg border text-xs text-red-700">Gỡ tệp</button>
                  </form>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {/* Tải lên */}
      {p.duocThem ? (
        <form action={p.actionTai} className="rounded-lg border border-dashed border-indigo-300 bg-indigo-50/30 p-3 space-y-2">{p.an}
          <div className="text-sm font-semibold text-slate-800">Đính kèm tệp</div>
          <div className="flex flex-wrap gap-2 items-center text-sm">
            <input type="file" name="tep" required accept=".pdf,.docx,.xlsx,.xls,.txt,.jpg,.jpeg,.png" className="text-sm max-w-full" />
            <select name="loaiTep" defaultValue={p.loaiChoPhep[0]} className="border rounded-lg h-9 px-2 text-sm">
              {p.loaiChoPhep.map((l) => <option key={l} value={l}>{LOAI_TEP_LABEL[l]}</option>)}
            </select>
            {p.congViec.length > 0 && (
              <select name="congViecId" defaultValue="" className="border rounded-lg h-9 px-2 text-sm max-w-xs">
                <option value="">— không gắn nhiệm vụ cụ thể —</option>
                {p.congViec.map((c) => <option key={c.id} value={c.id}>{c.tieuDe.slice(0, 80)}</option>)}
              </select>
            )}
          </div>
          <input name="moTa" placeholder="Mô tả ngắn (không bắt buộc)" maxLength={500} className="w-full border rounded-lg h-9 px-2 text-sm" />
          <div className="flex flex-wrap gap-2 items-center">
            <button className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-sm">Tải lên và phân tích</button>
            <span className="text-xs text-slate-500">PDF có lớp chữ, DOCX, XLSX/XLS, TXT đọc được nội dung; ảnh JPG/PNG và PDF scan chỉ lưu, chưa đọc chữ. Tối đa {Math.round(GIOI_HAN_TEP.kichThuoc / 1048576)} MB/tệp, {GIOI_HAN_TEP.soTepMoiHoSo} tệp/hồ sơ. Không tải tệp có CCCD, lương của người khác.</span>
          </div>
        </form>
      ) : <p className="text-xs text-slate-400">{p.lyDoKhongThem ?? 'Bạn không được thêm tệp ở bước này.'}</p>}
    </section>
  )
}
