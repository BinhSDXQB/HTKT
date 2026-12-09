// QV-05: kiểm bộ tách SQL của tools/qlvt/doi-chieu-danh-muc-qlvt.mjs (không cần CSDL).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { tachCau, giaiKhoiDo, moHinhTuMigration, docMigration, soDinhNghia, boGiaoDichTrongTep, loiAnToan } from './qlvt/doi-chieu-danh-muc-qlvt.mjs'

test('tachCau: chú thích khối lồng, E-string có \\\', "" trong định danh', () => {
  const c = tachCau(`/* a /* b; */ c; */ CREATE TABLE "x""y" (a text DEFAULT E'it\\'s;'); SELECT 1;`)
  assert.equal(c.length, 2)
  assert.match(c[0], /"x""y"/)
  assert.match(c[0], /E'it\\'s;'/)
})

test('soDinhNghia: thiếu, thừa, khác', () => {
  const l = soDinhNghia(new Map([['hàm a()', 'md5 1'], ['cột t.x', 'int']]), new Map([['hàm a()', 'md5 2'], ['chỉ mục i', 'CREATE INDEX']]))
  assert.equal(l.length, 3)
  assert.ok(l.some((x) => x.startsWith('hàm a(): định nghĩa khác')))
  assert.ok(l.some((x) => x.startsWith('cột t.x: có trong CSDL chuẩn')))
  assert.ok(l.some((x) => x.startsWith('chỉ mục i: có trong CSDL đích')))
})

test('boGiaoDichTrongTep chỉ bỏ dòng BEGIN;/COMMIT; đứng riêng, giữ BEGIN của plpgsql', () => {
  const s = boGiaoDichTrongTep('BEGIN;\r\nDO $$ BEGIN\n  RAISE NOTICE \'x\';\nEND $$;\nCOMMIT;\n')
  assert.doesNotMatch(s, /^BEGIN;|^COMMIT;/m)
  assert.match(s, /DO \$\$ BEGIN/)
})

test('loiAnToan che chuỗi kết nối và mật khẩu', () => {
  const t = loiAnToan({ code: '28P01', message: 'lỗi postgresql://u:matkhau@h:5432/db password=abc' })
  assert.doesNotMatch(t, /matkhau|abc/)
  assert.match(t, /^\[28P01\]/)
})

test('tachCau: bỏ chú thích, giữ chuỗi có ; và --, thân $$ thay ký hiệu', () => {
  const than = []
  const c = tachCau("-- đầu\nCREATE TABLE public.a (x text DEFAULT 'a;b--c'); CREATE FUNCTION public.f() RETURNS int AS $f$ select 1; $f$ LANGUAGE sql;", than)
  assert.equal(c.length, 2)
  assert.match(c[0], /'a;b--c'/)
  assert.match(c[1], /\$THAN0\$/)
  assert.equal(than[0].trim(), 'select 1;')
})

test('giaiKhoiDo: FOREACH … EXECUTE format, có IF NOT IN loại trừ; EXECUTE lạ → conLai', () => {
  const g = giaiKhoiDo(`DECLARE t text; BEGIN
    FOREACH t IN ARRAY ARRAY['qlvt_a', 'qlvt_b'] LOOP
      IF t NOT IN ('qlvt_b') THEN
        EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.f()', t || '_x', t);
      END IF;
      EXECUTE format('CREATE TRIGGER %I BEFORE TRUNCATE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION public.f()', t || '_y', t);
    END LOOP;
    EXECUTE 'select 1';
  END`)
  assert.deepEqual(g.trigger.map((t) => t.ten).sort(), ['qlvt_a_x', 'qlvt_a_y', 'qlvt_b_y'])
  assert.equal(g.conLai, 1)
})

test('mô hình: ALTER thêm/bỏ/đổi tên cột, DROP TRIGGER rồi CREATE lại, COMMENT ON TABLE', () => {
  const m = moHinhTuMigration([{ file: '061_qlvt_x.sql', sql: `
-- 1. Bảng thử
CREATE TABLE public.qlvt_x ("id" text PRIMARY KEY, "a" int, CONSTRAINT c CHECK (a > 0), "b" int);
ALTER TABLE public.qlvt_x ADD COLUMN "c" int, DROP COLUMN "a", RENAME COLUMN "b" TO "bb";
CREATE INDEX qlvt_x_idx ON public.qlvt_x ("c");
DROP TRIGGER IF EXISTS qlvt_x_t ON public.qlvt_x;
CREATE TRIGGER qlvt_x_t BEFORE INSERT ON public.qlvt_x FOR EACH ROW EXECUTE FUNCTION public.qlvt_f();
COMMENT ON TABLE public.qlvt_x IS 'Mô tả ''chính''';
` }])
  assert.deepEqual(m.bang.qlvt_x.cot, ['id', 'bb', 'c'])
  assert.equal(m.bang.qlvt_x.moTa, "Mô tả 'chính'")
  assert.ok(m.trigger['qlvt_x.qlvt_x_t'])
  assert.equal(m.index.qlvt_x_idx.bang, 'qlvt_x')
})

test('migration thật 061–067: 16 bảng đồng bộ + 15 bảng bến xe, khối DO giải hết', () => {
  const m = moHinhTuMigration(docMigration())
  const ten = Object.keys(m.bang)
  assert.equal(ten.filter((t) => !t.startsWith('qlvt_bx_')).length, 16)
  assert.equal(ten.filter((t) => t.startsWith('qlvt_bx_')).length, 15)
  assert.deepEqual(m.doChuaGiai, [])
  const trg = Object.entries(m.trigger).filter(([, t]) => t.tuKhoiDo)
  assert.equal(trg.filter(([k]) => !k.startsWith('qlvt_bx_')).length, 20)
  assert.equal(trg.length, 61)
})
