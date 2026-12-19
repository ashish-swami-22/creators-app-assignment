import { useState } from 'react';
import { CreditCard, X } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import type { BookingData } from '../bookingTypes';

type DeclineBookingModalProps = {
  booking: BookingData;
  timezone: string;
  bookAheadDays: number;
  bookingUrl: string;
  pending: boolean;
  error: string;
  onClose: () => void;
  onSubmit: (input: {
    reason: string;
    message?: string;
    includeBookingLink: boolean;
  }) => void;
};

const reasons = [
  "I'm not available then",
  'Not something I offer',
  'Fully booked this week',
  'Other',
];

function formatMoney(amount: number, currency: string) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    minimumFractionDigits: amount % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount / 100);
}

export function DeclineBookingModal({
  booking,
  timezone,
  bookAheadDays,
  bookingUrl,
  pending,
  error,
  onClose,
  onSubmit,
}: DeclineBookingModalProps) {
  const [reason, setReason] = useState(reasons[0]);
  const [message, setMessage] = useState('');
  const [includeBookingLink, setIncludeBookingLink] = useState(true);
  const firstName = booking.participant.displayName.trim().split(/\s+/)[0];
  const date = new Intl.DateTimeFormat(undefined, {
    timeZone: timezone,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(booking.scheduledStartAt));

  return (
    <Modal
      isOpen
      onClose={onClose}
      closeOnEscape={!pending}
      closeOnOutsideClick={!pending}
      size="560px"
      backdropClassName="!bg-black/40"
      className="!rounded-2xl !border-0"
      aria-labelledby="decline-booking-title"
    >
      <form
        className="p-6"
        onSubmit={(event) => {
          event.preventDefault();
          const trimmedMessage = message.trim();
          onSubmit({
            reason,
            ...(trimmedMessage ? { message: trimmedMessage } : {}),
            includeBookingLink,
          });
        }}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="decline-booking-title"
              className="text-lg font-semibold text-[#191919]"
            >
              Decline {firstName}'s request?
            </h2>
            <p className="mt-1 text-xs text-[#777]">
              {date} · {booking.callType === 'VIDEO' ? 'Video' : 'Voice'} ·{' '}
              {booking.durationMinutes} min ·{' '}
              {formatMoney(booking.amountMinorUnits, booking.currency)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={pending}
            aria-label="Close"
            className="rounded p-1 text-[#777] hover:bg-[#f4f4f5] disabled:opacity-50"
          >
            <X size={18} />
          </button>
        </div>

        <fieldset disabled={pending} className="mt-5">
          <legend className="text-xs font-semibold text-[#333]">Reason</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {reasons.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={reason === option}
                onClick={() => setReason(option)}
                className={`rounded-full border px-3 py-1.5 text-xs font-medium ${reason === option ? 'border-[#191919] bg-[#191919] text-white' : 'border-[#e5e5e5] bg-white text-[#333] hover:bg-[#f7f7f7]'}`}
              >
                {option}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="mt-5">
          <label
            htmlFor="decline-message"
            className="text-xs font-semibold text-[#333]"
          >
            Message for {firstName}{' '}
            <span className="font-normal text-[#999]">(optional)</span>
          </label>
          <p className="mt-1 text-xs text-[#777]">
            {firstName} will see this. A short note on why helps.
          </p>
          <div className="relative mt-2">
            <textarea
              id="decline-message"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              maxLength={300}
              disabled={pending}
              placeholder={`e.g. “So sorry ${firstName}, I’m travelling that day — would love to chat another time!”`}
              className="min-h-[90px] w-full resize-y rounded-lg border border-[#d4d4d4] px-3 pb-7 pt-3 text-sm text-[#333] outline-none placeholder:text-[#aaa] focus:border-[#333] disabled:opacity-50"
            />
            <span className="pointer-events-none absolute bottom-3 right-3 text-xs text-[#999]">
              {message.length} / 300
            </span>
          </div>
        </div>

        <label
          title={bookingUrl}
          className="mt-4 flex items-start gap-2 text-sm text-[#333]"
        >
          <input
            type="checkbox"
            checked={includeBookingLink}
            onChange={(event) => setIncludeBookingLink(event.target.checked)}
            disabled={pending}
            className="mt-0.5 accent-[#191919]"
          />
          <span>
            <span className="font-medium">
              Send my booking link so {firstName} can pick another time
            </span>
            <span className="mt-1 block text-xs text-[#777]">
              They’ll see your open times for the next {bookAheadDays}{' '}
              {bookAheadDays === 1 ? 'day' : 'days'}.
            </span>
          </span>
        </label>

        {booking.payment?.status === 'HELD' && (
          <div className="mt-5 flex items-start gap-2 rounded-lg bg-[#f5f5f6] p-3 text-xs text-[#666]">
            <CreditCard size={14} className="shrink-0" aria-hidden="true" />
            <span>
              {firstName} gets{' '}
              {formatMoney(
                booking.payment.amountMinorUnits,
                booking.payment.currency,
              )}{' '}
              back automatically (simulated). The slot opens up for others.
            </span>
          </div>
        )}
        {error && (
          <p role="alert" className="mt-4 text-sm text-[#d14343]">
            {error}
          </p>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={pending}
            className="rounded-lg border border-[#e5e5e5] px-4 py-2 text-sm font-medium text-[#333] hover:bg-[#f7f7f7] disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={pending}
            className="rounded-lg bg-[#df4d50] px-4 py-2 text-sm font-medium text-white hover:bg-[#c94043] disabled:opacity-50"
          >
            {pending ? 'Declining…' : 'Decline request'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
