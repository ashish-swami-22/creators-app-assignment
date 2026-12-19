import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Globe } from 'lucide-react';
import { getAvailability, saveAvailability } from '../api';
import { WeeklyHours } from './WeeklyHours';
import { UnsavedChangesModal } from './UnsavedChangesModal';
import { UnavailableDaysCard } from './unavailable/UnavailableDaysCard';
import { BookingPageCard } from './BookingPageCard';
import type { AvailabilityDto, AvailabilityRules } from './types';

type AvailabilityPageProps = {
  username: string;
  onBack: () => void;
  onSaved: () => void;
  onNavigationGuardChange: (
    guard: ((leave: () => void) => boolean) | null,
  ) => void;
};

const recommendedRules: AvailabilityRules = {
  breakMinutes: 15,
  noticeHours: 24,
  bookAheadDays: 30,
};

function normalize(value: AvailabilityDto): AvailabilityDto {
  return {
    timezone: value.timezone,
    days: value.days
      .map((day) => ({
        ...day,
        intervals: [...day.intervals].sort(
          (a, b) => a.startMinute - b.startMinute || a.endMinute - b.endMinute,
        ),
      }))
      .sort((a, b) => a.dayOfWeek - b.dayOfWeek),
    rules: { ...value.rules },
    unavailableRanges: [...value.unavailableRanges].sort(
      (a, b) =>
        a.startDate.localeCompare(b.startDate) ||
        a.endDate.localeCompare(b.endDate) ||
        (a.note ?? '').localeCompare(b.note ?? ''),
    ),
  };
}

function validate(value: AvailabilityDto): string[] {
  const errors: string[] = [];
  try {
    if (!value.timezone) throw new Error();
    new Intl.DateTimeFormat('en', { timeZone: value.timezone });
  } catch {
    errors.push('Choose a valid time zone.');
  }
  const dayNames = [
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
    'Sunday',
  ];
  for (const day of value.days) {
    if (!day.isEnabled) continue;
    const intervals = [...day.intervals].sort(
      (a, b) => a.startMinute - b.startMinute,
    );
    if (!intervals.length) {
      errors.push(`Add hours for ${dayNames[day.dayOfWeek]}.`);
      continue;
    }
    if (
      intervals.some(
        (interval, index) =>
          !Number.isInteger(interval.startMinute) ||
          !Number.isInteger(interval.endMinute) ||
          interval.startMinute < 0 ||
          interval.endMinute > 1440 ||
          interval.startMinute >= interval.endMinute ||
          (index > 0 && interval.startMinute < intervals[index - 1].endMinute),
      )
    ) {
      errors.push(
        `Check the hours for ${dayNames[day.dayOfWeek]}; intervals must be valid and not overlap.`,
      );
    }
  }
  if (
    Object.values(value.rules).some(
      (number) => !Number.isInteger(number) || number < 0,
    )
  ) {
    errors.push('Choose valid booking rules.');
  }
  return errors;
}

function timeZones(current: string | null): string[] {
  const intl = Intl as typeof Intl & {
    supportedValuesOf?: (key: 'timeZone') => string[];
  };
  const local = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return [
    ...new Set([
      'UTC',
      ...(intl.supportedValuesOf?.('timeZone') ?? []),
      local,
      ...(current ? [current] : []),
    ]),
  ]
    .filter(Boolean)
    .sort();
}

