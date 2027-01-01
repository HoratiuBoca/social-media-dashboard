import path from 'node:path'
import { Document, Image, Page, StyleSheet, Text, View } from '@react-pdf/renderer'
import type { ProcesVerbal, setari } from '@/db'
import { formatMoment } from '@/lib/data'
import { formatCantUm, mmInCm } from '@/lib/numere'
import './font'

const SIGLA = path.join(process.cwd(), 'public', 'sigla-pe-deschis.png')
const s = StyleSheet.create({
  pagina: { fontFamily: 'Outfit', fontSize: 9.5, lineHeight: 1.45, color: '#0a0a0a', paddingTop: 30, paddingBottom: 46, paddingHorizontal: 40 },
  rand: { flexDirection: 'row' }, stins: { color: '#6b655c' },
  linie: { borderBottomWidth: 0.5, borderColor: '#d5cfc4', paddingVertical: 5 },
})

/** Ce s-a predat și cine a semnat. Fără prețuri; rămâne cum era în ziua predării. */
export function ProcesVerbalPdf({ pv, firma: f }: { pv: ProcesVerbal; firma: typeof setari.$inferSelect }) {
  const parte = (titlu: string, linii: string[]) => <View style={{ flex: 1 }}><Text style={s.stins}>{titlu}</Text>{linii.filter(Boolean).map((l, i) => <Text key={i} style={i === 0 ? { fontSize: 11.5, fontWeight: 500 } : {}}>{l}</Text>)}</View>
  return (
    <Document title={`Proces-verbal ${pv.lucrare}`} author={f.firma} language="ro">
      <Page size="A4" style={s.pagina}>
        <View style={[s.rand, { justifyContent: 'space-between', alignItems: 'center', paddingBottom: 14, borderBottomWidth: 0.8, borderColor: '#0a0a0a' }]}><Image src={SIGLA} style={{ width: 126 }} /><Text style={s.stins}>{pv.lucrare}, {formatMoment(new Date(pv.la))}</Text></View>
        <Text style={{ fontSize: 23, lineHeight: 1.12, fontWeight: 500, letterSpacing: -0.4, marginTop: 18 }}>Proces-verbal de predare</Text>
        <Text style={{ fontSize: 12, marginTop: 5, marginBottom: 18 }}>{pv.titlu}</Text>
        <View style={[s.rand, { gap: 24, marginBottom: 20 }]}>{parte('A predat', [f.firma, pv.predatDe, f.cif && `CIF ${f.cif}`, f.telefon])}{parte('A primit', [pv.client, pv.adresa])}</View>
        {pv.continut.map((p) => (
          <View key={p.id} style={{ marginBottom: 12 }}>
            <Text style={{ fontSize: 11.5, fontWeight: 500, paddingBottom: 3, borderBottomWidth: 0.8, borderColor: '#0a0a0a' }}>{p.denumire}{p.multiplicator > 1 ? `, de ${p.multiplicator} ori` : ''}</Text>
            {p.linii.map((l) => <View key={l.id} style={s.linie} wrap={false}><View style={[s.rand, { justifyContent: 'space-between' }]}><Text style={{ flex: 1 }}>{l.descriere}</Text><Text>{formatCantUm(l.cant, l.unitate)}</Text></View>
              {l.piese.length > 0 ? <Text style={[s.stins, { fontSize: 8.5 }]}>{l.piese.map((x) => `${x.denumire || 'Piesă'} ${mmInCm(x.lungimeMm)}${x.latimeMm ? ` × ${mmInCm(x.latimeMm)}` : ''} cm${x.bucati > 1 ? `, ${x.bucati} buc` : ''}`).join('; ')}</Text> : null}</View>)}
          </View>
        ))}
        {pv.observatii ? <View style={{ marginTop: 8 }} wrap={false}><Text style={s.stins}>Observații</Text><Text>{pv.observatii}</Text></View> : null}
        <View style={[s.rand, { gap: 24, marginTop: 26 }]} wrap={false}>
          <View style={{ flex: 1 }}><Text style={s.stins}>Am predat</Text><Text>{pv.predatDe}</Text></View>
          <View style={{ flex: 1 }}><Text style={s.stins}>{pv.semnatura ? 'Am primit lucrarea și sunt de acord cu ea' : 'Predată fără semnătura clientului'}</Text>{pv.semnatura ? <><Text>{pv.nume}</Text><Image src={pv.semnatura} style={{ width: 170, height: 62, objectFit: 'contain', objectPosition: 'left', marginTop: 4 }} /></> : <Text>{pv.motivFaraSemnatura}</Text>}</View>
        </View>
      </Page>
    </Document>
  )
}
