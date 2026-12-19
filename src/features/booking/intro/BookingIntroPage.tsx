import { ArrowRight, CalendarDays, Check, Handshake } from 'lucide-react';
import type { BookingSetupStatus } from '@/features/booking/api';

type BookingIntroPageProps = {
  status: BookingSetupStatus;
  onSetup: () => void;
};

export function BookingHeroIllustration() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative hidden min-h-[310px] w-[43%] shrink-0 items-center justify-center overflow-hidden lg:flex"
    >
      <div className="absolute h-[250px] w-[250px] rounded-full border border-white/10" />
      <div className="absolute h-[340px] w-[340px] rounded-full border border-white/10" />
      <div className="absolute h-[430px] w-[430px] rounded-full border border-white/10" />
      <div className="relative w-[265px] rotate-[3deg] rounded-2xl bg-white p-4 text-[#181818] shadow-2xl">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#f5f5f5] text-xs font-semibold">
            P
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">Priya Sharma</p>
            <p className="whitespace-nowrap text-[10px] text-[#898989]">
              Video · 30 min · Thu 4:00 PM
            </p>
          </div>
          <span className="text-xs font-semibold">₹1,500</span>
        </div>
        <div className="mt-3 flex gap-2 text-center text-xs font-semibold">
          <span className="flex-1 rounded-lg border border-[#e8e8e8] py-2">
            Decline
          </span>
          <span className="flex-1 rounded-lg bg-[#161619] py-2 text-white">
            Accept
          </span>
        </div>
      </div>
      <div className="absolute bottom-12 right-4 flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[#262626] shadow-xl">
        <Handshake size={13} />
        Nike wants a collab call
      </div>
    </div>
  );
}

export function BookingIntroHero({
  onSetup,
}: Pick<BookingIntroPageProps, 'onSetup'>) {
  return (
    <section className="relative overflow-hidden rounded-[24px] bg-[#1d1d1f] text-white">
      <div className="flex min-h-[404px] items-center justify-between">
        <div className="relative z-10 max-w-[650px] px-6 py-10 sm:px-10 sm:py-12 lg:px-12">
          <p className="text-xs font-semibold tracking-[0.16em] text-white/60">
            BOOKINGS · 1:1 CALLS
          </p>
          <h2 className="mt-5 text-[32px] leading-[1.12] font-semibold tracking-[-0.04em] sm:text-[40px]">
            Get paid for your time,
            <br className="hidden sm:block" /> and let brands come to you
          </h2>
          <p className="mt-5 max-w-[510px] text-sm leading-6 text-white/65 sm:text-[15px]">
            Fans book paid video or voice calls with you. Brands book calls to
            talk collabs. You set the hours and prices — and approve every
            request.
          </p>
          <button
            type="button"
            onClick={onSetup}
            className="mt-7 inline-flex min-h-11 items-center gap-3 rounded-lg bg-white px-5 text-sm font-semibold text-[#191919] transition-colors hover:bg-[#ededed]"
          >
            Set up bookings <ArrowRight size={16} aria-hidden="true" />
          </button>
          <p className="mt-4 text-xs leading-5 text-white/50">
            Takes about 3 minutes. Nothing goes live until you share your link.
          </p>
        </div>
        <BookingHeroIllustration />
      </div>
    </section>
  );
}

export function BookingSetupChecklist({
  status,
  onSetup,
}: BookingIntroPageProps) {
  const hoursAndPricesComplete =
    status.availabilityConfigured && status.pricingConfigured;
  const steps = [
    {
      title: 'Set your hours & prices',
      description:
        'Pick when people can book you and what each call costs — all on one page.',
      complete: hoursAndPricesComplete,
    },
    {
      title: 'Let AI take brand calls',
      description:
        'Your AI agent talks in your voice, finds out budget and timeline, and sends you a summary.',
      complete: status.aiBrandCallsEnabled,
    },
  ];

  return (
    <section
      aria-labelledby="booking-setup-heading"
      className="mt-5 overflow-hidden rounded-2xl border border-[#e9e9e9] bg-white"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ededed] px-6 py-4 sm:px-7">
        <h2
          id="booking-setup-heading"
          className="text-xs font-semibold tracking-[0.12em] text-[#777]"
        >
          GET STARTED · 2 STEPS + 2 s OPTIONAL
        </h2>
        <div className="flex items-center gap-3">
          <div aria-hidden="true" className="flex gap-1.5">
            {steps.map((step) => (
              <span
                key={step.title}
                className={`h-1.5 w-8 rounded-full ${step.complete ? 'bg-[#202020]' : 'bg-[#e9e9e9]'}`}
              />
            ))}
          </div>
          <span className="text-xs font-medium text-[#858585]">
            {status.checklist.completed} of {status.checklist.total} done
          </span>
        </div>
      </div>
      <div className="grid md:grid-cols-2">
        {steps.map((step, index) => {
          return (
            <div
              key={step.title}
              className={`p-6 sm:p-7 ${index === 0 ? 'border-b border-[#ededed] md:border-r md:border-b-0' : ''}`}
            >
              <div className="mb-3 flex h-6 w-6 items-center justify-center rounded-md bg-[#f5f5f5] text-xs font-semibold text-[#343434]">
                {step.complete ? (
                  <Check size={14} aria-hidden="true" />
                ) : (
                  index + 1
                )}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-semibold text-[#222]">
                    {step.title}
                  </h3>
                  {index === 1 && (
                    <span className="rounded-full bg-[#f4f4f4] px-2 py-0.5 text-[11px] font-medium text-[#888]">
                      Optional
                    </span>
                  )}
                </div>
                <p className="mt-2 text-sm leading-6 text-[#858585]">
                  {step.description}
                </p>
                {index === 0 && (
                  <button
                    type="button"
                    onClick={onSetup}
                    className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#161619] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#333]"
                  >
                    <CalendarDays size={15} aria-hidden="true" /> Set hours
                    &amp; prices
                  </button>
                )}
                <span className="sr-only">
                  {step.complete ? 'Completed' : 'Not completed'}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function BookingIntroPage({ status, onSetup }: BookingIntroPageProps) {
  return (
    <div>
      <header className="mb-4">
        <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.03em] text-[#1d1d1d]">
          Bookings
        </h1>
        <p className="mt-2 text-sm text-[#858585]">
          Get booked for 1:1 calls by fans and brands.
        </p>
      </header>
      <BookingIntroHero onSetup={onSetup} />
      <BookingSetupChecklist status={status} onSetup={onSetup} />
    </div>
  );
}
