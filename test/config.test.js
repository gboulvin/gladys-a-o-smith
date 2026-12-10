import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig keeps user values, trims the email and coerces numbers', () => {
  const config = normalizeConfig({
    email: ' a@b.c ',
    password: 'x',
    unit: 'fahrenheit',
    poll_frequency: '600',
    vacation_days: '7',
  });
  assert.equal(config.email, 'a@b.c');
  assert.equal(config.unit, 'fahrenheit');
  assert.equal(config.poll_frequency, 600);
  assert.equal(config.vacation_days, 7);
});

test('normalizeConfig clamps the numbers and falls back on an unknown unit', () => {
  const config = normalizeConfig({ unit: 'kelvin', poll_frequency: 5, vacation_days: 'abc' });
  assert.equal(config.unit, 'celsius');
  assert.equal(config.poll_frequency, 60);
  assert.equal(config.vacation_days, DEFAULT_CONFIG.vacation_days);
});
