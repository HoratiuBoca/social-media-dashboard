import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { chromium, expect, test, type Page } from '@playwright/test'
import QRCode from 'qrcode'
import { intra } from './ajutor'

/** Adaugă bucăți și întoarce codurile primite. */
async function adauga(p: Page, piatra: RegExp, lungime: string, latime: string, bucati: string, alte: { depozit?: string; raft?: string; fel?: string } = {}) {
  await p.goto('/stoc/adauga')
  const optiune = await p.getByLabel('Piatra').locator('option').filter({ hasText: piatra }).first().getAttribute('value')
  await p.getByLabel('Piatra').selectOption(optiune!)
  if (alte.fel) await p.getByLabel('Ce este').selectOption(alte.fel)
  await p.getByLabel('Lungime, cm').fill(lungime)
  await p.getByLabel('Lățime, cm').fill(latime)
  await p.getByLabel('Bucăți').fill(bucati)
  await p.getByLabel('Depozit').selectOption({ label: alte.depozit ?? 'Oradea' })
  await p.getByLabel('Raft sau loc').fill(alte.raft ?? 'Z9')
  await p.getByRole('button', { name: 'Adaugă și fă etichetele' }).click()
  await expect(p.getByRole('heading', { name: 'Adăugate în stoc' })).toBeVisible()
  return new URL(p.url()).searchParams.get('coduri')!.split(',')
}

/** Un film scurt cu eticheta în mijloc, pe care Chromium îl dă drept imaginea camerei. */
async function filmCu(text: string, cale: string) {
  const L = 640, H = 480, { modules: m } = QRCode.create(text, { errorCorrectionLevel: 'Q' }), pas = Math.floor(300 / m.size)
  const y = Buffer.alloc(L * H, 235), x0 = (L - pas * m.size) >> 1, y0 = (H - pas * m.size) >> 1
  for (let r = 0; r < pas * m.size; r++) for (let c = 0; c < pas * m.size; c++) if (m.get(Math.floor(r / pas), Math.floor(c / pas))) y[(y0 + r) * L + x0 + c] = 16
  const cadru = Buffer.concat([Buffer.from('FRAME\n'), y, Buffer.alloc((L * H) / 2, 128)])
  await writeFile(cale, Buffer.concat([Buffer.from(`YUV4MPEG2 W${L} H${H} F10:1 Ip A1:1 C420jpeg\n`), ...Array<Buffer>(5).fill(cadru)]))
}

test('plăci adăugate, una tăiată cu rest, iar eticheta duce la fișa ei după autentificare', async ({ page, browser }) => {
  await intra(page, 'gelu')
  const coduri = await adauga(page, /^Roșu Codru/, '300', '180', '2')
  expect(coduri).toHaveLength(2)
  const etichete = await page.request.get(`/stoc/etichete?coduri=${coduri}`)
  expect(etichete.headers()['content-type']).toBe('application/pdf')
  expect((await etichete.body()).subarray(0, 5).toString()).toBe('%PDF-')

  await page.goto(`/stoc/${coduri[0]}`)
  await expect(page.getByText('Cost', { exact: true })).toHaveCount(0)
  await page.getByText('Taie', { exact: true }).click()
  await page.getByRole('button', { name: 'Adaugă un rest' }).click()
  await page.getByLabel('Lung. cm').fill('310')
  await page.getByLabel('Lăț. cm').fill('60')
  const taie = page.getByRole('button', { name: `Taie ${coduri[0]}` })
  await expect(taie).toBeDisabled()
  await page.getByLabel('Lung. cm').fill('120')
  await expect(page.getByText('În lucrare merg 4,68 mp din 5,40, înapoi în stoc 0,72 mp.')).toBeVisible()
  await taie.click()
  await expect(page.getByText('Consumată').first()).toBeVisible()
  await page.getByRole('region').or(page.locator('section')).filter({ hasText: 'Resturi din ea' }).getByRole('link').click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^R-\d{4}$/)
  await expect(page.getByText('120 × 60 cm')).toBeVisible()

  // Telefonul altcuiva, fără cont deschis: după autentificare ajunge tot la placă.
  const alt = await (await browser.newContext()).newPage()
  await alt.goto(`/s/${coduri[1]}`)
  await alt.getByLabel('Email').fill('ana@exemplu.ro')
  await alt.getByLabel('Parolă').fill('parola-de-proba')
  await alt.getByRole('button', { name: 'Intră' }).click()
  await expect(alt).toHaveURL(`/stoc/${coduri[1]}`)
  await alt.goto('/intra?la=https://exemplu.ro/')
  await expect(alt).not.toHaveURL(/exemplu\.ro/)
})

