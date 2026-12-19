import { createContext, useContext } from 'react';
import type { BookingDashboard, BookingData } from './bookingTypes';

export type BookingRuntime = {
  dashboard: BookingDashboard | null;
  error: string;
  now: number;
  refresh: () => Promise<void>;
  join: (booking: BookingData) => void;
  canJoin: (booking: BookingData) => boolean;
};

export const BookingRuntimeContext = createContext<BookingRuntime | null>(null);

export function useBookingRuntime(): BookingRuntime {
  const value = useContext(BookingRuntimeContext);
  if (!value) throw new Error('Booking runtime is not available');
  return value;
}
