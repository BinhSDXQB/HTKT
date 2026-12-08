// QV-05: đối chiếu danh mục đối tượng QLVT giữa migration trong kho (app/prisma/migrations_manual/06*_qlvt_*.sql, bỏ
// *_rollback) và CSDL (information_schema, pg_trigger, pg_proc, pg_indexes). CHỈ ĐỌC: phiên đặt
// default_transaction_read_only, mọi truy vấn chạy trong BEGIN READ ONLY và tự kiểm transaction_read_only = on.
// Không in chuỗi kết nối. Không đọc dữ liệu nghiệp vụ (chỉ danh mục hệ thống + số dòng ước lượng từ pg_class).
//
// Chạy (từ thư mục app):
//   node ../tools/qlvt/doi-chieu-danh-muc-qlvt.mjs --ban-sao          # bản sao ql_htkt_thu051
//   node ../tools/qlvt/doi-chieu-danh-muc-qlvt.mjs                    # CSDL thật (theo .env), chỉ đọc
//   thêm --ghi để ghi docs/database/QLVT_DANH_MUC_BANG.md
// Mã thoát: 0 khớp, 1 có lệch, 2 lỗi.
import { createRequire } from 'node:module'
import fs from 'node:fs'
import path from 'node:path'

const GOC = 'C:/Troly/HTKT'
const THU_MUC_MIG = path.join(GOC, 'app/prisma/migrations_manual')
const TEP_RA = path.join(GOC, 'docs/database/QLVT_DANH_MUC_BANG.md')
const BAN_SAO = 'ql_htkt_thu051'
const require = createRequire(path.join(GOC, 'app/package.json'))
const { Client } = require('pg')

/** Việc nghiệp vụ sở hữu từng migration (theo TASKS/DECISIONS). */
const CHU_SO_HUU = {
  '061': 'VT-05 đồng bộ số liệu từ tiện ích (Phòng QLVT)',
  '062': 'VT-07 danh sách giấy',
  '063': 'VT-08a hiệu chỉnh giấy',
  '064': 'VT-08b bảng tổng hợp',
  '066': 'VT-12 B2 giới hạn danh sách chờ duyệt',
}

/** Mô tả bổ sung cho bảng mà migration không có tiêu đề/COMMENT riêng (đọc từ định nghĩa bảng + trigger, 08/12/2026). */
const MO_TA_BO_SUNG = {
  qlvt_phien_hien_hanh: 'Con trỏ phiên hiện hành (một dòng, id = 1): lần đồng bộ OK đã niêm phong đang được dùng; không xoá, mỗi lần đổi ghi lịch sử (061 §8)',
  qlvt_phien_lich_su: 'Lịch sử đổi con trỏ phiên hiện hành (lần mới, lần trước, người, lúc, lý do); chỉ ghi được qua trigger khi đổi con trỏ (061 §8)',
}

// ── Tách câu lệnh SQL: bỏ chú thích, giữ chuỗi; thân $tag$…$tag$ thay bằng ký hiệu (không quét DDL bên trong) ──
export function tachCau(sql, than = []) {
  const cau = []
  let cur = '', i = 0
  while (i < sql.length) {
    const ch = sql[i], nx = sql[i + 1]
    if (ch === '-' && nx === '-') { while (i < sql.length && sql[i] !== '\n') i++; continue }
    if (ch === '/' && nx === '*') { // chú thích khối lồng được như PostgreSQL
      let d = 1, j = i + 2
      while (j < sql.length && d) { if (sql.startsWith('/*', j)) { d++; j += 2 } else if (sql.startsWith('*/', j)) { d--; j += 2 } else j++ }
      i = j; cur += ' '; continue
    }
    if (ch === "'") {
      const eStr = /[Ee]/.test(sql[i - 1] ?? '') && !/[A-Za-z0-9_]/.test(sql[i - 2] ?? '') // E'…' cho phép \'
      let j = i + 1
      while (j < sql.length) {
        if (eStr && sql[j] === '\\') { j += 2; continue }
        if (sql[j] === "'" && sql[j + 1] === "'") { j += 2; continue }
        if (sql[j] === "'") break
        j++
      }
      cur += sql.slice(i, j + 1); i = j + 1; continue
    }
    if (ch === '"') { // "" trong định danh có nháy
      let j = i + 1
      while (j < sql.length) { if (sql[j] === '"' && sql[j + 1] === '"') { j += 2; continue } if (sql[j] === '"') break; j++ }
      cur += sql.slice(i, j + 1); i = j + 1; continue
    }
    if (ch === '$') {
      const m = /^\$([A-Za-z_][A-Za-z0-9_]*)?\$/.exec(sql.slice(i))
      if (m) {
        const j = sql.indexOf(m[0], i + m[0].length)
        than.push(sql.slice(i + m[0].length, j < 0 ? sql.length : j))
        cur += ` $THAN${than.length - 1}$ `; i = j < 0 ? sql.length : j + m[0].length; continue
      }
    }
    if (ch === ';') { if (cur.trim()) cau.push(cur.replace(/\s+/g, ' ').trim()); cur = ''; i++; continue }
    cur += ch; i++
  }
  if (cur.trim()) cau.push(cur.replace(/\s+/g, ' ').trim())
  return cau
}

