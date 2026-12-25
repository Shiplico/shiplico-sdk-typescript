import { Shiplico, type ShiplicoOptions } from '../src/index.js';

export const ORDER = {
  '@id': '/orders/1001',
  '@type': 'Order',
  id: '1001',
  reference: 'CMD-1001',
  status: 'blocked',
  problems: [
    {
      '@type': 'Problem',
      code: 'phone_missing',
      field: 'Phone',
      expected: 'A number that works',
      action: 'Ask the buyer for the number.',
      blocking: true,
    },
  ],
  parcels: ['/parcels/K7M2PQ9XWA'],
  placedAt: '2027-01-15T10:30:00+01:00',
  importedAt: '2027-01-15T10:31:00+01:00',
};

export function answer(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  const content = body === null ? null : typeof body === 'string' ? body : JSON.stringify(body);

  return new Response(content, { status, headers });
}

/** A client that gets prepared answers and keeps the requests. */
export function fakeClient(answers: (Response | Error)[], options: ShiplicoOptions = {}) {
  const requests: Request[] = [];
  const client = new Shiplico({
    apiKey: 'shiplico_test',
    baseUrl: 'https://api.example.com/',
    fetch: async (url, init) => {
      requests.push(new Request(url as string, init));
      const next = answers.shift();
      if (!next) {
        throw new Error('No answer is left.');
      }
      if (next instanceof Error) {
        throw next;
      }

      return next;
    },
    ...options,
  });

  return { client, requests };
}
