import { randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const scrypt = promisify(scryptCb) as (p: string, s: Buffer, n: number) => Promise<Buffer>

export async function ascundeParola(parola: string): Promise<string> {
  const sare = randomBytes(16)
  return `${sare.toString('hex')}:${(await scrypt(parola.normalize('NFKC'), sare, 64)).toString('hex')}`
}
export async function verificaParola(parola: string, ascunsa: string): Promise<boolean> {
  const [sare = '', amprenta = ''] = ascunsa.split(':')
  const asteptat = Buffer.from(amprenta, 'hex')
  const real = await scrypt(parola.normalize('NFKC'), Buffer.from(sare, 'hex'), 64)
  return asteptat.length === real.length && timingSafeEqual(asteptat, real)
}