/** Tách theo dấu phẩy ở mức ngoài cùng (không trong ngoặc, chuỗi). */
function tachPhay(s) {
  const out = []; let d = 0, cur = '', q = null
  for (const ch of s) {
    if (q) { cur += ch; if (ch === q) q = null; continue }
    if (ch === "'" || ch === '"') { q = ch; cur += ch; continue }
    if (ch === '(') d++
    if (ch === ')') d--
    if (ch === ',' && d === 0) { out.push(cur.trim()); cur = ''; continue }
    cur += ch
  }
  if (cur.trim()) out.push(cur.trim())
  return out
}

const ten = (s) => s.replace(/^public\./i, '').replace(/"/g, '')
const ID = String.raw`((?:public\.)?"?[A-Za-z_][A-Za-z0-9_]*"?)`

/** Mô tả bảng: dòng chú thích "-- …" ngay trên CREATE TABLE (bỏ số thứ tự đầu dòng). */
function moTaTuChuThich(raw) {
  const kq = {}
  const dong = raw.split(/\r?\n/)
  dong.forEach((l, i) => {
    const m = /^\s*CREATE TABLE (?:IF NOT EXISTS )?(?:public\.)?"?(\w+)"?/i.exec(l)
    if (!m) return
    for (let j = i - 1; j >= 0 && j >= i - 3; j--) {
      // Chỉ nhận dòng tiêu đề đánh số ("-- 3. …"); dòng gạch ngang, đoạn văn tiếp nối thì bỏ (dùng COMMENT ON TABLE).
      const c = /^\s*--\s*\d+[a-z]?[.)]\s+(.+)$/i.exec(dong[j])
      if (c) { kq[m[1]] = c[1].trim(); break }
      if (/^\s*--/.test(dong[j])) continue
      if (dong[j].trim()) break
    }
  })
  return kq
}

/**
 * Giải khối DO theo đúng một mẫu đang dùng ở 061: FOREACH v IN ARRAY ARRAY['a', …] LOOP … EXECUTE format('CREATE TRIGGER
 * %I … ON public.%I …', v || '_duoi', v) … END LOOP, có thể nằm trong IF v NOT IN ('x', …) THEN … END IF.
 * Trả { trigger: [{bang, ten}], conLai } — conLai = số EXECUTE không giải được (báo UNKNOWN, không bỏ qua im lặng).
 */
export function giaiKhoiDo(than) {
  const b = than.replace(/--[^\n]*/g, '')
  const tongExec = (b.match(/\bEXECUTE\s+(?!FUNCTION\b|PROCEDURE\b)/gi) ?? []).length
  const trigger = []
  let giai = 0, v
  const reVong = /FOREACH\s+(\w+)\s+IN\s+ARRAY\s+ARRAY\[([^\]]*)\]\s+LOOP([\s\S]*?)END\s+LOOP/gi
  while ((v = reVong.exec(b))) {
    const bien = v[1], ds = [...v[2].matchAll(/'([^']*)'/g)].map((x) => x[1]), trong = v[3]
    const reExec = new RegExp(String.raw`EXECUTE\s+format\(\s*'CREATE\s+TRIGGER\s+%I\s[^']*\sON\s+(?:public\.)?%I\s[^']*'\s*,\s*` + bien
      + String.raw`\s*\|\|\s*'(\w+)'\s*,\s*` + bien + String.raw`\s*\)`, 'gi')
    let e
    while ((e = reExec.exec(trong))) {
      giai++
      const truoc = trong.slice(0, e.index)
      const reIf = new RegExp(String.raw`IF\s+` + bien + String.raw`\s+NOT\s+IN\s*\(([^)]*)\)\s+THEN`, 'gi')
      let loai = [], x
      while ((x = reIf.exec(truoc))) loai = /END\s+IF/i.test(truoc.slice(x.index)) ? [] : [...x[1].matchAll(/'([^']*)'/g)].map((y) => y[1])
      for (const t of ds) if (!loai.includes(t)) trigger.push({ bang: t, ten: t + e[1] })
    }
  }
  return { trigger, conLai: tongExec - giai }
}

