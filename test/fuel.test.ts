import { expect, test } from 'vitest'
// @ts-expect-error σκέτη JavaScript
import { address, parse, verify } from '../tools/fuel.mjs'

const winter = `  ΝΟΜΟΣ   Αμόλυβδη 95 οκτ.  Αμόλυβδη 100 οκτ.  Diesel Κίνησης  Υγραέριο κίνησης (Autogas)  Diesel Θέρμανσης Κατ΄οίκον
  ΝΟΜΟΣ ΑΤΤΙΚΗΣ    2,086   2,362   2,112   1,213   1,536
  ΝΟΜΟΣ ΑΡΓΟΛΙΔΟΣ  2,118   2,385   2,132   1,231   1,544`
const summer = `  ΝΟΜΟΣ   Αμόλυβδη 95  Αμόλυβδη 100  Diesel Κίνησης  Υγραέριο
  ΝΟΜΟΣ ΑΤΤΙΚΗΣ    1,742   1,950   1,540   0,880`

test('διαβάζει την Αττική χειμώνα και καλοκαίρι', () => {
  expect(parse(winter)).toEqual({ petrol: 2.086, diesel: 2.112, lpg: 1.213 })
  expect(parse(summer)).toEqual({ petrol: 1.742, diesel: 1.54, lpg: 0.88 })
})
test('σταματά αν αλλάξουν οι στήλες ή λείπει η Αττική', () => {
  expect(() => parse(winter.replace('Αμόλυβδη 95 οκτ.', 'Super'))).toThrow()
  expect(() => parse(winter.replace('   1,536', ''))).toThrow('στήλες')
  expect(() => parse('<html>')).toThrow('Αττικής')
})
test('σταματά σε ύποπτη μεταβολή', () => {
  const last = { petrol: 1.871, diesel: 1.762, lpg: 1.249 }
  expect(verify({ petrol: 1.9, diesel: 1.7, lpg: 1.2 }, last)).toBeTruthy()
  expect(() => verify({ petrol: 2.5, diesel: 1.7, lpg: 1.2 }, last)).toThrow('μεταβολή')
  expect(() => verify({ petrol: NaN, diesel: 1.7, lpg: 1.2 }, last)).toThrow('ορίων')
})
test('διεύθυνση δελτίου', () => expect(address('2026-11-03')).toContain('ANA_NOMO_03_11_2026.pdf'))
