import { describe, expect, it } from 'vitest'
import { distanta, linkTraseu, locDinText, ordineTraseu, type Oprire } from './traseu'

const o = (id: string, lat: number | null, lng = 22, ora = ''): Oprire => ({ id, loc: lat === null ? null : { lat, lng }, adresa: `Adresa ${id}`, ora })
const start = { lat: 47, lng: 22 }
const ids = (l: Oprire[]) => l.map((x) => x.id).join('')

describe('locul lipit din hartă', () => {
  it('coordonate și linkuri', () => {
    const loc = { lat: 47.0465, lng: 21.9189 }
    for (const t of ['47.0465, 21.9189', '47.0465 21.9189', '47,0465 21,9189', 'https://www.google.com/maps/@47.0465,21.9189,17z', 'https://maps.google.com/?q=47.0465,21.9189', 'https://www.google.com/maps/place/X/@47.1,21.8,17z/data=!3d47.0465!4d21.9189']) expect(locDinText(t), t).toEqual(loc)
  })
  it('refuză ce nu este un loc', () => {
    for (const t of ['', 'Str. Livezii 12', 'https://maps.app.goo.gl/abc', '91.0000, 200.0000', '47, 21']) expect(locDinText(t), t).toBeNull()
  })
})

describe('ordinea opririlor', () => {
  it('scurtează drumul dus-întors', () => {
    expect(ids(ordineTraseu(start, [o('c', 47.3), o('a', 47.1), o('b', 47.2)]))).toMatch(/^(abc|cba)$/)
    const colturi = [o('a', 47, 23), o('c', 48, 22), o('b', 48, 23)]
    expect(ids(ordineTraseu(start, colturi))).toMatch(/^(abc|cba)$/)
  })
  it('respectă orele fixe și pune la coadă ce nu are loc', () => {
    const r = ordineTraseu(start, [o('z', null), o('b', 47.1, 22, '14:00'), o('a', 47.3, 22, '09:00'), o('x', 47.29)])
    expect(ids(r.filter((x) => x.ora))).toBe('ab')
    expect(r.at(-1)!.id).toBe('z')
    expect(r).toHaveLength(4)
  })
  it('merge și fără punct de plecare sau fără opriri', () => {
    expect(ordineTraseu(null, [])).toEqual([])
    expect(ids(ordineTraseu(null, [o('a', 47.1)]))).toBe('a')
    expect(distanta(start, start)).toBe(0)
  })
  it('linkul are plecarea, opririle și destinația', () => {
    const u = new URL(linkTraseu(start, [o('a', 47.1), o('b', null)])!)
    expect([u.searchParams.get('origin'), u.searchParams.get('waypoints'), u.searchParams.get('destination')]).toEqual(['47,22', '47.1,22', 'Adresa b'])
    expect(linkTraseu(start, [])).toBeNull()
  })
})
