import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { isDeepStrictEqual } from 'node:util';

const base = process.env.TEST_BASE_URL ?? 'http://localhost:8080';
const demoEmail = process.env.DEMO_EMAIL ?? 'aanya@example.com';
const demoPassword = process.env.DEMO_PASSWORD ?? 'Demo@1234';
const suffix = randomBytes(6).toString('hex');
const email = `test-${suffix}@example.com`;
const username = `test_${suffix}`;
const phone = `+91${String(7000000000 + (Number.parseInt(suffix.slice(0, 8), 16) % 1000000000))}`;

async function call(path, { method = 'GET', body, cookie } = {}) {
  const headers = {};
  if (cookie) headers.Cookie = cookie;
  if (body && !(body instanceof FormData))
    headers['Content-Type'] = 'application/json';
  const response = await fetch(`${base}/api${path}`, {
    method,
    headers,
    body:
      body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
  });
  const type = response.headers.get('content-type') ?? '';
  const data = type.includes('application/json')
    ? await response.json()
    : Buffer.from(await response.arrayBuffer());
  return {
    status: response.status,
    data,
    cookie: response.headers.get('set-cookie')?.split(';')[0],
    headers: response.headers,
  };
}

function delivery(pattern) {
  const logs = execFileSync(
    'docker',
    ['compose', 'logs', '--no-color', 'backend'],
    { encoding: 'utf8' },
  );
  const matches = [...logs.matchAll(pattern)];
  assert.ok(
    matches.length,
    'development delivery was not found in backend logs',
  );
  return matches.at(-1)[1];
}

