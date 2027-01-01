import path from 'node:path'
import { Document, Image, Page, StyleSheet, Text, View } from '@react-pdf/renderer'
import { formatMoment, formatZi } from '@/lib/data'
import { formatCantUm, formatCurs, formatProcent, formatSuma } from '@/lib/numere'
import { calculeazaLinie, calculeazaOferta, seAduna, totalPachet } from '@/lib/oferta/calcul'
import type { DocumentOferta } from '@/lib/oferta/document'
import { doarCeDifera } from '@/components/Schimbari'
import { diferente } from '@/lib/oferta/diferente'
import { pieseText } from '@/lib/oferta/piese'
import type { Semnatura } from '@/servicii/oferte'
import './font'

const SIGLA = path.join(process.cwd(), 'public', 'sigla-pe-deschis.png')

const s = StyleSheet.create({
  pagina: { fontFamily: 'Outfit', fontSize: 9, lineHeight: 1.45, color: '#0a0a0a', paddingTop: 30, paddingBottom: 46, paddingHorizontal: 40 },
  stins: { color: '#6b655c' },
  rand: { flexDirection: 'row' },
  cap: { flexDirection: 'row', borderBottomWidth: 0.8, borderColor: '#0a0a0a', paddingBottom: 3, color: '#6b655c', fontSize: 8 },
  linie: { flexDirection: 'row', borderBottomWidth: 0.5, borderColor: '#d5cfc4', paddingVertical: 3.5 },
  dr: { textAlign: 'right' },
  titlu: { fontSize: 23, lineHeight: 1.12, fontWeight: 500, letterSpacing: -0.4 },
  h2: { fontSize: 12.5, fontWeight: 500 },
})
const L = { cant: 68, pret: 62, val: 74 }

const FEL = { adaugat: 'Se adaugă', scos: 'Se scoate', schimbat: 'Se schimbă' }
function ActPdf({ d, act }: { d: DocumentOferta; act: NonNullable<DocumentOferta['act']> }) {
  const inainte = calculeazaOferta(act.inainte, { ...d, discountBp: act.discountInainteBp }).totalBani, dupa = calculeazaOferta(d.corp, d).totalBani
  const semn = (n: number) => `${n > 0 ? '+' : ''}${formatSuma(n)}`
  return (
    <View style={{ marginBottom: 20 }}>
      <Text style={[s.h2, { marginBottom: 5 }]}>Ce se schimbă față de comanda {act.comanda}</Text>
      <View style={s.cap}><Text style={{ width: 70 }}>Schimbare</Text><Text style={{ flex: 1 }}>Descriere</Text><Text style={[s.dr, { width: L.val }]}>Diferență, {d.moneda}</Text></View>
      {diferente(act.inainte, d.corp).map((y) => ({ ...y, ...doarCeDifera(y) })).map((x) => (
        <View key={x.id} style={s.linie} wrap={false}><Text style={{ width: 70 }}>{FEL[x.fel]}</Text>
          <View style={{ flex: 1, paddingRight: 10 }}><Text>{x.descriere}</Text>{x.fel === 'schimbat' && x.inainte.length ? <Text style={[s.stins, { fontSize: 8 }]}>înainte: {x.inainte.join(', ')}</Text> : null}<Text style={[s.stins, { fontSize: 8 }]}>{x.fel === 'schimbat' ? 'acum: ' : ''}{(x.fel === 'scos' ? x.inainte : x.dupa).join(', ')}</Text></View>
          <Text style={[s.dr, { width: L.val }]}>{x.bani === null ? '' : semn(x.bani)}</Text></View>
      ))}
      {d.discountBp !== act.discountInainteBp ? <View style={s.linie}><Text>Discountul general devine {formatProcent(d.discountBp)}, în loc de {formatProcent(act.discountInainteBp)}.</Text></View> : null}
      <Text style={[s.dr, { marginTop: 6 }]}>Total până acum {formatSuma(inainte)}, diferență cu TVA {semn(dupa - inainte)}</Text>
      <Text style={[s.h2, { marginTop: 16 }]}>Comanda după schimbare</Text>
    </View>
  )
}

