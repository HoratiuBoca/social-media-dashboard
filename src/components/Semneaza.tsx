'use client'
import { useEffect, useRef, useState } from 'react'
import { actSemneaza } from '@/actions/oferte'
import { aseazaAlegeri } from '@/lib/oferta/modificari'
import type { DocumentOferta } from '@/lib/oferta/document'
import { Problema } from './Formular'
import { VedereOferta } from './VedereOferta'

export function OfertaDeschisa({ cheie, d }: { cheie: string; d: DocumentOferta }) {
  const [corp, setCorp] = useState(d.corp)
  const [nume, setNume] = useState(d.client.contact || '')
  const [semnat, setSemnat] = useState(false)
  const [acord, setAcord] = useState(false)
  const [stare, setStare] = useState<{ lucreaza?: boolean; eroare?: string }>({})
  const panza = useRef<HTMLCanvasElement>(null)
  const ultimul = useRef<[number, number] | null>(null)

  useEffect(() => { const c = panza.current!; c.width = c.clientWidth * 2; c.height = c.clientHeight * 2 }, [])
  const deseneaza = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = e.currentTarget, r = c.getBoundingClientRect(), x = c.getContext('2d')!
    const p: [number, number] = [((e.clientX - r.left) / r.width) * c.width, ((e.clientY - r.top) / r.height) * c.height]
    const a = ultimul.current ?? p
    Object.assign(x, { lineWidth: 5, lineCap: 'round', strokeStyle: '#0a0a0a' })
    x.beginPath(); x.moveTo(...a); x.lineTo(p[0] + 0.1, p[1]); x.stroke()
    ultimul.current = p
  }
  const trimite = async () => {
    if (!semnat) return setStare({ eroare: 'Semnați în chenar înainte de a trimite.' })
    setStare({ lucreaza: true })
    const mic = document.createElement('canvas')
    mic.width = 720; mic.height = Math.round((720 * panza.current!.height) / panza.current!.width)
    mic.getContext('2d')!.drawImage(panza.current!, 0, 0, mic.width, mic.height)
    const alegeri = Object.fromEntries(corp.pachete.filter((p) => p.alegere && p.selectat).map((p) => [p.alegere, p.id]))
    try {
      const r = await actSemneaza(cheie, d.versiune, { nume, semnatura: mic.toDataURL('image/png'), alegeri })
      setStare(r?.eroare ? { eroare: r.eroare } : { lucreaza: true })
    } catch { setStare({ eroare: 'Nu s-a trimis. Verificați internetul și încercați din nou.' }) }
  }
  return (
    <VedereOferta d={{ ...d, corp }} onAlege={(_, id) => setCorp((c) => aseazaAlegeri(c, id))}>
      <form className="mt-16 grid gap-x-14 gap-y-8 bg-panou p-[clamp(1.25rem,4vw,3rem)] md:grid-cols-2" onSubmit={(e) => { e.preventDefault(); void trimite() }}>
        <div><h2 className="text-[1.75rem]">Acceptați oferta</h2><p className="mt-3 max-w-prose text-stins">După semnare vă contactăm pentru măsurătoare și programare. Dacă doriți modificări, sunați la {d.agent.telefon || d.firma.telefon}.</p>
          <label className="mt-8 block"><span className="eticheta">Numele celui care semnează</span><input className="camp" value={nume} onChange={(e) => setNume(e.target.value)} required autoComplete="name" maxLength={120} /></label>
          <label className="mt-6 flex items-start gap-3"><input type="checkbox" className="bifa mt-1" required checked={acord} onChange={(e) => setAcord(e.target.checked)} /><span>Am citit oferta și sunt de acord cu ea.</span></label>
        </div>
        <div><div className="flex items-baseline justify-between"><span className="eticheta" id="semnatura">Semnătura, cu degetul sau mouse-ul</span>{semnat && <button type="button" className="legatura text-sm" onClick={() => { const c = panza.current!; c.getContext('2d')!.clearRect(0, 0, c.width, c.height); setSemnat(false) }}>Șterge</button>}</div>
          <canvas ref={panza} aria-labelledby="semnatura" role="img" className="mt-2 h-44 w-full touch-none bg-[#faf8f4]"
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); ultimul.current = null; deseneaza(e); setSemnat(true); setStare({}) }} onPointerMove={(e) => { if (ultimul.current) deseneaza(e) }} onPointerUp={() => { ultimul.current = null }} onPointerCancel={() => { ultimul.current = null }} />
          <div className="mt-6 flex flex-wrap items-center gap-4"><button className="buton buton-rosu" disabled={stare.lucreaza}>{stare.lucreaza ? 'Se trimite…' : 'Semnez și accept oferta'}</button><p role="status">{stare.eroare && <Problema>{stare.eroare}</Problema>}</p></div>
        </div>
      </form>
    </VedereOferta>
  )
}
