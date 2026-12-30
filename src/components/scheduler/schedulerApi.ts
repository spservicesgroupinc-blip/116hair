// ---------------------------------------------------------------------------
// Booking API adapter.
//
// One adapter, two backends:
//  - Live: Google Apps Script Web App (SCHEDULER_API_URL) — GET config/slots,
//    POST booking as "text/plain;charset=utf-8" (CORS "simple request"; Apps
//    Script does not answer preflights). `redirect: "follow"` is required
//    because /exec answers with a 302 to a googleusercontent.com URL that
//    carries the CORS headers.
//  - Demo: in-memory mock with the exact response shapes of the live API, so
//    flipping the URL live changes nothing else. Zero fetch calls in demo.
//
// Apps Script always answers HTTP 200 — branch on the JSON flags
// (`ok === true` / `success === true`), never on response.status.
// ---------------------------------------------------------------------------

import { SCHEDULER_API_URL, IS_DEMO_MODE } from './config';
import {
  addDays,
  formatInstantLabel,
  getDayOfWeek,
  isValidDateString,
  localTodayISO,
} from './dateUtils';

export interface SchedulerService {
  id: string;
  name: string;
  durationMinutes: number;
  bufferMinutes: number;
  priceLabel: string;
  description: string;
}

export interface SchedulerConfig {
  ok: true;
  businessName: string;
  timezone: string;
  location: string;
  services: SchedulerService[];
  servicesWeekendNote?: string;
  openDays: number[];
  blockedDates: string[];
  maxDaysAhead: number;
  slotIntervalMinutes: number;
  minNoticeHours: number;
  today: string;
  maxDate: string;
}

export interface SlotOption {
  startIso: string;
  endIso: string;
  label: string;
}

export interface BookingInput {
  serviceId: string;
  date: string;
  startIso: string;
}

export interface BookingSummary {
  bookingId: string;
  businessName: string;
  serviceName: string;
  serviceId: string;
  priceLabel: string;
  timezone: string;
  date: string;
  startIso: string;
  endIso: string;
  startTimeLabel: string;
  endTimeLabel: string;
  location: string;
  durationMinutes: number;
}

const NETWORK_CONFIG_ERROR = "We couldn't load booking options right now.";
const NETWORK_SLOTS_ERROR = "We couldn't load times for this day.";
const NETWORK_BOOKING_ERROR =
  "We couldn't reach the booking system. Please check your connection and try again.";
const SLOT_TAKEN_MESSAGE = 'That time was just booked. Please pick another slot.';

let demoWarningShown = false;

function noteDemoMode(): void {
  if (demoWarningShown) return;
  demoWarningShown = true;
  console.warn(
    '[scheduler] SCHEDULER_API_URL is not configured — running in demo mode with sample data.'
  );
}

function delay(minMs: number, maxMs: number): Promise<void> {
  const ms = minMs + Math.random() * (maxMs - minMs);
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

export async function loadSchedulerConfig(): Promise<SchedulerConfig> {
  if (IS_DEMO_MODE) {
    noteDemoMode();
    await delay(450, 700);
    return buildDemoConfig();
  }

  let response: Response;
  try {
    response = await fetch(`${SCHEDULER_API_URL}?action=config`, {
      method: 'GET',
      redirect: 'follow',
      cache: 'no-store',
    });
  } catch {
    throw new Error(NETWORK_CONFIG_ERROR);
  }

  let data: SchedulerConfig | { ok?: false; error?: string } | null = null;
  try {
    data = await response.json();
  } catch {
    throw new Error(NETWORK_CONFIG_ERROR);
  }

  if (data && data.ok === true) {
    return data;
  }
  const message = data?.error;
  throw new Error(typeof message === 'string' && message ? message : NETWORK_CONFIG_ERROR);
}

// ---------------------------------------------------------------------------
// Slots
// ---------------------------------------------------------------------------

export async function loadSlots(
  dateISO: string,
  serviceId: string,
  signal?: AbortSignal
): Promise<SlotOption[]> {
  if (IS_DEMO_MODE) {
    noteDemoMode();
    await delay(400, 650);
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    return buildDemoSlots(dateISO, serviceId);
  }

  let response: Response;
  try {
    response = await fetch(
      `${SCHEDULER_API_URL}?action=slots&date=${encodeURIComponent(
        dateISO
      )}&serviceId=${encodeURIComponent(serviceId)}`,
      { method: 'GET', redirect: 'follow', signal, cache: 'no-store' }
    );
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new Error(NETWORK_SLOTS_ERROR);
  }

  let data: { ok?: boolean; error?: string; slots?: SlotOption[] } | null = null;
  try {
    data = await response.json();
  } catch {
    throw new Error(NETWORK_SLOTS_ERROR);
  }

  if (data && data.ok === true && Array.isArray(data.slots)) {
    return data.slots;
  }
  throw new Error(
    typeof data?.error === 'string' && data.error ? data.error : NETWORK_SLOTS_ERROR
  );
}

// ---------------------------------------------------------------------------
// Booking
// ---------------------------------------------------------------------------

export async function createBooking(
  input: BookingInput & { name: string; email: string; phone: string; notes: string }
): Promise<BookingSummary> {
  if (IS_DEMO_MODE) {
    noteDemoMode();
    await delay(500, 700);
    return createDemoBooking(input);
  }

  let response: Response;
  try {
    response = await fetch(SCHEDULER_API_URL, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...input, address: '' }),
    });
  } catch {
    throw new Error(NETWORK_BOOKING_ERROR);
  }

  let data: { success?: boolean; error?: string; summary?: BookingSummary } | null = null;
  try {
    data = await response.json();
  } catch {
    throw new Error(NETWORK_BOOKING_ERROR);
  }

  if (data && data.success === true && data.summary) {
    return data.summary;
  }
  throw new Error(
    typeof data?.error === 'string' && data.error
      ? data.error
      : 'We could not complete your booking right now. Please try again or contact us directly.'
  );
}

