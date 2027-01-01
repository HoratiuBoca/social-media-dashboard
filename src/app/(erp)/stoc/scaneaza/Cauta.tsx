'use client'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Problema } from '@/components/Formular'
import { Scaner } from '@/components/Scaner'
import { codDinText } from '@/lib/stoc'

export function Cauta() {
  const router = useRouter()
  const [eroare, setEroare] = useState('')
  const cauta = (text: string) => {
    const cod = codDinText(text)
    if (cod) router.push(`/stoc/${cod}`)
    else setEroare('Codul nu este pe o etichetă de-a noastră. Ale noastre arată așa: P-0001.')
  }
  return <><Scaner onCod={cauta} buton="Deschide" /><p role="status" className="mt-4">{eroare && <Problema>{eroare}</Problema>}</p></>
}
