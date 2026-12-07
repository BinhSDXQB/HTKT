import { test } from 'node:test'
import assert from 'node:assert/strict'
import { docKy, kyTruoc, cungKyNamTruoc, sinhKhoang, docKySo, doDai, nhanKy, type Ky } from './ky-bao-cao'
import { tinhO, congNhom, chenh, dungBangTheoKy, hamTong, DONG, type PhamVi } from './theo-ky'

const ky = (raw: Record<string, string>): Ky => {
  const r = docKy(raw)
  assert.ok(r.ok, JSON.stringify(r))
  return r.ky
}
const kh = (k: Ky | null) => (k ? `${k.tu}..${k.den}` : null)

test('sinh kỳ: các ví dụ bắt buộc của thiết kế (Codex #15 nghiên cứu chọn kỳ)', () => {
  assert.equal(kh(ky({ loai: 'T15', kySo: '01/2026' })), '2025-12-15..2026-01-14')
  assert.equal(kh(ky({ loai: 'Q15', kySo: 'Q1/2026' })), '2025-12-15..2026-03-14')
  assert.equal(kh(ky({ loai: 'S15', kySo: '6T1/2026' })), '2025-12-15..2026-06-14')
  assert.equal(kh(ky({ loai: 'S15', kySo: '6T2/2026' })), '2026-06-15..2026-12-14')
  assert.equal(kh(ky({ loai: 'N12', kySo: '2026' })), '2025-12-01..2026-11-30')
  assert.equal(kh(ky({ loai: 'N15', kySo: '2026' })), '2025-12-15..2026-12-14')
  assert.equal(kh(ky({ loai: 'N2', kySo: '02/2028' })), '2028-02-16..2028-02-29')
  assert.equal(kh(ky({ loai: 'N2', kySo: '02/2027' })), '2027-02-16..2027-02-28')
  assert.equal(kh(ky({ loai: 'QL', kySo: 'Q4/2026' })), '2026-10-01..2026-12-31')
  assert.equal(kh(ky({ loai: 'Q15', kySo: 'q2/2026' })), '2026-03-15..2026-06-14')
  assert.equal(kh(ky({ loai: 'S6', kySo: '6T1/2026' })), '2026-01-01..2026-06-30')
  assert.equal(kh(ky({ loai: 'TL', kySo: '2/2026' })), '2026-02-01..2026-02-28')
  assert.equal(sinhKhoang('T15', { nam: 2026, so: 3 }).tu, '2026-02-15')
})

test('kỳ số và ngày sai bị từ chối', () => {
  for (const [loai, kySo] of [['TL', '13/2026'], ['TL', '00/2026'], ['TL', '2026'], ['QL', 'Q5/2026'], ['QL', 'Q0/2026'],
    ['S6', '6T3/2026'], ['S6', 'H1/2026'], ['NL', '2014'], ['NL', '2101'], ['T15', ''], ['XX', '2026']]) {
    assert.equal(docKy({ loai, kySo }).ok, false, `${loai} ${kySo}`)
  }
  assert.equal(docKy({ loai: 'TC', tu: '2026-02-30', den: '2026-03-01' }).ok, false)
  assert.equal(docKy({ loai: 'TC', tu: '2026-03-02', den: '2026-03-01' }).ok, false)
  assert.equal(docKy({ loai: 'TC', tu: '2026-03-01', den: '2026-03-01' }).ok, true)
  assert.equal(docKySo('NL', ' 2026 ')?.nam, 2026)
})

