import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import test from 'node:test';

// Run against the migrated docker-compose backend: node --test test/call-notifications.mjs
const base = process.env.TEST_BASE_URL ?? 'http://localhost:8080';
const suffix = randomBytes(8).toString('hex');
const emails = [
  `notifications-${suffix}@example.com`,
  `notifications-other-${suffix}@example.com`,
];
const username = `notification-fixture-${suffix}`;
const run = (source, ...args) =>
  execFileSync(
    'docker',
    [
      'compose',
      'exec',
      '-T',
      'backend',
      'node',
      '--input-type=module',
      '-e',
      source,
      ...args,
    ],
    { encoding: 'utf8' },
  ).trim();
const database = (source, ...args) =>
  JSON.parse(
    run(
      `
  import { PrismaClient } from '@prisma/client';
  const db = new PrismaClient();
  try { ${source} } finally { await db.$disconnect(); }
`,
      ...args,
    ),
  );
const register = (email) =>
  JSON.parse(
    run(
      `
  const r = await fetch('http://127.0.0.1:3000/api/auth/register', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: process.argv[1], password: 'Demo@1234' }),
  });
  console.log(JSON.stringify({ status: r.status, cookie: r.headers.get('set-cookie')?.split(';')[0] }));
`,
      email,
    ),
  );
async function call(path, cookie, body) {
  const response = await fetch(`${base}/api/bookings${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      ...(cookie ? { Cookie: cookie } : {}),
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, data: await response.json() };
}

test('notification preferences are scoped, timed, independent and purged on cancellation', async () => {
  try {
    const owner = register(emails[0]);
    const stranger = register(emails[1]);
    assert.equal(owner.status, 201);
    assert.equal(stranger.status, 201);
    const ids = database(
      `
      const user = await db.user.findUniqueOrThrow({ where: { email: process.argv[1] } });
      const participant = await db.bookingParticipant.create({ data: { displayName: 'Fixture', username: process.argv[2], participantType: 'FAN' } });
      const now = Date.now();
      async function make(status, start) {
        return db.booking.create({ data: { creatorId: user.id, participantId: participant.id, status,
          callType: 'VIDEO', durationMinutes: 30, scheduledStartAt: new Date(start),
          scheduledEndAt: new Date(start + 1800000), amountMinorUnits: 10000 } });
      }
      const upcoming = await make('ACCEPTED', now + 86400000);
      const pending = await make('PENDING', now + 2 * 86400000);
      const ended = await make('ACCEPTED', now - 3600000);
      console.log(JSON.stringify({ upcoming: upcoming.id, pending: pending.id, ended: ended.id }));
    `,
      emails[0],
      username,
    );
    const path = `/${ids.upcoming}/notification-preference`;
    const upcoming = { type: 'UPCOMING', action: 'remind' };
    assert.equal((await call('/notification-preferences')).status, 401);
    assert.equal((await call(path, undefined, upcoming)).status, 401);
    assert.equal((await call(path, stranger.cookie, upcoming)).status, 404);
    assert.deepEqual(
      (await call('/notification-preferences', stranger.cookie)).data
        .preferences,
      [],
    );
    assert.equal(
      (await call(path, owner.cookie, { ...upcoming, extra: true })).status,
      400,
    );
    assert.equal(
      (
        await call(
          `/${ids.pending}/notification-preference`,
          owner.cookie,
          upcoming,
        )
      ).status,
      409,
    );
    assert.equal(
      (
        await call(
          `/${ids.ended}/notification-preference`,
          owner.cookie,
          upcoming,
        )
      ).status,
      409,
    );
    assert.equal(
      (await call(path, owner.cookie, { type: 'LIVE', action: 'dismiss' }))
        .status,
      409,
    );
    const first = await call(path, owner.cookie, upcoming);
    assert.equal(first.status, 200);
    assert.equal(
      Date.parse(first.data.preference.remindAt) -
        Date.parse(first.data.serverTime),
      300000,
    );
    assert.equal(first.data.preference.dismissedAt, null);
    const second = await call(path, owner.cookie, upcoming);
    assert.equal(second.status, 200);
    assert.equal(
      Date.parse(second.data.preference.remindAt) -
        Date.parse(second.data.serverTime),
      300000,
    );
    const dismissed = await call(path, owner.cookie, {
      type: 'UPCOMING',
      action: 'dismiss',
    });
    assert.equal(dismissed.status, 200);
    assert.equal(dismissed.data.preference.remindAt, null);
    assert.equal(
      dismissed.data.preference.dismissedAt,
      dismissed.data.serverTime,
    );
    const again = await call(path, owner.cookie, upcoming);
    assert.equal(again.data.preference.dismissedAt, null);
    assert.equal(
      (await call('/notification-preferences', owner.cookie)).data.preferences
        .length,
      1,
    );
    // Move the call into progress without changing its identity or the UPCOMING preference.
    database(
      `
      const start = new Date(Date.now() - 60000);
      await db.booking.update({ where: { id: process.argv[1] }, data: { scheduledStartAt: start, scheduledEndAt: new Date(start.getTime() + 1800000) } });
      console.log('null');
    `,
      ids.upcoming,
    );
    assert.equal((await call(path, owner.cookie, upcoming)).status, 409);
    assert.equal(
      (await call(path, owner.cookie, { type: 'LIVE', action: 'remind' }))
        .status,
      409,
    );
    const live = await call(path, owner.cookie, {
      type: 'LIVE',
      action: 'dismiss',
    });
    assert.equal(live.status, 200);
    assert.equal(live.data.preference.dismissedAt, live.data.serverTime);
    const list = await call('/notification-preferences', owner.cookie);
    assert.equal(list.status, 200);
    assert.equal(list.data.preferences.length, 2);
    assert.equal(
      list.data.preferences.find((p) => p.type === 'UPCOMING').remindAt,
      again.data.preference.remindAt,
    );
    assert.equal(
      list.data.preferences.find((p) => p.type === 'LIVE').dismissedAt,
      live.data.serverTime,
    );
    // Restore future timing so cancellation exercises its transaction.
    database(
      `
      const start = new Date(Date.now() + 86400000);
      await db.booking.update({ where: { id: process.argv[1] }, data: { scheduledStartAt: start, scheduledEndAt: new Date(start.getTime() + 1800000) } });
      console.log('null');
    `,
      ids.upcoming,
    );
    assert.equal(
      (await call(`/${ids.upcoming}/cancel`, owner.cookie, {})).status,
      200,
    );
    assert.deepEqual(
      (await call('/notification-preferences', owner.cookie)).data.preferences,
      [],
    );
    assert.equal(
      database(
        `console.log(JSON.stringify(await db.callNotificationPreference.count({ where: { bookingId: process.argv[1] } })));`,
        ids.upcoming,
      ),
      0,
    );
    assert.equal((await call(path, owner.cookie, upcoming)).status, 409);
    assert.ok(
      !Number.isNaN(
        Date.parse((await call('/dashboard', owner.cookie)).data.serverTime),
      ),
    );
  } finally {
    database(
      `
      await db.user.deleteMany({ where: { email: { in: [process.argv[1], process.argv[2]] } } });
      await db.bookingParticipant.deleteMany({ where: { username: process.argv[3] } });
      console.log('null');
    `,
      ...emails,
      username,
    );
  }
});
