'use client'
import { useRef, useState } from 'react'
import { actSemneaza } from '@/actions/oferte'
import { aseazaAlegeri } from '@/lib/oferta/modificari'
import type { DocumentOferta } from '@/lib/oferta/document'
import { Problema } from './Formular'
import { PanzaSemnatura, type Panza } from './PanzaSemnatura'
import { VedereOferta } from './VedereOferta'

export function OfertaDeschisa({ cheie, d }: { cheie: string; d: DocumentOferta }) {
  const [corp, setCorp] = useState(d.corp)
  const [nume, setNume] = useState(d.client.contact || '')
  const [acord, setAcord] = useState(false)
  const [stare, setStare] = useState<{ lucreaza?: boolean; eroare?: string }>({})
  const panza = useRef<Panza>(null)

  const trimite = async () => {
    const semnatura = panza.current?.imagine()
    if (!semnatura) return setStare({ eroare: 'Semnați în chenar înainte de a trimite.' })
    setStare({ lucreaza: true })
    const alegeri = Object.fromEntries(corp.pachete.filter((p) => p.alegere && p.selectat).map((p) => [p.alegere, p.id]))
    try {
      const r = await actSemneaza(cheie, d.versiune, { nume, semnatura, alegeri })
      setStare(r?.eroare ? { eroare: r.eroare } : { lucreaza: true })
    } catch { setStare({ eroare: 'Nu s-a trimis. Verificați internetul și încercați din nou.' }) }
  }
  return (
    <VedereOferta d={{ ...d, corp }} onAlege={(_, id) => setCorp((c) => aseazaAlegeri(c, id))}>
      <form className="mt-16 grid gap-x-14 gap-y-8 bg-panou p-[clamp(1.25rem,4vw,3rem)] md:grid-cols-2" onSubmit={(e) => { e.preventDefault(); void trimite() }}>
        <div><h2 className="text-[1.75rem]">{d.act ? 'Acceptați schimbarea' : 'Acceptați oferta'}</h2><p className="mt-3 max-w-prose text-stins">{d.act ? 'După semnare lucrăm după comanda schimbată. Până atunci rămâne valabilă cea semnată.' : 'După semnare vă contactăm pentru măsurătoare și programare.'} Dacă doriți modificări, sunați la {d.agent.telefon || d.firma.telefon}.</p>
          <label className="mt-8 block"><span className="eticheta">Numele celui care semnează</span><input className="camp" value={nume} onChange={(e) => setNume(e.target.value)} required autoComplete="name" maxLength={120} /></label>
          <label className="mt-6 flex items-start gap-3"><input type="checkbox" className="bifa mt-1" required checked={acord} onChange={(e) => setAcord(e.target.checked)} /><span>{d.act ? 'Am citit actul adițional și sunt de acord cu el.' : 'Am citit oferta și sunt de acord cu ea.'}</span></label>
        </div>
        <div><PanzaSemnatura ref={panza} eticheta="Semnătura, cu degetul sau mouse-ul" onSchimba={() => setStare({})} />
          <div className="mt-6 flex flex-wrap items-center gap-4"><button className="buton buton-rosu" disabled={stare.lucreaza}>{stare.lucreaza ? 'Se trimite…' : d.act ? 'Semnez actul adițional' : 'Semnez și accept oferta'}</button><p role="status">{stare.eroare && <Problema>{stare.eroare}</Problema>}</p></div>
        </div>
      </form>
    </VedereOferta>
  )
}
