import 'server-only'

/**
 * VT-05: lõi nhận gói số liệu TỔNG HỢP QLVT — dùng chung cho hai kênh:
 *  - TOKEN: Excel VBA gửi kèm token (app/api/qlvt/dong-bo/route.ts);
 *  - PHIEN: tiện ích trình duyệt lập gói, trang HTKT gửi bằng phiên đăng nhập của cán bộ (app/api/qlvt/dong-bo/phien/route.ts).
 * Cần migration nháp 061 (dấu 061_v4).
 *
 * Thứ tự (sau khi route đã xác thực người đẩy): tần suất → một gói mỗi tiến trình → đọc body có giới hạn → gửi lại cùng
 * syncId → kiểm gói (lib/qlvt/dong-bo.ts) → giao dịch có khoá: (kênh TOKEN: khoá token), so với phiên hiện hành → ghi lần
 * + dữ liệu con → niêm phong (CSDL đối chiếu tổng) → OK thì chuyển con trỏ; vượt ngưỡng biến động thì CHO_DUYET.
 * Gói bị từ chối được ghi một dòng BI_TU_CHOI KHÔNG gắn syncId, không lưu body, không lưu token.
 * Giới hạn kết nối/tốc độ/thời gian đọc ở IIS là lớp bắt buộc khi triển khai (thiết kế §10).
 */
import { NextResponse, type NextRequest } from 'next/server'
import { db } from '@/lib/db'
import {
  kiemTraGoi, soSanhBatThuong, toanCanhTuGoi, taoToanCanh, docSyncId, sha256Hex, GIOI_HAN,
  type GoiChuan, type ToanCanh,
} from '@/lib/qlvt/dong-bo'
import { ghiLoi, KHOA_DONG_BO } from '@/lib/qlvt/dong-bo-may-chu'

/** Số lần gửi tối đa mỗi người trong 1 giờ (mọi kênh, kể cả lần bị từ chối). */
export const SO_LAN_MOI_GIO = 10

/** Người đẩy đã được route xác thực. Kênh TOKEN có tokenId; kênh PHIEN thì tokenId = null. */
export type NguoiDay = { kenh: 'TOKEN' | 'PHIEN'; userId: string; tokenId: string | null }

/** Mỗi tiến trình PM2 chỉ đọc/xử lý một gói một lúc (2 tiến trình → tối đa 2 gói 2 MB trong RAM). Chung cho hai kênh. */
let dangXuLy = false

type Tx = Pick<typeof db, '$queryRaw' | '$executeRaw'>

export function traLoi(status: number, body: Record<string, unknown>, them: Record<string, string> = {}) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store', ...them } })
}

/** Đọc body tối đa `max` byte; vượt thì dừng đọc ngay. */
async function docBody(req: NextRequest, max: number): Promise<Buffer | null> {
  const reader = req.body?.getReader()
  if (!reader) return Buffer.alloc(0)
  const phan: Uint8Array[] = []
  let n = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    n += value.byteLength
    if (n > max) { await reader.cancel().catch(() => {}); return null }
    phan.push(value)
  }
  return Buffer.concat(phan)
}

/** Ghi lần bị từ chối bằng giao dịch riêng, không gắn syncId. Lỗi ghi nhật ký không đổi phản hồi. */
async function ghiTuChoi(nd: NguoiDay, sha: string, bytes: number, lyDo: string[]) {
  const s = lyDo.join('; ').slice(0, 4000) || 'Không rõ'
  try {
    await db.$executeRaw`
      insert into qlvt_lan_dong_bo ("kenh", "tokenId", "userId", "goiSha256", "goiBytes", "trangThai", "lyDo")
      values (${nd.kenh}, ${nd.tokenId}, ${nd.userId}, ${sha}, ${bytes}, 'BI_TU_CHOI', ${s})`
  } catch (e) {
    ghiLoi('không ghi được lần bị từ chối', e)
  }
}

/** Kết quả của lần đã nhận với syncId này (nếu có): cùng người và cùng nội dung → trả lại; khác → xung đột. */
async function ketQuaCu(tx: Tx, syncId: string, nd: NguoiDay, sha: string): Promise<Response | null> {
  const cu = await tx.$queryRaw<{ id: string; goiSha256: string; userId: string; trangThai: string; lyDo: string | null }[]>`
    select id::text, "goiSha256", "userId", "trangThai", "lyDo" from qlvt_lan_dong_bo where "syncId" = ${syncId}::uuid`
  if (!cu[0]) return null
  if (cu[0].goiSha256 !== sha || cu[0].userId !== nd.userId) {
    return traLoi(409, { error: 'syncId đã dùng cho một gói khác: tạo syncId mới', ma: 'SYNC_ID_XUNG_DOT' })
  }
  return traLoi(200, { daGuiTruoc: true, lanDongBoId: cu[0].id, trangThai: cu[0].trangThai, lyDo: cu[0].lyDo })
}

