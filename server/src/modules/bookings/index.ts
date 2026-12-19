import {
  Router,
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { HttpError } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import { requireAuth, type AuthRequest } from '../../middleware/auth.js';

const router = Router();
const DECLINE_UNDO_WINDOW_MS = 30_000;
const intervalSchema = z
  .object({
    startMinute: z.number().int().min(0).max(1439),
    endMinute: z.number().int().min(1).max(1440),
  })
  .strict()
  .refine(
    ({ startMinute, endMinute }) => startMinute < endMinute,
    'Invalid interval',
  );
const daySchema = z
  .object({
    dayOfWeek: z.number().int().min(0).max(6),
    isEnabled: z.boolean(),
    intervals: z.array(intervalSchema).max(1440),
  })
  .strict();
const dateOnlySchema = z.string().refine((value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000-')) {
    return false;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}, 'Invalid date');

const unavailableRangeSchema = z
  .object({
    startDate: dateOnlySchema,
    endDate: dateOnlySchema,
    note: z
      .string()
      .trim()
      .max(200)
      .transform((note) => note || null)
      .nullable(),
  })
  .strict()
  .refine(
    ({ startDate, endDate }) => startDate <= endDate,
    'Invalid date range',
  );

const timezoneSchema = z
  .string()
  .min(1)
  .refine((timezone) => {
    if (/^[+-]/.test(timezone)) return false;
    try {
      new Intl.DateTimeFormat('en', { timeZone: timezone });
      return true;
    } catch {
      return false;
    }
  }, 'Invalid IANA timezone');

const availabilitySchema = z
  .object({
    timezone: timezoneSchema,
    days: z.array(daySchema).length(7),
    unavailableRanges: z.array(unavailableRangeSchema),
    rules: z
      .object({
        breakMinutes: z.number().int().min(0).max(1440),
        noticeHours: z.number().int().min(0).max(8760),
        bookAheadDays: z.number().int().min(0).max(365),
      })
      .strict(),
  })
  .strict()
  .superRefine(({ days, unavailableRanges }, ctx) => {
    const ranges = [...unavailableRanges].sort(
      (a, b) =>
        a.startDate.localeCompare(b.startDate) ||
        a.endDate.localeCompare(b.endDate),
    );
    if (
      ranges.some(
        (range, index) =>
          index > 0 && range.startDate <= ranges[index - 1]!.endDate,
      )
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['unavailableRanges'],
        message: 'Unavailable date ranges must not overlap',
      });
    }
    if (new Set(days.map((day) => day.dayOfWeek)).size !== 7) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['days'],
        message: 'Days must contain each day of the week exactly once',
      });
    }
    days.forEach((day, index) => {
      if (day.isEnabled && day.intervals.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['days', index, 'intervals'],
          message: 'Enabled days need at least one interval',
        });
      }
      const intervals = [...day.intervals].sort(
        (a, b) => a.startMinute - b.startMinute || a.endMinute - b.endMinute,
      );
      if (
        intervals.some(
          (interval, i) =>
            i > 0 && interval.startMinute < intervals[i - 1]!.endMinute,
        )
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['days', index, 'intervals'],
          message: 'Intervals must not overlap',
        });
      }
    });
  });

function handle(handler: (req: AuthRequest, res: Response) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction) => {
    void handler(req as AuthRequest, res).catch(next);
  };
}

type BookingWithRelations = Prisma.BookingGetPayload<{
  include: { participant: true; payment: true };
}>;

function localDate(date: Date, timezone: string): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  return `${parts.find((p) => p.type === 'year')!.value}-${parts.find((p) => p.type === 'month')!.value}-${parts.find((p) => p.type === 'day')!.value}`;
}

// Find the first instant of a local calendar date, including DST transitions.
function localMidnight(date: string, timezone: string): Date {
  const target = Date.parse(`${date}T00:00:00Z`);
  let low = target - 48 * 3600000;
  let high = target + 48 * 3600000;
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    const parts = formatter.formatToParts(new Date(mid));
    const local = `${parts.find((p) => p.type === 'year')!.value}-${parts.find((p) => p.type === 'month')!.value}-${parts.find((p) => p.type === 'day')!.value}`;
    if (local < date) low = mid + 1;
    else high = mid;
  }
  return new Date(low);
}

