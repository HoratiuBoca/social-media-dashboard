'use client'
import { useState } from 'react'

export function LinkClient({ cheie, baza }: { cheie: string; baza: string }) {
  const [copiat, setCopiat] = useState(false)
  const url = `${baza}/o/${cheie}`
  return (
    <div><label className="block"><span className="eticheta">Linkul clientului</span><input readOnly className="camp" value={url} onFocus={(e) => e.currentTarget.select()} /></label>
      <button type="button" className="buton buton-rosu mt-4 w-full" onClick={async () => { try { await navigator.clipboard.writeText(url); setCopiat(true); setTimeout(() => setCopiat(false), 2500) } catch { setCopiat(false) } }}><span role="status">{copiat ? 'Link copiat' : 'Copiază linkul'}</span></button></div>
  )
}