async function toanCanhHienHanh(tx: Tx): Promise<{ lanId: string; lucKetThuc: Date; tc: ToanCanh } | null> {
  // Thời điểm đọc dạng chuỗi ISO do PostgreSQL định dạng (Prisma $queryRaw đọc timestamptz lệch 7 giờ).
  const p = await tx.$queryRaw<{ lanId: string; lucKetThuc: string }[]>`
    select p."lanDongBoId"::text as "lanId", qlvt_iso(l."lucKetThucLay") as "lucKetThuc"
    from qlvt_phien_hien_hanh p join qlvt_lan_dong_bo l on l.id = p."lanDongBoId" where p.id = 1`
  if (!p[0]) return null
  const lan = p[0].lanId
  const ht = await tx.$queryRaw<{ chiTieu: string; giaTri: number }[]>`
    select "chiTieu", "giaTri" from qlvt_so_hien_tai where "lanDongBoId" = ${lan}::bigint`
  const pv = await tx.$queryRaw<{ nhom: string; ma: string; tuNgay: string; denNgay: string }[]>`
    select nhom, ma, to_char("tuNgay", 'YYYY-MM-DD') as "tuNgay", to_char("denNgay", 'YYYY-MM-DD') as "denNgay"
    from qlvt_pham_vi where "lanDongBoId" = ${lan}::bigint`
  const tk = await tx.$queryRaw<{ chiTieu: string; ngay: string; soCap: number }[]>`
    select "chiTieu", to_char(ngay, 'YYYY-MM-DD') as ngay, "soCap" from qlvt_thong_ke_ngay where "lanDongBoId" = ${lan}::bigint`
  const hs = await tx.$queryRaw<{ maThuTuc: string; ngay: string; nhan: number; xong: number }[]>`
    select "maThuTuc", to_char(ngay, 'YYYY-MM-DD') as ngay, nhan, xong from qlvt_ho_so_ngay where "lanDongBoId" = ${lan}::bigint`
  const dv = await tx.$queryRaw<{ mst: string; chiTieu: string; giaTri: number }[]>`
    select mst, "chiTieu", "giaTri" from qlvt_so_theo_don_vi where "lanDongBoId" = ${lan}::bigint`
  return { lanId: lan, lucKetThuc: new Date(p[0].lucKetThuc), tc: taoToanCanh(ht, pv, tk, hs, dv) }
}

class TuChoi extends Error {
  status: number
  lyDo: string[]
  ma: string
  ghiNhatKy: boolean
  constructor(status: number, lyDo: string[], ma: string, ghiNhatKy = false) {
    super(lyDo.join('; '))
    this.status = status; this.lyDo = lyDo; this.ma = ma; this.ghiNhatKy = ghiNhatKy
  }
}

/**
 * Nhận một gói cho người đẩy đã xác thực. Route phải kiểm trước: đã cài 061, người đẩy hợp lệ (token hoặc phiên).
 * Hàm này kiểm tần suất, Content-Type, kích thước, rồi xử lý.
 */
export async function nhanGoiQlvt(req: NextRequest, nd: NguoiDay): Promise<Response> {
  // Tần suất theo NGƯỜI (đếm trong CSDL vì PM2 chạy 2 tiến trình; mọi kênh, mọi lần ghi kể cả bị từ chối).
  const dem = await db.$queryRaw<{ n: number }[]>`
    select count(*)::int as n from qlvt_lan_dong_bo where "userId" = ${nd.userId} and "lucNhan" > now() - interval '1 hour'`
  if ((dem[0]?.n ?? 0) >= SO_LAN_MOI_GIO) return traLoi(429, { error: `Quá ${SO_LAN_MOI_GIO} lần đồng bộ trong 1 giờ` }, { 'Retry-After': '600' })

  if (!(req.headers.get('content-type') ?? '').toLowerCase().startsWith('application/json')) {
    return traLoi(415, { error: 'Content-Type phải là application/json' })
  }
  const khai = Number(req.headers.get('content-length') ?? NaN)
  if (Number.isFinite(khai) && khai > GIOI_HAN.bytes) return traLoi(413, { error: 'Gói quá lớn' })

  // Một gói mỗi tiến trình, từ lúc đọc body tới lúc ghi xong.
  if (dangXuLy) return traLoi(503, { error: 'Máy chủ đang nhận một gói khác, thử lại sau', ma: 'BAN' }, { 'Retry-After': '30' })
  dangXuLy = true
  try {
    return await xuLyGoi(req, nd)
  } finally {
    dangXuLy = false
  }
}