function RuleSelect({
  label,
  value,
  options,
  format,
  onChange,
}: {
  label: string;
  value: number;
  options: number[];
  format: (value: number) => string;
  onChange: (value: number) => void;
}) {
  const values = [...new Set([...options, value])].sort((a, b) => a - b);
  return (
    <label className="flex items-center justify-between gap-3 text-sm text-[#292929]">
      <span>{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="max-w-[150px] rounded-md border-0 bg-[#f4f4f2] px-2 py-1.5 text-sm text-[#292929] outline-offset-2"
      >
        {values.map((option) => (
          <option key={option} value={option}>
            {format(option)}
          </option>
        ))}
      </select>
    </label>
  );
}

export function AvailabilityPage({
  username,
  onBack,
  onSaved,
  onNavigationGuardChange,
}: AvailabilityPageProps) {
  const [saved, setSaved] = useState<AvailabilityDto | null>(null);
  const [draft, setDraft] = useState<AvailabilityDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [attempted, setAttempted] = useState(false);
  const [reload, setReload] = useState(0);
  const [pendingHours, setPendingHours] = useState(false);
  const [weeklyKey, setWeeklyKey] = useState(0);
  const [dialog, setDialog] = useState<'leave' | 'pricing' | null>(null);
  const [dialogError, setDialogError] = useState('');
  const leaveRef = useRef<(() => void) | null>(null);
  const savingRef = useRef(false);
  const allowUnloadRef = useRef(false);

  useEffect(() => {
    let active = true;
    getAvailability()
      .then((data) => {
        if (!active) return;
        const value = normalize(data);
        setSaved(value);
        setDraft(
          value.timezone
            ? value
            : {
                ...value,
                timezone:
                  Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
              },
        );
        setError('');
      })
      .catch((cause: unknown) => {
        if (active)
          setError(
            cause instanceof Error
              ? cause.message
              : 'Could not load availability.',
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reload]);

  const zones = useMemo(
    () => timeZones(draft?.timezone ?? null),
    [draft?.timezone],
  );
  const errors = draft ? validate(draft) : [];
  const dirty =
    !!draft &&
    !!saved &&
    JSON.stringify(normalize(draft)) !== JSON.stringify(normalize(saved));

  useEffect(() => {
    const guard = (leave: () => void) => {
      if (savingRef.current) return true;
      if (!dirty && !pendingHours) return false;
      leaveRef.current = leave;
      setDialogError('');
      setDialog('leave');
      return true;
    };
    onNavigationGuardChange(guard);
    return () => onNavigationGuardChange(null);
  }, [dirty, pendingHours, onNavigationGuardChange]);

  useEffect(() => {
    if (!dirty && !pendingHours && !saving) return;
    const preventUnload = (event: BeforeUnloadEvent) => {
      if (allowUnloadRef.current) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', preventUnload);
    return () => window.removeEventListener('beforeunload', preventUnload);
  }, [dirty, pendingHours, saving]);

  async function handleSave(leaveAfterSave = false) {
    if (!draft || savingRef.current) return;
    setAttempted(true);
    if (pendingHours) {
      const message = 'Confirm or cancel your weekly hours edit before saving.';
      setError(message);
      if (dialog) setDialogError(message);
      return;
    }
    if (errors.length) {
      if (dialog) setDialogError(errors.join(' '));
      return;
    }
    if (!dirty) return;
    savingRef.current = true;
    setSaving(true);
    setError('');
    setDialogError('');
    try {
      const result = normalize(await saveAvailability(normalize(draft)));
      setSaved(result);
      setDraft(result);
      setAttempted(false);
      onSaved();
      if (leaveAfterSave) {
        const leave = leaveRef.current;
        leaveRef.current = null;
        setDialog(null);
        allowUnloadRef.current = true;
        leave?.();
      } else {
        setDialog(null);
      }
    } catch (cause: unknown) {
      const message =
        cause instanceof Error
          ? cause.message
          : 'Could not save availability. Please try again.';
      setError(message);
      if (dialog) setDialogError(message);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  function requestLeave() {
    if (savingRef.current) return;
    if (!dirty && !pendingHours) {
      onBack();
      return;
    }
    leaveRef.current = onBack;
    setDialogError('');
    setDialog('leave');
  }

  function discardChanges() {
    if (savingRef.current) return;
    setDraft(saved);
    setPendingHours(false);
    setWeeklyKey((key) => key + 1);
    setAttempted(false);
    setError('');
    setDialogError('');
    const leave = dialog === 'leave' ? leaveRef.current : null;
    leaveRef.current = null;
    setDialog(null);
    if (leave) allowUnloadRef.current = true;
    leave?.();
  }

  function updateRule<K extends keyof AvailabilityRules>(
    key: K,
    value: AvailabilityRules[K],
  ) {
    setDraft(
      (previous) =>
        previous && { ...previous, rules: { ...previous.rules, [key]: value } },
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1200px]">
      <fieldset disabled={saving} className="min-w-0 border-0 p-0">
        <button
          type="button"
          onClick={requestLeave}
          className="mb-6 inline-flex items-center gap-2 text-sm text-[#666] hover:text-[#171717]"
        >
          <ArrowLeft size={15} /> Bookings
        </button>
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[#171717]">
              Availability
            </h1>
            <p className="mt-1 text-sm text-[#777]">
              Set when people can book you, and what your calls cost.
            </p>
          </div>
          {draft && (
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-2 rounded-lg border border-[#e8e8e6] bg-white px-3 text-sm text-[#333]">
                <Globe size={15} aria-hidden="true" />
                <span className="sr-only">Time zone</span>
                <select
                  value={draft.timezone ?? ''}
                  onChange={(event) =>
                    setDraft({ ...draft, timezone: event.target.value || null })
                  }
                  className="max-w-[200px] bg-transparent py-2.5 outline-offset-2"
                >
                  {!draft.timezone && (
                    <option value="">Select time zone</option>
                  )}
                  {zones.map((zone) => (
                    <option key={zone} value={zone}>
                      {zone}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={(!dirty && !pendingHours) || saving}
                className={`rounded-lg bg-[#19191b] px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed ${saving ? '' : 'disabled:bg-[#e8e8e6] disabled:text-[#aaa]'}`}
              >
                {saving ? 'Saving…' : 'Save availability'}
              </button>
            </div>
          )}
        </div>
        {loading ? (
          <p role="status" className="text-sm text-[#777]">
            Loading availability…
          </p>
        ) : !draft ? (
          <div role="alert" className="text-sm text-red-700">
            {error || 'Could not load availability.'}{' '}
            <button
              type="button"
              className="underline"
              onClick={() => {
                setError('');
                setLoading(true);
                setReload((value) => value + 1);
              }}
            >
              Try again
            </button>
          </div>
        ) : (
          <>
            {error && (
              <p role="alert" className="mb-4 text-sm text-red-700">
                {error}
              </p>
            )}
            {attempted && errors.length > 0 && (
              <div
                role="alert"
                className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                <ul className="list-inside list-disc">
                  {errors.map((message) => (
                    <li key={message}>{message}</li>
                  ))}
                </ul>
              </div>
            )}
            <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
              <WeeklyHours
                key={weeklyKey}
                days={draft.days}
                onPendingChange={setPendingHours}
                onChange={(days) =>
                  setDraft((previous) => previous && { ...previous, days })
                }
              />
              <div className="space-y-4">
                <UnavailableDaysCard
                  ranges={draft.unavailableRanges}
                  timezone={draft.timezone ?? 'UTC'}
                  onChange={(unavailableRanges) =>
                    setDraft((previous) =>
                      previous ? { ...previous, unavailableRanges } : previous,
                    )
                  }
                />
                <section className="rounded-xl border border-[#e9e9e7] bg-white p-5">
                  <h2 className="font-semibold text-[#191919]">
                    Booking rules
                  </h2>
                  <p className="mt-2 text-sm text-[#777]">
                    Recommended settings — most creators keep these.
                  </p>
                  <div className="mt-5 space-y-4">
                    <RuleSelect
                      label="Break between calls"
                      value={draft.rules.breakMinutes}
                      options={[0, 5, 10, 15, 30, 45, 60]}
                      format={(value) =>
                        value === 0 ? 'No break' : `${value} min`
                      }
                      onChange={(value) => updateRule('breakMinutes', value)}
                    />
                    <RuleSelect
                      label="Notice before a booking"
                      value={draft.rules.noticeHours}
                      options={[0, 1, 2, 4, 12, 24, 48, 72]}
                      format={(value) =>
                        value === 0
                          ? 'No notice'
                          : `${value} ${value === 1 ? 'hour' : 'hours'}`
                      }
                      onChange={(value) => updateRule('noticeHours', value)}
                    />
                    <RuleSelect
                      label="Book up to"
                      value={draft.rules.bookAheadDays}
                      options={[7, 14, 30, 60, 90]}
                      format={(value) =>
                        `${value} ${value === 1 ? 'day' : 'days'} ahead`
                      }
                      onChange={(value) => updateRule('bookAheadDays', value)}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft(
                        (previous) =>
                          previous && {
                            ...previous,
                            rules: { ...recommendedRules },
                          },
                      )
                    }
                    className="mt-5 text-sm font-medium text-[#333] hover:underline"
                  >
                    Reset to recommended
                  </button>
                </section>
                <section className="rounded-xl border border-[#e9e9e7] bg-white p-5">
                  <h2 className="font-semibold text-[#191919]">
                    Barter collaborations
                  </h2>
                  <p className="mt-2 text-sm text-[#777]">
                    Whether brands can offer you a product-exchange deal instead
                    of a paid one — based on your Instagram follower count.
                  </p>
                  <p className="mt-3 text-sm text-[#777]">
                    AI never takes a barter call, even if your AI agent is on.
                    You’ll handle those yourself.
                  </p>
                </section>
              </div>
            </div>
          </>
        )}
      </fieldset>
      <BookingPageCard username={username} />
      <UnsavedChangesModal
        context={dialog}
        saving={saving}
        error={dialogError}
        onDiscard={discardChanges}
        onSave={() => void handleSave(dialog === 'leave')}
        onKeepEditing={() => {
          if (savingRef.current) return;
          leaveRef.current = null;
          setDialogError('');
          setDialog(null);
        }}
      />
    </div>
  );
}
