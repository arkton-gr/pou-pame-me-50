/** Ανώνυμη μέτρηση με το GoatCounter: μόνο το όνομα της ενέργειας, ποτέ ποσά. Μία φορά ανά άνοιγμα. */
const TITLES = {
  list: 'Είδε τον χάρτη', place: 'Άνοιξε προορισμό', lucky: 'Πάτησε «Διάλεξε εσύ»',
  share: 'Έστειλε προορισμό', maps: 'Άνοιξε οδηγίες', 'opened-shared': 'Άνοιξε σύνδεσμο που του έστειλαν',
} as const
declare global {
  interface Window { goatcounter?: { count?: (v: { path: string; title: string; event: true }) => void } }
}
const sent = new Set<string>()
export function count(action: keyof typeof TITLES): void {
  if (sent.has(action)) return
  sent.add(action)
  const send = () => window.goatcounter?.count?.({ path: `pou-pame-${action}`, title: TITLES[action], event: true })
  if (window.goatcounter?.count) send()
  else addEventListener('load', send, { once: true })
}
