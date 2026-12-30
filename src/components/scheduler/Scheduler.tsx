// ---------------------------------------------------------------------------
// Appointment scheduler — custom 4-step booking flow.
// Service → Date & time (custom calendar + live slots) → Details → Confirmed.
// All networking runs through schedulerApi (Apps Script backend + demo mode).
// ---------------------------------------------------------------------------

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, ArrowLeft, ArrowRight, Check, Download } from 'lucide-react';
import {
  createBooking,
  isSlotConflictError,
  loadSchedulerConfig,
  loadSlots,
  type BookingSummary,
  type SchedulerConfig,
  type SchedulerService,
  type SlotOption,
} from './schedulerApi';
import {
  formatInstantLabel,
  formatLongDate,
  formatMediumDate,
  getDayOfWeek,
  daysInMonth,
  isoFromParts,
  shiftMonth,
  monthOf,
  timezoneLabel,
  type MonthCursor,
} from './dateUtils';
import { MonthCalendar } from './MonthCalendar';
import { DetailsStep, type GuestDetails, type GuestFieldErrors } from './DetailsStep';
import { IS_DEMO_MODE } from './config';

export interface SchedulerProps {
  /** Service preselected before the scheduler mounts (e.g. from the lookbook). */
  initialServiceId?: string | null;
}

type Step = 1 | 2 | 3 | 4;
type SlotsStatus = 'idle' | 'loading' | 'ready' | 'empty' | 'error';

const STEP_LABELS: Record<Step, string> = {
  1: 'Service',
  2: 'Date & time',
  3: 'Details',
  4: 'Confirmed',
};

const SLOT_CONFLICT_COPY = 'That time was just booked. Please pick another slot.';

