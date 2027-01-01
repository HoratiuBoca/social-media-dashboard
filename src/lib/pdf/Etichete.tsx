import path from 'node:path'
import { Document, Image, Page, Path, Svg, Text, View } from '@react-pdf/renderer'
import QRCode from 'qrcode'
import { mmInCm } from '@/lib/numere'
import type { FelPlaca } from '@/lib/stoc'
import './font'

const MM = 72 / 25.4
const SIGLA = path.join(process.cwd(), 'public', 'sigla-pe-deschis.png')
export type DateEticheta = { cod: string; fel: FelPlaca; nume: string; lungimeMm: number; latimeMm: number; bucati: number; lot: string; adresa: string }

/** Codul desenat ca un singur contur, ca să iasă curat și la imprimantele de etichete. */
function Qr({ text, latura }: { text: string; latura: number }) {
  const { modules: m } = QRCode.create(text, { errorCorrectionLevel: 'Q' })
  let d = ''
  for (let y = 0; y < m.size; y++) for (let x = 0; x < m.size; x++) {
    if (!m.get(y, x)) continue
    let n = 1
    while (x + n < m.size && m.get(y, x + n)) n++
    d += `M${x} ${y}h${n}v1h-${n}z`
    x += n - 1
  }
  return <Svg viewBox={`0 0 ${m.size} ${m.size}`} style={{ width: latura, height: latura }}><Path d={d} fill="#000" /></Svg>
}

const Eticheta = ({ e }: { e: DateEticheta }) => (
  <View style={{ width: 100 * MM, height: 50 * MM, flexDirection: 'row', padding: 4 * MM, gap: 4.5 * MM }}>
    <Qr text={e.adresa} latura={42 * MM} />
    <View style={{ flex: 1 }}>
      <Text style={{ fontSize: 27, lineHeight: 1, fontWeight: 600, letterSpacing: -0.5 }}>{e.cod}</Text>
      <Text style={{ fontSize: 9.5, lineHeight: 1.2, fontWeight: 500, marginTop: 5 }}>{e.nume}</Text>
      <Text style={{ fontSize: 13, lineHeight: 1.2, marginTop: 5 }}>{mmInCm(e.lungimeMm)} × {mmInCm(e.latimeMm)} cm</Text>
      <Text style={{ fontSize: 8.5, marginTop: 2 }}>{[e.fel === 'rest' ? 'Rest' : '', e.fel === 'dale' ? 'Dale, palet' : '', e.lot ? `Lot ${e.lot}` : ''].filter(Boolean).join(', ')}</Text>
      <Image src={SIGLA} style={{ width: 25 * MM, position: 'absolute', bottom: 0 }} />
    </View>
  </View>
)

export function EtichetePdf({ etichete, a4 }: { etichete: DateEticheta[]; a4: boolean }) {
  const font = { fontFamily: 'Outfit', color: '#000' }
  const coli = Array.from({ length: Math.ceil(etichete.length / 10) }, (_, i) => etichete.slice(i * 10, i * 10 + 10))
  return (
    <Document title="Etichete" language="ro">
      {a4 ? coli.map((c, i) => (
        <Page key={i} size="A4" style={{ ...font, paddingHorizontal: 5 * MM, paddingVertical: 23.5 * MM }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', width: 200 * MM }}>{c.map((e) => <View key={e.cod} style={{ borderWidth: 0.3, borderColor: '#b5afa4', width: 100 * MM, height: 50 * MM }}><Eticheta e={e} /></View>)}</View>
        </Page>
      )) : etichete.map((e) => <Page key={e.cod} size={[100 * MM, 50 * MM]} style={font}><Eticheta e={e} /></Page>)}
    </Document>
  )
}
