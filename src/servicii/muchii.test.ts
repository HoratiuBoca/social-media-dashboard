import { expect, test } from 'vitest'
import { piesaNoua } from '@/lib/oferta/tipuri'
import { creeazaOferta, incarcaOferta, salveazaOferta, trimiteOferta } from './oferte'
import { bazaDeProba, corpCu } from './proba'

test('oferta cu muchii marcate, dar fără finisaj, nu pleacă la client', async () => {
  const { mara, client } = await bazaDeProba()
  const id = await creeazaOferta(mara, { clientId: client.id, titlu: 'Blat' })
  const o = await incarcaOferta(mara, id)
  const p = piesaNoua()
  const piese = [{ ...p, lungimeMm: 2000, latimeMm: 600, muchii: { ...p.muchii, fata: true } }]
  await salveazaOferta(mara, id, o.rev, { ...o, corp: corpCu({ fel: 'piese', unitate: 'MP', descriere: 'Granit', piese, pretBani: 100 }) })
  await expect(trimiteOferta(mara, id)).rejects.toThrow('muchii marcate fără finisaj')
})
