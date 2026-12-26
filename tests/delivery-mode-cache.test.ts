import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { type DeliveryMode, DeliveryModeCache } from '../src/index.js';

const list = vi.fn<() => Promise<DeliveryMode[]>>();
const modes = (name: string) => [{ name } as DeliveryMode];

beforeEach(() => {
  vi.useFakeTimers();
  list.mockReset();
});
afterEach(() => vi.useRealTimers());

test('keeps the modes for ten minutes', async () => {
  list.mockResolvedValueOnce(modes('old')).mockResolvedValueOnce(modes('new'));
  const cache = new DeliveryModeCache({ deliveryModes: { list } });

  expect(await Promise.all([cache.list(), cache.list()])).toEqual([modes('old'), modes('old')]);
  expect(list).toHaveBeenCalledTimes(1);

  vi.advanceTimersByTime(600_000);
  expect(await cache.list()).toEqual(modes('new'));
});

test('reads the modes again after a change', async () => {
  list.mockResolvedValueOnce(modes('old')).mockResolvedValueOnce(modes('new'));
  const cache = new DeliveryModeCache({ deliveryModes: { list } });

  await cache.list();
  await cache.refresh();
  expect(await cache.list()).toEqual(modes('new'));
  expect(list).toHaveBeenCalledTimes(2);
});

test('keeps the old modes when the API does not answer', async () => {
  const cache = new DeliveryModeCache({ deliveryModes: { list } });

  list.mockRejectedValueOnce(new Error('down'));
  await expect(cache.list()).rejects.toThrow('down');

  list.mockResolvedValueOnce(modes('old')).mockRejectedValueOnce(new Error('down'));
  await cache.list();
  vi.advanceTimersByTime(600_000);
  expect(await cache.list()).toEqual(modes('old'));
  expect(await cache.list()).toEqual(modes('old'));
  expect(list).toHaveBeenCalledTimes(3);
});
