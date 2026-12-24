import { expect, it } from 'vitest';
import { isSideways } from './turn';

it('only a phone held sideways is asked to turn', () => {
  expect(isSideways(667, 331, true)).toBe(true);
  expect(isSideways(932, 430, true)).toBe(true);
  expect(isSideways(375, 549, true)).toBe(false);
  expect(isSideways(1180, 820, true)).toBe(false); // a tablet has the room
  expect(isSideways(1280, 420, false)).toBe(false); // a low window with a mouse
});
