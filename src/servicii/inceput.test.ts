import { beforeEach, expect, test } from 'vitest'
import { db, sql, utilizatori } from '@/db'
import { autentifica } from './autentificare'
import { primulAdministrator } from './inceput'
import { bazaDeProba } from './proba'

beforeEach(async () => { await bazaDeProba(); await sql`truncate utilizatori, setari, niveluri restart identity cascade` })

test('primul administrator se creează o singură dată și poate intra', async () => {
  expect(await primulAdministrator('', '')).toBe('lipsesc_datele')
  expect(await primulAdministrator(' Sef@Exemplu.ro ', 'parola-lunga-1')).toBe('creat')
  expect(await primulAdministrator('alt@exemplu.ro', 'alta-parola-1')).toBe('exista')
  expect((await db.select().from(utilizatori)).map((u) => [u.email, u.rol])).toEqual([['sef@exemplu.ro', 'admin']])
  expect(await autentifica('sef@exemplu.ro', 'parola-lunga-1')).toBeTruthy()
})
test('o parolă scurtă este refuzată', async () => {
  await expect(primulAdministrator('sef@exemplu.ro', 'scurta')).rejects.toThrow('10 caractere')
})
