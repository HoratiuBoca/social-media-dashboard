/** Rulat o singură dată pe o bază demonstrativă care are deja catalog. Cere DATE_DEMO=da. */
import { sql } from './index'
import { stocDemo } from './stoc-demo'

const parola = process.env.PAROLA_DEMO ?? ''
if (process.env.DATE_DEMO !== 'da' || parola.length < 12 || parola === 'demo-marmorex') {
  console.error('Stocul demonstrativ cere DATE_DEMO=da și o PAROLA_DEMO proprie, de cel puțin 12 caractere.')
  process.exit(1)
}
console.log(await stocDemo(parola))
await sql.end()
