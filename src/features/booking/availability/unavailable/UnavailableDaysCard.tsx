import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';
import { Modal } from '../../../../components/ui/Modal';
import type { UnavailableRange } from '../types';
import { getAvailabilityConflicts } from '../../api';

export type BookedCallConflict = {
  id: string;
  name: string;
  startsAt: string;
  kind: string;
};

export function BookedCallsWarning({
  conflicts,
  timezone,
}: {
  conflicts: BookedCallConflict[];
  timezone: string;
}) {
  if (conflicts.length === 0) return null;
  return (
    <div
      className="rounded-lg bg-orange-50 p-3 text-sm text-amber-800"
      role="status"
    >
      <p className="flex items-center gap-2 font-semibold">
        <AlertTriangle size={15} /> {conflicts.length} booked{' '}
        {conflicts.length === 1 ? 'call falls' : 'calls fall'} on these days
      </p>
      <ul className="mt-2 space-y-1">
        {conflicts.map((call) => (
          <li key={call.id}>
            <span className="font-semibold text-[#191919]">{call.name}</span>
            {' · '}
            {new Intl.DateTimeFormat('en-US', {
              timeZone: timezone,
              weekday: 'short',
              month: 'short',
              day: 'numeric',
              hour: 'numeric',
              minute: '2-digit',
            }).format(new Date(call.startsAt))}
            {' · '}
            {call.kind}
          </li>
        ))}
      </ul>
      <p className="mt-2">
        These calls stay booked. If you can’t make one, cancel it from Upcoming
        — they’ll get your booking link to pick another time.
      </p>
    </div>
  );
}

const weekdays = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const dateAtUtc = (date: string) => new Date(`${date}T00:00:00Z`);
const isoDate = (date: Date) => date.toISOString().slice(0, 10);
const formatDate = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' }).format(
    dateAtUtc(date),
  );

