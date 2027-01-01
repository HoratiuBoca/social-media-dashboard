import type { Metadata } from 'next'
import Link from 'next/link'
import { cerePagina } from '@/lib/sesiune'
import { comandaNoua, listaFurnizori } from '@/servicii/achizitii'
import { pietreCatalog } from '@/servicii/catalog'
import { listaDepozite } from '@/servicii/stoc'
import { EditorComanda } from '../EditorComanda'

export const metadata: Metadata = { title: 'Comandă nouă' }
export default async function Noua() {
  const u = await cerePagina('achizitii')
  const [{ curs }, furnizori, depozite, pietre] = await Promise.all([comandaNoua(u), listaFurnizori(), listaDepozite(), pietreCatalog()])
  return <><h1 className="mb-12">Comandă nouă</h1>{furnizori.length ? <EditorComanda id={null} furnizori={furnizori.map(({ id, nume, moneda }) => ({ id, nume, moneda }))} depozite={depozite} pietre={pietre} curs={curs} /> : <p className="text-lg">Ca să faci o comandă, <Link href="/achizitii/furnizori/nou" className="legatura">adaugă întâi furnizorul</Link>.</p>}</>
}
