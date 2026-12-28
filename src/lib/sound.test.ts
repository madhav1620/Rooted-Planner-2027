import { expect, test } from 'vitest';
import { note } from './sound';

const files = Object.keys(import.meta.glob('/public/sounds/*.ogg'));
test('every finished thing has a note to play, however many there are', () => {
  for (let n = 0; n < 40; n++) expect(files).toContain(`/public/sounds/${note(n)}.ogg`);
  expect(note(0)).not.toBe(note(1));
});
