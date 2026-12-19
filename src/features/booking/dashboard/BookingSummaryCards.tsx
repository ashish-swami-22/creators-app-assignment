import { Bell, CalendarDays, Wallet } from 'lucide-react';
import type { BookingDashboard, BookingData } from '../bookingTypes';

type Props = {
  dashboard: BookingDashboard;
  pending: BookingData[];
  nextCall: BookingData | null;
  now: number;
};

export function BookingSummaryCards({
  dashboard,
  pending,
  nextCall,
  now,
}: Props) {
  const fanCount = pending.filter(
    (booking) => booking.participant.participantType === 'FAN',
  ).length;
  const monthParts = new Intl.DateTimeFormat('en-CA', {
    timeZone: dashboard.timezone,
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(new Date(now));
  const year = Number(monthParts.find((part) => part.type === 'year')?.value);
  const month = Number(monthParts.find((part) => part.type === 'month')?.value);
  const monthKey = `${year}-${String(month).padStart(2, '0')}`;
  const previousDate = new Date(Date.UTC(year, month - 2, 1));
  const previousKey = previousDate.toISOString().slice(0, 7);
  const currencies = [
    ...new Set(dashboard.monthlyEarnings.map((entry) => entry.currency)),
  ];
  if (!currencies.length) currencies.push('INR');
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-[#eeeeef] bg-white p-4">
          <p className="flex items-center gap-1.5 text-xs text-[#777780]">
            <Bell size={14} /> Needs your response
          </p>
          <p className="mt-2 text-xl font-semibold">{pending.length}</p>
          <p className="mt-1 text-[11px] text-[#92929b]">
            {fanCount} from fans · {pending.length - fanCount} from brands
          </p>
        </div>
        <div className="rounded-xl border border-[#eeeeef] bg-white p-4">
          <p className="flex items-center gap-1.5 text-xs text-[#777780]">
            <CalendarDays size={14} /> Upcoming this week
          </p>
          <p className="mt-2 text-xl font-semibold">
            {dashboard.currentWeekUpcoming}
          </p>
          <p className="mt-1 text-[11px] text-[#92929b]">
            {nextCall
              ? `Next: ${new Intl.DateTimeFormat(undefined, { timeZone: dashboard.timezone, weekday: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(nextCall.scheduledStartAt))}`
              : 'No upcoming calls'}
          </p>
        </div>
      </div>
      <div className="rounded-xl border border-[#eeeeef] bg-white p-4">
        <p className="flex items-center gap-1.5 text-xs text-[#777780]">
          <Wallet size={14} /> Earned from calls ·{' '}
          {new Intl.DateTimeFormat(undefined, {
            timeZone: dashboard.timezone,
            month: 'short',
          }).format(new Date(now))}
        </p>
        {currencies.map((currency) => {
          const current =
            dashboard.monthlyEarnings.find(
              (entry) =>
                entry.month === monthKey && entry.currency === currency,
            )?.amountMinorUnits ?? 0;
          const previous =
            dashboard.monthlyEarnings.find(
              (entry) =>
                entry.month === previousKey && entry.currency === currency,
            )?.amountMinorUnits ?? 0;
          const formatted = new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency,
            minimumFractionDigits: current % 100 === 0 ? 0 : 2,
            maximumFractionDigits: 2,
          }).format(current / 100);
          return (
            <div key={currency}>
              <p className="mt-2 text-xl font-semibold">{formatted}</p>
              <p className="mt-1 text-[11px] text-[#92929b]">
                {previous > 0
                  ? `${Math.round(((current - previous) / previous) * 100) >= 0 ? '+' : ''}${Math.round(((current - previous) / previous) * 100)}% vs last month`
                  : 'No prior-month earnings'}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
