import picture from './map.webp'
import { fee } from './cost'
import type { Destination, Estimate, Status } from './cost'
import { STATIONS } from './data/tolls'
import { cents, euro } from './format'

/** Ο χάρτης είναι 390 × 440 μονάδες. Στην επισκόπηση δείχνουμε το κομμάτι 36-394 καθ' ύψος. */
const WORLD = { w: 390, h: 440 }, SHOWN = { top: 36, h: 358 }
export const COLOR: Record<Status, string> = { ok: '#1f6b45', near: '#a85208', far: '#a62b2b' }

type Box = [x: number, y: number, w: number, h: number]
type Point = [number, number]
const hit = (a: Box, b: Box) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3]

/** Πρώτη ελεύθερη θέση για ετικέτα γύρω από ένα σημείο, μέσα στο κάδρο. */
export function place(taken: readonly Box[], [x, y]: Point, w: number, h: number, W: number, H: number, gaps: readonly number[]): Box | null {
  for (const g of gaps) {
    const spots: Point[] = [[x + g, y - h / 2], [x - g - w, y - h / 2], [x - w / 2, y + g], [x - w / 2, y - g - h], [x + g, y - h - 2], [x + g, y + 2], [x - g - w, y + 2], [x - g - w, y - h - 2], [x - 12, y - g - h], [x - 12, y + g]]
    for (const [a, b] of spots) {
      const box: Box = [a, b, w, h]
      if (a >= 3 && b >= 3 && a + w <= W - 3 && b + h <= H - 3 && !taken.some((t) => hit(box, t))) return box
    }
  }
  return null
}

/** Όταν γύρω από το σημείο δεν χωράει, η πλησιέστερη ελεύθερη θέση στο κάδρο. */
function nearest(taken: readonly Box[], [x, y]: Point, w: number, h: number, W: number, H: number): Box | null {
  let best: Box | null = null, min = Infinity
  for (let a = 3; a + w <= W - 3; a += 5) for (let b = 3; b + h <= H - 3; b += 5) {
    const box: Box = [a, b, w, h], far = Math.hypot(a + w / 2 - x, b + h / 2 - y)
    if (far < min && !taken.some((t) => hit(box, t))) { min = far; best = box }
  }
  return best
}

const around = ([x, y]: Point, r: number): Box => [x - r, y - r, 2 * r, 2 * r]
const at = (b: Box) => `left:${b[0].toFixed(1)}px;top:${b[1].toFixed(1)}px;width:${b[2].toFixed(1)}px;height:${b[3]}px`
const line = (r: readonly Point[]) => 'M' + r.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')

let pen: CanvasRenderingContext2D | null = null
function width(text: string, size: number): number {
  pen ??= document.createElement('canvas').getContext('2d')
  if (!pen) return text.length * size * 0.56
  pen.font = `600 ${size}px "Commissioner Variable", system-ui, sans-serif`
  return pen.measureText(text).width
}

interface Frame { W: number; H: number; to: (p: Point) => Point; image: string }
function frame(W: number, H: number, z: number, ox: number, oy: number): Frame {
  return {
    W, H, to: ([x, y]) => [x * z - ox, y * z - oy],
    image: `<img src="${picture}" alt="" style="left:${-ox}px;top:${-oy}px;width:${WORLD.w * z}px;height:${WORLD.h * z}px">`,
  }
}
const svg = (f: Frame, label: string, body: string) =>
  `<svg role="img" aria-label="${label}" width="${f.W}" height="${f.H}" fill="none" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`
const start = (p: Point, box: Box) => `<i class="start" style="left:${p[0] - 7}px;top:${p[1] - 7}px"></i><b class="tag plain" style="${at(box)}">Αθήνα</b>`