export function Scheduler({ initialServiceId = null }: SchedulerProps) {
  const [config, setConfig] = useState<SchedulerConfig | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);

  const [step, setStep] = useState<Step>(1);
  const [liveMessage, setLiveMessage] = useState('');

  const [serviceId, setServiceId] = useState<string | null>(null);
  const [serviceError, setServiceError] = useState<string | null>(null);

  const [month, setMonth] = useState<MonthCursor | null>(null);
  const [selectedDateISO, setSelectedDateISO] = useState<string | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<SlotOption | null>(null);

  const [slots, setSlots] = useState<SlotOption[]>([]);
  const [slotsStatus, setSlotsStatus] = useState<SlotsStatus>('idle');
  const [slotsError, setSlotsError] = useState<string | null>(null);

  const [guest, setGuest] = useState<GuestDetails>({
    fullName: '',
    email: '',
    phone: '',
    notes: '',
  });
  const [guestErrors, setGuestErrors] = useState<GuestFieldErrors>({});
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [summary, setSummary] = useState<BookingSummary | null>(null);

  const stepHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const firstRenderRef = useRef(true);
  const slotsRequestIdRef = useRef(0);
  const slotsAbortRef = useRef<AbortController | null>(null);
  const loadedSlotsKeyRef = useRef('');

  const selectedService = useMemo(
    () => config?.services.find((service) => service.id === serviceId) ?? null,
    [config, serviceId]
  );

  // ---------------------------------------------------------------------
  // Config
  // ---------------------------------------------------------------------
  useEffect(() => {
    let cancelled = false;
    setConfigError(null);
    loadSchedulerConfig()
      .then((loaded) => {
        if (cancelled) return;
        setConfig(loaded);
        setMonth(firstMonthWithSelectableDays(loaded));
        const preselected =
          (initialServiceId &&
            loaded.services.some((service) => service.id === initialServiceId) &&
            initialServiceId) ||
          (loaded.services.length === 1 ? loaded.services[0].id : null);
        setServiceId(preselected);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setConfigError(error instanceof Error ? error.message : String(error));
      });
    return () => {
      cancelled = true;
    };
  }, [initialServiceId]);

  // Focus the active step's heading whenever the step changes.
  useEffect(() => {
    if (firstRenderRef.current) {
      firstRenderRef.current = false;
      return;
    }
    stepHeadingRef.current?.focus();
  }, [step]);

  // ---------------------------------------------------------------------
  // Live slots — fetched per (service, date); never cached across bookings.
  // ---------------------------------------------------------------------
  const slotsKey = serviceId && selectedDateISO ? `${serviceId}|${selectedDateISO}` : null;
  useEffect(() => {
    if (step !== 2 || !slotsKey) return;
    if (loadedSlotsKeyRef.current === slotsKey && slotsStatus !== 'error') return;

    const [dateISO, requestedServiceId] = slotsKey.split('|');
    const requestId = ++slotsRequestIdRef.current;
    slotsAbortRef.current?.abort();
    const controller = new AbortController();
    slotsAbortRef.current = controller;

    setSlotsStatus('loading');
    setSlotsError(null);
    loadSlots(dateISO, requestedServiceId)
      .then((loadedSlots) => {
        if (slotsRequestIdRef.current !== requestId) return;
        loadedSlotsKeyRef.current = slotsKey;
        setSlots(loadedSlots);
        setSlotsStatus(loadedSlots.length > 0 ? 'ready' : 'empty');
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        if (slotsRequestIdRef.current !== requestId) return;
        loadedSlotsKeyRef.current = slotsKey;
        setSlots([]);
        setSlotsStatus('error');
        setSlotsError(
          error instanceof Error ? error.message : "We couldn't load times for this day."
        );
      });

    return () => {
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, slotsKey]);

  // ---------------------------------------------------------------------
  // Calendar selectability
  // ---------------------------------------------------------------------
  const isDateSelectable = useCallback(
    (dateISO: string) => {
      if (!config) return false;
      if (dateISO < config.today || dateISO > config.maxDate) return false;
      if (!config.openDays.includes(getDayOfWeek(dateISO))) return false;
      if (config.blockedDates.includes(dateISO)) return false;
      return true;
    },
    [config]
  );

  const describeDate = useCallback(
    (dateISO: string) => {
      if (!config) return 'unavailable';
      if (dateISO < config.today || dateISO > config.maxDate) return 'outside the booking window';
      if (config.blockedDates.includes(dateISO)) return 'closed';
      if (!config.openDays.includes(getDayOfWeek(dateISO))) return 'closed';
      return 'unavailable';
    },
    [config]
  );

  // ---------------------------------------------------------------------
  // Step transitions
  // ---------------------------------------------------------------------
  const goToStep = (next: Step) => {
    setStep(next);
    setLiveMessage(`Step ${next} of 4: ${STEP_LABELS[next]}.`);
  };

  const handleServiceContinue = () => {
    if (!selectedService) {
      setServiceError('Please choose a service to continue.');
      return;
    }
    setServiceError(null);
    goToStep(2);
  };

  const handleSelectDate = (dateISO: string) => {
    setSelectedDateISO(dateISO);
    setSelectedSlot(null);
    setSlots([]);
    setSlotsStatus('idle');
  };

  const handleSlotContinue = () => {
    if (!selectedSlot || !selectedDateISO) {
      setSlotsError('Please choose an open time to continue.');
      return;
    }
    goToStep(3);
  };

  const handleConfirmBooking = (details: GuestDetails) => {
    if (!selectedService || !selectedSlot || !selectedDateISO) return;
    setIsSubmitting(true);
    setBookingError(null);
    setGuestErrors({});

    createBooking({
      serviceId: selectedService.id,
      date: selectedDateISO,
      startIso: selectedSlot.startIso,
      name: details.fullName.trim(),
      email: details.email.trim(),
      phone: details.phone.trim(),
      notes: details.notes.trim(),
    })
      .then((created) => {
        setSummary(created);
        setStep(4);
        setLiveMessage("You're booked! Confirmation details are on screen.");
      })
      .catch((error: unknown) => {
        const message = error instanceof Error ? error.message : String(error);
        if (isSlotConflictError(message)) {
          // The slot vanished between selection and submit. Show the backend's
          // message verbatim, drop the slot, refresh availability, and return
          // to the slot picker with the guest's details kept.
          setGuest(details);
          setSelectedSlot(null);
          setSlotsError(message);
          setSlotsStatus('idle');
          setSlots([]);
          loadedSlotsKeyRef.current = '';
          goToStep(2);
        } else {
          setBookingError(message);
        }
      })
      .finally(() => {
        setIsSubmitting(false);
      });
  };

  const handleBookAnother = () => {
    setSummary(null);
    setServiceId(null);
    setSelectedDateISO(null);
    setSelectedSlot(null);
    setSlots([]);
    setSlotsStatus('idle');
    setGuest({ fullName: '', email: '', phone: '', notes: '' });
    setGuestErrors({});
    setBookingError(null);
    setMonth(config ? monthOf(config.today) : null);
    goToStep(1);
  };

  const shownSlot = selectedSlot;

  return (
    <div className="overflow-hidden rounded-[12px] border border-[#E4E4DF] bg-white">
      <header className="border-b border-[#E4E4DF] px-6 py-7 sm:px-8 lg:px-10">
        <h3
          ref={stepHeadingRef}
          tabIndex={-1}
          className="font-serif text-[clamp(1.65rem,2.6vw,2.15rem)] leading-[1.1] tracking-[-0.02em] text-[#17181B] outline-none"
        >
          Book an appointment
        </h3>
        <p className="mt-2 text-[14px] leading-[1.55] text-[#696E76]">
          {config
            ? `with ${config.businessName} · Times shown in ${timezoneLabel(config.timezone)}`
            : 'Loading booking options…'}
        </p>
      </header>

      {configError ? (
        <div className="px-6 py-12 text-center sm:px-8">
          <AlertCircle aria-hidden="true" className="mx-auto mb-3 h-6 w-6 text-[#B91C1C]" />
          <p className="text-[15px] leading-[1.55] text-[#4A4D52]">{configError}</p>
          <button
            type="button"
            onClick={() => {
              // Re-run the config fetch through a state nudge.
              setConfigError(null);
              setConfig(null);
              window.location.reload();
            }}
            className="mt-5 inline-flex min-h-[48px] items-center justify-center rounded-[10px] border border-[#D7D7D0] px-6 py-3 text-[14px] font-medium text-[#17181B] hover:border-[#17181B] active:scale-[0.97] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F3A33]"
          >
            Try again
          </button>
        </div>
      ) : !config ? (
        <ConfigSkeleton />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="min-w-0 p-6 sm:p-8 lg:col-span-8 lg:border-r lg:border-[#E4E4DF] lg:p-10">
            {IS_DEMO_MODE && step < 4 && (
              <p className="mb-5 rounded-[8px] border border-[#E4E4DF] bg-[#FAF9F7] px-4 py-2.5 text-[13px] leading-[1.5] text-[#4A4D52]">
                Demo mode — sample availability. No real bookings are saved yet.
              </p>
            )}

            <ol aria-label="Booking steps" className="mb-7 flex items-center gap-5 overflow-x-auto pb-1">
              {(['1', '2', '3', '4'] as const).map((entry, index) => {
                const stepNumber = (index + 1) as Step;
                const isCurrent = stepNumber === step;
                const isPast = stepNumber < step;
                return (
                  <li key={entry} className="flex items-center gap-5">
                    <span
                      aria-current={isCurrent ? 'step' : undefined}
                      className={[
                        'flex items-center gap-2 whitespace-nowrap text-[14px] font-medium',
                        isCurrent
                          ? 'text-[#17181B]'
                          : isPast
                            ? 'text-[#1F3A33]'
                            : 'text-[#8B9098]',
                      ].join(' ')}
                    >
                      <span
                        aria-hidden="true"
                        className={[
                          'grid size-6 place-items-center rounded-full border text-[12px] tabular-nums',
                          isCurrent
                            ? 'border-[#1F3A33] bg-[#1F3A33] text-white'
                            : isPast
                              ? 'border-[#1F3A33] text-[#1F3A33]'
                              : 'border-[#D7D7D0] text-[#8B9098]',
                        ].join(' ')}
                      >
                        {entry}
                      </span>
                      {STEP_LABELS[stepNumber]}
                    </span>
                    {index < 3 && (
                      <span aria-hidden="true" className="h-px w-6 shrink-0 bg-[#E4E4DF]" />
                    )}
                  </li>
                );
              })}
            </ol>

            {step === 1 && (
              <fieldset>
                <legend className="text-[17px] font-semibold text-[#17181B]">
                  Choose a service
                </legend>
                {serviceError && (
                  <p role="alert" className="mt-3 text-[14px] font-medium text-[#B91C1C]">
                    {serviceError}
                  </p>
                )}
                <div className="mt-4 space-y-3">
                  {config.services.map((service) => {
                    const checked = service.id === serviceId;
                    return (
                      <label
                        key={service.id}
                        className={[
                          'flex cursor-pointer items-start gap-3 rounded-[12px] border p-4 transition-colors',
                          checked
                            ? 'border-[#1F3A33] bg-[#EEF3F1]'
                            : 'border-[#E4E4DF] hover:border-[#8B9098]',
                          'has-focus-visible:border-[#1F3A33]',
                        ].join(' ')}
                      >
                        <input
                          type="radio"
                          name="sched-service"
                          value={service.id}
                          checked={checked}
                          onChange={() => {
                            setServiceId(service.id);
                            setServiceError(null);
                          }}
                          className="mt-1 size-4 shrink-0 accent-[#1F3A33]"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                            <span className="break-words font-serif text-[18px] text-[#17181B]">
                              {service.name}
                            </span>
                            {service.priceLabel ? (
                              <span className="rounded-full bg-[#EEF3F1] px-2.5 py-0.5 text-[13px] font-semibold tabular-nums text-[#1F3A33]">
                                {service.priceLabel}
                              </span>
                            ) : null}
                          </span>
                          <span className="mt-1 block text-[14px] leading-[1.5] text-[#696E76]">
                            {formatDuration(service.durationMinutes)}
                            {service.description ? ` · ${service.description}` : ''}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
                <div className="mt-7 flex justify-end">
                  <button
                    type="button"
                    onClick={handleServiceContinue}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[10px] bg-[#1F3A33] px-6 py-3 text-[14px] font-medium text-white transition-colors hover:bg-[#162B25] active:scale-[0.97] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F3A33]"
                  >
                    <span>Choose date &amp; time</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </fieldset>
            )}

            {step === 2 && month && (
              <div>
                <div className="grid grid-cols-1 gap-7 md:grid-cols-2">
                  <MonthCalendar
                    todayISO={config.today}
                    maxDateISO={config.maxDate}
                    selectedDateISO={selectedDateISO}
                    onSelectDate={setSelectedDateISO}
                    month={month}
                    onMonthChange={setMonth}
                    isDateSelectable={isDateSelectable}
                    describeDate={describeDate}
                  />
                  <SlotList
                    slots={slots}
                    slotsStatus={slotsStatus}
                    slotsError={slotsError}
                    selectedSlot={shownSlot}
                    onSelectSlot={(slot) => {
                      setSelectedSlot(slot);
                      setSlotsError(null);
                    }}
                    onRetry={() => {
                      if (slotsKey) {
                        loadedSlotsKeyRef.current = '';
                        setSlotsStatus('idle');
                      }
                    }}
                  />
                </div>
                <div className="mt-8 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => goToStep(1)}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[10px] border border-[#D7D7D0] px-5 py-3 text-[14px] font-medium text-[#17181B] hover:border-[#17181B] active:scale-[0.97] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F3A33]"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    <span>Back</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSlotContinue}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[10px] bg-[#1F3A33] px-6 py-3 text-[14px] font-medium text-white transition-colors hover:bg-[#162B25] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F3A33]"
                  >
                    <span>Your details</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}

            {step === 3 && selectedService && selectedSlot && selectedDateISO && (
              <DetailsStep
                serviceName={selectedService.name}
                dateISO={selectedDateISO}
                startTimeLabel={selectedSlot.label}
                endTimeLabel={formatInstantLabel(selectedSlot.endIso, config.timezone)}
                timezone={config.timezone}
                guest={guest}
                errors={guestErrors}
                isSubmitting={isSubmitting}
                bookingError={bookingError}
                onBack={() => {
                  setBookingError(null);
                  goToStep(2);
                }}
                onSubmit={handleConfirmBooking}
              />
            )}

            {step === 4 && summary && (
              <ConfirmationStep
                summary={summary}
                guestEmail={guest.email.trim()}
                isDemo={IS_DEMO_MODE}
                onBookAnother={handleBookAnother}
              />
            )}
          </div>

          <aside
            aria-label="Appointment summary"
            className="border-t border-[#E4E4DF] bg-[#FAF9F7] p-6 sm:p-8 lg:col-span-4 lg:border-t-0 lg:p-10"
          >
            <SummaryRail
              service={selectedService}
              dateISO={selectedDateISO}
              slot={shownSlot}
              timezone={config.timezone}
            />
          </aside>
        </div>
      )}

      <p aria-live="polite" className="sr-only">
        {liveMessage}
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Step 2 — slots panel
// ---------------------------------------------------------------------------

function SlotList({
  slots,
  slotsStatus,
  slotsError,
  selectedSlot,
  onSelectSlot,
  onRetry,
}: {
  slots: SlotOption[];
  slotsStatus: SlotsStatus;
  slotsError: string | null;
  selectedSlot: SlotOption | null;
  onSelectSlot: (slot: SlotOption) => void;
  onRetry: () => void;
}) {
  return (
    <div>
      <h4 className="pb-2 font-serif text-[20px] leading-none text-[#17181B]">Open times</h4>
      {slotsStatus === 'loading' && (
        <div aria-busy="true" className="mt-3 flex flex-wrap gap-2" aria-label="Loading times">
          {Array.from({ length: 6 }).map((_, index) => (
            <div
              key={index}
              className="h-11 w-[96px] animate-pulse rounded-[10px] bg-[#EFEFE9] motion-reduce:animate-none"
            />
          ))}
        </div>
      )}
      {slotsStatus === 'error' && (
        <div className="mt-3">
          <p role="alert" className="text-[14px] leading-[1.5] text-[#B91C1C]">
            {slotsError}
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-3 inline-flex min-h-[44px] items-center rounded-[10px] border border-[#D7D7D0] px-4 text-[14px] font-medium text-[#17181B] hover:border-[#17181B] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F3A33]"
          >
            Try again
          </button>
        </div>
      )}
      {slotsStatus === 'empty' && (
        <p className="mt-3 text-[14px] leading-[1.5] text-[#696E76]">
          No open times on this day. Try another date.
        </p>
      )}
      {slotsStatus === 'ready' && (
        <div className="mt-3 flex flex-wrap gap-2">
          {slots.map((slot) => {
            const isSelected = selectedSlot?.startIso === slot.startIso;
            return (
              <button
                key={slot.startIso}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelectSlot(slot)}
                className={[
                  'inline-flex min-h-[44px] items-center justify-center rounded-[10px] border px-4 text-[14px] font-medium tabular-nums transition-colors',
                  isSelected
                    ? 'border-[#1F3A33] bg-[#1F3A33] text-white'
                    : 'border-[#E4E4DF] text-[#17181B] hover:border-[#17181B]',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F3A33]',
                ].join(' ')}
              >
                {slot.label}
              </button>
            );
          })}
        </div>
      )}
      {slotsStatus === 'idle' && (
        <p className="mt-3 text-[14px] leading-[1.5] text-[#696E76]">
          Pick a date to see open times.
        </p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Step 4 — confirmation
// ---------------------------------------------------------------------------

function ConfirmationStep({
  summary,
  guestEmail,
  isDemo,
  onBookAnother,
}: {
  summary: BookingSummary;
  guestEmail: string;
  isDemo: boolean;
  onBookAnother: () => void;
}) {
  const summaryRows: Array<[string, React.ReactNode]> = [
    [
      'Service',
      <>
        {summary.serviceName}
        {summary.priceLabel ? (
          <span className="text-[#696E76]"> ({summary.priceLabel})</span>
        ) : null}
      </>,
    ],
    ['Date', formatLongDate(summary.date)],
    [
      'Time',
      `${summary.startTimeLabel} – ${summary.endTimeLabel} · ${timezoneLabel(summary.timezone)}`,
    ],
    ['Location', summary.location || 'To be confirmed'],
    ['Booking reference', <span className="font-mono">{summary.bookingId}</span>],
    ['Business', summary.businessName],
  ];

  const handleDownload = () => {
    const ics = buildCalendarFile(summary);
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `appointment-${summary.bookingId}.ics`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  return (
    <div aria-live="polite" className="animate-editorial-fade">
      <div className="mb-6 grid h-12 w-12 place-items-center rounded-full bg-[#EEF3F1] text-[#1F3A33]">
        <Check className="h-6 w-6" aria-hidden="true" />
      </div>
      <h4 tabIndex={-1} className="font-serif text-[30px] leading-[1.1] text-[#17181B] outline-none">
        You're booked!
      </h4>
      <p className="mt-2 text-[15px] leading-[1.55] text-[#4A4D52]">
        {isDemo
          ? 'Demo booking — no calendar event was created.'
          : `A confirmation email is on its way to ${guestEmail}.`}
      </p>

      <dl className="mt-7 divide-y divide-[#E4E4DF] border-y border-[#E4E4DF] text-[15px]">
        {summaryRows.map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between gap-4 py-4">
            <dt className="shrink-0 text-[#696E76]">{label}</dt>
            <dd className="min-w-0 overflow-wrap-anywhere text-right font-medium text-[#17181B]">
              {value}
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-7 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={handleDownload}
          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[10px] bg-[#1F3A33] px-6 py-3 text-[14px] font-medium text-white hover:bg-[#162B25] active:scale-[0.97] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F3A33]"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          <span>Add to calendar (.ics)</span>
        </button>
        <button
          type="button"
          onClick={onBookAnother}
          className="inline-flex min-h-[48px] items-center justify-center rounded-[10px] border border-[#D7D7D0] px-6 py-3 text-[14px] font-medium text-[#17181B] hover:border-[#17181B] active:scale-[0.97] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F3A33]"
        >
          Book another appointment
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Right rail — the running appointment summary
// ---------------------------------------------------------------------------

function SummaryRail({
  service,
  dateISO,
  slot,
  timezone,
}: {
  service: SchedulerService | null;
  dateISO: string | null;
  slot: SlotOption | null;
  timezone: string;
}) {
  return (
    <div className="flex h-full flex-col justify-between gap-8">
      <div>
        <h4 className="text-[15px] font-semibold text-[#17181B]">Your appointment</h4>
        <dl className="mt-4 space-y-3 border-t border-[#E4E4DF] pt-4 text-[14px]">
          <RailRow label="Service" value={service ? service.name : '—'} />
          <RailRow
            label="Date"
            value={dateISO ? formatMediumDate(dateISO) : 'Not selected'}
          />
          <RailRow
            label="Time"
            value={
              slot ? `${slot.label} – ${formatInstantLabel(slot.endIso, timezone)}` : 'Not selected'
            }
          />
          {service?.priceLabel ? <RailRow label="Price" value={service.priceLabel} /> : null}
        </dl>
      </div>
      <p className="border-t border-[#E4E4DF] pt-4 text-[13px] leading-[1.55] text-[#696E76]">
        You'll get a confirmation email, and the salon holds your time the moment you book.
      </p>
    </div>
  );
}

function RailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-[#696E76]">{label}</dt>
      <dd className="min-w-0 break-words text-right font-medium text-[#17181B]">{value}</dd>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Config loading skeleton
// ---------------------------------------------------------------------------

function ConfigSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading booking options" className="p-6 sm:p-8">
      <div className="h-5 w-40 animate-pulse rounded bg-[#EFEFE9] motion-reduce:animate-none" />
      <div className="mt-3 h-4 w-64 max-w-full animate-pulse rounded bg-[#EFEFE9] motion-reduce:animate-none" />
      <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-[76px] animate-pulse rounded-[12px] bg-[#EFEFE9] motion-reduce:animate-none"
          />
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

function firstMonthWithSelectableDays(config: SchedulerConfig): MonthCursor {
  let cursor = monthOf(config.today);
  for (let attempt = 0; attempt < 12; attempt += 1) {
    if (monthHasSelectableDay(config, cursor)) return cursor;
    cursor = shiftMonth(cursor, 1);
  }
  return cursor;
}

function monthHasSelectableDay(config: SchedulerConfig, cursor: MonthCursor): boolean {
  const total = daysInMonth(cursor);
  for (let day = 1; day <= total; day += 1) {
    const dateISO = isoFromParts(cursor, day);
    if (dateISO < config.today) continue;
    if (dateISO > config.maxDate) return false;
    if (!config.openDays.includes(getDayOfWeek(dateISO))) continue;
    if (config.blockedDates.includes(dateISO)) continue;
    return true;
  }
  return false;
}

function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} hr` : `${hours} hr ${rest} min`;
}

// ---------------------------------------------------------------------------
// Client-side .ics generation from the confirmed booking summary.
// ---------------------------------------------------------------------------

function buildCalendarFile(summary: BookingSummary): string {
  const toIcsUtc = (iso: string) =>
    new Date(iso)
      .toISOString()
      .replace(/\.\d{3}Z$/, 'Z')
      .replace(/[-:]/g, '');
  const escape = (text: string) =>
    text
      .replace(/\\/g, '\\\\')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,')
      .replace(/\r?\n/g, '\\n');

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//' + summary.businessName + '//Appointments//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    'UID:' + summary.bookingId + '@one-sixteen-hair-salon',
    'DTSTAMP:' + toIcsUtc(new Date().toISOString()),
    'DTSTART:' + toIcsUtc(summary.startIso),
    'DTEND:' + toIcsUtc(summary.endIso),
    'SUMMARY:' + escape(summary.serviceName + ' - ' + summary.businessName),
    'LOCATION:' + escape(summary.location),
    'STATUS:CONFIRMED',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lines.join('\r\n') + '\r\n';
}