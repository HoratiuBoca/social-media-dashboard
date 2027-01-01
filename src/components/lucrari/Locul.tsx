'use client'
import { useState } from 'react'
import { actSalveazaLocul } from '@/actions/lucrari'
import { Problema } from '@/components/Formular'

/** Salvează locul la poartă, ca data viitoare harta să ducă exact acolo. */
export function Locul({ lucrareId, are }: { lucrareId: string; are: boolean }) {
  const [s, setS] = useState<{ cauta?: boolean; gata?: boolean; eroare?: string }>({})
  const salveaza = () => {
    if (!navigator.geolocation) return setS({ eroare: 'Telefonul nu dă locația în acest browser.' })
    setS({ cauta: true })
    navigator.geolocation.getCurrentPosition(async (p) => {
      if (p.coords.accuracy > 500) return setS({ eroare: 'Locația este prea aproximativă. Încearcă afară.' })
      try { const r = await actSalveazaLocul(lucrareId, { lat: p.coords.latitude, lng: p.coords.longitude }); setS(r?.eroare ? { eroare: r.eroare } : { gata: true }) } catch { setS({ eroare: 'Nu s-a trimis. Verifică internetul.' }) }
    }, (e) => setS({ eroare: e.code === e.PERMISSION_DENIED ? 'Permite locația pentru această pagină, din setările browserului.' : 'Nu am găsit locația. Mai încearcă o dată.' }), { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 })
  }
  return <><button type="button" className="buton" disabled={s.cauta} onClick={salveaza}>{s.cauta ? 'Caut locul…' : are ? 'Corectează locul' : 'Salvează locul de aici'}</button>{(s.eroare || s.gata) && <p role="status" className="col-span-full text-[0.95rem]">{s.eroare ? <Problema>{s.eroare}</Problema> : <span className="text-stins">Locul este salvat</span>}</p>}</>
}