test('booking dashboard isolates creators, expires requests and handles local date boundaries', async () => {
  assert.equal((await call('/bookings/dashboard')).status, 401);
  assert.equal(
    (
      await call(
        '/bookings/availability/conflicts?startDate=2026-03-08&endDate=2026-03-08',
      )
    ).status,
    401,
  );
  const ownerEmail = `bookings-${suffix}@example.com`;
  const registerInternally = (email) =>
    JSON.parse(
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
          `const response = await fetch('http://127.0.0.1:3000/api/auth/register', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: process.argv[1], password: 'Demo@1234' }),
    });
    console.log(JSON.stringify({ status: response.status, cookie: response.headers.get('set-cookie')?.split(';')[0] }));`,
          email,
        ],
        { encoding: 'utf8' },
      ),
    );
  const owner = registerInternally(ownerEmail);
  assert.equal(owner.status, 201);
  const stranger = registerInternally(`other-${suffix}@example.com`);
  assert.equal(stranger.status, 201);
  const script = `
    import { PrismaClient } from '@prisma/client';
    const db = new PrismaClient();
    const user = await db.user.findUniqueOrThrow({ where: { email: process.argv[1] } });
    const participant = await db.bookingParticipant.create({ data: { displayName: 'Test Fan', username: 'test.fan', participantType: 'FAN' } });
    const now = Date.now();
    async function make(status, start, createdAt) {
      return db.booking.create({ data: {
        creatorId: user.id, participantId: participant.id, status, callType: 'VIDEO', durationMinutes: 30,
        scheduledStartAt: new Date(start), scheduledEndAt: new Date(start + 1800000),
        createdAt: new Date(createdAt), amountMinorUnits: 150000, currency: 'INR',
        payment: { create: { status: 'HELD', amountMinorUnits: 150000, currency: 'INR' } },
      } });
    }
    const start = now + 5 * 86400000;
    const a = await make('PENDING', start, now);
    await make('PENDING', start + 600000, now);
    const expired = await make('PENDING', start, now - 49 * 3600000);
    const nearStart = await make('PENDING', now + 3600000, now);
    await make('COMPLETED', now - 86400000, now - 3 * 86400000);
    let year = new Date(now).getUTCFullYear();
    let march = new Date(Date.UTC(year, 2, 1));
    let day = 1 + (7 - march.getUTCDay()) % 7 + 7;
    if (Date.UTC(year, 2, day + 1, 3, 30) <= now) {
      year++;
      march = new Date(Date.UTC(year, 2, 1));
      day = 1 + (7 - march.getUTCDay()) % 7 + 7;
    }
    const dstDate = new Date(Date.UTC(year, 2, day)).toISOString().slice(0, 10);
    const dst = await make('ACCEPTED', Date.UTC(year, 2, day + 1, 3, 30), now);
    const past = await make('ACCEPTED', now - 86400000, now - 3 * 86400000);
    console.log(JSON.stringify({ a: a.id, expired: expired.id, nearStart: nearStart.id, dst: dst.id, dstDate, past: past.id, pastDate: past.scheduledStartAt.toISOString().slice(0, 10), participantId: participant.id }));
    await db.$disconnect();
  `;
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
  const ids = JSON.parse(run(script, ownerEmail));
  const seedEmail = `seed-${suffix}@example.com`;
  let deletedSeedParticipantId;
  try {
    const dashboard = await call('/bookings/dashboard', {
      cookie: owner.cookie,
    });
    assert.equal(dashboard.status, 200);
    assert.equal(dashboard.data.pendingRequests.length, 2);
    assert.equal(dashboard.data.statistics.videoCalls.total, 1);
    assert.equal(dashboard.data.statistics.totalBookings.total, 1);
    assert.equal(
      dashboard.data.pendingRequests.find((b) => b.id === ids.a).conflictCount,
      1,
    );
    const detail = (await call(`/bookings/${ids.a}`, { cookie: owner.cookie }))
      .data;
    assert.equal(detail.payment.status, 'HELD');
    assert.equal(
      new Date(detail.requestExpiresAt).getTime(),
      new Date(detail.createdAt).getTime() + 48 * 3600000,
    );
    assert.equal(
      (await call(`/bookings/${ids.expired}`, { cookie: owner.cookie })).data
        .status,
      'EXPIRED',
    );
    const nearStart = (
      await call(`/bookings/${ids.nearStart}`, { cookie: owner.cookie })
    ).data;
    assert.equal(nearStart.status, 'EXPIRED');
    assert.equal(
      new Date(nearStart.requestExpiresAt).getTime(),
      new Date(nearStart.scheduledStartAt).getTime() - 2 * 3600000,
    );
    assert.equal(
      (await call(`/bookings/${ids.a}`, { cookie: stranger.cookie })).status,
      404,
    );
    assert.deepEqual(
      (await call('/bookings/dashboard', { cookie: stranger.cookie })).data
        .pendingRequests,
      [],
    );
    const query = `/bookings/availability/conflicts?startDate=${ids.dstDate}&endDate=${ids.dstDate}`;
    assert.equal(
      (
        await call(`${query}&timezone=America%2FNew_York`, {
          cookie: owner.cookie,
        })
      ).data.conflicts[0].id,
      ids.dst,
    );
    assert.deepEqual(
      (await call(`${query}&timezone=UTC`, { cookie: owner.cookie })).data
        .conflicts,
      [],
    );
    const availability = (
      await call('/bookings/availability', { cookie: owner.cookie })
    ).data;
    const saved = await call('/bookings/availability', {
      method: 'PUT',
      cookie: owner.cookie,
      body: {
        ...availability,
        timezone: 'America/New_York',
        unavailableRanges: [
          { startDate: ids.dstDate, endDate: ids.dstDate, note: null },
        ],
      },
    });
    assert.equal(saved.status, 200);
    assert.equal(
      (await call(`/bookings/${ids.dst}`, { cookie: owner.cookie })).data
        .status,
      'ACCEPTED',
    );
    assert.equal(
      (await call(`${query}&timezone=Invalid%2FZone`, { cookie: owner.cookie }))
        .status,
      400,
    );
    assert.equal(
      (
        await call(
          '/bookings/availability/conflicts?startDate=2026-02-30&endDate=2026-03-08',
          { cookie: owner.cookie },
        )
      ).status,
      400,
    );
    const pastQuery = `/bookings/availability/conflicts?startDate=${ids.pastDate}&endDate=${ids.pastDate}&timezone=UTC`;
    assert.equal(
      (await call(pastQuery, { cookie: owner.cookie })).data.conflicts.some(
        (b) => b.id === ids.past,
      ),
      false,
    );

    run(
      `import { PrismaClient } from '@prisma/client'; const db = new PrismaClient(); const user = await db.user.findUniqueOrThrow({where:{email:process.argv[1]}}); await db.bookingSettings.upsert({where:{userId:user.id},create:{userId:user.id,pricingConfigured:true,videoPriceMinorUnits:12345,voicePriceMinorUnits:6789},update:{pricingConfigured:true,videoPriceMinorUnits:12345,voicePriceMinorUnits:6789}}); await db.creatorProfile.upsert({where:{userId:user.id},create:{userId:user.id,firstName:'Existing',lastName:'Creator',username:process.argv[2],completed:true},update:{firstName:'Existing',lastName:'Creator',username:process.argv[2],completed:true}}); await db.$disconnect();`,
      ownerEmail,
      `owner_${suffix}`,
    );
    const seed = (targetEmail) =>
      execFileSync(
        'docker',
        [
          'compose',
          'exec',
          '-T',
          '-e',
          'NODE_ENV=development',
          '-e',
          `DEMO_EMAIL=${targetEmail}`,
          '-e',
          'DEMO_PASSWORD=Fixture@1234',
          'backend',
          'npm',
          'run',
          'seed',
        ],
        { encoding: 'utf8' },
      );
    const snapshot = (targetEmail) =>
      JSON.parse(
        run(
          `import { PrismaClient } from '@prisma/client'; const db = new PrismaClient(); const user = await db.user.findUniqueOrThrow({where:{email:process.argv[1]},include:{profile:true,website:true,bookingSettings:true,availability:{include:{days:{orderBy:{dayOfWeek:'asc'},include:{intervals:{orderBy:{id:'asc'}}}},unavailableRanges:{orderBy:{id:'asc'}}}},bookings:{orderBy:{id:'asc'},include:{participant:true,payment:true,events:{orderBy:{id:'asc'}},notificationPreferences:{orderBy:{id:'asc'}}}}}}); console.log(JSON.stringify(user)); await db.$disconnect();`,
          targetEmail,
        ),
      );
    const existing = snapshot(ownerEmail);
    assert.ok(existing.passwordHash);
    assert.ok(existing.profile);
    assert.ok(existing.availability);
    assert.ok(existing.bookingSettings);
    assert.ok(existing.bookings.length);
    seed(ownerEmail);
    assert.deepEqual(snapshot(ownerEmail), existing);
    assert.equal(
      JSON.parse(
        run(
          `const response = await fetch('http://127.0.0.1:3000/api/auth/login', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:process.argv[1],password:'Demo@1234'})}); console.log(JSON.stringify(response.status));`,
          ownerEmail,
        ),
      ),
      200,
    );

    seed(seedEmail);
    const fresh = snapshot(seedEmail);
    assert.equal(fresh.profile.completed, true);
    assert.ok(fresh.profile.photoPath);
    assert.equal(fresh.website.color, 'purple');
    assert.equal(fresh.website.font, 'geist');
    assert.equal(fresh.availability.timezone, 'Asia/Kolkata');
    assert.equal(fresh.availability.days.length, 7);
    assert.equal(fresh.availability.unavailableRanges.length, 1);
    assert.equal(fresh.bookingSettings.availabilityConfigured, true);
    assert.equal(fresh.bookingSettings.pricingConfigured, true);
    assert.equal(fresh.bookingSettings.videoPriceMinorUnits, 150000);
    assert.equal(fresh.bookingSettings.voicePriceMinorUnits, 80000);
    assert.ok(fresh.demoBookingsInitializedAt);
    assert.equal(
      fresh.bookings.filter((booking) => booking.status === 'PENDING').length,
      2,
    );
    assert.equal(
      fresh.bookings.filter((booking) => booking.status === 'ACCEPTED').length,
      3,
    );
    assert.ok(
      fresh.bookings.every((booking) => booking.payment?.status === 'HELD'),
    );
    seed(seedEmail);
    assert.deepEqual(snapshot(seedEmail), fresh);

    const deleted = fresh.bookings.find(
      (booking) => booking.participant.username === 'priya.wellness',
    );
    assert.ok(deleted);
    deletedSeedParticipantId = deleted.participantId;
    run(
      `import { PrismaClient } from '@prisma/client'; const db = new PrismaClient(); await db.booking.delete({where:{id:process.argv[1]}}); await db.$disconnect();`,
      deleted.id,
    );
    seed(seedEmail);
    assert.deepEqual(snapshot(seedEmail), {
      ...fresh,
      bookings: fresh.bookings.filter((booking) => booking.id !== deleted.id),
    });
    assert.equal(
      JSON.parse(
        run(
          `const response = await fetch('http://127.0.0.1:3000/api/auth/login', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:process.argv[1],password:'Fixture@1234'})}); console.log(JSON.stringify(response.status));`,
          seedEmail,
        ),
      ),
      200,
    );
  } finally {
    run(
      `import { PrismaClient } from '@prisma/client'; import { unlink } from 'node:fs/promises'; import path from 'node:path'; const db = new PrismaClient(); const demo = await db.user.findUnique({where:{email:process.argv[3]},include:{profile:true,bookings:true}}); const participantIds = [process.argv[4], ...process.argv.slice(5), ...(demo?.bookings.map(b => b.participantId) ?? [])]; await db.user.deleteMany({where:{email:{in:process.argv.slice(1, 4)}}}); await db.bookingParticipant.deleteMany({where:{id:{in:participantIds}}}); if (demo?.profile?.photoPath) await unlink(path.join(process.env.UPLOAD_DIR ?? './uploads', demo.profile.photoPath)); await db.$disconnect();`,
      ownerEmail,
      `other-${suffix}@example.com`,
      seedEmail,
      ids.participantId,
      ...(deletedSeedParticipantId ? [deletedSeedParticipantId] : []),
    );
  }
});

