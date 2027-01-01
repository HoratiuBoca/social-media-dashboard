'use client'
import { useState } from 'react'

export function LinkClient({ url, eticheta = 'Linkul clientului', secundar }: { url: string; eticheta?: string; secundar?: boolean }) {
  const [copiat, setCopiat] = useState(false)
  return (
    <div><label className="block"><span className="eticheta">{eticheta}</span><input readOnly className="camp" value={url} onFocus={(e) => e.currentTarget.select()} /></label>
      <button type="button" className={`buton mt-4 w-full ${secundar ? '' : 'buton-rosu'}`} onClick={async () => { try { await navigator.clipboard.writeText(url); setCopiat(true); setTimeout(() => setCopiat(false), 2500) } catch { setCopiat(false) } }}><span role="status">{copiat ? 'Link copiat' : 'Copiază linkul'}</span></button></div>
  )
}
