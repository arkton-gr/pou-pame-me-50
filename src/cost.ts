import { STATIONS } from './data/tolls'
import type { StationId } from './data/tolls'

export type FuelType = 'petrol' | 'diesel' | 'hybrid' | 'lpg'
export type Size = 0 | 1 | 2
export interface Choice {
  budget: number
  people: number
  /** Μέγιστος δρόμος για τη μία κατεύθυνση, σε ώρες. */
  hours: number
  trip: 1 | 2
  size: Size
  fuel: FuelType
  /** null: η εκτίμηση για το μέγεθος και το καύσιμο. */
  litres: number | null
}
export interface FuelPrices { date: string; petrol: number; diesel: number; lpg: number }
export interface Destination {
  id: string
  name: string
  km: number
  minutes: number
  route: [number, number][]
  tolls: [StationId, number, number][]
  tips: [string, string, string][]
}
export type Status = 'ok' | 'near' | 'far'
export interface Estimate { place: Destination; fuel: number; toll: number; total: number; left: number; status: Status }

export const LIMITS = { budget: [1, 9999], people: [1, 5], hours: [1, 4], litres: [3, 25] } as const
export const DEFAULT: Choice = { budget: 50, people: 2, hours: 2.5, trip: 2, size: 1, fuel: 'petrol', litres: null }

/**
 * Λίτρα/100 χλμ. για μικρό, μεσαίο, μεγάλο. Βενζίνη και diesel γύρω από τους μέσους όρους
 * πραγματικής κατανάλωσης της Ευρωπαϊκής Επιτροπής (7,9 και 6,9). Τα υπόλοιπα είναι εκτίμηση.
 */
const CONSUMPTION: Record<FuelType, readonly [number, number, number]> = {
  petrol: [6.5, 7.5, 9], diesel: [5.5, 6.5, 7.5], hybrid: [4.5, 5.5, 6.5], lpg: [8, 9.5, 11],
}
/**
 * Κάθε άτομο με τα πράγματά του (περίπου 80 κιλά) ανεβάζει την κατανάλωση γύρω στα 0,15 λίτρα:
 * οι μετρήσεις δίνουν 0,16-0,24 λίτρα ανά 100 κιλά. Οι μέσοι όροι πιο πάνω λογαριάζονται για δύο άτομα.
 * Ό,τι έβαλε ο χρήστης με το χέρι μένει όπως είναι.
 */
const PER_PERSON = 0.15
export const litresOf = (c: Choice): number =>
  c.litres ?? Math.round((CONSUMPTION[c.fuel][c.size] + (c.people - 2) * PER_PERSON) * 10 + 1e-6) / 10

/** Από πόσα ευρώ κάτω το δείχνουμε πορτοκαλί αντί για κόκκινο. */
export const NEAR = 5

const athensYear = (at: Date) => +new Intl.DateTimeFormat('en', { timeZone: 'Europe/Athens', year: 'numeric' }).format(at)

export function fee(id: StationId, at: Date): number {
  const s = STATIONS[id]
  return athensYear(at) >= 2027 ? s.y2027 ?? s.y2026 : s.y2026
}

export function estimate(place: Destination, c: Choice, prices: FuelPrices, at: Date): Estimate {
  const price = prices[c.fuel === 'hybrid' ? 'petrol' : c.fuel]
  const fuel = Math.round((place.km * c.trip * litresOf(c)) / 100 * price)
  const cents = place.tolls.reduce((sum, [id]) => sum + Math.round(fee(id, at) * 100), 0)
  const toll = Math.round((cents * c.trip) / 100)
  const total = fuel + toll
  const left = c.budget - total
  return { place, fuel, toll, total, left, status: left >= 0 ? 'ok' : left >= -NEAR ? 'near' : 'far' }
}

/** Όσα φτάνεις μέσα στις ώρες σου, από το φθηνότερο. */
export const reach = (all: readonly Destination[], c: Choice, prices: FuelPrices, at: Date): Estimate[] =>
  all.filter((d) => d.minutes <= c.hours * 60).map((d) => estimate(d, c, prices, at))
    .sort((a, b) => a.total - b.total || a.place.minutes - b.place.minutes)

/** Το επόμενο πολλαπλάσιο του 5 προς τα πάνω ή κάτω: από 47 πάει στο 50 ή στο 45. */
export function stepBudget(now: number, up: boolean): number {
  const next = up ? Math.floor(now / 5) * 5 + 5 : Math.ceil(now / 5) * 5 - 5
  return Math.min(9995, Math.max(5, next))
}
