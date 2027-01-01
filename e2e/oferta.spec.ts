import { expect, test, type Page } from '@playwright/test'

async function intra(p: Page, cine: 'mara' | 'ana' | 'dan') {
  await p.goto('/intra')
  await p.getByLabel('Email').fill(`${cine}@exemplu.ro`)
  await p.getByLabel('Parolă').fill('parola-de-proba')
  await p.getByRole('button', { name: 'Intră' }).click()
  await expect(p).toHaveURL('/')
}
const salvat = (p: Page) => expect(p.locator('#total').getByRole('status')).toHaveText('Salvat')
const total = (p: Page) => p.locator('#total').locator('p', { hasText: /RON$/ }).first()

test('parola greșită este refuzată, iar paginile cer cont', async ({ page }) => {
  await page.goto('/oferte')
  await expect(page).toHaveURL('/intra')
  await page.getByLabel('Email').fill('ana@exemplu.ro')
  await page.getByLabel('Parolă').fill('gresit-gresit')
  await page.getByRole('button', { name: 'Intră' }).click()
  await expect(page.getByRole('status')).toContainText('parolă greșită')
  await expect(page.getByLabel('Email')).toHaveValue('ana@exemplu.ro')
})

test('de la cerere la oferta semnată de client și fișierul pentru Saga', async ({ page, browser }) => {
  await intra(page, 'ana')
  await page.getByRole('link', { name: 'Cerere nouă' }).click()
  await page.getByLabel('Nume').fill('Victor Probă')
  await page.getByLabel('Telefon', { exact: true }).fill('0700 111 222')
  await page.getByLabel('Ce lucrare vrea').fill('Blat pentru baie')
  await page.getByRole('button', { name: 'Adaugă cererea' }).click()
  await page.getByRole('button', { name: 'Fă ofertă' }).click()
  await expect(page).toHaveURL(/\/oferte\/[0-9a-f-]{36}$/)
  await expect(page.getByLabel('Titlul lucrării')).toHaveValue('Blat pentru baie')

  // Fără nicio linie, oferta nu pleacă.
  await page.getByRole('button', { name: 'Finalizează și fă linkul' }).click()
  await expect(page.locator('#total').getByRole('status')).toContainText('nu are nicio linie')

  await page.getByRole('button', { name: 'Adaugă primul pachet' }).click()
  await page.getByLabel('Numele pachetului').fill('Blat granit')
  await page.getByRole('button', { name: 'Adaugă din catalog' }).click()
  await page.getByRole('searchbox').fill('gri pietroasa lustruit 2 cm')
  await page.getByRole('dialog').getByRole('button', { name: /Gri Pietroasa, 2 cm, lustruit/ }).click()
  await page.getByLabel('Lung. cm').fill('200')
  await page.getByLabel('Lăț. cm').fill('60')
  await page.getByRole('button', { name: 'Muchie față finisată' }).click()
  await page.getByRole('button', { name: 'Muchie dreapta finisată' }).click()
  await page.getByRole('button', { name: 'Alege finisajul' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /muchie dreaptă/ }).click()
  // 1,20 mp × 340 + 2,60 ml × 35 = 499,00; cu TVA 21% = 603,79
  await expect(total(page)).toHaveText('603,79 RON')

  // Varianta a doua, mai scumpă, nu intră în total.
  await page.getByText('Opțiuni pachet').click()
  await page.getByLabel('Variantă pentru').fill('Blat')
  await page.getByRole('button', { name: 'Duplică pachetul' }).click()
  const alDoilea = page.getByRole('region', { name: 'Blat granit (copie)' })
  await alDoilea.getByLabel('Numele pachetului').fill('Blat marmură')
  const marmura = page.getByRole('region', { name: 'Blat marmură' })
  await marmura.getByText('Opțiuni pentru').first().click()
  await marmura.getByRole('button', { name: 'Alege alt material' }).click()
  await page.getByRole('searchbox').fill('alba codru lustruita')
  await page.getByRole('dialog').getByRole('button', { name: /Alba Codru/ }).first().click()
  await expect(total(page)).toHaveText('603,79 RON')

  // Tot ce s-a scris rămâne după reîncărcare.
  await salvat(page)
  await page.reload()
  await expect(page.getByLabel('Lung. cm').first()).toHaveValue('200')
  await expect(total(page)).toHaveText('603,79 RON')

  await page.getByRole('button', { name: 'Finalizează și fă linkul' }).click()
  const link = await page.getByLabel('Linkul clientului').inputValue()
  const ofertaUrl = page.url()

  const client = await (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true })).newPage()
  await client.goto(link)
  await expect(client.getByRole('heading', { level: 1 })).toHaveText('Blat pentru baie')
  await client.getByLabel('Alegeți această variantă').check()
  // 1,20 × 780 + 91 = 1.027,00; cu TVA = 1.242,67
  await expect(client.getByText('1.242,67 RON')).toBeVisible()
  await client.getByLabel('Numele celui care semnează').fill('Victor Probă')
  await client.getByLabel('Am citit oferta').check()
  await client.getByRole('button', { name: 'Semnez și accept oferta' }).click()
  await expect(client.getByText('Semnați în chenar')).toBeVisible()
  const c = (await client.locator('canvas').boundingBox())!
  await client.mouse.move(c.x + 40, c.y + 90)
  await client.mouse.down()
  await client.mouse.move(c.x + 130, c.y + 40, { steps: 6 })
  await client.mouse.move(c.x + 220, c.y + 120, { steps: 6 })
  await client.mouse.up()
  await client.getByRole('button', { name: 'Semnez și accept oferta' }).click()
  await expect(client.getByText('Oferta a fost acceptată')).toBeVisible()
  expect((await client.request.get(`${link}/pdf`)).headers()['content-type']).toBe('application/pdf')

  await page.goto(ofertaUrl)
  await expect(page.getByText('Semnată de Victor Probă').first()).toBeVisible()
  await expect(page.getByText('1.242,67 RON').first()).toBeVisible()
  const saga = await page.request.get(`${ofertaUrl}/saga`)
  expect(saga.headers()['content-disposition']).toMatch(/F_00000001_PROBA-OF-\d{4}-\d{4}_/)
  expect(await saga.text()).toContain('<Descriere>Alba Codru, 2 cm, lustruită</Descriere>')
})

