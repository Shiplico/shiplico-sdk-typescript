import { type APIClient, identifier } from '../api-client.js';
import type { Page } from '../page.js';

/** The API can add a value later, so any text is accepted. */
export type ParcelStatus =
  'draft' | 'requested' | 'labelled' | 'refused' | 'uncertain' | 'cancelled' | (string & {});

/** The API can add a value later, so any text is accepted. */
export type Carrier =
  | 'ups'
  | 'fedex'
  | 'dhl_express'
  | 'gls'
  | 'mondial_relay'
  | 'colissimo'
  | 'dpd'
  | 'chronopost'
  | (string & {});

export interface ParcelListParams {
  status?: ParcelStatus;
  trackingNumber?: string;
  /** The dates of the labels, such as "2027-01-01". */
  labelledAt?: { after?: string; before?: string };
  page?: number;
  /** Up to 200. */
  itemsPerPage?: number;
}

/** A parcel and its tracking number. */
export interface Parcel {
  reference: string;
  /** The identifier of the order in the shop. */
  order: string;
  status: ParcelStatus;
  carrier: Carrier;
  /** The name to show to the buyer. */
  carrierName: string;
  service: string;
  /** In grams. */
  weight: number;
  trackingNumber: string | null;
  /** The page of the carrier. */
  trackingUrl: string | null;
  /** The page of the shop for the buyer, when the shop has one. */
  trackingPage: string | null;
  /** The buyer sends this parcel back to the shop. */
  isReturn: boolean;
  /** The label is a specimen: do not send its number to the buyer. */
  simulated: boolean;
  labelledAt: Date | null;
}

type RawParcel = Omit<Parcel, 'trackingNumber' | 'trackingUrl' | 'trackingPage' | 'labelledAt'> & {
  trackingNumber?: string;
  trackingUrl?: string;
  trackingPage?: string;
  labelledAt?: string;
};

export class Parcels {
  /** @internal */
  constructor(private readonly api: APIClient) {}

  async retrieve(reference: string): Promise<Parcel> {
    return toParcel(await this.api.request('GET', `/parcels/${encodeURIComponent(reference)}`));
  }

  list({ labelledAt, ...params }: ParcelListParams = {}): Promise<Page<Parcel>> {
    const query = {
      ...params,
      'labelledAt[after]': labelledAt?.after,
      'labelledAt[before]': labelledAt?.before,
    };

    return this.api.page('/parcels', query, toParcel);
  }
}

function toParcel(raw: RawParcel): Parcel {
  return {
    reference: raw.reference,
    order: identifier(raw.order),
    status: raw.status,
    carrier: raw.carrier,
    carrierName: raw.carrierName,
    service: raw.service,
    weight: raw.weight,
    trackingNumber: raw.trackingNumber ?? null,
    trackingUrl: raw.trackingUrl ?? null,
    trackingPage: raw.trackingPage ?? null,
    isReturn: raw.isReturn,
    simulated: raw.simulated,
    labelledAt: raw.labelledAt ? new Date(raw.labelledAt) : null,
  };
}
