import { afterEach, expect, test, vi } from 'vitest';

import { Shiplico } from '../src/index.js';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

test('reads the key in the environment', () => {
  expect(() => new Shiplico()).toThrow('SHIPLICO_KEY');

  vi.stubEnv('SHIPLICO_KEY', 'shiplico_test');
  expect(new Shiplico().orders).toBeDefined();
});

test.each([
  ['a web page', 'document', {}],
  ['React Native', 'navigator', { product: 'ReactNative' }],
])('refuses to run in %s', (_, name, value) => {
  vi.stubGlobal(name, value);

  expect(() => new Shiplico({ apiKey: 'shiplico_test' })).toThrow('must stay on your server');
});
