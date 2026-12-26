export { Shiplico, Shiplico as default, type ShiplicoOptions } from './client.js';
export * from './errors.js';
export { Page } from './page.js';
export type {
  Article,
  Order,
  OrderListParams,
  OrderParams,
  OrderStatus,
  Problem,
  Recipient,
} from './resources/orders.js';
export type { Carrier, Parcel, ParcelListParams, ParcelStatus } from './resources/parcels.js';
export type { PickupPoint, PickupPointListParams } from './resources/pickup-points.js';
export type { WebhookEndpoint, WebhookEndpointParams } from './resources/webhook-endpoints.js';
export * from './webhooks.js';
