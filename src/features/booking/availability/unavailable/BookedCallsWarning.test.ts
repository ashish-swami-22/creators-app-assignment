import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';

test('booked calls warning renders actual conflicts in the creator time zone', async () => {
  const server = await createServer({
    configFile: false,
    server: { middlewareMode: true },
    optimizeDeps: { noDiscovery: true, include: [] },
    resolve: { alias: { '@': fileURLToPath(new URL('../../../../', import.meta.url)) } },
    appType: 'custom',
  });
  try {
    const { BookedCallsWarning } = await server.ssrLoadModule(
      '/src/features/booking/availability/unavailable/UnavailableDaysCard.tsx',
    );
    assert.equal(
      renderToStaticMarkup(
        createElement(BookedCallsWarning, {
          conflicts: [],
          timezone: 'America/Los_Angeles',
        }),
      ),
      '',
    );
    const html = renderToStaticMarkup(
      createElement(BookedCallsWarning, {
        timezone: 'America/Los_Angeles',
        conflicts: [
          {
            id: 'fixture-1',
            name: 'Alex',
            startsAt: '2026-10-22T01:00:00Z',
            kind: 'Video',
          },
        ],
      }),
    );
    assert.match(html, /1 booked call falls on these days/);
    assert.match(html, /Alex/);
    assert.match(html, /Wed, Oct 21, 6:00 PM/);
    assert.match(html, /Video/);
    assert.match(html, /These calls stay booked/);
  } finally {
    await server.close();
  }
});
