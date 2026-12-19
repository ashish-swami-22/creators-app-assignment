ALTER TABLE "BookingAvailability"
  ADD COLUMN "demoRangesInitialized" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "UnavailableDateRange" (
  "id" TEXT NOT NULL,
  "bookingAvailabilityId" TEXT NOT NULL,
  "startDate" DATE NOT NULL,
  "endDate" DATE NOT NULL,
  "note" TEXT,
  CONSTRAINT "UnavailableDateRange_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "UnavailableDateRange_valid_dates" CHECK ("startDate" <= "endDate"),
  CONSTRAINT "UnavailableDateRange_bookingAvailabilityId_fkey" FOREIGN KEY ("bookingAvailabilityId") REFERENCES "BookingAvailability"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "UnavailableDateRange_bookingAvailabilityId_startDate_idx"
  ON "UnavailableDateRange"("bookingAvailabilityId", "startDate");
