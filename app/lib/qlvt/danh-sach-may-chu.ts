import 'server-only'

/**
 * VT-07: phía máy chủ của danh sách giấy QLVT (migration nháp 062): nhận gói QLVT_DS_v1 gắn vào lần đồng bộ v3, đọc danh sách
 * của LẦN ĐANG CÔNG BỐ cho trang Danh sách giấy / dashboard / xuất Excel.
 * Danh sách có biển số, tên đơn vị (kể cả hộ kinh doanh): chỉ người coTheXem (Phòng QLVT, lãnh đạo Sở, quản trị); mỗi lần
 * xem/xuất ghi auditLog (QLVT_XEM_DS / QLVT_XUAT_DS) kèm bộ lọc, không kèm nội dung.
 */
import { type NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { Prisma } from '@/lib/generated/prisma'
import { sha256Hex, ngayVietNam } from '@/lib/qlvt/dong-bo'
import { ghiLoi, KHOA_DONG_BO } from '@/lib/qlvt/dong-bo-may-chu'
import { traLoi } from '@/lib/qlvt/nhan-goi'
import {
  kiemTraGoiDs, doiChieuDs, GIOI_HAN_DS, LOAI_GIAY, congNgay, type GoiDsChuan, type LocDs, type LoaiGiay,
} from '@/lib/qlvt/danh-sach'

export const PHIEN_BAN_062 = '062_v1'
/** Ngoài danh sách của lần đang công bố và các lần chờ duyệt, giữ thêm chừng này danh sách mới nhất; cũ hơn thì dọn dòng. */
export const SO_DS_GIU_THEM = 2
/**
 * VT-12 B2 (cần migration 066): chỉ giữ danh sách của chừng này lần CHO_DUYET mới nhất (kể cả lần vừa nhận); cũ hơn thì dọn
 * dòng, lần đó không công bố được nữa. Phải khớp số 3 trong hàm trigger qlvt_ds_lan_bv của 066.
 */
export const SO_LAN_CHO_DUYET_GIU = 3
export const PHIEN_BAN_066 = '066_v1'
export const SO_LAN_DS_MOI_GIO = 10

/** Đã cài 066 (cho dọn danh sách lần chờ duyệt cũ)? Chưa cài thì giữ quy tắc 062: không dọn lần chờ duyệt nào. */
export async function daCai066(tx: Prisma.TransactionClient | typeof db = db): Promise<boolean> {
  // Hai câu riêng: gọi thẳng hàm chưa tồn tại thì PostgreSQL báo lỗi ngay khi phân tích, kể cả trong nhánh CASE không chạy.
  const c = await tx.$queryRaw<{ ok: boolean }[]>`select to_regprocedure('public.qlvt_066_phien_ban()') is not null as ok`
  if (!c[0]?.ok) return false
  const r = await tx.$queryRaw<{ v: string }[]>`select public.qlvt_066_phien_ban() as v`
  return r[0]?.v === PHIEN_BAN_066
}

/**
 * VT-12 B1 (QV-07): dấu phiên bản của migration 065 (lịch sử giấy theo quan sát). v3: bản đã đóng quá 10 năm tự xoá
 * (qlvt_ls_xoa_qua_han, tối đa 1 lần/30 ngày) + danh sách gốc lần THIEU_KHOA không bị dọn (qlvt_ls_giu_ds).
 */
export const PHIEN_BAN_065 = '065_v3'

/** Đã cài 065? Chưa cài thì nhận danh sách như cũ, không ghi lịch sử (mã lên trước migration vẫn an toàn). */
export async function daCai065(tx: Prisma.TransactionClient | typeof db = db): Promise<boolean> {
  const c = await tx.$queryRaw<{ ok: boolean }[]>`select to_regprocedure('public.qlvt_065_phien_ban()') is not null as ok`
  if (!c[0]?.ok) return false
  const r = await tx.$queryRaw<{ v: string }[]>`select public.qlvt_065_phien_ban() as v`
  return r[0]?.v === PHIEN_BAN_065
}

export type KetQuaLichSu = { ketQua: 'AP_DUNG' | 'BO_QUA'; lyDo: string | null; soMoi: number; soMat: number }

/**
 * Ghi lịch sử giấy cho danh sách VỪA chèn của lần `lanId` (cùng giao dịch nhận danh sách, sau chenDong, trước bước dọn —
 * nháp 065: qlvt_ls_ghi khoá FOR SHARE dòng qlvt_ds_lan của lần này). Lỗi trong hàm CSDL → ném, cả lượt nhận hoàn tác.
 * BO_QUA (CU_HON: lấy không mới hơn quan sát đã áp dụng; THIEU_KHOA: có dòng không tạo được khoá) KHÔNG làm hỏng lượt
 * nhận, nhưng phải báo ra cảnh báo + nhật ký (Codex 065 vòng 2 #3) để không âm thầm đứng yên.
 */
export async function ghiLichSuGiay(tx: Prisma.TransactionClient, lanId: string): Promise<KetQuaLichSu> {
  const r = (await tx.$queryRaw<{ kq: string }[]>`select public.qlvt_ls_ghi(${lanId}::bigint) as kq`)[0]?.kq
  const q = (await tx.$queryRaw<{ lyDo: string | null; soMoi: number; soMat: number }[]>`
    select "lyDo", "soMoi", "soMat" from qlvt_ls_quan_sat where "lanDongBoId" = ${lanId}::bigint`)[0]
  if ((r !== 'AP_DUNG' && r !== 'BO_QUA') || !q) throw new Error(`qlvt_ls_ghi trả kết quả lạ cho lần ${lanId}`)
  return { ketQua: r, lyDo: q.lyDo, soMoi: q.soMoi, soMat: q.soMat }
}

/**
 * Cảnh báo cho NGƯỜI ĐẨY khi lần này không vào lịch sử: chỉ mã lý do + câu chung, không kèm mã/thời điểm của lần khác
 * (lyDo đầy đủ chỉ nằm trong qlvt_ls_quan_sat + auditLog; quyền xem lịch sử còn PROPOSED) (Codex QV-07 #3).
 */
export function canhBaoLichSu(lyDo: string): string {
  const ma = lyDo.split(':')[0]
  const cau = ma === 'CU_HON' ? 'danh sách không mới hơn danh sách đã ghi lịch sử gần nhất'
    : ma === 'THIEU_KHOA' ? 'có dòng không tạo được khoá giấy, không kết luận giấy còn/mất' : 'lý do khác'
  return `Lịch sử giấy không cập nhật ở lần này (${ma}): ${cau}`
}

export async function daCai062(): Promise<boolean> {
  const r = await db.$queryRaw<{ ok: boolean }[]>`
    select to_regclass('public.qlvt_ds_lan') is not null and to_regclass('public.qlvt_ds_giay') is not null
           and to_regprocedure('public.qlvt_062_phien_ban()') is not null as ok`
  if (!r[0]?.ok) return false
  const v = await db.$queryRaw<{ v: string }[]>`select public.qlvt_062_phien_ban() as v`
  return v[0]?.v === PHIEN_BAN_062
}

let dangXuLy = false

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

class TuChoi extends Error {
  status: number
  lyDo: string[]
  ma: string
  constructor(status: number, lyDo: string[], ma: string) {
    super(lyDo.join('; '))
    this.status = status; this.lyDo = lyDo; this.ma = ma
  }
}

/** Chèn dòng theo lô (mảng song song + unnest) để không dựng một câu lệnh quá lớn. */
async function chenDong(tx: Pick<typeof db, '$executeRaw'>, lanId: string, loai: LoaiGiay, ds: GoiDsChuan['dong'][LoaiGiay]) {
  const LO = 5_000
  for (let i = 0; i < ds.length; i += LO) {
    const p = ds.slice(i, i + LO)
    const c = <K extends keyof (typeof p)[number]>(k: K) => p.map((d) => d[k])
    await tx.$executeRaw`
      insert into qlvt_ds_giay ("lanDongBoId", loai, stt, "soGiay", "bienSo", mst, "tenDonVi", "loaiDonVi", "khuVuc", "maLoai",
        "mauPhuHieu", "capLanThu", "loaiHinh", "cuaKhau", "hanNgach", "ngayCap", "ngayHetHan")
      select ${lanId}::bigint, ${loai}, * from unnest(${p.map((_, j) => i + j + 1)}::int[], ${c('soGiay')}::text[], ${c('bienSo')}::text[],
        ${c('mst')}::text[], ${c('tenDonVi')}::text[], ${c('loaiDonVi')}::text[], ${c('khuVuc')}::text[], ${c('maLoai')}::text[],
        ${c('mauPhuHieu')}::text[], ${c('capLanThu')}::text[], ${c('loaiHinh')}::text[], ${c('cuaKhau')}::text[], ${c('hanNgach')}::text[],
        ${c('ngayCap')}::date[], ${c('ngayHetHan')}::date[])`
  }
}

/**
 * Nhận gói danh sách cho lần đồng bộ có `syncId` (route đã xác thực người gửi: thành viên Phòng QLVT có token còn hạn).
 * Từ chối khi: lần không tồn tại / không phải của người này / không phải v3 / bị từ chối; đã có danh sách khác; lấy cách gói
 * tổng hợp quá 30 phút; số dòng lệch số còn hiệu lực của chính lần đó (doiChieuDs).
 */
export async function nhanDanhSach(req: NextRequest, userId: string, syncId: string): Promise<Response> {
  const dem = await db.$queryRaw<{ n: number }[]>`
    select count(*)::int as n from qlvt_ds_lan where "userId" = ${userId} and "lucNhan" > now() - interval '1 hour'`
  if ((dem[0]?.n ?? 0) >= SO_LAN_DS_MOI_GIO) return traLoi(429, { error: `Quá ${SO_LAN_DS_MOI_GIO} lần gửi danh sách trong 1 giờ` }, { 'Retry-After': '600' })
  if (!(req.headers.get('content-type') ?? '').toLowerCase().startsWith('application/json')) {
    return traLoi(415, { error: 'Content-Type phải là application/json' })
  }
  const khai = Number(req.headers.get('content-length') ?? NaN)
  if (Number.isFinite(khai) && khai > GIOI_HAN_DS.bytes) return traLoi(413, { error: 'Gói danh sách quá lớn' })
  if (dangXuLy) return traLoi(503, { error: 'Máy chủ đang nhận một danh sách khác, thử lại sau', ma: 'BAN' }, { 'Retry-After': '30' })
  dangXuLy = true
  try {
    const body = await docBody(req, GIOI_HAN_DS.bytes)
    if (!body) return traLoi(413, { error: 'Gói danh sách quá lớn' })
    const sha = sha256Hex(body)
    let raw: unknown
    try { raw = JSON.parse(body.toString('utf8')) } catch { return traLoi(400, { error: 'Body không phải JSON hợp lệ' }) }
    const kq = kiemTraGoiDs(raw, new Date())
    if (!kq.ok) return traLoi(422, { error: 'Gói danh sách không hợp lệ', loi: kq.loi })
    const g = kq.goi
    raw = null

    const ketQua = await db.$transaction(async (tx) => {
      const khoa = await tx.$queryRaw<{ ok: boolean }[]>`select pg_try_advisory_xact_lock(hashtext(${KHOA_DONG_BO})) as ok`
      if (!khoa[0]?.ok) throw new TuChoi(503, ['Đang có phiên đồng bộ khác, thử lại sau ít phút'], 'BAN')
      const lan = (await tx.$queryRaw<{ id: string; userId: string; trangThai: string; phienBanGoi: string | null; lucKetThuc: string | null }[]>`
        select id::text, "userId", "trangThai", "phienBanGoi", qlvt_iso("lucKetThucLay") as "lucKetThuc"
        from qlvt_lan_dong_bo where "syncId" = ${syncId}::uuid`)[0]
      if (!lan || lan.userId !== userId) throw new TuChoi(404, ['Không tìm thấy lần đồng bộ của anh/chị với syncId này'], 'KHONG_CO_LAN')
      if (lan.trangThai === 'BI_TU_CHOI') throw new TuChoi(409, ['Lần đồng bộ này đã bị từ chối: không gắn danh sách'], 'LAN_TU_CHOI')
      if (lan.phienBanGoi !== 'QLVT_SYNC_v3') throw new TuChoi(409, ['Danh sách chỉ gắn với lần đồng bộ gói v3 (tiện ích 1.2.0)'], 'KHONG_PHAI_V3')
      const co065 = await daCai065(tx)
      // 065 v3: danh sách gốc của lần THIEU_KHOA được giữ 10 năm → loại khỏi mọi bước dọn và khỏi phép đếm "lần mới hơn" bên dưới.
      const giuDs = co065 ? Prisma.sql`and not public.qlvt_ls_giu_ds(d."lanDongBoId")` : Prisma.empty
      const cu = (await tx.$queryRaw<{ goiSha256: string }[]>`
        select "goiSha256" from qlvt_ds_lan where "lanDongBoId" = ${lan.id}::bigint`)[0]
      if (cu) {
        if (cu.goiSha256 === sha) {
          // Gửi lại cùng gói (phản hồi đầu có thể đã mất): trả lại cảnh báo lịch sử đã lưu (Codex QV-07 #3).
          const ls = co065 ? (await tx.$queryRaw<{ lyDo: string | null }[]>`
            select "lyDo" from qlvt_ls_quan_sat where "lanDongBoId" = ${lan.id}::bigint`)[0] : undefined
          return { daGuiTruoc: true, lanId: lan.id, canhBao: ls?.lyDo ? [canhBaoLichSu(ls.lyDo)] : [] as string[] }
        }
        throw new TuChoi(409, ['Lần đồng bộ này đã có danh sách khác'], 'DA_CO_DS')
      }
      if (!lan.lucKetThuc || Math.abs(g.lucKetThuc.getTime() - new Date(lan.lucKetThuc).getTime()) > GIOI_HAN_DS.lechVoiGoiMs) {
        throw new TuChoi(422, ['Danh sách không lấy cùng lúc với gói số tổng hợp (cách quá 30 phút)'], 'LECH_THOI_DIEM')
      }
      // VT-12 B2 (Codex 066 #4): danh sách đến muộn cho một lần chờ duyệt đã có SO_LAN_CHO_DUYET_GIU lần chờ duyệt mới hơn còn
      // danh sách thì sẽ bị dọn ngay trong cùng giao dịch → từ chối rõ thay vì trả 200 rồi âm thầm dọn.
      const co066 = await daCai066(tx)
      if (co066 && lan.trangThai === 'CHO_DUYET') {
        const moiHon = (await tx.$queryRaw<{ n: number }[]>`
          select count(*)::int as n from qlvt_ds_lan d join qlvt_lan_dong_bo l on l.id = d."lanDongBoId"
          where d."lanDongBoId" > ${lan.id}::bigint and not d."daDonDong" and l."trangThai" = 'CHO_DUYET' ${giuDs}`)[0]?.n ?? 0
        if (moiHon >= SO_LAN_CHO_DUYET_GIU) {
          throw new TuChoi(409, [`Đã có ${moiHon} lần chờ duyệt mới hơn còn danh sách; danh sách của lần cũ này sẽ không được giữ. Hãy đồng bộ lại`], 'QUA_CU')
        }
      }
      const ht = await tx.$queryRaw<{ chiTieu: string; giaTri: number }[]>`
        select "chiTieu", "giaTri" from qlvt_so_hien_tai where "lanDongBoId" = ${lan.id}::bigint`
      const dc = doiChieuDs(g, new Map(ht.map((h) => [h.chiTieu, h.giaTri])))
      if (dc.loi.length) throw new TuChoi(422, dc.loi.slice(0, 20), 'LECH_SO')
      const canhBao = dc.canhBao.length ? dc.canhBao.slice(0, 40).join('; ').slice(0, 4000) : null

      await tx.$executeRaw`
        insert into qlvt_ds_lan ("lanDongBoId", "userId", "goiSha256", "goiBytes", "verJs", "lucBatDauLay", "lucKetThucLay",
          "soPH", "soGPKD", "soQT", "soLV", "canhBao")
        values (${lan.id}::bigint, ${userId}, ${sha}, ${body.length}, ${g.verJs}, ${g.lucBatDau.toISOString()}::timestamptz,
          ${g.lucKetThuc.toISOString()}::timestamptz, ${g.dong.PH.length}, ${g.dong.GPKD.length}, ${g.dong.QT.length},
          ${g.dong.LV.length}, ${canhBao})`
      for (const l of LOAI_GIAY) await chenDong(tx, lan.id, l, g.dong[l])
      // VT-12 B1 (khi đã cài 065): mỗi danh sách nhận được là một quan sát lịch sử giấy, ghi TRƯỚC bước dọn bên dưới.
      const lichSu = co065 ? await ghiLichSuGiay(tx, lan.id) : null
      // 065 v3: xoá bản lịch sử đã đóng quá 10 năm; hàm CSDL tự bỏ qua (NULL) nếu lần xoá gần nhất chưa quá 30 ngày.
      const xoaQuaHan = co065
        ? (await tx.$queryRaw<{ n: number | null }[]>`select public.qlvt_ls_xoa_qua_han() as n`)[0]?.n ?? null : null
      const canhBaoRa = lichSu?.ketQua === 'BO_QUA' && lichSu.lyDo ? [canhBaoLichSu(lichSu.lyDo), ...dc.canhBao] : dc.canhBao

      // Dọn dòng danh sách cũ: giữ lần đang công bố, các lần chờ duyệt, lần vừa nhận và SO_DS_GIU_THEM danh sách mới nhất khác.
      const don = await tx.$queryRaw<{ lanId: string }[]>`
        select d."lanDongBoId"::text as "lanId" from qlvt_ds_lan d join qlvt_lan_dong_bo l on l.id = d."lanDongBoId"
        where not d."daDonDong" and d."lanDongBoId" <> ${lan.id}::bigint and l."trangThai" <> 'CHO_DUYET' ${giuDs}
          and not exists (select 1 from qlvt_phien_hien_hanh p where p."lanDongBoId" = d."lanDongBoId")
        order by d."lanDongBoId" desc offset ${SO_DS_GIU_THEM}`
      // VT-12 B2 (khi đã cài 066): lần chờ duyệt ngoài SO_LAN_CHO_DUYET_GIU lần mới nhất còn danh sách cũng bị dọn dòng;
      // vẫn giữ số tổng hợp, số theo ngày. Lần đang công bố không bao giờ dọn (CSDL cũng chặn).
      if (co066) {
        don.push(...await tx.$queryRaw<{ lanId: string }[]>`
          select d."lanDongBoId"::text as "lanId" from qlvt_ds_lan d join qlvt_lan_dong_bo l on l.id = d."lanDongBoId"
          where not d."daDonDong" and l."trangThai" = 'CHO_DUYET' ${giuDs}
            and not exists (select 1 from qlvt_phien_hien_hanh p where p."lanDongBoId" = d."lanDongBoId")
          order by d."lanDongBoId" desc offset ${SO_LAN_CHO_DUYET_GIU}`)
      }
      for (const d of don) {
        await tx.$executeRaw`update qlvt_ds_lan set "daDonDong" = true, "donDongLuc" = now() where "lanDongBoId" = ${d.lanId}::bigint`
        await tx.$executeRaw`delete from qlvt_ds_giay where "lanDongBoId" = ${d.lanId}::bigint`
      }
      await tx.auditLog.create({
        data: {
          userId, action: 'QLVT_DANH_SACH', module: 'qlvt', targetId: lan.id, targetType: 'qlvt_ds_lan',
          detail: JSON.stringify({ PH: g.dong.PH.length, GPKD: g.dong.GPKD.length, QT: g.dong.QT.length, LV: g.dong.LV.length, canhBao: dc.canhBao.length, donDong: don.map((d) => d.lanId), lichSu, xoaQuaHan }),
          ipAddress: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim().slice(0, 64) ?? null,
          userAgent: req.headers.get('user-agent')?.slice(0, 200) ?? null,
        },
      })
      return { daGuiTruoc: false, lanId: lan.id, canhBao: canhBaoRa }
    }, { maxWait: 5_000, timeout: 120_000 })
    return traLoi(200, {
      lanDongBoId: ketQua.lanId, daGuiTruoc: ketQua.daGuiTruoc,
      so: { PH: g.dong.PH.length, GPKD: g.dong.GPKD.length, QT: g.dong.QT.length, LV: g.dong.LV.length },
      canhBao: ketQua.canhBao.slice(0, 10),
    })
  } catch (e) {
    if (e instanceof TuChoi) return traLoi(e.status, { error: e.message, ma: e.ma, loi: e.lyDo }, e.ma === 'BAN' ? { 'Retry-After': '30' } : {})
    ghiLoi('lỗi ghi danh sách (đã hoàn tác)', e)
    return traLoi(500, { error: 'Lỗi máy chủ khi ghi danh sách; dữ liệu cũ giữ nguyên' })
  } finally {
    dangXuLy = false
  }
}

export type DsHienHanh = {
  lanId: string; lucLay: string; nguoiDay: string; soPH: number; soGPKD: number; soQT: number; soLV: number; canhBao: string | null
}

/**
 * Danh sách của LẦN ĐANG CÔNG BỐ (chưa dọn). null: chưa có lần công bố, hoặc lần công bố không kèm danh sách (gói v2, tiện ích
 * cũ, gửi danh sách lỗi) — khi đó `lanCongBo` cho trang báo lý do.
 */
export async function docDsHienHanh(
  tx: Prisma.TransactionClient | typeof db = db,
  giuKhoa = false,
): Promise<{ ds: DsHienHanh | null; lanCongBo: string | null }> {
  // giuKhoa (trong giao dịch ghi VT-08): FOR SHARE dòng qlvt_phien_hien_hanh → việc công bố lần mới (upsert dòng này) phải
  // chờ giao dịch ghi hiệu chỉnh kết thúc; không chạy đua đọc lần cũ rồi ghi khi lần mới đã công bố (Codex VT-08 #6).
  const r = (await tx.$queryRaw<(DsHienHanh & { coDs: boolean; lanCongBo: string })[]>`
    select p."lanDongBoId"::text as "lanCongBo", d."lanDongBoId" is not null and not d."daDonDong" as "coDs",
           d."lanDongBoId"::text as "lanId", qlvt_iso(d."lucKetThucLay") as "lucLay", u.name as "nguoiDay",
           d."soPH", d."soGPKD", d."soQT", d."soLV", d."canhBao"
    from qlvt_phien_hien_hanh p left join qlvt_ds_lan d on d."lanDongBoId" = p."lanDongBoId"
      left join users u on u.id = d."userId"
    where p.id = 1 ${giuKhoa ? Prisma.sql`for share of p` : Prisma.empty}`)[0]
  if (!r) return { ds: null, lanCongBo: null }
  if (!r.coDs) return { ds: null, lanCongBo: r.lanCongBo }
  return {
    ds: { lanId: r.lanId, lucLay: r.lucLay, nguoiDay: r.nguoiDay, soPH: r.soPH, soGPKD: r.soGPKD, soQT: r.soQT, soLV: r.soLV, canhBao: r.canhBao },
    lanCongBo: r.lanCongBo,
  }
}

/**
 * VT-08a: nguồn dòng của MỘT loại giấy trong một danh sách — mọi chỗ đọc (danh sách, đếm, nghi trùng, dashboard, xuất) dùng
 * chung để cùng một định nghĩa.
 * - apHc = false: ảnh chụp QLVT gốc.
 * - apHc = true (cần migration 063): áp hiệu chỉnh CÒN HIỆU LỰC theo khoá nhận diện (qlvt_khoa_giay):
 *   SUA thay trường (ưu tiên SUA > BO_SUNG > QLVT); LOAI đánh dấu biLoai (loaiBanSao: chỉ các dòng sau dòng đầu cùng khoá);
 *   chỉ áp khi mọi giấy cùng khoá giống hệt nhau (khoá khớp nhiều giấy khác nhau → không áp);
 *   BO_SUNG chưa có trên QLVT thành dòng mới (stt âm = -id, nguon 'BO_SUNG'); BO_SUNG đã có trên QLVT thì giữ giá trị của
 *   lãnh đạo phòng cho các trường so sánh (người dùng chốt "giữ của anh, báo xung đột"). Trạng thái xung đột tính ở trang
 *   hiệu chỉnh (lib/qlvt/hieu-chinh.ts), không ảnh hưởng việc áp.
 * Cột trả về: như qlvt_ds_giay (ngày là date) + loai, khoa, biLoai, nguon ('QLVT' | 'BO_SUNG'), coHc, nd (số giấy KHÁC nhau
 * cùng khoá; null khi apHc = false) — loại hàng loạt dùng nd thay vì tự tính lại vân tay (lần xem đầu sau khi nạp danh sách mới
 * từng mất 20–40 giây vì kế hoạch nested loop chạy lại sqlNguon theo từng khoá).
 */
export function sqlNguon(lanId: string, loai: LoaiGiay, apHc: boolean): Prisma.Sql {
  if (!apHc) {
    return Prisma.sql`
      select g.loai, g.stt, g."soGiay", g."bienSo", g.mst, g."tenDonVi", g."loaiDonVi", g."khuVuc", g."maLoai", g."mauPhuHieu",
             g."capLanThu", g."loaiHinh", g."cuaKhau", g."hanNgach", g."ngayCap", g."ngayHetHan",
             null::text as khoa, false as "biLoai", 'QLVT'::text as nguon, false as "coHc", null::int as nd
      from qlvt_ds_giay g where g."lanDongBoId" = ${lanId}::bigint and g.loai = ${loai}`
  }
  const tr = (f: string) => Prisma.raw(`case when s.truong ? '${f}' then s.truong->'${f}'->>'moi' when bs.giay ? '${f}' then bs.giay->>'${f}' end`)
  // b1/b2: nd = số giấy KHÁC nhau cùng khoá (vân tay); ndBs = như vậy theo "khoaBs" (GPKD: số giấy, mọi MST — khoá của giấy
  // bổ sung tay không có MST, Codex VT-08 #1). Hiệu chỉnh chỉ áp khi mọi giấy khớp giống hệt nhau (nd = 1), khoá khớp nhiều
  // giấy khác nhau → không áp, trang hiệu chỉnh báo MO_HO (#2).
  return Prisma.sql`
    select * from (
      with b as (
        select g.*, k.khoa, case when g.loai = 'GPKD' then split_part(k.khoa, '|M', 1) || '|M' else k.khoa end as "khoaBs",
          ${sqlVanTay('g')} as "vanTay"
        from qlvt_ds_giay g
          cross join lateral (select public.qlvt_khoa_giay(g.loai, g."maLoai", g."soGiay", g."bienSo", g.mst, g."ngayCap") as khoa) k
        where g."lanDongBoId" = ${lanId}::bigint and g.loai = ${loai}
      ), b1 as (
        select b.*, row_number() over (partition by b.khoa order by b.stt) as rn,
          dense_rank() over (partition by b.khoa order by b."vanTay") as dr,
          dense_rank() over (partition by b."khoaBs" order by b."vanTay") as "drBs"
        from b
      ), b2 as (
        select b1.*, max(b1.dr) over (partition by b1.khoa) as nd, max(b1."drBs") over (partition by b1."khoaBs") as "ndBs" from b1
      ), h as (
        select * from qlvt_hc_giay where loai = ${loai} and "trangThai" = 'HIEU_LUC'
      )
      select b2.loai, b2.stt, b2."soGiay", b2."bienSo", b2.mst,
        coalesce(${tr('tenDonVi')}, b2."tenDonVi") as "tenDonVi",
        coalesce(${tr('loaiDonVi')}, b2."loaiDonVi") as "loaiDonVi",
        coalesce(${tr('khuVuc')}, b2."khuVuc") as "khuVuc",
        b2."maLoai", b2."mauPhuHieu", b2."capLanThu", b2."loaiHinh", b2."cuaKhau", b2."hanNgach",
        -- ngày: chỉ áp khi cặp sau khi ghép còn đúng thứ tự (QLVT lần sau có thể đổi ngày cấp — Codex VT-08 vòng 2 #1);
        -- mâu thuẫn → giữ cả hai ngày QLVT, trang hiệu chỉnh báo XUNG_DOT.
        case when nd.ok then nd.cap else b2."ngayCap" end as "ngayCap",
        case when nd.ok then nd.het else b2."ngayHetHan" end as "ngayHetHan",
        b2.khoa,
        (l.id is not null and (not l."loaiBanSao" or b2.rn > 1)) as "biLoai",
        'QLVT'::text as nguon,
        exists (select 1 from h x where x.khoa = b2.khoa or (x.kieu = 'BO_SUNG' and x.khoa = b2."khoaBs")) as "coHc",
        b2.nd::int as nd
      from b2
        left join h s on s.kieu = 'SUA' and s.khoa = b2.khoa and b2.nd = 1
        left join h l on l.kieu = 'LOAI' and l.khoa = b2.khoa and b2.nd = 1
        left join h bs on bs.kieu = 'BO_SUNG' and bs.khoa = b2."khoaBs" and b2."ndBs" = 1
        cross join lateral (
          select x.cap, x.het, (x.cap is null or x.het is null or x.het >= x.cap) as ok
          from (select coalesce((${tr('ngayCap')})::date, b2."ngayCap") as cap,
                       coalesce((${tr('ngayHetHan')})::date, b2."ngayHetHan") as het) x
        ) nd
      union all
      select h.loai, (-h.id)::int, h.giay->>'soGiay', h.giay->>'bienSo', null::text, h.giay->>'tenDonVi', h.giay->>'loaiDonVi',
        h.giay->>'khuVuc', h.giay->>'maLoai', h.giay->>'mauPhuHieu', h.giay->>'capLanThu', h.giay->>'loaiHinh',
        h.giay->>'cuaKhau', h.giay->>'hanNgach', (h.giay->>'ngayCap')::date, (h.giay->>'ngayHetHan')::date,
        h.khoa, false, 'BO_SUNG'::text, true, 1
      from h where h.kieu = 'BO_SUNG' and not exists (select 1 from b where b."khoaBs" = h.khoa)
    ) nguon_hc`
}

/**
 * Vân tay một giấy QLVT (md5 mọi trường nghiệp vụ, không gồm stt) — so "các giấy cùng khoá có giống hệt nhau" ở sqlNguon và
 * trang hiệu chỉnh (cùng một định nghĩa). `a` là bí danh bảng qlvt_ds_giay, chỉ hằng trong mã.
 */
export function sqlVanTay(a: 'g'): Prisma.Sql {
  return Prisma.raw(`md5(row(${a}."soGiay", ${a}."bienSo", ${a}.mst, ${a}."tenDonVi", ${a}."loaiDonVi", ${a}."khuVuc", ${a}."maLoai",
    ${a}."mauPhuHieu", ${a}."capLanThu", ${a}."loaiHinh", ${a}."cuaKhau", ${a}."hanNgach", ${a}."ngayCap", ${a}."ngayHetHan")::text)`)
}

/** Mảnh SQL (đã tham số hoá): stt các dòng NGHI TRÙNG trong một loại giấy của một danh sách — cùng số giấy, hoặc cùng biển số
 *  (bỏ ký tự phân cách) và cùng mã loại/lĩnh vực. Dùng chung cho lọc, đếm, dashboard để cùng một định nghĩa.
 *  apHc: xét trên số đã hiệu chỉnh và BỎ giấy đã loại (loại giấy cũ → cặp trùng tự hết). */
export function sqlTrung(lanId: string, loai: LoaiGiay, chiConHanTu: string | null = null, apHc = false): Prisma.Sql {
  // chiConHanTu (YYYY-MM-DD): chỉ xét trùng GIỮA các giấy còn hạn theo ngày (hoặc không ghi hạn) — "trùng thật";
  // null: xét trên cả danh sách (Codex VT-07.1: nhóm trùng phải tính sau bộ lọc hạn khi người xem chọn "còn hạn").
  return Prisma.sql`
    select x.stt from (
      select stt, "soGiay",
        nullif(regexp_replace(upper(coalesce("bienSo", '')), '[^A-Z0-9]', '', 'g'), '') as b,
        count(*) over (partition by "soGiay") as c1,
        count(*) over (partition by nullif(regexp_replace(upper(coalesce("bienSo", '')), '[^A-Z0-9]', '', 'g'), ''), "maLoai") as c2
      from (${sqlNguon(lanId, loai, apHc)}) g where not "biLoai"
        and (${chiConHanTu}::date is null or "ngayHetHan" is null or "ngayHetHan" >= ${chiConHanTu}::date)) x
    where (x."soGiay" is not null and x.c1 > 1) or (x.b is not null and x.c2 > 1)`
}

/** Ngày hôm nay theo giờ Việt Nam (mốc tính "sắp hết hạn"). */
export function homNay(): string {
  return ngayVietNam(new Date())
}

export type DongDs = {
  stt: number; soGiay: string | null; bienSo: string | null; mst: string | null; tenDonVi: string | null; loaiDonVi: string
  khuVuc: string; maLoai: string | null; mauPhuHieu: string | null; capLanThu: string | null; loaiHinh: string | null
  cuaKhau: string | null; hanNgach: string | null; ngayCap: string | null; ngayHetHan: string | null
  /** VT-08a (chỉ có nghĩa khi áp hiệu chỉnh) */
  khoa: string | null; biLoai: boolean; nguon: 'QLVT' | 'BO_SUNG'; coHc: boolean
}

/**
 * Đọc dòng theo bộ lọc (tham số hoá hoàn toàn; giá trị null = không lọc). `tim` khớp số giấy, MST, tên đơn vị (không phân
 * biệt hoa thường) hoặc biển số đã bỏ dấu gạch/chấm/khoảng trắng.
 * apHc (VT-08a): áp hiệu chỉnh — mặc định ẩn giấy đã loại; l.hc = LOAI chỉ xem giấy đã loại, CO giấy có hiệu chỉnh,
 * BO_SUNG giấy bổ sung tay.
 */
export async function docDongDs(lanId: string, l: LocDs, gioiHan: number, boQua: number, apHc = false): Promise<{ tong: number; dong: DongDs[] }> {
  const hn = homNay()
  // hh: -1 đã quá ngày hết hạn; 0 còn hạn theo ngày (kể cả không ghi hạn); 30/60/90 sắp hết hạn.
  const conHan = l.hh === 0
  const tu = l.hh === null || conHan ? null : l.hh === -1 ? '1900-01-01' : hn
  const den = l.hh === null || conHan ? null : l.hh === -1 ? congNgay(hn, -1) : congNgay(hn, l.hh)
  const tim = l.tim ? '%' + l.tim.toLowerCase().replace(/[\\%_]/g, (c) => '\\' + c) + '%' : null
  const timBien = l.tim ? l.tim.toUpperCase().replace(/[^A-Z0-9]/g, '') : ''
  const timBienMau = timBien.length >= 3 ? '%' + timBien + '%' : null
  const hc = apHc ? l.hc : null
  const dieuKien = Prisma.sql`
    where (${l.ma}::text is null or "maLoai" = ${l.ma}) and (${l.ldv}::text is null or "loaiDonVi" = ${l.ldv})
      and (${l.kv}::text is null or "khuVuc" = ${l.kv})
      and (${tu}::date is null or "ngayHetHan" between ${tu}::date and ${den}::date)
      and (not ${conHan}::boolean or "ngayHetHan" is null or "ngayHetHan" >= ${hn}::date)
      and (not ${l.trung}::boolean or stt in (${sqlTrung(lanId, l.loai, conHan ? hn : null, apHc)}))
      and (case ${hc}::text when 'LOAI' then "biLoai" when 'CO' then "coHc" and not "biLoai" when 'BO_SUNG' then nguon = 'BO_SUNG' else not "biLoai" end)
      and (${tim}::text is null or lower(coalesce("soGiay", '')) like ${tim} or lower(coalesce(mst, '')) like ${tim}
           or lower(coalesce("tenDonVi", '')) like ${tim}
           or (${timBienMau}::text is not null and regexp_replace(upper(coalesce("bienSo", '')), '[^A-Z0-9]', '', 'g') like ${timBienMau}))`
  const nguon = sqlNguon(lanId, l.loai, apHc)
  const [dem, dong] = await Promise.all([
    db.$queryRaw<{ n: number }[]>`select count(*)::int as n from (${nguon}) g ${dieuKien}`,
    db.$queryRaw<DongDs[]>`
      select stt, "soGiay", "bienSo", mst, "tenDonVi", "loaiDonVi", "khuVuc", "maLoai", "mauPhuHieu", "capLanThu", "loaiHinh",
             "cuaKhau", "hanNgach", to_char("ngayCap", 'YYYY-MM-DD') as "ngayCap", to_char("ngayHetHan", 'YYYY-MM-DD') as "ngayHetHan",
             khoa, "biLoai", nguon, "coHc"
      from (${nguon}) g ${dieuKien}
      order by
        -- xem trùng: sắp theo biển số → mã loại → số giấy (cặp cùng biển số + cùng mã đứng cạnh nhau; cặp chỉ trùng số
        -- giấy mà khác biển số có thể nằm xa nhau — trang ghi rõ cách sắp)
        case when ${l.trung}::boolean then nullif(regexp_replace(upper(coalesce("bienSo", '')), '[^A-Z0-9]', '', 'g'), '') end nulls last,
        case when ${l.trung}::boolean then "maLoai" end nulls last,
        case when ${l.trung}::boolean then "soGiay" end nulls last,
        "ngayHetHan" asc nulls last, stt
      limit ${gioiHan} offset ${boQua}`,
  ])
  return { tong: dem[0]?.n ?? 0, dong }
}

/** VT-08a: số giấy ĐÃ HIỆU CHỈNH theo loại (bỏ giấy đã loại, cộng giấy bổ sung) — cho tab loại giấy của danh sách. */
export async function demTongHc(lanId: string): Promise<Record<LoaiGiay, number>> {
  const tatCa = Prisma.join(LOAI_GIAY.map((l) => Prisma.sql`(${sqlNguon(lanId, l, true)})`), ' union all ')
  const r = await db.$queryRaw<{ loai: LoaiGiay; tong: number }[]>`
    select loai, count(*) filter (where not "biLoai")::int as tong from (${tatCa}) x group by loai`
  const ra = Object.fromEntries(LOAI_GIAY.map((l) => [l, 0])) as Record<LoaiGiay, number>
  for (const x of r) ra[x.loai] = x.tong
  return ra
}

/** Số giấy sắp hết hạn (tính từ hôm nay) và đã quá ngày hết hạn nhưng còn ghi hiệu lực, theo loại giấy.
 *  apHc (VT-08a): đếm trên số đã hiệu chỉnh, bỏ giấy đã loại; thêm `loai_` = số giấy đã loại, `boSung` = giấy bổ sung tay. */
export async function demHetHan(lanId: string, apHc = false) {
  const hn = homNay()
  const tatCa = Prisma.join(LOAI_GIAY.map((l) => Prisma.sql`(${sqlNguon(lanId, l, apHc)})`), ' union all ')
  const [r, trung] = await Promise.all([db.$queryRaw<{ loai: LoaiGiay; tong: number; con: number; khong: number; qua: number; d30: number; d60: number; d90: number; daLoai: number; boSung: number }[]>`
    select loai, count(*) filter (where not "biLoai")::int as tong,
      -- còn hạn theo NGÀY (QLVT không tự chuyển giấy hết hạn sang hết hiệu lực — liên vận 03/12/2026: 3.292/6.227 đã quá hạn).
      -- con GỒM giấy không ghi hạn (khong) — hiển thị tách riêng để không hiểu nhầm là chắc chắn còn dùng được (Codex VT-07.1).
      count(*) filter (where not "biLoai" and ("ngayHetHan" is null or "ngayHetHan" >= ${hn}::date))::int as con,
      count(*) filter (where not "biLoai" and "ngayHetHan" is null)::int as khong,
      count(*) filter (where not "biLoai" and "ngayHetHan" < ${hn}::date)::int as qua,
      count(*) filter (where not "biLoai" and "ngayHetHan" between ${hn}::date and ${congNgay(hn, 30)}::date)::int as d30,
      count(*) filter (where not "biLoai" and "ngayHetHan" between ${hn}::date and ${congNgay(hn, 60)}::date)::int as d60,
      count(*) filter (where not "biLoai" and "ngayHetHan" between ${hn}::date and ${congNgay(hn, 90)}::date)::int as d90,
      count(*) filter (where "biLoai")::int as "daLoai",
      count(*) filter (where nguon = 'BO_SUNG')::int as "boSung"
    from (${tatCa}) g group by loai`,
  // Số dòng nghi trùng từng loại: cùng định nghĩa với bộ lọc trung=1 (sqlTrung).
  Promise.all(LOAI_GIAY.map(async (l) => [l, (await db.$queryRaw<{ n: number }[]>`select count(*)::int as n from (${sqlTrung(lanId, l, null, apHc)}) t`)[0]?.n ?? 0] as const)),
  ])
  const nTrung = new Map(trung)
  return { homNay: hn, theoLoai: new Map(r.map((x) => [x.loai, { ...x, trung: nTrung.get(x.loai) ?? 0 }])) }
}

/** Liên vận theo cửa khẩu (chuỗi cửa khẩu ghi trên giấy, gộp theo tên) — 10 nhóm lớn nhất. */
export async function lienVanTheoCuaKhau(lanId: string) {
  return db.$queryRaw<{ ten: string; n: number }[]>`
    select coalesce("cuaKhau", 'Chưa ghi cửa khẩu') as ten, count(*)::int as n
    from qlvt_ds_giay where "lanDongBoId" = ${lanId}::bigint and loai = 'LV'
    group by 1 order by 2 desc limit 10`
}

/** Ghi nhật ký xem/xuất danh sách (bộ lọc, không kèm nội dung). Trả false nếu không ghi được: nơi gọi KHÔNG được trả dữ liệu (yêu cầu "mỗi lần xem đều ghi",
 *  Codex VT-07 #2). */
export async function ghiNhatKyDs(userId: string, action: 'QLVT_XEM_DS' | 'QLVT_XUAT_DS', lanId: string, l: LocDs, soDong: number): Promise<boolean> {
  try {
    await db.auditLog.create({
      data: {
        userId, action, module: 'qlvt', targetId: lanId, targetType: 'qlvt_ds_lan',
        detail: JSON.stringify({ loai: l.loai, ma: l.ma, ldv: l.ldv, kv: l.kv, hh: l.hh, trung: l.trung, goc: l.goc, hc: l.hc, coTim: !!l.tim, trang: l.trang, soDong }),
      },
    })
    return true
  } catch (e) {
    ghiLoi('không ghi được nhật ký xem danh sách', e)
    return false
  }
}