/** Áp lần lượt các migration lên mô hình rỗng → danh mục mong đợi. */
export function moHinhTuMigration(tep) {
  const m = { tep: tep.map((x) => x.file), bang: {}, ham: {}, trigger: {}, index: {}, khoiDo: [], doChuaGiai: [], bangNgoai: new Set() }
  for (const { file, sql } of tep) {
    const so = file.slice(0, 3)
    const moTa = moTaTuChuThich(sql)
    const than = []
    for (const c of tachCau(sql, than)) {
      let r
      if ((r = new RegExp(`^CREATE TABLE (?:IF NOT EXISTS )?${ID} \\((.*)\\)\\s*$`, 'is').exec(c))) {
        const t = ten(r[1]); const cot = []
        for (const p of tachPhay(r[2])) {
          if (/^(CONSTRAINT|PRIMARY|UNIQUE|CHECK|FOREIGN|EXCLUDE|LIKE)\b/i.test(p)) continue
          const k = /^"?([A-Za-z_][A-Za-z0-9_]*)"?/.exec(p); if (k) cot.push(k[1])
        }
        m.bang[t] = { file, so, cot, moTa: moTa[t] ?? null }
      } else if ((r = new RegExp(`^ALTER TABLE (?:IF EXISTS )?(?:ONLY )?${ID} (.*)$`, 'is').exec(c))) {
        const t = ten(r[1])
        if (!m.bang[t]) { m.bangNgoai.add(`${t} (${file})`); continue }
        for (const a of tachPhay(r[2])) {
          let x
          if ((x = /^ADD (?:COLUMN )?(?:IF NOT EXISTS )?"?([A-Za-z_]\w*)"?/i.exec(a)) && !/^ADD (CONSTRAINT|PRIMARY|UNIQUE|CHECK|FOREIGN)\b/i.test(a)) {
            if (!m.bang[t].cot.includes(x[1])) m.bang[t].cot.push(x[1])
          } else if ((x = /^DROP (?:COLUMN )?(?:IF EXISTS )?"?([A-Za-z_]\w*)"?/i.exec(a)) && !/^DROP (CONSTRAINT|DEFAULT|NOT)\b/i.test(a)) {
            m.bang[t].cot = m.bang[t].cot.filter((y) => y !== x[1])
          } else if ((x = /^RENAME (?:COLUMN )?"?(\w+)"? TO "?(\w+)"?/i.exec(a))) {
            m.bang[t].cot = m.bang[t].cot.map((y) => (y === x[1] ? x[2] : y))
          }
        }
      } else if ((r = new RegExp(`^DROP TABLE (?:IF EXISTS )?(.*?)(?: CASCADE| RESTRICT)?$`, 'i').exec(c))) {
        for (const t of tachPhay(r[1])) delete m.bang[ten(t)]
      } else if ((r = new RegExp(`^CREATE (?:UNIQUE )?INDEX (?:CONCURRENTLY )?(?:IF NOT EXISTS )?"?(\\w+)"? ON (?:ONLY )?${ID}`, 'i').exec(c))) {
        m.index[r[1]] = { bang: ten(r[2]), file }
      } else if ((r = /^DROP INDEX (?:CONCURRENTLY )?(?:IF EXISTS )?(.*?)(?: CASCADE| RESTRICT)?$/i.exec(c))) {
        for (const t of tachPhay(r[1])) delete m.index[ten(t)]
      } else if ((r = new RegExp(`^CREATE (?:OR REPLACE )?(?:CONSTRAINT )?TRIGGER "?(\\w+)"? .*? ON ${ID}`, 'i').exec(c))) {
        m.trigger[`${ten(r[2])}.${r[1]}`] = { bang: ten(r[2]), ten: r[1], file }
      } else if ((r = new RegExp(`^DROP TRIGGER (?:IF EXISTS )?"?(\\w+)"? ON ${ID}`, 'i').exec(c))) {
        delete m.trigger[`${ten(r[2])}.${r[1]}`]
      } else if ((r = new RegExp(`^CREATE (?:OR REPLACE )?FUNCTION ${ID}\\s*\\(`, 'i').exec(c))) {
        m.ham[ten(r[1])] = { file }
      } else if ((r = new RegExp(`^DROP FUNCTION (?:IF EXISTS )?${ID}`, 'i').exec(c))) {
        delete m.ham[ten(r[1])]
      } else if ((r = new RegExp(`^COMMENT ON TABLE ${ID} IS '((?:[^']|'')*)'`, 'i').exec(c))) {
        const t = ten(r[1]); if (m.bang[t]) { m.bang[t].moTa = r[2].replace(/''/g, "'"); m.bang[t].tuComment = true } // ưu tiên hơn chú thích
      } else if (/^DO\b/i.test(c)) {
        m.khoiDo.push(file)
        const sh = /\$THAN(\d+)\$/.exec(c)
        const g = giaiKhoiDo(sh ? than[+sh[1]] : '')
        for (const t of g.trigger) m.trigger[`${t.bang}.${t.ten}`] = { bang: t.bang, ten: t.ten, file, tuKhoiDo: true }
        if (g.conLai) m.doChuaGiai.push(`${file}: ${g.conLai} lệnh EXECUTE chưa giải được`)
      }
    }
  }
  return m
}

export function docMigration() {
  return fs.readdirSync(THU_MUC_MIG)
    .filter((f) => /^06\d_qlvt_.*\.sql$/.test(f) && !/_rollback\.sql$/.test(f))
    .sort()
    .map((file) => ({ file, sql: fs.readFileSync(path.join(THU_MUC_MIG, file), 'utf8') }))
}

