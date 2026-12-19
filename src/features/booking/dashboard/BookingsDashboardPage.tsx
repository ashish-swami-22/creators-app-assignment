import { useRef, useState } from 'react';
import {
  CalendarDays,
  ChevronRight,
  Clock3,
  Mic,
  MoreHorizontal,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Video,
} from 'lucide-react';
import {
  acceptBooking,
  declineBooking,
  undoDecline,
  type DeclineInput,
  type DeclineResult,
} from '../api';
import type { BookingData } from '../bookingTypes';
import { bookingBaseUrl } from '@/config/booking';
import { FanRequestDetailsDrawer } from './FanRequestDetailsDrawer';
import { DeclineBookingModal } from './DeclineBookingModal';
import { BookingActionToast } from './BookingActionToast';
import { BookingSummaryCards } from './BookingSummaryCards';
import { useBookingRuntime } from '../bookingRuntimeContext';
import { callState, formatElapsedMinutes, formatRemaining } from '../callTime';

type BookingsDashboardPageProps = {
  onManageAvailability: () => void;
  username: string;
};

function money(amount: number, currency: string) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    minimumFractionDigits: amount % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount / 100);
}

function dateParts(value: string, timezone: string) {
  const date = new Date(value);
  return {
    day: new Intl.DateTimeFormat('en', {
      timeZone: timezone,
      weekday: 'short',
    }).format(date),
    date: new Intl.DateTimeFormat('en', {
      timeZone: timezone,
      day: 'numeric',
    }).format(date),
    full: new Intl.DateTimeFormat('en', {
      timeZone: timezone,
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    }).format(date),
    time: new Intl.DateTimeFormat('en', {
      timeZone: timezone,
      hour: 'numeric',
      minute: '2-digit',
    }).format(date),
  };
}

function callDate(booking: BookingData, timezone: string, now?: number) {
  const start = dateParts(booking.scheduledStartAt, timezone);
  const end = dateParts(booking.scheduledEndAt, timezone);
  let day = start.full;
  if (now !== undefined) {
    const calendarDate = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    if (
      calendarDate.format(new Date(booking.scheduledStartAt)) ===
      calendarDate.format(new Date(now))
    )
      day = 'Today';
  }
  return `${day} · ${start.time} – ${end.time}`;
}

function remaining(value: string, now: number) {
  const minutes = Math.max(
    0,
    Math.ceil((new Date(value).getTime() - now) / 60_000),
  );
  if (minutes === 0) return 'Expired';
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  return minutes % 60 ? `${hours}h ${minutes % 60}m` : `${hours}h`;
}

function Avatar({ booking }: { booking: BookingData }) {
  const { avatarUrl, displayName } = booking.participant;
  return avatarUrl ? (
    <img
      src={avatarUrl}
      alt=""
      className="h-9 w-9 shrink-0 rounded-full object-cover"
    />
  ) : (
    <span
      aria-hidden="true"
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#f2f2f5] text-xs font-semibold text-[#44444b]"
    >
      {displayName.charAt(0).toUpperCase()}
    </span>
  );
}

function CallType({ booking }: { booking: BookingData }) {
  const Icon = booking.callType === 'VIDEO' ? Video : Mic;
  return (
    <span className="inline-flex items-center gap-1">
      <Icon size={12} /> {booking.callType === 'VIDEO' ? 'Video' : 'Voice'} ·{' '}
      {booking.durationMinutes} min
    </span>
  );
}

