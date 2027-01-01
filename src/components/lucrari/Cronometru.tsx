'use client'
import { useEffect, useState, useTransition } from 'react'
import { actGata, actIncepe, actPauza } from '@/actions/lucrari'
import type { Rezultat } from '@/actions/baza'
import { Problema } from '@/components/Formular'

const doua = (n: number) => String(n).padStart(2, '0')
/** Timpul omului pe pasul acesta. Se ține pe server, deci telefonul poate fi închis liniștit. */
export function Cronometru({ id, secunde, porneste, predare, lipsa }: { id: string; /** Lucrate până la ultima încărcare. */ secunde: number; porneste: boolean; predare: boolean; /** Piese nebifate. */ lipsa: number }) {
  const [acum, setAcum] = useState(secunde)
  const [eroare, setEroare] = useState('')
  const [intreaba, setIntreaba] = useState(false)
  const [lucreaza, tranzitie] = useTransition()
  useEffect(() => {
    setAcum(secunde)
    if (!porneste) return
    const start = Date.now()
    const t = setInterval(() => setAcum(secunde + Math.floor((Date.now() - start) / 1000)), 1000)
    return () => clearInterval(t)
  }, [secunde, porneste])
  const cere = (f: () => Promise<Rezultat>) => tranzitie(async () => {
    setEroare(''); setIntreaba(false)
    try { const r = await f(); setEroare(r?.eroare ?? '') } catch { setEroare('Nu s-a trimis. Verifică internetul și încearcă din nou.') }
  })
  return (
    <div>
      <p role="timer" aria-label="Timpul tău" className={`cifre text-[clamp(3rem,14vw,4rem)] leading-none font-medium ${porneste ? '' : 'text-stins'}`}>{doua(Math.floor(acum / 3600))}:{doua(Math.floor(acum / 60) % 60)}<span className="text-[0.55em] text-stins">:{doua(acum % 60)}</span></p>
      <div className="mt-5 flex gap-3">
        <button type="button" disabled={lucreaza} onClick={() => cere(() => (porneste ? actPauza(id) : actIncepe(id)))} className={`buton min-h-14 flex-1 text-lg ${porneste ? '' : 'buton-rosu'}`}>{porneste ? 'Pauză' : acum > 0 ? 'Continuă' : 'Începe'}</button>
        {!predare && <button type="button" disabled={lucreaza} onClick={() => (lipsa ? setIntreaba(true) : cere(() => actGata(id)))} className={`buton min-h-14 flex-1 text-lg ${porneste ? 'buton-rosu' : ''}`}>Gata</button>}
      </div>
      {intreaba && <div role="alert" className="mt-4 border-l-2 border-galben pl-4"><p>{lipsa === 1 ? 'O piesă nu este bifată.' : `${lipsa} piese nu sunt bifate.`} Închizi pasul oricum?</p><div className="mt-3 flex gap-3"><button type="button" className="buton buton-mic" onClick={() => cere(() => actGata(id))}>Da, e gata</button><button type="button" className="buton buton-mic" onClick={() => setIntreaba(false)}>Mai lucrez</button></div></div>}
      {eroare && <p role="alert" className="mt-3"><Problema>{eroare}</Problema></p>}
    </div>
  )
}
