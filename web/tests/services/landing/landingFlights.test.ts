// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import { nsKey } from '../../../src/services/storage/storageKeys';
import { flightsEach } from '../../../src/services/landing/landingFlights';

/** A fresh copy of the module, as a reload gives. */
const load = async () => {
  vi.resetModules();
  return import('../../../src/services/landing/landingFlights');
};

beforeEach(() => localStorage.clear());

it('starts at 124, four under each of the 31 ensemble winds', async () => {
  expect((await load()).landingFlights()).toBe(124);
  expect(flightsEach(124, 31)).toBe(4);
});

it('is as it was left after a reload', async () => {
  (await load()).rememberLandingFlights(60);
  expect((await load()).landingFlights()).toBe(60);
});

it.each([
  [0, 1],
  [2.6, 3],
  [5000, 300],
])('keeps %s as %s', async (asked, kept) => {
  expect((await load()).rememberLandingFlights(asked)).toBe(kept);
  expect((await load()).landingFlights()).toBe(kept);
});

it.each(['not json', '"5"', '1e999'])('starts over from what it cannot use: %s', async (text) => {
  localStorage.setItem(nsKey('landingFlights'), text);
  expect((await load()).landingFlights()).toBe(124);
});

it.each([
  [124, 5, 25],
  [10, 3, 4],
  [100, 31, 4],
  [1, 31, 1],
  [12, 0, 0],
])('shares %s flights over %s ways as %s each, rounded up', (flights, ways, each) => {
  expect(flightsEach(flights, ways)).toBe(each);
});
