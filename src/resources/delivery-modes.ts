import type { APIClient } from '../api-client.js';
import type { Carrier } from './parcels.js';

export interface DeliveryPrice {
  /** Two letters, such as "FR". */
  country: string;
  /** In grams. */
  maxWeight: number;
  /** What the buyer pays, in cents. */
  amount: number;
}

/** A way to deliver that the merchant offers at the checkout. */
export interface DeliveryMode {
  id: string;
  /** Send it in the `deliveryMode` of the order. */
  name: string;
  /** The delay, or another text for the buyer. */
  description: string | null;
  carrier: Carrier;
  /** The name of the carrier to show to the buyer. */
  carrierName: string;
  service: string;
  currency: string;
  /** The delivery is free from this amount of goods, in cents. */
  freeFrom: number | null;
  prices: DeliveryPrice[];
}

export interface Cart {
  /** Two letters, such as "FR". */
  country: string;
  /** Tells the French overseas territories apart when the country is France. */
  postalCode?: string;
  /** In grams. */
  weight: number;
  /** The amount of the goods, in cents. Without it, the delivery is never free. */
  goods?: number;
}

export class DeliveryModes {
  /** @internal */
  constructor(private readonly api: APIClient) {}

  /**
   * Gives the modes that the merchant offers. Keep a copy of them, and read them again when the event
   * `delivery_modes.updated` arrives.
   */
  async list(): Promise<DeliveryMode[]> {
    return (await this.api.page('/delivery-modes', {}, toDeliveryMode)).items;
  }
}

/**
 * Gives what the buyer pays, in cents.
 *
 * @returns Nothing when the mode does not go to this country, or when the cart is too heavy.
 */
export function priceOf(
  mode: Pick<DeliveryMode, 'prices' | 'freeFrom'>,
  { country, postalCode, weight, goods }: Cart,
): number | null {
  const destination = territory(country.toUpperCase(), postalCode);
  const price = mode.prices
    .filter((row) => row.country === destination && weight <= row.maxWeight)
    .sort((a, b) => a.maxWeight - b.maxWeight)[0];
  if (!price) {
    return null;
  }

  return mode.freeFrom !== null && goods !== undefined && goods >= mode.freeFrom ? 0 : price.amount;
}

const TERRITORIES: Record<string, string> = {
  '97133': 'BL',
  '97150': 'MF',
  '971': 'GP',
  '972': 'MQ',
  '973': 'GF',
  '974': 'RE',
  '975': 'PM',
  '976': 'YT',
  '986': 'WF',
  '987': 'PF',
  '988': 'NC',
};

/** A buyer can choose the country France for an overseas territory, which has its own prices. */
function territory(country: string, postalCode = ''): string {
  if (country !== 'FR') {
    return country;
  }
  const code = postalCode.replace(/\s/g, '');

  return TERRITORIES[code] ?? TERRITORIES[code.slice(0, 3)] ?? country;
}

function toDeliveryMode(raw: DeliveryMode): DeliveryMode {
  return {
    id: raw.id,
    name: raw.name,
    description: raw.description ?? null,
    carrier: raw.carrier,
    carrierName: raw.carrierName,
    service: raw.service,
    currency: raw.currency,
    freeFrom: raw.freeFrom ?? null,
    prices: raw.prices.map(({ country, maxWeight, amount }) => ({ country, maxWeight, amount })),
  };
}