export function OfertaPdf({ d, semnatura, poze, proba }: { d: DocumentOferta; semnatura: Semnatura | null; poze: { nume: string; data: Buffer }[]; proba: boolean }) {
  const t = calculeazaOferta(d.corp, d)
  const total = (e: string, v: string, tare = false) => (
    <View style={[s.rand, { justifyContent: 'space-between', paddingVertical: tare ? 4 : 0.5 }, tare ? { borderTopWidth: 0.8, borderColor: '#0a0a0a', marginTop: 4, fontSize: 14, fontWeight: 500 } : {}]}><Text style={tare ? {} : s.stins}>{e}</Text><Text>{v}</Text></View>
  )
  return (
    <Document title={`${d.act ? 'Act adițional' : 'Oferta'} ${d.numar}`} author={d.firma.nume} language="ro">
      <Page size="A4" style={s.pagina}>
        <View style={[s.rand, { justifyContent: 'space-between', alignItems: 'center', paddingBottom: 14, borderBottomWidth: 0.8, borderColor: '#0a0a0a' }]}>
          <Image src={SIGLA} style={{ width: 126 }} />
          <Text style={s.stins}>{proba ? 'Ciornă, netrimisă. ' : ''}{d.act ? 'Act adițional' : 'Oferta'} {d.numar}{d.versiune > 1 ? `, versiunea ${d.versiune}` : ''}, {formatZi(d.data)}</Text>
        </View>
        <View style={[s.rand, { gap: 28, marginTop: 16, marginBottom: 16 }]}>
          <View style={{ flex: 1.5 }}><Text style={s.titlu}>{d.titlu}</Text>{d.santier ? <Text style={[s.stins, { marginTop: 6 }]}>{d.santier}</Text> : null}</View>
          <View style={{ flex: 1 }}><Text style={s.stins}>Pentru</Text><Text style={{ fontWeight: 500 }}>{d.client.nume}</Text>{[d.client.cif && `CIF ${d.client.cif}`, d.client.contact, d.client.telefon, d.client.adresa].filter(Boolean).map((x, i) => <Text key={i}>{x}</Text>)}</View>
          <View style={{ flex: 0.9 }}><Text style={s.stins}>Întocmită de</Text><Text style={{ fontWeight: 500 }}>{d.agent.nume}</Text>{[d.agent.telefon, d.agent.email].filter(Boolean).map((x, i) => <Text key={i}>{x}</Text>)}</View>
        </View>
        {d.act ? <ActPdf d={d} act={d.act} /> : null}
        {poze.length > 0 && <View style={[s.rand, { gap: 6, marginBottom: 13 }]}>{poze.map((p, i) => <View key={i} style={{ flex: 1 }}><Image src={{ data: p.data, format: 'jpg' }} style={{ height: 66, objectFit: 'cover' }} /><Text style={[s.stins, { fontSize: 8, marginTop: 3 }]}>{p.nume}</Text></View>)}</View>}

        {d.corp.pachete.map((p) => {
          const unu = totalPachet(p).valoareBani
          return (
            <View key={p.id} style={{ marginBottom: 14, opacity: seAduna(p) ? 1 : 0.62 }}>
              <View wrap={false} minPresenceAhead={40}>
                <View style={[s.rand, { justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 5 }]}>
                  <Text style={s.h2}>{p.denumire}{p.multiplicator > 1 ? ` × ${p.multiplicator}` : ''}</Text><Text style={s.h2}>{formatSuma(unu * p.multiplicator)} {d.moneda}</Text>
                </View>
                {p.alegere ? <Text style={[s.stins, { marginBottom: 5 }]}>{p.selectat ? `Varianta aleasă la „${p.alegere}”` : `Variantă la „${p.alegere}”, neinclusă în total`}</Text> : null}
                <View style={s.cap}><Text style={{ flex: 1 }}>Descriere</Text><Text style={[s.dr, { width: L.cant }]}>Cantitate</Text>{p.cumulat ? null : <><Text style={[s.dr, { width: L.pret }]}>Preț</Text><Text style={[s.dr, { width: L.val }]}>Valoare, {d.moneda}</Text></>}</View>
              </View>
              {p.linii.flatMap((l) => {
                const c = calculeazaLinie(l)
                const rand = (k: string, nume: string, sub: string[], cant: number, um: string, pret: number, val: number) => (
                  <View key={k} style={s.linie} wrap={sub.length > 12}>
                    <View style={{ flex: 1, paddingRight: 10 }}><Text>{nume}</Text>{sub.map((x, i) => <Text key={i} style={[s.stins, { fontSize: 8 }]}>{x}</Text>)}</View>
                    <Text style={[s.dr, { width: L.cant }]}>{formatCantUm(cant, um)}</Text>
                    {p.cumulat ? null : <><View style={{ width: L.pret }}><Text style={s.dr}>{formatSuma(pret)}</Text>{l.reducereBp > 0 ? <Text style={[s.dr, s.stins, { fontSize: 8 }]}>-{formatProcent(l.reducereBp)}</Text> : null}</View><Text style={[s.dr, { width: L.val }]}>{formatSuma(val)}</Text></>}
                  </View>)
                return [rand(l.id, l.descriere, pieseText(l), c.cant, l.unitate, l.pretBani, c.valoareBani), ...(l.muchie && c.mlMuchii ? [rand(`${l.id}m`, l.muchie.descriere, [], c.mlMuchii, 'ML', l.muchie.pretBani, c.valoareMuchieBani)] : [])]
              })}
              {p.multiplicator > 1 ? <Text style={[s.dr, s.stins, { marginTop: 4 }]}>{p.multiplicator} × {formatSuma(unu)} {d.moneda}</Text> : null}
            </View>
          )
        })}

        <View style={[s.rand, { gap: 34 }]} wrap={false}>
          <View style={{ flex: 1 }}><Text style={s.stins}>{d.note}{d.moneda === 'EUR' ? `\nCurs de referință: 1 EUR = ${formatCurs(d.curs)} RON.` : ''}{d.preturiCuTva ? '\nPrețurile pe linii includ TVA.' : ''}</Text></View>
          <View style={{ width: 218 }}>
            {t.discountBani > 0 ? <>{total('Subtotal', formatSuma(t.subtotalBani))}{total(`Discount ${formatProcent(d.discountBp)}`, `-${formatSuma(t.discountBani)}`)}</> : null}
            {total('Total fără TVA', formatSuma(t.faraTvaBani))}{total(`TVA ${formatProcent(d.cotaTvaBp)}`, formatSuma(t.tvaBani))}{total('Total', `${formatSuma(t.totalBani)} ${d.moneda}`, true)}
            <Text style={[s.dr, s.stins]}>Valabilă până la {formatZi(d.valabilaPana)}</Text>
          </View>
        </View>
        {semnatura ? <View wrap={false} style={{ marginTop: 22, borderLeftWidth: 2, borderColor: '#c8102e', paddingLeft: 12 }}><Text>{d.act ? 'Acceptat și semnat' : 'Acceptată și semnată'} online de {semnatura.nume}, {formatMoment(new Date(semnatura.la))}</Text><Image src={semnatura.imagine} style={{ width: 150, marginTop: 4 }} /></View> : null}

        <View fixed style={{ position: 'absolute', left: 40, right: 40, top: 800, borderTopWidth: 0.5, borderColor: '#d5cfc4', paddingTop: 5, flexDirection: 'row', justifyContent: 'space-between', fontSize: 7.5, lineHeight: 1.3, color: '#6b655c' }}>
          <Text style={{ width: 440 }}>{[d.firma.nume, d.firma.cif && `CIF ${d.firma.cif}`, d.firma.regCom, d.firma.adresa, d.firma.telefon, d.firma.banca, d.firma.iban].filter(Boolean).join(', ')}</Text>
          <Text style={{ width: 60, textAlign: 'right' }} render={({ pageNumber, totalPages }) => (totalPages > 1 ? `${pageNumber} din ${totalPages}` : '')} />
        </View>
      </Page>
    </Document>
  )
}