test('kỳ trước liền kề: chuỗi N1→N2, qua năm, tùy chọn cùng độ dài', () => {
  assert.equal(kh(kyTruoc(ky({ loai: 'N1', kySo: '03/2026' }))), '2026-02-16..2026-02-28')
  assert.equal(kyTruoc(ky({ loai: 'N1', kySo: '03/2026' }))?.ma, 'N2')
  assert.equal(kh(kyTruoc(ky({ loai: 'N2', kySo: '03/2026' }))), '2026-03-01..2026-03-15')
  assert.equal(kh(kyTruoc(ky({ loai: 'N1', kySo: '01/2026' }))), '2025-12-16..2025-12-31')
  assert.equal(kh(kyTruoc(ky({ loai: 'T15', kySo: '01/2026' }))), '2025-11-15..2025-12-14')
  assert.equal(kh(kyTruoc(ky({ loai: 'QL', kySo: 'Q1/2026' }))), '2025-10-01..2025-12-31')
  assert.equal(kh(kyTruoc(ky({ loai: 'S6', kySo: '6T1/2026' }))), '2025-07-01..2025-12-31')
  assert.equal(kh(kyTruoc(ky({ loai: 'S15', kySo: '6T2/2026' }))), '2025-12-15..2026-06-14')
  assert.equal(kh(kyTruoc(ky({ loai: 'N12', kySo: '2026' }))), '2024-12-01..2025-11-30')
  assert.equal(kh(kyTruoc(ky({ loai: 'TC', tu: '2026-03-01', den: '2026-03-10' }))), '2026-02-19..2026-02-28')
  assert.equal(kh(kyTruoc(ky({ loai: 'TC', tu: '2026-01-01', den: '2026-01-01' }))), '2025-12-31..2025-12-31')
  assert.equal(kh(kyTruoc(ky({ loai: 'TC', tu: '2025-12-20', den: '2026-01-10' }))), '2025-11-28..2025-12-19')
  assert.equal(doDai('2025-11-28', '2025-12-19'), 22)
  assert.equal(kyTruoc(ky({ loai: 'NL', kySo: '2015' })), null)
})

test('cùng kỳ năm trước: kỳ có mã sinh lại theo năm (giữ 29/02); tùy chọn 29/02 → 28/02', () => {
  assert.equal(kh(cungKyNamTruoc(ky({ loai: 'TL', kySo: '02/2029' }))), '2028-02-01..2028-02-29')
  assert.equal(kh(cungKyNamTruoc(ky({ loai: 'N2', kySo: '02/2028' }))), '2027-02-16..2027-02-28')
  assert.equal(kh(cungKyNamTruoc(ky({ loai: 'T15', kySo: '01/2026' }))), '2024-12-15..2025-01-14')
  assert.equal(kh(cungKyNamTruoc(ky({ loai: 'TC', tu: '2028-02-28', den: '2028-02-29' }))), '2027-02-28..2027-02-28')
  assert.equal(kh(cungKyNamTruoc(ky({ loai: 'TC', tu: '2027-02-01', den: '2027-03-01' }))), '2026-02-01..2026-03-01')
  assert.equal(cungKyNamTruoc(ky({ loai: 'NL', kySo: '2015' })), null)
})

test('nhãn kỳ', () => {
  assert.equal(nhanKy(ky({ loai: 'T15', kySo: '11/2026' })), 'Tháng 15→14 11/2026: 15/10/2026 – 14/11/2026')
  assert.equal(nhanKy(ky({ loai: 'TC', tu: '2026-01-01', den: '2026-01-31' })), 'Tùy chọn: 01/01/2026 – 31/01/2026')
})

const PV = (khoa: string[]): Map<string, PhamVi> => new Map(khoa.map((k) => [k, { denNgay: '2026-12-04', soKhongNgay: 0, soNgayTuongLai: 0 }]))
const dPH = DONG.find((d) => d.khoa === 'TK:PH_XT')!
const dLV = DONG.find((d) => d.khoa === 'TK:LV')!
const dHS = DONG.find((d) => d.khoa === 'HSN:QLVTQT_GIA_HAN')!
const tong = hamTong([
  { khoa: 'TK:PH_XT', ngay: '2025-10-05', so: 3 }, { khoa: 'TK:PH_XT', ngay: '2026-10-05', so: 4 },
  { khoa: 'TK:PH_XT', ngay: '2026-12-04', so: 2 }, { khoa: 'TK:LV', ngay: '2026-10-01', so: 7 },
  { khoa: 'HSN:QLVTQT_GIA_HAN', ngay: '2026-10-02', so: 5 },
])

