import { APIClient } from './api-client.js';
import { ShiplicoError } from './errors.js';
import { DeliveryModes } from './resources/delivery-modes.js';
import { Orders } from './resources/orders.js';
import { Parcels } from './resources/parcels.js';
import { PickupPoints } from './resources/pickup-points.js';
import { WebhookEndpoints } from './resources/webhook-endpoints.js';

const API_URL = 'https://api.shiplico.example';

export interface ShiplicoOptions {
  /** The key of the shop. The default is the environment variable SHIPLICO_KEY. */
  apiKey?: string;
  /** The language of the problems. */
  locale?: 'en' | 'fr';
  /** The number of new attempts after a failure. The default is 2. */
  maxRetries?: number;
  /** The time to wait for an answer, in milliseconds. The default is 30 seconds. */
  timeout?: number;
  /** Your own `fetch`, to set a proxy for example. */
  fetch?: typeof fetch;
  /** Another address of the API, for your tests. */
  baseUrl?: string;
}

/** Calls the API of Shiplico for one shop. */
export class Shiplico {
  readonly deliveryModes: DeliveryModes;
  readonly orders: Orders;
  readonly parcels: Parcels;
  readonly pickupPoints: PickupPoints;
  readonly webhookEndpoints: WebhookEndpoints;

  constructor({
    apiKey = globalThis.process?.env.SHIPLICO_KEY,
    locale,
    maxRetries = 2,
    timeout = 30_000,
    fetch: customFetch = fetch,
    baseUrl = API_URL,
  }: ShiplicoOptions = {}) {
    if (isPublic()) {
      throw new ShiplicoError(
        'The key opens the whole shop, so it must stay on your server. Call your own server from this page or application.',
      );
    }
    if (!apiKey) {
      throw new ShiplicoError('Give apiKey, or set SHIPLICO_KEY.');
    }
    const api = new APIClient({ apiKey, baseUrl, locale, maxRetries, timeout, fetch: customFetch });

    this.deliveryModes = new DeliveryModes(api);
    this.orders = new Orders(api);
    this.parcels = new Parcels(api);
    this.pickupPoints = new PickupPoints(api);
    this.webhookEndpoints = new WebhookEndpoints(api);
  }
}

/** A web page and a mobile application show their code, and the key with it, to everyone. */
function isPublic(): boolean {
  const { document, navigator } = globalThis as { document?: unknown; navigator?: { product?: string } };

  return document !== undefined || navigator?.product === 'ReactNative';
}
