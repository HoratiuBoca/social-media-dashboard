import { migrate } from 'drizzle-orm/postgres-js/migrator'
import { primulAdministrator } from '@/servicii/inceput'
import { db, sql } from './index'

await migrate(db, { migrationsFolder: './drizzle' })
console.log('Baza de date e la zi.')
const r = await primulAdministrator(process.env.ADMIN_EMAIL, process.env.ADMIN_PAROLA)
if (r === 'creat') console.log('Am creat primul administrator. Schimbă parola din Setări și șterge ADMIN_PAROLA.')
if (r === 'lipsesc_datele') console.log('Baza nu are utilizatori. Pune ADMIN_EMAIL și ADMIN_PAROLA și rulează din nou.')
await sql.end()
