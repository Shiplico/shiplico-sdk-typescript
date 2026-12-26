import { expect, test } from 'vitest';

import { priceOf } from '../src/index.js';
import { answer, fakeClient } from './helpers.js';

const MODE = {
  id: '01a2b37d-e983-759f-9665-cf30719afbec',
  name: 'Express delivery',
  description: '1 working day',
  carrier: 'ups',
  carrierName: 'UPS',
  service: 'ups_standard',
  currency: 'EUR',
  freeFrom: 6000,
  prices: [
    { country: 'FR', maxWeight: 30000, amount: 1990 },
    { country: 'FR', maxWeight: 1000, amount: 990 },
    { country: 'RE', maxWeight: 1000, amount: 2490 },
  ],
};

test('lists the delivery modes', async () => {
  const { description, freeFrom, ...rest } = MODE;
  const { client, requests } = fakeClient([
    answer({ totalItems: 2, member: [{ '@type': 'DeliveryMode', ...MODE }, rest] }),
  ]);

  expect(await client.deliveryModes.list()).toEqual([MODE, { ...rest, description: null, freeFrom: null }]);
  expect(requests[0]!.url).toBe('https://api.example.com/delivery-modes');
});

test.each([
  ['a light cart', { country: 'FR', weight: 1000, goods: 5999 }, 990],
  ['a heavy cart', { country: 'fr', weight: 1001 }, 1990],
  ['a cart that is too heavy', { country: 'FR', weight: 30001 }, null],
  ['another country', { country: 'CH', weight: 100, goods: 9000 }, null],
  ['an expensive cart', { country: 'FR', weight: 100, goods: 6000 }, 0],
  ['an overseas postal code', { country: 'FR', postalCode: '97400', weight: 100 }, 2490],
  ['a territory without a price', { country: 'FR', postalCode: '97133', weight: 100 }, null],
])('gives the price of %s', (_, cart, price) => {
  expect(priceOf(MODE, cart)).toBe(price);
});
