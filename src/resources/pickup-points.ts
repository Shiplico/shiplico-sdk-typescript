import type { APIClient } from '../api-client.js';

export interface PickupPointListParams {
  /** The delivery mode as the shop names it. A delivery rule must link it to a service with a pickup point. */
  deliveryMode: string;
  /** Two letters, such as "FR". */
  country: string;
  postalCode: string;
  city?: string;
  /** The weight of the parcel, in grams. */
  weight?: number;
}

export interface PickupPoint {
  /** Send it in the `pickupPoint` of the order. */
  id: string;
  /** Send it in the `pickupNetwork` of the order. */
  network: string;
  name: string;
  address: string;
  postalCode: string;
  city: string;
  /** Some carriers do not give the position. */
  latitude: number | null;
  longitude: number | null;
}

export class PickupPoints {
  /** @internal */
  constructor(private readonly api: APIClient) {}

  /** Finds the open points near an address, with the contract of the merchant. */
  async list(params: PickupPointListParams): Promise<PickupPoint[]> {
    return (await this.api.page('/pickup-points', { ...params }, toPickupPoint)).items;
  }
}

function toPickupPoint(raw: PickupPoint): PickupPoint {
  return {
    id: raw.id,
    network: raw.network,
    name: raw.name,
    address: raw.address,
    postalCode: raw.postalCode,
    city: raw.city,
    latitude: raw.latitude ?? null,
    longitude: raw.longitude ?? null,
  };
}
