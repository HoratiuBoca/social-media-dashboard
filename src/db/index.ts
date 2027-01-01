import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import * as schema from './schema'

const url = process.env.DATABASE_URL
if (!url) throw new Error('Lipsește DATABASE_URL.')

const global = globalThis as { __sql?: ReturnType<typeof postgres> }
export const sql = (global.__sql ??= postgres(url, { max: 10 }))
export const db = drizzle(sql, { schema })
export type Db = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0]
export * from './schema'
