import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { actDepozit, actNivel, actSetari, actUtilizator } from '@/actions/catalog'
import { Alege, Bifa, Camp, Text } from '@/components/campuri'
import { Formular } from '@/components/Formular'
import { NUME_ROL, poate, ROLURI } from '@/lib/drepturi'
import { formatCurs, scrieSutimi } from '@/lib/numere'
import { scrieLoc } from '@/lib/traseu'
import { cereUtilizator } from '@/lib/sesiune'
import { listaNiveluri } from '@/servicii/clienti'
import { citesteSetari, listaUtilizatori } from '@/servicii/setari'
import { listaDepozite } from '@/servicii/stoc'

export const metadata: Metadata = { title: 'Setări' }
type D = Awaited<ReturnType<typeof listaDepozite>>
type U = Awaited<ReturnType<typeof listaUtilizatori>>[number]

const FormUtilizator = ({ x, depozite }: { x?: U; depozite: D }) => (
  <Formular actiune={actUtilizator.bind(null, x?.id ?? null)} buton={x ? 'Salvează' : 'Adaugă utilizatorul'} secundar goleste={!x}>
    <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
      <Camp eticheta="Nume" name="nume" defaultValue={x?.nume} required /><Camp eticheta="Email" name="email" type="email" defaultValue={x?.email} required />
      <Camp eticheta="Telefon, apare pe ofertă" name="telefon" defaultValue={x?.telefon} />
      <Alege eticheta="Rol" name="rol" defaultValue={x?.rol ?? 'vanzator'}>{ROLURI.map((r) => <option key={r} value={r}>{NUME_ROL[r]}</option>)}</Alege>
      <Alege eticheta="Lucrează la" name="depozitId" defaultValue={x?.depozitId ?? ''} ajutor="De aici pleacă traseul la montaj"><option value="">Neales</option>{depozite.filter((d) => d.activ || d.id === x?.depozitId).map((d) => <option key={d.id} value={d.id}>{d.nume}</option>)}</Alege>
      <Camp eticheta="Discount fără aprobare, %" name="discountMax" inputMode="decimal" defaultValue={x ? scrieSutimi(x.discountMaxBp) : '5'} />
      <Camp eticheta={x ? 'Parolă nouă' : 'Parolă'} name="parola" type="password" autoComplete="new-password" required={!x} ajutor={x ? 'Gol păstrează parola actuală' : 'Cel puțin 10 caractere'} />
      {x && <Bifa eticheta="Poate intra în aplicație" name="activ" defaultChecked={x.activ} />}
    </div>
  </Formular>
)

const FormDepozit = ({ d }: { d?: Awaited<ReturnType<typeof listaDepozite>>[number] }) => (
  <Formular actiune={actDepozit.bind(null, d?.id ?? null)} buton={d ? 'Salvează' : 'Adaugă depozitul'} secundar goleste={!d}>
    <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2"><Camp eticheta="Nume" name="nume" defaultValue={d?.nume} required /><Camp eticheta="Adresă" name="adresa" defaultValue={d?.adresa} /><Camp eticheta="Locul pe hartă" name="harta" defaultValue={d?.loc ? scrieLoc(d.loc) : ''} ajutor="Coordonate sau linkul lung din Google Maps" className="sm:col-span-2" />{d && <Bifa eticheta="Folosit" name="activ" defaultChecked={d.activ} />}</div>
  </Formular>
)

export default async function Setari() {
  const u = await cereUtilizator()
  if (!poate(u.rol, 'setari')) notFound()
  const [s, utilizatori, niveluri, depozite] = await Promise.all([citesteSetari(), listaUtilizatori(u), listaNiveluri(), listaDepozite(true)])
  return (
    <>
      <h1>Setări</h1>
      <div className="mt-12 grid gap-x-16 gap-y-16 lg:grid-cols-2">
        <section>
          <h2 className="mb-5">Firma și ofertele</h2>
          <Formular actiune={actSetari} buton="Salvează setările">
            <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
              <Camp eticheta="Firma" name="firma" defaultValue={s.firma} required className="sm:col-span-2" />
              <Camp eticheta="Cod fiscal" name="cif" defaultValue={s.cif} /><Camp eticheta="Registrul Comerțului" name="regCom" defaultValue={s.regCom} />
              <Camp eticheta="Adresă" name="adresa" defaultValue={s.adresa} className="sm:col-span-2" />
              <Camp eticheta="Telefon" name="telefon" defaultValue={s.telefon} /><Camp eticheta="Email" name="email" type="email" defaultValue={s.email} />
              <Camp eticheta="Banca" name="banca" defaultValue={s.banca} /><Camp eticheta="IBAN" name="iban" defaultValue={s.iban} />
              <Camp eticheta="Cota de TVA, %" name="cotaTva" inputMode="decimal" defaultValue={scrieSutimi(s.cotaTvaBp)} ajutor="Pentru ofertele noi" />
              <Camp eticheta="Lei pentru un euro" name="curs" inputMode="decimal" defaultValue={formatCurs(s.curs)} ajutor="Se blochează pe fiecare ofertă" />
              <Camp eticheta="Zile de valabilitate" name="valabilitate" inputMode="numeric" defaultValue={s.valabilitateZile} /><Camp eticheta="Avans cerut, %" name="avans" inputMode="decimal" defaultValue={scrieSutimi(s.avansBp)} ajutor="Pentru lucrările noi" />
              <Text eticheta="Note pe ofertele noi" name="note" rows={5} defaultValue={s.note} className="sm:col-span-2" />
            </div>
          </Formular>
        </section>
        <div className="grid content-start gap-16">
          <section><h2>Utilizatori</h2>
            <div className="mt-4 border-t">
              {utilizatori.map((x) => <details key={x.id} className="border-b"><summary className="flex justify-between gap-6 py-4 hover:bg-panou"><span className="font-medium">{x.nume}</span><span className="text-stins">{x.activ ? NUME_ROL[x.rol] : 'oprit'}</span></summary><div className="pt-2 pb-8"><FormUtilizator x={x} depozite={depozite} /></div></details>)}
              <details className="border-b"><summary className="py-4"><span className="legatura">Adaugă un utilizator</span></summary><div className="pt-2 pb-8"><FormUtilizator depozite={depozite} /></div></details>
            </div>
          </section>
          <section><h2>Depozite</h2>
            <div className="mt-4 border-t">
              {depozite.map((d) => <details key={d.id} className="border-b"><summary className="flex justify-between gap-6 py-4 hover:bg-panou"><span className="font-medium">{d.nume}</span><span className="text-stins">{d.activ ? d.adresa : 'închis'}</span></summary><div className="pt-2 pb-8"><FormDepozit d={d} /></div></details>)}
              <details className="border-b"><summary className="py-4"><span className="legatura">Adaugă un depozit</span></summary><div className="pt-2 pb-8"><FormDepozit /></div></details>
            </div>
          </section>
          <section><h2>Niveluri de preț</h2>
            <ul className="mt-4 border-t">{niveluri.map((n) => <li key={n.id} className="flex justify-between border-b py-3.5"><span>{n.nume}</span>{n.implicit && <span className="text-stins">implicit</span>}</li>)}</ul>
            <Formular actiune={actNivel} buton="Adaugă nivelul" secundar goleste className="mt-6"><Camp eticheta="Nivel nou" name="nume" required /></Formular>
          </section>
        </div>
      </div>
    </>
  )
}
