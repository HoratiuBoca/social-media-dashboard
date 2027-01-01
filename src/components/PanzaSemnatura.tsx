'use client'
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'

export type Panza = { /** PNG de cel mult 720 px lățime; null cât timp nu s-a semnat. */ imagine: () => string | null }

export function PanzaSemnatura({ ref, eticheta, onSchimba }: { ref: Ref<Panza>; eticheta: string; onSchimba?: () => void }) {
  const [semnat, setSemnat] = useState(false)
  const panza = useRef<HTMLCanvasElement>(null)
  const ultimul = useRef<[number, number] | null>(null)
  useEffect(() => { const c = panza.current!; c.width = c.clientWidth * 2; c.height = c.clientHeight * 2 }, [])
  useImperativeHandle(ref, () => ({
    imagine: () => {
      if (!semnat) return null
      const c = panza.current!, mic = document.createElement('canvas')
      mic.width = 720; mic.height = Math.round((720 * c.height) / c.width)
      mic.getContext('2d')!.drawImage(c, 0, 0, mic.width, mic.height)
      return mic.toDataURL('image/png')
    },
  }), [semnat])
  const deseneaza = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = e.currentTarget, r = c.getBoundingClientRect(), x = c.getContext('2d')!
    const p: [number, number] = [((e.clientX - r.left) / r.width) * c.width, ((e.clientY - r.top) / r.height) * c.height]
    const a = ultimul.current ?? p
    Object.assign(x, { lineWidth: 5, lineCap: 'round', strokeStyle: '#0a0a0a' })
    x.beginPath(); x.moveTo(...a); x.lineTo(p[0] + 0.1, p[1]); x.stroke()
    ultimul.current = p
  }
  return (
    <div>
      <div className="flex items-baseline justify-between"><span className="eticheta" id="semnatura">{eticheta}</span>{semnat && <button type="button" className="legatura text-sm" onClick={() => { const c = panza.current!; c.getContext('2d')!.clearRect(0, 0, c.width, c.height); setSemnat(false) }}>Șterge</button>}</div>
      <canvas ref={panza} aria-labelledby="semnatura" role="img" className="mt-2 h-44 w-full touch-none bg-[#faf8f4]"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); ultimul.current = null; deseneaza(e); setSemnat(true); onSchimba?.() }} onPointerMove={(e) => { if (ultimul.current) deseneaza(e) }} onPointerUp={() => { ultimul.current = null }} onPointerCancel={() => { ultimul.current = null }} />
    </div>
  )
}
