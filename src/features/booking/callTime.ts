import type { BookingData } from './bookingTypes';

export const JOIN_WINDOW_MS = 600_000;
export const NOTIFICATION_LEAD_MS = 600_000;
export const REMINDER_MS = 300_000;

export type CallNotificationType = 'UPCOMING' | 'LIVE';
export type CallNotificationPreference = {
  bookingId: string;
  type: CallNotificationType;
  remindAt: string | null;
  dismissedAt: string | null;
};
export type CallState =
  'INELIGIBLE' | 'SCHEDULED' | 'JOIN_WINDOW' | 'LIVE' | 'ENDED';

function callTimes(booking: BookingData): [number, number] | null {
  if (booking.status !== 'ACCEPTED') return null;
  const start = Date.parse(booking.scheduledStartAt);
  const end = Date.parse(booking.scheduledEndAt);
  return Number.isFinite(start) && Number.isFinite(end) && end > start
    ? [start, end]
    : null;
}

export function joinDestination(
  booking: BookingData,
  now: number,
): string | null {
  const state = callState(booking, now);
  if ((state !== 'JOIN_WINDOW' && state !== 'LIVE') || !booking.meetingUrl)
    return null;
  try {
    const url = new URL(booking.meetingUrl);
    return url.protocol === 'https:' && !url.username && !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
}

export function callState(booking: BookingData, now: number): CallState {
  const times = callTimes(booking);
  if (!times) return 'INELIGIBLE';
  const [start, end] = times;
  if (now >= end) return 'ENDED';
  if (now >= start) return 'LIVE';
  if (now >= start - JOIN_WINDOW_MS) return 'JOIN_WINDOW';
  return 'SCHEDULED';
}

export function formatRemaining(ms: number): string {
  const minutes = Math.ceil(Math.max(0, ms) / 60_000);
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  if (!hours) return `${minutes} min`;
  return remainder ? `${hours} hr ${remainder} min` : `${hours} hr`;
}

export function formatElapsed(ms: number): string {
  const seconds = Math.floor(Math.max(0, ms) / 1_000);
  const hours = Math.floor(seconds / 3_600);
  const minutes = Math.floor((seconds % 3_600) / 60);
  const remainder = seconds % 60;
  const paddedSeconds = String(remainder).padStart(2, '0');
  return hours
    ? `${hours}:${String(minutes).padStart(2, '0')}:${paddedSeconds}`
    : `${minutes}:${paddedSeconds}`;
}

export function formatElapsedMinutes(ms: number): string {
  const minutes = Math.floor(Math.max(0, ms) / 60_000);
  if (minutes === 0) return 'less than a minute';
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return hours ? `${hours} hr${rest ? ` ${rest} min` : ''}` : `${minutes} min`;
}

export function formatCallDateTime(iso: string, timezone: string): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(iso));
}

export function nextCallBoundary(
  bookings: readonly BookingData[],
  preferences: readonly CallNotificationPreference[],
  now: number,
): number | null {
  let next = Infinity;
  for (const booking of bookings) {
    const times = callTimes(booking);
    if (!times) continue;
    const [start, end] = times;
    for (const boundary of [
      start - JOIN_WINDOW_MS,
      start - NOTIFICATION_LEAD_MS,
      start,
      end,
    ]) {
      if (boundary > now && boundary < next) next = boundary;
    }
    const preference = preferences.find(
      (item) => item.bookingId === booking.id && item.type === 'UPCOMING',
    );
    if (preference && !preference.dismissedAt && preference.remindAt) {
      const reminder = Date.parse(preference.remindAt);
      if (reminder > now && reminder < start && reminder < next)
        next = reminder;
    }
  }
  return Number.isFinite(next) ? next : null;
}

export function selectCallNotification(
  bookings: readonly BookingData[],
  preferences: readonly CallNotificationPreference[],
  now: number,
): { booking: BookingData; type: CallNotificationType } | null {
  let selected: {
    booking: BookingData;
    type: CallNotificationType;
    start: number;
  } | null = null;
  for (const booking of bookings) {
    const times = callTimes(booking);
    if (!times) continue;
    const [start, end] = times;
    if (now < start - NOTIFICATION_LEAD_MS || now >= end) continue;
    const type = now >= start ? 'LIVE' : 'UPCOMING';
    const preference = preferences.find(
      (item) => item.bookingId === booking.id && item.type === type,
    );
    if (preference?.dismissedAt) continue;
    if (
      type === 'UPCOMING' &&
      preference?.remindAt &&
      Date.parse(preference.remindAt) > now
    )
      continue;
    if (
      !selected ||
      (type === 'LIVE' && selected.type !== 'LIVE') ||
      (type === selected.type &&
        (start < selected.start ||
          (start === selected.start && booking.id < selected.booking.id)))
    ) {
      selected = { booking, type, start };
    }
  }
  return selected ? { booking: selected.booking, type: selected.type } : null;
}
