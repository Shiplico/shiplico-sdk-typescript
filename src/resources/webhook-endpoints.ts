import type { APIClient } from '../api-client.js';
import type { WebhookEventType } from '../webhooks.js';

export interface WebhookEndpointParams {
  /** A page of your server that starts with https://. */
  url: string;
  events: Exclude<WebhookEventType, 'ping'>[];
}

/** An address of your server that receives the events of the shop. */
export interface WebhookEndpoint {
  id: string;
  url: string;
  events: WebhookEventType[];
  /** Shiplico stops after several failed attempts. */
  paused: boolean;
  deliveredAt: Date | null;
  failedAt: Date | null;
}

type RawEndpoint = Omit<WebhookEndpoint, 'deliveredAt' | 'failedAt'> & {
  deliveredAt?: string;
  failedAt?: string;
};

export class WebhookEndpoints {
  /** @internal */
  constructor(private readonly api: APIClient) {}

  /** The answer holds the secret. The API does not give it again. */
  async create(endpoint: WebhookEndpointParams): Promise<WebhookEndpoint & { secret: string }> {
    const raw = await this.api.request<RawEndpoint & { secret: string }>(
      'POST',
      '/webhook-endpoints',
      endpoint,
    );

    return { ...toEndpoint(raw), secret: raw.secret };
  }

  async retrieve(id: string): Promise<WebhookEndpoint> {
    return toEndpoint(await this.api.request('GET', `/webhook-endpoints/${encodeURIComponent(id)}`));
  }

  /** Replaces the address and its events. A paused address starts again. */
  async update(id: string, endpoint: WebhookEndpointParams): Promise<WebhookEndpoint> {
    return toEndpoint(
      await this.api.request('PUT', `/webhook-endpoints/${encodeURIComponent(id)}`, endpoint),
    );
  }

  async delete(id: string): Promise<void> {
    await this.api.request('DELETE', `/webhook-endpoints/${encodeURIComponent(id)}`);
  }

  async list(): Promise<WebhookEndpoint[]> {
    return (await this.api.page('/webhook-endpoints', {}, toEndpoint)).items;
  }
}

function toEndpoint(raw: RawEndpoint): WebhookEndpoint {
  return {
    id: raw.id,
    url: raw.url,
    events: raw.events,
    paused: raw.paused,
    deliveredAt: raw.deliveredAt ? new Date(raw.deliveredAt) : null,
    failedAt: raw.failedAt ? new Date(raw.failedAt) : null,
  };
}
