// A server that receives the webhooks of Shiplico: node examples/webhook.ts
import { createServer } from 'node:http';
import { text } from 'node:stream/consumers';

import { SignatureVerificationError, constructEvent } from '@shiplico/sdk';

const secret = process.env.SHIPLICO_WEBHOOK_SECRET ?? '';

createServer(async (request, response) => {
  try {
    const event = constructEvent(await text(request), request.headers, secret);
    // The same message can arrive twice: save event.id and ignore the second one.
    if (event.type === 'label.created' && !event.data.simulated) {
      console.log(`${event.data.order.reference} leaves with the number ${event.data.trackingNumber}`);
    }
    response.writeHead(204).end();
  } catch (error) {
    response.writeHead(error instanceof SignatureVerificationError ? 401 : 500).end();
  }
}).listen(3000);