test('database-backed authentication, profile, settings and recovery', async () => {
  assert.equal((await call('/profile')).status, 401);
  assert.equal((await call('/website')).status, 401);
  assert.equal((await call('/bookings/setup-status')).status, 401);
  assert.equal((await call('/bookings/availability')).status, 401);
  assert.equal(
    (await call('/bookings/availability', { method: 'PUT', body: {} })).status,
    401,
  );
  const demo = await call('/auth/login', {
    method: 'POST',
    body: { email: demoEmail, password: demoPassword },
  });
  assert.equal(demo.status, 200);
  assert.equal(demo.data.profile.completed, true);
  assert.ok(demo.data.profile.photoUrl);
  assert.ok(
    (await call('/profile/photo', { cookie: demo.cookie })).data.length > 0,
  );

  const lookup = await call('/auth/lookup', {
    method: 'POST',
    body: { email },
  });
  assert.equal(lookup.data.account, 'new-account');
  const created = await call('/auth/register', {
    method: 'POST',
    body: { email, password: 'Demo@1234' },
  });
  assert.equal(created.status, 201);
  assert.ok(created.cookie);
  assert.equal('passwordHash' in created.data.user, false);
  assert.equal(
    (
      await call('/auth/login', {
        method: 'POST',
        body: { email, password: 'Wrong@1234' },
      })
    ).status,
    401,
  );
  const loggedIn = await call('/auth/login', {
    method: 'POST',
    body: { email, password: 'Demo@1234' },
  });
  assert.equal(loggedIn.status, 200);
  const cookie = loggedIn.cookie;
  assert.equal((await call('/auth/me', { cookie })).data.user.email, email);
  const bookingStatus = await call('/bookings/setup-status', { cookie });
  assert.equal(bookingStatus.status, 200);
  assert.deepEqual(bookingStatus.data, {
    availabilityConfigured: false,
    pricingConfigured: false,
    aiBrandCallsEnabled: false,
    mandatorySetupComplete: false,
    checklist: { completed: 0, total: 2 },
  });
  assert.deepEqual(
    (await call('/bookings/setup-status', { cookie })).data,
    bookingStatus.data,
  );

  const initialAvailability = (await call('/bookings/availability', { cookie }))
    .data;
  assert.deepEqual(initialAvailability, {
    timezone: null,
    days: Array.from({ length: 7 }, (_, dayOfWeek) => ({
      dayOfWeek,
      isEnabled: false,
      intervals: [],
    })),
    rules: { breakMinutes: 15, noticeHours: 24, bookAheadDays: 30 },
    unavailableRanges: [],
  });
  const demoAvailability = (
    await call('/bookings/availability', { cookie: demo.cookie })
  ).data;
  const availability = {
    timezone: 'Asia/Kolkata',
    days: initialAvailability.days
      .map((day) =>
        day.dayOfWeek === 0
          ? {
              ...day,
              isEnabled: true,
              intervals: [
                { startMinute: 900, endMinute: 1080 },
                { startMinute: 600, endMinute: 780 },
              ],
            }
          : day.dayOfWeek === 1
            ? { ...day, intervals: [{ startMinute: 660, endMinute: 720 }] }
            : day,
      )
      .reverse(),
    rules: { breakMinutes: 30, noticeHours: 48, bookAheadDays: 60 },
    unavailableRanges: [],
  };
  const invalid = [
    { ...availability, timezone: 'Not/A_Zone' },
    { ...availability, timezone: null },
    { ...availability, days: availability.days.slice(1) },
    {
      ...availability,
      days: [...availability.days.slice(0, 6), availability.days[0]],
    },
    {
      ...availability,
      days: availability.days.map((day) =>
        day.dayOfWeek === 0 ? { ...day, intervals: [] } : day,
      ),
    },
    {
      ...availability,
      days: availability.days.map((day) =>
        day.dayOfWeek === 0
          ? {
              ...day,
              intervals: [
                { startMinute: 600, endMinute: 800 },
                { startMinute: 799, endMinute: 900 },
              ],
            }
          : day,
      ),
    },
    {
      ...availability,
      days: availability.days.map((day) =>
        day.dayOfWeek === 0
          ? { ...day, intervals: [{ startMinute: 1380, endMinute: 60 }] }
          : day,
      ),
    },
    { ...availability, rules: { ...availability.rules, breakMinutes: -1 } },
    {
      ...availability,
      unavailableRanges: [
        { startDate: '2090-02-29', endDate: '2090-03-01', note: null },
      ],
    },
    {
      ...availability,
      unavailableRanges: [
        { startDate: '2090-01-02', endDate: '2090-01-01', note: null },
      ],
    },
    {
      ...availability,
      unavailableRanges: [
        { startDate: '2090-1-01', endDate: '2090-01-02', note: null },
      ],
    },
    {
      ...availability,
      unavailableRanges: [
        {
          startDate: '2090-01-01',
          endDate: '2090-01-02',
          note: 'x'.repeat(201),
        },
      ],
    },
    {
      ...availability,
      unavailableRanges: [
        { startDate: '2090-01-01', endDate: '2090-01-03', note: null },
        { startDate: '2090-01-03', endDate: '2090-01-04', note: null },
      ],
    },
    { ...availability, extra: true },
  ];
  for (const body of invalid) {
    assert.equal(
      (await call('/bookings/availability', { method: 'PUT', cookie, body }))
        .status,
      400,
    );
  }
  assert.deepEqual(
    (await call('/bookings/availability', { cookie })).data,
    initialAvailability,
  );
  assert.deepEqual(
    (await call('/bookings/setup-status', { cookie })).data,
    bookingStatus.data,
  );
  const saved = await call('/bookings/availability', {
    method: 'PUT',
    cookie,
    body: availability,
  });
  assert.equal(saved.status, 200);
  const canonical = {
    ...availability,
    days: [...availability.days]
      .reverse()
      .map((day) => ({ ...day, intervals: [...day.intervals].reverse() })),
  };
  assert.deepEqual(saved.data, canonical);
  assert.deepEqual(
    (await call('/bookings/availability', { cookie })).data,
    canonical,
  );
  assert.deepEqual(
    (
      await call('/bookings/availability', {
        method: 'PUT',
        cookie,
        body: canonical,
      })
    ).data,
    canonical,
  );
  const allDisabled = {
    ...canonical,
    days: canonical.days.map((day) => ({ ...day, isEnabled: false })),
  };
  assert.deepEqual(
    (
      await call('/bookings/availability', {
        method: 'PUT',
        cookie,
        body: allDisabled,
      })
    ).data,
    allDisabled,
  );
  assert.deepEqual(
    (await call('/bookings/availability', { cookie })).data,
    allDisabled,
  );

  const rangesSave = await call('/bookings/availability', {
    method: 'PUT',
    cookie,
    body: {
      ...allDisabled,
      unavailableRanges: [
        { startDate: '2090-01-05', endDate: '2090-01-05', note: '   ' },
        {
          startDate: '2000-02-28',
          endDate: '2000-02-29',
          note: '  Past trip  ',
        },
      ],
    },
  });
  assert.equal(rangesSave.status, 200);
  assert.deepEqual(rangesSave.data.unavailableRanges, [
    { startDate: '2000-02-28', endDate: '2000-02-29', note: 'Past trip' },
    { startDate: '2090-01-05', endDate: '2090-01-05', note: null },
  ]);
  assert.deepEqual(
    (await call('/bookings/availability', { cookie })).data,
    rangesSave.data,
  );
  const preserved = await call('/bookings/availability', {
    method: 'PUT',
    cookie,
    body: {
      ...rangesSave.data,
      rules: { ...rangesSave.data.rules, noticeHours: 12 },
    },
  });
  assert.equal(preserved.status, 200);
  assert.deepEqual(
    preserved.data.unavailableRanges,
    rangesSave.data.unavailableRanges,
  );
  const overlappingPast = await call('/bookings/availability', {
    method: 'PUT',
    cookie,
    body: {
      ...allDisabled,
      timezone: 'UTC',
      unavailableRanges: [
        rangesSave.data.unavailableRanges[0],
        { startDate: '2000-02-29', endDate: '2000-03-02', note: null },
      ],
    },
  });
  assert.equal(overlappingPast.status, 400);
  assert.deepEqual(
    (await call('/bookings/availability', { cookie })).data,
    preserved.data,
  );
  const clearedRanges = await call('/bookings/availability', {
    method: 'PUT',
    cookie,
    body: { ...preserved.data, unavailableRanges: [] },
  });
  assert.equal(clearedRanges.status, 200);
  assert.deepEqual(clearedRanges.data.unavailableRanges, []);
  assert.deepEqual(
    (await call('/bookings/availability', { cookie })).data,
    clearedRanges.data,
  );

  const concurrentBodies = [1, 2].map((number) => ({
    ...preserved.data,
    rules: { ...preserved.data.rules, noticeHours: number },
    unavailableRanges: [
      ...preserved.data.unavailableRanges,
      {
        startDate: `2090-03-0${number}`,
        endDate: `2090-03-0${number}`,
        note: `Save ${number}`,
      },
    ],
  }));
  const concurrent = await Promise.all(
    concurrentBodies.map((body) =>
      call('/bookings/availability', { method: 'PUT', cookie, body }),
    ),
  );
  assert.deepEqual(
    concurrent.map((response) => response.status),
    [200, 200],
  );
  const concurrentFinal = (await call('/bookings/availability', { cookie }))
    .data;
  assert.ok(
    concurrent.some((response) =>
      isDeepStrictEqual(response.data, concurrentFinal),
    ),
  );

  const seedInitial = {
    ...initialAvailability,
    timezone: 'Pacific/Kiritimati',
    unavailableRanges: [
      {
        startDate: '2091-03-01',
        endDate: '2091-03-04',
        note: 'Existing range',
      },
    ],
  };
  const savedBeforeSeed = await call('/bookings/availability', {
    method: 'PUT',
    cookie,
    body: seedInitial,
  });
  assert.equal(savedBeforeSeed.status, 200);
  assert.equal(savedBeforeSeed.data.unavailableRanges.length, 1);
  const statusBeforeSeed = (await call('/bookings/setup-status', { cookie }))
    .data;
  const runSeed = () =>
    execFileSync('docker', [
      'compose',
      'exec',
      '-T',
      '-e',
      `DEMO_EMAIL=${email}`,
      '-e',
      'DEMO_PASSWORD=Demo@1234',
      'backend',
      'npm',
      'run',
      'seed',
    ]);
  runSeed();
  assert.deepEqual(
    (await call('/bookings/availability', { cookie })).data,
    savedBeforeSeed.data,
  );
  assert.deepEqual(
    (await call('/bookings/setup-status', { cookie })).data,
    statusBeforeSeed,
  );
  runSeed();
  assert.deepEqual(
    (await call('/bookings/availability', { cookie })).data,
    savedBeforeSeed.data,
  );
  const cleared = { ...savedBeforeSeed.data, unavailableRanges: [] };
  assert.deepEqual(
    (
      await call('/bookings/availability', {
        method: 'PUT',
        cookie,
        body: cleared,
      })
    ).data,
    cleared,
  );
  runSeed();
  assert.deepEqual(
    (await call('/bookings/availability', { cookie })).data,
    cleared,
  );

  assert.deepEqual(
    (await call('/bookings/availability', { cookie: demo.cookie })).data,
    demoAvailability,
  );
  assert.deepEqual((await call('/bookings/setup-status', { cookie })).data, {
    availabilityConfigured: true,
    pricingConfigured: false,
    aiBrandCallsEnabled: false,
    mandatorySetupComplete: false,
    checklist: { completed: 0, total: 2 },
  });

  assert.equal(
    (await call(`/profile/availability?username=${username}`, { cookie })).data
      .available,
    true,
  );
  assert.equal(
    (
      await call('/profile', {
        method: 'PUT',
        cookie,
        body: { firstName: 'Test', lastName: 'Creator', username: 'aanya' },
      })
    ).status,
    409,
  );
  const profile = await call('/profile', {
    method: 'PUT',
    cookie,
    body: { firstName: 'Test', lastName: 'Creator', username },
  });
  assert.equal(profile.status, 200);
  const png = await readFile(
    new URL('../prisma/demo-avatar.png', import.meta.url),
  );
  const form = new FormData();
  form.append('photo', new Blob([png], { type: 'image/png' }), 'photo.png');
  const uploaded = await call('/profile/photo', {
    method: 'POST',
    cookie,
    body: form,
  });
  assert.equal(uploaded.status, 200);
  assert.equal(uploaded.data.profile.completed, true);
  assert.ok((await call('/profile/photo', { cookie })).data.length > 0);
  const website = await call('/website', {
    method: 'PUT',
    cookie,
    body: { color: 'orange', font: 'figtree' },
  });
  assert.equal(website.status, 200);
  assert.deepEqual((await call('/website', { cookie })).data.website, {
    color: 'orange',
    font: 'figtree',
  });
  assert.deepEqual((await call('/bookings/setup-status', { cookie })).data, {
    availabilityConfigured: true,
    pricingConfigured: false,
    aiBrandCallsEnabled: false,
    mandatorySetupComplete: false,
    checklist: { completed: 0, total: 2 },
  });
  const demoBookingStatus = await call('/bookings/setup-status', {
    cookie: demo.cookie,
  });
  assert.equal(demoBookingStatus.status, 200);
  execFileSync('docker', [
    'compose',
    'exec',
    '-T',
    'db',
    'sh',
    '-c',
    'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "$1"',
    '--',
    `UPDATE "BookingSettings" SET "availabilityConfigured" = true, "pricingConfigured" = true WHERE "userId" = (SELECT id FROM "User" WHERE email = '${email}')`,
  ]);
  assert.deepEqual((await call('/bookings/setup-status', { cookie })).data, {
    availabilityConfigured: true,
    pricingConfigured: true,
    aiBrandCallsEnabled: false,
    mandatorySetupComplete: true,
    checklist: { completed: 1, total: 2 },
  });
  assert.deepEqual(
    (await call('/bookings/setup-status', { cookie: demo.cookie })).data,
    demoBookingStatus.data,
  );

  assert.equal(
    (await call('/auth/otp/request', { method: 'POST', body: { phone } }))
      .status,
    200,
  );
  const code = delivery(
    new RegExp(`OTP for ${phone.replace('+', '\\+')}: (\\d{6})`, 'g'),
  );
  const wrongCode = code === '000000' ? '000001' : '000000';
  assert.equal(
    (
      await call('/auth/otp/verify', {
        method: 'POST',
        body: { phone, code: wrongCode },
      })
    ).status,
    400,
  );
  assert.equal(
    (await call('/auth/otp/verify', { method: 'POST', body: { phone, code } }))
      .status,
    200,
  );
  assert.equal(
    (await call('/auth/otp/verify', { method: 'POST', body: { phone, code } }))
      .status,
    400,
  );

  assert.equal(
    (await call('/auth/reset/request', { method: 'POST', body: { email } }))
      .status,
    200,
  );
  const tokenPattern = new RegExp(
    `Password reset for ${email}: [^\\s]*resetToken=([A-Za-z0-9_-]+)`,
    'g',
  );
  const token = delivery(tokenPattern);
  assert.equal(
    (await call('/auth/reset/request', { method: 'POST', body: { email } }))
      .status,
    200,
  );
  const otherToken = delivery(tokenPattern);
  assert.notEqual(otherToken, token);
  assert.equal(
    (
      await call('/auth/reset/complete', {
        method: 'POST',
        body: { token, password: 'NewPass@123' },
      })
    ).status,
    200,
  );
  assert.equal((await call('/auth/me', { cookie })).status, 401);
  assert.equal(
    (
      await call('/auth/reset/complete', {
        method: 'POST',
        body: { token, password: 'NewPass@123' },
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await call('/auth/reset/complete', {
        method: 'POST',
        body: { token: otherToken, password: 'OtherPass@123' },
      })
    ).status,
    400,
  );
  const renewed = await call('/auth/login', {
    method: 'POST',
    body: { email, password: 'NewPass@123' },
  });
  assert.equal(renewed.status, 200);
  const logout = await call('/auth/logout', {
    method: 'POST',
    cookie: renewed.cookie,
  });
  assert.equal(logout.status, 200);
  assert.match(logout.headers.get('set-cookie'), /session=;/);
  assert.equal(
    (await call('/auth/me', { cookie: renewed.cookie })).status,
    401,
  );
});
