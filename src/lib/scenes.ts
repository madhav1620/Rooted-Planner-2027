import { addDays, day, daysBetween, season, type Region, type Season } from './logic';

/** Thirteen photos a season, one for each week: Unsplash photo id, photographer, and the hue that stands out most. */
export const SCENES: Record<Season, [id: string, by: string, hue: number][]> = {
  winter: [
    ['AKhkPXnobXw', 'Oleg Demakov', 277],
    ['twG_u1iugdA', 'Kathrine Coonjohn', 245],
    ['Ku59NWmVcnI', 'Mike Swigunski', 156],
    ['uYHYGgvkz_Y', 'Yang', 36],
    ['RaHoU0Heolw', 'Jerad Hill', 230],
    ['LtnPejWDSAY', 'Lightscape', 249],
    ['a7UF9pSBe8c', 'Michael Hoyt', 244],
    ['mAi_BQEHXnI', 'Rolf Blicher Godfrey', 219],
    ['BWppZA4AraM', 'Pietro Donà', 291],
    ['va_nrBLonf8', 'Nicolas J Leclercq', 233],
    ['tHqzozeSbtQ', 'Christiaan Huynen', 252],
    ['Jk3A-FBzicM', 'Oleg Demakov', 276],
    ['L8p9qMMiCWs', 'Harri P', 64],
  ],
  spring: [
    ['YOi3_KH71yI', 'J. Balla Photography', 52],
    ['77xlO7yrWfc', 'Natalia Slastnikova', 123],
    ['0SBhcmBnFAI', 'hanbum yeo', 262],
    ['AIuXyk8zhGU', 'Christiana Kamprogianni', 21],
    ['YMDNaQPj9ts', 'K. K.', 113],
    ['9vylUO0QlbI', 'J. Balla Photography', 36],
    ['xoeljsx5CD4', 'Levan Badzgaradze', 238],
    ['Cj5XY4Xh4Eo', 'Robert Thiemann', 126],
    ['ch9SZA2z9VA', 'Kathryn Tyler Olmstead', 234],
    ['6wYaRdgt4oM', 'Pascal Bullan', 6],
    ['vC1NHxycp2I', 'Anton Volnuhin', 141],
    ['jCTwI8-oUOM', 'Albert Stoynov', 127],
    ['MBEvDHb2cZg', 'Aubree Herrick', 114],
  ],
  summer: [
    ['atSUvc1hMwk', 'Nattu Adnan', 218],
    ['nLcyvrClGkw', 'Claudio Biesele', 259],
    ['nD9tEn63suc', 'Antony BEC', 293],
    ['Ai2TRdvI6gM', 'Nattu Adnan', 233],
    ['QQcLNBQ6i_A', 'Maksym Kaharlytskyi', 66],
    ['xOJXhgFSd64', 'Paolo Bici', 247],
    ['a1sw1TdEP5g', 'Süleyman Coskun', 206],
    ['Moa1Z6gB0f4', 'Abhishek Banik', 292],
    ['lu5uhEAy2lI', 'Reinis Birznieks', 188],
    ['xSgEM0L9oog', 'Theo Bickel', 232],
    ['w8m8HebJCPQ', 'Kinø', 190],
    ['eSFbmTcIuUk', 'Riccardo Manieri', 65],
    ['SBOHLtENzEY', 'Hugh Whyte', 194],
  ],
  monsoon: [
    ['Qb8cxypbx8s', 'Anil Jose Xavier', 113],
    ['7hww7t6NLcg', 'Geio Tischler', 113],
    ['efm0EirfOBQ', 'Fabio Fistarol', 127],
    ['f-6IMWJEzRU', 'Rashid', 118],
    ['JS_ohjocm00', 'Vivek Kumar', 124],
    ['1QgV_uAn43Q', 'Tom De Decker', 98],
    ['SEqEF03Exnk', 'THLT LCX', 130],
    ['Ahw8RcpDCXI', 'Mike Kotsch', 127],
    ['hwZ7QGitREk', 'Nick Fewings', 113],
    ['VDPFEyIrAn0', 'Kyle Cleveland', 128],
    ['xU64oTW-two', 'Ake Widyastomo', 250],
    ['poadBPsShxg', 'Yasasi Rajapakse', 125],
    ['oibNH6ySKME', 'KIMO', 127],
  ],
  autumn: [
    ['CLt-WuDx6fQ', 'Max Hofmann', 69],
    ['1BDktacpTVc', 'Ricardo Gomez Angel', 233],
    ['L1Vyugn2jos', 'Sacre Bleu', 247],
    ['oJFV9gwNOyc', 'Evgeni Tcherkasski', 81],
    ['H1LAyWDZwC4', 'Stephanie Klepacki', 53],
    ['sNosbWsH9wE', 'Gary Yost', 81],
    ['kWbz_5slcKg', 'David Marioni', 248],
    ['pC2UxQUKHQs', 'Stephen Crane', 236],
    ['oJxoDn1NfZQ', 'martin bennie', 51],
    ['ixgePpN93Yk', 'Magdalena Smolnicka', 37],
    ['isN2iTsK-p0', 'Richard Ringel', 67],
    ['cA5m1s8S1Z4', 'Shreyas Sane', 243],
    ['h8lZUvTEPDA', 'Roxana Zerni', 82],
  ],
};

/** Sets that levels unlock, made of the same photos: season and place in its list. */
export const SETS: Record<string, [Season, number][]> = {
  water: [['summer', 0], ['autumn', 7], ['summer', 3], ['winter', 1], ['summer', 8], ['summer', 4], ['summer', 6], ['monsoon', 2], ['summer', 10], ['autumn', 6], ['summer', 12], ['summer', 11], ['summer', 9]],
  mountains: [['winter', 4], ['spring', 1], ['summer', 5], ['autumn', 0], ['spring', 4], ['winter', 1], ['summer', 1], ['monsoon', 5], ['spring', 8], ['winter', 7], ['autumn', 5], ['spring', 10], ['monsoon', 10]],
  flowers: [['summer', 2], ['spring', 3], ['spring', 6], ['spring', 2], ['spring', 8], ['spring', 0], ['spring', 12], ['spring', 5], ['summer', 7], ['spring', 11], ['spring', 4], ['spring', 9], ['spring', 7]],
  night: [['winter', 5], ['winter', 8], ['winter', 2], ['summer', 7], ['winter', 0], ['autumn', 6], ['winter', 9], ['winter', 3], ['summer', 2], ['winter', 11], ['autumn', 2], ['winter', 10], ['spring', 12]],
};

/** The photo for the week that date falls in. Weeks start on Monday and keep their photo when the season turns halfway. */
export function sceneFor(date: string, region: Exclude<Region, 'auto'>, set = '') {
  const monday = addDays(date, -((day(date).getDay() + 6) % 7));
  const week = Math.round(daysBetween('2026-12-28', monday) / 7);
  const turn = ((week % 13) + 13) % 13;
  const [s, n] = SETS[set]?.[turn] ?? [season(monday, region), turn];
  const [id, by, found] = SCENES[s][n];
  // Grass and dry leaves measure as yellow-green, which turns to mud once dark enough for text. Lean them to leaf green or amber.
  const hue = found > 95 && found < 145 ? 148 : found > 55 && found <= 95 ? 55 : found;
  return { src: `/scenes/${s}-${n}.avif`, id, by, hue };
}
