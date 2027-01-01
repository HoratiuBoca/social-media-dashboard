'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { iesi, schimbaTema } from '@/actions/cont'
import { Sigla } from './Sigla'

export function Antet({ nume, pagini, cont }: { nume: string; pagini: readonly (readonly [string, string])[]; cont: readonly (readonly [string, string])[] }) {
  const cale = usePathname()
  const meniu = useRef<HTMLDialogElement>(null)
  const alMeu = useRef<HTMLDetailsElement>(null)
  const [, actualizeaza] = useState(0)
  useEffect(() => { meniu.current?.close(); alMeu.current?.removeAttribute('open') }, [cale])
  useEffect(() => {
    const inchide = (e: Event) => { if (!(e instanceof KeyboardEvent ? e.key !== 'Escape' : alMeu.current?.contains(e.target as Node))) alMeu.current?.removeAttribute('open') }
    addEventListener('pointerdown', inchide)
    addEventListener('keydown', inchide)
    return () => { removeEventListener('pointerdown', inchide); removeEventListener('keydown', inchide) }
  }, [])
  const activ = (h: string) => (h === '/' || h === '/setari' ? cale === h : cale.startsWith(h))
  const tema = () => {
    const noua = document.documentElement.dataset.tema === 'luminos' ? 'inchis' : 'luminos'
    document.documentElement.dataset.tema = noua
    void schimbaTema(noua)
    actualizeaza((n) => n + 1)
  }
  return (
    <header className="sticky top-0 z-20 border-b bg-fond">
      <div className="flex h-16 items-center gap-8 min-[90rem]:gap-10 px-[clamp(1rem,3.4vw,3rem)]">
        <Link href="/" aria-label="Marmorex ERP, pagina de azi"><Sigla className="h-[1.35rem]" /></Link>
        <nav aria-label="Principal" className="hidden h-full gap-6 xl:flex min-[90rem]:gap-7">
          {pagini.map(([h, n]) => (
            <Link key={h} href={h} aria-current={activ(h) ? 'page' : undefined}
              className="flex items-center border-b-2 border-transparent pt-0.5 text-stins hover:text-text aria-[current=page]:border-rosu aria-[current=page]:text-text">{n}</Link>
          ))}
        </nav>
        <details ref={alMeu} className="group relative ml-auto hidden h-full xl:block">
          <summary className="flex h-full items-center gap-2.5">{nume}<span aria-hidden className="size-1.5 rotate-45 border-r border-b border-current transition-transform group-open:rotate-225" /></summary>
          <div className="absolute top-full right-0 grid min-w-52 border border-linie-tare bg-fond [&>*]:border-b [&>*:last-child]:border-0">
            {cont.map(([h, n]) => <Link key={h} href={h} className="px-4 py-3 hover:bg-panou">{n}</Link>)}
            <button onClick={tema} className="px-4 py-3 text-left hover:bg-panou">Schimbă tema</button>
            <form action={iesi}><button className="w-full px-4 py-3 text-left hover:bg-panou">Ieși</button></form>
          </div>
        </details>
        <button onClick={() => meniu.current?.showModal()} className="ml-auto flex h-11 items-center gap-3 xl:hidden">
          <span aria-hidden className="block w-6 border-y border-current py-[2.5px]" />Meniu
        </button>
      </div>
      <dialog ref={meniu} className="m-0 h-dvh max-h-none w-full max-w-none bg-fond overflow-y-auto px-4 pb-8 open:flex open:flex-col">
        <button onClick={() => meniu.current?.close()} className="ml-auto flex h-16 items-center">Închide</button>
        <nav aria-label="Meniu" className="border-t">
          {[...pagini, ...cont].map(([h, n]) => <Link key={h} href={h} aria-current={activ(h) ? 'page' : undefined} className="block border-b py-3 text-2xl font-medium aria-[current=page]:border-rosu">{n}</Link>)}
        </nav>
        <div className="mt-auto flex items-center justify-between pt-8">
          <span className="text-stins">{nume}</span>
          <div className="flex gap-6"><button onClick={tema}>Schimbă tema</button><form action={iesi}><button>Ieși</button></form></div>
        </div>
      </dialog>
    </header>
  )
}
