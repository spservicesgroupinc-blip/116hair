// ---------------------------------------------------------------------------
// Date helpers for the booking scheduler.
//
// All calendar math treats dates as "YYYY-MM-DD" strings and uses UTC
// component arithmetic — never `new Date("YYYY-MM-DD")`, which shifts a day
// in negative-offset timezones.
// ---------------------------------------------------------------------------

export const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export const WEEKDAY_LONG = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

export const MONTH_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const;

export const MONTH_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const;

export interface DateParts {
  year: number;
  month: number; // 1–12
  day: number;
}

/** Parses "YYYY-MM-DD" into components. Returns null when malformed. */
export function parseDateParts(dateISO: string): DateParts | null {
  if (typeof dateISO !== 'string') return null;
  const match = dateISO.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  // Reject impossible calendar dates such as 2027-02-31.
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

export function isValidDateString(dateISO: string): boolean {
  return parseDateParts(dateISO) !== null;
}

/** Day of week (0 = Sunday … 6 = Saturday) for a "YYYY-MM-DD" string. */
export function getDayOfWeek(dateISO: string): number {
  const parts = parseDateParts(dateISO);
  if (!parts) return -1;
  return new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay();
}

export function pad2(value: number): string {
  return value < 10 ? `0${value}` : String(value);
}

export function formatISO({ year, month, day }: DateParts): string {
  return `${pad4(year)}-${pad2(month)}-${pad2(day)}`;
}

function pad4(value: number): string {
  return String(value).padStart(4, '0');
}

/** Adds days to a "YYYY-MM-DD" string using pure UTC component arithmetic. */
export function addDays(dateISO: string, days: number): string {
  const parts = parseDateParts(dateISO);
  if (!parts) return dateISO;
  const shifted = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + days));
  return formatISO({
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
  });
}

/** Today's date as "YYYY-MM-DD" in the visitor's local timezone. */
export function localTodayISO(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

export interface MonthCursor {
  year: number;
  month: number; // 1–12
}

export function monthOf(dateISO: string): MonthCursor {
  const parts = parseDateParts(dateISO);
  if (!parts) return { year: 1970, month: 1 };
  return { year: parts.year, month: parts.month };
}

export function shiftMonth(cursor: MonthCursor, delta: number): MonthCursor {
  const zero = cursor.year * 12 + (cursor.month - 1) + delta;
  return { year: Math.floor(zero / 12), month: (zero % 12) + 1 };
}

export function compareMonthCursors(a: MonthCursor, b: MonthCursor): number {
  return a.year * 12 + a.month - (b.year * 12 + b.month);
}

export function sameMonthCursor(a: MonthCursor, b: MonthCursor): boolean {
  return a.year === b.year && a.month === b.month;
}

/** Day of week of the 1st of the month (0 = Sunday … 6 = Saturday). */
export function firstWeekdayOfMonth(cursor: MonthCursor): number {
  return new Date(Date.UTC(cursor.year, cursor.month - 1, 1)).getUTCDay();
}

export function daysInMonth(cursor: MonthCursor): number {
  return new Date(Date.UTC(cursor.year, cursor.month, 0)).getUTCDate();
}

export function isoFromParts(cursor: MonthCursor, day: number): string {
  return formatISO({ year: cursor.year, month: cursor.month, day });
}

/** "Monday, January 4, 2027" */
export function formatLongDate(dateISO: string): string {
  const parts = parseDateParts(dateISO);
  if (!parts) return dateISO;
  return `${WEEKDAY_LONG[getDayOfWeek(dateISO)]}, ${MONTH_LONG[parts.month - 1]} ${parts.day}, ${parts.year}`;
}

/** "Mon, Jan 4" */
export function formatMediumDate(dateISO: string): string {
  const parts = parseDateParts(dateISO);
  if (!parts) return dateISO;
  return `${WEEKDAY_SHORT[getDayOfWeek(dateISO)]}, ${MONTH_SHORT[parts.month - 1]} ${parts.day}`;
}

/** "9:00 AM" in the business timezone from a UTC instant. */
export function formatInstantLabel(isoInstant: string, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      timeZone,
    }).format(new Date(isoInstant));
  } catch {
    return isoInstant;
  }
}

const FRIENDLY_TIMEZONES: Record<string, string> = {
  'America/New_York': 'Eastern Time',
  'America/Indiana/Indianapolis': 'Eastern Time',
  'America/Detroit': 'Eastern Time',
  'America/Kentucky/Louisville': 'Eastern Time',
  'America/Chicago': 'Central Time',
  'America/Indiana/Knox': 'Central Time',
  'America/Denver': 'Mountain Time',
  'America/Phoenix': 'Mountain Time',
  'America/Los_Angeles': 'Pacific Time',
  'America/Anchorage': 'Alaska Time',
  'Pacific/Honolulu': 'Hawaii Time',
};

/** "Eastern Time" when known; otherwise the IANA name with spaces. */
export function timezoneLabel(timezone: string): string {
  return FRIENDLY_TIMEZONES[timezone] ?? timezone.replace(/_/g, ' ');
}
