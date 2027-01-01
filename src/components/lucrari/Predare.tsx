'use client'
import { useRef, useState } from 'react'
import { actPreda } from '@/actions/lucrari'
import { Bifa, Camp, Text } from '@/components/campuri'
import { Problema } from '@/components/Formular'
import { PanzaSemnatura, type Panza } from '@/components/PanzaSemnatura'

/** Predarea la client. Clientul semnează pe telefonul montatorului. */
export function Predare({ id, contact, neterminate }: { id: string; contact: string; neterminate: string[] }) {
  const [nume, setNume] = useState(contact)
  const [observatii, setObservatii] = useState('')
  const [fara, setFara] = useState(false)
  const [motiv, setMotiv] = useState('')
  const [s, setS] = useState<{ lucreaza?: boolean; eroare?: string }>({})
  const panza = useRef<Panza>(null)
  const trimite = async () => {
    const semnatura = fara ? null : panza.current?.imagine() ?? null
    if (!fara && !semnatura) return setS({ eroare: 'Lipsește semnătura clientului.' })
    setS({ lucreaza: true })
    try { const r = await actPreda(id, { nume, semnatura, observatii, motivFaraSemnatura: motiv }); setS(r?.eroare ? { eroare: r.eroare } : { lucreaza: true }) } catch { setS({ eroare: 'Nu s-a trimis. Verifică internetul și încearcă din nou, semnătura rămâne pe ecran.' }) }
  }
  return (
    <form className="bg-panou p-[clamp(1.25rem,4vw,2rem)]" onSubmit={(e) => { e.preventDefault(); void trimite() }}>
      <h2>Predă lucrarea</h2>
      {neterminate.length > 0 && <p className="mt-3 border-l-2 border-galben pl-4">{neterminate.length === 1 ? 'Nu este închis pasul' : 'Nu sunt închiși pașii'} {neterminate.map((n) => `„${n}”`).join(', ')}. La predare se închid și ei.</p>}
      <div className="mt-6 grid gap-6">
        <Text eticheta="Observațiile clientului" value={observatii} onChange={(e) => setObservatii(e.target.value)} rows={2} maxLength={2000} />
        {fara ? <Camp eticheta="De ce nu semnează clientul" value={motiv} onChange={(e) => setMotiv(e.target.value)} required maxLength={500} />
          : <><Camp eticheta="Cine semnează" value={nume} onChange={(e) => setNume(e.target.value)} required maxLength={120} autoComplete="off" /><PanzaSemnatura ref={panza} eticheta="Am primit lucrarea și sunt de acord cu ea" onSchimba={() => setS({})} /></>}
        <Bifa eticheta="Clientul nu poate semna acum" checked={fara} onChange={(e) => { setFara(e.target.checked); setS({}) }} />
      </div>
      <button className="buton buton-rosu mt-7 min-h-14 w-full text-lg" disabled={s.lucreaza}>{s.lucreaza ? 'Se trimite…' : 'Predă lucrarea'}</button>
      {s.eroare && <p role="alert" className="mt-3"><Problema>{s.eroare}</Problema></p>}
    </form>
  )
}
