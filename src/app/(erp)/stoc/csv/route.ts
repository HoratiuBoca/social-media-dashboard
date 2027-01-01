import { azi } from '@/lib/data'
import { raspunsEroare } from '@/lib/pdf/raspuns'
import { cereUtilizator } from '@/lib/sesiune'
import { stocPeArticol } from '@/servicii/stoc'

/** Un text care începe ca o formulă s-ar executa în Excel. */
const celula = (v: string) => `"${(/^[=+\-@\t]/.test(v) ? `'${v}` : v).replaceAll('"', '""')}"`
const numar = (sutimi: number) => (sutimi / 100).toFixed(2).replace('.', ',')
export async function GET() {
  const u = await cereUtilizator()
  try {
    const { depozite, randuri, costuri } = await stocPeArticol(u)
    const cap = ['Cod Saga', 'Articol', 'UM', 'Stoc', ...depozite.map((d) => `din care ${d}`), 'din care în consignație', ...(costuri ? ['Valoare la cost, lei'] : [])]
    const linii = randuri.map((r) => [celula(r.cod), celula(r.nume), 'MP', numar(r.mp), ...r.peDepozit.map(numar), numar(r.consignatie), ...(costuri ? [numar(r.valoareBani)] : [])])
    const text = `\uFEFF${[cap.map(celula), ...linii].map((l) => l.join(';')).join('\r\n')}\r\n`
    return new Response(text, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="stoc-${azi()}.csv"`, 'Cache-Control': 'private, no-store' } })
  } catch (e) {
    return raspunsEroare(e)
  }
}