function dateInTimezone(date: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const part = (type: string) =>
    parts.find((item) => item.type === type)!.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

function rangeLabel(start: string, end: string) {
  const options: Intl.DateTimeFormatOptions = {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  };
  return start === end
    ? formatDate(start, options)
    : `${formatDate(start, options)} – ${formatDate(end, options)}`;
}

export function UnavailableDaysCard({
  ranges,
  timezone,
  onChange,
}: {
  ranges: UnavailableRange[];
  timezone: string;
  onChange: (ranges: UnavailableRange[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState('');
  const [start, setStart] = useState<string | null>(null);
  const [end, setEnd] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const today = dateInTimezone(new Date(), timezone);
  const [conflictResult, setConflictResult] = useState<{
    key: string;
    conflicts: BookedCallConflict[];
    error: string;
  } | null>(null);
  const last = end ?? start;
  const conflictKey =
    open && start && last ? `${start}/${last}/${timezone}` : null;

  useEffect(() => {
    if (!conflictKey || !start || !last) return;
    const controller = new AbortController();
    getAvailabilityConflicts(start, last, timezone, controller.signal)
      .then(({ conflicts }) => {
        if (!controller.signal.aborted)
          setConflictResult({ key: conflictKey, conflicts, error: '' });
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted)
          setConflictResult({
            key: conflictKey,
            conflicts: [],
            error:
              cause instanceof Error
                ? cause.message
                : 'Could not check booked calls.',
          });
      });
    return () => controller.abort();
  }, [conflictKey, start, last, timezone]);

  function openModal() {
    setConflictResult(null);
    setMonth(`${today.slice(0, 7)}-01`);
    setStart(null);
    setEnd(null);
    setNote('');
    setError('');
    setOpen(true);
  }

  function moveMonth(offset: number) {
    const date = dateAtUtc(month);
    date.setUTCMonth(date.getUTCMonth() + offset);
    setMonth(isoDate(date));
  }

  function selectDate(date: string) {
    if (!start || end) {
      setConflictResult(null);
      setStart(date);
      setEnd(null);
      setError('');
      return;
    }
    const first = date < start ? date : start;
    const last = date < start ? start : date;
    if (
      ranges.some((range) => range.startDate <= last && range.endDate >= first)
    ) {
      setError('That range includes days that are already unavailable.');
      return;
    }
    setConflictResult(null);
    setStart(first);
    setEnd(last);
    setError('');
  }

  const monthDate = month ? dateAtUtc(month) : null;
  const firstWeekday = monthDate ? (monthDate.getUTCDay() + 6) % 7 : 0;
  const daysInMonth = monthDate
    ? new Date(
        Date.UTC(monthDate.getUTCFullYear(), monthDate.getUTCMonth() + 1, 0),
      ).getUTCDate()
    : 0;
  const dayCount =
    start && last
      ? Math.round(
          (dateAtUtc(last).getTime() - dateAtUtc(start).getTime()) / 86400000,
        ) + 1
      : 0;
  const conflicts =
    conflictResult?.key === conflictKey ? conflictResult.conflicts : [];
  const conflictError =
    conflictResult?.key === conflictKey ? conflictResult.error : '';

  return (
    <section className="rounded-xl border border-[#e9e9e7] bg-white p-5">
      <h2 className="font-semibold text-[#191919]">Unavailable days</h2>
      <p className="mt-2 text-sm text-[#777]">
        No one can book you on these days. If your AI agent is on, it still
        takes brand calls.
      </p>
      {ranges.length > 0 && (
        <ul className="mt-4 space-y-2">
          {ranges.map((range, index) => (
            <li
              key={`${range.startDate}-${range.endDate}`}
              className="flex items-center gap-3 rounded-lg bg-[#f5f5f5] p-3 text-sm"
            >
              <div className="shrink-0 text-center">
                <p className="text-xs uppercase text-[#777]">
                  {formatDate(range.startDate, { month: 'short' })}
                </p>
                <p className="font-semibold">
                  {formatDate(range.startDate, { day: 'numeric' })}
                  {range.startDate !== range.endDate &&
                    `–${formatDate(range.endDate, range.startDate.slice(0, 7) === range.endDate.slice(0, 7) ? { day: 'numeric' } : { month: 'short', day: 'numeric' })}`}
                </p>
              </div>
              <div className="min-w-0 flex-1">
                {range.note && <p className="font-semibold">{range.note}</p>}
                <p className="text-xs text-[#777]">Unavailable all day</p>
              </div>
              <button
                type="button"
                aria-label={`Remove unavailable days ${rangeLabel(range.startDate, range.endDate)}`}
                onClick={() => onChange(ranges.filter((_, i) => i !== index))}
                className="text-[#777] hover:text-[#191919]"
              >
                <X size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        onClick={openModal}
        className="mt-4 w-full rounded-lg border border-[#e9e9e7] px-3 py-2 text-sm font-medium text-[#191919] hover:bg-[#f7f7f7]"
      >
        Add unavailable days
      </button>
      <Modal
        isOpen={open}
        onClose={() => setOpen(false)}
        size="560px"
        backdropClassName="!bg-black/40"
        aria-labelledby="unavailable-days-title"
      >
        <div className="p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 id="unavailable-days-title" className="text-lg font-semibold">
                Add unavailable days
              </h2>
              <p className="mt-1 text-sm text-[#777]">
                Pick the days you’re not available. No one can book you on these
                days.
              </p>
            </div>
            <button
              type="button"
              aria-label="Close"
              onClick={() => setOpen(false)}
              className="text-[#777]"
            >
              <X size={18} />
            </button>
          </div>
          {monthDate && (
            <div className="mt-4 rounded-lg border border-[#e9e9e7] p-3">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  aria-label="Previous month"
                  onClick={() => moveMonth(-1)}
                  className="rounded p-1 hover:bg-[#f5f5f5]"
                >
                  <ChevronLeft size={16} />
                </button>
                <h3 className="text-sm font-semibold">
                  {formatDate(month, { month: 'long', year: 'numeric' })}
                </h3>
                <button
                  type="button"
                  aria-label="Next month"
                  onClick={() => moveMonth(1)}
                  className="rounded p-1 hover:bg-[#f5f5f5]"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
              <div className="mt-3 grid grid-cols-7 text-center text-xs text-[#888]">
                {weekdays.map((day) => (
                  <span key={day} className="py-2">
                    {day}
                  </span>
                ))}
              </div>
              <div className="grid grid-cols-7 text-center">
                {Array.from({ length: firstWeekday }, (_, i) => (
                  <span key={`empty-${i}`} />
                ))}
                {Array.from({ length: daysInMonth }, (_, i) => {
                  const date = `${month.slice(0, 8)}${String(i + 1).padStart(2, '0')}`;
                  const unavailable = ranges.some(
                    (range) => date >= range.startDate && date <= range.endDate,
                  );
                  const selected =
                    !!start && !!last && date >= start && date <= last;
                  const endpoint =
                    selected && (date === start || date === last);
                  return (
                    <button
                      key={date}
                      type="button"
                      disabled={date < today || unavailable}
                      aria-label={`${formatDate(date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}${unavailable ? ', already unavailable' : ''}`}
                      aria-pressed={selected}
                      onClick={() => selectDate(date)}
                      className={`h-9 text-sm ${endpoint ? 'rounded bg-[#19191b] text-white' : selected ? 'bg-[#e8e8e8] text-[#191919]' : 'rounded hover:bg-[#f1f1f1]'} disabled:cursor-not-allowed disabled:text-[#ccc]`}
                    >
                      {i + 1}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          {error && (
            <p role="alert" className="mt-2 text-sm text-red-700">
              {error}
            </p>
          )}
          {start && last && (
            <p className="mt-4 flex items-center gap-2 rounded-lg bg-[#f5f5f5] p-3 text-sm font-medium">
              <CalendarDays size={15} /> {rangeLabel(start, last)} · {dayCount}{' '}
              {dayCount === 1 ? 'day' : 'days'} unavailable
            </p>
          )}
          <label className="mt-4 block text-sm font-medium">
            Note for yourself (optional)
            <input
              maxLength={200}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              className="mt-2 w-full rounded-lg border border-[#e9e9e7] px-3 py-2 font-normal outline-offset-2"
            />
          </label>
          {conflictError && (
            <p role="alert" className="mt-3 text-sm text-red-700">
              {conflictError}
            </p>
          )}
          <BookedCallsWarning conflicts={conflicts} timezone={timezone} />
          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg border border-[#e9e9e7] px-4 py-2 text-sm font-medium"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!start}
              onClick={() => {
                if (!start || !last) return;
                onChange([
                  ...ranges,
                  {
                    startDate: start,
                    endDate: last,
                    note: note.trim() || null,
                  },
                ]);
                setOpen(false);
              }}
              className="rounded-lg bg-[#19191b] px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:bg-[#ccc]"
            >
              Add unavailable days
            </button>
          </div>
        </div>
      </Modal>
    </section>
  );
}
