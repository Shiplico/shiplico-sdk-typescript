import { createHmac, timingSafeEqual } from 'node:crypto';

import { SignatureVerificationError } from './errors.js';

/** What the message says about a parcel. It holds no personal data of the buyer. */
export interface ParcelEventData {
  order: { id: string; reference: string };
  parcel: string;
  status: string;
  carrier: string;
  /** The name of the carrier to show to the buyer. */
  carrierName: string;
  service: string;
  /** In grams. */
  weight: number;
  trackingNumber: string | null;
  trackingUrl: string | null;
  trackingPage: string | null;
  isReturn: boolean;
  /** The reference of the first parcel of a return. */
  returnOf: string | null;
  /** The label is a specimen: do not send its number to the buyer. */
  simulated: boolean;
}

export interface BatchEventData {
  batch: string;
  /** The number of parcels in each status. */
  parcels: Record<string, number>;
}

interface Event<Type extends string, Data> {
  /** Stays the same when Shiplico sends the message again. */
  id: string;
  type: Type;
  timestamp: Date;
  data: Data;
}

export type WebhookEvent =
  | Event<'label.created', ParcelEventData>
  | Event<'label.refused', ParcelEventData>
  | Event<'label.cancelled', ParcelEventData>
  | Event<'return.created', ParcelEventData>
  | Event<'batch.completed', BatchEventData>
  | Event<'delivery_modes.updated', { shop: string }>
  | Event<'ping', { shop: string }>;

export type WebhookEventType = WebhookEvent['type'];

export type WebhookHeaders = Headers | Record<string, string | string[] | undefined>;

export interface ConstructEventOptions {
  /** The age of the oldest message to accept, in seconds. The default is 300. */
  tolerance?: number;
}

/**
 * Checks the signature of a message, then reads it.
 *
 * @param payload The body exactly as you received it.
 * @param secret Starts with "whsec_".
 * @throws {SignatureVerificationError}
 * @see https://github.com/standard-webhooks/standard-webhooks/blob/main/spec/standard-webhooks.md
 */
export function constructEvent(
  payload: string | Buffer,
  headers: WebhookHeaders,
  secret: string,
  { tolerance = 300 }: ConstructEventOptions = {},
): WebhookEvent {
  const [id, timestamp, signatures] = ['webhook-id', 'webhook-timestamp', 'webhook-signature'].map((name) =>
    header(headers, name),
  );
  if (!id || !signatures || !timestamp || !/^\d+$/.test(timestamp)) {
    throw new SignatureVerificationError('A header of the signature is missing.');
  }

  const key = Buffer.from(secret.replace(/^whsec_/, ''), 'base64');
  // Anyone can sign with an empty secret.
  if (!key.length) {
    throw new SignatureVerificationError('The secret is empty or badly copied.');
  }

  const digest = createHmac('sha256', key).update(`${id}.${timestamp}.`).update(payload).digest('base64');
  const expected = Buffer.from(`v1,${digest}`);
  const isValid = signatures.split(' ').some((signature) => {
    const given = Buffer.from(signature);

    return given.length === expected.length && timingSafeEqual(given, expected);
  });
  if (!isValid) {
    throw new SignatureVerificationError('The signature does not match the message.');
  }
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > tolerance) {
    throw new SignatureVerificationError('The message is too old.');
  }

  const message = JSON.parse(payload.toString());

  return { id, type: message.type, timestamp: new Date(message.timestamp), data: message.data };
}

function header(headers: WebhookHeaders, name: string): string | undefined {
  if (headers instanceof Headers) {
    return headers.get(name) ?? undefined;
  }
  const value = Object.entries(headers).find(([key]) => key.toLowerCase() === name)?.[1];

  return Array.isArray(value) ? value[0] : value;
}