async function docCsdl(c) {
  const q = async (s, p = []) => (await c.query(s, p)).rows
  const bang = await q(`select t.tablename, t.tableowner, greatest(cl.reltuples, -1)::bigint uoc, obj_description(cl.oid, 'pg_class') ghi_chu
    from pg_tables t join pg_class cl on cl.relname = t.tablename and cl.relnamespace = 'public'::regnamespace
    where t.schemaname = 'public' and t.tablename like 'qlvt\\_%' order by 1`)
  const cot = await q(`select table_name, column_name from information_schema.columns where table_schema = 'public' and table_name like 'qlvt\\_%' order by table_name, ordinal_position`)
  const trg = await q(`select cl.relname bang, t.tgname ten, t.tgenabled bat, p.proname ham
    from pg_trigger t join pg_class cl on cl.oid = t.tgrelid join pg_proc p on p.oid = t.tgfoid
    where not t.tgisinternal and cl.relnamespace = 'public'::regnamespace and (cl.relname like 'qlvt\\_%' or t.tgname like 'qlvt\\_%')`)
  const ham = await q(`select proname from pg_proc where pronamespace = 'public'::regnamespace and proname like 'qlvt\\_%'`)
  const idx = await q(`select i.indexname, i.tablename, exists(select 1 from pg_constraint k join pg_class ic on ic.oid = k.conindid
      where ic.relname = i.indexname and ic.relnamespace = 'public'::regnamespace) rang_buoc
    from pg_indexes i where i.schemaname = 'public' and i.tablename like 'qlvt\\_%'`)
  return { bang, cot, trg, ham, idx }
}

/**
 * Định nghĩa đầy đủ theo catalog (khoá → văn bản do PostgreSQL tự sinh): bảng (loại, RLS, tuỳ chọn), cột (kiểu, NOT NULL,
 * mặc định, identity, generated), ràng buộc (pg_get_constraintdef + đã kiểm chưa), chỉ mục (pg_get_indexdef + hợp lệ),
 * trigger (pg_get_triggerdef + bật/tắt), hàm (chữ ký + md5 của pg_get_functiondef, bỏ ký tự CR để CRLF/LF của tệp migration không thành lệch giả). Phạm vi: bảng public.qlvt_*, hàm
 * public.qlvt_* và mọi hàm được trigger trên các bảng đó gọi. KHÔNG so: quyền GRANT, chủ sở hữu, thống kê, dữ liệu.
 */
export async function docDinhNghia(c) {
  const q = async (s) => (await c.query(s)).rows
  const BANG = `cl.relnamespace = 'public'::regnamespace and cl.relname like 'qlvt\\_%'`
  const kq = new Map()
  for (const r of await q(`select cl.relname k, cl.relkind::text || ' rls=' || cl.relrowsecurity || '/' || cl.relforcerowsecurity
      || coalesce(' ' || array_to_string(cl.reloptions, ','), '') v from pg_class cl where ${BANG} and cl.relkind in ('r','p','v','m','f')`)) kq.set(`bảng ${r.k}`, r.v)
  for (const r of await q(`select cl.relname || '.' || a.attname k, format_type(a.atttypid, a.atttypmod)
      || case when a.attnotnull then ' NOT NULL' else '' end || coalesce(' DEFAULT ' || pg_get_expr(d.adbin, d.adrelid), '')
      || case when a.attidentity <> '' then ' IDENTITY ' || a.attidentity::text else '' end
      || case when a.attgenerated <> '' then ' GENERATED ' || a.attgenerated::text else '' end v
      from pg_attribute a join pg_class cl on cl.oid = a.attrelid left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
      where ${BANG} and cl.relkind in ('r','p') and a.attnum > 0 and not a.attisdropped`)) kq.set(`cột ${r.k}`, r.v)
  for (const r of await q(`select cl.relname || '.' || k.conname k, pg_get_constraintdef(k.oid)
      || case when k.convalidated then '' else ' NOT VALID' end || case when k.condeferrable then ' DEFERRABLE' || case when k.condeferred then ' INITIALLY DEFERRED' else '' end else '' end v
      from pg_constraint k join pg_class cl on cl.oid = k.conrelid where ${BANG}`)) kq.set(`ràng buộc ${r.k}`, r.v)
  for (const r of await q(`select ic.relname k, pg_get_indexdef(ic.oid) || case when x.indisvalid then '' else ' [KHÔNG HỢP LỆ]' end v
      from pg_index x join pg_class ic on ic.oid = x.indexrelid join pg_class cl on cl.oid = x.indrelid where ${BANG}`)) kq.set(`chỉ mục ${r.k}`, r.v)
  for (const r of await q(`select cl.relname || '.' || t.tgname k, pg_get_triggerdef(t.oid) || ' [tgenabled=' || t.tgenabled::text || ']' v
      from pg_trigger t join pg_class cl on cl.oid = t.tgrelid where not t.tgisinternal and ${BANG}`)) kq.set(`trigger ${r.k}`, r.v)
  for (const r of await q(`select p.oid::regprocedure::text k, md5(replace(pg_get_functiondef(p.oid), chr(13), '')) v from pg_proc p
      where p.prokind = 'f' and (p.pronamespace = 'public'::regnamespace and p.proname like 'qlvt\\_%'
        or p.oid in (select t.tgfoid from pg_trigger t join pg_class cl on cl.oid = t.tgrelid where not t.tgisinternal and ${BANG}))`)) kq.set(`hàm ${r.k}`, `md5 ${r.v}`)
  return kq
}