test('vânzătorul nu primește costurile, nici ascunse în pagină', async ({ page }) => {
  await intra(page, 'ana')
  await page.goto('/oferte?vedere=lista')
  const url = (await page.getByRole('link', { name: 'Scară interioară și pervaze' }).getAttribute('href'))!
  const pagina = await (await page.request.get(url)).text()
  expect(pagina).toContain('pretBani')
  expect(pagina).not.toMatch(/costBani\\*"\s*:\s*\d/)
  await page.goto(url)
  await expect(page.locator('#total')).not.toContainText('Marjă')
  expect((await page.request.get('/setari')).status()).toBe(404)
})

test('un vânzător nu ajunge la ofertele altuia', async ({ page, browser }) => {
  await intra(page, 'ana')
  await page.goto('/oferte?vedere=lista')
  const url = (await page.getByRole('link', { name: 'Scară interioară și pervaze' }).getAttribute('href'))!
  const alt = await (await browser.newContext()).newPage()
  await intra(alt, 'dan')
  expect((await alt.request.get(url)).status()).toBe(404)
  expect((await alt.request.get(`${url}/pdf`)).status()).toBe(404)
})

test('reducerea peste limită trece pe la manager', async ({ page, browser }) => {
  await intra(page, 'ana')
  await page.goto('/clienti')
  await page.getByRole('link', { name: 'Ioana Model' }).click()
  await page.getByRole('button', { name: 'Ofertă nouă' }).click()
  await page.getByRole('button', { name: 'Adaugă primul pachet' }).click()
  await page.getByRole('button', { name: 'Adaugă din catalog' }).click()
  await page.getByRole('searchbox').fill('montaj placaj')
  await page.getByRole('searchbox').press('Enter')
  await page.getByLabel('Discount, %').fill('12')
  await expect(page.getByText('Limita ta este 5%')).toBeVisible()
  await page.getByRole('button', { name: 'Cere aprobare' }).click()
  await expect(page.getByText('Un manager trebuie să aprobe reducerea.')).toBeVisible()
  const url = page.url()
  const sef = await (await browser.newContext()).newPage()
  await intra(sef, 'mara')
  await sef.goto(url)
  await expect(sef.locator('#total')).toContainText('Marjă')
  await sef.getByRole('button', { name: 'Aprobă și trimite' }).click()
  await expect(sef.getByLabel('Linkul clientului')).toBeVisible()
})

test('un număr greșit se vede și oprește trimiterea; ștergerea se poate anula', async ({ page }) => {
  await intra(page, 'mara')
  await page.goto('/clienti')
  await page.getByRole('link', { name: 'Familia Exemplu' }).click()
  await page.getByRole('button', { name: 'Ofertă nouă' }).click()
  await page.getByRole('button', { name: 'Adaugă primul pachet' }).click()
  await page.getByRole('button', { name: 'Linie liberă' }).click()
  await page.getByLabel('Descriere').fill('Transport')
  await page.getByLabel('Preț', { exact: true }).fill('1.200')
  await expect(total(page)).toHaveText('1.452,00 RON')
  await page.getByLabel('Preț', { exact: true }).fill('12x')
  await expect(page.getByLabel('Preț', { exact: true })).toHaveAttribute('aria-invalid', 'true')
  await page.getByRole('button', { name: 'Finalizează și fă linkul' }).click()
  await expect(page.locator('#total').getByRole('status')).toContainText('nu conține un număr valid')
  await page.getByLabel('Preț', { exact: true }).fill('100')
  await page.getByText('Opțiuni pentru Transport').click()
  await page.getByRole('button', { name: 'Șterge linia' }).click()
  await expect(total(page)).toHaveText('0,00 RON')
  await page.getByRole('button', { name: 'Anulează' }).click()
  await expect(total(page)).toHaveText('121,00 RON')

  // Ieșirea imediată și butonul Înapoi nu pierd ultima modificare.
  await page.getByLabel('Titlul lucrării').fill('Titlu schimbat în grabă')
  await page.getByRole('link', { name: 'Clienți', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Clienți')
  await page.goBack()
  await expect(page.getByLabel('Titlul lucrării')).toHaveValue('Titlu schimbat în grabă')
  await page.getByLabel('Adresa lucrării').fill('Oradea')
  await salvat(page)
})

test('schimbarea monedei reface prețurile și păstrează foaia deschisă', async ({ page }) => {
  await intra(page, 'mara')
  await page.goto('/clienti')
  await page.getByRole('link', { name: 'Familia Exemplu' }).click()
  await page.getByRole('button', { name: 'Ofertă nouă' }).click()
  await page.getByRole('button', { name: 'Adaugă primul pachet' }).click()
  await page.getByRole('button', { name: 'Adaugă din catalog' }).click()
  await page.getByRole('searchbox').fill('decupaj chiuveta')
  await page.getByRole('searchbox').press('Enter')
  await expect(total(page)).toHaveText('338,80 RON')
  await page.getByText('Schimbă', { exact: true }).click()
  await page.getByLabel('Monedă').selectOption('EUR')
  await page.getByRole('button', { name: 'Refă prețurile' }).click()
  await expect(page.locator('#total')).toContainText('67,76 EUR')
  await page.getByLabel('Adresa lucrării').fill('Arad')
  await salvat(page)
})

test('pe telefon nimic nu iese din ecran și meniul merge', async ({ browser }) => {
  const p = await (await browser.newContext({ viewport: { width: 360, height: 760 }, hasTouch: true, baseURL: 'http://localhost:3111' })).newPage()
  await intra(p, 'mara')
  await p.getByRole('button', { name: 'Meniu' }).click()
  await p.getByRole('navigation', { name: 'Meniu' }).getByRole('link', { name: 'Oferte' }).click()
  await expect(p.getByRole('heading', { level: 1 })).toHaveText('Oferte')
  await expect(p.getByRole('dialog')).toHaveCount(0)
  const editor = (await p.getByRole('link', { name: /Ciornă|interioară|Familia/ }).first().getAttribute('href'))!
  const trimisa = (await p.getByRole('link', { name: /Blat bucătărie cu insulă/ }).getAttribute('href'))!
  for (const u of ['/', '/cereri', '/cereri/noua', '/oferte', '/oferte?vedere=lista', '/oferte/noua', editor, trimisa, '/clienti', '/clienti/nou', '/catalog', '/catalog/nou', '/setari']) {
    await p.goto(u)
    expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), u).toBeLessThanOrEqual(0)
  }
})

test('tema luminoasă se ține minte', async ({ page }) => {
  await intra(page, 'ana')
  await page.getByRole('button', { name: 'Schimbă tema' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-tema', 'luminos')
  await page.waitForLoadState('networkidle')
  await page.goto('/catalog')
  await expect(page.locator('html')).toHaveAttribute('data-tema', 'luminos')
})
