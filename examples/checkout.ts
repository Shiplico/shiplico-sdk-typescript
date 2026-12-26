// Shows what a buyer can choose at the checkout: node examples/checkout.ts CH 800 4500
import { priceOf, Shiplico } from '@shiplico/sdk';

const [country = 'FR', weight = '800', goods = '4500'] = process.argv.slice(2);
const shiplico = new Shiplico();

for (const mode of await shiplico.deliveryModes.list()) {
  const price = priceOf(mode, { country, weight: Number(weight), goods: Number(goods) });
  if (price !== null) {
    console.log(mode.name, mode.carrierName, mode.description ?? '', price / 100, mode.currency);
  }
}
