import Link from 'next/link'
import { ChevronRight, FileText, Download } from 'lucide-react'
import { getMauBieuByPhong, NHOM_MAU_CHUNG } from '@/lib/phong/mau-bieu'
import { mauGocTheoPhong, NHAN_BEN_LAP } from '@/lib/mau-goc/danh-muc'

const MAU: Record<string, { bg: string; link: string }> = {
  indigo: { bg: 'bg-indigo-600', link: 'hover:text-indigo-700' },
  emerald: { bg: 'bg-emerald-600', link: 'hover:text-emerald-700' },
}

export function MauBieuView({ tenPhong, baseHref, color = 'indigo' }: {
  tenPhong: string; baseHref: string; color?: 'indigo' | 'emerald'
}) {
  const c = MAU[color] ?? MAU.indigo
  // phongKey suy từ baseHref (vd '/dashboard/phong-kh-tc' → 'phong-kh-tc') → chỉ lấy mẫu
  // hành chính chung + mẫu riêng của phòng; KHÔNG hiển thị mẫu chuyên môn của Phòng HTKT.
  const phongKey = baseHref.replace(/^\/dashboard\//, '').replace(/\/$/, '')
  const danhSach = getMauBieuByPhong(phongKey)
  const mauGoc = mauGocTheoPhong(phongKey)

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <nav className="text-xs text-slate-500 mb-4 flex items-center gap-1.5">
        <Link href={baseHref} className={c.link}>{tenPhong}</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-slate-700 font-medium">Mẫu biểu & văn bản</span>
      </nav>

      <div className="flex items-center gap-3 mb-6">
        <div className={`w-12 h-12 rounded-xl ${c.bg} text-white flex items-center justify-center shrink-0`}>
          <FileText className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-slate-900">Mẫu biểu & văn bản hành chính</h1>
          <p className="text-sm text-slate-500">Thể thức theo Nghị định 30/2020/NĐ-CP · header Sở Xây dựng — tỉnh Quảng Trị</p>
        </div>
      </div>

      {NHOM_MAU_CHUNG.map((nhom) => {
        const ds = danhSach.filter((m) => m.nhom === nhom)
        if (!ds.length) return null
        return (
          <div key={nhom} className="mb-6">
            <p className="text-sm font-semibold text-slate-700 mb-3">{nhom}</p>
            <div className="grid sm:grid-cols-2 gap-3">
              {ds.map((m) => (
                <div key={m.key} className="rounded-xl border bg-white p-4 flex flex-col">
                  <p className="font-semibold text-slate-900">{m.ten}</p>
                  <p className="text-xs text-slate-500 mt-0.5 flex-1">{m.moTa}</p>
                  <div className="flex items-center gap-2 mt-3">
                    <a
                      href={`/api/phong/mau-bieu/${m.key}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 px-2.5 py-1 rounded transition"
                    >
                      <Download className="w-3.5 h-3.5" /> Tải mẫu .docx
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )
      })}

      {mauGoc.length > 0 && (
        <div className="mb-6">
          <p className="text-sm font-semibold text-slate-700 mb-1">Mẫu gốc theo văn bản quy phạm pháp luật</p>
          <p className="text-xs text-slate-500 mb-3">Danh mục mẫu ban hành kèm Nghị định mà phòng phải dùng. &quot;Có form&quot; = nhập liệu có kiểm tra và xuất văn bản đúng bố cục mẫu gốc.</p>
          <div className="overflow-x-auto rounded-xl border bg-white">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-600 text-left">
                <tr><th className="px-3 py-2">Văn bản</th><th className="px-3 py-2">Mẫu</th><th className="px-3 py-2">Tên mẫu</th><th className="px-3 py-2">Bên lập</th><th className="px-3 py-2">Trong hệ thống</th></tr>
              </thead>
              <tbody>
                {mauGoc.map((m) => (
                  <tr key={m.ma} className="border-t border-slate-100 align-top">
                    <td className="px-3 py-1.5 whitespace-nowrap">{m.vanBan}<div className="text-slate-400">PL {m.phuLuc}</div></td>
                    <td className="px-3 py-1.5 whitespace-nowrap">Số {m.so}</td>
                    <td className="px-3 py-1.5">{m.ten}<div className="text-slate-400">{m.canCu}{m.nguonTen ? ' · tên lấy từ câu dẫn chiếu' : ''}</div></td>
                    <td className="px-3 py-1.5 whitespace-nowrap">{NHAN_BEN_LAP[m.benLap]}</td>
                    <td className="px-3 py-1.5 whitespace-nowrap">
                      {!m.duongDan
                        ? <span className="text-slate-400">Chưa dựng</span>
                        : m.duongDan.startsWith(`/dashboard/${phongKey}/`)
                          ? <Link href={m.duongDan} className="text-indigo-700 hover:underline">{m.trangThai === 'form' ? 'Có form' : 'Module riêng'}</Link>
                          // Form đang đặt trong khu vực phòng khác (có chặn quyền theo phòng) → không dẫn link gây 403.
                          : <span className="text-slate-500">Có form ở phòng khác, chưa mở cho phòng này</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <p className="text-xs text-slate-400 mt-4">
        &quot;Tải mẫu .docx&quot; tải biểu rỗng để điền tay. Bản sinh là dự thảo — rà soát số/ngày, căn cứ
        và thể thức trước khi trình ký.
      </p>
    </div>
  )
}
