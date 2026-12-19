import assert from 'node:assert/strict';
import test from 'node:test';
import {
  callState,
  formatCallDateTime,
  formatElapsed,
  formatElapsedMinutes,
  formatRemaining,
  joinDestination,
  JOIN_WINDOW_MS,
  NOTIFICATION_LEAD_MS,
  REMINDER_MS,
  nextCallBoundary,
  selectCallNotification,
} from './callTime.ts';
import type { BookingData } from './bookingTypes.ts';
import type { CallNotificationPreference } from './callTime.ts';

const start = Date.parse('2026-10-22T15:00:00Z');
const end = start + 30 * 60_000;
const booking: BookingData = {
  id: 'b',
  participant: {
    id: 'p',
    displayName: 'Alex',
    username: 'alex',
    avatarUrl: null,
    participantType: 'FAN',
  },
  callType: 'VIDEO',
  durationMinutes: 30,
  scheduledStartAt: new Date(start).toISOString(),
  scheduledEndAt: new Date(end).toISOString(),
  amountMinorUnits: 100,
  currency: 'USD',
  status: 'ACCEPTED',
  participantMessage: null,
  requestExpiresAt: new Date(start).toISOString(),
  createdAt: new Date(start).toISOString(),
  payment: null,
  historyCount: 0,
  conflictCount: 0,
};
const preference = (
  type: 'UPCOMING' | 'LIVE',
  overrides: Partial<CallNotificationPreference> = {},
): CallNotificationPreference => ({
  bookingId: booking.id,
  type,
  remindAt: null,
  dismissedAt: null,
  ...overrides,
});

test('call states change at exact join, start and end boundaries', () => {
  assert.equal(JOIN_WINDOW_MS, 600_000);
  assert.equal(NOTIFICATION_LEAD_MS, 600_000);
  assert.equal(REMINDER_MS, 300_000);
  assert.equal(callState(booking, start - JOIN_WINDOW_MS - 1), 'SCHEDULED');
  assert.equal(callState(booking, start - JOIN_WINDOW_MS), 'JOIN_WINDOW');
  assert.equal(callState(booking, start - 8 * 60_000), 'JOIN_WINDOW');
  assert.equal(callState(booking, start - 1), 'JOIN_WINDOW');
  assert.equal(callState(booking, start), 'LIVE');
  assert.equal(callState(booking, start + 2 * 60_000), 'LIVE');
  assert.equal(callState(booking, end - 1), 'LIVE');
  assert.equal(callState(booking, end), 'ENDED');
  assert.equal(callState(booking, end + 1), 'ENDED');
  for (const status of [
    'PENDING',
    'DECLINED',
    'CANCELLED',
    'COMPLETED',
    'EXPIRED',
  ] as const) {
    assert.equal(callState({ ...booking, status }, start), 'INELIGIBLE');
  }
  assert.equal(
    callState({ ...booking, scheduledStartAt: 'invalid' }, start),
    'INELIGIBLE',
  );
  assert.equal(
    callState({ ...booking, scheduledEndAt: booking.scheduledStartAt }, start),
    'INELIGIBLE',
  );
});

test('notifications expire at the end and live takes priority with deterministic ordering', () => {
  const a = { ...booking, id: 'a' };
  const later = {
    ...booking,
    id: 'later',
    scheduledStartAt: new Date(start + 60_000).toISOString(),
    scheduledEndAt: new Date(end + 60_000).toISOString(),
  };
  assert.equal(
    selectCallNotification([booking], [], start - NOTIFICATION_LEAD_MS - 1),
    null,
  );
  assert.deepEqual(
    selectCallNotification([booking], [], start - NOTIFICATION_LEAD_MS),
    { booking, type: 'UPCOMING' },
  );
  assert.deepEqual(selectCallNotification([later, booking, a], [], start), {
    booking: a,
    type: 'LIVE',
  });
  assert.deepEqual(selectCallNotification([booking], [], end - 1), {
    booking,
    type: 'LIVE',
  });
  assert.equal(selectCallNotification([booking], [], end), null);
  assert.equal(
    selectCallNotification([{ ...booking, status: 'CANCELLED' }], [], start),
    null,
  );
  const earlier = {
    ...booking,
    id: 'z',
    scheduledStartAt: new Date(start - 60_000).toISOString(),
  };
  assert.deepEqual(selectCallNotification([a, earlier], [], start), {
    booking: earlier,
    type: 'LIVE',
  });
});

