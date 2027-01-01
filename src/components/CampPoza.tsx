'use client'
import { useState } from 'react'

export function CampPoza({ name, eticheta, ajutor }: { name: string; eticheta: string; ajutor: string }) {
  const [fisier, setFisier] = useState('')
  return (
    <div><span className="eticheta">{eticheta}</span>
      <label className="mt-1.5 flex items-center gap-3 focus-within:outline-2 focus-within:outline-offset-2"><input type="file" name={name} accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => setFisier(e.target.files?.[0]?.name ?? '')} /><span className="buton buton-mic" role="presentation">Alege poza</span><span className="truncate text-sm text-stins">{fisier || ajutor}</span></label>
    </div>
  )
}