function addDays(date: string, days: number): string {
  const result = new Date(`${date}T00:00:00Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

function expiry(booking: BookingWithRelations): Date {
  return new Date(
    Math.min(
      booking.createdAt.getTime() + 48 * 3600000,
      booking.scheduledStartAt.getTime() - 2 * 3600000,
    ),
  );
}

function bookingDto(
  booking: BookingWithRelations,
  bookings: BookingWithRelations[],
  now: Date,
) {
  const expiresAt = expiry(booking);
  const active = (other: BookingWithRelations) =>
    other.status === 'PENDING' && expiry(other) > now;
  return {
    id: booking.id,
    participant: {
      id: booking.participant.id,
      displayName: booking.participant.displayName,
      username: booking.participant.username,
      avatarUrl: booking.participant.avatarUrl,
      participantType: booking.participant.participantType,
    },
    callType: booking.callType,
    durationMinutes: booking.durationMinutes,
    scheduledStartAt: booking.scheduledStartAt,
    scheduledEndAt: booking.scheduledEndAt,
    amountMinorUnits: booking.amountMinorUnits,
    currency: booking.currency,
    status:
      booking.status === 'PENDING' && expiresAt <= now
        ? 'EXPIRED'
        : booking.status,
    participantMessage: booking.participantMessage,
    requestExpiresAt: expiresAt,
    createdAt: booking.createdAt,
    payment: booking.payment && {
      status: booking.payment.status,
      amountMinorUnits: booking.payment.amountMinorUnits,
      currency: booking.payment.currency,
    },
    historyCount: bookings.filter(
      (other) =>
        other.id !== booking.id &&
        other.participantId === booking.participantId &&
        other.status === 'COMPLETED' &&
        other.scheduledStartAt < booking.scheduledStartAt,
    ).length,
    conflictCount: bookings.filter(
      (other) =>
        other.id !== booking.id &&
        active(other) &&
        other.scheduledStartAt < booking.scheduledEndAt &&
        other.scheduledEndAt > booking.scheduledStartAt,
    ).length,
  };
}

router.use(requireAuth);
router.get(
  '/dashboard',
  handle(async (req, res) => {
    const [availability, bookings] = await Promise.all([
      prisma.bookingAvailability.findUnique({ where: { userId: req.userId } }),
      prisma.booking.findMany({
        where: { creatorId: req.userId },
        include: { participant: true, payment: true },
        orderBy: { scheduledStartAt: 'asc' },
      }),
    ]);
    const now = new Date();
    const timezone = availability?.timezone ?? 'UTC';
    const today = localDate(now, timezone);
    const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
    const week = addDays(today, -((weekday + 6) % 7));
    const thisWeek = localMidnight(week, timezone);
    const lastWeek = localMidnight(addDays(week, -7), timezone);
    const nextWeek = localMidnight(addDays(week, 7), timezone);
    const stats = (type?: 'VIDEO' | 'VOICE') => {
      const items = bookings.filter(
        (b) => b.status === 'COMPLETED' && (!type || b.callType === type),
      );
      return {
        total: items.length,
        thisWeek: items.filter(
          (b) =>
            b.scheduledStartAt >= thisWeek && b.scheduledStartAt < nextWeek,
        ).length,
        lastWeek: items.filter(
          (b) =>
            b.scheduledStartAt >= lastWeek && b.scheduledStartAt < thisWeek,
        ).length,
      };
    };
    const earnings = new Map<
      string,
      { month: string; currency: string; amountMinorUnits: number }
    >();
    for (const booking of bookings) {
      if (
        booking.status !== 'COMPLETED' ||
        booking.payment?.status !== 'RELEASED'
      )
        continue;
      const month = localDate(booking.scheduledStartAt, timezone).slice(0, 7);
      const currency = booking.payment.currency;
      const key = `${month}:${currency}`;
      const entry = earnings.get(key) ?? {
        month,
        currency,
        amountMinorUnits: 0,
      };
      entry.amountMinorUnits += booking.payment.amountMinorUnits;
      earnings.set(key, entry);
    }
    res.json({
      serverTime: now,
      creatorId: req.userId,
      timezone,
      bookAheadDays: availability?.bookAheadDays ?? 30,
      currentWeekUpcoming: bookings.filter(
        (b) =>
          b.status === 'ACCEPTED' &&
          b.scheduledStartAt > now &&
          b.scheduledStartAt < nextWeek,
      ).length,
      monthlyEarnings: [...earnings.values()].sort(
        (a, b) =>
          a.month.localeCompare(b.month) ||
          a.currency.localeCompare(b.currency),
      ),
      statistics: {
        liveStreams: { total: 0, thisWeek: 0, lastWeek: 0 },
        videoCalls: stats('VIDEO'),
        audioCalls: stats('VOICE'),
        totalBookings: stats(),
      },
      pendingRequests: bookings
        .filter((b) => b.status === 'PENDING' && expiry(b) > now)
        .map((b) => bookingDto(b, bookings, now)),
      upcomingCalls: bookings
        .filter((b) => b.status === 'ACCEPTED' && b.scheduledEndAt > now)
        .map((b) => bookingDto(b, bookings, now)),
    });
  }),
);
router.get(
  '/notification-preferences',
  handle(async (req, res) => {
    const now = new Date();
    const preferences = await prisma.callNotificationPreference.findMany({
      where: {
        booking: {
          creatorId: req.userId,
          status: 'ACCEPTED',
          scheduledEndAt: { gt: now },
        },
      },
      select: {
        bookingId: true,
        type: true,
        remindAt: true,
        dismissedAt: true,
      },
    });
    res.json({ serverTime: now, preferences });
  }),
);
router.get(
  '/availability/conflicts',
  handle(async (req, res) => {
    const query = z
      .object({
        startDate: dateOnlySchema,
        endDate: dateOnlySchema,
        timezone: timezoneSchema.optional(),
      })
      .refine((value) => value.startDate <= value.endDate, 'Invalid date range')
      .parse(req.query);
    const availability = await prisma.bookingAvailability.findUnique({
      where: { userId: req.userId },
    });
    const timezone = query.timezone ?? availability?.timezone ?? 'UTC';
    const start = localMidnight(query.startDate, timezone);
    const end = localMidnight(addDays(query.endDate, 1), timezone);
    const now = new Date();
    const bookings = await prisma.booking.findMany({
      where: {
        creatorId: req.userId,
        status: 'ACCEPTED',
        scheduledStartAt: { lt: end },
        scheduledEndAt: { gt: start > now ? start : now },
      },
      include: { participant: true },
      orderBy: { scheduledStartAt: 'asc' },
    });
    res.json({
      conflicts: bookings.map((b) => ({
        id: b.id,
        name: b.participant.displayName,
        startsAt: b.scheduledStartAt,
        kind: b.callType === 'VIDEO' ? 'Video' : 'Voice',
      })),
    });
  }),
);
router.get(
  '/availability',
  handle(async (req, res) => {
    const availability = await prisma.bookingAvailability.findUnique({
      where: { userId: req.userId },
      include: {
        unavailableRanges: {
          orderBy: [{ startDate: 'asc' }, { endDate: 'asc' }],
        },
        days: {
          orderBy: { dayOfWeek: 'asc' },
          include: {
            intervals: {
              orderBy: [{ startMinute: 'asc' }, { endMinute: 'asc' }],
            },
          },
        },
      },
    });
    res.json(
      availability
        ? {
            timezone: availability.timezone,
            days: availability.days.map(
              ({ dayOfWeek, isEnabled, intervals }) => ({
                dayOfWeek,
                isEnabled,
                intervals: intervals.map(({ startMinute, endMinute }) => ({
                  startMinute,
                  endMinute,
                })),
              }),
            ),
            unavailableRanges: availability.unavailableRanges.map(
              ({ startDate, endDate, note }) => ({
                startDate: startDate.toISOString().slice(0, 10),
                endDate: endDate.toISOString().slice(0, 10),
                note,
              }),
            ),
            rules: {
              breakMinutes: availability.breakMinutes,
              noticeHours: availability.noticeHours,
              bookAheadDays: availability.bookAheadDays,
            },
          }
        : {
            timezone: null,
            days: Array.from({ length: 7 }, (_, dayOfWeek) => ({
              dayOfWeek,
              isEnabled: false,
              intervals: [],
            })),
            unavailableRanges: [],
            rules: { breakMinutes: 15, noticeHours: 24, bookAheadDays: 30 },
          },
    );
  }),
);
router.put(
  '/availability',
  handle(async (req, res) => {
    const input = availabilitySchema.parse(req.body);
    const days = input.days
      .map((day) => ({
        ...day,
        intervals: day.intervals.sort(
          (a, b) => a.startMinute - b.startMinute || a.endMinute - b.endMinute,
        ),
      }))
      .sort((a, b) => a.dayOfWeek - b.dayOfWeek);
    const data = { timezone: input.timezone, ...input.rules };
    const unavailableRanges = await prisma.$transaction(async (tx) => {
      // Serialize complete saves even before a BookingAvailability row exists.
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${req.userId} FOR UPDATE`;
      const availability = await tx.bookingAvailability.upsert({
        where: { userId: req.userId },
        create: { userId: req.userId, ...data },
        update: data,
      });
      const ranges = [...input.unavailableRanges].sort(
        (a, b) =>
          a.startDate.localeCompare(b.startDate) ||
          a.endDate.localeCompare(b.endDate),
      );
      await tx.unavailableDateRange.deleteMany({
        where: { bookingAvailabilityId: availability.id },
      });
      await tx.unavailableDateRange.createMany({
        data: ranges.map(({ startDate, endDate, note }) => ({
          bookingAvailabilityId: availability.id,
          startDate: new Date(`${startDate}T00:00:00.000Z`),
          endDate: new Date(`${endDate}T00:00:00.000Z`),
          note,
        })),
      });
      await tx.weeklyAvailability.deleteMany({
        where: { bookingAvailabilityId: availability.id },
      });
      for (const day of days) {
        await tx.weeklyAvailability.create({
          data: {
            bookingAvailabilityId: availability.id,
            dayOfWeek: day.dayOfWeek,
            isEnabled: day.isEnabled,
            intervals: { create: day.intervals },
          },
        });
      }
      await tx.bookingSettings.upsert({
        where: { userId: req.userId },
        create: { userId: req.userId, availabilityConfigured: true },
        update: { availabilityConfigured: true },
      });
      return ranges;
    });
    res.json({
      timezone: input.timezone,
      days,
      rules: input.rules,
      unavailableRanges,
    });
  }),
);
router.get(
  '/setup-status',
  (req: Request, res: Response, next: NextFunction) => {
    const userId = (req as AuthRequest).userId;
    void prisma.bookingSettings
      .upsert({
        where: { userId },
        create: { userId },
        update: {},
        select: {
          availabilityConfigured: true,
          pricingConfigured: true,
          aiBrandCallsEnabled: true,
        },
      })
      .then((settings) => {
        const mandatorySetupComplete =
          settings.availabilityConfigured && settings.pricingConfigured;
        res.json({
          ...settings,
          mandatorySetupComplete,
          checklist: {
            completed:
              Number(mandatorySetupComplete) +
              Number(settings.aiBrandCallsEnabled),
            total: 2,
          },
        });
      })
      .catch(next);
  },
);

