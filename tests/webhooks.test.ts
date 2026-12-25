import { createHmac } from 'node:crypto';

import { expect, test } from 'vitest';

import { SignatureVerificationError, constructEvent } from '../src/index.js';

const SECRET = 'whsec_MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw';
const PAYLOAD =
  '{"type":"label.created","timestamp":"2026-12-25T09:30:00+00:00","data":{"order":{"id":"1001"},"trackingNumber":"1Z9"}}';
const now = () => Math.floor(Date.now() / 1000);

function sign(time = now(), secret = SECRET) {
  const key = Buffer.from(secret.slice(6), 'base64');
  const digest = createHmac('sha256', key).update(`msg_1.${time}.${PAYLOAD}`).digest('base64');

  return { 'Webhook-Id': 'msg_1', 'Webhook-Timestamp': String(time), 'Webhook-Signature': `v1,${digest}` };
}

test('reads a signed message', () => {
  const event = constructEvent(PAYLOAD, sign(), SECRET);

  expect(event.id).toBe('msg_1');
  expect(event.timestamp).toEqual(new Date('2026-12-25T09:30:00Z'));
  expect(event.type === 'label.created' && event.data.trackingNumber).toBe('1Z9');
});

test('reads the headers of fetch and a buffer', () => {
  expect(constructEvent(Buffer.from(PAYLOAD), new Headers(sign()), SECRET).id).toBe('msg_1');
});

test('knows the signature of the specification', () => {
  const headers = {
    'webhook-id': 'msg_p5jXN8AQM9LWM0D4loKWxJek',
    'webhook-timestamp': '1614265330',
    'webhook-signature': 'v1,g0hM9SsE+OTPJTGt/tmIKtSyZlE3uFJELVlNIOLJ1OE=',
  };

  expect(() => constructEvent('{"test": 2432232314}', headers, SECRET)).toThrow('The message is too old.');
});

test('needs one valid signature only', () => {
  const headers = sign();

  expect(
    constructEvent(
      PAYLOAD,
      { ...headers, 'Webhook-Signature': `v1,b3RoZXI= ${headers['Webhook-Signature']}` },
      SECRET,
    ).id,
  ).toBe('msg_1');
});

test.each([
  ['another body', '{"type":"label.refused"}', sign(), SECRET],
  ['another identifier', PAYLOAD, { ...sign(), 'Webhook-Id': 'msg_2' }, SECRET],
  ['another secret', PAYLOAD, sign(), 'whsec_c2VjcmV0'],
  ['an empty secret', PAYLOAD, sign(now(), ''), ''],
  ['no signature', PAYLOAD, { ...sign(), 'Webhook-Signature': undefined }, SECRET],
  ['an old message', PAYLOAD, sign(now() - 301), SECRET],
  ['a message of the future', PAYLOAD, sign(now() + 310), SECRET],
])('refuses %s', (_, payload, headers, secret) => {
  expect(() => constructEvent(payload, headers, secret)).toThrow(SignatureVerificationError);
});
