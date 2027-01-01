import { expect, test, type Locator, type Page } from '@playwright/test'
import sharp from 'sharp'
import { adaugaZile, azi, ziLunga } from '../src/lib/data'
import { calendar, luniDin, pasLucrator, primaLucratoare } from '../src/lib/program'
import { intra } from './ajutor'

const lucreaza = calendar()
const TELEFON = { width: 390, height: 844 }
const lucrarea = async (p: Page, titlu: string) => { await p.goto('/lucrari'); await p.getByRole('link', { name: new RegExp(titlu) }).click(); await expect(p.getByRole('heading', { level: 1, name: titlu })).toBeVisible() }
async function semneaza(p: Page) {
  const c = p.getByRole('img', { name: /Semnătura|Am primit lucrarea/ })
  await c.scrollIntoViewIfNeeded()
  const r = (await c.boundingBox())!
  await p.mouse.move(r.x + 40, r.y + 90); await p.mouse.down()
  for (let i = 1; i < 12; i++) await p.mouse.move(r.x + 40 + i * 18, r.y + 90 + (i % 2 ? -35 : 30))
  await p.mouse.up()
}
/** Trage cu mouse-ul pas cu pas, ca un om; `dragTo` sare peste clipa în care bara se desprinde. */
async function trage(p: Page, bara: Locator, unde: Locator) {
  const a = (await bara.boundingBox())!, b = (await unde.boundingBox())!
  await p.mouse.move(a.x + 12, a.y + 12); await p.mouse.down(); await p.mouse.move(a.x + 30, a.y + 16, { steps: 4 })
  await p.waitForTimeout(80)
  await p.mouse.move(b.x + b.width / 2, b.y + 20, { steps: 8 }); await p.mouse.up()
}

