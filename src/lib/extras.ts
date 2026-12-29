import { UNLOCKS, powers, type Data } from './logic';

export type Slot = 'ticks' | 'photos' | 'tree' | 'sound';
/** What levels add to the app itself. `look` is shown on its button. The colours of the balls are in app.css. */
export const EXTRAS: { level: number; slot: Slot; id: string; name: string; look: string }[] = [
  { level: 3, slot: 'ticks', id: 'sunset', name: 'Sunset', look: 'sunset' },
  { level: 11, slot: 'ticks', id: 'aurora', name: 'Aurora', look: 'aurora' },
  { level: 18, slot: 'ticks', id: 'gold', name: 'Gold', look: 'gold' },
  { level: 29, slot: 'ticks', id: 'ruby', name: 'Ruby', look: 'ruby' },
  { level: 5, slot: 'photos', id: 'water', name: 'Sea and lake', look: '/scenes/summer-0.avif' },
  { level: 13, slot: 'photos', id: 'mountains', name: 'Mountain', look: '/scenes/winter-4.avif' },
  { level: 20, slot: 'photos', id: 'flowers', name: 'Flower', look: '/scenes/summer-2.avif' },
  { level: 27, slot: 'photos', id: 'night', name: 'Night', look: '/scenes/winter-5.avif' },
  { level: 6, slot: 'tree', id: 'cherry', name: 'Cherry', look: '' },
  { level: 14, slot: 'tree', id: 'maple', name: 'Maple', look: '' },
  { level: 22, slot: 'tree', id: 'jacaranda', name: 'Jacaranda', look: '' },
  { level: 4, slot: 'sound', id: 'drop', name: 'Water drop', look: '' },
  { level: 16, slot: 'sound', id: 'glass', name: 'Glass', look: '' },
  { level: 24, slot: 'sound', id: 'a4', name: 'Sansula', look: '' },
];
const WHAT: Record<Slot, string> = { ticks: 'ticks', photos: 'photos', tree: 'tree', sound: 'sounds' };

/** Leaves of the trees that can be chosen. They keep them all year. */
export const TREES: Record<string, string[]> = {
  cherry: ['#f2a7be', '#f8cbd8', '#e988a6'],
  maple: ['#b8321f', '#d9502a', '#e87a3c'],
  jacaranda: ['#7e63c9', '#9c84dd', '#bda9ec'],
};

/** The chosen extra, or empty when the level for it is not reached. */
export const extra = (slot: Slot, id: string, level: number) => (EXTRAS.some((x) => x.slot === slot && x.id === id && level >= x.level) ? id : '');

/** Everything that arrives between two levels, the first not included. */
export function gains(d: Data, from: number, to: number): { treats: string[]; more: string[] } {
  const by = (l: number) => l > from && l <= to;
  const old = powers(d, from);
  return {
    treats: d.treat.filter((t) => by(t.level) && !t.usedOn).map((t) => t.title),
    more: [
      ...Object.entries(UNLOCKS).filter(([l]) => by(+l)).map(([, name]) => name),
      ...powers(d, to).filter((p, i) => p.got > old[i].got).map((p) => `A ${p.title[0].toLowerCase()}${p.title.slice(1)}`),
      ...EXTRAS.filter((x) => by(x.level)).map((x) => `${x.name} ${WHAT[x.slot]}`),
    ],
  };
}

/** Ideas for a treat, small ones for early levels and bigger ones later. */
const IDEAS: [level: number, ideas: string[]][] = [
  [30, ['A weekend trip', 'The big thing I have been wanting']],
  [25, ['New headphones', 'Something from my wishlist']],
  [20, ['A concert', 'A massage', 'A day trip']],
  [15, ['New shoes', 'New clothes', 'A day with no plans']],
  [10, ['A new book', 'A new game', 'Dinner out']],
  [-Infinity, ['Favourite dessert', 'A new playlist', 'A long bath']],
];
export const ideas = (level: number) => IDEAS.find(([l]) => level >= l)![1];
