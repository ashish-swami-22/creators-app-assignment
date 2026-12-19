CREATE TYPE "BookingParticipantType" AS ENUM ('FAN', 'BRAND');
CREATE TYPE "BookingCallType" AS ENUM ('VIDEO', 'VOICE');
CREATE TYPE "BookingStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED', 'CANCELLED', 'COMPLETED', 'EXPIRED');
CREATE TYPE "BookingPaymentStatus" AS ENUM ('HELD', 'RELEASED', 'REFUNDED');
ALTER TABLE "User" ADD COLUMN "demoBookingsInitializedAt" TIMESTAMPTZ(3);
ALTER TABLE "BookingSettings" ADD COLUMN "videoPriceMinorUnits" INTEGER, ADD COLUMN "voicePriceMinorUnits" INTEGER,
  ADD CONSTRAINT "BookingSettings_prices_check" CHECK (("videoPriceMinorUnits" IS NULL OR "videoPriceMinorUnits" >= 0) AND ("voicePriceMinorUnits" IS NULL OR "voicePriceMinorUnits" >= 0));
CREATE TABLE "BookingParticipant" (
 "id" TEXT PRIMARY KEY, "displayName" TEXT NOT NULL, "username" TEXT NOT NULL, "avatarUrl" TEXT,
 "participantType" "BookingParticipantType" NOT NULL, "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMPTZ(3) NOT NULL
);
CREATE TABLE "Booking" (
 "id" TEXT PRIMARY KEY, "creatorId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
 "participantId" TEXT NOT NULL REFERENCES "BookingParticipant"("id") ON DELETE RESTRICT,
 "callType" "BookingCallType" NOT NULL, "durationMinutes" INTEGER NOT NULL,
 "scheduledStartAt" TIMESTAMPTZ(3) NOT NULL, "scheduledEndAt" TIMESTAMPTZ(3) NOT NULL,
 "amountMinorUnits" INTEGER NOT NULL, "currency" TEXT NOT NULL DEFAULT 'INR', "status" "BookingStatus" NOT NULL DEFAULT 'PENDING',
 "participantMessage" TEXT, "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMPTZ(3) NOT NULL,
 CONSTRAINT "Booking_values_check" CHECK ("durationMinutes" > 0 AND "scheduledEndAt" = "scheduledStartAt" + "durationMinutes" * INTERVAL '1 minute' AND "amountMinorUnits" >= 0 AND "currency" = 'INR')
);
CREATE INDEX "Booking_creatorId_status_scheduledStartAt_idx" ON "Booking"("creatorId", "status", "scheduledStartAt");
CREATE INDEX "Booking_creatorId_participantId_scheduledStartAt_idx" ON "Booking"("creatorId", "participantId", "scheduledStartAt");
CREATE TABLE "BookingPayment" (
 "id" TEXT PRIMARY KEY, "bookingId" TEXT NOT NULL UNIQUE REFERENCES "Booking"("id") ON DELETE CASCADE,
 "status" "BookingPaymentStatus" NOT NULL, "amountMinorUnits" INTEGER NOT NULL, "currency" TEXT NOT NULL DEFAULT 'INR',
 "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMPTZ(3) NOT NULL,
 CONSTRAINT "BookingPayment_values_check" CHECK ("amountMinorUnits" >= 0 AND "currency" = 'INR')
);