export function soDinhNghia(chuan, thuc) {
  const lech = []
  const ngan = (s) => (s.length > 220 ? s.slice(0, 220) + '…' : s)
  for (const [k, v] of chuan) {
    if (!thuc.has(k)) lech.push(`${k}: có trong CSDL chuẩn (dựng từ migration) nhưng KHÔNG có trong CSDL đích`)
    else if (thuc.get(k) !== v) lech.push(`${k}: định nghĩa khác — chuẩn \`${ngan(v)}\` · đích \`${ngan(thuc.get(k))}\``)
  }
  for (const k of thuc.keys()) if (!chuan.has(k)) lech.push(`${k}: có trong CSDL đích nhưng không có trong CSDL chuẩn`)
  return lech
}

/** Bỏ các dòng BEGIN;/COMMIT; đứng riêng của tệp migration để áp cả bộ trong một giao dịch ngoài (rồi ROLLBACK). */
export const boGiaoDichTrongTep = (sql) => sql.replace(/^[ \t]*(BEGIN|COMMIT)[ \t]*;[ \t]*$/gim, '-- ($1 bỏ khi dựng chuẩn)')

/** Đột biến để tự thử (chỉ trong giao dịch dựng chuẩn trên bản sao, sau đó ROLLBACK). Mỗi mục: nhãn + tiền tố khoá lệch mong đợi. */
const DOT_BIEN = [
  ['bỏ một CHECK', async (c) => {
    const r = (await c.query(`select cl.relname t, k.conname n from pg_constraint k join pg_class cl on cl.oid = k.conrelid
      where cl.relnamespace = 'public'::regnamespace and cl.relname like 'qlvt\\_%' and k.contype = 'c' order by 1, 2 limit 1`)).rows[0]
    await c.query(`ALTER TABLE public.${r.t} DROP CONSTRAINT ${r.n}`); return `ràng buộc ${r.t}.${r.n}`
  }],
  ['đổi thuộc tính hàm', async (c) => { await c.query('ALTER FUNCTION public.qlvt_bat_bien() SECURITY DEFINER'); return 'hàm qlvt_bat_bien()' }],
  ['chỉ mục unique thành thường', async (c) => {
    const r = (await c.query(`select ic.relname n, pg_get_indexdef(ic.oid) d from pg_index x join pg_class ic on ic.oid = x.indexrelid
      join pg_class cl on cl.oid = x.indrelid
      where cl.relnamespace = 'public'::regnamespace and cl.relname like 'qlvt\\_%' and x.indisunique and not x.indisprimary
        and not exists(select 1 from pg_constraint k2 where k2.conindid = ic.oid) order by 1 limit 1`)).rows[0]
    await c.query(`DROP INDEX public.${r.n}`); await c.query(r.d.replace('CREATE UNIQUE INDEX', 'CREATE INDEX')); return `chỉ mục ${r.n}`
  }],
  ['bỏ NOT NULL một cột', async (c) => {
    const r = (await c.query(`select cl.relname t, a.attname n from pg_attribute a join pg_class cl on cl.oid = a.attrelid
      where cl.relnamespace = 'public'::regnamespace and cl.relname like 'qlvt\\_%' and cl.relkind = 'r' and a.attnum > 0 and a.attnotnull
        and not exists(select 1 from pg_index x where x.indrelid = cl.oid and x.indisprimary and a.attnum = any(x.indkey))
        and a.attidentity = '' order by 1, 2 limit 1`)).rows[0]
    await c.query(`ALTER TABLE public.${r.t} ALTER COLUMN "${r.n}" DROP NOT NULL`); return `cột ${r.t}.${r.n}`
  }],
  ['tắt một trigger', async (c) => { await c.query('ALTER TABLE public.qlvt_token DISABLE TRIGGER qlvt_token_bv'); return 'trigger qlvt_token.qlvt_token_bv' }],
]

/**
 * Dựng CSDL chuẩn: trên BẢN SAO, trong một giao dịch, áp 06x theo thứ tự rồi đọc định nghĩa; luôn ROLLBACK (bản sao không
 * đổi). Có `tuThu` thì áp thêm đột biến và trả cả định nghĩa sau đột biến.
 */
