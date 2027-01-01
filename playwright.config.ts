import { defineConfig } from '@playwright/test'

const DATABASE_URL = process.env.E2E_DATABASE_URL ?? 'postgres://marmorex:marmorex@localhost:5432/marmorex_e2e'
/** Baza se reface de la zero, cu date inventate, la fiecare rulare. Cere `npm run build` înainte. */
export default defineConfig({
  testDir: 'e2e', fullyParallel: true, workers: 3, timeout: 30_000, retries: 0, reporter: 'list',
  use: { actionTimeout: 6_000, baseURL: 'http://localhost:3111', locale: 'ro-RO', viewport: { width: 1440, height: 900 } },
  webServer: {
    command: 'node --import tsx e2e/baza.ts && npx tsx src/db/migreaza.ts && npx tsx src/db/seed.ts && npx next start -p 3111',
    url: 'http://localhost:3111/intra', reuseExistingServer: false, timeout: 60_000,
    env: { DATABASE_URL, FARA_HTTPS: 'da', FARA_DATE_LOCALE: 'da', NODE_ENV: 'production', DATE_DEMO: 'da', PAROLA_DEMO: 'parola-de-proba' },
  },
})
