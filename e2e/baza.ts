/** Golește baza folosită doar de testele din browser. */
import postgres from 'postgres'

const url = process.env.DATABASE_URL!
if (!/_e2e$/.test(new URL(url).pathname)) throw new Error('Testele din browser golesc baza, deci numele ei trebuie să se termine în _e2e.')
const sql = postgres(url, { onnotice: () => {} })
await sql`drop schema if exists public cascade`
await sql`drop schema if exists drizzle cascade`
await sql`create schema public`
await sql.end()
