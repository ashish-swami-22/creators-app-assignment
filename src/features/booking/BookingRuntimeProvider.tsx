import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { ApiError } from '@/features/auth/api';
import {
  getBookingDashboard,
  getCallNotificationPreferences,
  updateCallNotificationPreference,
} from './api';
import { BookingRuntimeContext } from './bookingRuntimeContext';
import type { BookingDashboard, BookingData } from './bookingTypes';
import {
  formatRemaining,
  joinDestination,
  nextCallBoundary,
  selectCallNotification,
  type CallNotificationPreference,
  type CallNotificationType,
} from './callTime';
import { GlobalCallNotification } from './dashboard/GlobalCallNotification';

type Props = { userId: string; children: ReactNode };

function openJoin(booking: BookingData, offset: number) {
  const destination = joinDestination(booking, Date.now() + offset);
  if (destination) window.open(destination, '_blank', 'noopener,noreferrer');
}

export function BookingRuntimeProvider({ userId, children }: Props) {
  const [dashboard, setDashboard] = useState<BookingDashboard | null>(null);
  const [preferences, setPreferences] = useState<CallNotificationPreference[]>(
    [],
  );
  const [error, setError] = useState('');
  const [noticeError, setNoticeError] = useState('');
  const [pending, setPending] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const clockOffset = useRef(0);
  const sequence = useRef(0);
  const mounted = useRef(false);
  const actionInFlight = useRef(false);
  const boundary = useRef<number | null>(null);

  const refresh = useCallback(() => {
    const version = ++sequence.current;
    const started = Date.now();
    return Promise.all([getBookingDashboard(), getCallNotificationPreferences()])
      .then(([result, notification]) => {
        if (!mounted.current || version !== sequence.current) return;
        if (result.creatorId !== userId) {
          setDashboard(null);
          setPreferences([]);
          window.dispatchEvent(new Event('creators:session-ended'));
          return;
        }
        const received = Date.now();
        const serverTime = Date.parse(result.serverTime);
        if (Number.isFinite(serverTime))
          clockOffset.current = serverTime - (started + received) / 2;
        setNow(received + clockOffset.current);
        setDashboard(result);
        setPreferences(notification.preferences);
        setError('');
      })
      .catch((cause: unknown) => {
        if (!mounted.current || version !== sequence.current) return;
        if (cause instanceof ApiError && cause.status === 401) {
          setDashboard(null);
          setPreferences([]);
          window.dispatchEvent(new Event('creators:session-ended'));
        } else {
          setError(cause instanceof Error ? cause.message : 'Could not load bookings.');
        }
        throw cause;
      });
  }, [userId]);

  useEffect(() => {
    const generation = sequence;
    mounted.current = true;
    void refresh().catch(() => {});
    const tick = window.setInterval(
      () => setNow(Date.now() + clockOffset.current),
      1000,
    );
    const onFocus = () => {
      void refresh().catch(() => {});
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') onFocus();
    };
    const onLogout = () => {
      ++sequence.current;
      setDashboard(null);
      setPreferences([]);
    };
    const channel =
      typeof BroadcastChannel === 'undefined'
        ? null
        : new BroadcastChannel('creators-session');
    if (channel)
      channel.onmessage = (event: MessageEvent<unknown>) => {
        if (event.data === 'logout')
          window.dispatchEvent(new Event('creators:session-ended'));
      };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('creators:session-ended', onLogout);
    return () => {
      mounted.current = false;
      ++generation.current;
      window.clearInterval(tick);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('creators:session-ended', onLogout);
      channel?.close();
    };
  }, [refresh]);

  useEffect(() => {
    if (!dashboard) {
      boundary.current = null;
      return;
    }
    if (boundary.current !== null && now >= boundary.current) {
      boundary.current = null;
      void refresh().catch(() => {});
    }
    boundary.current = nextCallBoundary(
      dashboard.upcomingCalls,
      preferences,
      now,
    );
  }, [dashboard, preferences, now, refresh]);

  const current =
    dashboard && !error
      ? selectCallNotification(dashboard.upcomingCalls, preferences, now)
      : null;
  const update = async (
    booking: BookingData,
    type: CallNotificationType,
    action: 'dismiss' | 'remind',
  ) => {
    if (actionInFlight.current) return;
    actionInFlight.current = true;
    setPending(true);
    setNoticeError('');
    try {
      const result = await updateCallNotificationPreference(
        booking.id,
        type,
        action,
      );
      if (!mounted.current) return;
      setPreferences((items) => [
        ...items.filter(
          (item) => item.bookingId !== booking.id || item.type !== type,
        ),
        result.preference,
      ]);
      await refresh();
    } catch (cause) {
      if (mounted.current)
        setNoticeError(
          cause instanceof Error
            ? cause.message
            : 'Could not update the reminder.',
        );
    } finally {
      actionInFlight.current = false;
      if (mounted.current) setPending(false);
    }
  };
  const join = (booking: BookingData) => openJoin(booking, clockOffset.current);

  return (
    <BookingRuntimeContext.Provider
      value={{
        dashboard,
        error,
        now,
        refresh,
        join,
        canJoin: (booking) => Boolean(joinDestination(booking, now)),
      }}
    >
      {children}
      {current && (
        <GlobalCallNotification
          booking={current.booking}
          type={current.type}
          remaining={formatRemaining(
            new Date(current.booking.scheduledStartAt).getTime() - now,
          )}
          pending={pending}
          onDismiss={() =>
            void update(current.booking, current.type, 'dismiss')
          }
          onRemind={() => void update(current.booking, current.type, 'remind')}
          onJoin={() => join(current.booking)}
          canJoin={Boolean(joinDestination(current.booking, now))}
        />
      )}
      {noticeError && current && (
        <p
          role="alert"
          className="fixed right-4 top-40 z-50 rounded bg-white p-2 text-xs text-red-700 shadow"
        >
          {noticeError}
        </p>
      )}
    </BookingRuntimeContext.Provider>
  );
}
