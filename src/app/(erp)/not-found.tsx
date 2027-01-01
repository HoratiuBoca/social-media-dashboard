import Link from 'next/link'

export default function Negasit() {
  return <div className="max-w-xl"><h1>Nu am găsit pagina</h1><p className="mt-4 text-stins">Poate a fost ștearsă sau nu ai acces la ea.</p><Link href="/" className="buton mt-8">Înapoi la pagina de azi</Link></div>
}
