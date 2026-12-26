import { expect, test } from 'vitest'
import { DEFAULT } from '../src/cost'
import { decode, encode } from '../src/share'

const known = (id: string) => id === 'nafplio'
test('πάει και γυρίζει ίδιο', () => {
  for (const view of ['home', 'list', { place: 'nafplio' }] as const) {
    const choice = { ...DEFAULT, budget: 47, hours: 3.5, fuel: 'lpg' as const, litres: 9.5 }
    expect(decode('#' + encode(choice, view), known)).toEqual({ choice, view })
  }
  expect(decode('#' + encode(DEFAULT, 'list'), known)?.choice).toEqual(DEFAULT)
})
test('χαλασμένοι σύνδεσμοι δεν περνάνε', () => {
  for (const bad of ['', '#', '#v1=', '#v1=50_2', '#v1=0_2_2_2_1_0__list', '#v1=50_9_2_2_1_0__list', '#v1=50_2_2.3_2_1_0__list', '#v1=50_2_2_3_1_0__list', '#v1=50_2_2_2_1_7__list', '#v1=50_2_2_2_1_0_99_list', '#v1=50_2_2_2_1_0__<b>', '#v1=-5_2_2_2_1_0__list', '#v1=_2_2_2_1_0__list'])
    expect([bad, decode(bad, known)]).toEqual([bad, null])
})
