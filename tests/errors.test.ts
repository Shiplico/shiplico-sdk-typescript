import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import * as errors from '../src/errors.js';
import { ORDER, answer, fakeClient } from './helpers.js';

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true, advanceTimeDelta: 500 });
});
afterEach(() => {
  vi.useRealTimers();
});

test.each([
  [400, errors.InvalidRequestError],
  [401, errors.AuthenticationError],
  [403, errors.PermissionError],
  [404, errors.NotFoundError],
  [409, errors.ConflictError],
  [422, errors.InvalidRequestError],
  [429, errors.RateLimitError],
  [418, errors.APIError],
])('gives its own error to the status %i', async (status, type) => {
  const { client } = fakeClient([answer({ detail: 'Because.' }, status, { 'Retry-After': '60' })]);

  const error = await client.orders.retrieve('1001').catch((error) => error);

  expect(error.constructor).toBe(type);
  expect(error).toMatchObject({ name: type.name, message: 'Because.', status });
});

test('names the refused field', async () => {
  const violation = { propertyPath: 'reference', message: 'This value should not be blank.' };
  const { client } = fakeClient([
    answer({ detail: 'reference', violations: [{ ...violation, code: 'c1' }] }, 422),
  ]);

  await expect(client.orders.send('1001', { reference: '' })).rejects.toMatchObject({
    violations: [violation],
  });
});

test('reads an error that is a text', async () => {
  const { client } = fakeClient([answer('Not privileged to request the resource.', 401)]);

  await expect(client.orders.list()).rejects.toThrow('The API answered with the status 401.');
});

test('tries again after a failure', async () => {
  const { client, requests } = fakeClient([new TypeError('fetch failed'), answer(null, 503), answer(ORDER)]);

  expect((await client.orders.send('1001', { reference: 'CMD-1001' })).id).toBe('1001');
  expect(requests).toHaveLength(3);
});

test('stops after the last attempt', async () => {
  const failure = new TypeError('fetch failed', { cause: new Error('connect ECONNREFUSED') });
  const { client, requests } = fakeClient([failure, failure, failure]);

  const error = await client.orders.retrieve('1001').catch((error) => error);

  expect(error).toBeInstanceOf(errors.APIConnectionError);
  expect(error.message).toContain('ECONNREFUSED');
  expect(requests).toHaveLength(3);
});

test('does not send a creation twice', async () => {
  const { client, requests } = fakeClient([answer(null, 500)]);

  await expect(
    client.webhookEndpoints.create({ url: 'https://shop.example.com/hook', events: ['label.created'] }),
  ).rejects.toMatchObject({ status: 500 });
  expect(requests).toHaveLength(1);
});

test('waits for the time that the API asks, if it is short', async () => {
  const short = fakeClient([answer(null, 429, { 'Retry-After': '3' }), answer(ORDER)]);
  const start = Date.now();
  await short.client.orders.retrieve('1001');
  expect(Date.now() - start).toBeGreaterThanOrEqual(3000);

  const long = fakeClient([answer(null, 429, { 'Retry-After': '42' })]);
  await expect(long.client.orders.retrieve('1001')).rejects.toMatchObject({ retryAfter: 42 });
});

test('explains an answer that is not JSON', async () => {
  const { client, requests } = fakeClient([answer('<html>')]);

  await expect(client.orders.retrieve('1001')).rejects.toThrow('is not readable');
  expect(requests).toHaveLength(1);
});
