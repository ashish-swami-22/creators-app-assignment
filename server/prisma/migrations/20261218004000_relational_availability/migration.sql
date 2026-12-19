ALTER TABLE "BookingAvailability"
  ADD COLUMN "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "BookingAvailability" ALTER COLUMN "updatedAt" DROP DEFAULT;

CREATE TABLE "WeeklyAvailability" (
  "id" TEXT NOT NULL,
  "bookingAvailabilityId" TEXT NOT NULL,
  "dayOfWeek" INTEGER NOT NULL,
  "isEnabled" BOOLEAN NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "WeeklyAvailability_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "WeeklyAvailability_bookingAvailabilityId_dayOfWeek_key" ON "WeeklyAvailability"("bookingAvailabilityId", "dayOfWeek");
ALTER TABLE "WeeklyAvailability" ADD CONSTRAINT "WeeklyAvailability_bookingAvailabilityId_fkey" FOREIGN KEY ("bookingAvailabilityId") REFERENCES "BookingAvailability"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "AvailabilityInterval" (
  "id" TEXT NOT NULL,
  "weeklyAvailabilityId" TEXT NOT NULL,
  "startMinute" INTEGER NOT NULL,
  "endMinute" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AvailabilityInterval_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "AvailabilityInterval_weeklyAvailabilityId_idx" ON "AvailabilityInterval"("weeklyAvailabilityId");
ALTER TABLE "AvailabilityInterval" ADD CONSTRAINT "AvailabilityInterval_weeklyAvailabilityId_fkey" FOREIGN KEY ("weeklyAvailabilityId") REFERENCES "WeeklyAvailability"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "WeeklyAvailability" ("id", "bookingAvailabilityId", "dayOfWeek", "isEnabled", "updatedAt")
SELECT md5(a."id" || ':' || (day.value->>'dayOfWeek')), a."id", (day.value->>'dayOfWeek')::integer, (day.value->>'isEnabled')::boolean, CURRENT_TIMESTAMP
FROM "BookingAvailability" a CROSS JOIN LATERAL jsonb_array_elements(a."days") AS day(value);

INSERT INTO "AvailabilityInterval" ("id", "weeklyAvailabilityId", "startMinute", "endMinute", "updatedAt")
SELECT md5(a."id" || ':' || (day.value->>'dayOfWeek') || ':' || slot.ordinality::text),
       md5(a."id" || ':' || (day.value->>'dayOfWeek')),
       (slot.value->>'startMinute')::integer, (slot.value->>'endMinute')::integer, CURRENT_TIMESTAMP
FROM "BookingAvailability" a
CROSS JOIN LATERAL jsonb_array_elements(a."days") AS day(value)
CROSS JOIN LATERAL jsonb_array_elements(day.value->'intervals') WITH ORDINALITY AS slot(value, ordinality);

ALTER TABLE "BookingAvailability" DROP COLUMN "days";
