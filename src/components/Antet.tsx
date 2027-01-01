'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { iesi, schimbaTema } from '@/actions/cont'
import { Sigla } from './Sigla'

const PAGINI = [['/', 'Azi'], ['/cereri', 'Cereri'], ['/oferte', 'Oferte'], ['/clienti', 'Clienți'], ['/catalog', 'Catalog'], ['/setari', 'Setări']] as const

export function Antet({ nume, setari }: { nume: string; setari: boolean }) {
  const cale = usePathname()
  const meniu = useRef<HTMLDialogElement>(null)
  const [, actualizeaza] = useState(0)
  useEffect(() => meniu.current?.close(), [cale])
  const activ = (h: string) => (h === '/' ? cale === '/' : cale.startsWith(h))
  const tema = () => {
    const noua = document.documentElement.dataset.tema === 'luminos' ? 'inchis' : 'luminos'
    document.documentElement.dataset.tema = noua
    void schimbaTema(noua)
    actualizeaza((n) => n + 1)
  }
  const pagini = PAGINI.filter(([h]) => h !== '/setari' || setari)
  return (
    <header className="sticky top-0 z-20 border-b bg-fond">
      <div className="flex h-16 items-center gap-10 px-[clamp(1rem,3.4vw,3rem)]">
        <Link href="/" aria-label="Marmorex ERP, pagina de azi"><Sigla className="h-[1.35rem]" /></Link>
        <nav aria-label="Principal" className="hidden h-full gap-7 md:flex">
          {pagini.map(([h, n]) => (
            <Link key={h} href={h} aria-current={activ(h) ? 'page' : undefined}
              className="flex items-center border-b-2 border-transparent pt-0.5 text-stins hover:text-text aria-[current=page]:border-rosu aria-[current=page]:text-text">{n}</Link>
          ))}
        </nav>
        <div className="ml-auto hidden items-center gap-5 text-[0.95rem] md:flex">
          <button onClick={tema} className="text-stins hover:text-text">Schimbă tema</button>
          <span>{nume}</span>
          <form action={iesi}><button className="text-stins hover:text-text">Ieși</button></form>
        </div>
        <button onClick={() => meniu.current?.showModal()} className="ml-auto flex h-11 items-center gap-3 md:hidden">
          <span aria-hidden className="block w-6 border-y border-current py-[2.5px]" />Meniu
        </button>
      </div>
      <dialog ref={meniu} className="m-0 h-dvh max-h-none w-full max-w-none bg-fond px-4 pb-8 open:flex open:flex-col">
        <button onClick={() => meniu.current?.close()} className="ml-auto flex h-16 items-center">Închide</button>
        <nav aria-label="Meniu" className="border-t">
          {pagini.map(([h, n]) => <Link key={h} href={h} aria-current={activ(h) ? 'page' : undefined} className="block border-b py-3.5 text-2xl font-medium aria-[current=page]:border-rosu">{n}</Link>)}
        </nav>
        <div className="mt-auto flex items-center justify-between pt-8">
          <span className="text-stins">{nume}</span>
          <div className="flex gap-6"><button onClick={tema}>Schimbă tema</button><form action={iesi}><button>Ieși</button></form></div>
        </div>
      </dialog>
    </header>
  )
}