async function dungChuan(uBanSao, tep, tuThu) {
  const c = new Client({ connectionString: uBanSao.toString(), application_name: 'qv05-dung-chuan-ban-sao' })
  await c.connect()
  try {
    if ((await c.query('select current_database() d')).rows[0].d !== BAN_SAO) throw new Error('Sai CSDL bản sao')
    await c.query('BEGIN')
    for (const { sql } of tep) await c.query(boGiaoDichTrongTep(sql))
    const chuan = await docDinhNghia(c)
    const ten = await docCsdl(c)
    let dotBien = null
    if (tuThu) {
      dotBien = []
      for (const [nhan, lam] of DOT_BIEN) dotBien.push({ nhan, khoa: await lam(c) })
      dotBien.sau = await docDinhNghia(c)
    }
    return { chuan, ten, dotBien }
  } finally {
    await c.query('ROLLBACK').catch(() => {})
    await c.end()
  }
}

function doiChieu(mh, db) {
  const lech = []
  const bangDb = new Map(db.bang.map((b) => [b.tablename, b]))
  for (const t of Object.keys(mh.bang)) if (!bangDb.has(t)) lech.push(`Bảng ${t} có trong ${mh.bang[t].file} nhưng KHÔNG có trong CSDL`)
  for (const t of bangDb.keys()) if (!mh.bang[t]) lech.push(`Bảng ${t} có trong CSDL nhưng không migration nào trong kho tạo`)
  for (const [t, b] of Object.entries(mh.bang)) {
    if (!bangDb.has(t)) continue
    const thuc = db.cot.filter((x) => x.table_name === t).map((x) => x.column_name)
    for (const k of b.cot) if (!thuc.includes(k)) lech.push(`Cột ${t}.${k} trong migration nhưng không có trong CSDL`)
    for (const k of thuc) if (!b.cot.includes(k)) lech.push(`Cột ${t}.${k} có trong CSDL nhưng không có trong migration`)
  }
  const trgDb = new Map(db.trg.map((x) => [`${x.bang}.${x.ten}`, x]))
  for (const k of Object.keys(mh.trigger)) if (!trgDb.has(k)) lech.push(`Trigger ${k} (${mh.trigger[k].file}) không có trong CSDL`)
  for (const [k, x] of trgDb) {
    if (!mh.trigger[k]) lech.push(`Trigger ${k} có trong CSDL nhưng không có trong migration`)
    if (x.bat !== 'O') lech.push(`Trigger ${k} đang ở trạng thái tgenabled='${x.bat}' (không phải O = bật)`)
  }
  const hamDb = new Set(db.ham.map((x) => x.proname))
  for (const h of Object.keys(mh.ham)) if (!hamDb.has(h)) lech.push(`Hàm ${h} (${mh.ham[h].file}) không có trong CSDL`)
  for (const h of hamDb) if (!mh.ham[h]) lech.push(`Hàm ${h} có trong CSDL nhưng không có trong migration`)
  const idxDb = new Map(db.idx.map((x) => [x.indexname, x]))
  for (const i of Object.keys(mh.index)) if (!idxDb.has(i)) lech.push(`Chỉ mục ${i} (${mh.index[i].file}) không có trong CSDL`)
  for (const [i, x] of idxDb) if (!mh.index[i] && !x.rang_buoc) lech.push(`Chỉ mục ${i} trên ${x.tablename} có trong CSDL nhưng không có trong migration`)
  for (const x of mh.doChuaGiai) lech.push(`UNKNOWN: khối DO ${x} — đối chiếu tay`)
  return lech
}

