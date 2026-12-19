CREATE TYPE "CallNotificationType" AS ENUM ('UPCOMING', 'LIVE');

CREATE TABLE "CallNotificationPreference" (
  "id" TEXT PRIMARY KEY,
  "bookingId" TEXT NOT NULL REFERENCES "Booking"("id") ON DELETE CASCADE,
  "type" "CallNotificationType" NOT NULL,
  "remindAt" TIMESTAMPTZ(3),
  "dismissedAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL
);

CREATE UNIQUE INDEX "CallNotificationPreference_bookingId_type_key" ON "CallNotificationPreference"("bookingId", "type");
