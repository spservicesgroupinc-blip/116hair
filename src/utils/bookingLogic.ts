import { SALON_INFO, SALON_SERVICES, STYLISTS, type SalonService } from '../data/salonData';

export interface GuestDetails {
  fullName: string;
  email: string;
  phone: string;
  notes: string;
}

export interface BookedAppointment {
  id: string;
  confirmationCode: string;
  serviceIds: string[];
  serviceNames: string[];
  stylistId: string;
  stylistName: string;
  dateISO: string; // YYYY-MM-DD
  timeSlot: string; // e.g., "11:00 AM"
  startMinutes: number; // minutes since midnight
  totalDurationMinutes: number;
  totalPrice: number;
  guest: GuestDetails;
  createdAtISO: string;
}

export interface BookableDay {
  dateISO: string;
  dayName: string;
  dayNumber: number;
  monthShort: string;
  dayOfWeek: number;
  isAvailable: boolean;
  closedReason?: string;
}

export interface ValidationErrors {
  fullName?: string;
  email?: string;
  phone?: string;
  services?: string;
  dateTime?: string;
}

export const STORAGE_KEY = 'one_sixteen_bookings_v1';

/**
 * Calculate aggregate duration (in minutes) and price (in USD) for selected services.
 */
export function calculateBookingTotals(
  selectedServiceIds: string[],
  services: SalonService[] = SALON_SERVICES
): { totalPrice: number; totalDurationMinutes: number; selectedServices: SalonService[] } {
  const uniqueIds = Array.from(new Set(selectedServiceIds));
  const selectedServices = uniqueIds
    .map((id) => services.find((svc) => svc.id === id))
    .filter((svc): svc is SalonService => Boolean(svc));

  const totalPrice = selectedServices.reduce((sum, svc) => sum + svc.price, 0);
  const totalDurationMinutes = selectedServices.reduce((sum, svc) => sum + svc.durationMinutes, 0);

  return { totalPrice, totalDurationMinutes, selectedServices };
}

/**
 * Format duration minutes into readable studio notation, e.g., 75 -> "1 hr 15 min", 45 -> "45 min".
 */
export function formatDuration(minutes: number): string {
  if (minutes <= 0) return '0 min';
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hrs === 0) return `${mins} min`;
  if (mins === 0) return `${hrs} hr`;
  return `${hrs} hr ${mins} min`;
}

/**
 * Format minutes since midnight (e.g., 630) into 12-hour studio clock ("10:30 AM").
 */
