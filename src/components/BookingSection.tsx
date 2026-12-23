import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  Download,
  Trash2,
} from 'lucide-react';
import { SALON_INFO, SALON_SERVICES, STYLISTS } from '../data/salonData';
import {
  buildCalendarICS,
  calculateBookingTotals,
  formatDateISO,
  formatDuration,
  generateConfirmationCode,
  getAvailableTimeSlots,
  getBookableDays,
  validateGuestDetails,
  type BookedAppointment,
  type GuestDetails,
  type ValidationErrors,
} from '../utils/bookingLogic';
import { RevealOnScroll } from './RevealOnScroll';

interface BookingSectionProps {
  selectedServiceIds: string[];
  onToggleService: (serviceId: string) => void;
  onResetSelectedServices: () => void;
  savedBookings: BookedAppointment[];
  onSaveBooking: (appointment: BookedAppointment) => void;
  onCancelBooking: (bookingId: string) => void;
}

type BookingStep = 1 | 2 | 3;

export function BookingSection({
  selectedServiceIds,
  onToggleService,
  onResetSelectedServices,
  savedBookings,
  onSaveBooking,
  onCancelBooking,
}: BookingSectionProps) {
  const [step, setStep] = useState<BookingStep>(1);
  const [stylistId, setStylistId] = useState<string>('any');
  const [selectedDateISO, setSelectedDateISO] = useState<string>('');
  const [selectedSlotMinutes, setSelectedSlotMinutes] = useState<number | null>(null);
  const [selectedSlotLabel, setSelectedSlotLabel] = useState<string>('');
  const [guest, setGuest] = useState<GuestDetails>({
    fullName: '',
    email: '',
    phone: '',
    notes: '',
  });
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [shakeTrigger, setShakeTrigger] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmedAppointment, setConfirmedAppointment] =
    useState<BookedAppointment | null>(null);
  const [pendingCancelId, setPendingCancelId] = useState<string | null>(null);

  const { totalPrice, totalDurationMinutes, selectedServices } = useMemo(
    () => calculateBookingTotals(selectedServiceIds),
    [selectedServiceIds]
  );

  const selectedStylist = useMemo(
    () => STYLISTS.find((s) => s.id === stylistId) ?? STYLISTS[0],
    [stylistId]
  );

  const bookableDays = useMemo(() => getBookableDays(stylistId, 14), [stylistId]);

  // Keep selectedDateISO pointing to a valid open day for the chosen stylist
  useEffect(() => {
    const currentDayStillValid = bookableDays.some(
      (d) => d.dateISO === selectedDateISO && d.isAvailable
    );
    if (!currentDayStillValid) {
      const firstOpen = bookableDays.find((d) => d.isAvailable);
      setSelectedDateISO(firstOpen ? firstOpen.dateISO : '');
      setSelectedSlotMinutes(null);
      setSelectedSlotLabel('');
    }
  }, [bookableDays, selectedDateISO]);

  const availableSlots = useMemo(() => {
    if (!selectedDateISO) return [];
    return getAvailableTimeSlots({
      dateISO: selectedDateISO,
      stylistId,
      totalDurationMinutes: totalDurationMinutes || 60,
      existingBookings: savedBookings,
    });
  }, [selectedDateISO, stylistId, totalDurationMinutes, savedBookings]);

  // Clear time slot if it is no longer available after changing services or stylist
  useEffect(() => {
    if (selectedSlotMinutes === null) return;
    const stillOpen = availableSlots.some(
      (slot) => slot.startMinutes === selectedSlotMinutes && slot.available
    );
    if (!stillOpen) {
      setSelectedSlotMinutes(null);
      setSelectedSlotLabel('');
    }
  }, [availableSlots, selectedSlotMinutes]);

  const triggerShake = () => {
    setShakeTrigger((prev) => prev + 1);
  };

  const handleContinueFromStep1 = () => {
    if (selectedServiceIds.length === 0) {
      setErrors({ services: 'Please select at least one service to continue.' });
      triggerShake();
      return;
    }
    setErrors({});
    setStep(2);
  };

  const handleContinueFromStep2 = () => {
    if (!selectedDateISO || selectedSlotMinutes === null || !selectedSlotLabel) {
      setErrors({ dateTime: 'Please choose an open date and time slot.' });
      triggerShake();
      return;
    }
    setErrors({});
    setStep(3);
  };

  const handleSubmitBooking = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validation = validateGuestDetails(
      guest,
      selectedServiceIds,
      selectedDateISO,
      selectedSlotLabel
    );

    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      triggerShake();
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    const createdAtISO = new Date().toISOString();
    const confirmationCode = generateConfirmationCode(
      `${selectedDateISO}|${selectedSlotLabel}|${guest.email}|${savedBookings.length}`
    );

    const appointment: BookedAppointment = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      confirmationCode,
      serviceIds: selectedServices.map((s) => s.id),
      serviceNames: selectedServices.map((s) => s.name),
      stylistId: selectedStylist.id,
      stylistName: selectedStylist.name,
      dateISO: selectedDateISO,
      timeSlot: selectedSlotLabel,
      startMinutes: selectedSlotMinutes ?? 600,
      totalDurationMinutes,
      totalPrice,
      guest: {
        fullName: guest.fullName.trim(),
        email: guest.email.trim(),
        phone: guest.phone.trim(),
        notes: guest.notes.trim(),
      },
      createdAtISO,
    };

    window.setTimeout(() => {
      onSaveBooking(appointment);
      setConfirmedAppointment(appointment);
      setIsSubmitting(false);
    }, 240);
  };

  const handleDownloadICS = (appointment: BookedAppointment) => {
    const icsContent = buildCalendarICS(appointment);
    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `one-sixteen-hair-salon-${appointment.confirmationCode.toLowerCase()}.ics`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  const handleBookAnother = () => {
    setConfirmedAppointment(null);
    onResetSelectedServices();
    setSelectedSlotMinutes(null);
    setSelectedSlotLabel('');
    setGuest({ fullName: '', email: '', phone: '', notes: '' });
    setErrors({});
    setStep(1);
  };

  const visibleSavedBookings = useMemo(
    () =>
      confirmedAppointment
        ? savedBookings.filter((b) => b.id !== confirmedAppointment.id)
        : savedBookings,
    [savedBookings, confirmedAppointment]
  );

  return (
    <section
      id="booking"
      aria-labelledby="booking-heading"
      className="scroll-mt-[72px] py-20 sm:py-24 lg:py-32 bg-[#EFEFE9] text-[#141517] border-t border-[#E4E4DF]"
    >
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8">
        <RevealOnScroll>
          <div className="max-w-[640px] pb-10">
            <p className="text-[13px] font-medium text-[#696E76] mb-3">
              Online Reservations · Instant Confirmation
            </p>
            <h2
              id="booking-heading"
              className="font-serif text-[clamp(2.1rem,3.6vw,3.15rem)] leading-[1.08] tracking-[-0.02em] text-[#141517]"
              style={{ textWrap: 'balance' }}
            >
              Reserve your chair in downtown Garrett.
            </h2>
            <p className="mt-3 text-[16px] leading-[1.55] text-[#4A4D52]">
              No deposit required to hold your time. Complimentary rescheduling up to 24 hours
              before your visit.
            </p>
          </div>
        </RevealOnScroll>

        {/* Saved Upcoming Reservations (persisted in localStorage) */}
        {visibleSavedBookings.length > 0 && (
          <RevealOnScroll className="mb-8">
            <div
              data-testid="saved-bookings-panel"
              className="bg-white border border-[#E4E4DF] rounded-[12px] p-6 sm:p-7"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#E4E4DF]">
                <h3 className="text-[15px] font-semibold text-[#141517]">
                  Your Upcoming{' '}
                  {visibleSavedBookings.length === 1 ? 'Reservation' : 'Reservations'} (
                  <span className="tabular-nums">{visibleSavedBookings.length}</span>)
                </h3>
                <span className="text-[13px] text-[#696E76]">
                  Saved on this device
                </span>
              </div>

              <div className="divide-y divide-[#E4E4DF]">
                {visibleSavedBookings.map((booking) => {
                  const isConfirmingCancel = pendingCancelId === booking.id;
                  return (
                    <div
                      key={booking.id}
                      className="py-4 first:pt-4 last:pb-0 flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] text-[#696E76]">
                          <span className="font-semibold text-[#1F3A33] tabular-nums">
                            {booking.confirmationCode}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {formatDateISO(booking.dateISO)} at {booking.timeSlot}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{booking.stylistName}</span>
                        </div>
                        <p className="mt-1 text-[16px] font-semibold text-[#141517]">
                          {booking.serviceNames.join(', ')}
                        </p>
                        <p className="mt-0.5 text-[14px] text-[#4A4D52] tabular-nums">
                          {booking.guest.fullName} · {formatDuration(booking.totalDurationMinutes)}{' '}
                          · ${booking.totalPrice}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleDownloadICS(booking)}
                          aria-label={`Download calendar invite for ${booking.confirmationCode}`}
                          className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-[10px] border border-[#D7D7D0] text-[13px] font-medium text-[#141517] hover:border-[#141517] active:scale-[0.97] transition-all cursor-pointer whitespace-nowrap"
                        >
                          <Download className="w-4 h-4 stroke-[1.75]" aria-hidden="true" />
                          <span>Add to Calendar</span>
                        </button>

                        {isConfirmingCancel ? (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                onCancelBooking(booking.id);
                                setPendingCancelId(null);
                                if (confirmedAppointment?.id === booking.id) {
                                  setConfirmedAppointment(null);
                                }
                              }}
                              className="inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-[10px] bg-[#B91C1C] text-white text-[13px] font-medium hover:bg-[#991B1B] active:scale-[0.97] transition-all cursor-pointer whitespace-nowrap"
                            >
                              Confirm Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingCancelId(null)}
                              className="inline-flex items-center justify-center min-h-[44px] px-3 py-2 rounded-[10px] border border-[#D7D7D0] text-[13px] font-medium text-[#4A4D52] hover:text-[#141517] cursor-pointer whitespace-nowrap"
                            >
                              Keep
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setPendingCancelId(booking.id)}
                            aria-label={`Cancel reservation ${booking.confirmationCode}`}
                            className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-[10px] text-[13px] font-medium text-[#B91C1C] hover:bg-[#FEF2F2] active:scale-[0.97] transition-all cursor-pointer whitespace-nowrap"
                          >
                            <Trash2 className="w-4 h-4 stroke-[1.75]" aria-hidden="true" />
                            <span>Cancel</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </RevealOnScroll>
        )}

        {/* Main Booking Surface (single elevation level, clean hairline dividers) */}
        <RevealOnScroll>
          <div className="bg-white border border-[#E4E4DF] rounded-[12px] overflow-hidden">
            {confirmedAppointment ? (
              /* Peak-End Confirmed Receipt State */
              <div
                data-testid="booking-confirmation"
                className="animate-editorial-fade p-7 sm:p-10 lg:p-12 max-w-[760px] mx-auto"
              >
                <div className="w-12 h-12 rounded-full bg-[#EEF3F1] text-[#1F3A33] flex items-center justify-center mb-6">
                  <Check className="w-6 h-6 stroke-[2]" aria-hidden="true" />
                </div>

                <p className="text-[13px] font-medium text-[#1F3A33] tabular-nums">
                  Confirmed · Reference {confirmedAppointment.confirmationCode}
                </p>
                <h3 className="mt-2 font-serif text-[32px] sm:text-[38px] leading-[1.1] tracking-[-0.02em] text-[#141517]">
                  We look forward to welcoming you, {confirmedAppointment.guest.fullName.split(' ')[0]}.
                </h3>
                <p className="mt-3 text-[15px] leading-[1.55] text-[#4A4D52]">
                  A confirmation note has been prepared for{' '}
                  <strong className="font-medium text-[#141517]">
                    {confirmedAppointment.guest.email}
                  </strong>
                  . Please arrive 5 minutes early for herbal tea before your consultation.
                </p>

                {/* Receipt Rule summary table */}
                <dl className="mt-8 border-t border-b border-[#E4E4DF] divide-y divide-[#E4E4DF] text-[15px]">
                  <div className="py-4 flex items-baseline justify-between gap-4">
                    <dt className="text-[#696E76]">Date &amp; Time</dt>
                    <dd className="font-medium text-[#141517] text-right tabular-nums">
                      {formatDateISO(confirmedAppointment.dateISO)} ·{' '}
                      {confirmedAppointment.timeSlot}
                    </dd>
                  </div>
                  <div className="py-4 flex items-baseline justify-between gap-4">
                    <dt className="text-[#696E76]">Specialist</dt>
                    <dd className="font-medium text-[#141517] text-right">
                      {confirmedAppointment.stylistName}
                    </dd>
                  </div>
                  <div className="py-4 flex items-baseline justify-between gap-4">
                    <dt className="text-[#696E76]">Services</dt>
                    <dd className="font-medium text-[#141517] text-right">
                      {confirmedAppointment.serviceNames.join(', ')}
                    </dd>
                  </div>
                  <div className="py-4 flex items-baseline justify-between gap-4">
                    <dt className="text-[#696E76]">Salon Address</dt>
                    <dd className="font-medium text-[#141517] text-right">
                      {SALON_INFO.address}
                    </dd>
                  </div>
                  <div className="py-4 flex items-baseline justify-between gap-4">
                    <dt className="font-semibold text-[#141517]">Estimated Total</dt>
                    <dd className="text-[18px] font-semibold text-[#141517] text-right tabular-nums">
                      ${confirmedAppointment.totalPrice} ·{' '}
                      <span className="text-[14px] font-normal text-[#696E76]">
                        {formatDuration(confirmedAppointment.totalDurationMinutes)}
                      </span>
                    </dd>
                  </div>
                </dl>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => handleDownloadICS(confirmedAppointment)}
                    className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-[10px] bg-[#1F3A33] text-white text-[14px] font-medium hover:bg-[#162B25] active:scale-[0.97] transition-all cursor-pointer whitespace-nowrap"
                  >
                    <Calendar className="w-4 h-4 stroke-[1.75]" aria-hidden="true" />
                    <span>Add to Calendar (.ics)</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleBookAnother}
                    className="inline-flex items-center justify-center min-h-[48px] px-6 py-3 rounded-[10px] border border-[#D7D7D0] text-[#141517] text-[14px] font-medium hover:border-[#141517] active:scale-[0.97] transition-all cursor-pointer whitespace-nowrap"
                  >
                    Book Another Appointment
                  </button>
                </div>
              </div>
            ) : (
              /* Active 3-Step Booking Workspace */
              <div className="grid grid-cols-1 lg:grid-cols-12">
                {/* Left 8 columns: Step progression & active step content */}
                <div className="lg:col-span-8 p-6 sm:p-8 lg:p-10 lg:border-r border-[#E4E4DF]">
                  {/* Clean step bar */}
                  <nav
                    aria-label="Booking steps"
                    className="flex items-center gap-6 pb-6 border-b border-[#E4E4DF] overflow-x-auto"
                  >
                    {[
                      { num: 1 as BookingStep, label: '01. Services' },
                      { num: 2 as BookingStep, label: '02. Date & Time' },
                      { num: 3 as BookingStep, label: '03. Details' },
                    ].map((item) => {
                      const isCurrent = step === item.num;
                      const isCompleted = step > item.num;
                      const isClickable = item.num < step;
                      return (
                        <button
                          key={item.num}
                          type="button"
                          disabled={!isClickable && !isCurrent}
                          onClick={() => isClickable && setStep(item.num)}
                          aria-current={isCurrent ? 'step' : undefined}
                          className={`min-h-[40px] py-1 text-[14px] font-medium whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                            isCurrent
                              ? 'text-[#141517] border-[#1F3A33] cursor-default'
                              : isCompleted
                                ? 'text-[#1F3A33] border-transparent hover:text-[#141517] cursor-pointer'
                                : 'text-[#8B9098] border-transparent cursor-not-allowed'
                          }`}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </nav>

                  {/* STEP 1: Service & Stylist Selection */}
                  {step === 1 && (
                    <div
                      key={`step1-${shakeTrigger}`}
                      className="pt-7 animate-editorial-fade"
                    >
                      <h3 className="text-[18px] font-semibold text-[#141517]">
                        Choose your services
                      </h3>
                      <p className="mt-1 text-[14px] text-[#696E76]">
                        Select one or combine multiple treatments in a single visit.
                      </p>

                      {errors.services && (
                        <div
                          role="alert"
                          className="animate-gentle-shake mt-4 flex items-center gap-2 text-[14px] font-medium text-[#B91C1C]"
                        >
                          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>{errors.services}</span>
                        </div>
                      )}

                      <div className="mt-5 divide-y divide-[#E4E4DF] border-t border-b border-[#E4E4DF]">
                        {SALON_SERVICES.map((service) => {
                          const isChecked = selectedServiceIds.includes(service.id);
                          return (
                            <button
                              key={service.id}
                              type="button"
                              role="checkbox"
                              aria-checked={isChecked}
                              onClick={() => {
                                onToggleService(service.id);
                                if (errors.services) setErrors({});
                              }}
                              className={`w-full min-h-[56px] py-3.5 px-3 -mx-0 text-left flex items-center justify-between gap-4 cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#1F3A33] ${
                                isChecked ? 'bg-[#EEF3F1]/70' : 'hover:bg-[#F7F7F5]'
                              }`}
                            >
                              <div className="flex items-center gap-3.5 min-w-0">
                                <span
                                  aria-hidden="true"
                                  className={`w-5 h-5 rounded-[6px] border flex items-center justify-center shrink-0 transition-colors ${
                                    isChecked
                                      ? 'bg-[#1F3A33] border-[#1F3A33] text-white'
                                      : 'border-[#C6C6BE] bg-white'
                                  }`}
                                >
                                  {isChecked && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                                </span>
                                <div className="min-w-0">
                                  <span className="block text-[15px] font-medium text-[#141517] truncate">
                                    {service.name}
                                  </span>
                                  <span className="block text-[13px] text-[#696E76] tabular-nums">
                                    {formatDuration(service.durationMinutes)} · {service.categoryLabel}
                                  </span>
                                </div>
                              </div>

                              <span className="text-[15px] font-semibold tabular-nums text-[#141517] shrink-0">
                                ${service.price}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {/* Specialist choice */}
                      <div className="mt-8">
                        <h3 className="text-[16px] font-semibold text-[#141517]">
                          Preferred specialist
                        </h3>
                        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {STYLISTS.map((stylist) => {
                            const isSelected = stylistId === stylist.id;
                            return (
                              <button
                                key={stylist.id}
                                type="button"
                                aria-pressed={isSelected}
                                onClick={() => setStylistId(stylist.id)}
                                className={`min-h-[68px] p-4 rounded-[10px] border text-left cursor-pointer transition-all duration-200 focus-visible:outline-2 focus-visible:outline-[#1F3A33] ${
                                  isSelected
                                    ? 'border-[#1F3A33] bg-[#EEF3F1]/60'
                                    : 'border-[#E4E4DF] bg-white hover:border-[#B8B8B0]'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[15px] font-semibold text-[#141517]">
                                    {stylist.name}
                                  </span>
                                  {isSelected && (
                                    <Check
                                      className="w-4 h-4 text-[#1F3A33] shrink-0 stroke-[2]"
                                      aria-hidden="true"
                                    />
                                  )}
                                </div>
                                <p className="mt-0.5 text-[13px] text-[#696E76]">{stylist.role}</p>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="mt-8 flex justify-end">
                        <button
                          type="button"
                          onClick={handleContinueFromStep1}
                          className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-[10px] bg-[#1F3A33] text-white text-[14px] font-medium hover:bg-[#162B25] active:scale-[0.97] transition-all cursor-pointer whitespace-nowrap"
                        >
                          <span>Choose Date &amp; Time</span>
                          <ArrowRight className="w-4 h-4 stroke-[1.75]" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* STEP 2: Date & Time Selection */}
                  {step === 2 && (
                    <div
                      key={`step2-${shakeTrigger}`}
                      className="pt-7 animate-editorial-fade"
                    >
                      <div className="flex items-baseline justify-between gap-4">
                        <div>
                          <h3 className="text-[18px] font-semibold text-[#141517]">
                            Select date and time
                          </h3>
                          <p className="mt-1 text-[14px] text-[#696E76]">
                            Showing live availability for {selectedStylist.name} (
                            {formatDuration(totalDurationMinutes || 60)}).
                          </p>
                        </div>
                      </div>

                      {errors.dateTime && (
                        <div
                          role="alert"
                          className="animate-gentle-shake mt-4 flex items-center gap-2 text-[14px] font-medium text-[#B91C1C]"
                        >
                          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>{errors.dateTime}</span>
                        </div>
                      )}

                      {/* 14-day studio calendar selector */}
                      <div className="mt-6">
                        <p className="text-[13px] font-medium text-[#696E76] mb-3">
                          Upcoming Dates · Closed Mondays
                        </p>
                        <div className="grid grid-cols-3 sm:grid-cols-7 gap-2">
                          {bookableDays.map((day) => {
                            const isSelected = day.dateISO === selectedDateISO;
                            return (
                              <button
                                key={day.dateISO}
                                type="button"
                                disabled={!day.isAvailable}
                                aria-pressed={isSelected}
                                aria-label={`${day.dayName}, ${day.monthShort} ${day.dayNumber}${
                                  day.closedReason ? `, ${day.closedReason}` : ''
                                }`}
                                onClick={() => {
                                  setSelectedDateISO(day.dateISO);
                                  setSelectedSlotMinutes(null);
                                  setSelectedSlotLabel('');
                                  if (errors.dateTime) setErrors({});
                                }}
                                className={`min-h-[68px] py-2.5 px-2 rounded-[10px] border text-center transition-all duration-150 focus-visible:outline-2 focus-visible:outline-[#1F3A33] ${
                                  !day.isAvailable
                                    ? 'border-[#ECECE8] bg-[#F7F7F5] text-[#A2A6AE] cursor-not-allowed'
                                    : isSelected
                                      ? 'border-[#1F3A33] bg-[#1F3A33] text-white cursor-pointer'
                                      : 'border-[#E4E4DF] bg-white text-[#141517] hover:border-[#141517] cursor-pointer'
                                }`}
                              >
                                <span
                                  className={`block text-[11px] font-medium ${
                                    isSelected ? 'text-white/80' : 'text-[#696E76]'
                                  }`}
                                >
                                  {day.dayName}
                                </span>
                                <span className="block text-[17px] font-semibold tabular-nums mt-0.5">
                                  {day.dayNumber}
                                </span>
                                <span
                                  className={`block text-[11px] mt-0.5 truncate ${
                                    isSelected ? 'text-white/80' : 'text-[#696E76]'
                                  }`}
                                >
                                  {day.isAvailable ? day.monthShort : 'Closed'}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Time slot grid */}
                      <div className="mt-8">
                        <p className="text-[13px] font-medium text-[#696E76] mb-3">
                          Available Times for {formatDateISO(selectedDateISO)}
                        </p>

                        {availableSlots.length === 0 ? (
                          <p className="py-6 text-[15px] text-[#696E76] border-t border-b border-[#E4E4DF]">
                            No sessions fit this duration on the selected date. Try another day or
                            specialist.
                          </p>
                        ) : (
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                            {availableSlots.map((slot) => {
                              const isSelected = selectedSlotMinutes === slot.startMinutes;
                              return (
                                <button
                                  key={slot.startMinutes}
                                  type="button"
                                  disabled={!slot.available}
                                  aria-pressed={isSelected}
                                  onClick={() => {
                                    setSelectedSlotMinutes(slot.startMinutes);
                                    setSelectedSlotLabel(slot.label);
                                    if (errors.dateTime) setErrors({});
                                  }}
                                  className={`min-h-[46px] px-3 py-2.5 rounded-[10px] border text-[14px] font-medium tabular-nums transition-all duration-150 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#1F3A33] ${
                                    !slot.available
                                      ? 'border-[#ECECE8] bg-[#F7F7F5] text-[#A2A6AE] line-through cursor-not-allowed'
                                      : isSelected
                                        ? 'border-[#1F3A33] bg-[#1F3A33] text-white cursor-pointer'
                                        : 'border-[#D7D7D0] bg-white text-[#141517] hover:border-[#141517] cursor-pointer active:scale-[0.97]'
                                  }`}
                                >
                                  {slot.label}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      <div className="mt-8 flex items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setErrors({});
                            setStep(1);
                          }}
                          className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 rounded-[10px] border border-[#D7D7D0] text-[#141517] text-[14px] font-medium hover:border-[#141517] active:scale-[0.97] transition-all cursor-pointer whitespace-nowrap"
                        >
                          <ArrowLeft className="w-4 h-4 stroke-[1.75]" aria-hidden="true" />
                          <span>Back</span>
                        </button>

                        <button
                          type="button"
                          onClick={handleContinueFromStep2}
                          className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-[10px] bg-[#1F3A33] text-white text-[14px] font-medium hover:bg-[#162B25] active:scale-[0.97] transition-all cursor-pointer whitespace-nowrap"
                        >
                          <span>Guest Details</span>
                          <ArrowRight className="w-4 h-4 stroke-[1.75]" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* STEP 3: Guest Details & Submit */}
                  {step === 3 && (
                    <form
                      noValidate
                      onSubmit={handleSubmitBooking}
                      className="pt-7 animate-editorial-fade"
                    >
                      <h3 className="text-[18px] font-semibold text-[#141517]">
                        Your contact details
                      </h3>
                      <p className="mt-1 text-[14px] text-[#696E76]">
                        We send an email confirmation and one SMS reminder 24 hours prior.
                      </p>

                      <div
                        key={`fields-${shakeTrigger}`}
                        className={`mt-6 space-y-5 ${
                          Object.keys(errors).length > 0 ? 'animate-gentle-shake' : ''
                        }`}
                      >
                        <div>
                          <label
                            htmlFor="booking-full-name"
                            className="block text-[14px] font-medium text-[#141517] mb-1.5"
                          >
                            Full Name
                          </label>
                          <input
                            id="booking-full-name"
                            name="fullName"
                            type="text"
                            autoComplete="name"
                            required
                            value={guest.fullName}
                            onChange={(e) => {
                              setGuest((g) => ({ ...g, fullName: e.target.value }));
                              if (errors.fullName) setErrors((err) => ({ ...err, fullName: undefined }));
                            }}
                            placeholder="Claire Bennett"
                            aria-invalid={Boolean(errors.fullName)}
                            aria-describedby={errors.fullName ? 'error-full-name' : undefined}
                            className={`w-full min-h-[48px] px-4 py-2.5 rounded-[10px] border bg-white text-[16px] text-[#141517] placeholder:text-[#9AA0A8] focus:outline-none focus:ring-2 focus:ring-[#1F3A33]/25 ${
                              errors.fullName
                                ? 'border-[#B91C1C] focus:border-[#B91C1C]'
                                : 'border-[#D7D7D0] focus:border-[#1F3A33]'
                            }`}
                          />
                          {errors.fullName && (
                            <p
                              id="error-full-name"
                              role="alert"
                              className="mt-1.5 flex items-center gap-1.5 text-[13px] font-medium text-[#B91C1C]"
                            >
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>{errors.fullName}</span>
                            </p>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                          <div>
                            <label
                              htmlFor="booking-email"
                              className="block text-[14px] font-medium text-[#141517] mb-1.5"
                            >
                              Email Address
                            </label>
                            <input
                              id="booking-email"
                              name="email"
                              type="email"
                              autoComplete="email"
                              required
                              value={guest.email}
                              onChange={(e) => {
                                setGuest((g) => ({ ...g, email: e.target.value }));
                                if (errors.email) setErrors((err) => ({ ...err, email: undefined }));
                              }}
                              placeholder="claire@example.com"
                              aria-invalid={Boolean(errors.email)}
                              aria-describedby={errors.email ? 'error-email' : undefined}
                              className={`w-full min-h-[48px] px-4 py-2.5 rounded-[10px] border bg-white text-[16px] text-[#141517] placeholder:text-[#9AA0A8] focus:outline-none focus:ring-2 focus:ring-[#1F3A33]/25 ${
                                errors.email
                                  ? 'border-[#B91C1C] focus:border-[#B91C1C]'
                                  : 'border-[#D7D7D0] focus:border-[#1F3A33]'
                              }`}
                            />
                            {errors.email && (
                              <p
                                id="error-email"
                                role="alert"
                                className="mt-1.5 flex items-center gap-1.5 text-[13px] font-medium text-[#B91C1C]"
                              >
                                <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>{errors.email}</span>
                              </p>
                            )}
                          </div>

                          <div>
                            <label
                              htmlFor="booking-phone"
                              className="block text-[14px] font-medium text-[#141517] mb-1.5"
                            >
                              Phone Number
                            </label>
                            <input
                              id="booking-phone"
                              name="phone"
                              type="tel"
                              autoComplete="tel"
                              required
                              value={guest.phone}
                              onChange={(e) => {
                                setGuest((g) => ({ ...g, phone: e.target.value }));
                                if (errors.phone) setErrors((err) => ({ ...err, phone: undefined }));
                              }}
                              placeholder="(260) 555-0192"
                              aria-invalid={Boolean(errors.phone)}
                              aria-describedby={errors.phone ? 'error-phone' : undefined}
                              className={`w-full min-h-[48px] px-4 py-2.5 rounded-[10px] border bg-white text-[16px] text-[#141517] placeholder:text-[#9AA0A8] focus:outline-none focus:ring-2 focus:ring-[#1F3A33]/25 ${
                                errors.phone
                                  ? 'border-[#B91C1C] focus:border-[#B91C1C]'
                                  : 'border-[#D7D7D0] focus:border-[#1F3A33]'
                              }`}
                            />
                            {errors.phone && (
                              <p
                                id="error-phone"
                                role="alert"
                                className="mt-1.5 flex items-center gap-1.5 text-[13px] font-medium text-[#B91C1C]"
                              >
                                <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>{errors.phone}</span>
                              </p>
                            )}
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor="booking-notes"
                            className="block text-[14px] font-medium text-[#141517] mb-1.5"
                          >
                            Hair Goals or Notes (Optional)
                          </label>
                          <textarea
                            id="booking-notes"
                            name="notes"
                            rows={3}
                            value={guest.notes}
                            onChange={(e) => setGuest((g) => ({ ...g, notes: e.target.value }))}
                            placeholder="Share texture details, recent color history, or inspiration."
                            className="w-full px-4 py-3 rounded-[10px] border border-[#D7D7D0] bg-white text-[16px] text-[#141517] placeholder:text-[#9AA0A8] focus:outline-none focus:border-[#1F3A33] focus:ring-2 focus:ring-[#1F3A33]/25"
                          />
                        </div>
                      </div>

                      <div className="mt-8 flex items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setErrors({});
                            setStep(2);
                          }}
                          className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 rounded-[10px] border border-[#D7D7D0] text-[#141517] text-[14px] font-medium hover:border-[#141517] active:scale-[0.97] transition-all cursor-pointer whitespace-nowrap"
                        >
                          <ArrowLeft className="w-4 h-4 stroke-[1.75]" aria-hidden="true" />
                          <span>Back</span>
                        </button>

                        <button
                          type="submit"
                          disabled={isSubmitting}
                          className="inline-flex items-center justify-center gap-2 min-h-[48px] px-7 py-3 rounded-[10px] bg-[#1F3A33] text-white text-[14px] font-semibold hover:bg-[#162B25] disabled:opacity-60 disabled:cursor-not-allowed active:scale-[0.97] transition-all cursor-pointer whitespace-nowrap"
                        >
                          <span>
                            {isSubmitting ? 'Confirming Reservation...' : 'Confirm Appointment'}
                          </span>
                        </button>
                      </div>
                    </form>
                  )}
                </div>

                {/* Right 4 columns: Contiguous Receipt Rule Appointment Summary */}
                <aside
                  aria-label="Appointment summary"
                  className="lg:col-span-4 p-6 sm:p-8 lg:p-10 bg-[#FAF9F7] border-t lg:border-t-0 border-[#E4E4DF] flex flex-col justify-between"
                >
                  <div>
                    <h3 className="text-[15px] font-semibold text-[#141517] pb-4 border-b border-[#E4E4DF]">
                      Appointment Summary
                    </h3>

                    <div className="py-5 border-b border-[#E4E4DF]">
                      {selectedServices.length === 0 ? (
                        <p className="text-[14px] text-[#696E76]">
                          No services chosen yet. Select one or more services to see duration and
                          pricing.
                        </p>
                      ) : (
                        <ul className="space-y-3" data-testid="summary-services-list">
                          {selectedServices.map((svc) => (
                            <li
                              key={svc.id}
                              className="flex items-baseline justify-between gap-4 text-[14px]"
                            >
                              <div className="min-w-0">
                                <span className="block font-medium text-[#141517]">
                                  {svc.name}
                                </span>
                                <span className="block text-[12px] text-[#696E76] tabular-nums">
                                  {formatDuration(svc.durationMinutes)}
                                </span>
                              </div>
                              <span className="font-semibold tabular-nums text-[#141517] shrink-0">
                                ${svc.price}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <dl className="py-5 border-b border-[#E4E4DF] space-y-3 text-[14px]">
                      <div className="flex items-baseline justify-between gap-4">
                        <dt className="text-[#696E76]">Specialist</dt>
                        <dd className="font-medium text-[#141517] text-right">
                          {selectedStylist.name}
                        </dd>
                      </div>
                      <div className="flex items-baseline justify-between gap-4">
                        <dt className="text-[#696E76]">Date</dt>
                        <dd className="font-medium text-[#141517] text-right tabular-nums">
                          {selectedDateISO ? formatDateISO(selectedDateISO) : 'Not selected'}
                        </dd>
                      </div>
                      <div className="flex items-baseline justify-between gap-4">
                        <dt className="text-[#696E76]">Time</dt>
                        <dd className="font-medium text-[#141517] text-right tabular-nums">
                          {selectedSlotLabel || 'Not selected'}
                        </dd>
                      </div>
                      <div className="flex items-baseline justify-between gap-4">
                        <dt className="text-[#696E76]">Duration</dt>
                        <dd className="font-medium text-[#141517] text-right tabular-nums">
                          {totalDurationMinutes > 0 ? formatDuration(totalDurationMinutes) : '—'}
                        </dd>
                      </div>
                    </dl>

                    <div className="pt-5 flex items-baseline justify-between gap-4">
                      <span className="text-[15px] font-semibold text-[#141517]">
                        Estimated Total
                      </span>
                      <span
                        data-testid="summary-total-price"
                        className="font-serif text-[30px] leading-none font-medium tabular-nums text-[#141517]"
                      >
                        ${totalPrice}
                      </span>
                    </div>
                  </div>

                  <div className="mt-8 pt-5 border-t border-[#E4E4DF] text-[13px] leading-[1.55] text-[#696E76]">
                    <p className="font-medium text-[#141517]">{SALON_INFO.neighborhood}</p>
                    <p className="mt-0.5">{SALON_INFO.address}</p>
                    <p className="mt-1 tabular-nums">{SALON_INFO.hoursSummary}</p>
                  </div>
                </aside>
              </div>
            )}
          </div>
        </RevealOnScroll>
      </div>
    </section>
  );
}