test('o lucrare trece de la ofertă semnată la predare fără hârtie', async ({ page, browser }) => {
  test.setTimeout(75_000)
  await intra(page, 'dan')
  await lucrarea(page, 'Masă de terasă și bancă')
  const url = page.url()

  // Programul se face singur, înapoi de la ziua montajului.
  await expect(page.getByText('Prima zi posibilă')).toBeVisible()
  await page.getByLabel('Flux').selectOption({ label: 'Ridicare din depozit' })
  await expect(page.getByText('Ridicare de client')).toBeVisible()
  await page.getByText('Sorin Demo').click()
  await page.getByRole('button', { name: 'Programează' }).click()
  await expect(page.getByRole('heading', { name: 'Pașii' })).toBeVisible()
  const prima = primaLucratoare(azi(), lucreaza), ridicare = pasLucrator(prima, 2, lucreaza)
  await expect(page.getByText(new RegExp(`^${ziLunga(ridicare)}$`, 'i')).filter({ visible: true })).toBeVisible()

  // Avansul.
  await page.getByText('Notează o încasare').click()
  await page.getByLabel('Suma').fill('9000')
  await page.getByLabel('Document').fill('Chitanța 9')
  await page.getByRole('button', { name: 'Notează', exact: true }).click()
  await expect(page.getByText('Chitanța 9, Dan Demo')).toBeVisible()
  await expect(page.getByText(/Din avans lipsesc/)).toHaveCount(0)

  // Atelierul: pornește, bifează, închide. Nu vede bani.
  const atelier = await (await browser.newContext({ viewport: TELEFON, locale: 'ro-RO' })).newPage()
  await intra(atelier, 'relu')
  await atelier.goto(url)
  await expect(atelier.getByRole('heading', { name: 'Ce se lucrează' })).toBeVisible()
  expect(await atelier.content()).not.toMatch(/RON|Rest de plată|Încasat|incasat/)
  await atelier.getByRole('link', { name: /^Tăiere/ }).click()
  await atelier.getByRole('button', { name: 'Începe' }).click()
  await expect(atelier.getByRole('button', { name: 'Pauză' })).toBeVisible()
  await expect(atelier.getByRole('timer')).toHaveText(/00:00:0[1-9]/)
  await atelier.getByRole('checkbox').first().check()
  await expect(atelier.getByText('1 din 2')).toBeVisible()
  await atelier.getByRole('button', { name: 'Gata' }).click()
  await expect(atelier.getByText('O piesă nu este bifată.')).toBeVisible()
  await atelier.getByRole('button', { name: 'Da, e gata' }).click()
  await expect(atelier.getByText('Gata', { exact: true })).toBeVisible()
  await atelier.reload()
  await expect(atelier.getByRole('checkbox').first()).toBeChecked()

  // Montajul: poză, observații, semnătura clientului.
  const montaj = await (await browser.newContext({ viewport: TELEFON, locale: 'ro-RO' })).newPage()
  await intra(montaj, 'sorin')
  await montaj.goto(url)
  await montaj.getByRole('link', { name: /^Ridicare de client/ }).click()
  await expect(montaj).toHaveURL(/\/sarcini\//)
  const poza1 = await sharp({ create: { width: 1200, height: 900, channels: 3, background: '#7a8a80' } }).png().toBuffer()
  await montaj.locator('input[type=file]').setInputFiles({ name: 'poza.png', mimeType: 'image/png', buffer: poza1 })
  await expect(montaj.getByRole('button', { name: /^Poza făcută de Sorin Demo/ })).toBeVisible()
  await expect(montaj.getByText('Nu este închis pasul „Finisare”.')).toBeVisible()
  await montaj.getByRole('button', { name: 'Predă lucrarea' }).click()
  await expect(montaj.locator('p[role=alert]')).toContainText('Lipsește semnătura')
  await semneaza(montaj)
  await montaj.getByRole('button', { name: 'Predă lucrarea' }).click()
  await expect(montaj.getByRole('link', { name: 'Procesul-verbal' })).toBeVisible()
  const pv = await montaj.request.get(`${url}/pv`)
  expect(pv.headers()['content-type']).toBe('application/pdf')

  // Poza de la client nu se vede fără cont.
  const poza = (await montaj.getByRole('button', { name: /^Poza făcută/ }).getAttribute('style'))!.match(/\/imagini\/[\w-]+/)![0]
  expect((await montaj.request.get(poza)).status()).toBe(200)
  const strain = await browser.newContext()
  expect((await strain.request.get(new URL(poza, url).href)).status()).toBe(404)

  await page.goto(url)
  await expect(page.getByText('Predată', { exact: true }).filter({ visible: true })).toBeVisible()
  await expect(page.getByText('A semnat Nora Model.').filter({ visible: true }).first()).toBeVisible()
  await expect(page.getByText('A terminat „Tăiere”, cu o piesă nebifată.').or(page.getByText('A terminat „Tăiere”, cu 1 piesă nebifată.'))).toBeVisible()
})

test('actul adițional semnat de client schimbă comanda', async ({ page, browser }) => {
  await intra(page, 'dan')
  await lucrarea(page, 'Blaturi de baie, 8 camere')
  const url = page.url()
  const rest = () => page.locator('p', { hasText: /^Rest de plată/ }).locator('strong')
  const inainte = await rest().textContent()
  await page.getByRole('button', { name: 'Schimbă comanda' }).click()
  await expect(page.getByText('Act adițional 1 la lucrarea')).toBeVisible()
  await expect(page.getByText('Condiții')).toHaveCount(0)
  await page.getByLabel('Lung. cm').fill('105')
  await expect(page.locator('#total').getByText('Față de comandă')).toBeVisible()
  await expect(page.locator('#total').getByRole('status')).toHaveText('Salvat')
  await page.getByRole('button', { name: 'Finalizează și fă linkul' }).click()
  const link = await page.getByLabel('Linkul clientului').inputValue()

  // Până nu semnează, comanda rămâne cea veche.
  await page.goto(url)
  await expect(rest()).toHaveText(inainte!)
  const client = await (await browser.newContext({ locale: 'ro-RO' })).newPage()
  await client.goto(new URL(link).pathname)
  await expect(client.getByRole('heading', { name: 'Ce se schimbă' })).toBeVisible()
  await expect(client.getByText(/105 × 52 cm/).first()).toBeVisible()
  await semneaza(client)
  await client.getByLabel('Numele celui care semnează').fill('Sanda Model')
  await client.getByLabel('Am citit actul adițional').check()
  await client.getByRole('button', { name: 'Semnez actul adițional' }).click()
  await expect(client.getByText('Actul adițional este semnat.')).toBeVisible()
  await page.reload()
  await expect(rest()).not.toHaveText(inainte!)
  await expect(page.getByText('105 × 52 cm')).toBeVisible()
  await expect(page.getByText('Actul adițional 1 a intrat în vigoare.')).toBeVisible()
})

test('un pas se trage în altă zi și la alt om, iar clientul confirmă ziua nouă', async ({ page, browser }) => {
  await intra(page, 'mara')
  // O săptămână fără sărbători, ca testul să meargă în orice zi a anului.
  let luni = luniDin(adaugaZile(azi(), 14))
  while (![0, 1, 2, 3, 4].every((i) => lucreaza(adaugaZile(luni, i)))) luni = adaugaZile(luni, 7)
  await lucrarea(page, 'Blat de bucătărie în L')
  const url = page.url(), link = await page.getByLabel('Linkul prin care clientul confirmă ziua').inputValue()
  await page.getByText('Mută montajul').click()
  await page.getByLabel('Ziua nouă').fill(luni)
  await page.getByRole('button', { name: 'Mută', exact: true }).click()
  await expect(page.getByText(new RegExp(`^${ziLunga(luni)}$`, 'i')).filter({ visible: true })).toBeVisible()
  await expect(page.getByText('Confirmat de client').filter({ visible: true })).toHaveCount(0)

  await page.goto(`/program?zi=${luni}`)
  const rand = (om: string) => page.locator('div.grid.border-b', { hasText: new RegExp(`^${om}`) })
  await trage(page, rand('Sorin Demo').getByRole('button', { name: /Blat de bucătărie/ }), rand('Gelu Demo').locator(':scope > div').nth(3))
  await expect(rand('Gelu Demo').getByRole('button', { name: /Blat de bucătărie/ })).toBeVisible()
  await expect(rand('Sorin Demo').getByRole('button', { name: /Blat de bucătărie/ })).toHaveCount(0)
  await rand('Gelu Demo').getByRole('button', { name: /Blat de bucătărie/ }).click()
  await expect(page.getByRole('dialog').getByLabel('Din ziua')).toHaveValue(adaugaZile(luni, 2))

  const client = await (await browser.newContext({ viewport: TELEFON, locale: 'ro-RO' })).newPage()
  await client.goto(new URL(link).pathname)
  await expect(client.getByRole('heading', { level: 1 })).toHaveText(new RegExp(ziLunga(adaugaZile(luni, 2)), 'i'))
  expect(await client.content()).not.toContain('Gelu')
  await client.getByRole('button', { name: 'Confirm ziua' }).click()
  await expect(client.getByText('Ați confirmat ziua.')).toBeVisible()
  await page.goto(url)
  await expect(page.getByText('Confirmat de client').filter({ visible: true })).toBeVisible()
  await expect(page.getByText(`Clientul a confirmat „Montaj”`)).toBeVisible()
})

test('fiecare vede doar ce îi trebuie', async ({ page, browser }) => {
  await intra(page, 'sorin')
  const meniu = page.getByRole('navigation').first()
  await expect(meniu.getByRole('link', { name: 'Lucrări' })).toBeVisible()
  for (const n of ['Oferte', 'Clienți', 'Stoc', 'Catalog', 'Achiziții']) await expect(meniu.getByRole('link', { name: n })).toHaveCount(0)
  for (const c of ['/oferte', '/catalog', '/setari/program', '/achizitii']) expect((await page.goto(c))!.status(), c).toBe(404)
  const zi = primaLucratoare(azi(), lucreaza)
  await page.goto(`/traseu?zi=${zi}`)
  await expect(page.getByRole('link', { name: 'Deschide traseul în hartă' })).toHaveAttribute('href', /^https:\/\/www\.google\.com\/maps\/dir\/\?/)

  // Lucrarea altui vânzător: în calendar e doar un loc ocupat, iar fișa nu se deschide.
  const ana = await (await browser.newContext({ locale: 'ro-RO' })).newPage()
  await intra(ana, 'ana')
  await ana.goto(`/program?zi=${zi}`)
  await expect(ana.getByText('Altă lucrare').filter({ visible: true }).first()).toBeVisible()
  expect(await ana.content()).not.toContain('Trepte și podeste')
  const dan = await (await browser.newContext({ locale: 'ro-RO' })).newPage()
  await intra(dan, 'dan')
  await lucrarea(dan, 'Trepte și podeste, scara B')
  expect((await ana.goto(dan.url()))!.status()).toBe(404)
  expect((await ana.goto(`${dan.url()}/pv`))!.status()).toBe(404)
})