test('ô: đủ / tạm tính (chạm ngày lấy) / chưa rõ độ phủ / không có trong gói', () => {
  const pv = PV(['TK:PH_XT', 'TK:LV', 'HS:QLVTQT_GIA_HAN'])
  const t10 = ky({ loai: 'TL', kySo: '10/2026' })
  assert.deepEqual(tinhO(dPH, t10, '2026-12-04', pv, tong), { giaTri: 4, trangThai: 'DU' })
  assert.deepEqual(tinhO(dHS, t10, '2026-12-04', pv, tong), { giaTri: 5, trangThai: 'DU' })
  // Kỳ kết thúc ĐÚNG ngày lấy số vẫn là tạm tính (Codex #3).
  assert.deepEqual(tinhO(dPH, ky({ loai: 'TC', tu: '2026-12-01', den: '2026-12-04' }), '2026-12-04', pv, tong), { giaTri: 2, trangThai: 'TAM_TINH' })
  assert.deepEqual(tinhO(dPH, ky({ loai: 'TL', kySo: '12/2026' }), '2026-12-04', pv, tong), { giaTri: 2, trangThai: 'TAM_TINH' })
  // Liên vận trước 2026: không hiện 0 (Codex #1).
  assert.deepEqual(tinhO(dLV, ky({ loai: 'TL', kySo: '10/2025' }), '2026-12-04', pv, tong), { giaTri: null, trangThai: 'CHUA_RO' })
  assert.deepEqual(tinhO(dLV, ky({ loai: 'T15', kySo: '01/2026' }), '2026-12-04', pv, tong), { giaTri: null, trangThai: 'CHUA_RO' })
  // PH trước mốc phạm vi 2024.
  assert.equal(tinhO(dPH, ky({ loai: 'N15', kySo: '2024' }), '2026-12-04', pv, tong).trangThai, 'CHUA_RO')
  // Mã không có phạm vi trong gói (Codex #2).
  assert.deepEqual(tinhO(dPH, t10, '2026-12-04', PV(['TK:LV']), tong), { giaTri: null, trangThai: 'KHONG_CO_GOI' })
  assert.deepEqual(tinhO(dPH, null, '2026-12-04', pv, tong), { giaTri: null, trangThai: 'KHONG_CO_KY' })
})

test('tổng nhóm và chênh lệch', () => {
  assert.deepEqual(congNhom([{ giaTri: 1, trangThai: 'DU' }, { giaTri: 2, trangThai: 'TAM_TINH' }]), { giaTri: 3, trangThai: 'TAM_TINH' })
  assert.deepEqual(congNhom([{ giaTri: 1, trangThai: 'DU' }, { giaTri: null, trangThai: 'KHONG_CO_GOI' }]), { giaTri: null, trangThai: 'THIEU_THANH_PHAN' })
  assert.deepEqual(chenh({ giaTri: 12, trangThai: 'DU' }, { giaTri: 10, trangThai: 'DU' }), { so: 2, phanTram: 20 })
  assert.deepEqual(chenh({ giaTri: 3, trangThai: 'DU' }, { giaTri: 0, trangThai: 'DU' }), { so: 3, phanTram: null })
  assert.equal(chenh({ giaTri: 3, trangThai: 'TAM_TINH' }, { giaTri: 10, trangThai: 'DU' }), null)
  assert.equal(chenh({ giaTri: 3, trangThai: 'DU' }, { giaTri: null, trangThai: 'CHUA_RO' }), null)
})

test('dựng bảng: 3 cột, tổng PH thiếu thành phần khi một mã PH không có trong gói; ghi chú bản ghi không ngày', () => {
  const pvDu = new Map([...PV(DONG.map((d) => (d.nguon === 'TK' ? 'TK:' : 'HS:') + d.ma))])
  pvDu.set('HS:QLVTQT_VN_LAO', { denNgay: '2026-12-04', soKhongNgay: 9, soNgayTuongLai: 0 })
  const k = ky({ loai: 'TL', kySo: '10/2026' })
  const b = dungBangTheoKy([k, kyTruoc(k), cungKyNamTruoc(k)], '2026-12-04', pvDu, tong)
  const ph = b.nhom.find((n) => n.ma === 'PH')!
  const cong = ph.dong.at(-1)!
  assert.equal(cong.laTong, true)
  assert.deepEqual(cong.o.map((o) => o.giaTri), [4, 0, 3])
  assert.equal(b.ghiChuGoi.length, 1)
  assert.match(b.ghiChuGoi[0], /Việt – Lào: 9 bản ghi không có ngày/)
  const lv = b.nhom.find((n) => n.ma === 'LV')!.dong.at(-1)!
  assert.deepEqual(lv.o.map((o) => o.trangThai), ['DU', 'DU', 'CHUA_RO'])
  pvDu.delete('TK:PH_TC')
  const b2 = dungBangTheoKy([k, null, null], '2026-12-04', pvDu, tong)
  assert.equal(b2.nhom.find((n) => n.ma === 'PH')!.dong.at(-1)!.o[0].trangThai, 'THIEU_THANH_PHAN')
})
