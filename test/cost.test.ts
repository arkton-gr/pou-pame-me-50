import { expect, test } from 'vitest'
import { DEFAULT, estimate, fee, litresOf, reach, stepBudget } from '../src/cost'
import type { Choice, Destination } from '../src/cost'
import places from '../src/data/destinations.json'

const all = places as unknown as Destination[]
const prices = { date: '2026-12-23', petrol: 1.871, diesel: 1.762, lpg: 1.249 }
const now = new Date('2026-12-26T12:00:00+02:00'), next = new Date('2027-01-02T12:00:00+02:00')
const at = (id: string, c: Partial<Choice> = {}, when = now) => estimate(all.find((d) => d.id === id)!, { ...DEFAULT, ...c }, prices, when)
const oneWay = (id: string, when: Date) => +all.find((d) => d.id === id)!.tolls.reduce((s, [t]) => s + fee(t, when), 0).toFixed(2)

test('Ναύπλιο με επιστροφή: 40 βενζίνη και 15 διόδια', () =>
  expect(at('nafplio')).toMatchObject({ fuel: 40, toll: 15, total: 55, left: -5, status: 'near' }))
test('μόνο πήγαινε', () => expect(at('nafplio', { trip: 1 })).toMatchObject({ fuel: 20, toll: 8, status: 'ok' }))
test('χρώματα: φτάνουν, λίγο κάτω, πολύ κάτω', () => {
  expect(at('nafplio', { budget: 55 }).status).toBe('ok')
  expect(at('nafplio', { budget: 50 }).status).toBe('near')
  expect(at('nafplio', { budget: 49 }).status).toBe('far')
})
test('διόδια ανά διαδρομή 2026, όπως τα δημοσιεύουν', () => {
  const published = { chalkida: 3.9, korinthos: 4.6, loutraki: 4.6, nafplio: 7.55, nemea: 7.55, tripoli: 10.35, patra: 13.8, kalamata: 16.35, lamia: 15.1, 'kamena-vourla': 13, thiva: 5.7, xylokastro: 7.3, kalavryta: 10.1, nafpaktos: 29.7, sounio: 0, kiato: 5.6, isthmia: 4.6, aigio: 11.1, orchomenos: 5.7, messini: 14.1, pavliani: 15.1 }
  for (const [id, sum] of Object.entries(published)) expect([id, oneWay(id, now)]).toEqual([id, sum])
})
test('διόδια 2027: Ελευσίνα-Πάτρα 14,40 και Κόρινθος-Καλαμάτα 12,35', () => {
  expect(oneWay('patra', next)).toBe(14.4)
  expect(+(oneWay('kalamata', next) - oneWay('korinthos', next)).toFixed(2)).toBe(12.35)
})
test('οι νέες τιμές αρχίζουν τα μεσάνυχτα στην Ελλάδα', () => {
  expect(fee('AF', new Date('2026-12-31T21:59:00Z'))).toBe(3.9)
  expect(fee('AF', new Date('2026-12-31T22:01:00Z'))).toBe(4.1)
})
test('κατανάλωση: εκτίμηση ή ό,τι έβαλε ο χρήστης', () => {
  expect(litresOf(DEFAULT)).toBe(7.5)
  expect(litresOf({ ...DEFAULT, litres: 6 })).toBe(6)
  expect(at('nafplio', { fuel: 'hybrid' }).fuel).toBeLessThan(at('nafplio').fuel)
})
test('κατανάλωση: ανεβαίνει με τα άτομα, όχι όταν την έβαλε ο χρήστης', () => {
  expect([1, 2, 3, 4, 5].map((people) => litresOf({ ...DEFAULT, people }))).toEqual([7.4, 7.5, 7.7, 7.8, 8])
  expect(litresOf({ ...DEFAULT, people: 5, litres: 6 })).toBe(6)
  expect(at('kalamata', { people: 5 }).fuel).toBeGreaterThan(at('kalamata').fuel)
})
test('τουλάχιστον δύο προορισμοί για κάθε μισάωρο', () => {
  for (let h = 60; h <= 240; h += 30) expect(all.filter((d) => d.minutes <= h && (h === 60 || d.minutes > h - 30)).length).toBeGreaterThan(2)
})
test('λίστα: μέσα στις ώρες, από το φθηνότερο', () => {
  const list = reach(all, { ...DEFAULT, hours: 1.5 }, prices, now)
  expect(list.every((x) => x.place.minutes <= 90)).toBe(true)
  expect(list.map((x) => x.total)).toEqual(list.map((x) => x.total).sort((a, b) => a - b))
  expect(reach(all, { ...DEFAULT, hours: 4 }, prices, now)).toHaveLength(46)
  expect(reach(all, { ...DEFAULT, hours: 1 }, prices, now).length).toBeGreaterThan(0)
})
test('το ποσό πάει ανά πέντε', () => {
  expect([stepBudget(50, true), stepBudget(50, false), stepBudget(47, true), stepBudget(47, false)]).toEqual([55, 45, 50, 45])
  expect([stepBudget(5, false), stepBudget(3, false), stepBudget(9999, true)]).toEqual([5, 5, 9995])
})
test('κάθε προορισμός είναι πλήρης', () => {
  expect(new Set(all.map((d) => d.id)).size).toBe(all.length)
  for (const d of all) { expect(d.tips).toHaveLength(3); expect(d.route.length).toBeGreaterThan(5) }
})