export function formatMinutesToTime(totalMinutes: number): string {
  const normalized = ((totalMinutes % 1440) + 1440) % 1440;
  const hours24 = Math.floor(normalized / 60);
  const mins = normalized % 60;
  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${hours12}:${mins.toString().padStart(2, '0')} ${period}`;
}

/**
 * Format a YYYY-MM-DD ISO date into a clean human-readable date string ("Thu, Dec 24").
 */
export function formatDateISO(dateISO: string): string {
  const [y, m, d] = dateISO.split('-').map(Number);
  if (!y || !m || !d) return dateISO;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

/**
 * Return studio opening and closing minutes for a given day of week (0 = Sun .. 6 = Sat).
 * Closed on Monday (1).
 */
export function getStudioHoursForDay(dayOfWeek: number): { open: number; close: number } | null {
  if (dayOfWeek === 1) return null; // Closed Mondays
  if (dayOfWeek === 0 || dayOfWeek === 6) {
    // Sat & Sun: 9:00 AM - 5:00 PM
    return { open: 9 * 60, close: 17 * 60 };
  }
  // Tue - Fri: 9:30 AM - 7:00 PM
  return { open: 9 * 60 + 30, close: 19 * 60 };
}

/**
 * Build the next N calendar days starting from referenceDate (defaults to tomorrow if late or today).
 */
export function getBookableDays(
  stylistId: string,
  count: number = 14,
  referenceDate: Date = new Date()
): BookableDay[] {
  const stylist = STYLISTS.find((s) => s.id === stylistId) ?? STYLISTS[0];
  const days: BookableDay[] = [];

  const start = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate() + 1
  );

  for (let i = 0; i < count; i++) {
    const current = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const dayOfWeek = current.getDay();
    const y = current.getFullYear();
    const m = String(current.getMonth() + 1).padStart(2, '0');
    const d = String(current.getDate()).padStart(2, '0');
    const dateISO = `${y}-${m}-${d}`;

    const isSalonClosed = dayOfWeek === 1;
    const isStylistOff = stylist.offDays.includes(dayOfWeek);

    days.push({
      dateISO,
      dayName: current.toLocaleDateString('en-US', { weekday: 'short' }),
      dayNumber: current.getDate(),
      monthShort: current.toLocaleDateString('en-US', { month: 'short' }),
      dayOfWeek,
      isAvailable: !isSalonClosed && !isStylistOff,
      closedReason: isSalonClosed
        ? 'Studio closed'
        : isStylistOff
          ? `${stylist.name.split(' ')[0]} off`
          : undefined,
    });
  }

  return days;
}

/**
 * Deterministic hash helper so realistic pre-booked busy windows vary cleanly by date & stylist.
 */
function deterministicBusyIndices(dateISO: string, stylistId: string): Set<number> {
  let hash = 0;
  const seed = `${dateISO}|${stylistId}`;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 1000003;
  }
  const busy = new Set<number>();
  // Mark 2 realistic mid-day slots as unavailable to reflect a real active salon calendar
  busy.add(hash % 5 + 1);
  busy.add((hash >> 3) % 4 + 6);
  return busy;
}

export interface TimeSlotOption {
  startMinutes: number;
  label: string;
  available: boolean;
}

/**
 * Generate 30-minute increment appointment slots that fit totalDurationMinutes before closing
 * and avoid conflicts with existing bookings for that stylist & date.
 */
export function getAvailableTimeSlots(params: {
  dateISO: string;
  stylistId: string;
  totalDurationMinutes: number;
  existingBookings?: BookedAppointment[];
}): TimeSlotOption[] {
  const { dateISO, stylistId, totalDurationMinutes, existingBookings = [] } = params;
  const [y, m, d] = dateISO.split('-').map(Number);
  if (!y || !m || !d) return [];

  const dateObj = new Date(y, m - 1, d);
  const dayOfWeek = dateObj.getDay();
  const hours = getStudioHoursForDay(dayOfWeek);
  if (!hours) return [];

  const stylist = STYLISTS.find((s) => s.id === stylistId) ?? STYLISTS[0];
  if (stylist.offDays.includes(dayOfWeek)) return [];

  const duration = Math.max(30, totalDurationMinutes);
  const busySeed = deterministicBusyIndices(dateISO, stylistId);
  const slots: TimeSlotOption[] = [];

  let slotIndex = 0;
  for (let start = hours.open; start + duration <= hours.close; start += 30) {
    const end = start + duration;

    const conflictsWithUserBooking = existingBookings.some((booking) => {
      if (booking.dateISO !== dateISO) return false;
      const sameStylist =
        stylistId === 'any' || booking.stylistId === 'any' || booking.stylistId === stylistId;
      if (!sameStylist) return false;
      const bStart = booking.startMinutes;
      const bEnd = booking.startMinutes + booking.totalDurationMinutes;
      return start < bEnd && end > bStart;
    });

    const isSeedBusy = busySeed.has(slotIndex);

    slots.push({
      startMinutes: start,
      label: formatMinutesToTime(start),
      available: !conflictsWithUserBooking && !isSeedBusy,
    });
    slotIndex += 1;
  }

  return slots;
}

/**
 * Validate guest details strictly without silent fallbacks.
 */
export function validateGuestDetails(
  guest: GuestDetails,
  selectedServiceIds: string[],
  dateISO: string,
  timeSlot: string
): ValidationErrors {
  const errors: ValidationErrors = {};

  if (selectedServiceIds.length === 0) {
    errors.services = 'Please select at least one service to reserve.';
  }

  if (!dateISO || !timeSlot) {
    errors.dateTime = 'Please choose an appointment date and time.';
  }

  const trimmedName = guest.fullName.trim();
  if (trimmedName.length < 2) {
    errors.fullName = 'Please enter your full name (at least 2 characters).';
  }

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  if (!emailPattern.test(guest.email.trim())) {
    errors.email = 'Please check your email address.';
  }

  const phoneDigits = guest.phone.replace(/\D/g, '');
  if (phoneDigits.length < 10) {
    errors.phone = 'Please enter a 10-digit phone number for SMS reminders.';
  }

  return errors;
}

/**
 * Generate a clean confirmation code like "116-4829".
 */
export function generateConfirmationCode(seedInput: string): string {
  let hash = 5381;
  for (let i = 0; i < seedInput.length; i++) {
    hash = (hash * 33) ^ seedInput.charCodeAt(i);
  }
  const num = (Math.abs(hash) % 9000) + 1000;
  return `116-${num}`;
}

/**
 * Create a valid RFC 5545 .ics calendar string for downloading an appointment invite.
 */
export function buildCalendarICS(appointment: BookedAppointment): string {
  const [y, m, d] = appointment.dateISO.split('-').map(Number);
  const startHr = Math.floor(appointment.startMinutes / 60);
  const startMin = appointment.startMinutes % 60;
  const endTotal = appointment.startMinutes + appointment.totalDurationMinutes;
  const endHr = Math.floor(endTotal / 60);
  const endMin = endTotal % 60;

  const pad = (n: number) => String(n).padStart(2, '0');
  const dtStart = `${y}${pad(m)}${pad(d)}T${pad(startHr)}${pad(startMin)}00`;
  const dtEnd = `${y}${pad(m)}${pad(d)}T${pad(endHr)}${pad(endMin)}00`;

  const summary = `Planned visit to One Sixteen Hair Salon — ${appointment.serviceNames.join(', ')}`;
  const description = `Call ${SALON_INFO.phone} to confirm your visit with ${appointment.stylistName}. Estimated total: $${appointment.totalPrice}.`;

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//One Sixteen Hair Salon//Booking//EN',
    'BEGIN:VEVENT',
    `UID:${appointment.confirmationCode}@onesixteenhairsalon.com`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${summary}`,
    `LOCATION:116 N Cowen St, Garrett, IN 46738`,
    `DESCRIPTION:${description}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

export function loadSavedBookings(): BookedAppointment[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return [];
  }
}

export function saveBookings(bookings: BookedAppointment[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(bookings));
  } catch {
    // Ignore storage quota errors cleanly
  }
}