test('upcoming reminders and dismissals are independent from live dismissal', () => {
  const reminder = start - REMINDER_MS;
  const snoozed = preference('UPCOMING', {
    remindAt: new Date(reminder).toISOString(),
  });
  assert.equal(
    selectCallNotification([booking], [snoozed], reminder - 1),
    null,
  );
  assert.deepEqual(selectCallNotification([booking], [snoozed], reminder), {
    booking,
    type: 'UPCOMING',
  });
  const dismissed = preference('UPCOMING', {
    dismissedAt: new Date(reminder).toISOString(),
  });
  assert.equal(selectCallNotification([booking], [dismissed], reminder), null);
  assert.deepEqual(selectCallNotification([booking], [dismissed], start), {
    booking,
    type: 'LIVE',
  });
  assert.equal(
    selectCallNotification(
      [booking],
      [preference('LIVE', { dismissedAt: new Date(start).toISOString() })],
      start,
    ),
    null,
  );
  assert.deepEqual(
    selectCallNotification(
      [booking],
      [preference('LIVE', { dismissedAt: new Date(start).toISOString() })],
      reminder,
    ),
    { booking, type: 'UPCOMING' },
  );
});

test('next boundary includes future reminders and excludes expired or ineligible calls', () => {
  const reminder = start - REMINDER_MS;
  const snoozed = preference('UPCOMING', {
    remindAt: new Date(reminder).toISOString(),
  });
  assert.equal(
    nextCallBoundary([booking], [snoozed], start - JOIN_WINDOW_MS - 1),
    start - JOIN_WINDOW_MS,
  );
  assert.equal(
    nextCallBoundary([booking], [snoozed], start - JOIN_WINDOW_MS),
    reminder,
  );
  assert.equal(nextCallBoundary([booking], [snoozed], reminder), start);
  assert.equal(nextCallBoundary([booking], [snoozed], start), end);
  assert.equal(nextCallBoundary([booking], [snoozed], end), null);
  assert.equal(
    nextCallBoundary(
      [{ ...booking, status: 'PENDING' }],
      [snoozed],
      reminder - 1,
    ),
    null,
  );
  assert.equal(
    nextCallBoundary(
      [booking],
      [{ ...snoozed, dismissedAt: new Date(reminder).toISOString() }],
      start - JOIN_WINDOW_MS,
    ),
    start,
  );
  assert.equal(
    nextCallBoundary(
      [booking],
      [preference('UPCOMING', { remindAt: new Date(end).toISOString() })],
      start - JOIN_WINDOW_MS,
    ),
    start,
  );
});

test('time formatting uses rounded remaining minutes and elapsed seconds', () => {
  assert.equal(formatRemaining(-1), '0 min');
  assert.equal(formatRemaining(60_001), '2 min');
  assert.equal(formatRemaining(3_660_000), '1 hr 1 min');
  assert.equal(formatElapsed(-1), '0:00');
  assert.equal(formatElapsed(61_999), '1:01');
  assert.equal(formatElapsedMinutes(120_000), '2 min');
  assert.equal(formatElapsed(3_661_000), '1:01:01');
  assert.equal(
    formatCallDateTime(booking.scheduledStartAt, 'America/Los_Angeles'),
    'Thu, Oct 22, 8:00 AM',
  );
});

test('joining requires an eligible call and a valid HTTPS destination', () => {
  assert.equal(joinDestination(booking, start), null);
  assert.equal(
    joinDestination({ ...booking, meetingUrl: 'http://example.com' }, start),
    null,
  );
  assert.equal(
    joinDestination(
      { ...booking, meetingUrl: 'https://user:pass@example.com' },
      start,
    ),
    null,
  );
  assert.equal(
    joinDestination({ ...booking, meetingUrl: 'javascript:alert(1)' }, start),
    null,
  );
  const valid = { ...booking, meetingUrl: 'https://meet.example.com/call' };
  assert.equal(joinDestination(valid, start - JOIN_WINDOW_MS - 1), null);
  assert.equal(
    joinDestination(valid, start - JOIN_WINDOW_MS),
    'https://meet.example.com/call',
  );
  assert.equal(joinDestination(valid, start), 'https://meet.example.com/call');
  assert.equal(joinDestination(valid, end), null);
});
