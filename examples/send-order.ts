// Sends an order, then shows what to correct: node examples/send-order.ts
import { Shiplico } from '@shiplico/sdk';

const shiplico = new Shiplico();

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

console.log(`${order.reference}: ${order.status}`);
for (const problem of order.problems) {
  console.log(`- ${problem.field}: ${problem.action}`);
}
