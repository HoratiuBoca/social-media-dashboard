import type { Metadata } from 'next'
import { cerePagina } from '@/lib/sesiune'
import { FormFurnizor } from '../FormFurnizor'

export const metadata: Metadata = { title: 'Furnizor nou' }
export default async function Nou() {
  await cerePagina('achizitii')
  return <div className="max-w-3xl"><h1 className="mb-10">Furnizor nou</h1><FormFurnizor /></div>
}
