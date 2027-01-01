/** Banii sunt întregi în bani, cantitățile în sutimi, dimensiunile în mm, procentele în sutimi de procent. */
export const MONEDE = ['RON', 'EUR'] as const
export type Moneda = (typeof MONEDE)[number]

/** a × b / c, exact, cu jumătatea rotunjită departe de zero. */
export function rotunjesteImpartire(a: number, b: number, c: number): number {
  const sus = BigInt(a) * BigInt(b)
  const jos = BigInt(c)
  const negativ = sus < 0n !== jos < 0n
  const s = sus < 0n ? -sus : sus
  const j = jos < 0n ? -jos : jos
  const r = Number((2n * s + j) / (2n * j))
  return negativ && r !== 0 ? -r : r
}

/** Citește un număr scris românește. Întoarce null când textul nu e un număr sigur. */
function parseZecimal(text: string, zecimale: number): number | null {
  const t = text.replace(/[\s\u00a0]/g, '')
  if (!t) return null
  let intreg: string
  let fractie = ''
  if (/^\d+(,\d+)?$/.test(t) || /^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) {
    const [a = '', b = ''] = t.split(',')
    intreg = a.replaceAll('.', '')
    fractie = b
  } else if (/^\d+\.\d{1,2}$/.test(t)) {
    const [a = '', b = ''] = t.split('.')
    intreg = a
    fractie = b
  } else return null
  if (fractie.length > zecimale || intreg.length > 10) return null
  return Number(intreg + fractie.padEnd(zecimale, '0'))
}

export const parseSutimi = (text: string) => parseZecimal(text, 2)
/** Centimetri cu cel mult o zecimală, în milimetri. */
export const parseMm = (text: string) => parseZecimal(text, 1)
/** Curs cu cel mult patru zecimale, în zecimi de mie. */
export const parseCurs = (text: string) => {
  const m = /^(\d{1,3})(?:[.,](\d{1,4}))?$/.exec(text.trim())
  return m ? Number(m[1] + (m[2] ?? '').padEnd(4, '0')) : null
}

const doua = new Intl.NumberFormat('ro-RO', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' })

export const formatSuma = (bani: number) => doua.format(bani / 100).replace('\u2212', '-')
export const formatBani = (bani: number, moneda: Moneda) => `${formatSuma(bani)} ${moneda}`
export const formatCant = (sutimi: number) => doua.format(sutimi / 100)
/** Bucățile întregi se scriu fără zecimale: „1 buc”, dar „5,69 mp”. */
export const formatCantUm = (sutimi: number, um: string) => `${um === 'BUC' && sutimi % 100 === 0 ? sutimi / 100 : formatCant(sutimi)} ${um.toLowerCase()}`
/** „1 placă”, „5 plăci”, „24 de plăci” */
export const numara = (n: number, una: string, multe: string) => (n === 1 ? `1 ${una}` : `${n}${n !== 0 && (n % 100 === 0 || n % 100 > 19) ? ' de' : ''} ${multe}`)
/** Pentru câmpuri: fără separator de mii și fără zecimale inutile. */
export const scrieSutimi = (n: number) => (n % 100 === 0 ? String(n / 100) : (n / 100).toFixed(2).replace('.', ','))
export const formatProcent = (bp: number) => `${String(bp / 100).replace('.', ',')}%`
export const mmInCm = (mm: number) => String(mm / 10).replace('.', ',')
export const formatCurs = (curs: number) => (curs / 10000).toFixed(4).replace('.', ',')

/** `curs` = lei pentru un euro, × 10 000. */
export function convertesteBani(bani: number, din: Moneda, inMoneda: Moneda, curs: number): number {
  if (din === inMoneda) return bani
  return din === 'EUR' ? rotunjesteImpartire(bani, curs, 10000) : rotunjesteImpartire(bani, 10000, curs)
}