function baoCao(mh, db, kq, tenDb, luc) {
  const { lechTen, lechDn, unknown, soDn } = kq
  const tong = lechTen.length + lechDn.length + unknown.length
  const bangDb = new Map(db.bang.map((b) => [b.tablename, b]))
  const L = []
  L.push('# Danh mục bảng QLVT (`qlvt_*`) — đối chiếu kho ↔ CSDL')
  L.push('')
  L.push(`Sinh tự động bởi \`tools/qlvt/doi-chieu-danh-muc-qlvt.mjs\` lúc ${luc}, CSDL đích \`${tenDb}\` đọc trong giao dịch CHỈ ĐỌC. Không sửa tay: chạy lại script.`)
  L.push(`Nguồn: ${mh.tep.join(', ')} (bỏ tệp \`_rollback\`).`)
  L.push('')
  L.push('Cách so (hai tầng):')
  L.push(`1. **Định nghĩa** — ${soDn == null ? '**KHÔNG CHẠY** (`--khong-chuan`)' : `${soDn} đối tượng`}: dựng CSDL chuẩn bằng cách áp các migration trên bản sao \`${BAN_SAO}\` trong một giao dịch rồi ROLLBACK, so với CSDL đích theo văn bản catalog PostgreSQL tự sinh: bảng (loại, RLS, tuỳ chọn), cột (kiểu, NOT NULL, mặc định, identity), ràng buộc (CHECK, khoá chính, khoá ngoại, unique, hoãn kiểm), chỉ mục (định nghĩa, hợp lệ), trigger (định nghĩa đầy đủ, bật/tắt), hàm (chữ ký + băm thân, bỏ CR: tệp 063 trong kho là CRLF, bản đã cài là LF). Phạm vi: bảng \`public.qlvt_*\`, hàm \`public.qlvt_*\` và hàm do trigger trên các bảng đó gọi.`)
  L.push(`2. **Tên** — bộ tách SQL đọc migration (${Object.keys(mh.bang).length} bảng, ${Object.keys(mh.trigger).length} trigger, ${Object.keys(mh.ham).length} hàm, ${Object.keys(mh.index).length} chỉ mục đặt tên; ${Object.values(mh.trigger).filter((t) => t.tuKhoiDo).length} trigger giải từ khối DO), dùng cho mô tả, việc sở hữu; bộ tách hiểu sai so với CSDL chuẩn thì ghi UNKNOWN.`)
  L.push('')
  L.push('**Không so:** quyền GRANT/REVOKE, chủ sở hữu đối tượng, đối tượng ngoài schema `public` hoặc không mang tiền tố `qlvt_` (trừ hàm trigger), dữ liệu.')
  L.push('')
  L.push(`**Kết quả: ${tong ? `${tong} LỆCH/UNKNOWN` : 'KHỚP'}**${soDn == null ? ' (chỉ so tên)' : ''}.`)
  L.push('')
  if (lechDn.length) { L.push('## Lệch định nghĩa'); L.push(''); for (const x of lechDn) L.push(`- ${x}`); L.push('') }
  if (lechTen.length) { L.push('## Lệch tên'); L.push(''); for (const x of lechTen) L.push(`- ${x}`); L.push('') }
  if (unknown.length) { L.push('## UNKNOWN'); L.push(''); for (const x of unknown) L.push(`- ${x}`); L.push('') }
  if (mh.bangNgoai.size) { L.push('## Migration QLVT sửa bảng ngoài `qlvt_*`'); L.push(''); for (const x of mh.bangNgoai) L.push(`- ${x}`); L.push('') }
  L.push('## Bảng')
  L.push('')
  L.push('| Bảng | Mô tả | Việc sở hữu (migration) | Chủ CSDL | Số dòng (ước lượng) | Cột | Trigger |')
  L.push('|---|---|---|---|---|---|---|')
  for (const [t, b] of Object.entries(mh.bang).sort((a, c) => a[1].file.localeCompare(c[1].file) || a[0].localeCompare(c[0]))) {
    const d = bangDb.get(t)
    const trg = db.trg.filter((x) => x.bang === t).map((x) => `${x.ten}${x.bat === 'O' ? '' : ` (${x.bat})`}`).sort()
    const rieng = MO_TA_BO_SUNG[t] ? `${MO_TA_BO_SUNG[t]} *(bổ sung trong script)*` : null
    const moTa = ((b.tuComment ? b.moTa : (rieng ?? b.moTa)) ?? d?.ghi_chu ?? 'UNKNOWN: chưa có mô tả').replace(/\|/g, '\\|')
    const uoc = d ? (Number(d.uoc) < 0 ? 'chưa thống kê' : `~${d.uoc}`) : 'KHÔNG CÓ'
    L.push(`| \`${t}\` | ${moTa} | ${CHU_SO_HUU[b.so] ?? 'UNKNOWN'} (${b.file}) | ${d?.tableowner ?? '—'} | ${uoc} | ${b.cot.length} | ${trg.length ? trg.map((x) => `\`${x}\``).join(', ') : '—'} |`)
  }
  L.push('')
  L.push('## Hàm')
  L.push('')
  for (const [h, x] of Object.entries(mh.ham).sort()) L.push(`- \`${h}\` (${x.file})`)
  L.push('')
  L.push('Chỉ đọc trên CSDL đích: kết nối đặt `default_transaction_read_only=on`, truy vấn trong `BEGIN READ ONLY`; lần chạy này đã kiểm `transaction_read_only = on` trước khi đọc. Tài khoản trong `.env` vẫn có quyền ghi, nên đây là chặn theo phiên, chưa phải chặn theo quyền; vai trò CSDL chỉ đọc riêng: PROPOSED, cần duyệt (đổi quyền CSDL = HIGH). CSDL chuẩn dựng trên bản sao trong giao dịch luôn ROLLBACK.')
  L.push('')
  L.push('Ghi chú: "Chủ CSDL" là vai trò sở hữu bảng trong PostgreSQL; "Việc sở hữu" là việc nghiệp vụ tạo bảng. Số dòng lấy từ `pg_class.reltuples` (ước lượng của thống kê, không đếm dữ liệu).')
  return L.join('\n') + '\n'
}

