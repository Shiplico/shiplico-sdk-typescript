import { expect, test } from 'vitest';

import { answer, fakeClient } from './helpers.js';

const ENDPOINT = {
  id: '01a2ae44',
  url: 'https://shop.example.com/hook',
  events: ['label.created'],
  paused: false,
};

test('manages the addresses', async () => {
  const { client, requests } = fakeClient([
    answer({ ...ENDPOINT, secret: 'whsec_c2VjcmV0' }, 201),
    answer({ totalItems: 1, member: [ENDPOINT] }),
    answer(ENDPOINT),
    answer(ENDPOINT),
    answer(null, 204),
  ]);
  const endpoints = client.webhookEndpoints;
  const params = { url: ENDPOINT.url, events: ['label.created' as const] };

  expect((await endpoints.create(params)).secret).toBe('whsec_c2VjcmV0');
  expect(await endpoints.list()).toHaveLength(1);
  expect((await endpoints.retrieve('01a2ae44')).deliveredAt).toBeNull();
  expect((await endpoints.update('01a2ae44', params)).paused).toBe(false);
  await endpoints.delete('01a2ae44');

  expect(requests.map(({ method, url }) => `${method} ${new URL(url).pathname}`)).toEqual([
    'POST /webhook-endpoints',
    'GET /webhook-endpoints',
    'GET /webhook-endpoints/01a2ae44',
    'PUT /webhook-endpoints/01a2ae44',
    'DELETE /webhook-endpoints/01a2ae44',
  ]);
});
