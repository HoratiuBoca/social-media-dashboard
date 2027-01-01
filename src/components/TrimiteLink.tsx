import { numarWhatsApp } from '@/lib/adresa'
import { LinkClient } from './Copiaza'

/** Linkul, plus WhatsApp și email cu mesajul deja scris. Îl trimite omul, nu aplicația. */
export function TrimiteLink({ url, mesaj, subiect, telefon, email, secundar, eticheta }: { url: string; mesaj: string; subiect: string; telefon: string; email: string; secundar?: boolean; eticheta?: string }) {
  const wa = numarWhatsApp(telefon)
  return (
    <div className="grid gap-3"><LinkClient url={url} secundar={secundar} eticheta={eticheta} />
      <div className="grid grid-cols-2 gap-3 empty:hidden [&>a:only-child]:col-span-2">{wa && <a className="buton" target="_blank" rel="noreferrer" href={`https://wa.me/${wa}?text=${encodeURIComponent(mesaj)}`}>WhatsApp</a>}
        {email && <a className="buton" href={`mailto:${email}?subject=${encodeURIComponent(subiect)}&body=${encodeURIComponent(mesaj)}`}>Email</a>}</div>
    </div>
  )
}
