// Shows the tracking numbers of the last seven days: node examples/list-tracking-numbers.ts
import { Shiplico } from '@shiplico/sdk';

const shiplico = new Shiplico();
const lastWeek = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();

for await (const parcel of await shiplico.parcels.list({
  status: 'labelled',
  labelledAt: { after: lastWeek },
})) {
  console.log(parcel.order, parcel.carrierName, parcel.trackingNumber, parcel.simulated ? '(specimen)' : '');
}
