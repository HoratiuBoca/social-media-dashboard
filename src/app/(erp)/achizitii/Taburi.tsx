import Link from 'next/link'

export const Taburi = ({ activ }: { activ: 'comenzi' | 'furnizori' }) => (
  <nav aria-label="Achiziții" className="mt-10 flex gap-7 border-b">
    {([['comenzi', '/achizitii', 'Comenzi'], ['furnizori', '/achizitii/furnizori', 'Furnizori']] as const).map(([k, h, n]) => <Link key={k} href={h} aria-current={activ === k ? 'page' : undefined} className="-mb-px border-b-2 border-transparent pb-3 text-stins hover:text-text aria-[current=page]:border-rosu aria-[current=page]:text-text">{n}</Link>)}
  </nav>
)
