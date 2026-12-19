import { useState } from 'react';
import { ArrowUpRight, Globe } from 'lucide-react';
import { bookingBaseUrl } from '@/config/booking';

export function BookingPageCard({ username }: { username: string }) {
  const [message, setMessage] = useState('');
  const bookingUrl = `${bookingBaseUrl}/${encodeURIComponent(username)}`;

  async function copyUrl() {
    try {
      await navigator.clipboard.writeText(bookingUrl);
      setMessage('Booking link copied.');
    } catch {
      setMessage('Could not copy the booking link.');
    }
  }

  return (
    <aside className="fixed bottom-6 right-6 z-20 flex items-center gap-2 rounded-full border border-[#e9e9e7] bg-white p-2 text-[#191919] shadow-lg">
      <Globe size={16} aria-hidden="true" className="ml-1 shrink-0" />
      <div className="min-w-0 px-1">
        <p className="text-[10px] leading-tight text-[#777]">
          Your booking page
        </p>
        <p className="max-w-[170px] truncate text-xs font-semibold">
          {bookingUrl.replace(/^https?:\/\//, '')}
        </p>
      </div>
      <button
        type="button"
        onClick={() => void copyUrl()}
        className="rounded-full border border-[#e9e9e7] bg-white px-3 py-2 text-xs font-semibold"
      >
        Copy
      </button>
      <button
        type="button"
        disabled
        title="Public booking pages are not available yet"
        className="inline-flex cursor-not-allowed items-center gap-1 rounded-full bg-[#19191b] px-3 py-2 text-xs font-semibold text-white"
      >
        <ArrowUpRight size={13} aria-hidden="true" /> Open
      </button>
      {message && (
        <span role="status" className="sr-only">
          {message}
        </span>
      )}
    </aside>
  );
}
