CREATE TABLE "BookingSettings" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "availabilityConfigured" BOOLEAN NOT NULL DEFAULT false,
    "pricingConfigured" BOOLEAN NOT NULL DEFAULT false,
    "aiBrandCallsEnabled" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "BookingSettings_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "BookingSettings_userId_key" ON "BookingSettings"("userId");
ALTER TABLE "BookingSettings" ADD CONSTRAINT "BookingSettings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
