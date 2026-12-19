import { request } from '@/features/auth/api';
import type { AvailabilityDto } from './availability/types';
import type {
  CallNotificationPreference,
  CallNotificationType,
} from './callTime';
import type {
  AvailabilityConflict,
  BookingDashboard,
  BookingData,
} from './bookingTypes';

export type BookingSetupStatus = {
  availabilityConfigured: boolean;
  pricingConfigured: boolean;
  aiBrandCallsEnabled: boolean;
  mandatorySetupComplete: boolean;
  checklist: { completed: number; total: number };
};

export const getBookingSetupStatus = () =>
  request<BookingSetupStatus>('/bookings/setup-status');

export const getBookingDashboard = () =>
  request<BookingDashboard>('/bookings/dashboard');

export const getCallNotificationPreferences = () =>
  request<{ serverTime: string; preferences: CallNotificationPreference[] }>(
    '/bookings/notification-preferences',
  );
export const updateCallNotificationPreference = (
  id: string,
  type: CallNotificationType,
  action: 'dismiss' | 'remind',
) =>
  request<{ serverTime: string; preference: CallNotificationPreference }>(
    `/bookings/${encodeURIComponent(id)}/notification-preference`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, action }),
    },
  );

export const getBookingDetails = (id: string) =>
  request<BookingData>(`/bookings/${encodeURIComponent(id)}`);

export type DeclineInput = {
  reason: string;
  message?: string;
  includeBookingLink: boolean;
};
export type DeclineResult = {
  bookingId: string;
  operationId: string;
  refund: { amountMinorUnits: number; currency: string } | null;
  undoExpiresAt: string;
};
const postBooking = <T>(path: string, body: unknown = {}) =>
  request<T>(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
export const acceptBooking = (id: string) =>
  postBooking<{ bookingId: string }>(
    `/bookings/${encodeURIComponent(id)}/accept`,
  );
export const declineBooking = (id: string, input: DeclineInput) =>
  postBooking<DeclineResult>(
    `/bookings/${encodeURIComponent(id)}/decline`,
    input,
  );
export const undoDecline = (id: string, operationId: string) =>
  postBooking<{ bookingId: string }>(
    `/bookings/${encodeURIComponent(id)}/undo-decline`,
    { operationId },
  );
export const cancelBooking = (id: string) =>
  postBooking<{ bookingId: string }>(
    `/bookings/${encodeURIComponent(id)}/cancel`,
  );
export const cancelUpcomingBookings = (bookingIds: string[]) =>
  postBooking<{ bookingIds: string[] }>('/bookings/cancel-upcoming', {
    bookingIds,
  });

export const getAvailabilityConflicts = (
  startDate: string,
  endDate: string,
  timezone: string,
  signal?: AbortSignal,
) =>
  request<{ conflicts: AvailabilityConflict[] }>(
    `/bookings/availability/conflicts?${new URLSearchParams({ startDate, endDate, timezone })}`,
    { signal },
  );

export const getAvailability = () =>
  request<AvailabilityDto>('/bookings/availability');

export const saveAvailability = (availability: AvailabilityDto) =>
  request<AvailabilityDto>('/bookings/availability', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(availability),
  });