function RequestCard({
  booking,
  timezone,
  now,
  selected,
  showMessage,
  onDetails,
  onAccept,
  onDecline,
  pending,
}: {
  booking: BookingData;
  timezone: string;
  now: number;
  selected: boolean;
  showMessage: boolean;
  onDetails: () => void;
  onAccept: () => void;
  onDecline: () => void;
  pending: boolean;
}) {
  return (
    <article
      className={`rounded-xl border bg-white p-4 ${selected ? 'border-[#17171b] ring-1 ring-[#17171b]' : 'border-[#e9e9ed]'}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <Avatar booking={booking} />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-semibold text-[#1c1c20]">
                {booking.participant.displayName}
              </span>
              <span className="text-xs text-[#55555d]">
                <CallType booking={booking} />
              </span>
            </div>
            <p className="mt-1 text-xs text-[#92929b]">
              @{booking.participant.username} ·{' '}
              {booking.historyCount === 0
                ? 'First-time booking'
                : `Booked ${booking.historyCount} ${booking.historyCount === 1 ? 'call' : 'calls'} before`}
            </p>
          </div>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-semibold text-[#1c1c20]">
            {money(booking.amountMinorUnits, booking.currency)}
          </p>
          <p className="mt-1 inline-flex items-center gap-1 rounded bg-[#fff8e9] px-1.5 py-0.5 text-[11px] text-[#b18336]">
            <Clock3 size={11} />{' '}
            {remaining(booking.requestExpiresAt, now) === 'Expired'
              ? 'Expired'
              : `Respond in ${remaining(booking.requestExpiresAt, now)}`}
          </p>
        </div>
      </div>
      <p className="mt-4 flex items-center gap-1.5 text-xs text-[#3d3d45]">
        <CalendarDays size={13} /> {callDate(booking, timezone)}
      </p>
      {booking.conflictCount > 0 && (
        <p className="mt-2 inline-flex items-center gap-1 rounded bg-[#f5f5f8] px-1.5 py-1 text-[11px] text-[#666670]">
          <Clock3 size={11} /> {booking.conflictCount} other{' '}
          {booking.conflictCount === 1 ? 'request' : 'requests'} for this time ·
          the first one you accept gets the slot
        </p>
      )}
      {showMessage && booking.participantMessage && (
        <p className="mt-3 text-xs text-[#666670]">
          “{booking.participantMessage}”
        </p>
      )}
      <div className="mt-4 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onDetails}
          disabled={booking.participant.participantType !== 'FAN'}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#33333b] disabled:cursor-not-allowed disabled:opacity-40"
        >
          View details <ChevronRight size={13} />
        </button>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={
              pending || new Date(booking.requestExpiresAt).getTime() <= now
            }
            onClick={onDecline}
            className="rounded-md border border-[#e7e7eb] px-3 py-2 text-xs font-semibold text-[#777780] disabled:cursor-not-allowed disabled:opacity-60"
          >
            Decline
          </button>
          <button
            type="button"
            disabled={
              pending || new Date(booking.requestExpiresAt).getTime() <= now
            }
            onClick={onAccept}
            className="rounded-md bg-[#202024] px-3 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            Accept
          </button>
        </div>
      </div>
    </article>
  );
}

function UpcomingCard({
  booking,
  timezone,
  now,
  join,
  canJoin,
}: {
  booking: BookingData;
  timezone: string;
  now: number;
  join: (booking: BookingData) => void;
  canJoin: (booking: BookingData) => boolean;
}) {
  const state = callState(booking, now);
  const date = dateParts(booking.scheduledStartAt, timezone);
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const isToday =
    today.format(new Date(booking.scheduledStartAt)) ===
    today.format(new Date(now));
  return (
    <article className="flex items-center gap-3 border-b border-[#f0f0f2] py-3 last:border-0">
      <div
        className={`flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-lg ${isToday ? 'bg-[#202024] text-white' : 'bg-[#f6f6f8] text-[#383840]'}`}
      >
        <span className="text-[10px] uppercase">
          {isToday ? 'Today' : date.day}
        </span>
        <span className="text-base font-semibold leading-5">{date.date}</span>
      </div>
      <Avatar booking={booking} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-[#242429]">
          {booking.participant.displayName}
        </p>
        <p className="mt-1 text-xs text-[#85858e]">
          {date.time} – {dateParts(booking.scheduledEndAt, timezone).time} ·{' '}
          {booking.callType === 'VIDEO' ? 'Video' : 'Voice'} ·{' '}
          {booking.durationMinutes} min ·{' '}
          {money(booking.amountMinorUnits, booking.currency)}
        </p>
      </div>
      {state === 'LIVE' ? (
        <span className="hidden rounded bg-red-50 px-2 py-1 text-xs text-[#d8464c] sm:inline">
          ● Live
        </span>
      ) : state === 'JOIN_WINDOW' ? (
        <span className="hidden rounded bg-green-50 px-2 py-1 text-xs text-[#29945f] sm:inline">
          Starts in{' '}
          {formatRemaining(new Date(booking.scheduledStartAt).getTime() - now)}
        </span>
      ) : (
        <span className="hidden text-xs text-[#85858e] sm:inline">
          Starts in{' '}
          {formatRemaining(new Date(booking.scheduledStartAt).getTime() - now)}
        </span>
      )}
      {state === 'JOIN_WINDOW' || state === 'LIVE' ? (
        <button
          type="button"
          onClick={() => join(booking)}
          disabled={!canJoin(booking)}
          title={
            !canJoin(booking)
              ? 'Joining is unavailable because no video provider is connected.'
              : undefined
          }
          className={`rounded-md px-3 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed ${state === 'LIVE' ? 'bg-[#d8464c]' : 'bg-[#202024]'}`}
        >
          {state === 'LIVE' ? 'Join now' : 'Join'}
        </button>
      ) : (
        <button
          type="button"
          disabled
          title="Upcoming call details are not available yet"
          className="cursor-not-allowed rounded-md border border-[#e7e7eb] px-3 py-2 text-xs text-[#777780]"
        >
          Details
        </button>
      )}
      <button
        type="button"
        disabled
        aria-label="More options"
        title="Call options are not available yet"
        className="cursor-not-allowed p-2 text-[#aaaab2]"
      >
        <MoreHorizontal size={16} />
      </button>
    </article>
  );
}

export function BookingsDashboardPage({
  onManageAvailability,
  username,
}: BookingsDashboardPageProps) {
  const {
    dashboard,
    error,
    now,
    refresh: refreshDashboard,
    join,
    canJoin,
  } = useBookingRuntime();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [declining, setDeclining] = useState<BookingData | null>(null);
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [afterDecline, setAfterDecline] = useState(false);
  const [toast, setToast] = useState<{
    result: DeclineResult;
    firstName: string;
  } | null>(null);
  const refresh = async () => {
    try {
      await refreshDashboard();
    } catch {
      setActionError(
        'The action was saved, but the dashboard could not be refreshed. Please reload.',
      );
    }
  };
  const perform = async (fn: () => Promise<void>) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setActionError('');
    try {
      await fn();
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'The booking could not be updated.',
      );
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };
  const accept = (booking: BookingData) =>
    void perform(async () => {
      await acceptBooking(booking.id);
      setSelectedId(null);
      await refresh();
    });
  const openDecline = (booking: BookingData) => {
    if (busyRef.current) return;
    setActionError('');
    setDeclining(booking);
  };
  const submitDecline = (input: DeclineInput) => {
    if (!declining) return;
    const booking = declining;
    void perform(async () => {
      const result = await declineBooking(booking.id, input);
      setDeclining(null);
      setSelectedId(null);
      setAfterDecline(true);
      setToast({
        result,
        firstName: booking.participant.displayName.trim().split(/\s+/)[0],
      });
      await refresh();
    });
  };
  const undo = () => {
    if (!toast) return;
    const { result } = toast;
    void perform(async () => {
      await undoDecline(result.bookingId, result.operationId);
      setToast(null);
      setAfterDecline(false);
      await refresh();
    });
  };

  if (error && !dashboard)
    return (
      <div>
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
        <button
          type="button"
          onClick={() => {
            void refreshDashboard().catch(() => {});
          }}
          className="mt-3 text-sm font-semibold underline"
        >
          Try again
        </button>
      </div>
    );
  if (!dashboard)
    return (
      <p role="status" className="text-sm text-[#73737d]">
        Loading bookings…
      </p>
    );

  const { statistics, pendingRequests, timezone } = dashboard;
  const upcomingCalls = dashboard.upcomingCalls.filter((call) => {
    const state = callState(call, now);
    return state !== 'ENDED' && state !== 'INELIGIBLE';
  });
  const stats = [
    { label: 'Total live streams', value: statistics.liveStreams },
    { label: 'Total video calls', value: statistics.videoCalls },
    { label: 'Total audio calls', value: statistics.audioCalls },
    { label: 'Total bookings', value: statistics.totalBookings },
  ];
  const nextCall = upcomingCalls.reduce<BookingData | null>(
    (next, call) =>
      !next ||
      new Date(call.scheduledStartAt).getTime() <
        new Date(next.scheduledStartAt).getTime()
        ? call
        : next,
    null,
  );
  const nextState = nextCall ? callState(nextCall, now) : 'INELIGIBLE';
  const drawerOpen =
    selectedId !== null || declining?.participant.participantType === 'FAN';
  const requests = pendingRequests.filter(
    (request) =>
      new Date(request.requestExpiresAt).getTime() > now &&
      (!drawerOpen || request.participant.participantType === 'FAN'),
  );

  return (
    <div className="mx-auto max-w-[1440px] text-[#202024]">
      {error && (
        <p role="alert" className="mb-4 text-sm text-red-700">
          Could not refresh bookings: {error}
        </p>
      )}
      {actionError && !declining && !selectedId && (
        <p role="alert" className="mb-4 text-sm text-red-700">
          {actionError}
        </p>
      )}
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Bookings</h1>
          <p className="mt-1 text-sm text-[#85858e]">
            Manage 1:1 call requests from fans and brands, and your upcoming
            calls.
          </p>
        </div>
        <button
          type="button"
          onClick={onManageAvailability}
          className="inline-flex items-center gap-2 rounded-lg border border-[#e9e9ed] bg-white px-4 py-2.5 text-xs font-semibold shadow-sm"
        >
          <CalendarDays size={15} /> Manage availability &amp; Pricing
        </button>
      </header>
      {drawerOpen ? (
        <div className="mt-7 inline-flex rounded-lg border border-[#e9e9ed] bg-[#f8f8fa] p-1 text-xs font-semibold">
          <button
            type="button"
            disabled
            className="cursor-not-allowed rounded-md px-4 py-2 text-[#a0a0a8]"
          >
            Brands
          </button>
          <span className="rounded-md bg-[#202024] px-4 py-2 text-white">
            Fans
          </span>
        </div>
      ) : (
        <section
          aria-label="Booking statistics"
          className="mt-8 grid grid-cols-2 gap-3 xl:grid-cols-4"
        >
          {stats.map(({ label, value }) => {
            const change = value.thisWeek - value.lastWeek;
            const Trend = change < 0 ? TrendingDown : TrendingUp;
            return (
              <div
                key={label}
                className="rounded-xl border border-[#f1f1f3] bg-white p-3"
              >
                <div className="rounded-lg bg-[#f8f8fa] px-3 py-2">
                  <p className="flex items-center gap-1.5 text-xs text-[#85858e]">
                    <span className="text-[#a99bd0]">▣</span>
                    {label}
                  </p>
                  <p className="mt-1 text-lg font-semibold text-[#222228]">
                    {value.total.toLocaleString()}
                  </p>
                </div>
                <p className="mt-4 flex items-center gap-1 text-xs text-[#9b9ba3]">
                  <Trend
                    size={14}
                    className={change < 0 ? 'text-[#c96b6b]' : 'text-[#6eb881]'}
                  />
                  <span
                    className={change < 0 ? 'text-[#c96b6b]' : 'text-[#6eb881]'}
                  >
                    {change > 0 ? '+' : ''}
                    {change}
                  </span>{' '}
                  from last week
                </p>
              </div>
            );
          })}
        </section>
      )}
      <div className="mt-7 grid items-start gap-6 border-t border-[#f0f0f2] pt-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[11px] font-semibold uppercase tracking-wide text-[#777780]">
              Needs your response{' '}
              <span className="ml-2 text-[#303036]">{requests.length}</span>
            </h2>
            <p className="text-[11px] text-[#aaaab2]">
              Unanswered requests expire after 48h, or 2h before the call.
            </p>
          </div>
          <div className="space-y-3">
            {requests.length ? (
              requests.map((booking) => (
                <RequestCard
                  key={booking.id}
                  booking={booking}
                  timezone={timezone}
                  now={now}
                  selected={selectedId === booking.id}
                  showMessage={drawerOpen || afterDecline}
                  onDetails={() => setSelectedId(booking.id)}
                  onAccept={() => accept(booking)}
                  onDecline={() => openDecline(booking)}
                  pending={busy}
                />
              ))
            ) : (
              <p className="rounded-xl border border-[#eeeeef] p-5 text-sm text-[#85858e]">
                No requests need your response.
              </p>
            )}
          </div>
          <section className="mt-8">
            <h2 className="text-[11px] font-semibold uppercase tracking-wide text-[#777780]">
              Upcoming{' '}
              <span className="ml-2 text-[#303036]">
                {upcomingCalls.length}
              </span>
            </h2>
            <div className="mt-3 rounded-xl border border-[#eeeeef] px-4">
              {upcomingCalls.length ? (
                upcomingCalls.map((booking) => (
                  <UpcomingCard
                    key={booking.id}
                    booking={booking}
                    timezone={timezone}
                    now={now}
                    join={join}
                    canJoin={canJoin}
                  />
                ))
              ) : (
                <p className="py-5 text-sm text-[#85858e]">
                  No upcoming calls.
                </p>
              )}
            </div>
            {upcomingCalls.some(
              (call) => new Date(call.scheduledStartAt).getTime() > now,
            ) && (
              <div className="mt-7 flex justify-center">
                <button
                  type="button"
                  disabled
                  title="Cancellation confirmation design is not available yet"
                  className="cursor-not-allowed rounded-lg bg-[#df4d50] px-5 py-3 text-xs font-semibold text-white opacity-60"
                >
                  Cancel all upcoming calls
                </button>
              </div>
            )}
          </section>
        </div>
        <aside className="space-y-3">
          {afterDecline && (
            <BookingSummaryCards
              dashboard={dashboard}
              pending={requests}
              nextCall={nextCall}
              now={now}
            />
          )}
          {nextCall && (
            <div className="rounded-2xl bg-[#1c1c20] p-4 text-white">
              <div className="flex items-center justify-between text-[11px] text-[#aaaab3]">
                <span className="rounded-md bg-white/10 px-2 py-1">
                  {nextState === 'LIVE' ? 'Live now' : 'Next call'}
                </span>
                <span>
                  {nextState === 'LIVE'
                    ? `Started ${formatElapsedMinutes(now - new Date(nextCall.scheduledStartAt).getTime())} ago`
                    : `In ${formatRemaining(new Date(nextCall.scheduledStartAt).getTime() - now)}`}
                </span>
              </div>
              <div className="mt-4 flex items-center gap-3">
                <Avatar booking={nextCall} />
                <div>
                  <p className="text-sm font-semibold">
                    {nextCall.participant.displayName}
                  </p>
                  <p className="mt-1 text-xs text-[#b2b2ba]">
                    {callDate(nextCall, timezone, now)} ·{' '}
                    {nextCall.callType === 'VIDEO' ? 'Video' : 'Voice'} ·{' '}
                    {nextCall.durationMinutes} min
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => join(nextCall)}
                disabled={!canJoin(nextCall)}
                title={
                  !canJoin(nextCall)
                    ? 'Joining is unavailable because no video provider is connected.'
                    : undefined
                }
                className={`mt-4 w-full rounded-lg px-3 py-2 text-xs font-semibold disabled:cursor-not-allowed ${nextState === 'LIVE' ? 'bg-[#d8464c] text-white' : nextState === 'JOIN_WINDOW' ? 'bg-white text-[#202024]' : 'bg-white/10 text-[#d2d2d9]'}`}
              >
                {nextState === 'LIVE'
                  ? 'Join now'
                  : nextState === 'JOIN_WINDOW'
                    ? 'Join call'
                    : `Opens at ${dateParts(new Date(new Date(nextCall.scheduledStartAt).getTime() - 600_000).toISOString(), timezone).time}`}
              </button>
              <p className="mt-3 text-[11px] text-[#aaaab3]">
                {nextState === 'LIVE'
                  ? `${nextCall.participant.displayName.trim().split(/\s+/)[0]} is waiting for you.`
                  : nextState === 'JOIN_WINDOW'
                    ? `Check your camera and mic in the lobby before ${nextCall.participant.displayName.trim().split(/\s+/)[0]} joins.`
                    : 'You can join 10 minutes before the call.'}
              </p>
            </div>
          )}
          <div className="flex items-start gap-2 rounded-xl border border-[#eeeeef] bg-white p-4 text-xs text-[#777780]">
            <Sparkles size={15} className="shrink-0" />
            <p>AI agent brand activity is not available here.</p>
          </div>
        </aside>
      </div>
      {selectedId && (
        <FanRequestDetailsDrawer
          bookingId={selectedId}
          timezone={timezone}
          onClose={() => setSelectedId(null)}
          onAccept={accept}
          onDecline={openDecline}
          pending={busy}
          error={actionError}
          now={now}
        />
      )}
      {declining && (
        <DeclineBookingModal
          booking={declining}
          timezone={timezone}
          bookAheadDays={dashboard.bookAheadDays}
          bookingUrl={`${bookingBaseUrl}/${encodeURIComponent(username)}`}
          pending={busy}
          error={actionError}
          onClose={() => {
            if (!busyRef.current) {
              setDeclining(null);
              setActionError('');
            }
          }}
          onSubmit={submitDecline}
        />
      )}
      {toast && now < new Date(toast.result.undoExpiresAt).getTime() && (
        <BookingActionToast
          result={toast.result}
          firstName={toast.firstName}
          pending={busy}
          onUndo={undo}
        />
      )}
    </div>
  );
}
