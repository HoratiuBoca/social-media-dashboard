import { expect, type Page } from '@playwright/test'

export async function intra(p: Page, cine: 'mara' | 'ana' | 'dan' | 'gelu' | 'relu' | 'sorin') {
  await p.goto('/intra')
  await p.getByLabel('Email').fill(`${cine}@exemplu.ro`)
  await p.getByLabel('Parolă').fill('parola-de-proba')
  await p.getByRole('button', { name: 'Intră' }).click()
  await expect(p).toHaveURL('/')
}
