import type { Metadata } from 'next'
import { and, eq, ne } from 'drizzle-orm'
import { redirect } from 'next/navigation'
import { intra } from '@/actions/cont'
import { Camp } from '@/components/campuri'
import { Formular } from '@/components/Formular'
import { Sigla } from '@/components/Sigla'
import { db, produse } from '@/db'
import { inapoiSigur, utilizatorCurent } from '@/lib/sesiune'

export const metadata: Metadata = { title: 'Intră în cont' }

export default async function Intra({ searchParams }: { searchParams: Promise<{ la?: string }> }) {
  const la = inapoiSigur((await searchParams).la)
  if (await utilizatorCurent()) redirect(la)
  const pietre = await db.select({ nume: produse.nume, imagine: produse.imagine }).from(produse).where(and(eq(produse.fel, 'material'), ne(produse.imagine, '')))
  const piatra = pietre[Math.floor(Date.now() / 86_400_000) % (pietre.length || 1)]
  return (
    <main className="grid min-h-dvh md:grid-cols-[minmax(22rem,30rem)_1fr]">
      <div className="flex flex-col px-[clamp(1rem,3.4vw,3rem)] pb-16">
        <div className="flex h-16 items-center"><Sigla className="h-[1.35rem]" /></div>
        <div className="my-auto">
          <h1>Intră în cont</h1>
          <Formular actiune={intra} buton="Intră" confirmare="" asteapta="Se verifică…" className="mt-10">
            <input type="hidden" name="la" value={la} />
            <div className="grid gap-5">
              <Camp eticheta="Email" name="email" type="email" autoComplete="username" required autoFocus />
              <Camp eticheta="Parolă" name="parola" type="password" autoComplete="current-password" required />
            </div>
          </Formular>
        </div>
      </div>
      {piatra && (
        <figure className="relative hidden bg-cover bg-center md:block" style={{ backgroundImage: `url(${piatra.imagine})` }}>
          <figcaption className="absolute bottom-0 left-0 bg-fond px-4 py-2 text-[0.95rem]">{piatra.nume}</figcaption>
        </figure>
      )}
    </main>
  )
}
