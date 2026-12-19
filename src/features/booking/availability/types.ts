export type AvailabilityInterval = {
  startMinute: number;
  endMinute: number;
};

export type AvailabilityDay = {
  dayOfWeek: number;
  isEnabled: boolean;
  intervals: AvailabilityInterval[];
};

export type AvailabilityRules = {
  breakMinutes: number;
  noticeHours: number;
  bookAheadDays: number;
};

export type UnavailableRange = {
  startDate: string;
  endDate: string;
  note: string | null;
};

export type AvailabilityDto = {
  timezone: string | null;
  days: AvailabilityDay[];
  rules: AvailabilityRules;
  unavailableRanges: UnavailableRange[];
};
