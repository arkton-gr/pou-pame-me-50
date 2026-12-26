const PATHS: Record<string, string> = {
  sea: 'M3 9c2 0 2-2 4.500-2s2.500 2 4.500 2 2-2 4.500-2S19 9 21 9M3 15c2 0 2-2 4.500-2s2.500 2 4.500 2 2-2 4.500-2 2.500 2 4.500 2',
  hill: 'M2.500 19 9 7l4 7 2.500-4 6 9z',
  temple: 'M3 9l9-5 9 5zM5 9v9M10 9v9M14 9v9M19 9v9M3 20h18',
  castle: 'M4 20V6h3v3h3V6h4v3h3V6h3v14zM10 20v-5h4v5',
  food: 'M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21V3c-3 1-4 5-4 9h4',
  walk: 'M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11zM12 12.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z',
}
export const icon = (name: string): string =>
  `<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.500" stroke-linejoin="round" stroke-linecap="round"><path d="${PATHS[name] ?? PATHS.walk}"/></svg>`
