import { APIClient } from './api-client.js';
import { ShiplicoError } from './errors.js';
import { Orders } from './resources/orders.js';
import { Parcels } from './resources/parcels.js';
import { WebhookEndpoints } from './resources/webhook-endpoints.js';

export interface ShiplicoOptions {
  /** The key of the shop. The default is the environment variable SHIPLICO_KEY. */
  apiKey?: string;
  /** The address of Shiplico, with "api." in front of its name. The default is SHIPLICO_API. */
  baseUrl?: string;
  /** The language of the problems. */
  locale?: 'en' | 'fr';
  /** The number of new attempts after a failure. The default is 2. */
  maxRetries?: number;
  /** The time to wait for an answer, in milliseconds. The default is 30 seconds. */
  timeout?: number;
  /** Your own `fetch`, to set a proxy for example. */
  fetch?: typeof fetch;
}

/** Calls the API of Shiplico for one shop. */
export class Shiplico {
  readonly orders: Orders;
  readonly parcels: Parcels;
  readonly webhookEndpoints: WebhookEndpoints;

  constructor({
    apiKey = globalThis.process?.env.SHIPLICO_KEY,
    baseUrl = globalThis.process?.env.SHIPLICO_API,
    locale,
    maxRetries = 2,
    timeout = 30_000,
    fetch: customFetch = fetch,
  }: ShiplicoOptions = {}) {
    if (isPublic()) {
      throw new ShiplicoError(
        'The key opens the whole shop, so it must stay on your server. Call your own server from this page or application.',
      );
    }
    if (!apiKey || !baseUrl) {
      throw new ShiplicoError('Give apiKey and baseUrl, or set SHIPLICO_KEY and SHIPLICO_API.');
    }
    const api = new APIClient({ apiKey, baseUrl, locale, maxRetries, timeout, fetch: customFetch });

    this.orders = new Orders(api);
    this.parcels = new Parcels(api);
    this.webhookEndpoints = new WebhookEndpoints(api);
  }
}

/** A web page and a mobile application show their code, and the key with it, to everyone. */
function isPublic(): boolean {
  const { document, navigator } = globalThis as { document?: unknown; navigator?: { product?: string } };

  return document !== undefined || navigator?.product === 'ReactNative';
}
