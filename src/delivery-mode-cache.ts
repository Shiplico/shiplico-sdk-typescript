import type { DeliveryMode, DeliveryModes } from './resources/delivery-modes.js';

export interface DeliveryModeCacheOptions {
  /** The age from which the copy is read again, in milliseconds. The default is ten minutes. */
  maxAge?: number;
}

const RETRY_DELAY = 60_000;

/**
 * Keeps the delivery modes in the memory of the process, so the checkout does not wait for the API.
 *
 * When the API does not answer, the checkout keeps the old modes.
 */
export class DeliveryModeCache {
  private readonly maxAge: number;
  private modes?: DeliveryMode[];
  private expiresAt = 0;
  private pending?: Promise<DeliveryMode[]>;

  constructor(
    private readonly shiplico: { deliveryModes: Pick<DeliveryModes, 'list'> },
    { maxAge = 600_000 }: DeliveryModeCacheOptions = {},
  ) {
    this.maxAge = maxAge;
  }

  async list(): Promise<DeliveryMode[]> {
    if (this.modes && Date.now() < this.expiresAt) {
      return this.modes;
    }
    try {
      // The buyers who arrive at the same time share one call.
      return await (this.pending ??= this.refresh().finally(() => (this.pending = undefined)));
    } catch (error) {
      if (!this.modes) {
        throw error;
      }
      this.expiresAt = Date.now() + RETRY_DELAY;

      return this.modes;
    }
  }

  /** Reads the modes now. Call it when the event `delivery_modes.updated` arrives. */
  async refresh(): Promise<DeliveryMode[]> {
    this.modes = await this.shiplico.deliveryModes.list();
    this.expiresAt = Date.now() + this.maxAge;

    return this.modes;
  }
}
