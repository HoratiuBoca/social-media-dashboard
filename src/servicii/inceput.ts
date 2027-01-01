import { db, niveluri, setari, utilizatori } from '@/db'
import { ascundeParola } from '@/lib/parola'

/** Pe o bază goală pune setările, nivelul de preț implicit și primul administrator. Altfel nu schimbă nimic. */
export async function primulAdministrator(email = '', parola = ''): Promise<'creat' | 'exista' | 'lipsesc_datele'> {
  const ascunsa = email.trim() && parola ? await ascundeParola(parola) : ''
  return db.transaction(async (tx) => {
    if ((await tx.select({ id: utilizatori.id }).from(utilizatori).limit(1)).length) return 'exista'
    if (!ascunsa) return 'lipsesc_datele'
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) throw new Error('ADMIN_EMAIL nu este o adresă de email.')
    if (parola.length < 10) throw new Error('ADMIN_PAROLA trebuie să aibă cel puțin 10 caractere.')
    await tx.insert(setari).values({ id: 1, firma: 'Firma mea', cotaTvaBp: 2100, curs: 50_000, valabilitateZile: 7 }).onConflictDoNothing()
    if (!(await tx.select({ id: niveluri.id }).from(niveluri).limit(1)).length) await tx.insert(niveluri).values({ nume: 'Standard', implicit: true })
    await tx.insert(utilizatori).values({ nume: 'Administrator', email: email.trim().toLowerCase(), rol: 'admin', parola: ascunsa, discountMaxBp: 10_000 })
    return 'creat'
  })
}
