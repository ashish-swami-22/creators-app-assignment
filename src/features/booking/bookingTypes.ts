export type BookingData = {
  id: string;
  participant: {
    id: string;
    displayName: string;
    username: string;
    avatarUrl: string | null;
    participantType: 'FAN' | 'BRAND';
  };
  callType: 'VIDEO' | 'VOICE';
  durationMinutes: number;
  scheduledStartAt: string;
  scheduledEndAt: string;
  meetingUrl?: string | null;
  amountMinorUnits: number;
  currency: string;
  status:
    'PENDING' | 'ACCEPTED' | 'DECLINED' | 'CANCELLED' | 'COMPLETED' | 'EXPIRED';
  participantMessage: string | null;
  requestExpiresAt: string;
  createdAt: string;
  payment: {
    status: 'HELD' | 'RELEASED' | 'REFUNDED';
    amountMinorUnits: number;
    currency: string;
  } | null;
  historyCount: number;
  conflictCount: number;
};

export type BookingStatistic = {
  total: number;
  thisWeek: number;
  lastWeek: number;
};
export type BookingDashboard = {
  serverTime: string;
  creatorId: string;
  timezone: string;
  bookAheadDays: number;
  currentWeekUpcoming: number;
  monthlyEarnings: {
    month: string;
    currency: string;
    amountMinorUnits: number;
  }[];
  statistics: {
    liveStreams: BookingStatistic;
    videoCalls: BookingStatistic;
    audioCalls: BookingStatistic;
    totalBookings: BookingStatistic;
  };
  pendingRequests: BookingData[];
  upcomingCalls: BookingData[];
};

export type AvailabilityConflict = {
  id: string;
  name: string;
  startsAt: string;
  kind: string;
};
