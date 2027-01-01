import { expect, test } from 'vitest'
import { aseazaAlegeri, copiazaPachet, linieDin, muta } from './modificari'
import { CorpOferta, linieNoua, pachetNou, piesaNoua } from './tipuri'

const placa = { variantaId: 'v1', nume: 'Granit, 2 cm', fel: 'material', unitate: 'MP' as const, pretBani: 50_000, costBani: null }

test('o piatră din catalog pornește cu o piesă de măsurat', () => {
  expect(linieDin(placa)).toMatchObject({ fel: 'piese', descriere: 'Granit, 2 cm', pretBani: 50_000, pretListaBani: 50_000, piese: [{ bucati: 1 }] })
})
test('un articol fără preț nu inventează unul', () => {
  expect(linieDin({ ...placa, pretBani: null })).toMatchObject({ pretBani: 0, pretListaBani: null })
})
test('schimbarea materialului păstrează piesele și reducerea', () => {
  const l = { ...linieNoua(), fel: 'piese' as const, reducereBp: 500, piese: [{ ...piesaNoua(), lungimeMm: 1200 }] }
  expect(linieDin(placa, l)).toMatchObject({ reducereBp: 500, piese: [{ lungimeMm: 1200 }], variantaId: 'v1' })
})
test('în fiecare grup rămâne exact o variantă, și după ștergerea celei alese', () => {
  const p = (alegere: string, selectat: boolean) => ({ ...pachetNou(), alegere, selectat })
  const a = p('Blat', false), b = p('Blat', false), c = p('', false)
  const r = aseazaAlegeri({ pachete: [a, b, c] })
  expect(r.pachete.map((x) => x.selectat)).toEqual([true, false, true])
  expect(aseazaAlegeri(r, b.id).pachete.map((x) => x.selectat)).toEqual([false, true, true])
  expect(CorpOferta.safeParse(r).success).toBe(true)
})
test('copia unui pachet are id-uri proprii', () => {
  const p = { ...pachetNou(), linii: [linieDin(placa)] }
  const c = copiazaPachet(p)
  expect([c.id, c.linii[0]!.id, c.linii[0]!.piese[0]!.id]).not.toEqual([p.id, p.linii[0]!.id, p.linii[0]!.piese[0]!.id])
})
test('mutarea se oprește la capete', () => {
  expect(muta([1, 2, 3], 0, -1)).toEqual([1, 2, 3])
  expect(muta([1, 2, 3], 1, 1)).toEqual([1, 3, 2])
})
