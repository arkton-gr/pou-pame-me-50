import '@fontsource-variable/commissioner'
import './style.css'
import hero from './hero.webp'
import { LIMITS, estimate, litresOf, reach, stepBudget } from './cost'
import type { Choice, Destination, Estimate, FuelPrices } from './cost'
import { count } from './count'
import places from './data/destinations.json'
import prices from './data/fuel.json'
import { dayText, decimal, duration, euro, hoursText, money } from './format'
import { icon } from './icons'
import { COLOR, detail, overview } from './map'
import { decode, encode, recall, remember } from './share'
import type { View } from './share'

const ALL = places as unknown as Destination[]
const PRICES: FuelPrices = prices
const ORIGIN = ALL[0].route[0]
const FUEL_NAME = { petrol: 'Βενζίνη', diesel: 'Diesel', hybrid: 'Βενζίνη', lpg: 'Υγραέριο' } as const
const CC = ['έως 1.200 κ.ε.', 'έως 1.600 κ.ε.', 'πάνω από 1.600 κ.ε.'] as const
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T

const find = (id: string) => ALL.find((d) => d.id === id)
const link = decode(location.hash, (id) => !!find(id))
let choice: Choice = link?.choice ?? recall()
let view: View = link?.view ?? 'home'
let listScroll = 0

document.documentElement.style.setProperty('--hero', `url("${hero}")`)

function go(next: View): void {
  if (view === 'list') listScroll = scrollTop()
  view = next
  history.pushState(null, '', '#' + encode(choice, view))
  render()
  if (view === 'list') scrollTop(listScroll)
  else scrollTop(0)
}
/** Στον υπολογιστή κυλάει η δεξιά στήλη, στο κινητό όλη η σελίδα. */
function scrollTop(to?: number): number {
  const el = matchMedia('(min-width: 900px)').matches ? $('panel') : document.scrollingElement!
  if (to !== undefined) el.scrollTop = to
  return el.scrollTop
}
function change(part: Partial<Choice>): void {
  choice = { ...choice, ...part }
  remember(choice)
  history.replaceState(null, '', '#' + encode(choice, view))
  render()
}

function render(): void {
  const home = view === 'home'
  $('home').hidden = !home
  $('result').hidden = home
  document.querySelectorAll<HTMLElement>('[data-set]').forEach((b) => {
    const [key, value] = b.dataset.set!.split(':')
    b.setAttribute('aria-pressed', String(String(choice[key as keyof Choice]) === value))
  })
  if (home) renderHome()
  else renderResult()
}

function renderHome(): void {
  const budget = $<HTMLInputElement>('budget')
  if (document.activeElement !== budget) budget.value = String(choice.budget)
  $('hours').textContent = hoursText(choice.hours)
  $('litres').textContent = decimal(litresOf(choice))
  $('cc').textContent = `(${CC[choice.size]})`
}

const left = (x: Estimate) => (x.left < 0 ? `λείπουν ${euro(-x.left)}` : `μένουν ${euro(x.left)}`)
const SOURCES = `<p class="sources">Τιμές καυσίμων Αττικής στις ${dayText(PRICES.date)}. Διόδια για Ι.Χ. Χρόνοι χωρίς κίνηση. Όλα είναι εκτίμηση. Διαδρομές: © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>.</p>`

function renderResult(): void {
  const now = new Date(), open = typeof view === 'object' ? find(view.place) : undefined
  $('summary').textContent = `${euro(choice.budget)}, ${choice.people === 1 ? '1 άτομο' : `${choice.people} άτομα`}, έως ${hoursText(choice.hours)}`
  $('result').classList.toggle('one', !!open)
  if (open) {
    const x = estimate(open, choice, PRICES, now)
    $('panel').innerHTML = placeHtml(x)
    detail($('map'), x, now)
  } else {
    const list = reach(ALL, choice, PRICES, now)
    $('panel').innerHTML = `<ul class="list">${list.map((x) => `<li><button data-go="${x.place.id}"><span><b>${x.place.name}</b><small>${duration(x.place.minutes)} · ${x.place.tips[0][1]}</small></span><span class="sum" style="color:${COLOR[x.status]}"><b>${euro(x.total)}</b><small>${left(x)}</small></span></button></li>`).join('')}</ul>${SOURCES}<div class="cta"><button class="primary" data-do="lucky">Διάλεξε εσύ για μένα</button></div>`
    overview($('map'), list, ORIGIN)
  }
}

