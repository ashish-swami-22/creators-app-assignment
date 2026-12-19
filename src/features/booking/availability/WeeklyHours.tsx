import { useState } from 'react';
import { Check, ChevronDown, Plus, ShieldCheck, X } from 'lucide-react';
import type { AvailabilityDay, AvailabilityInterval } from './types';

const DAY_NAMES = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

type Editor = {
  day: number;
  key: string | null;
  start: string;
  end: string;
  error: string;
};

function intervalKey(interval: AvailabilityInterval) {
  return `${interval.startMinute}-${interval.endMinute}`;
}

function isPending(editor: Editor, days: AvailabilityDay[]) {
  const interval = days
    .find((day) => day.dayOfWeek === editor.day)
    ?.intervals.find((item) => intervalKey(item) === editor.key);
  return interval
    ? editor.start !== timeInput(interval.startMinute) ||
        editor.end !== timeInput(interval.endMinute)
    : editor.start !== '' || editor.end !== '';
}

type WeeklyHoursProps = {
  days: AvailabilityDay[];
  onChange: (days: AvailabilityDay[]) => void;
  onPendingChange?: (pending: boolean) => void;
};

function timeInput(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

function parseTime(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours <= 24 && minutes < 60 && (hours !== 24 || minutes === 0)
    ? hours * 60 + minutes
    : null;
}

function displayTime(minutes: number) {
  const hour = Math.floor(minutes / 60);
  return `${hour % 12 || 12}:${String(minutes % 60).padStart(2, '0')} ${hour < 12 || hour === 24 ? 'AM' : 'PM'}`;
}

function displayInterval(interval: AvailabilityInterval) {
  return `${displayTime(interval.startMinute)} – ${displayTime(interval.endMinute)}`;
}

function sameHours(a: AvailabilityDay, b: AvailabilityDay) {
  return (
    b.isEnabled &&
    a.intervals.length === b.intervals.length &&
    a.intervals.every(
      (interval, index) =>
        interval.startMinute === b.intervals[index].startMinute &&
        interval.endMinute === b.intervals[index].endMinute,
    )
  );
}

function TimeSelect({
  label,
  value,
  onChange,
  occupied,
  end,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  occupied: AvailabilityInterval[];
  end?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const current = parseTime(value);
  const choices = [
    ...new Set([
      ...Array.from({ length: end ? 49 : 48 }, (_, index) => index * 30),
      ...(current === null ? [] : [current]),
    ]),
  ].sort((a, b) => a - b);
  return (
    <div className="relative">
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex min-w-[90px] items-center justify-between gap-2 rounded-md border border-[#d8d8d8] bg-white px-2 py-1.5 text-xs focus:border-[#222]"
      >
        {current === null ? (end ? 'End' : 'Start') : displayTime(current)}
        <ChevronDown size={12} aria-hidden="true" />
      </button>
      {open && (
        <div className="absolute left-0 top-full z-30 mt-1 w-40 rounded-md border border-[#e8e8e6] bg-white p-1 shadow-lg">
          <div
            className="max-h-48 overflow-y-auto"
            role="listbox"
            aria-label={label}
            ref={(node) => {
              if (!node) return;
              const target = current ?? occupied.at(-1)?.endMinute ?? 480;
              const option = node.querySelector<HTMLElement>(
                `[data-minute="${choices.find((minute) => minute >= target) ?? choices[choices.length - 1]}"]`,
              );
              if (option)
                node.scrollTop = Math.max(
                  0,
                  option.offsetTop - node.offsetTop - 56,
                );
            }}
          >
            {choices.map((minute) => {
              const unavailable = occupied.some((interval) =>
                end
                  ? minute > interval.startMinute &&
                    minute <= interval.endMinute
                  : minute >= interval.startMinute &&
                    minute < interval.endMinute,
              );
              return (
                <button
                  key={minute}
                  type="button"
                  data-minute={minute}
                  role="option"
                  aria-selected={minute === current}
                  disabled={unavailable}
                  onClick={() => {
                    onChange(timeInput(minute));
                    setOpen(false);
                  }}
                  className="flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-xs hover:bg-[#f4f4f2] disabled:text-[#bbb] aria-selected:bg-[#f4f4f2]"
                >
                  {displayTime(minute)}{' '}
                  {minute === current && <Check size={12} aria-hidden="true" />}
                </button>
              );
            })}
          </div>
          <p className="border-t border-[#eee] px-2 pt-1 text-[10px] text-[#999]">
            Times already in your hours are greyed out.
          </p>
        </div>
      )}
    </div>
  );
}

const checkboxClass =
  'h-4 w-4 shrink-0 cursor-pointer accent-[#1d1d1f] disabled:cursor-not-allowed';
const smallButton =
  'rounded-md border border-[#e5e5e5] bg-white px-2.5 py-1.5 text-xs font-medium text-[#242424] hover:bg-[#f7f7f6] disabled:cursor-not-allowed disabled:opacity-40';

export function WeeklyHours({
  days,
  onChange,
  onPendingChange,
}: WeeklyHoursProps) {
  const [drafts, setDraftsState] = useState<Editor[]>([]);
  const [active, setActive] = useState<{
    day: number;
    key: string | null;
  } | null>(null);
  const [copyDay, setCopyDay] = useState<number | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const editor = active
    ? (drafts.find(
        (draft) => draft.day === active.day && draft.key === active.key,
      ) ?? null)
    : null;

  function setDrafts(next: Editor[], currentDays = days) {
    setDraftsState(next);
    onPendingChange?.(next.some((draft) => isPending(draft, currentDays)));
  }

  function setEditor(next: Editor) {
    setDrafts([
      ...drafts.filter(
        (draft) => draft.day !== next.day || draft.key !== next.key,
      ),
      next,
    ]);
    setActive({ day: next.day, key: next.key });
  }

  function openEditor(next: Editor) {
    setCopyDay(null);
    const existing = drafts.find(
      (draft) => draft.day === next.day && draft.key === next.key,
    );
    setEditor(existing ?? next);
  }

  function discardEditor() {
    if (!editor) return;
    setDrafts(drafts.filter((draft) => draft !== editor));
    setActive(null);
  }

  function updateDay(
    dayOfWeek: number,
    update: (day: AvailabilityDay) => AvailabilityDay,
  ) {
    onChange(
      days.map((day) => (day.dayOfWeek === dayOfWeek ? update(day) : day)),
    );
  }

  function saveInterval() {
    if (!editor) return;
    const day = days.find((item) => item.dayOfWeek === editor.day);
    if (!day) return;
    const start = parseTime(editor.start);
    const end = parseTime(editor.end);
    if (start === null || end === null || start >= end) {
      setEditor({
        ...editor,
        error:
          'Enter a valid start and end time (HH:MM), with the end after the start.',
      });
      return;
    }
    const otherIntervals = day.intervals.filter(
      (interval) => intervalKey(interval) !== editor.key,
    );
    if (
      otherIntervals.some(
        (interval) => start < interval.endMinute && end > interval.startMinute,
      )
    ) {
      setEditor({ ...editor, error: 'These hours overlap another interval.' });
      return;
    }
    const intervals = [
      ...otherIntervals,
      { startMinute: start, endMinute: end },
    ].sort((a, b) => a.startMinute - b.startMinute);
    const nextDays = days.map((current) =>
      current.dayOfWeek === editor.day
        ? { ...current, isEnabled: true, intervals }
        : current,
    );
    onChange(nextDays);
    setDrafts(
      drafts.filter((draft) => draft !== editor),
      nextDays,
    );
    setActive(null);
  }

  function startAdding(day: AvailabilityDay) {
    openEditor({
      day: day.dayOfWeek,
      key: null,
      start: '',
      end: '',
      error: '',
    });
  }

  function toggleDay(day: AvailabilityDay) {
    setCopyDay(null);
    setActive(null);
    if (!day.isEnabled && day.intervals.length === 0) {
      startAdding(day);
      return;
    }
    updateDay(day.dayOfWeek, (current) => ({
      ...current,
      isEnabled: !current.isEnabled,
    }));
  }

  function openCopy(day: AvailabilityDay) {
    setActive(null);
    setSelected([]);
    setCopyDay(copyDay === day.dayOfWeek ? null : day.dayOfWeek);
  }

  function applyCopy(source: AvailabilityDay) {
    const targets = selected.filter(
      (id) =>
        !drafts.some((draft) => draft.day === id && isPending(draft, days)) &&
        days.some((day) => day.dayOfWeek === id && !sameHours(source, day)),
    );
    if (!targets.length) return;
    const nextDays = days.map((day) =>
      targets.includes(day.dayOfWeek)
        ? {
            ...day,
            isEnabled: true,
            intervals: source.intervals.map((interval) => ({ ...interval })),
          }
        : day,
    );
    onChange(nextDays);
    setDrafts(
      drafts.filter((draft) => !targets.includes(draft.day)),
      nextDays,
    );
    setCopyDay(null);
    setSelected([]);
  }

  return (
    <section className="rounded-xl border border-[#e8e8e6] bg-white p-5 text-[#1d1d1f]">
      <h2 className="text-sm font-semibold">Weekly hours</h2>
      <p className="mt-1 text-xs leading-relaxed text-[#777]">
        Set when you’re free. Fans and brands book from these hours — you
        approve every request. Brand calls follow your AI agent’s hours while
        it’s on.
      </p>
      <div className="mt-4">
        {DAY_NAMES.map((name, dayOfWeek) => {
          const day = days.find((item) => item.dayOfWeek === dayOfWeek);
          if (!day) return null;
          const copyOpen = copyDay === dayOfWeek && day.isEnabled;
          const matching = days.filter(
            (item) => item.dayOfWeek !== dayOfWeek && sameHours(day, item),
          );
          const targets = days
            .filter((item) => item.dayOfWeek !== dayOfWeek)
            .sort((a, b) => a.dayOfWeek - b.dayOfWeek);
          const activeSelection = selected.filter((id) =>
            targets.some(
              (target) =>
                target.dayOfWeek === id &&
                !sameHours(day, target) &&
                !drafts.some(
                  (draft) => draft.day === id && isPending(draft, days),
                ),
            ),
          );
          return (
            <div
              key={dayOfWeek}
              className="relative border-b border-[#eeeeec] py-3 last:border-b-0"
            >
              <div className="flex items-start gap-3">
                <label className="flex w-28 shrink-0 items-center gap-3 pt-1.5 text-xs font-medium">
                  <input
                    className={checkboxClass}
                    type="checkbox"
                    checked={day.isEnabled}
                    onChange={() => toggleDay(day)}
                    aria-label={`${name} available`}
                  />
                  <span className={!day.isEnabled ? 'text-[#aaa]' : ''}>
                    {name}
                  </span>
                </label>
                <div className="min-w-0 flex-1">
                  {day.isEnabled ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {day.intervals.map((interval) => (
                        <button
                          key={intervalKey(interval)}
                          type="button"
                          className={smallButton}
                          onClick={() => {
                            openEditor({
                              day: dayOfWeek,
                              key: intervalKey(interval),
                              start: timeInput(interval.startMinute),
                              end: timeInput(interval.endMinute),
                              error: '',
                            });
                          }}
                          aria-label={`Edit ${name} ${displayInterval(interval)}`}
                        >
                          {displayInterval(interval)}
                        </button>
                      ))}
                      <button
                        type="button"
                        className={`${smallButton} px-1.5`}
                        onClick={() => startAdding(day)}
                        aria-label={`Add hours for ${name}`}
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                  ) : (
                    <span className="inline-block pt-1.5 text-xs text-[#aaa]">
                      Unavailable
                    </span>
                  )}
                  {editor?.day === dayOfWeek &&
                    (day.isEnabled || day.intervals.length === 0) && (
                      <div className="mt-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <TimeSelect
                            key={`${dayOfWeek}-${editor.key}-start`}
                            label={`${name} start time`}
                            value={editor.start}
                            onChange={(start) =>
                              setEditor({ ...editor, start, error: '' })
                            }
                            occupied={day.intervals.filter(
                              (interval) =>
                                intervalKey(interval) !== editor.key,
                            )}
                          />
                          <span className="text-xs text-[#888]">–</span>
                          <TimeSelect
                            key={`${dayOfWeek}-${editor.key}-end`}
                            label={`${name} end time`}
                            value={editor.end}
                            onChange={(end) =>
                              setEditor({ ...editor, end, error: '' })
                            }
                            occupied={day.intervals.filter(
                              (interval) =>
                                intervalKey(interval) !== editor.key,
                            )}
                            end
                          />
                          <button
                            type="button"
                            onClick={saveInterval}
                            aria-label="Save hours"
                            className="rounded-md bg-[#1d1d1f] p-1.5 text-white"
                          >
                            <Check size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={discardEditor}
                            aria-label="Cancel editing hours"
                            className={`${smallButton} p-1.5`}
                          >
                            <X size={14} />
                          </button>
                          {editor.key !== null && (
                            <button
                              type="button"
                              className="px-1 text-xs text-[#777] underline"
                              onClick={() => {
                                const nextDays = days.map((current) => {
                                  if (current.dayOfWeek !== dayOfWeek)
                                    return current;
                                  const intervals = current.intervals.filter(
                                    (interval) =>
                                      intervalKey(interval) !== editor.key,
                                  );
                                  return {
                                    ...current,
                                    intervals,
                                    isEnabled: intervals.length > 0,
                                  };
                                });
                                onChange(nextDays);
                                setDrafts(
                                  drafts.filter((draft) => draft !== editor),
                                  nextDays,
                                );
                                setActive(null);
                              }}
                            >
                              Remove
                            </button>
                          )}
                        </div>
                        {editor.error && (
                          <p role="alert" className="mt-1 text-xs text-red-700">
                            {editor.error}
                          </p>
                        )}
                      </div>
                    )}
                </div>
                <button
                  type="button"
                  disabled={!day.isEnabled || day.intervals.length === 0}
                  onClick={() => openCopy(day)}
                  aria-expanded={copyOpen}
                  className="pt-1.5 text-xs text-[#666] hover:text-black disabled:cursor-not-allowed disabled:text-[#ccc]"
                >
                  Copy
                </button>
              </div>
              {copyOpen && (
                <div
                  className="absolute right-0 top-10 z-20 w-64 rounded-lg border border-[#e8e8e6] bg-white p-3 shadow-lg"
                  role="group"
                  aria-label={`Copy ${name} hours`}
                >
                  <h3 className="text-xs font-semibold">
                    Copy {name}’s hours to
                  </h3>
                  <p className="mt-1 text-[11px] text-[#888]">
                    {day.intervals.map(displayInterval).join(', ')}
                  </p>
                  {matching.length > 0 && (
                    <p className="mt-2 rounded bg-[#f5f5f3] p-2 text-[11px] text-[#777]">
                      {new Intl.ListFormat('en-GB', {
                        style: 'short',
                        type: 'conjunction',
                      }).format(
                        matching.map((item) =>
                          DAY_NAMES[item.dayOfWeek].slice(0, 3),
                        ),
                      )}{' '}
                      already {matching.length === 1 ? 'has' : 'have'} these
                      hours — nothing to copy there.
                    </p>
                  )}
                  <div className="mt-2 space-y-2">
                    {targets.map((target) => {
                      const matches = sameHours(day, target);
                      const hasPending = drafts.some(
                        (draft) =>
                          draft.day === target.dayOfWeek &&
                          isPending(draft, days),
                      );
                      return (
                        <label
                          key={target.dayOfWeek}
                          className={`flex items-center gap-2 text-xs ${matches || hasPending ? 'text-[#aaa]' : 'text-[#333]'}`}
                        >
                          <input
                            type="checkbox"
                            className={checkboxClass}
                            disabled={matches || hasPending}
                            checked={
                              matches ||
                              activeSelection.includes(target.dayOfWeek)
                            }
                            onChange={(event) =>
                              setSelected(
                                event.target.checked
                                  ? [...activeSelection, target.dayOfWeek]
                                  : activeSelection.filter(
                                      (id) => id !== target.dayOfWeek,
                                    ),
                              )
                            }
                          />
                          <span>{DAY_NAMES[target.dayOfWeek]}</span>
                          {matches ? (
                            <span className="ml-auto text-[10px]">
                              Same hours
                            </span>
                          ) : !target.isEnabled && !hasPending ? (
                            <span className="ml-auto text-[10px] text-[#999]">
                              Turns it on
                            </span>
                          ) : null}
                        </label>
                      );
                    })}
                  </div>
                  <p className="mt-3 text-[10px] text-[#999]">
                    Replaces the hours on the days you pick.
                  </p>
                  <div className="mt-2 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setCopyDay(null)}
                      className={smallButton}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={!activeSelection.length}
                      onClick={() => applyCopy(day)}
                      className="rounded-md bg-[#1d1d1f] px-3 py-1.5 text-xs font-medium text-white disabled:opacity-40"
                    >
                      {activeSelection.length === 1
                        ? `Copy to ${DAY_NAMES[activeSelection[0]]}`
                        : `Copy to ${activeSelection.length} days`}
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex gap-2 rounded-md bg-[#f6f6f4] p-3 text-[11px] leading-relaxed text-[#777]">
        <ShieldCheck size={14} className="shrink-0" />
        <p>
          Changes to your hours only apply to new bookings — calls already
          booked won’t change. Every request needs your approval, and unanswered
          requests expire after 48h or 2h before the call.
        </p>
      </div>
    </section>
  );
}
