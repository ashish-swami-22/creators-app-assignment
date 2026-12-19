import assert from 'node:assert/strict';
import test from 'node:test';
import { formatIndianMobile, normalizeIndianMobile } from './phone.ts';

test('Indian mobile formatting and normalization', () => {
  assert.equal(normalizeIndianMobile('9876543210'), '+919876543210');
  assert.equal(normalizeIndianMobile('+91 98765 43210'), '+919876543210');
  assert.equal(normalizeIndianMobile('919876543210'), '+919876543210');
  assert.equal(formatIndianMobile('9876543210'), '+91 98765 43210');
  for (const number of ['', '5876543210', '987654321', '98765432100']) {
    assert.equal(normalizeIndianMobile(number), '');
  }
});
