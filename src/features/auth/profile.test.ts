import assert from 'node:assert/strict';
import test from 'node:test';
import { profileSchema } from '../profile/profileSchema.ts';

test('profile validation trims names and enforces username rules', () => {
  const valid = {
    firstName: '  Ada  ',
    lastName: ' Lovelace ',
    username: 'ada_123',
  };
  assert.deepEqual(profileSchema.parse(valid), {
    firstName: 'Ada',
    lastName: 'Lovelace',
    username: 'ada_123',
  });

  for (const firstName of ['', '   ']) {
    assert.equal(
      profileSchema.safeParse({ ...valid, firstName }).success,
      false,
    );
  }
  for (const lastName of ['', '   ']) {
    assert.equal(
      profileSchema.safeParse({ ...valid, lastName }).success,
      false,
    );
  }
  for (const username of [
    '',
    'ab',
    'a'.repeat(31),
    'Ada',
    'ada-name',
    'ada name',
  ]) {
    assert.equal(
      profileSchema.safeParse({ ...valid, username }).success,
      false,
      username,
    );
  }
  for (const username of ['a_b', 'a'.repeat(30), '123']) {
    assert.equal(
      profileSchema.safeParse({ ...valid, username }).success,
      true,
      username,
    );
  }
});