test('vânzătorul rezervă din ofertă, iar gestionarul nu vede ofertele și nici costurile', async ({ page, browser }) => {
  await intra(page, 'ana')
  await page.goto('/oferte')
  await page.getByRole('link', { name: /Scară interioară și pervaze/ }).first().click()
  const oferta = page.url()
  await page.getByRole('link', { name: 'Alege plăcile' }).click()
  const renunta = page.getByRole('button', { name: 'Renunță' }), rezerva = page.getByRole('button', { name: 'Rezervă' })
  await expect(rezerva.first()).toBeVisible()
  const inainte = await renunta.count()
  await rezerva.first().click()
  await expect(renunta).toHaveCount(inainte + 1)
  await renunta.first().click()
  await expect(renunta).toHaveCount(inainte)
  await expect(page.getByText('Valoare la cost')).toHaveCount(0)

  // Fără drept de gestiune: nici tăiere, nici achiziții, nici etichete.
  await page.goto('/stoc')
  await expect(page.getByRole('link', { name: 'Adaugă în stoc' })).toHaveCount(0)
  await page.locator('main a[href^="/stoc/P-"]').first().click()
  await expect(page.getByText('Corectează datele')).toHaveCount(0)
  expect((await page.request.get('/achizitii')).status()).toBe(404)
  expect((await page.request.get('/stoc/etichete?coduri=P-0001')).status()).toBe(403)

  const g = await (await browser.newContext({ baseURL: 'http://localhost:3111' })).newPage()
  await intra(g, 'gelu')
  await expect(g.getByRole('navigation').getByRole('link', { name: 'Oferte' })).toHaveCount(0)
  for (const cale of ['/oferte', '/clienti', '/cereri', oferta]) expect((await g.request.get(cale)).status()).toBe(404)
  await g.goto('/stoc')
  expect(await g.content()).not.toMatch(/Valoare la cost|costMpBani":\d/)
})

test('comandă la furnizor, recepție în două rânduri și cost cu transport', async ({ page, browser }) => {
  await intra(page, 'mara')
  await page.goto('/achizitii/noua')
  await page.getByRole('combobox', { name: /^Furnizor/ }).selectOption({ label: 'Marmi Esempio' })
  const piatra = page.getByLabel('Piatra')
  await piatra.selectOption((await piatra.locator('option').filter({ hasText: /^Verde Iza/ }).first().getAttribute('value'))!)
  await page.getByLabel('Lung. cm').fill('300')
  await page.getByLabel('Lăț. cm').fill('200')
  await page.getByLabel('Bucăți').fill('3')
  await page.getByLabel('EUR/mp').fill('100')
  await page.getByLabel('Lei pentru un euro').fill('5')
  await expect(page.getByText('18,00 mp, 1.800,00 EUR')).toBeVisible()
  await page.getByRole('button', { name: 'Salvează și marchează trimisă' }).click()
  await expect(page).toHaveURL(/\/achizitii\/[0-9a-f-]{36}$/)
  await expect(page.getByLabel('Starea comenzii')).toContainText('Trimisă')
  const comanda = page.url()
  expect((await (await page.request.get(`${comanda}/pdf`)).body()).subarray(0, 5).toString()).toBe('%PDF-')

  const g = await (await browser.newContext({ baseURL: 'http://localhost:3111' })).newPage()
  await intra(g, 'gelu')
  await g.goto(comanda)
  await expect(g.getByText('EUR/mp')).toHaveCount(0)
  await g.getByLabel('Bucăți, din 3').fill('4')
  await g.getByRole('button', { name: 'Pune în stoc' }).click()
  await expect(g.getByRole('status')).toContainText('3')
  await g.getByLabel('Avizul sau factura').fill('Aviz 9')
  await g.getByLabel('Bucăți, din 3').fill('2')
  await g.getByRole('button', { name: 'Pune în stoc' }).click()
  await expect(g.getByLabel('Starea comenzii')).toContainText('Sosită în parte')
  await g.getByLabel('Bucăți, din 1').fill('1')
  await g.getByRole('button', { name: 'Pune în stoc' }).click()
  await expect(g.getByLabel('Starea comenzii')).toContainText('Recepționată')

  // 100 EUR la cursul 5, plus 600 lei transport împărțiți la 12 mp: 550 lei pe mp.
  await page.reload()
  const prima = page.locator('div.border-b').filter({ hasText: 'Aviz 9' })
  await prima.getByText('Adaugă transportul și cursul din factură').click()
  await prima.getByLabel('Transport, lei fără TVA').fill('600')
  await prima.getByRole('button', { name: 'Refă costul' }).click()
  await expect(prima.getByText(/Transport 600,00 RON/)).toBeVisible()
  await prima.getByRole('link', { name: /^P-/ }).first().click()
  await expect(page.getByText('550,00 RON/mp, în total 3.300,00 RON')).toBeVisible()
})

test('inventar cu telefonul: eticheta citită de cameră, un cod scris și o placă lipsă', async ({ page }) => {
  await intra(page, 'mara')
  await page.goto('/setari')
  await page.getByText('Adaugă un depozit').click()
  const form = page.locator('details[open]')
  await form.getByLabel('Nume').fill('Curte probă')
  await form.getByRole('button', { name: 'Adaugă depozitul' }).click()
  await expect(page.locator('summary', { hasText: 'Curte probă' })).toBeVisible()
  const [a, b, c] = await adauga(page, /^Onix Retezat/, '200', '100', '3', { depozit: 'Curte probă' })
  const [dale] = await adauga(page, /^Onix Retezat/, '60', '60', '50', { depozit: 'Curte probă', fel: 'dale' })

  // Chromium nu găsește filmul dacă drumul are diacritice, deci nu îl pun lângă rezultatele testului.
  const dosar = await mkdtemp(path.join(tmpdir(), 'eticheta-')), film = path.join(dosar, 'e.y4m')
  await filmCu(`http://localhost:3111/s/${a}`, film)
  const telefon = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-video-capture=${film}`] })
  try {
    const t = await telefon.newPage({ baseURL: 'http://localhost:3111', viewport: { width: 390, height: 844 }, permissions: ['camera'] })
    t.setDefaultTimeout(6_000)
    await intra(t, 'gelu')
    await t.goto('/stoc/inventar')
    await t.getByLabel('Depozitul').selectOption({ label: 'Curte probă' })
    await t.getByRole('button', { name: 'Pornește' }).click()
    await expect(t.getByRole('heading', { level: 1 })).toHaveText('1 din 4', { timeout: 10_000 })
    await expect(t.getByRole('status')).toContainText(a!)
    await t.getByLabel('Sau scrie codul').fill(b!.toLowerCase())
    await t.getByRole('button', { name: 'Am găsit-o' }).click()
    await expect(t.getByRole('heading', { level: 1 })).toHaveText('2 din 4')
    await t.getByLabel('Sau scrie codul').fill(dale!)
    await t.getByRole('button', { name: 'Am găsit-o' }).click()
    await expect(t.getByRole('heading', { level: 1 })).toHaveText('3 din 4')
    await t.getByLabel(/Câte ai numărat/).fill('47')
    await t.getByRole('button', { name: 'Salvează' }).click()
    await expect(t.getByText('47 buc')).toBeVisible()
    await t.getByRole('button', { name: 'Închide inventarul' }).click()
    await t.getByRole('dialog').getByRole('button').first().click()
    await expect(t.getByText('3 bucăți găsite, 1 lipsă.')).toBeVisible()
    await expect(t.getByText('50 în evidență, 47 găsite')).toBeVisible()
    await t.getByRole('button', { name: 'Scoate din stoc' }).click()
    await t.getByRole('dialog').getByRole('button').first().click()
    await expect(t.getByRole('button', { name: 'Scoate din stoc' })).toHaveCount(0)
  } finally { await telefon.close(); await rm(dosar, { recursive: true }) }

  // Evidența arată acum ce s-a găsit în curte.
  await page.goto(`/stoc/${c}`)
  await expect(page.getByLabel('Ce poți face')).not.toContainText('Liberă')
  await page.goto(`/stoc/${dale}`)
  await expect(page.getByText('47 de bucăți')).toBeVisible()
})
