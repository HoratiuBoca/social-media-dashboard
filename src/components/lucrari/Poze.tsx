'use client'
import { useRef, useState } from 'react'
import { actPoza, actStergePoza } from '@/actions/lucrari'
import { Problema } from '@/components/Formular'
import { formatMoment } from '@/lib/data'

type Poza = { id: string; imagine: string; nota: string; la: Date; cine: string; pas: string | null; aMea: boolean }

/** Pozele de telefon au 5–12 MB; le micșorăm înainte de trimitere, ca să plece și cu semnal slab. */
async function micsoreaza(f: File): Promise<Blob> {
  try {
    const b = await createImageBitmap(f, { imageOrientation: 'from-image' })
    const scara = Math.min(1, 2000 / Math.max(b.width, b.height))
    const c = document.createElement('canvas')
    c.width = Math.round(b.width * scara); c.height = Math.round(b.height * scara)
    c.getContext('2d')!.drawImage(b, 0, 0, c.width, c.height)
    return (await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', 0.85))) ?? f
  } catch { return f }
}

export function Poze({ lucrareId, sarcinaId, poze }: { lucrareId: string; sarcinaId: string | null; poze: Poza[] }) {
  const [trimite, setTrimite] = useState(0)
  const [eroare, setEroare] = useState('')
  const [deschisa, setDeschisa] = useState<Poza | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const adauga = async (fisiere: File[]) => {
    setEroare(''); setTrimite(fisiere.length)
    for (const f of fisiere) {
      const d = new FormData()
      d.set('poza', new File([await micsoreaza(f)], 'poza.jpg', { type: 'image/jpeg' }))
      try {
        const r = await actPoza(lucrareId, sarcinaId, d)
        if (r?.eroare) { setEroare(r.eroare); break }
      } catch { setEroare('Poza nu s-a trimis. Verifică internetul și încearcă din nou.'); break }
      setTrimite((n) => n - 1)
    }
    setTrimite(0)
  }
  return (
    <div>
      <label className="inline-block focus-within:outline-2 focus-within:outline-offset-2"><input type="file" accept="image/*" multiple className="sr-only" disabled={trimite > 0} onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ''; if (f.length) void adauga(f) }} /><span className="buton buton-mic" role="presentation">{trimite ? `Se trimit, mai sunt ${trimite}` : 'Adaugă poze'}</span></label>
      {eroare && <p role="alert" className="mt-3"><Problema>{eroare}</Problema></p>}
      {poze.length > 0 && <ul className="mt-5 grid grid-cols-3 gap-1 sm:grid-cols-4 lg:grid-cols-5">{poze.map((p) => <li key={p.id}><button type="button" aria-label={`Poza făcută de ${p.cine}, ${formatMoment(p.la)}`} onClick={() => { setDeschisa(p); dialog.current?.showModal() }} className="piatra block aspect-square w-full" style={{ backgroundImage: `url(${p.imagine}?mic)` }} /></li>)}</ul>}
      <dialog ref={dialog} aria-label="Poza" className="m-auto max-h-dvh w-[min(64rem,100vw)] max-w-none bg-fond p-4" onClose={() => setDeschisa(null)}>
        {deschisa && <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={deschisa.imagine} alt={deschisa.nota || `Poza făcută de ${deschisa.cine}`} className="mx-auto max-h-[78dvh] max-w-full" />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-4"><span className="text-stins">{[deschisa.pas, deschisa.cine, formatMoment(deschisa.la)].filter(Boolean).join(', ')}</span>
            <span className="flex gap-3">{deschisa.aMea && <button type="button" className="buton buton-mic" onClick={async () => { const r = await actStergePoza(deschisa.id); setEroare(r?.eroare ?? ''); dialog.current?.close() }}>Șterge poza</button>}<button type="button" className="buton buton-mic" onClick={() => dialog.current?.close()}>Închide</button></span></div>
        </>}
      </dialog>
    </div>
  )
}
