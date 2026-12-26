import { expect, test } from 'vitest';

import { answer, fakeClient } from './helpers.js';

const PARCEL = {
  reference: 'K7M2PQ9XWA',
  order: '/orders/order%201001',
  status: 'labelled',
  carrier: 'ups',
  carrierName: 'UPS',
  service: 'ups_standard',
  weight: 1600,
  trackingNumber: '1Z999AA10123456784',
  isReturn: false,
  simulated: true,
  labelledAt: '2027-01-15T10:30:00+01:00',
};

test('retrieves a parcel', async () => {
  const { client, requests } = fakeClient([answer(PARCEL)]);

  const parcel = await client.parcels.retrieve('K7M2PQ9XWA');

  expect(requests[0]!.url).toBe('https://api.example.com/parcels/K7M2PQ9XWA');
  expect(parcel).toMatchObject({
    order: 'order 1001',
    carrierName: 'UPS',
    trackingNumber: '1Z999AA10123456784',
    trackingPage: null,
  });
  expect(parcel.labelledAt).toEqual(new Date('2027-01-15T09:30:00Z'));
});

test('filters the parcels', async () => {
  const { client, requests } = fakeClient([answer({ totalItems: 1, member: [PARCEL] })]);

  const page = await client.parcels.list({ status: 'labelled', labelledAt: { after: '2027-01-01' } });

  expect(page.items).toHaveLength(1);
  expect(await page.next()).toBeUndefined();
  expect(decodeURIComponent(requests[0]!.url)).toBe(
    'https://api.example.com/parcels?status=labelled&labelledAt[after]=2027-01-01',
  );
});
