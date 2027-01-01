'use client'
export default function Eroare({ reset }: { reset: () => void }) {
  return <div className="max-w-xl"><h1>Ceva nu a mers</h1><p className="mt-4 text-stins">Datele salvate până acum sunt în siguranță. Încearcă din nou.</p><button onClick={reset} className="buton mt-8">Încearcă din nou</button></div>
}