async function main() {
  const co = (x) => process.argv.includes(x)
  const banSao = co('--ban-sao'), ghi = co('--ghi'), tuThu = co('--tu-thu'), khongChuan = co('--khong-chuan')
  const tep = docMigration()
  const mh = moHinhTuMigration(tep)

  const env = fs.readFileSync(path.join(GOC, 'app/.env'), 'utf8')
  const lay = (k) => { const m = env.match(new RegExp('^' + k + '\\s*=\\s*"?([^"\\r\\n]+)"?', 'm')); return m ? m[1] : null }
  const u = new URL(lay('DIRECT_DATABASE_URL') || lay('DATABASE_URL'))
  const uBanSao = new URL(u.toString()); uBanSao.pathname = '/' + BAN_SAO; uBanSao.search = ''

  const chuan = khongChuan ? null : await dungChuan(uBanSao, tep, tuThu)

  if (tuThu) {
    // Tự thử: mỗi đột biến phải sinh lệch đúng khoá; bộ tách migration phải khớp tên với CSDL chuẩn.
    const lech = soDinhNghia(chuan.chuan, chuan.dotBien.sau)
    let truot = 0
    for (const d of chuan.dotBien) {
      const bat = lech.some((x) => x.startsWith(d.khoa + ':'))
      if (!bat) truot++
      console.log(`${bat ? 'PASS' : 'FAIL'} đột biến "${d.nhan}" → ${d.khoa}`)
    }
    const tach = doiChieu(mh, chuan.ten)
    console.log(`${tach.length ? 'FAIL' : 'PASS'} bộ tách migration khớp tên với CSDL chuẩn${tach.length ? ':\n- ' + tach.join('\n- ') : ''}`)
    console.log(`${lech.length === chuan.dotBien.length ? 'PASS' : 'FAIL'} không có lệch ngoài các đột biến (${lech.length} lệch / ${chuan.dotBien.length} đột biến), ${chuan.chuan.size} đối tượng chuẩn`)
    process.exitCode = truot || tach.length || lech.length !== chuan.dotBien.length ? 1 : 0
    return
  }

  if (banSao) { u.pathname = '/' + BAN_SAO; u.search = '' }
  const c = new Client({ connectionString: u.toString(), options: '-c default_transaction_read_only=on', application_name: 'qv05-doi-chieu-chi-doc' })
  await c.connect()
  try {
    await c.query('BEGIN READ ONLY')
    const ro = (await c.query('show transaction_read_only')).rows[0].transaction_read_only
    if (ro !== 'on') throw new Error('Giao dịch không ở chế độ chỉ đọc: dừng')
    const tenDb = (await c.query('select current_database() d')).rows[0].d
    if (banSao && tenDb !== BAN_SAO) throw new Error('Sai CSDL bản sao')
    const db = await docCsdl(c)
    const dn = chuan ? await docDinhNghia(c) : null
    await c.query('ROLLBACK')

    const ten = doiChieu(mh, db)
    const kq = {
      lechTen: ten.filter((x) => !x.startsWith('UNKNOWN')),
      lechDn: chuan ? soDinhNghia(chuan.chuan, dn) : [],
      unknown: [
        ...ten.filter((x) => x.startsWith('UNKNOWN')),
        ...(chuan ? doiChieu(mh, chuan.ten).map((x) => `Bộ tách migration hiểu khác CSDL chuẩn: ${x}`) : []),
        ...(chuan ? [] : ['Không dựng CSDL chuẩn (--khong-chuan): chỉ so TÊN, chưa so định nghĩa']),
      ],
      soDn: chuan ? chuan.chuan.size : null,
    }
    const tong = kq.lechTen.length + kq.lechDn.length + kq.unknown.length
    const luc = new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' })
    console.log(`CSDL ${tenDb} (chỉ đọc: ${ro}) · ${db.bang.length} bảng qlvt_* · so định nghĩa: ${kq.soDn ?? 'KHÔNG'} đối tượng chuẩn`)
    console.log(tong ? `LỆCH/UNKNOWN (${tong}):\n- ${[...kq.lechDn, ...kq.lechTen, ...kq.unknown].join('\n- ')}` : 'KHỚP')
    if (ghi) { fs.writeFileSync(TEP_RA, baoCao(mh, db, kq, tenDb, luc), 'utf8'); console.log('Đã ghi ' + path.relative(GOC, TEP_RA)) }
    process.exitCode = tong ? 1 : 0
  } finally {
    await c.end()
  }
}

/** Thông báo lỗi an toàn: che mọi chuỗi kết nối/mật khẩu có thể lọt trong thông điệp. */
export const loiAnToan = (e) => `${e?.code ? `[${e.code}] ` : ''}${String(e?.message ?? e)
  .replace(/postgres(?:ql)?:\/\/\S+/gi, 'postgres://[đã che]').replace(/(password|pwd)\s*[=:]\s*\S+/gi, '$1=[đã che]')}`

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  main().catch((e) => { console.error('LỖI:', loiAnToan(e)); process.exitCode = 2 })
}
