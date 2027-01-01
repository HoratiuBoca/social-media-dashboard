'use client'
import jsQR from 'jsqr'
import { useEffect, useEffectEvent, useRef, useState } from 'react'

type Stare = 'porneste' | 'merge' | 'refuzat' | 'lipsa'
/** Citește codurile QR cu camera din spate. Merge și pe iPhone, unde paginile web nu au un cititor propriu. */
export function Scaner({ onCod, buton = 'Caută', ocupat }: { onCod: (text: string) => void; buton?: string; ocupat?: boolean }) {
  const video = useRef<HTMLVideoElement>(null)
  const ultimul = useRef({ text: '', la: 0 })
  const [stare, setStare] = useState<Stare>('porneste')
  const [incercare, setIncercare] = useState(0)
  const vazut = useEffectEvent((text: string) => {
    const acum = Date.now()
    if (ocupat || (text === ultimul.current.text && acum - ultimul.current.la < 3000)) { if (text === ultimul.current.text) ultimul.current.la = acum; return }
    ultimul.current = { text, la: acum }
    navigator.vibrate?.(60)
    onCod(text)
  })

  useEffect(() => {
    let oprit = false
    let flux: MediaStream | null = null
    let ceas = 0
    const panza = document.createElement('canvas')
    const ctx = panza.getContext('2d', { willReadFrequently: true })!
    const citeste = () => {
      const v = video.current
      if (oprit || !v) return
      if (v.videoWidth) {
        // Doar pătratul din mijloc, cât se vede pe ecran.
        const latura = Math.min(v.videoWidth, v.videoHeight), d = Math.min(480, latura)
        panza.width = panza.height = d
        ctx.drawImage(v, (v.videoWidth - latura) / 2, (v.videoHeight - latura) / 2, latura, latura, 0, 0, d, d)
        const r = jsQR(ctx.getImageData(0, 0, d, d).data, d, d, { inversionAttempts: 'dontInvert' })
        if (r?.data) vazut(r.data)
      }
      ceas = window.setTimeout(citeste, 140)
    }
    void (async () => {
      if (!navigator.mediaDevices?.getUserMedia) return setStare('lipsa')
      setStare('porneste')
      try {
        flux = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false })
        if (oprit || !video.current) return flux.getTracks().forEach((t) => t.stop())
        video.current.srcObject = flux
        await video.current.play()
        setStare('merge')
        citeste()
      } catch (e) {
        if (!oprit) setStare(e instanceof DOMException && e.name === 'NotFoundError' ? 'lipsa' : 'refuzat')
      }
    })()
    return () => { oprit = true; clearTimeout(ceas); flux?.getTracks().forEach((t) => t.stop()) }
  }, [incercare])

  return (
    <div>
      <div className="relative aspect-square w-full overflow-hidden bg-panou">
        <video ref={video} playsInline muted aria-label="Imaginea camerei" className={`absolute inset-0 h-full w-full object-cover ${stare === 'merge' ? '' : 'invisible'}`} />
        {stare === 'merge' ? <span aria-hidden className="absolute inset-[18%] border-2 border-white/80" /> : (
          <div className="absolute inset-0 grid place-content-center justify-items-center gap-4 p-6 text-center text-stins">
            <p>{{ porneste: 'Se pornește camera…', merge: '', refuzat: 'Camera nu are voie să pornească. Dă acces din setările telefonului sau scrie codul mai jos.', lipsa: 'Aparatul acesta nu are cameră. Scrie codul mai jos.' }[stare]}</p>
            {stare === 'refuzat' && <button type="button" className="buton buton-mic text-text" onClick={() => setIncercare((n) => n + 1)}>Încearcă din nou</button>}
          </div>
        )}
      </div>
      <form className="mt-4 grid grid-cols-[1fr_auto] items-end gap-4" onSubmit={(e) => { e.preventDefault(); const c = new FormData(e.currentTarget).get('cod'); if (typeof c === 'string' && c.trim()) { onCod(c); e.currentTarget.reset() } }}>
        <label><span className="eticheta">Sau scrie codul</span><input name="cod" className="camp" autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="P-0001" /></label>
        <button className="buton">{buton}</button>
      </form>
    </div>
  )
}
