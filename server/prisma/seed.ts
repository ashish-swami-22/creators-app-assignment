import { randomUUID } from 'node:crypto';
import { constants } from 'node:fs';
import { copyFile, mkdir, unlink } from 'node:fs/promises';
import path from 'node:path';
import { Prisma, PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function seedAvailability(
  tx: Prisma.TransactionClient,
  userId: string,
): Promise<void> {
  const hours = [
    [
      [600, 780],
      [900, 1080],
    ],
    [
      [600, 780],
      [840, 1080],
    ],
    [[600, 1080]],
    [
      [660, 780],
      [840, 1080],
    ],
    [[600, 960]],
    [[660, 840]],
    [],
  ];
  const inserted = await tx.bookingAvailability.createMany({
    data: [{ userId, timezone: 'Asia/Kolkata' }],
    skipDuplicates: true,
  });
  const availability = await tx.bookingAvailability.findUniqueOrThrow({
    where: { userId },
  });
  if (inserted.count) {
    for (const [dayOfWeek, intervals] of hours.entries()) {
      await tx.weeklyAvailability.create({
        data: {
          bookingAvailabilityId: availability.id,
          dayOfWeek,
          isEnabled: intervals.length > 0,
          intervals: {
            create: intervals.map(([startMinute, endMinute]) => ({
              startMinute,
              endMinute,
            })),
          },
        },
      });
    }
    await tx.bookingSettings.upsert({
      where: { userId },
      create: { userId, availabilityConfigured: true },
      update: { availabilityConfigured: true },
    });
  }
  if (!availability.demoRangesInitialized) {
    const existingRanges = await tx.unavailableDateRange.count({
      where: { bookingAvailabilityId: availability.id },
    });
    if (existingRanges === 0) {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: availability.timezone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).formatToParts(new Date());
      const year = parts.find((part) => part.type === 'year')!.value;
      const month = parts.find((part) => part.type === 'month')!.value;
      const day = parts.find((part) => part.type === 'day')!.value;
      const startDate = new Date(`${year}-${month}-${day}T00:00:00.000Z`);
      startDate.setUTCDate(startDate.getUTCDate() + 30);
      const endDate = new Date(startDate);
      endDate.setUTCDate(endDate.getUTCDate() + 3);
      await tx.unavailableDateRange.create({
        data: {
          bookingAvailabilityId: availability.id,
          startDate,
          endDate,
          note: 'Travelling',
        },
      });
    }
    await tx.bookingAvailability.update({
      where: { id: availability.id },
      data: { demoRangesInitialized: true },
    });
  }
}

