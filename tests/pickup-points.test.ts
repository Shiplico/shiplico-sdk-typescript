import { expect, test } from 'vitest';

import { answer, fakeClient } from './helpers.js';

test('finds the pickup points', async () => {
  const point = {
    id: '012345',
    network: 'mondial_relay',
    name: 'Tabac du Port',
    address: '3 Quai',
    postalCode: '76600',
    city: 'Le Havre',
  };
  const { client, requests } = fakeClient([answer({ totalItems: 1, member: [point] })]);

  const points = await client.pickupPoints.list({
    deliveryMode: 'Pickup point',
    country: 'FR',
    postalCode: '76600',
    weight: 1600,
  });

  expect(points).toEqual([{ ...point, latitude: null, longitude: null }]);
  expect(requests[0]!.url).toBe(
    'https://api.example.com/pickup-points?deliveryMode=Pickup+point&country=FR&postalCode=76600&weight=1600',
  );
});
