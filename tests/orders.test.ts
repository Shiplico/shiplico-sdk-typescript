import { expect, test } from 'vitest';

import type { OrderParams } from '../src/index.js';
import { ORDER, answer, fakeClient } from './helpers.js';

test('sends an order', async () => {
  const { client, requests } = fakeClient([answer(ORDER, 201)], { locale: 'fr' });

  const params: OrderParams = {
    reference: 'CMD-1001',
    recipient: { city: 'Orléans' },
    articles: [{ name: 'Soap', quantity: 2, unitPrice: 650 }],
    currency: 'EUR',
    shippingPrice: 1290,
  };
  const order = await client.orders.send('order 1001', params);

  const [request] = requests;
  expect(request!.method).toBe('PUT');
  expect(request!.url).toBe('https://api.example.com/orders/order%201001');
  expect(request!.headers.get('Authorization')).toBe('Bearer shiplico_test');
  expect(request!.headers.get('Content-Type')).toBe('application/ld+json');
  expect(request!.headers.get('Accept-Language')).toBe('fr');
  expect(request!.headers.get('User-Agent')).toMatch(/^shiplico-sdk-typescript\//);
  expect(await request!.json()).toEqual(params);

  expect(order.status).toBe('blocked');
  expect(order.parcels).toEqual(['K7M2PQ9XWA']);
  expect(order.placedAt).toEqual(new Date('2027-01-15T09:30:00Z'));
  expect(order.problems).toEqual([
    {
      code: 'phone_missing',
      field: 'Phone',
      expected: 'A number that works',
      action: 'Ask the buyer for the number.',
      blocking: true,
    },
  ]);
});

test('retrieves an order', async () => {
  const { client, requests } = fakeClient([answer(ORDER)]);

  expect((await client.orders.retrieve('1001')).id).toBe('1001');
  expect(requests[0]!.method).toBe('GET');
  expect(requests[0]!.headers.has('Accept-Language')).toBe(false);
});

test('goes through all the pages of a list', async () => {
  const next = '/orders?status=blocked&itemsPerPage=1&page=2';
  const { client, requests } = fakeClient([
    answer({ totalItems: 2, member: [ORDER], view: { next } }),
    answer({ totalItems: 2, member: [{ ...ORDER, id: '1002' }], view: { '@id': next } }),
  ]);

  const page = await client.orders.list({ status: 'blocked', itemsPerPage: 1 });
  const ids: string[] = [];
  for await (const order of page) {
    ids.push(order.id);
  }

  expect(page.totalItems).toBe(2);
  expect(page.items).toHaveLength(1);
  expect(ids).toEqual(['1001', '1002']);
  expect(requests.map(({ url }) => url)).toEqual([
    'https://api.example.com/orders?status=blocked&itemsPerPage=1',
    `https://api.example.com${next}`,
  ]);
});
