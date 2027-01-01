import path from 'node:path'
import { Document, Image, Page, StyleSheet, Text, View } from '@react-pdf/renderer'
import type { setari } from '@/db'
import { azi, formatZi, ziDin } from '@/lib/data'
import { formatBani, formatCant, formatSuma, mmInCm } from '@/lib/numere'
import type { fisaComanda } from '@/servicii/achizitii'
import './font'

const SIGLA = path.join(process.cwd(), 'public', 'sigla-pe-deschis.png')
const s = StyleSheet.create({
  pagina: { fontFamily: 'Outfit', fontSize: 9, lineHeight: 1.45, color: '#0a0a0a', paddingTop: 30, paddingBottom: 46, paddingHorizontal: 40 },
  rand: { flexDirection: 'row' }, stins: { color: '#6b655c' },
  cap: { flexDirection: 'row', borderBottomWidth: 0.8, borderColor: '#0a0a0a', paddingBottom: 3, color: '#6b655c', fontSize: 8 },
  linie: { flexDirection: 'row', borderBottomWidth: 0.5, borderColor: '#d5cfc4', paddingVertical: 5 },
})
const L = { dim: 84, buc: 46, mp: 54, pret: 62, val: 78 }
const dr = (width: number) => ({ width, textAlign: 'right' as const })

/** Comanda către furnizor. Etichetele sunt și în engleză, fiindcă multe plăci vin din afară. */
export function ComandaPdf({ c, firma: f }: { c: Awaited<ReturnType<typeof fisaComanda>>; firma: typeof setari.$inferSelect }) {
  const parte = (titlu: string, linii: string[]) => <View style={{ flex: 1 }}><Text style={s.stins}>{titlu}</Text>{linii.filter(Boolean).map((l, i) => <Text key={i} style={i === 0 ? { fontSize: 11, fontWeight: 500 } : {}}>{l}</Text>)}</View>
  const mp = c.linii.reduce((a, l) => a + l.mp, 0), total = c.linii.reduce((a, l) => a + (l.valoareBani ?? 0), 0)
  return (
    <Document title={`Comanda ${c.numar}`} author={f.firma} language="ro">
      <Page size="A4" style={s.pagina}>
        <View style={[s.rand, { justifyContent: 'space-between', alignItems: 'center', paddingBottom: 14, borderBottomWidth: 0.8, borderColor: '#0a0a0a' }]}><Image src={SIGLA} style={{ width: 126 }} /><Text style={s.stins}>{c.stare === 'ciorna' ? 'Ciornă / Draft. ' : ''}{c.numar}, {formatZi(c.trimisaLa ? ziDin(c.trimisaLa) : azi())}</Text></View>
        <Text style={{ fontSize: 23, lineHeight: 1.12, fontWeight: 500, letterSpacing: -0.4, marginTop: 18, marginBottom: 18 }}>Comandă <Text style={s.stins}>/ Purchase order</Text></Text>
        <View style={[s.rand, { gap: 24, marginBottom: 22 }]}>
          {parte('Furnizor / Supplier', [c.furnizor.nume, c.furnizor.adresa, c.furnizor.tara, c.furnizor.cif && `CIF / VAT ${c.furnizor.cif}`, c.furnizor.contact])}
          {parte('Cumpărător / Buyer', [f.firma, f.adresa, f.cif && `CIF / VAT ${f.cif}`, f.telefon, f.email])}
          {parte('Livrare / Delivery', [c.depozit.nume, c.depozit.adresa, c.sosireLa ? `până la / by ${formatZi(c.sosireLa)}` : ''])}
        </View>
        <View style={s.cap} fixed><Text style={{ flex: 1 }}>Piatra / Stone</Text><Text style={dr(L.dim)}>cm</Text><Text style={dr(L.buc)}>buc / pcs</Text><Text style={dr(L.mp)}>mp / m²</Text><Text style={dr(L.pret)}>{c.moneda}/m²</Text><Text style={dr(L.val)}>{c.moneda}</Text></View>
        {c.linii.map((l) => <View key={l.id} style={s.linie} wrap={false}><Text style={{ flex: 1 }}>{l.nume}{l.fel === 'dale' ? ', dale / tiles' : ', plăci / slabs'}</Text><Text style={dr(L.dim)}>{mmInCm(l.lungimeMm)} × {mmInCm(l.latimeMm)}</Text><Text style={dr(L.buc)}>{l.bucati}</Text><Text style={dr(L.mp)}>{formatCant(l.mp)}</Text><Text style={dr(L.pret)}>{l.pretBani ? formatSuma(l.pretBani) : ''}</Text><Text style={dr(L.val)}>{l.valoareBani ? formatSuma(l.valoareBani) : ''}</Text></View>)}
        <View style={[s.rand, { justifyContent: 'space-between', marginTop: 10, fontSize: 14, fontWeight: 500 }]} wrap={false}><Text>Total</Text><Text>{formatCant(mp)} m²{total ? `, ${formatBani(total, c.moneda)}` : ''}</Text></View>
        {c.consignatie && <Text style={{ marginTop: 14 }}>Marfă în consignație. / Goods on consignment.</Text>}
        {c.note ? <View style={{ marginTop: 18 }} wrap={false}><Text style={s.stins}>Note / Notes</Text><Text>{c.note}</Text></View> : null}
      </Page>
    </Document>
  )
}