type Transaction = Prisma.TransactionClient;

// Every writer takes the same creator row lock, including availability saves.
// The post-lock timestamp records when each status/payment action was authorized;
// events from the same action share it, including the 30-second undo deadline.
async function lifecycle<T>(
  creatorId: string,
  fn: (tx: Transaction, now: Date) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${creatorId} FOR UPDATE`;
    return fn(tx, new Date());
  });
}

async function ownedBooking(tx: Transaction, creatorId: string, id: string) {
  const booking = await tx.booking.findFirst({
    where: { id, creatorId },
    include: { participant: true, payment: true },
  });
  if (!booking) throw new HttpError(404, 'Booking not found');
  return booking;
}

function requirePending(booking: BookingWithRelations, now: Date) {
  if (
    booking.status !== 'PENDING' ||
    expiry(booking) <= now ||
    booking.scheduledStartAt <= now
  ) {
    throw new HttpError(409, 'Booking request is no longer available');
  }
}

async function requireNoAcceptedOverlap(
  tx: Transaction,
  booking: BookingWithRelations,
) {
  const availability = await tx.bookingAvailability.findUnique({
    where: { userId: booking.creatorId },
  });
  const buffer = (availability?.breakMinutes ?? 15) * 60000;
  const conflict = await tx.booking.findFirst({
    where: {
      creatorId: booking.creatorId,
      id: { not: booking.id },
      status: 'ACCEPTED',
      scheduledStartAt: {
        lt: new Date(booking.scheduledEndAt.getTime() + buffer),
      },
      scheduledEndAt: {
        gt: new Date(booking.scheduledStartAt.getTime() - buffer),
      },
    },
    select: { id: true },
  });
  if (conflict)
    throw new HttpError(409, 'Booking conflicts with an accepted call');
}

async function refund(
  tx: Transaction,
  booking: BookingWithRelations,
  operationId: string,
  now: Date,
) {
  if (!booking.payment || booking.payment.status !== 'HELD') return null;
  await tx.bookingPayment.update({
    where: { id: booking.payment.id },
    data: { status: 'REFUNDED' },
  });
  const amount = {
    amountMinorUnits: booking.payment.amountMinorUnits,
    currency: booking.payment.currency,
  };
  await tx.bookingEvent.create({
    data: {
      bookingId: booking.id,
      operationId,
      kind: 'REFUND',
      createdAt: now,
      ...amount,
    },
  });
  return amount;
}

async function cancelBooking(
  tx: Transaction,
  booking: BookingWithRelations,
  now: Date,
  operationId: string,
) {
  if (booking.status !== 'ACCEPTED' || booking.scheduledStartAt <= now) {
    throw new HttpError(409, 'Only upcoming calls can be cancelled');
  }
  await refund(tx, booking, operationId, now);
  await tx.callNotificationPreference.deleteMany({
    where: { bookingId: booking.id },
  });
  await tx.booking.update({
    where: { id: booking.id },
    data: { status: 'CANCELLED' },
  });
  await tx.bookingEvent.create({
    data: {
      bookingId: booking.id,
      operationId,
      kind: 'STATUS',
      fromStatus: 'ACCEPTED',
      toStatus: 'CANCELLED',
      createdAt: now,
    },
  });
}

router.post(
  '/:id/notification-preference',
  handle(async (req, res) => {
    const input = z
      .object({
        type: z.enum(['UPCOMING', 'LIVE']),
        action: z.enum(['dismiss', 'remind']),
      })
      .strict()
      .parse(req.body);
    const result = await lifecycle(req.userId, async (tx, now) => {
      const booking = await ownedBooking(tx, req.userId, req.params.id!);
      if (
        booking.status !== 'ACCEPTED' ||
        booking.scheduledEndAt <= now ||
        (input.type === 'UPCOMING' && booking.scheduledStartAt <= now) ||
        (input.type === 'LIVE' && booking.scheduledStartAt > now) ||
        (input.action === 'remind' && input.type !== 'UPCOMING')
      ) {
        throw new HttpError(409, 'Notification action is no longer available');
      }
      const data =
        input.action === 'remind'
          ? {
              remindAt: new Date(now.getTime() + 5 * 60_000),
              dismissedAt: null,
            }
          : { remindAt: null, dismissedAt: now };
      const preference = await tx.callNotificationPreference.upsert({
        where: { bookingId_type: { bookingId: booking.id, type: input.type } },
        create: { bookingId: booking.id, type: input.type, ...data },
        update: data,
        select: {
          bookingId: true,
          type: true,
          remindAt: true,
          dismissedAt: true,
        },
      });
      return { serverTime: now, preference };
    });
    res.json(result);
  }),
);

router.post(
  '/cancel-upcoming',
  handle(async (req, res) => {
    const { bookingIds } = z
      .object({ bookingIds: z.array(z.string().min(1)) })
      .strict()
      .parse(req.body);
    if (new Set(bookingIds).size !== bookingIds.length)
      throw new HttpError(400, 'Duplicate booking IDs');
    await lifecycle(req.userId, async (tx, now) => {
      const bookings = await tx.booking.findMany({
        where: {
          creatorId: req.userId,
          status: 'ACCEPTED',
          scheduledStartAt: { gt: now },
        },
        include: { participant: true, payment: true },
      });
      const expected = new Set(bookingIds);
      if (
        bookings.length !== expected.size ||
        bookings.some((booking) => !expected.has(booking.id))
      ) {
        throw new HttpError(409, 'Upcoming calls have changed');
      }
      const operationId = randomUUID();
      for (const booking of bookings)
        await cancelBooking(tx, booking, now, operationId);
    });
    res.json({ bookingIds });
  }),
);

router.post(
  '/:id/accept',
  handle(async (req, res) => {
    const bookingId = req.params.id!;
    await lifecycle(req.userId, async (tx, now) => {
      const booking = await ownedBooking(tx, req.userId, bookingId);
      requirePending(booking, now);
      await requireNoAcceptedOverlap(tx, booking);
      await tx.booking.update({
        where: { id: booking.id },
        data: { status: 'ACCEPTED' },
      });
      await tx.bookingEvent.create({
        data: {
          bookingId,
          operationId: randomUUID(),
          kind: 'STATUS',
          fromStatus: 'PENDING',
          toStatus: 'ACCEPTED',
          createdAt: now,
        },
      });
    });
    res.json({ bookingId });
  }),
);

router.post(
  '/:id/decline',
  handle(async (req, res) => {
    const input = z
      .object({
        reason: z.enum([
          "I'm not available then",
          'Not something I offer',
          'Fully booked this week',
          'Other',
        ]),
        message: z.string().max(300).trim().optional(),
        includeBookingLink: z.boolean(),
      })
      .strict()
      .parse(req.body);
    const bookingId = req.params.id!;
    const result = await lifecycle(req.userId, async (tx, now) => {
      const booking = await ownedBooking(tx, req.userId, bookingId);
      requirePending(booking, now);
      const operationId = randomUUID();
      const undoExpiresAt = new Date(now.getTime() + DECLINE_UNDO_WINDOW_MS);
      const amount = await refund(tx, booking, operationId, now);
      await tx.booking.update({
        where: { id: bookingId },
        data: { status: 'DECLINED' },
      });
      await tx.bookingEvent.create({
        data: {
          bookingId,
          operationId,
          kind: 'STATUS',
          fromStatus: 'PENDING',
          toStatus: 'DECLINED',
          createdAt: now,
          reason: input.reason,
          message: input.message,
          includeBookingLink: input.includeBookingLink,
          undoExpiresAt,
        },
      });
      return { bookingId, operationId, refund: amount, undoExpiresAt };
    });
    res.json(result);
  }),
);

router.post(
  '/:id/undo-decline',
  handle(async (req, res) => {
    const { operationId } = z
      .object({ operationId: z.string().min(1) })
      .strict()
      .parse(req.body);
    const bookingId = req.params.id!;
    await lifecycle(req.userId, async (tx, now) => {
      const booking = await ownedBooking(tx, req.userId, bookingId);
      const decline = await tx.bookingEvent.findFirst({
        where: { bookingId, operationId, kind: 'STATUS', toStatus: 'DECLINED' },
      });
      const alreadyUndone = await tx.bookingEvent.findFirst({
        where: {
          bookingId,
          operationId,
          kind: 'STATUS',
          fromStatus: 'DECLINED',
          toStatus: 'PENDING',
        },
        select: { id: true },
      });
      if (
        booking.status !== 'DECLINED' ||
        !decline ||
        alreadyUndone ||
        !decline.undoExpiresAt ||
        decline.undoExpiresAt <= now ||
        expiry(booking) <= now ||
        booking.scheduledStartAt <= now
      ) {
        throw new HttpError(409, 'Decline can no longer be undone');
      }
      await requireNoAcceptedOverlap(tx, booking);
      const refundEvent = await tx.bookingEvent.findFirst({
        where: { bookingId, operationId, kind: 'REFUND' },
      });
      if (refundEvent) {
        if (!booking.payment || booking.payment.status !== 'REFUNDED')
          throw new HttpError(409, 'Refund cannot be reversed');
        await tx.bookingPayment.update({
          where: { id: booking.payment.id },
          data: { status: 'HELD' },
        });
        await tx.bookingEvent.create({
          data: {
            bookingId,
            operationId,
            kind: 'REFUND_REVERSAL',
            createdAt: now,
            amountMinorUnits: refundEvent.amountMinorUnits,
            currency: refundEvent.currency,
          },
        });
      }
      await tx.booking.update({
        where: { id: bookingId },
        data: { status: 'PENDING' },
      });
      await tx.bookingEvent.create({
        data: {
          bookingId,
          operationId,
          kind: 'STATUS',
          fromStatus: 'DECLINED',
          toStatus: 'PENDING',
          createdAt: now,
        },
      });
    });
    res.json({ bookingId });
  }),
);

router.post(
  '/:id/cancel',
  handle(async (req, res) => {
    const bookingId = req.params.id!;
    await lifecycle(req.userId, async (tx, now) => {
      const booking = await ownedBooking(tx, req.userId, bookingId);
      await cancelBooking(tx, booking, now, randomUUID());
    });
    res.json({ bookingId });
  }),
);

router.get(
  '/:id',
  handle(async (req, res) => {
    const bookings = await prisma.booking.findMany({
      where: { creatorId: req.userId },
      include: { participant: true, payment: true },
    });
    const booking = bookings.find((b) => b.id === req.params.id);
    if (!booking) {
      res.status(404).json({ error: 'Not found' });
      return;
    }
    res.json(bookingDto(booking, bookings, new Date()));
  }),
);

export default router;
