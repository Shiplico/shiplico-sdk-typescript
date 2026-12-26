import { type APIClient, identifier } from '../api-client.js';
import type { Page } from '../page.js';

/** The API can add a value later, so any text is accepted. */
export type OrderStatus =
  'pending' | 'ready' | 'blocked' | 'processing' | 'labelled' | 'excluded' | (string & {});

export interface Recipient {
  name?: string | null;
  company?: string | null;
  line1?: string | null;
  line2?: string | null;
  postalCode?: string | null;
  city?: string | null;
  /** Two letters, for the United States and Canada. */
  state?: string | null;
  /** Two letters, such as "FR". */
  country?: string | null;
  phone?: string | null;
  email?: string | null;
}

/** An article of a parcel that needs a customs declaration. */
export interface Article {
  name: string;
  /** 1 when it is missing. */
  quantity?: number;
  /** The price of one unit without the taxes, in cents. */
  unitPrice?: number;
  /** The reference of the product in the shop. */
  reference?: string | null;
  /** The weight of one unit, in grams. */
  weight?: number | null;
  /** The code of the product in the customs tariff: 6, 8 or 10 digits. */
  hsCode?: string | null;
  /** The country where the product was made. Two letters, such as "FR". */
  origin?: string | null;
}

export interface OrderParams {
  /** The reference that you see in your shop. */
  reference: string;
  /** The delivery mode as the shop names it. A delivery rule links it to a service. */
  deliveryMode?: string;
  /** A decimal number written as a text, such as "1.6". */
  weight?: string | null;
  /** The unit of the shop when it is missing. */
  weightUnit?: 'kg' | 'g' | 'lb' | 'oz' | null;
  pickupPoint?: string | null;
  pickupNetwork?: 'colissimo' | 'mondial_relay' | 'gls' | 'dpd' | 'chronopost' | (string & {}) | null;
  /** Only if the order has shipped already. */
  trackingNumber?: string | null;
  /** Such as "2027-01-15T10:30:00+01:00". */
  placedAt?: string | null;
  recipient?: Recipient;
  /** Shiplico keeps them only for a parcel that needs a customs declaration. */
  articles?: Article[];
  /** The currency of the prices, such as "EUR". */
  currency?: string | null;
  /** What the buyer pays for the delivery without the taxes, in cents. */
  shippingPrice?: number | null;
}

export interface OrderListParams {
  status?: OrderStatus;
  reference?: string;
  page?: number;
  /** Up to 200. */
  itemsPerPage?: number;
}

/** What stops an order. The code never changes. The texts follow the locale of the client. */
export interface Problem {
  code: string;
  field: string;
  expected: string;
  action: string;
  blocking: boolean;
}

/** An order of the shop. The API never returns the address of the buyer. */
export interface Order {
  /** The identifier of the order in the shop. */
  id: string;
  reference: string;
  status: OrderStatus;
  problems: Problem[];
  /** The references of the parcels. */
  parcels: string[];
  placedAt: Date;
  importedAt: Date;
}

type RawOrder = Omit<Order, 'placedAt' | 'importedAt'> & { placedAt: string; importedAt: string };

export class Orders {
  /** @internal */
  constructor(private readonly api: APIClient) {}

  /**
   * Creates the order, or updates it if it exists. Sending the same order twice changes nothing.
   *
   * @param id The identifier of the order in the shop, without a slash.
   */
  async send(id: string, order: OrderParams): Promise<Order> {
    return toOrder(await this.api.request('PUT', `/orders/${encodeURIComponent(id)}`, order));
  }

  async retrieve(id: string): Promise<Order> {
    return toOrder(await this.api.request('GET', `/orders/${encodeURIComponent(id)}`));
  }

  list(params: OrderListParams = {}): Promise<Page<Order>> {
    return this.api.page('/orders', { ...params }, toOrder);
  }
}

function toOrder(raw: RawOrder): Order {
  return {
    id: raw.id,
    reference: raw.reference,
    status: raw.status,
    problems: raw.problems.map(({ code, field, expected, action, blocking }) => ({
      code,
      field,
      expected,
      action,
      blocking,
    })),
    parcels: raw.parcels.map(identifier),
    placedAt: new Date(raw.placedAt),
    importedAt: new Date(raw.importedAt),
  };
}
