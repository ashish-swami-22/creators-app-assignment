import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import test from 'node:test';

// Run against the migrated docker-compose backend: node --test test/booking-lifecycle.mjs
const base = process.env.TEST_BASE_URL ?? 'http://localhost:8080';
const suffix = randomBytes(8).toString('hex');
const ownerEmail = `lifecycle-${suffix}@example.com`;
const strangerEmail = `lifecycle-other-${suffix}@example.com`;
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
function register(email) {
  return JSON.parse(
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
}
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
const decline = {
  reason: "I'm not available then",
  message: 'Sorry',
  includeBookingLink: true,
};

test('booking lifecycle is isolated, atomic and audited', async () => {
  let ids;
  try {
    const owner = register(ownerEmail);
    const stranger = register(strangerEmail);
    assert.equal(owner.status, 201);
    assert.equal(stranger.status, 201);
    ids = database(
      `
      const user = await db.user.findUniqueOrThrow({ where: { email: process.argv[1] } });
      await db.bookingAvailability.create({ data: { userId: user.id, timezone: 'Asia/Kolkata', breakMinutes: 15, bookAheadDays: 45 } });
      const participant = await db.bookingParticipant.create({ data: { displayName: 'Fixture', username: process.argv[2], participantType: 'FAN' } });
      const now = Date.now(), start = now + 5 * 86400000;
      async function make(status, at, createdAt = now, paymentStatus = 'HELD') {
        return db.booking.create({ data: {
          creatorId: user.id, participantId: participant.id, status, callType: 'VIDEO', durationMinutes: 30,
          scheduledStartAt: new Date(at), scheduledEndAt: new Date(at + 1800000), createdAt: new Date(createdAt),
          amountMinorUnits: 10000, currency: 'INR',
          payment: { create: { status: paymentStatus, amountMinorUnits: 10000, currency: 'INR' } },
        } });
      }
      const a = await make('PENDING', start);
      const conflict = await make('PENDING', start + 35 * 60000);
      const expired = await make('PENDING', start + 3 * 86400000, now - 49 * 3600000);
      const undo = await make('PENDING', start + 86400000);
      const late = await make('PENDING', start + 2 * 86400000);
      const released = await make('PENDING', start + 4 * 86400000, now, 'RELEASED');
      const refunded = await make('PENDING', start + 5 * 86400000, now, 'REFUNDED');
      const conflictUndo = await make('PENDING', start + 7 * 86400000);
      const conflictWinner = await make('PENDING', start + 7 * 86400000 + 600000);
      const expiringUndo = await make('PENDING', start + 8 * 86400000);
      const failedRefund = await make('PENDING', start + 9 * 86400000);
      const started = await make('ACCEPTED', now - 60000);
      const completed = await make('COMPLETED', Date.UTC(2020, 0, 31, 20), now - 3 * 86400000, 'RELEASED');
      await make('COMPLETED', Date.UTC(2020, 0, 31, 20), now - 3 * 86400000, 'HELD');
      console.log(JSON.stringify({ participant: participant.id, a: a.id, conflict: conflict.id, expired: expired.id, undo: undo.id, late: late.id, released: released.id, refunded: refunded.id, conflictUndo: conflictUndo.id, conflictWinner: conflictWinner.id, expiringUndo: expiringUndo.id, failedRefund: failedRefund.id, started: started.id, completed: completed.id }));
    `,
      ownerEmail,
      `fixture-${suffix}`,
    );
    const dashboard = await call('/dashboard', owner.cookie);
    assert.equal(dashboard.status, 200);
    assert.equal(dashboard.data.bookAheadDays, 45);
    assert.deepEqual(dashboard.data.monthlyEarnings, [
      { month: '2020-02', currency: 'INR', amountMinorUnits: 10000 },
    ]);
    assert.equal((await call(`/${ids.a}/accept`, undefined, {})).status, 401);
    assert.equal(
      (await call(`/${ids.a}/accept`, stranger.cookie, {})).status,
      404,
    );
    assert.equal(
      (await call(`/${ids.a}/cancel`, stranger.cookie, {})).status,
      404,
    );
    assert.equal(
      (await call(`/${ids.expired}/decline`, owner.cookie, decline)).status,
      409,
    );
    assert.equal(
      (await call(`/${ids.expired}/accept`, owner.cookie, {})).status,
      409,
    );
    assert.equal(
      (await call(`/${ids.started}/cancel`, owner.cookie, {})).status,
      409,
    );
    const actionStartedAt = Date.now();
    const [accepted, duplicate] = await Promise.all([
      call(`/${ids.a}/accept`, owner.cookie, {}),
      call(`/${ids.a}/accept`, owner.cookie, {}),
    ]);
    assert.deepEqual([accepted.status, duplicate.status].sort(), [200, 409]);
    assert.equal(
      (await call(`/${ids.a}/cancel`, stranger.cookie, {})).status,
      404,
    );
    assert.equal(
      (await call('/cancel-upcoming', stranger.cookie, { bookingIds: [ids.a] }))
        .status,
      409,
    );
    assert.equal(
      (await call(`/${ids.a}`, owner.cookie)).data.status,
      'ACCEPTED',
    );
    assert.equal(
      (await call(`/${ids.conflict}/accept`, owner.cookie, {})).status,
      409,
    );
    assert.equal(
      (await call(`/${ids.conflict}`, owner.cookie)).data.status,
      'PENDING',
    );
    assert.equal(
      (
        await call(`/${ids.undo}/decline`, owner.cookie, {
          ...decline,
          message: 'x'.repeat(301),
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await call(`/${ids.undo}/decline`, owner.cookie, {
          ...decline,
          message: 'x'.repeat(300) + ' ',
        })
      ).status,
      400,
    );
    assert.equal(
      (await call(`/${ids.undo}`, owner.cookie)).data.status,
      'PENDING',
    );
    const declined = await call(`/${ids.undo}/decline`, owner.cookie, {
      ...decline,
      message: 'x'.repeat(300),
    });
    assert.equal(declined.status, 200);
    assert.deepEqual(declined.data.refund, {
      amountMinorUnits: 10000,
      currency: 'INR',
    });
    assert.ok(declined.data.operationId);
    assert.equal(
      (
        await call(`/${ids.undo}/undo-decline`, owner.cookie, {
          operationId: 'wrong',
        })
      ).status,
      409,
    );
    assert.equal(
      (
        await call(`/${ids.undo}/undo-decline`, owner.cookie, {
          operationId: declined.data.operationId,
        })
      ).status,
      200,
    );
    const again = await call(`/${ids.undo}/decline`, owner.cookie, decline);
    assert.equal(again.status, 200);
    assert.notEqual(again.data.operationId, declined.data.operationId);
    assert.equal(
      (
        await call(`/${ids.undo}/undo-decline`, owner.cookie, {
          operationId: declined.data.operationId,
        })
      ).status,
      409,
    );
    assert.equal(
      (
        await call(`/${ids.undo}/undo-decline`, owner.cookie, {
          operationId: again.data.operationId,
        })
      ).status,
      200,
    );
    const late = await call(`/${ids.late}/decline`, owner.cookie, decline);
    database(
      `await db.bookingEvent.updateMany({ where: { operationId: process.argv[1], toStatus: 'DECLINED' }, data: { undoExpiresAt: new Date(0) } }); console.log('null');`,
      late.data.operationId,
    );
    assert.equal(
      (
        await call(`/${ids.late}/undo-decline`, owner.cookie, {
          operationId: late.data.operationId,
        })
      ).status,
      409,
    );
    for (const [id, status] of [
      [ids.released, 'RELEASED'],
      [ids.refunded, 'REFUNDED'],
    ]) {
      const result = await call(`/${id}/decline`, owner.cookie, decline);
      assert.equal(result.status, 200);
      assert.equal(result.data.refund, null);
      assert.equal(
        (await call(`/${id}`, owner.cookie)).data.payment.status,
        status,
      );
      assert.equal(
        (
          await call(`/${id}/undo-decline`, owner.cookie, {
            operationId: result.data.operationId,
          })
        ).status,
        200,
      );
      assert.equal(
        (await call(`/${id}`, owner.cookie)).data.payment.status,
        status,
      );
    }
    const conflictDecline = await call(
      `/${ids.conflictUndo}/decline`,
      owner.cookie,
      { ...decline, includeBookingLink: false },
    );
    assert.equal(conflictDecline.status, 200);
    assert.equal(
      (await call(`/${ids.conflictUndo}/decline`, owner.cookie, decline))
        .status,
      409,
    );
    database(
      `
      await db.bookingEvent.updateMany({ where: { operationId: process.argv[1], toStatus: 'DECLINED' }, data: { undoExpiresAt: new Date(Date.now() + 3600000) } });
      console.log('null');
    `,
      conflictDecline.data.operationId,
    );
    assert.equal(
      (await call(`/${ids.conflictWinner}/accept`, owner.cookie, {})).status,
      200,
    );
    assert.equal(
      (
        await call(`/${ids.conflictUndo}/undo-decline`, owner.cookie, {
          operationId: conflictDecline.data.operationId,
        })
      ).status,
      409,
    );
    const conflictState = database(
      `
      console.log(JSON.stringify(await db.booking.findUniqueOrThrow({
        where: { id: process.argv[1] }, include: { payment: true, events: true },
      })));
    `,
      ids.conflictUndo,
    );
    assert.equal(conflictState.status, 'DECLINED');
    assert.equal(conflictState.payment.status, 'REFUNDED');
    assert.equal(
      conflictState.events.filter((e) => e.kind === 'REFUND').length,
      1,
    );
    assert.equal(
      conflictState.events.find((e) => e.toStatus === 'DECLINED')
        .includeBookingLink,
      false,
    );
    assert.equal(
      (await call(`/${ids.conflictWinner}/cancel`, owner.cookie, {})).status,
      200,
    );

    const expiring = await call(
      `/${ids.expiringUndo}/decline`,
      owner.cookie,
      decline,
    );
    assert.equal(expiring.status, 200);
    database(
      `
      await db.booking.update({ where: { id: process.argv[1] }, data: { createdAt: new Date(Date.now() - 49 * 3600000) } });
      await db.bookingEvent.updateMany({ where: { operationId: process.argv[2], toStatus: 'DECLINED' }, data: { undoExpiresAt: new Date(Date.now() + 3600000) } });
      console.log('null');
    `,
      ids.expiringUndo,
      expiring.data.operationId,
    );
    assert.equal(
      (
        await call(`/${ids.expiringUndo}/undo-decline`, owner.cookie, {
          operationId: expiring.data.operationId,
        })
      ).status,
      409,
    );
    const expiredUndoState = database(
      `
      console.log(JSON.stringify(await db.booking.findUniqueOrThrow({
        where: { id: process.argv[1] }, include: { payment: true, events: true },
      })));
    `,
      ids.expiringUndo,
    );
    assert.equal(expiredUndoState.status, 'DECLINED');
    assert.equal(expiredUndoState.payment.status, 'REFUNDED');
    assert.equal(
      expiredUndoState.events.filter((e) => e.kind === 'REFUND_REVERSAL')
        .length,
      0,
    );

    // Fail exactly this fixture's payment update, and always remove the trigger.
    try {
      database(
        `
        const id = process.argv[1], name = process.argv[2];
        if (!/^[a-z0-9]+$/.test(id) || !/^lifecycle_[a-f0-9]+$/.test(name)) throw new Error('Invalid fixture identifier');
        const quote = String.fromCharCode(39);
        await db.$executeRawUnsafe('CREATE FUNCTION "' + name + '"() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION USING MESSAGE = chr(102); END $$');
        await db.$executeRawUnsafe('CREATE TRIGGER "' + name + '" BEFORE UPDATE ON "BookingPayment" FOR EACH ROW WHEN (NEW."bookingId" = ' + quote + id + quote + ') EXECUTE FUNCTION "' + name + '"()');
        console.log('null');
      `,
        ids.failedRefund,
        `lifecycle_${suffix}`,
      );
      assert.equal(
        (await call(`/${ids.failedRefund}/decline`, owner.cookie, decline))
          .status,
        500,
      );
      const failed = database(
        `
        console.log(JSON.stringify(await db.booking.findUniqueOrThrow({
          where: { id: process.argv[1] }, include: { payment: true, events: true },
        })));
      `,
        ids.failedRefund,
      );
      assert.equal(failed.status, 'PENDING');
      assert.equal(failed.payment.status, 'HELD');
      assert.deepEqual(failed.events, []);
    } finally {
      database(
        `
        const name = process.argv[1];
        if (!/^lifecycle_[a-f0-9]+$/.test(name)) throw new Error('Invalid fixture identifier');
        await db.$executeRawUnsafe('DROP TRIGGER IF EXISTS "' + name + '" ON "BookingPayment"');
        await db.$executeRawUnsafe('DROP FUNCTION IF EXISTS "' + name + '"()');
        console.log('null');
      `,
        `lifecycle_${suffix}`,
      );
    }

    const ineligibleEvents = database(
      `
      console.log(JSON.stringify(await db.bookingEvent.findMany({ where: { bookingId: { in: JSON.parse(process.argv[1]) } } })));
    `,
      JSON.stringify([ids.released, ids.refunded]),
    );
    assert.equal(
      ineligibleEvents.filter(
        (e) => e.kind === 'REFUND' || e.kind === 'REFUND_REVERSAL',
      ).length,
      0,
    );
    assert.equal(
      (await call('/cancel-upcoming', owner.cookie, { bookingIds: [] })).status,
      409,
    );
    assert.equal(
      (
        await call('/cancel-upcoming', owner.cookie, {
          bookingIds: [ids.a, ids.a],
        })
      ).status,
      400,
    );
    assert.equal(
      (await call('/cancel-upcoming', owner.cookie, { bookingIds: [ids.a] }))
        .status,
      200,
    );
    assert.equal(
      (await call(`/${ids.a}/cancel`, owner.cookie, {})).status,
      409,
    );

    // Ineligible payments are preserved while the other booking is refunded.
    const batch = database(
      `
      const user = await db.user.findUniqueOrThrow({ where: { email: process.argv[1] } });
      const start = Date.now() + 10 * 86400000;
      const result = [];
      for (const [i, paymentStatus] of ['HELD', 'RELEASED'].entries()) {
        const b = await db.booking.create({ data: {
          creatorId: user.id, participantId: process.argv[2], status: 'ACCEPTED', callType: 'VOICE',
          durationMinutes: 30, scheduledStartAt: new Date(start + i * 3600000), scheduledEndAt: new Date(start + i * 3600000 + 1800000),
          amountMinorUnits: 5000, payment: { create: { status: paymentStatus, amountMinorUnits: 5000 } },
        } });
        result.push(b.id);
      }
      console.log(JSON.stringify(result));
    `,
      ownerEmail,
      ids.participant,
    );
    assert.equal(
      (await call('/cancel-upcoming', owner.cookie, { bookingIds: batch }))
        .status,
      200,
    );
    const cancelled = database(
      `
      console.log(JSON.stringify(await db.booking.findMany({ where: { id: { in: JSON.parse(process.argv[1]) } }, include: { payment: true, events: true } })));
    `,
      JSON.stringify(batch),
    );
    assert.ok(cancelled.every((b) => b.status === 'CANCELLED'));
    assert.equal(
      cancelled.find((b) => b.id === batch[0]).payment.status,
      'REFUNDED',
    );
    assert.equal(
      cancelled.find((b) => b.id === batch[1]).payment.status,
      'RELEASED',
    );
    assert.equal(
      cancelled
        .find((b) => b.id === batch[0])
        .events.filter((e) => e.kind === 'REFUND').length,
      1,
    );
    assert.equal(
      cancelled
        .find((b) => b.id === batch[1])
        .events.filter((e) => e.kind === 'REFUND').length,
      0,
    );

    // Concurrent accepts of overlapping requests cannot both succeed.
    const race = database(
      `
      const user = await db.user.findUniqueOrThrow({ where: { email: process.argv[1] } });
      const start = Date.now() + 15 * 86400000;
      const result = [];
      for (let i = 0; i < 2; i++) {
        const b = await db.booking.create({ data: {
          creatorId: user.id, participantId: process.argv[2], status: 'PENDING', callType: 'VIDEO',
          durationMinutes: 30, scheduledStartAt: new Date(start + i * 600000),
          scheduledEndAt: new Date(start + i * 600000 + 1800000), amountMinorUnits: 2000,
          payment: { create: { status: 'HELD', amountMinorUnits: 2000 } },
        } });
        result.push(b.id);
      }
      console.log(JSON.stringify(result));
    `,
      ownerEmail,
      ids.participant,
    );
    const raced = await Promise.all(
      race.map((id) => call(`/${id}/accept`, owner.cookie, {})),
    );
    assert.deepEqual(raced.map((r) => r.status).sort(), [200, 409]);
    const winner = race[raced.findIndex((r) => r.status === 200)];
    const loser = race[raced.findIndex((r) => r.status === 409)];
    assert.equal(
      (await call(`/${loser}`, owner.cookie)).data.status,
      'PENDING',
    );
    assert.equal(
      (await call(`/${winner}/cancel`, owner.cookie, {})).status,
      200,
    );
    assert.equal(
      (await call(`/${winner}`, owner.cookie)).data.payment.status,
      'REFUNDED',
    );

    const actionFinishedAt = Date.now();
    const state = database(
      `
      const rows = await db.booking.findMany({ where: { id: { in: JSON.parse(process.argv[1]) } }, include: { payment: true, events: true } });
      console.log(JSON.stringify(rows));
    `,
      JSON.stringify([ids.a, ids.undo, ids.expired, ids.late]),
    );
    const byId = Object.fromEntries(state.map((b) => [b.id, b]));
    assert.equal(byId[ids.expired].status, 'PENDING');
    assert.equal(byId[ids.expired].events.length, 0);
    assert.equal(byId[ids.a].status, 'CANCELLED');
    assert.equal(
      byId[ids.a].events.filter((e) => e.kind === 'REFUND').length,
      1,
    );
    for (const status of ['ACCEPTED', 'CANCELLED']) {
      const event = byId[ids.a].events.find(
        (e) => e.kind === 'STATUS' && e.toStatus === status,
      );
      assert.ok(event);
      assert.ok(
        Date.parse(event.createdAt) >= actionStartedAt &&
          Date.parse(event.createdAt) <= actionFinishedAt,
      );
    }
    const declineEvent = byId[ids.undo].events.find(
      (e) =>
        e.operationId === declined.data.operationId &&
        e.toStatus === 'DECLINED',
    );
    assert.equal(declineEvent.message, 'x'.repeat(300));
    assert.ok(
      Date.parse(declineEvent.createdAt) >= actionStartedAt &&
        Date.parse(declineEvent.createdAt) <= actionFinishedAt,
    );
    assert.equal(
      Date.parse(declineEvent.undoExpiresAt) -
        Date.parse(declineEvent.createdAt),
      30000,
    );
    assert.equal(byId[ids.undo].payment.status, 'HELD');
    assert.equal(
      byId[ids.undo].events.filter((e) => e.kind === 'REFUND_REVERSAL').length,
      2,
    );
    assert.equal(byId[ids.late].payment.status, 'REFUNDED');
  } finally {
    database(
      `
      await db.user.deleteMany({ where: { email: { in: [process.argv[1], process.argv[2]] } } });
      await db.bookingParticipant.deleteMany({ where: { username: process.argv[3] } });
      console.log('null');
    `,
      ownerEmail,
      strangerEmail,
      `fixture-${suffix}`,
    );
  }
});