/** True for errors that mean "this exact slot is gone — pick another time". */
export function isSlotConflictError(message: string): boolean {
  return /just booked|pick another slot|no longer available/i.test(message);
}

// ---------------------------------------------------------------------------
// Demo backend (used until SCHEDULER_API_URL points at a deployed Web App)
// ---------------------------------------------------------------------------

// Mirrors the seeded DEFAULT_SERVICES / DEFAULT_WEEKLY_HOURS in
// google-apps-script/Code.gs so the demo behaves like the live deployment.
const DEMO_BUSINESS_NAME = 'One Sixteen Hair Salon';
const DEMO_TIMEZONE = 'America/Indiana/Indianapolis';
const DEMO_LOCATION = '116 N Cowen St, Garrett, IN 46738';

const DEMO_SERVICES: SchedulerService[] = [
  {
    id: 'haircut-style',
    name: 'Haircut & Style',
    durationMinutes: 60,
    bufferMinutes: 10,
    priceLabel: '$75',
    description: 'Wash, cut and blow-dry — includes a 10-minute scalp massage.',
  },
  {
    id: 'bob-restyle',
    name: 'Bob & Restyle',
    durationMinutes: 75,
    bufferMinutes: 10,
    priceLabel: '$90',
    description: 'A bob shaped for your natural texture.',
  },
  {
    id: 'hand-painted-balayage',
    name: 'Hand-Painted Balayage',
    durationMinutes: 60,
    bufferMinutes: 15,
    priceLabel: '$195',
    description: 'Hand-painted highlights finished with a gloss and bond-building treatment.',
  },
  {
    id: 'cedarwood-scalp-ritual',
    name: 'Cedarwood Scalp Treatment',
    durationMinutes: 60,
    bufferMinutes: 10,
    priceLabel: '$85',
    description: 'A gentle exfoliation with warm oils, steam and a longer shampoo bowl visit.',
  },
];

// Salon hours: Tue–Fri 9:30–19:00, Sat–Sun 9:00–17:00, closed Monday.
const DEMO_BUSINESS_HOURS: Record<number, { open: number; close: number } | null> = {
  0: { open: 9 * 60, close: 17 * 60 }, // Sunday
  1: null, // Monday — closed
  2: { open: 9 * 60 + 30, close: 19 * 60 },
  3: { open: 9 * 60 + 30, close: 19 * 60 },
  4: { open: 9 * 60 + 30, close: 19 * 60 },
  5: { open: 9 * 60 + 30, close: 19 * 60 },
  6: { open: 9 * 60, close: 17 * 60 }, // Saturday
};

const demoBookings = new Map<string, string>(); // startIso -> serviceName

/**
 * Converts a wall-clock time in the demo timezone to a UTC ISO instant.
 * Iteratively corrects the UTC guess by the zone offset observed at that
 * instant, so DST transitions stay correct.
 */
function zonedWallTimeToIso(dateISO: string, minutes: number, timeZone: string): string {
  const [year, month, day] = dateISO.split('-').map(Number);
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  const utcMs = Date.UTC(year, month - 1, day, hour, minute);

  let guessMs = utcMs;
  for (let i = 0; i < 3; i++) {
    const offsetMs = zoneOffsetMs(new Date(guessMs), timeZone);
    guessMs = utcMs - offsetMs;
  }
  return new Date(guessMs).toISOString();
}

function zoneOffsetMs(date: Date, timeZone: string): number {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const values: Record<string, string> = {};
  for (const part of formatter.formatToParts(date)) values[part.type] = part.value;
  const asUtc = Date.UTC(
    Number(values.year),
    Number(values.month) - 1,
    Number(values.day),
    Number(values.hour) % 24,
    Number(values.minute),
    Number(values.second)
  );
  return asUtc - date.getTime();
}

