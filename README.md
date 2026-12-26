# Shiplico TypeScript SDK

[![CI](https://github.com/Shiplico/shiplico-sdk-typescript/actions/workflows/ci.yml/badge.svg)](https://github.com/Shiplico/shiplico-sdk-typescript/actions/workflows/ci.yml)
[![License](https://img.shields.io/github/license/Shiplico/shiplico-sdk-typescript)](LICENSE)

The Shiplico TypeScript library calls the API of Shiplico from a server written in TypeScript or JavaScript. It covers the two parts of a delivery:

- **At the checkout**: it lists the carriers of the shop, with the delay and the price for each buyer.
- **After the payment**: it sends the orders, then reads their problems, their parcels and their tracking numbers.

It also finds the pickup points and checks the signature of the webhooks.

The API cannot create a label: a person confirms each batch in Shiplico.

## Requirements

- Node.js 22 or later. The library has no dependency.
- A Shiplico plan that includes the API: Pro, Business or Scale.

The library does not run in a web page or in React Native, and it throws an error there. The key opens the whole shop, so it must stay on your server.

## Installation

```bash
npm install @shiplico/sdk
```

## Usage

Create a key under **API keys** in Shiplico.

```ts
import { Shiplico } from '@shiplico/sdk';

const shiplico = new Shiplico({
  apiKey: process.env.SHIPLICO_KEY, // This is the default and can be left out.
});

const order = await shiplico.orders.send('1001', {
  reference: 'CMD-1001',
  deliveryMode: 'Express',
  weight: '1.6',
  weightUnit: 'kg',
  recipient: {
    name: 'Alix Exemple',
    line1: '1 rue des Essais',
    postalCode: '76600',
    city: 'Le Havre',
    country: 'FR',
    email: 'client@example.com',
  },
});

for (const problem of order.problems) {
  console.log(`${problem.field}: ${problem.action}`);
}
```

The [examples](examples) folder has complete files.

## Checkout

The merchant chooses the delivery modes, their countries and their prices under **Delivery modes** in Shiplico. Your checkout shows the ones that go to the buyer. The weight is in grams, and the amounts are in cents.

```ts
import { priceOf } from '@shiplico/sdk';

const cart = { country: 'CH', postalCode: '8001', weight: 800, goods: 4500 };
const modes = await shiplico.deliveryModes.list();

const offers = modes
  .map((mode) => ({
    name: mode.name, // "Express delivery"
    carrier: mode.carrierName, // "DHL Express"
    delay: mode.description, // "1 to 2 working days"
    price: priceOf(mode, cart), // 2990
  }))
  .filter((offer) => offer.price !== null);
```

`priceOf()` gives `null` when the mode does not go to the country, or when the cart is too heavy. The price is 0 when the goods reach the amount of the free delivery. The postal code tells the French overseas territories apart, because each one has its own prices. Show only the modes in the currency of the cart.

Keep a copy of the list, so the checkout does not wait for the API. `DeliveryModeCache` keeps it in the memory of the process for ten minutes, also when the API does not answer:

```ts
import { DeliveryModeCache } from '@shiplico/sdk';

const cache = new DeliveryModeCache(shiplico);

await cache.list();
```

The [webhook](#webhooks) `delivery_modes.updated` tells you that the modes changed: call `cache.refresh()`. When the buyer pays, send the `name` of the mode in the field `deliveryMode` of the order: Shiplico then knows the carrier and the service of the label.

The price does not include the customs duties of the destination country.

## Orders

`send()` creates the order, or updates it if it exists. The first argument is the identifier of the order in your shop, without a slash. You can send the same order twice: the second call changes nothing.

```ts
const order = await shiplico.orders.retrieve('1001');
```

An order that is in a batch, has a label or is excluded cannot change: `send()` throws a `ConflictError`.

### Pickup points

When the buyer chose a service with a pickup point, find the points near their address. The weight is in grams.

```ts
const points = await shiplico.pickupPoints.list({
  deliveryMode: 'Pickup point',
  country: 'FR',
  postalCode: '76600',
  weight: 1600,
});

await shiplico.orders.send('1001', {
  ...order,
  pickupPoint: points[0].id,
  pickupNetwork: points[0].network,
});
```

The delivery mode is the one of your shop. A delivery rule in Shiplico must link it to a service with a pickup point. Some carriers do not give the position of the points.

### Customs

A parcel that leaves the European Union needs a customs declaration. Send the articles of the order, and Shiplico makes the declaration. The prices are in cents, without the taxes. The weight is the one of one unit, in grams.

```ts
await shiplico.orders.send('1002', {
  reference: 'CMD-1002',
  recipient: { country: 'CH' /* ... */ },
  currency: 'EUR',
  shippingPrice: 1290,
  articles: [
    {
      name: 'Soap',
      quantity: 2,
      unitPrice: 650,
      reference: 'SOAP',
      weight: 100,
      hsCode: '340111',
      origin: 'FR',
    },
  ],
});
```

`hsCode` and `origin` are optional. When they are missing, the merchant fills them in once for each `reference`. Shiplico does not keep the articles of the other orders.

## Parcels

```ts
for await (const parcel of await shiplico.parcels.list({
  status: 'labelled',
  labelledAt: { after: '2027-01-01' },
})) {
  console.log(parcel.order, parcel.trackingNumber);
}
```

When `parcel.simulated` is `true`, the label is a specimen: do not send its number to the buyer.

## Auto-pagination

A `for await` goes through all the pages and asks for them one by one. To read one page only, use its items:

```ts
const page = await shiplico.orders.list({ status: 'blocked', page: 2, itemsPerPage: 100 });

console.log(page.totalItems, page.items);
```

## Webhooks

Add an address under **Webhooks** in Shiplico, or with the API. The secret is given only once:

```ts
const { secret } = await shiplico.webhookEndpoints.create({
  url: 'https://www.my-shop.com/shiplico',
  events: ['label.created'],
});
```

On the page that receives the messages, check the signature before you trust the content. Give the body exactly as you received it:

```ts
import express from 'express';
import { constructEvent } from '@shiplico/sdk';

app.post('/shiplico', express.raw({ type: '*/*' }), (request, response) => {
  const event = constructEvent(request.body, request.headers, secret);

  if (event.type === 'label.created') {
    console.log(event.data.trackingNumber);
  }
  response.sendStatus(204);
});
```

`constructEvent()` throws a `SignatureVerificationError` when the message does not come from Shiplico or is more than five minutes old. Answer with the status 401 in this case.

The same message can arrive twice. Its `event.id` stays the same, so save it and ignore the second one.

## Handling errors

Every error extends `ShiplicoError`.

| Error                        | Cause                                                                                   |
| ---------------------------- | --------------------------------------------------------------------------------------- |
| `InvalidRequestError`        | A field is unknown, too long or badly written. `violations` names the fields            |
| `AuthenticationError`        | The key is missing, unknown or revoked                                                  |
| `PermissionError`            | The plan of the shop does not include the API                                           |
| `NotFoundError`              | The shop has no such order, parcel or address                                           |
| `ConflictError`              | The order cannot change any more, or the shop has too many webhook addresses            |
| `RateLimitError`             | The shop made more than 600 calls in one minute. `retryAfter` gives the seconds to wait |
| `APIError`                   | Another error of the API. It is also the parent of the errors above                     |
| `APIConnectionError`         | The API did not answer                                                                  |
| `SignatureVerificationError` | A webhook does not come from Shiplico, or it is too old                                 |

## Configuration

| Option       | Content                                                                                                                                       |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `locale`     | The language of the problems: `en` or `fr`                                                                                                    |
| `maxRetries` | The number of new attempts after a network failure, an error of the server or a 429 answer that asks for 10 seconds at most. The default is 2 |
| `timeout`    | The time to wait for an answer, in milliseconds. The default is 30 seconds                                                                    |
| `fetch`      | Your own `fetch`, to set a proxy for example                                                                                                  |

The creation of a webhook address is not sent again after a failure, because it could make a duplicate.

## Documentation

The documentation of Shiplico describes each field of the API and each event of the webhooks, on the pages **API** and **Webhooks**.

## Development

```bash
npm install
npm test
npm run typecheck
npm run format
```

To run the examples, build the library with `npm run build`, then put your key in `SHIPLICO_KEY`.

### Release

The commits follow [Conventional Commits](https://www.conventionalcommits.org/). To publish a version, merge `main` into `stable`:

```bash
git switch stable
git merge main
git push
```

GitHub runs the tests, then chooses the number from the commits: `fix` changes `0.0.1`, `feat` changes `0.1.0`, and `feat!` changes `1.0.0`. It writes the changelog, creates the release and publishes the package on npm.

## License

The library is available under the [MIT License](LICENSE).
