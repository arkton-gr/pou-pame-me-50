export const euro = (n: number): string => `${n}\u00a0€`
export const money = (n: number): string => `${Number.isInteger(n) ? n : n.toFixed(2).replace('.', ',')}\u00a0€`
export const cents = (n: number): string => `${n.toFixed(2).replace('.', ',')}\u00a0€`
export const decimal = (n: number): string => n.toFixed(1).replace('.', ',')
export const hoursText = (h: number): string => (h === 1 ? '1 ώρα' : `${Math.floor(h)}${h % 1 ? '½' : ''} ώρες`)
export function duration(minutes: number): string {
  const h = Math.floor(minutes / 60), m = minutes % 60
  if (!h) return `${m} λεπτά`
  return m ? `${h} ώρ. ${m} λ.` : h === 1 ? '1 ώρα' : `${h} ώρες`
}
export const dayText = (iso: string): string => iso.split('-').map(Number).reverse().join('/')
