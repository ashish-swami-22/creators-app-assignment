import { useEffect, useState } from 'react';
import { CalendarDays, CreditCard, Phone, Video, X } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { getBookingDetails } from '../api';
import type { BookingData } from '../bookingTypes';

type FanRequestDetailsDrawerProps = {
  bookingId: string;
  timezone: string;
  onClose: () => void;
  onAccept: (booking: BookingData) => void;
  onDecline: (booking: BookingData) => void;
  pending: boolean;
  error: string;
  now: number;
};

type DetailsState =
  | { id: string; status: 'loading' }
  | { id: string; status: 'error' }
  | { id: string; status: 'ready'; booking: BookingData };

function formatMoney(amount: number, currency: string) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    minimumFractionDigits: amount % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount / 100);
}

function dateTimeFormatter(timezone: string) {
  return new Intl.DateTimeFormat(undefined, {
    timeZone: timezone,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  });
}

export function FanRequestDetailsDrawer({
  bookingId,
  timezone,
  onClose,
  onAccept,
  onDecline,
  pending,
  error,
  now,
}: FanRequestDetailsDrawerProps) {
  const [details, setDetails] = useState<DetailsState>({
    id: bookingId,
    status: 'loading',
  });
  useEffect(() => {
    let active = true;
    getBookingDetails(bookingId).then(
      (booking) => {
        if (active) setDetails({ id: bookingId, status: 'ready', booking });
      },
      () => {
        if (active) setDetails({ id: bookingId, status: 'error' });
      },
    );
    return () => {
      active = false;
    };
  }, [bookingId]);

  const current = details.id === bookingId ? details : null;
  const booking = current?.status === 'ready' ? current.booking : null;
  const participant = booking?.participant;

  return (
    <Modal
      isOpen
      onClose={onClose}
      size="500px"
      backdropClassName="!items-stretch !justify-end !overflow-hidden !bg-black/30 !p-0"
      className="!my-0 flex !h-full !max-h-none flex-col !rounded-none !border-0"
      aria-labelledby="fan-request-details-title"
    >
      <div className="flex items-start gap-3 border-b border-[#ededed] p-6">
        {participant &&
          (participant.avatarUrl ? (
            <img
              src={participant.avatarUrl}
              alt=""
              className="h-11 w-11 shrink-0 rounded-full object-cover"
            />
          ) : (
            <div
              aria-hidden="true"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#f4f4f5] text-sm font-semibold text-[#444]"
            >
              {participant.displayName.trim().charAt(0).toUpperCase()}
            </div>
          ))}
        <div className="min-w-0 flex-1">
          <h2
            id="fan-request-details-title"
            className="text-base font-semibold text-[#191919]"
          >
            {participant?.displayName ?? 'Request details'}
          </h2>
          {participant && (
            <p className="mt-0.5 text-sm text-[#777]">
              @{participant.username}
            </p>
          )}
          {booking && (
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[#666]">
              <span>
                {booking.historyCount === 0
                  ? 'First-time booking'
                  : `${booking.historyCount} previous ${booking.historyCount === 1 ? 'booking' : 'bookings'}`}
              </span>
              {booking.status === 'PENDING' ? (
                <span
                  className="rounded bg-[#fbf8eb] px-1.5 py-0.5 text-[#a78339]"
                  title={`Expires ${dateTimeFormatter(timezone).format(new Date(booking.requestExpiresAt))}`}
                >
                  Respond in{' '}
                  {Math.max(
                    0,
                    Math.ceil(
                      (new Date(booking.requestExpiresAt).getTime() - now) /
                        3600000,
                    ),
                  )}
                  h
                </span>
              ) : (
                <span className="capitalize">
                  {booking.status.toLowerCase()}
                </span>
              )}
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close request details"
          className="rounded-md p-1 text-[#777] hover:bg-[#f4f4f5]"
        >
          <X size={18} />
        </button>
      </div>

      {!current || current.status === 'loading' ? (
        <p role="status" className="p-6 text-sm text-[#777]">
          Loading request details…
        </p>
      ) : current.status === 'error' ? (
        <p role="alert" className="p-6 text-sm text-red-700">
          Could not load request details. Close and try again.
        </p>
      ) : (
        booking && (
          <>
            <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-6 text-sm text-[#191919]">
              <div className="flex gap-3">
                {booking.callType === 'VIDEO' ? (
                  <Video size={18} className="mt-0.5 shrink-0 text-[#777]" />
                ) : (
                  <Phone size={18} className="mt-0.5 shrink-0 text-[#777]" />
                )}
                <div>
                  <p className="text-xs text-[#777]">Call</p>
                  <p className="mt-1 font-semibold">
                    {booking.callType === 'VIDEO' ? 'Video' : 'Voice'} call ·{' '}
                    {booking.durationMinutes} min
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                <CalendarDays
                  size={18}
                  className="mt-0.5 shrink-0 text-[#777]"
                />
                <div>
                  <p className="text-xs text-[#777]">When</p>
                  <p className="mt-1 font-semibold">
                    {dateTimeFormatter(timezone).formatRange(
                      new Date(booking.scheduledStartAt),
                      new Date(booking.scheduledEndAt),
                    )}
                  </p>
                  {booking.conflictCount > 0 && (
                    <p className="mt-1 text-xs text-[#777]">
                      {booking.conflictCount} other{' '}
                      {booking.conflictCount === 1 ? 'request' : 'requests'} for
                      this time · the first one you accept gets the slot
                    </p>
                  )}
                </div>
              </div>
              <div className="flex gap-3">
                <CreditCard size={18} className="mt-0.5 shrink-0 text-[#777]" />
                <div>
                  <p className="text-xs text-[#777]">Payment</p>
                  {booking.payment ? (
                    <>
                      <p className="mt-1 font-semibold">
                        {formatMoney(
                          booking.payment.amountMinorUnits,
                          booking.payment.currency,
                        )}{' '}
                        · {booking.payment.status.toLowerCase()}
                      </p>
                      <p className="mt-1 text-xs text-[#777]">
                        {booking.payment.status === 'HELD'
                          ? 'Simulated payment is held pending a booking decision.'
                          : booking.payment.status === 'RELEASED'
                            ? 'Simulated payment has been marked as released.'
                            : 'Simulated payment has been marked as refunded.'}
                      </p>
                    </>
                  ) : (
                    <p className="mt-1 text-[#777]">
                      No payment information available
                    </p>
                  )}
                </div>
              </div>
              {booking.participantMessage && (
                <div className="rounded-lg bg-[#f7f7f8] p-4">
                  <p className="text-xs text-[#777]">
                    Message from {booking.participant.displayName}
                  </p>
                  <p className="mt-2 whitespace-pre-wrap">
                    {booking.participantMessage}
                  </p>
                </div>
              )}
            </div>
            {error && (
              <p role="alert" className="px-6 text-sm text-red-700">
                {error}
              </p>
            )}
            {booking.status === 'PENDING' &&
              new Date(booking.requestExpiresAt).getTime() > now && (
                <div className="flex gap-3 border-t border-[#ededed] p-6">
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => onDecline(booking)}
                    className="flex-1 rounded-lg border border-[#e5e5e5] px-4 py-2.5 text-sm font-semibold text-[#777] disabled:opacity-50"
                  >
                    Decline
                  </button>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => onAccept(booking)}
                    className="flex-1 rounded-lg bg-[#191919] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    Accept
                  </button>
                </div>
              )}
          </>
        )
      )}
    </Modal>
  );
}