function placeHtml(x: Estimate): string {
  const d = x.place
  const each = choice.people > 1 && x.left > 0 ? `, ${money(x.left / choice.people)} ο καθένας` : ''
  const maps = `https://www.google.com/maps/dir/?api=1&travelmode=driving&origin=${encodeURIComponent('Σύνταγμα, Αθήνα')}&destination=${encodeURIComponent(`${d.name}, Ελλάδα`)}`
  return `<article class="place">
    <div class="name"><h2>${d.name}</h2><b style="color:${COLOR[x.status]}">${euro(x.total)}</b></div>
    <p class="dim"><span>${duration(d.minutes)}, ${d.km} χλμ. απόσταση</span><span>${choice.trip === 2 ? 'με επιστροφή' : 'μόνο πήγαινε'}</span></p>
    <p class="verdict" style="color:${COLOR[x.status]}">${x.left < 0 ? `Λείπουν ${euro(-x.left)}` : `Σου μένουν ${euro(x.left)}${each}`}</p>
    <div class="bar" aria-hidden="true"><i style="flex:${x.fuel}"></i><i style="flex:${x.toll}"></i></div>
    <p class="split"><span>${FUEL_NAME[choice.fuel]} ${euro(x.fuel)}</span><span>${x.toll ? `Διόδια ${euro(x.toll)}` : 'Χωρίς διόδια'}</span></p>
    <h3>Τι να κάνεις εκεί</h3>
    <ul class="tips">${d.tips.map(([i, a, b]) => `<li>${icon(i)}<span><b>${a}</b><small>${b}</small></span></li>`).join('')}</ul>
    ${d.tips.some(([i]) => i === 'temple' || i === 'castle') ? '<p class="hours">Μουσεία, κάστρα και αρχαία συχνά κλείνουν νωρίς ή κάποια μέρα. Δες το ωράριο πριν ξεκινήσεις.</p>' : ''}
    <a class="primary" data-count="maps" target="_blank" rel="noopener" href="${maps}">Οδηγίες στους Χάρτες</a>
    <button class="second" data-do="share">Στείλ' το στην παρέα</button>
    ${SOURCES}
  </article>`
}

async function share(): Promise<void> {
  const d = typeof view === 'object' ? find(view.place) : undefined
  if (!d) return
  count('share')
  const x = estimate(d, choice, PRICES, new Date())
  // Χωρίς ό,τι πρόσθεσε το site από όπου ήρθε ο επισκέπτης (?utm_…).
  const url = location.origin + location.pathname + location.hash
  const text = `Πάμε ${d.name}; Βγαίνει ${euro(x.total)} ${choice.trip === 2 ? 'με επιστροφή' : 'μόνο το πήγαινε'}, με βενζίνη και διόδια.`
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ text, url })
    else { await navigator.clipboard.writeText(`${text}\n${url}`); toast('Αντιγράφηκε. Κάν\' το επικόλληση στην παρέα.') }
  } catch (e) {
    if ((e as Error).name !== 'AbortError') toast('Δεν έγινε. Αντίγραψε τον σύνδεσμο από πάνω.')
  }
}
let timer = 0
function toast(text: string): void {
  $('toast').textContent = text
  clearTimeout(timer)
  timer = setTimeout(() => { $('toast').textContent = '' }, 3500)
}

const step = (now: number, by: number, [min, max]: readonly [number, number]) => Math.min(max, Math.max(min, now + by))
const ACTIONS: Record<string, () => void> = {
  'budget-': () => setBudget(stepBudget(choice.budget, false)),
  'budget+': () => setBudget(stepBudget(choice.budget, true)),
  'hours-': () => change({ hours: step(choice.hours, -0.5, LIMITS.hours) }),
  'hours+': () => change({ hours: step(choice.hours, 0.5, LIMITS.hours) }),
  'litres-': () => change({ litres: step(litresOf(choice), -0.5, LIMITS.litres) }),
  'litres+': () => change({ litres: step(litresOf(choice), 0.5, LIMITS.litres) }),
  home: () => go('home'),
  back: () => go('list'),
  list: () => { listScroll = 0; count('list'); go('list') },
  lucky: () => {
    const all = reach(ALL, choice, PRICES, new Date()), ok = all.filter((x) => x.left >= 0)
    const from = ok.length ? ok : all.slice(0, 1)
    count('lucky')
    go({ place: from[Math.floor(Math.random() * from.length)].place.id })
  },
  share: () => void share(),
}
function setBudget(budget: number): void {
  $<HTMLInputElement>('budget').value = String(budget)
  change({ budget })
}

document.addEventListener('click', (e) => {
  const el = (e.target as Element).closest<HTMLElement>('[data-do],[data-set],[data-go],[data-count]')
  if (!el) return
  if (el.dataset.count) return count('maps')
  if (el.dataset.do) return ACTIONS[el.dataset.do]()
  if (el.dataset.go) { count('place'); return go({ place: el.dataset.go }) }
  const [key, value] = el.dataset.set!.split(':')
  // Νέο μέγεθος ή καύσιμο: ξαναπάμε στην εκτίμηση.
  change({ [key]: key === 'fuel' ? value : +value, ...(key === 'size' || key === 'fuel' ? { litres: null } : {}) } as Partial<Choice>)
})

const budget = $<HTMLInputElement>('budget')
budget.addEventListener('focus', () => budget.select())
budget.addEventListener('input', () => {
  budget.value = budget.value.replace(/\D/g, '').slice(0, 4)
  if (+budget.value >= LIMITS.budget[0]) change({ budget: +budget.value })
})
budget.addEventListener('blur', () => { budget.value = String(choice.budget) })
budget.addEventListener('keydown', (e) => { if (e.key === 'Enter') { budget.blur(); ACTIONS.list() } })

addEventListener('popstate', () => {
  const to = decode(location.hash, (id) => !!find(id))
  view = to?.view ?? 'home'
  if (to) choice = to.choice
  render()
  scrollTop(view === 'list' ? listScroll : 0)
})
new ResizeObserver(() => { if (view !== 'home') renderResult() }).observe($('map'))
void document.fonts?.ready.then(() => { if (view !== 'home') renderResult() })

if (link && link.view !== 'home') count('opened-shared')
history.replaceState(null, '', '#' + encode(choice, view))
render()
