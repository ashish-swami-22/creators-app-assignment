import assert from 'node:assert/strict';
import test from 'node:test';
import { passwordSchema } from './passwordSchema.ts';

test('new-account password requires eight characters, letters, numbers and symbols', () => {
  for (const invalid of [
    '',
    'Ab1!',
    '1234567!',
    'abcdefgh!',
    'Abcdef12',
    'Abcdef1 ',
  ]) {
    assert.equal(passwordSchema.safeParse(invalid).success, false, invalid);
  }
  assert.equal(passwordSchema.safeParse('Demo@1234').success, true);
  assert.equal(passwordSchema.safeParse('a1!aaaaa').success, true);
});
