import { expect, it } from 'vitest'
import { poate } from './drepturi'

it('ține costurile și setările departe de vânzător', () => {
  expect(poate('vanzator', 'costuri')).toBe(false)
  expect(poate('vanzator', 'toate_ofertele')).toBe(false)
  expect(poate('manager', 'aproba_discount')).toBe(true)
  expect(poate('manager', 'setari')).toBe(false)
  expect(poate('admin', 'setari')).toBe(true)
})