function buildDemoConfig(): SchedulerConfig {
  const today = localTodayISO();
  return {
    ok: true,
    businessName: DEMO_BUSINESS_NAME,
    timezone: DEMO_TIMEZONE,
    location: DEMO_LOCATION,
    services: DEMO_SERVICES.map((service) => ({ ...service })),
    openDays: Object.entries(DEMO_BUSINESS_HOURS)
      .filter(([, hours]) => hours !== null)
      .map((entry) => Number(entry[0])),
    blockedDates: [addDays(today, 7)], // a salon-off day about a week out
    maxDaysAhead: 60,
    slotIntervalMinutes: 30,
    minNoticeHours: 2,
    today,
    maxDate: addDays(today, 60),
  };
}

function buildDemoSlots(dateISO: string, serviceId: string): SlotOption[] {
  const service = DEMO_SERVICES.find((entry) => entry.id === serviceId);
  if (!service || !isValidDateString(dateISO)) return [];

  const today = localTodayISO();
  const maxDate = addDays(today, 60);
  if (dateISO < today || dateISO > maxDate) return [];
  if (dateISO === addDays(today, 7)) return []; // demo blocked date

  const hours = DEMO_BUSINESS_HOURS[getDayOfWeek(dateISO)];
  if (!hours) return [];

  // One deterministic busy block per day (10:00–11:00 on even dates,
  // 13:00–14:00 on odd dates) so the day shows realistic gaps.
  const dayNumber = Number(dateISO.slice(8, 10));
  const busyStartMinutes = dayNumber % 2 === 0 ? 10 * 60 : 13 * 60;
  const busyEndMinutes = busyStartMinutes + 60;

  const earliestStartMs = Date.now() + 2 * 60 * 60 * 1000; // minimum notice: 2 h
  const durationMs = service.durationMinutes * 60000;

  const slots: SlotOption[] = [];
  for (
    let minute = hours.open;
    minute + service.durationMinutes <= hours.close;
    minute += 30
  ) {
    if (minute < busyEndMinutes && minute + service.durationMinutes > busyStartMinutes) {
      continue;
    }

    const startIso = zonedWallTimeToIso(dateISO, minute, DEMO_TIMEZONE);
    if (new Date(startIso).getTime() < earliestStartMs) continue;
    if (demoBookings.has(startIso)) continue;

    slots.push({
      startIso,
      endIso: new Date(new Date(startIso).getTime() + durationMs).toISOString(),
      label: formatInstantLabel(startIso, DEMO_TIMEZONE),
    });
  }
  return slots;
}

function createDemoBooking(
  input: BookingInput & { name: string; email: string; phone: string; notes: string }
): BookingSummary {
  if (!isValidDateString(input.date)) {
    throw new Error('Please choose a valid date.');
  }
  const service = DEMO_SERVICES.find((entry) => entry.id === input.serviceId);
  if (!service) {
    throw new Error('That service is no longer available. Please choose another service.');
  }
  if (demoBookings.has(input.startIso)) {
    throw new Error(SLOT_TAKEN_MESSAGE);
  }

  const name = input.name.trim();
  if (!name) throw new Error('Please enter your full name.');
  if (name.length > 100) {
    throw new Error('Please shorten your name to 100 characters or fewer.');
  }

  const email = input.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 254) {
    throw new Error('Please enter a valid email address.');
  }

  const phone = input.phone.trim();
  const phoneDigits = phone.replace(/\D/g, '');
  if (
    !phone ||
    phone.length > 40 ||
    !/^[0-9+().\-\s xX]+$/.test(phone) ||
    phoneDigits.length < 7 ||
    phoneDigits.length > 15
  ) {
    throw new Error('Please enter a valid phone number.');
  }

  const startMs = new Date(input.startIso).getTime();
  if (Number.isNaN(startMs)) {
    throw new Error('Please choose a valid time slot.');
  }
  const endMs = startMs + service.durationMinutes * 60000;

  const clockMatch = input.startIso.match(/T(\d{2}):(\d{2})/);
  const clock = clockMatch ? `${clockMatch[1]}${clockMatch[2]}` : '0000';
  const bookingId = `BK-${input.date.replaceAll('-', '')}-${clock}-${Math.random()
    .toString(36)
    .slice(2, 8)
    .toUpperCase()}`;

  demoBookings.set(input.startIso, service.name);

  return {
    bookingId,
    businessName: DEMO_BUSINESS_NAME,
    serviceId: service.id,
    serviceName: service.name,
    priceLabel: service.priceLabel,
    timezone: DEMO_TIMEZONE,
    date: input.date,
    startIso: input.startIso,
    endIso: new Date(endMs).toISOString(),
    startTimeLabel: formatInstantLabel(input.startIso, DEMO_TIMEZONE),
    endTimeLabel: formatInstantLabel(new Date(endMs).toISOString(), DEMO_TIMEZONE),
    location: DEMO_LOCATION,
    durationMinutes: service.durationMinutes,
  };
}
