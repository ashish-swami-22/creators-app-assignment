import { Video, X } from 'lucide-react';
import type { BookingData } from '../bookingTypes';

type GlobalCallNotificationProps = {
  booking: BookingData;
  type: 'UPCOMING' | 'LIVE';
  remaining: string;
  pending: boolean;
  onDismiss: () => void;
  onRemind: () => void;
  onJoin: () => void;
  canJoin: boolean;
};

export function GlobalCallNotification({
  booking,
  type,
  remaining,
  pending,
  onDismiss,
  onRemind,
  onJoin,
  canJoin,
}: GlobalCallNotificationProps) {
  const { displayName, avatarUrl } = booking.participant;
  const firstName = displayName.trim().split(/\s+/)[0];
  const live = type === 'LIVE';

  return (
    <div
      role="status"
      className="fixed right-4 top-4 z-50 w-[calc(100%-2rem)] max-w-[360px] rounded-xl border border-[#ededed] bg-white p-4 shadow-lg"
    >
      <div className="flex items-start gap-3">
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt=""
            className="h-9 w-9 shrink-0 rounded-full object-cover"
          />
        ) : (
          <div
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#f4f4f5] text-sm font-semibold text-[#444]"
          >
            {displayName.trim().charAt(0).toUpperCase()}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p
            className={`text-[10px] font-semibold uppercase tracking-wide ${live ? 'text-[#d8464c]' : 'text-[#888]'}`}
          >
            {live ? '● Live now' : `Starts in ${remaining}`}
          </p>
          <p className="mt-1 text-sm font-semibold leading-tight text-[#191919]">
            {live
              ? `${firstName} is waiting — your call has started`
              : `Your call with ${firstName} is coming up`}
          </p>
          <p className="mt-1 text-xs text-[#888]">
            {displayName} · {booking.callType === 'VIDEO' ? 'Video' : 'Voice'} ·{' '}
            {booking.durationMinutes} min
          </p>
        </div>
        <button
          type="button"
          aria-label="Dismiss notification"
          onClick={onDismiss}
          disabled={pending}
          className="shrink-0 text-[#999] hover:text-[#333] disabled:opacity-50"
        >
          <X size={16} />
        </button>
      </div>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={live ? onDismiss : onRemind}
          disabled={pending}
          className="flex-1 rounded-md border border-[#ededed] bg-white px-3 py-2 text-xs font-semibold text-[#191919] hover:bg-[#f8f8f8] disabled:opacity-50"
        >
          {live ? 'Dismiss' : 'Remind me in 5 min'}
        </button>
        <button
          type="button"
          disabled={!canJoin || pending}
          onClick={onJoin}
          title={
            !canJoin
              ? 'Joining is unavailable because no video provider is connected.'
              : undefined
          }
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed ${live ? 'bg-[#d8464c]' : 'bg-[#19191d]'}`}
        >
          <Video size={13} />
          {live ? 'Join now' : 'Open lobby'}
        </button>
      </div>
    </div>
  );
}
