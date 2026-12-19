import { useEffect, useRef, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { AuthLanding } from '@/features/auth/AuthLanding';
import { ApiError, getSession, type Session } from '@/features/auth/api';
import { getBookingSetupStatus, type BookingSetupStatus } from './api';
import { DashboardLayout } from './dashboard/DashboardLayout';
import { BookingsDashboardPage } from './dashboard/BookingsDashboardPage';
import { BookingIntroPage } from './intro/BookingIntroPage';
import { AvailabilityPage } from './availability/AvailabilityPage';

type RouteData = { session: Session; status: BookingSetupStatus };

export function BookingsRoute() {
  const [data, setData] = useState<RouteData | null>(null);
  const [loading, setLoading] = useState(true);
  const [unauthorized, setUnauthorized] = useState(false);
  const [error, setError] = useState('');
  const [path, setPath] = useState(window.location.pathname);
  const [reload, setReload] = useState(0);
  const [savedMessage, setSavedMessage] = useState(0);
  const sessionGeneration = useRef(0);
  const navigationGuard = useRef<((leave: () => void) => boolean) | null>(null);
  const currentUrl = useRef(window.location.href);
  const currentState = useRef(window.history.state);
  const navigation = (
    window as Window & {
      navigation?: { currentEntry: { index: number } | null };
    }
  ).navigation;
  const currentIndex = useRef(navigation?.currentEntry?.index);
  const restoringHistory = useRef(false);
  const pendingHistoryDelta = useRef<number | null>(null);
  const allowHistoryNavigation = useRef(false);

  useEffect(() => {
    const endSession = () => {
      sessionGeneration.current += 1;
      setData(null);
      setUnauthorized(true);
      setLoading(false);
    };
    window.addEventListener('creators:session-ended', endSession);
    return () =>
      window.removeEventListener('creators:session-ended', endSession);
  }, []);

  useEffect(() => {
    let active = true;
    const generation = sessionGeneration.current;
    getSession()
      .then(async (session) => {
        if (!active || generation !== sessionGeneration.current) return;
        if (!session.profile?.completed) {
          setUnauthorized(true);
          return;
        }
        const status = await getBookingSetupStatus();
        if (active && generation === sessionGeneration.current) {
          setData({ session, status });
          setUnauthorized(false);
        }
      })
      .catch((cause: unknown) => {
        if (!active || generation !== sessionGeneration.current) return;
        if (cause instanceof ApiError && cause.status === 401) {
          setUnauthorized(true);
        } else {
          setError(
            cause instanceof Error ? cause.message : 'Could not load bookings.',
          );
        }
      })
      .finally(() => {
        if (active && generation === sessionGeneration.current)
          setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reload]);
  useEffect(() => {
    const update = (event: PopStateEvent) => {
      const targetUrl = window.location.href;
      const targetState = event.state;
      const targetIndex = navigation?.currentEntry?.index;

      if (restoringHistory.current) {
        restoringHistory.current = false;
        currentIndex.current = targetIndex;
        if (pendingHistoryDelta.current !== null) {
          const delta = pendingHistoryDelta.current;
          pendingHistoryDelta.current = null;
          allowHistoryNavigation.current = true;
          window.history.go(delta);
        }
        return;
      }

      const delta =
        targetIndex !== undefined && currentIndex.current !== undefined
          ? targetIndex - currentIndex.current
          : 0;
      if (allowHistoryNavigation.current) {
        allowHistoryNavigation.current = false;
      } else if (
        navigationGuard.current?.(() => {
          if (delta) {
            if (restoringHistory.current) {
              pendingHistoryDelta.current = delta;
            } else {
              allowHistoryNavigation.current = true;
              window.history.go(delta);
            }
          } else {
            window.history.replaceState(targetState, '', targetUrl);
            currentUrl.current = targetUrl;
            currentState.current = targetState;
            currentIndex.current = navigation?.currentEntry?.index;
            if (
              window.location.pathname !== '/bookings' &&
              !window.location.pathname.startsWith('/bookings/')
            ) {
              window.location.reload();
            } else {
              setPath(window.location.pathname);
            }
          }
        })
      ) {
        if (delta) {
          restoringHistory.current = true;
          window.history.go(-delta);
        } else {
          window.history.pushState(
            currentState.current,
            '',
            currentUrl.current,
          );
          currentIndex.current = navigation?.currentEntry?.index;
        }
        return;
      }
      currentUrl.current = targetUrl;
      currentState.current = targetState;
      currentIndex.current = targetIndex;
      if (
        window.location.pathname !== '/bookings' &&
        !window.location.pathname.startsWith('/bookings/')
      ) {
        window.location.reload();
        return;
      }
      setPath(window.location.pathname);
    };
    window.addEventListener('popstate', update);
    return () => window.removeEventListener('popstate', update);
  }, [navigation]);

  useEffect(() => {
    if (!savedMessage) return;
    const timer = window.setTimeout(() => setSavedMessage(0), 4000);
    return () => window.clearTimeout(timer);
  }, [savedMessage]);

  const openSetup = () => {
    window.history.pushState(null, '', '/bookings/availability');
    currentUrl.current = window.location.href;
    currentState.current = window.history.state;
    currentIndex.current = navigation?.currentEntry?.index;
    setPath('/bookings/availability');
  };
  const backToBookings = () => {
    window.history.pushState(null, '', '/bookings');
    currentUrl.current = window.location.href;
    currentState.current = window.history.state;
    currentIndex.current = navigation?.currentEntry?.index;
    setPath('/bookings');
  };

  if (loading)
    return (
      <p role="status" className="p-6">
        Loading bookings…
      </p>
    );
  if (unauthorized)
    return (
      <AuthLanding
        onAuthenticated={() => {
          setLoading(true);
          setError('');
          setReload((value) => value + 1);
        }}
      />
    );
  if (error || !data?.session.profile)
    return (
      <p role="alert" className="p-6">
        {error || 'Could not load bookings.'}
      </p>
    );

  return (
    <DashboardLayout
      user={data.session.user}
      profile={data.session.profile}
      onSignOut={(signOut) => {
        if (!navigationGuard.current?.(signOut)) signOut();
      }}
    >
      {path === '/bookings/availability' ? (
        <AvailabilityPage
          username={data.session.profile.username}
          onBack={backToBookings}
          onNavigationGuardChange={(guard) => {
            navigationGuard.current = guard;
          }}
          onSaved={() => {
            setSavedMessage((message) => message + 1);
            setData((current) => {
              if (!current) return current;
              const mandatorySetupComplete = current.status.pricingConfigured;
              return {
                ...current,
                status: {
                  ...current.status,
                  availabilityConfigured: true,
                  mandatorySetupComplete,
                  checklist: {
                    completed:
                      Number(mandatorySetupComplete) +
                      Number(current.status.aiBrandCallsEnabled),
                    total: 2,
                  },
                },
              };
            });
          }}
        />
      ) : data.status.mandatorySetupComplete ? (
        <BookingsDashboardPage
          onManageAvailability={openSetup}
          username={data.session.profile.username}
        />
      ) : (
        <BookingIntroPage status={data.status} onSetup={openSetup} />
      )}
      {savedMessage > 0 && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 z-40 flex max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-2 rounded-lg bg-[#29945f] px-4 py-3 text-sm font-medium text-white shadow-lg"
        >
          <CheckCircle2 size={18} aria-hidden="true" className="shrink-0" />
          Availability saved · Your booked calls stay as they are
        </div>
      )}
    </DashboardLayout>
  );
}
