/**
 * VT-05: duyệt một lần đồng bộ đang CHO_DUYET → OK (công bố: chuyển con trỏ phiên hiện hành) hoặc BI_TU_CHOI.
 * Quyền: lãnh đạo Phòng QLVT / lãnh đạo Sở / quản trị; người đẩy không tự duyệt (CSDL chặn thêm).
 * Cùng khoá tư vấn với API nhận gói; đọc lại phiên hiện hành TRONG khoá: lần cũ hơn hoặc bằng phiên đang công bố thì
 * không duyệt OK được (chỉ từ chối) — không bao giờ đẩy con trỏ lùi qua đường duyệt (thiết kế §10, Codex v1 #9).
 */
import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { xacThucApiQuyen } from '@/lib/auth'
import { chuanTen } from '@/lib/qlvt/dong-bo'
import { daCai061, coTheDuyet, ghiLoi, loiTrigger, kiemYeuCauGhi, docDoiTuong, KHOA_DONG_BO } from '@/lib/qlvt/dong-bo-may-chu'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type KetQua = { status: number; body: Record<string, unknown> }

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^[1-9][0-9]{0,17}$/.test(id)) return NextResponse.json({ error: 'Mã lần đồng bộ sai' }, { status: 400 })
  const xt = await xacThucApiQuyen('qlvt/duyet', coTheDuyet, 'Chỉ lãnh đạo Phòng QLVT, lãnh đạo Sở hoặc quản trị được duyệt')
  if (xt.phanHoi) return xt.phanHoi
  const sai = kiemYeuCauGhi(req)
  if (sai) return sai
  const b = await docDoiTuong(req)
  if (!b) return NextResponse.json({ error: 'Body phải là đối tượng JSON' }, { status: 400 })
  const quyetDinh = b.quyetDinh
  const ghiChu = chuanTen(b.ghiChu)
  if (quyetDinh !== 'OK' && quyetDinh !== 'BI_TU_CHOI') {
    return NextResponse.json({ error: 'quyetDinh phải là OK hoặc BI_TU_CHOI' }, { status: 400 })
  }
  if (!ghiChu || ghiChu.length > 300) {
    return NextResponse.json({ error: 'Phải ghi chú căn cứ duyệt (ví dụ đã đối chiếu trang QLVT), tối đa 300 ký tự' }, { status: 400 })
  }
  try {
    if (!(await daCai061())) return NextResponse.json({ error: 'Chưa cài chức năng đồng bộ QLVT' }, { status: 503 })
    const kq: KetQua = await db.$transaction(async (tx) => {
      const khoa = await tx.$queryRaw<{ ok: boolean }[]>`select pg_try_advisory_xact_lock(hashtext(${KHOA_DONG_BO})) as ok`
      if (!khoa[0]?.ok) return { status: 503, body: { error: 'Đang có phiên đồng bộ hoặc duyệt khác, thử lại sau', ma: 'BAN' } }
      const l = await tx.$queryRaw<{ trangThai: string; daNiemPhong: boolean; userId: string }[]>`
        select "trangThai", "daNiemPhong", "userId" from qlvt_lan_dong_bo where id = ${id}::bigint for update`
      if (!l[0]) return { status: 404, body: { error: 'Không có lần đồng bộ này' } }
      if (l[0].trangThai !== 'CHO_DUYET' || !l[0].daNiemPhong) {
        return { status: 409, body: { error: `Lần ${id} đang ở trạng thái ${l[0].trangThai}, không duyệt được` } }
      }
      if (l[0].userId === xt.user.id) return { status: 403, body: { error: 'Người đẩy không tự duyệt lần đồng bộ của mình' } }
      if (quyetDinh === 'OK') {
        // So thời điểm NGAY TRONG SQL (không đọc timestamptz ra JS — Prisma $queryRaw lệch 7 giờ).
        const p = await tx.$queryRaw<{ lanId: string; khongMoiHon: boolean }[]>`
          select p."lanDongBoId"::text as "lanId", (x."lucKetThucLay" <= l."lucKetThucLay") as "khongMoiHon"
          from qlvt_phien_hien_hanh p join qlvt_lan_dong_bo l on l.id = p."lanDongBoId"
          cross join qlvt_lan_dong_bo x where p.id = 1 and x.id = ${id}::bigint`
        if (p[0]?.khongMoiHon) {
          return { status: 409, body: { error: `Đã công bố lần ${p[0].lanId} mới hơn; lần ${id} chỉ có thể từ chối`, ma: 'CU_HON_PHIEN' } }
        }
        // VT-12 B2: danh sách giấy đã dọn (ngoài 3 lần chờ duyệt mới nhất) → không công bố, kẻo trang danh sách trống.
        // Migration 066 chặn thêm ở CSDL; kiểm ở đây để báo lỗi rõ. Lần không kèm danh sách vẫn duyệt như trước.
        // Hỏi to_regclass trước bằng câu riêng: bảng chưa có thì câu đọc bảng lỗi ngay và hỏng cả giao dịch.
        const co062 = (await tx.$queryRaw<{ ok: boolean }[]>`select to_regclass('public.qlvt_ds_lan') is not null as ok`)[0]?.ok
        const don = co062 ? await tx.$queryRaw<{ x: boolean }[]>`
          select true as x from qlvt_ds_lan where "lanDongBoId" = ${id}::bigint and "daDonDong"` : []
        if (don[0]) {
          return { status: 409, body: { error: `Danh sách giấy của lần ${id} đã được dọn (chỉ giữ 3 lần chờ duyệt mới nhất). Hãy từ chối lần này và duyệt lần mới hơn`, ma: 'DS_DA_DON' } }
        }
      }
      await tx.$executeRaw`
        update qlvt_lan_dong_bo set "trangThai" = ${quyetDinh}, "duyetBoiId" = ${xt.user.id}, "ghiChuDuyet" = ${ghiChu}
        where id = ${id}::bigint`
      if (quyetDinh === 'OK') {
        await tx.$executeRaw`
          insert into qlvt_phien_hien_hanh (id, "lanDongBoId", "capNhatBoiId", "lyDo")
          values (1, ${id}::bigint, ${xt.user.id}, 'DUYET')
          on conflict (id) do update set "lanDongBoId" = excluded."lanDongBoId", "capNhatBoiId" = excluded."capNhatBoiId",
            "lyDo" = excluded."lyDo"`
      }
      await tx.auditLog.create({
        data: { userId: xt.user.id, action: 'QLVT_DUYET_DONG_BO', module: 'qlvt', targetId: id, targetType: 'qlvt_lan_dong_bo',
          detail: JSON.stringify({ quyetDinh, ghiChu }) },
      })
      return { status: 200, body: { ok: true, lanDongBoId: id, trangThai: quyetDinh, congBo: quyetDinh === 'OK' } }
    }, { maxWait: 5_000, timeout: 15_000 })
    return NextResponse.json(kq.body, { status: kq.status, headers: kq.status === 503 ? { 'Retry-After': '30' } : {} })
  } catch (e) {
    const t = loiTrigger(e)
    if (t) return NextResponse.json({ error: t }, { status: 409 })
    ghiLoi('lỗi duyệt', e)
    return NextResponse.json({ error: 'Lỗi máy chủ khi duyệt' }, { status: 500 })
  }
}
