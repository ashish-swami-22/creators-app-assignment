CREATE TABLE "BookingAvailability" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "timezone" TEXT NOT NULL,
    "days" JSONB NOT NULL,
    "breakMinutes" INTEGER NOT NULL DEFAULT 15,
    "noticeHours" INTEGER NOT NULL DEFAULT 24,
    "bookAheadDays" INTEGER NOT NULL DEFAULT 30,
    CONSTRAINT "BookingAvailability_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "BookingAvailability_userId_key" ON "BookingAvailability"("userId");
ALTER TABLE "BookingAvailability" ADD CONSTRAINT "BookingAvailability_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