export function overview(el: HTMLElement, list: readonly Estimate[], origin: Point): void {
  const W = el.clientWidth, H = el.clientHeight
  if (!W || !H) return
  const z = Math.min(W / WORLD.w, H / SHOWN.h)
  const f = frame(W, H, z, (WORLD.w * z - W) / 2, SHOWN.top * z - (H - SHOWN.h * z) / 2)
  const end = (x: Estimate) => f.to(x.place.route[x.place.route.length - 1])
  const a = f.to(origin), home: Box = [a[0] - 54, a[1] + 8, 50, 20]
  const trip = el.parentElement!.querySelector<HTMLElement>('.trip')!
  const taken: Box[] = [home, around(a, 9), [W - trip.offsetWidth - 18, H - trip.offsetHeight - 16, trip.offsetWidth + 18, trip.offsetHeight + 16], ...list.map((x) => around(end(x), 6))]
  const order = [...list].sort((p, q) => +(p.status === 'far') - +(q.status === 'far') || Math.abs(p.left) - Math.abs(q.left))
  const tags = order.map((x) => {
    const text = `${x.place.name} ${euro(x.total)}`, box = place(taken, end(x), width(text, 13) + 14, 24, W, H, [8])
    if (!box) return ''
    taken.push(box)
    return `<button class="tag" data-go="${x.place.id}" style="${at(box)};background:${COLOR[x.status]}">${text}</button>`
  }).join('')
  const rank: Status[] = ['far', 'near', 'ok']
  const roads = [...list].sort((p, q) => rank.indexOf(p.status) - rank.indexOf(q.status)).map((x) => [line(x.place.route.map(f.to)), COLOR[x.status]])
  el.innerHTML = f.image
    + svg(f, 'Διαδρομές από την Αθήνα, με χρώμα ανάλογα με το αν φτάνουν τα χρήματα', roads.map(([d]) => `<path d="${d}" stroke="#fff" stroke-width="4"/>`).join('') + roads.map(([d, c]) => `<path d="${d}" stroke="${c}" stroke-width="2"/>`).join(''))
    + [...list].reverse().map((x) => { const p = end(x); return `<button class="dot" tabindex="-1" data-go="${x.place.id}" aria-label="${x.place.name}" style="left:${p[0] - 14}px;top:${p[1] - 14}px"><i style="background:${COLOR[x.status]}"></i></button>` }).join('')
    + tags + start(a, home)
}

export function detail(el: HTMLElement, x: Estimate, now: Date): void {
  const W = el.clientWidth, H = el.clientHeight, d: Destination = x.place
  if (!W || !H) return
  const xs = d.route.map((p) => p[0]), ys = d.route.map((p) => p[1])
  const [ax, bx, ay, by] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const cover = Math.max(W / WORLD.w, H / WORLD.h)
  // Η διαδρομή χωράει πάνω από το κουμπί «Μόνο πήγαινε / Με επιστροφή».
  const trip = el.parentElement!.querySelector<HTMLElement>('.trip')!, foot = trip.offsetHeight + 10
  const z = Math.max(cover, Math.min(cover * 3.6, (W - 120) / (bx - ax), (H - foot - 66) / (by - ay)))
  const clamp = (v: number, max: number) => Math.min(Math.max(v, 0), max)
  const f = frame(W, H, z, clamp(((ax + bx) / 2) * z - W / 2, WORLD.w * z - W), clamp(((ay + by) / 2) * z - (H - foot) / 2 - 6, WORLD.h * z - H))
  const road = d.route.map(f.to), a = road[0], e = road[road.length - 1]
  const right = e[0] < 130 && e[1] < 90
  el.parentElement!.classList.toggle('back-right', right)
  const stops = d.tolls.map(([, tx, ty]) => f.to([tx, ty]))
  const taken: Box[] = [[right ? W - 100 : 0, 0, 100, 66], [W - trip.offsetWidth - 18, H - foot - 6, trip.offsetWidth + 18, foot + 6], ...[a, e, ...stops].map((p) => around(p, 8))]
  const label = (p: Point, text: string, h: number, gap: number): Box => {
    const w = width(text, 13) + 14
    const box = place(taken, p, w, h, W, H, [gap, gap + 20, gap + 38]) ?? nearest(taken, p, w, h, W, H) ?? [clamp(p[0] - w / 2, W - w - 3), clamp(p[1] + gap, H - h - 3), w, h] as Box
    taken.push(box)
    return box
  }
  const goal = label(e, d.name, 26, 12), from = label(a, 'Αθήνα', 24, 11)
  el.innerHTML = f.image
    + svg(f, `Η διαδρομή από την Αθήνα: ${d.name}`, `<path d="${line(road)}" stroke="#fff" stroke-width="7"/><path d="${line(road)}" stroke="${COLOR[x.status]}" stroke-width="4"/>`)
    + d.tolls.map(([id], i) => {
      const text = `${STATIONS[id].name} ${cents(fee(id, now))}`
      return `<i class="toll" style="left:${stops[i][0] - 6}px;top:${stops[i][1] - 6}px"></i><span class="tag plain" style="${at(label(stops[i], text, 24, 10))}">${text}</span>`
    }).join('')
    + `<i class="goal" style="left:${e[0] - 8}px;top:${e[1] - 8}px;background:${COLOR[x.status]}"></i><b class="tag" style="${at(goal)};background:${COLOR[x.status]}">${d.name}</b>`
    + start(a, from)
}