async function seedBookings(
  tx: Prisma.TransactionClient,
  userId: string,
): Promise<void> {
  const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
  if (user.demoBookingsInitializedAt) return;
  const now = new Date();
  await tx.user.update({
    where: { id: userId },
    data: { demoBookingsInitializedAt: now },
  });
  const settings = await tx.bookingSettings.findUnique({ where: { userId } });
  if (!settings) {
    await tx.bookingSettings.create({
      data: {
        userId,
        pricingConfigured: true,
        videoPriceMinorUnits: 150000,
        voicePriceMinorUnits: 80000,
      },
    });
  } else if (
    !settings.pricingConfigured &&
    settings.videoPriceMinorUnits === null &&
    settings.voicePriceMinorUnits === null
  ) {
    await tx.bookingSettings.update({
      where: { userId },
      data: {
        pricingConfigured: true,
        videoPriceMinorUnits: 150000,
        voicePriceMinorUnits: 80000,
      },
    });
  }
  const examples = [
    {
      name: 'Priya Sharma',
      username: 'priya.wellness',
      type: 'VIDEO' as const,
      minutes: 30,
      days: 3,
      status: 'PENDING' as const,
      message:
        "Excited to chat about my wellness routine — first time booking! I'd love tips on building a morning habit.",
    },
    {
      name: 'Rohan Mehta',
      username: 'rohan.lifts',
      type: 'VOICE' as const,
      minutes: 15,
      days: 4,
      status: 'PENDING' as const,
      message: 'Quick fitness Q&A, following up on your last reel.',
    },
    {
      name: 'Kabir Singh',
      username: 'kabir.singh',
      type: 'VIDEO' as const,
      minutes: 30,
      days: 1,
      status: 'ACCEPTED' as const,
      message: null,
    },
    {
      name: 'Ananya Rao',
      username: 'ananya.rao',
      type: 'VOICE' as const,
      minutes: 15,
      days: 2,
      status: 'ACCEPTED' as const,
      message: null,
    },
    {
      name: 'Meera Iyer',
      username: 'meera.iyer',
      type: 'VIDEO' as const,
      minutes: 30,
      days: 5,
      status: 'ACCEPTED' as const,
      message: null,
    },
  ];
  for (const example of examples) {
    const start = new Date(now.getTime() + example.days * 86400000);
    const amount = example.type === 'VIDEO' ? 150000 : 80000;
    await tx.booking.create({
      data: {
        creator: { connect: { id: userId } },
        participant: {
          create: {
            displayName: example.name,
            username: example.username,
            participantType: 'FAN',
          },
        },
        callType: example.type,
        durationMinutes: example.minutes,
        scheduledStartAt: start,
        scheduledEndAt: new Date(start.getTime() + example.minutes * 60000),
        amountMinorUnits: amount,
        currency: 'INR',
        status: example.status,
        participantMessage: example.message,
        createdAt: new Date(now.getTime() - 26 * 3600000),
        payment: {
          create: {
            status: 'HELD',
            amountMinorUnits: amount,
            currency: 'INR',
          },
        },
      },
    });
  }
}

async function seed(): Promise<void> {
  if (
    process.env.NODE_ENV !== 'development' &&
    (!process.env.DEMO_EMAIL || !process.env.DEMO_PASSWORD)
  ) {
    return;
  }

  const email = (process.env.DEMO_EMAIL ?? 'aanya@example.com')
    .trim()
    .toLowerCase();
  const password = process.env.DEMO_PASSWORD ?? 'Demo@1234';
  if (process.env.NODE_ENV === 'production' && password === 'Demo@1234') {
    throw new Error('Set a non-default DEMO_PASSWORD in production');
  }

  const existingUser = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });
  if (existingUser) return;

  const passwordHash = await bcrypt.hash(password, 12);
  const uploadDir = path.resolve(process.env.UPLOAD_DIR ?? './uploads');
  const photoPath = `${randomUUID()}.png`;
  const photoFile = path.join(uploadDir, photoPath);
  await mkdir(uploadDir, { recursive: true });
  await copyFile(
    new URL('./demo-avatar.png', import.meta.url),
    photoFile,
    constants.COPYFILE_EXCL,
  );
  let created = false;
  try {
    let username = 'aanya';
    while (true) {
      try {
        await prisma.$transaction(
          async (tx) => {
            const user = await tx.user.create({
              data: {
                email,
                passwordHash,
                profile: {
                  create: {
                    firstName: 'Aanya',
                    lastName: 'Kapoor',
                    username,
                    photoPath,
                    completed: true,
                  },
                },
                website: { create: { color: 'purple', font: 'geist' } },
                bookingSettings: { create: {} },
              },
            });
            await seedAvailability(tx, user.id);
            await seedBookings(tx, user.id);
          },
          { timeout: 30000 },
        );
        created = true;
        break;
      } catch (error) {
        if (
          !(error instanceof Prisma.PrismaClientKnownRequestError) ||
          error.code !== 'P2002'
        ) {
          throw error;
        }
        // Another seed may have created the account after the initial lookup.
        const existingUser = await prisma.user.findUnique({
          where: { email },
          select: { id: true },
        });
        if (existingUser) break;
        if (
          !(await prisma.creatorProfile.findUnique({
            where: { username },
            select: { id: true },
          }))
        ) {
          throw error;
        }
        username = `aanya_${randomUUID().replaceAll('-', '').slice(0, 12)}`;
      }
    }
  } finally {
    if (!created) await unlink(photoFile);
  }
}

seed()
  .catch(() => {
    console.error(
      'Demo seed failed. Check the database and demo account configuration.',
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
