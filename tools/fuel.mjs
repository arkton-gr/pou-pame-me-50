// Διαβάζει τη μέση τιμή Αττικής από το ημερήσιο δελτίο του Παρατηρητηρίου και ενημερώνει το src/data/fuel.json.
// Αν κάτι δεν στέκει, δεν αλλάζει τίποτα και βγαίνει με σφάλμα: μένει η τελευταία σωστή τιμή.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const FILE = new URL('../src/data/fuel.json', import.meta.url)
const RANGE = { petrol: [1, 3.5], diesel: [0.9, 3.5], lpg: [0.4, 2.5] }

export const address = (iso) => `https://www.fuelprices.gr/files/deltia/IMERISIO_DELTIO_ANA_NOMO_${iso.split('-').reverse().join('_')}.pdf`

/** Κείμενο του δελτίου (pdftotext -layout) → τιμές Αττικής. */
export function parse(text) {
  const row = text.split('\n').find((l) => /ΑΤΤΙΚΗΣ/.test(l) && (l.match(/\d,\d{3}/g) ?? []).length >= 4)
  if (!row) throw new Error('Δεν βρέθηκε η γραμμή της Αττικής')
  const n = row.match(/\d,\d{3}/g).map((x) => +x.replace(',', '.'))
  // Αμόλυβδη 95, αμόλυβδη 100, diesel κίνησης, υγραέριο και, μόνο τον χειμώνα, θέρμανση.
  const winter = /θ[εέ]ρμανσης/i.test(text)
  if (/super/i.test(text) || n.length !== (winter ? 5 : 4)) throw new Error(`Άλλαξαν οι στήλες του δελτίου: ${row.trim()}`)
  const [petrol, petrol100, diesel, lpg] = n
  if (petrol >= petrol100 || lpg >= diesel) throw new Error(`Οι στήλες δεν βγάζουν νόημα: ${row.trim()}`)
  return { petrol, diesel, lpg }
}

/** Σταματά ό,τι είναι εκτός ορίων ή άλλαξε πάνω από 20% από την προηγούμενη φορά. */
export function verify(next, last) {
  for (const [k, [min, max]] of Object.entries(RANGE)) {
    if (!(next[k] >= min && next[k] <= max)) throw new Error(`Εκτός ορίων: ${k} ${next[k]}`)
    if (Math.abs(next[k] / last[k] - 1) > 0.2) throw new Error(`Ύποπτη μεταβολή: ${k} από ${last[k]} σε ${next[k]}`)
  }
  return next
}

async function main() {
  const last = JSON.parse(readFileSync(FILE, 'utf8'))
  for (let back = 0; back < 10; back++) {
    const iso = new Date(Date.now() - back * 864e5).toISOString().slice(0, 10)
    if (iso <= last.date) return console.log(`Τίποτα νεότερο από ${last.date}`)
    const res = await fetch(address(iso), { signal: AbortSignal.timeout(30_000) })
    const pdf = Buffer.from(await res.arrayBuffer())
    // Για μέρα χωρίς δελτίο το site απαντά με σελίδα, όχι με PDF.
    if (!res.ok || pdf.subarray(0, 4).toString() !== '%PDF') { console.log(`${iso}: δεν υπάρχει δελτίο`); continue }
    const text = execFileSync('pdftotext', ['-layout', '-', '-'], { input: pdf, encoding: 'utf8' })
    const next = { date: iso, ...verify(parse(text), last) }
    writeFileSync(FILE, JSON.stringify(next, null, 2) + '\n')
    return console.log('Νέες τιμές', next)
  }
  throw new Error('Κανένα δελτίο τις τελευταίες 10 μέρες')
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main()
