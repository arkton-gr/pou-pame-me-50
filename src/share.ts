import { DEFAULT, LIMITS } from './cost'
import type { Choice, FuelType, Size } from './cost'

/** Όλα χωράνε στον σύνδεσμο μετά το #, που δεν στέλνεται ποτέ σε server. */
export type View = 'home' | 'list' | { place: string }
const FUELS: readonly FuelType[] = ['petrol', 'diesel', 'hybrid', 'lpg']
const PREFIX = 'v1='

export const encode = (c: Choice, view: View): string =>
  PREFIX + [c.budget, c.people, c.hours, c.trip, c.size, FUELS.indexOf(c.fuel), c.litres ?? '', typeof view === 'string' ? view : view.place].join('_')

/** null αν ο σύνδεσμος δεν είναι δικός μας ή έχει χαλάσει. */
export function decode(hash: string, known: (id: string) => boolean): { choice: Choice; view: View } | null {
  const text = hash.replace(/^#/, '')
  if (!text.startsWith(PREFIX)) return null
  const parts = text.slice(PREFIX.length).split('_')
  if (parts.length !== 8) return null
  const choice = toChoice(parts.slice(0, 7).map((p, i) => (i === 6 && p === '' ? null : /^\d{1,4}(\.\d)?$/.test(p) ? +p : NaN)))
  const where = parts[7]
  if (!choice || !(where === 'home' || where === 'list' || known(where))) return null
  return { choice, view: where === 'home' || where === 'list' ? where : { place: where } }
}

function toChoice([budget, people, hours, trip, size, fuel, litres]: (number | null)[]): Choice | null {
  const within = (n: number | null, [min, max]: readonly [number, number], step: number): n is number => n !== null && n >= min && n <= max && Number.isInteger(n / step)
  if (!within(budget, LIMITS.budget, 1) || !within(people, LIMITS.people, 1) || !within(hours, LIMITS.hours, 0.5)) return null
  if (!(trip === 1 || trip === 2) || !within(size, [0, 2], 1) || !within(fuel, [0, 3], 1)) return null
  if (litres !== null && !within(litres, LIMITS.litres, 0.5)) return null
  return { budget, people, hours, trip, size: size as Size, fuel: FUELS[fuel], litres }
}

const KEY = 'pou-pame'
export function remember(c: Choice): void {
  try { localStorage.setItem(KEY, encode(c, 'home')) } catch { /* ιδιωτική περιήγηση */ }
}
export function recall(): Choice {
  try { return decode(localStorage.getItem(KEY) ?? '', () => false)?.choice ?? { ...DEFAULT } } catch { return { ...DEFAULT } }
}