async function xuLyGoi(req: NextRequest, nd: NguoiDay): Promise<Response> {
  const body = await docBody(req, GIOI_HAN.bytes)
  if (!body) return traLoi(413, { error: 'Gói quá lớn' })
  const sha = sha256Hex(body)
  let raw: unknown
  try {
    raw = JSON.parse(body.toString('utf8'))
  } catch {
    await ghiTuChoi(nd, sha, body.length, ['Body không phải JSON hợp lệ'])
    return traLoi(400, { error: 'Body không phải JSON hợp lệ' })
  }

  // Gửi lại cùng syncId đã được nhận: trả kết quả cũ (kiểm lại lần nữa trong khoá).
  const syncId = docSyncId(raw)
  if (syncId) {
    const cu = await ketQuaCu(db, syncId, nd, sha)
    if (cu) return cu
  }

  // Kiểm gói (không ném lỗi với JSON bất kỳ).
  const kq = kiemTraGoi(raw, new Date())
  if (!kq.ok) {
    await ghiTuChoi(nd, sha, body.length, kq.loi)
    return traLoi(422, { error: 'Gói không hợp lệ', loi: kq.loi })
  }
  const g: GoiChuan = kq.goi

  // Ghi trong một giao dịch có khoá (mỗi lúc một phiên trên toàn máy chủ).
  try {
    const ketQua = await db.$transaction(async (tx) => {
      const khoa = await tx.$queryRaw<{ ok: boolean }[]>`select pg_try_advisory_xact_lock(hashtext(${KHOA_DONG_BO})) as ok`
      if (!khoa[0]?.ok) throw new TuChoi(503, ['Đang có phiên đồng bộ khác, thử lại sau ít phút'], 'BAN')
      const cu = await ketQuaCu(tx, g.syncId, nd, sha)
      if (cu) return { phanHoi: cu }

      // Kênh TOKEN: khoá dòng token TRƯỚC (cập nhật lần dùng) để không nâng khoá chia sẻ → độc quyền về sau
      // (Codex v1 #15). Token vừa bị thu hồi thì trigger từ chối ở đây.
      if (nd.tokenId) await tx.$executeRaw`update qlvt_token set "lanDungCuoi" = now() where id = ${nd.tokenId}`

      const hh = await toanCanhHienHanh(tx)
      if (hh && g.lucKetThuc.getTime() <= hh.lucKetThuc.getTime()) {
        throw new TuChoi(409, [`Gói lấy lúc ${g.lucKetThuc.toISOString()} không mới hơn phiên hiện hành (lần ${hh.lanId})`], 'GOI_CU', true)
      }
      const lyDo = soSanhBatThuong(toanCanhTuGoi(g), hh?.tc ?? null)
      const trangThai = lyDo.length ? 'CHO_DUYET' : 'OK'

      const lan = await tx.$queryRaw<{ id: string }[]>`
        insert into qlvt_lan_dong_bo ("syncId", "kenh", "tokenId", "userId", "goiSha256", "goiBytes", "phienBanGoi", "verVba", "verJs",
          "verTuDien", "lucBatDauLay", "lucKetThucLay", "trangThai", "lyDo",
          "soDongPhamVi", "soDongThongKe", "soDongHoSo", "soDongHienTai", "soDongDonVi")
        values (${g.syncId}::uuid, ${nd.kenh}, ${nd.tokenId}, ${nd.userId}, ${sha}, ${body.length}, ${g.phienBanGoi}, ${g.verVba}, ${g.verJs},
          ${g.verTuDien}, ${g.lucBatDau.toISOString()}::timestamptz, ${g.lucKetThuc.toISOString()}::timestamptz, ${trangThai}, ${lyDo.length ? lyDo.join('; ').slice(0, 4000) : null},
          ${g.phamVi.length}, ${g.thongKe.length}, ${g.hoSo.length}, ${g.hienTai.length}, ${g.donVi.length})
        returning id::text`
      const id = lan[0].id

      // Phạm vi trước (khoá ngoại của thống kê, hồ sơ trỏ vào đây).
      await tx.$executeRaw`
        insert into qlvt_pham_vi ("lanDongBoId", nhom, ma, "tuNgay", "denNgay", tong, "tongXong", "soNgayTuongLai", "soKhongNgay")
        select ${id}::bigint, * from unnest(${g.phamVi.map((p) => p.nhom)}::text[], ${g.phamVi.map((p) => p.ma)}::text[],
          ${g.phamVi.map((p) => p.tuNgay)}::date[], ${g.phamVi.map((p) => p.denNgay)}::date[], ${g.phamVi.map((p) => p.tong)}::int[],
          ${g.phamVi.map((p) => p.tongXong)}::int[], ${g.phamVi.map((p) => p.soNgayTuongLai)}::int[], ${g.phamVi.map((p) => p.soKhongNgay)}::int[])`
      if (g.thongKe.length) await tx.$executeRaw`
        insert into qlvt_thong_ke_ngay ("lanDongBoId", "chiTieu", ngay, "soCap")
        select ${id}::bigint, * from unnest(${g.thongKe.map((r) => r.chiTieu)}::text[], ${g.thongKe.map((r) => r.ngay)}::date[],
          ${g.thongKe.map((r) => r.soCap)}::int[])`
      if (g.hoSo.length) await tx.$executeRaw`
        insert into qlvt_ho_so_ngay ("lanDongBoId", "maThuTuc", ngay, nhan, xong)
        select ${id}::bigint, * from unnest(${g.hoSo.map((r) => r.maThuTuc)}::text[], ${g.hoSo.map((r) => r.ngay)}::date[],
          ${g.hoSo.map((r) => r.nhan)}::int[], ${g.hoSo.map((r) => r.xong)}::int[])`
      if (g.hienTai.length) await tx.$executeRaw`
        insert into qlvt_so_hien_tai ("lanDongBoId", "chiTieu", "giaTri")
        select ${id}::bigint, * from unnest(${g.hienTai.map((r) => r.chiTieu)}::text[], ${g.hienTai.map((r) => r.giaTri)}::int[])`
      if (g.donVi.length) await tx.$executeRaw`
        insert into qlvt_so_theo_don_vi ("lanDongBoId", mst, "tenDonVi", "loaiDonVi", "chiTieu", "giaTri")
        select ${id}::bigint, * from unnest(${g.donVi.map((r) => r.mst)}::text[], ${g.donVi.map((r) => r.ten)}::text[],
          ${g.donVi.map((r) => r.loai)}::text[], ${g.donVi.map((r) => r.chiTieu)}::text[], ${g.donVi.map((r) => r.giaTri)}::int[])`

      // Niêm phong: trigger CSDL đối chiếu số dòng và tổng từng chỉ tiêu.
      await tx.$executeRaw`update qlvt_lan_dong_bo set "daNiemPhong" = true where id = ${id}::bigint`
      if (trangThai === 'OK') {
        await tx.$executeRaw`
          insert into qlvt_phien_hien_hanh (id, "lanDongBoId", "capNhatBoiId", "lyDo")
          values (1, ${id}::bigint, ${nd.userId}, 'DONG_BO_OK')
          on conflict (id) do update set "lanDongBoId" = excluded."lanDongBoId", "capNhatBoiId" = excluded."capNhatBoiId",
            "lyDo" = excluded."lyDo"`
      }
      await tx.auditLog.create({
        data: {
          userId: nd.userId, action: 'QLVT_DONG_BO', module: 'qlvt', targetId: id, targetType: 'qlvt_lan_dong_bo',
          detail: JSON.stringify({ kenh: nd.kenh, trangThai, soDongThongKe: g.thongKe.length, soDongHoSo: g.hoSo.length, soDongDonVi: g.donVi.length }),
          ipAddress: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim().slice(0, 64) ?? null,
          userAgent: req.headers.get('user-agent')?.slice(0, 200) ?? null,
        },
      })
      return { id, trangThai, lyDo }
    }, { maxWait: 5_000, timeout: 30_000 })
    // Kiểu tường minh: TS suy kiểu kết quả giao dịch thành phanHoi `Response | undefined` → next build báo lỗi (02/12/2026).
    const kq2 = ketQua as { phanHoi: Response } | { id: string; trangThai: string; lyDo: string[] }
    if ('phanHoi' in kq2) return kq2.phanHoi
    return traLoi(200, { lanDongBoId: kq2.id, trangThai: kq2.trangThai, lyDo: kq2.lyDo })
  } catch (e) {
    if (e instanceof TuChoi) {
      if (e.ghiNhatKy) await ghiTuChoi(nd, sha, body.length, e.lyDo)
      return traLoi(e.status, { error: e.message, ma: e.ma }, e.ma === 'BAN' ? { 'Retry-After': '30' } : {})
    }
    ghiLoi('lỗi ghi (đã hoàn tác)', e)
    await ghiTuChoi(nd, sha, body.length, ['Lỗi máy chủ khi ghi (đã hoàn tác)'])
    return traLoi(500, { error: 'Lỗi máy chủ khi ghi; dữ liệu cũ giữ nguyên' })
  }
}
