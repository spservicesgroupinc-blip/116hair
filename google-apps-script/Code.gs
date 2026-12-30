/**
 * Custom Calendar Scheduler — Google Apps Script backend
 * ---------------------------------------------------------------------------
 * Bound to a Google Sheet. Provides a public JSON API for a custom website
 * booking UI:
 *
 *   GET  ?action=config
 *   GET  ?action=slots&date=YYYY-MM-DD&serviceId=...
 *   POST { serviceId, date, startIso, name, email, phone, address?, notes? }
 *
 * The website posts JSON as "text/plain;charset=utf-8" (no CORS preflight),
 * and this script returns JSON through ContentService.
 *
 * Setup: paste this file into Extensions > Apps Script, edit the business
 * defaults below, run setupSchedulerSheet() once, then deploy as a Web app
 * (Execute as: Me, Who has access: Anyone).
 */

// ============================================================================
// 1. BUSINESS DEFAULTS — customize this block for each client before pasting.
// ============================================================================

const DEFAULT_BUSINESS_NAME = 'One Sixteen Hair Salon';

// Leave blank to use the Google account that runs setupSchedulerSheet().
const DEFAULT_OWNER_EMAIL = '';

// "primary" uses the account's default Google Calendar via getDefaultCalendar().
// You can also paste a dedicated calendar's ID (for example, an @group ID).
const DEFAULT_CALENDAR_ID = 'primary';

// America/Indiana/Indianapolis = Eastern Time (Garrett, Indiana observes Eastern).
const DEFAULT_TIMEZONE = 'America/Indiana/Indianapolis';

// Hours below mirror the salon's posted hours: Tue–Fri 9:30–19:00,
// Sat–Sun 9:00–17:00, closed Mondays.
const DEFAULT_SLOT_INTERVAL_MINUTES = 30;
const DEFAULT_MIN_NOTICE_HOURS = 2;
const DEFAULT_MAX_DAYS_AHEAD = 60;
const DEFAULT_LOCATION = '116 N Cowen St, Garrett, IN 46738';

// Services — mirrors the salon's published service menu. Durations are the
// salon's stated times where posted; otherwise credible defaults to confirm
// with the owner once. Buffers give clean-up/consult time between guests.
const DEFAULT_SERVICES = [
  {
    id: 'haircut-style',
    name: 'Haircut & Style',
    durationMinutes: 60,
    bufferMinutes: 10,
    priceLabel: '$75',
    description: 'Wash, cut and blow-dry — includes a 10-minute scalp massage.'
  },
  {
    id: 'bob-restyle',
    name: 'Bob & Restyle',
    durationMinutes: 75,
    bufferMinutes: 10,
    priceLabel: '$90',
    description: 'A bob shaped for your natural texture.'
  },
  {
    id: 'blowout-waves',
    name: 'Blowout & Waves',
    durationMinutes: 45,
    bufferMinutes: 10,
    priceLabel: '$55',
    description: 'A smooth blow-dry with soft waves, heat protection included.'
  },
  {
    id: 'hand-painted-balayage',
    name: 'Hand-Painted Balayage',
    durationMinutes: 150,
    bufferMinutes: 15,
    priceLabel: '$195',
    description: 'Hand-painted highlights finished with a gloss and bond-building treatment.'
  },
  {
    id: 'root-touch-up-gloss',
    name: 'Root Touch-Up & Gloss',
    durationMinutes: 90,
    bufferMinutes: 15,
    priceLabel: '$95',
    description: 'Gentle root color and a fresh gloss to blend the grow-out.'
  },
  {
    id: 'face-framing-highlights',
    name: 'Face-Framing Highlights',
    durationMinutes: 105,
    bufferMinutes: 15,
    priceLabel: '$145',
    description: 'Brighten the hairline and crown between visits — custom toner and blowout included.'
  },
  {
    id: 'cedarwood-scalp-ritual',
    name: 'Cedarwood Scalp Treatment',
    durationMinutes: 60,
    bufferMinutes: 10,
    priceLabel: '$85',
    description: 'Gentle exfoliation, warm oils and steam — a little extra time at the shampoo bowl.'
  },
  {
    id: 'bond-repair-treatment',
    name: 'Bond Repair Treatment',
    durationMinutes: 45,
    bufferMinutes: 10,
    priceLabel: '$65',
    description: 'Deep conditioning for dry, color-treated ends.'
  }
];

// Weekly Hours seed (Mon–Sun). Times accept "09:00" or "9:00 AM" in the sheet.
// The close time is the end of the working day: an appointment plus its buffer
// must finish by this time. Leave break fields blank when there is no break.
const DEFAULT_WEEKLY_HOURS = [
  { day: 'Mon', open: false, openTime: '09:30', closeTime: '19:00', breakStart: '', breakEnd: '' },
  { day: 'Tue', open: true, openTime: '09:30', closeTime: '19:00', breakStart: '', breakEnd: '' },
  { day: 'Wed', open: true, openTime: '09:30', closeTime: '19:00', breakStart: '', breakEnd: '' },
  { day: 'Thu', open: true, openTime: '09:30', closeTime: '19:00', breakStart: '', breakEnd: '' },
  { day: 'Fri', open: true, openTime: '09:30', closeTime: '19:00', breakStart: '', breakEnd: '' },
  { day: 'Sat', open: true, openTime: '09:00', closeTime: '17:00', breakStart: '', breakEnd: '' },
  { day: 'Sun', open: true, openTime: '09:00', closeTime: '17:00', breakStart: '', breakEnd: '' },
];

// ============================================================================
// 2. INTERNAL CONSTANTS — normally no need to edit below this line.
// ============================================================================

const SHEET_SETTINGS = 'Settings';
const SHEET_WEEKLY_HOURS = 'Weekly Hours';
const SHEET_SERVICES = 'Services';
const SHEET_BLOCKED_DATES = 'Blocked Dates';
const SHEET_BOOKINGS = 'Bookings';

const SETTINGS_HEADERS = ['Setting', 'Value'];
const SETTING_LABELS = {
  businessName: 'Business Name',
  ownerEmail: 'Owner Email',
  calendarId: 'Calendar ID',
  timezone: 'Timezone',
  slotIntervalMinutes: 'Slot Interval Minutes',
  minNoticeHours: 'Min Notice Hours',
  maxDaysAhead: 'Max Days Ahead',
  location: 'Location/Address'
};

const WEEKLY_HOURS_HEADERS = [
  'Day',
  'Open',
  'Open Time',
  'Close Time',
  'Optional Break Start',
  'Optional Break End'
];

const SERVICES_HEADERS = [
  'Service ID',
  'Name',
  'Duration Minutes',
  'Buffer Minutes',
  'Price Label',
  'Description',
  'Active'
];

const BLOCKED_DATES_HEADERS = ['Date (YYYY-MM-DD)', 'Reason'];

const BOOKINGS_HEADERS = [
  'Timestamp',
  'Booking ID',
  'Service',
  'Date',
  'Start Time',
  'End Time',
  'Customer Name',
  'Email',
  'Phone',
  'Address/Extra',
  'Notes',
  'Status',
  'Calendar Event ID'
];

const LONG_DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const LONG_MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const HEADER_BACKGROUND = '#1f2937';
const HEADER_FOREGROUND = '#ffffff';
const SLOT_UNAVAILABLE_MESSAGE = 'That time was just booked. Please pick another slot.';

// ============================================================================
// 3. ONE-CLICK SETUP
// ============================================================================

/**
 * Creates, formats, and seeds the five scheduler tabs if they are missing.
 * Safe to run more than once: existing tab contents are never overwritten.
 */
function setupSchedulerSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Open this script from a Google Sheet (Extensions > Apps Script) and run setup again.');
  }

  ensureSettingsSheet_(ss);
  ensureWeeklyHoursSheet_(ss);
  ensureServicesSheet_(ss);
  ensureBlockedDatesSheet_(ss);
  ensureBookingsSheet_(ss);

  // Remove the empty default tab from a brand-new spreadsheet, if present.
  const defaultSheet = ss.getSheetByName('Sheet1');
  if (defaultSheet && defaultSheet.getLastRow() === 0 && ss.getSheets().length > 1) {
    ss.deleteSheet(defaultSheet);
  }

  SpreadsheetApp.flush();
  console.log(
    'Scheduler setup complete for "' + DEFAULT_BUSINESS_NAME + '". ' +
    'Next: Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone).'
  );
}

function ensureSettingsSheet_(ss) {
  const sheet = getOrCreateSheet_(ss, SHEET_SETTINGS);
  if (sheetIsBlank_(sheet)) {
    const ownerEmail = DEFAULT_OWNER_EMAIL || Session.getEffectiveUser().getEmail() || '';
    const rows = [
      SETTINGS_HEADERS,
      [SETTING_LABELS.businessName, DEFAULT_BUSINESS_NAME],
      [SETTING_LABELS.ownerEmail, ownerEmail],
      [SETTING_LABELS.calendarId, DEFAULT_CALENDAR_ID],
      [SETTING_LABELS.timezone, DEFAULT_TIMEZONE],
      [SETTING_LABELS.slotIntervalMinutes, DEFAULT_SLOT_INTERVAL_MINUTES],
      [SETTING_LABELS.minNoticeHours, DEFAULT_MIN_NOTICE_HOURS],
      [SETTING_LABELS.maxDaysAhead, DEFAULT_MAX_DAYS_AHEAD],
      [SETTING_LABELS.location, DEFAULT_LOCATION]
    ];
    sheet.getRange(1, 1, rows.length, SETTINGS_HEADERS.length).setValues(rows);
  }
  formatTab_(sheet, [230, 460], {
    wrapColumns: [2],
    tabColor: '#64748b'
  });
  return sheet;
}

function ensureWeeklyHoursSheet_(ss) {
  const sheet = getOrCreateSheet_(ss, SHEET_WEEKLY_HOURS);
  if (sheetIsBlank_(sheet)) {
    const rows = [WEEKLY_HOURS_HEADERS];
    DEFAULT_WEEKLY_HOURS.forEach(function (entry) {
      rows.push([
        entry.day,
        Boolean(entry.open),
        entry.openTime || '',
        entry.closeTime || '',
        entry.breakStart || '',
        entry.breakEnd || ''
      ]);
    });
    sheet.getRange(1, 1, rows.length, WEEKLY_HOURS_HEADERS.length).setValues(rows);
  }
  formatTab_(sheet, [90, 85, 110, 110, 180, 180], {
    centerColumns: [2, 3, 4, 5, 6],
    textColumns: [3, 4, 5, 6],
    tabColor: '#0284c7'
  });
  return sheet;
}

function ensureServicesSheet_(ss) {
  const sheet = getOrCreateSheet_(ss, SHEET_SERVICES);
  if (sheetIsBlank_(sheet)) {
    const rows = [SERVICES_HEADERS];
    DEFAULT_SERVICES.forEach(function (service) {
      rows.push([
        service.id,
        service.name,
        service.durationMinutes,
        service.bufferMinutes,
        service.priceLabel || '',
        service.description || '',
        true
      ]);
    });
    sheet.getRange(1, 1, rows.length, SERVICES_HEADERS.length).setValues(rows);
  }
  formatTab_(sheet, [170, 250, 120, 115, 110, 400, 80], {
    numberColumns: [3, 4],
    centerColumns: [3, 4, 7],
    wrapColumns: [6],
    tabColor: '#7c3aed'
  });
  return sheet;
}

function ensureBlockedDatesSheet_(ss) {
  const sheet = getOrCreateSheet_(ss, SHEET_BLOCKED_DATES);
  if (sheetIsBlank_(sheet)) {
    sheet.getRange(1, 1, 1, BLOCKED_DATES_HEADERS.length).setValues([BLOCKED_DATES_HEADERS]);
  }
  formatTab_(sheet, [180, 420], {
    centerColumns: [1],
    textColumns: [1],
    wrapColumns: [2],
    tabColor: '#d97706'
  });
  return sheet;
}

function ensureBookingsSheet_(ss) {
  const sheet = getOrCreateSheet_(ss, SHEET_BOOKINGS);
  if (sheetIsBlank_(sheet)) {
    sheet.getRange(1, 1, 1, BOOKINGS_HEADERS.length).setValues([BOOKINGS_HEADERS]);
  }
  formatTab_(sheet, [165, 205, 220, 105, 100, 100, 180, 220, 150, 250, 360, 105, 250], {
    centerColumns: [4, 5, 6, 12],
    textColumns: [4, 5, 6, 9, 13],
    wrapColumns: [10, 11],
    timestampColumn: 1,
    tabColor: '#059669'
  });
  return sheet;
}

function getOrCreateSheet_(ss, name) {
  return ss.getSheetByName(name) || ss.insertSheet(name);
}

function sheetIsBlank_(sheet) {
  const lastRow = sheet.getLastRow();
  if (lastRow === 0) return true;
  if (lastRow === 1 && sheet.getLastColumn() <= 1) {
    return String(sheet.getRange(1, 1).getValue()).trim() === '';
  }
  return false;
}

function formatTab_(sheet, widths, options) {
  options = options || {};
  const columnCount = widths.length;

  const header = sheet.getRange(1, 1, 1, columnCount);
  header
    .setBackground(HEADER_BACKGROUND)
    .setFontColor(HEADER_FOREGROUND)
    .setFontWeight('bold')
    .setFontSize(10)
    .setVerticalAlignment('middle')
    .setHorizontalAlignment('left')
    .setWrap(false);
  sheet.setFrozenRows(1);
  sheet.setRowHeight(1, 34);

  widths.forEach(function (width, index) {
    sheet.setColumnWidth(index + 1, width);
  });

  const maxRows = sheet.getMaxRows();
  if (maxRows > 1) {
    const dataRange = sheet.getRange(2, 1, maxRows - 1, columnCount);
    dataRange.setFontSize(10).setVerticalAlignment('middle');

    (options.wrapColumns || []).forEach(function (column) {
      sheet.getRange(2, column, maxRows - 1, 1).setWrap(true).setVerticalAlignment('top');
    });
    (options.centerColumns || []).forEach(function (column) {
      sheet.getRange(2, column, maxRows - 1, 1).setHorizontalAlignment('center');
    });
    (options.textColumns || []).forEach(function (column) {
      sheet.getRange(2, column, maxRows - 1, 1).setNumberFormat('@');
    });
    (options.numberColumns || []).forEach(function (column) {
      sheet.getRange(2, column, maxRows - 1, 1).setNumberFormat('0');
    });
    if (options.timestampColumn) {
      sheet.getRange(2, options.timestampColumn, maxRows - 1, 1).setNumberFormat('yyyy-mm-dd hh:mm:ss');
    }
  }

  if (options.tabColor) {
    sheet.setTabColor(options.tabColor);
  }
}

// ============================================================================
// 4. WEB APP ROUTES
// ============================================================================

/**
 * GET handler.
 *   ?action=config
 *   ?action=slots&date=YYYY-MM-DD&serviceId=...
 */
function doGet(e) {
  try {
    const params = (e && e.parameter) ? e.parameter : {};
    const action = String(params.action || 'config').trim().toLowerCase();

    if (action === 'config') {
      return jsonResponse_(handleGetConfig_());
    }
    if (action === 'slots') {
      return jsonResponse_(handleGetSlots_(params));
    }
    throw publicError_('Unknown action.');
  } catch (err) {
    console.error('doGet failed: ' + (err && err.stack ? err.stack : err));
    const message = err && err.isPublic
      ? err.message
      : 'The booking system is unavailable right now. Please try again shortly.';
    return jsonResponse_({ ok: false, error: message });
  }
}

/**
 * POST handler. Expects a JSON body, sent by the website as
 * Content-Type: text/plain;charset=utf-8 to avoid a CORS preflight.
 */
function doPost(e) {
  let lock = null;
  let lockHeld = false;

  try {
    const payload = parsePostPayload_(e);
    const request = validateBookingPayload_(payload);

    lock = LockService.getScriptLock();
    lock.waitLock(10000);
    lockHeld = true;

    const now = new Date();
    const state = readConfig_(now);
    const service = findServiceById_(state.activeServices, request.serviceId);
    if (!service) {
      throw publicError_('That service is no longer available. Please choose another service.');
    }

    const calendar = getCalendar_(state.settings.calendarId);
    const availableSlots = computeAvailableSlots_(state, service, request.date, now, calendar);
    const selectedSlot = findSlotByStartMs_(availableSlots, request.startMs);

    if (!selectedSlot) {
      return jsonResponse_({ success: false, error: SLOT_UNAVAILABLE_MESSAGE });
    }

    const bookingId = generateBookingId_(now, state.settings.timezone);
    const locationLabel = request.address || state.settings.location || '';
    const summary = buildBookingSummary_(state, service, selectedSlot, bookingId, locationLabel);

    // Create the calendar event and log the booking while the lock is held.
    // The event reserves appointment time plus buffer so later slots respect it.
    let calendarEvent = null;
    try {
      calendarEvent = createCalendarEvent_(calendar, state, service, selectedSlot, request, bookingId);
      appendBookingRow_(state, service, selectedSlot, request, bookingId, calendarEvent.getId(), now);
    } catch (err) {
      if (calendarEvent) {
        try {
          calendarEvent.deleteEvent();
        } catch (cleanupErr) {
          console.error('Could not roll back calendar event after logging failure: ' + cleanupErr);
        }
      }
      throw err;
    }

    // Release the lock before email delivery so another request can re-check
    // the calendar immediately and receive the friendly "just booked" message.
    try {
      lock.releaseLock();
    } catch (releaseErr) {
      console.error('Could not release script lock early: ' + releaseErr);
    }
    lockHeld = false;

    // Email delivery is best-effort: the booking is already confirmed on the
    // calendar and in the Bookings tab, so an email issue must not report failure.
    try {
      sendBookingEmails_(state, service, selectedSlot, request, bookingId, locationLabel);
    } catch (mailErr) {
      console.error('Booking email step failed: ' + mailErr);
    }

    return jsonResponse_({
      success: true,
      bookingId: bookingId,
      summary: summary
    });
  } catch (err) {
    console.error('doPost failed: ' + (err && err.stack ? err.stack : err));
    const message = err && err.isPublic
      ? err.message
      : 'We could not complete your booking right now. Please try again or contact us directly.';
    return jsonResponse_({ success: false, error: message });
  } finally {
    if (lockHeld && lock) {
      try {
        lock.releaseLock();
      } catch (releaseErr) {
        console.error('Could not release script lock: ' + releaseErr);
      }
    }
  }
}

function handleGetConfig_() {
  const state = readConfig_(new Date());
  return {
    ok: true,
    businessName: state.settings.businessName,
    timezone: state.settings.timezone,
    location: state.settings.location,
    services: state.activeServices.map(function (service) {
      return {
        id: service.id,
        name: service.name,
        durationMinutes: service.durationMinutes,
        bufferMinutes: service.bufferMinutes,
        priceLabel: service.priceLabel,
        description: service.description
      };
    }),
    openDays: state.openDays,
    blockedDates: state.blockedDates,
    maxDaysAhead: state.settings.maxDaysAhead,
    slotIntervalMinutes: state.settings.slotIntervalMinutes,
    minNoticeHours: state.settings.minNoticeHours,
    today: state.today,
    maxDate: state.maxDate
  };
}

function handleGetSlots_(params) {
  const dateStr = String(params.date == null ? '' : params.date).trim();
  const serviceId = String(params.serviceId == null ? '' : params.serviceId).trim();

  if (!isValidDateString_(dateStr)) {
    throw publicError_('Please choose a valid date.');
  }
  if (!serviceId) {
    throw publicError_('Please choose a service.');
  }

  const now = new Date();
  const state = readConfig_(now);
  const service = findServiceById_(state.activeServices, serviceId);
  if (!service) {
    throw publicError_('That service is not available.');
  }

  const calendar = getCalendar_(state.settings.calendarId);
  const slots = computeAvailableSlots_(state, service, dateStr, now, calendar);

  return {
    ok: true,
    date: dateStr,
    serviceId: service.id,
    timezone: state.settings.timezone,
    slots: slots.map(function (slot) {
      return {
        startIso: slot.startIso,
        endIso: slot.endIso,
        label: slot.label
      };
    })
  };
}

function jsonResponse_(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

// ============================================================================
// 5. BOOKING REQUEST HANDLING
// ============================================================================

function parsePostPayload_(e) {
  if (!e || !e.postData || typeof e.postData.contents !== 'string') {
    throw publicError_('Invalid booking request.');
  }

  let payload;
  try {
    payload = JSON.parse(e.postData.contents);
  } catch (err) {
    throw publicError_('Invalid booking request.');
  }

  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw publicError_('Invalid booking request.');
  }
  return payload;
}

function validateBookingPayload_(payload) {
  const serviceId = normalizeSingleLine_(payload.serviceId);
  if (!serviceId) {
    throw publicError_('Please choose a service.');
  }
  if (serviceId.length > 80) {
    throw publicError_('Please choose a valid service.');
  }

  const date = normalizeSingleLine_(payload.date);
  if (!isValidDateString_(date)) {
    throw publicError_('Please choose a valid date.');
  }

  const start = parseIsoInstant_(payload.startIso);
  if (!start) {
    throw publicError_('Please choose a valid time slot.');
  }

  const name = normalizeSingleLine_(payload.name);
  if (!name) {
    throw publicError_('Please enter your full name.');
  }
  if (name.length > 100) {
    throw publicError_('Please shorten your name to 100 characters or fewer.');
  }

  const email = normalizeSingleLine_(payload.email).toLowerCase();
  if (!isValidEmail_(email)) {
    throw publicError_('Please enter a valid email address.');
  }

  const phone = normalizeSingleLine_(payload.phone);
  if (!isValidPhone_(phone)) {
    throw publicError_('Please enter a valid phone number.');
  }

  const address = normalizeSingleLine_(payload.address);
  if (address.length > 300) {
    throw publicError_('Please shorten the service address to 300 characters or fewer.');
  }

  const notes = normalizeMultiline_(payload.notes);
  if (notes.length > 1000) {
    throw publicError_('Please shorten your notes to 1,000 characters or fewer.');
  }

  return {
    serviceId: serviceId,
    date: date,
    startMs: start.getTime(),
    name: name,
    email: email,
    phone: phone,
    address: address,
    notes: notes
  };
}

function findSlotByStartMs_(slots, startMs) {
  for (let i = 0; i < slots.length; i++) {
    if (slots[i].startMs === startMs) return slots[i];
  }
  return null;
}

function generateBookingId_(now, timezone) {
  const stamp = Utilities.formatDate(now, timezone, 'yyyyMMdd-HHmmss');
  const random = Utilities.getUuid().replace(/-/g, '').slice(0, 6).toUpperCase();
  return 'BK-' + stamp + '-' + random;
}

function buildBookingSummary_(state, service, slot, bookingId, locationLabel) {
  const timezone = state.settings.timezone;
  return {
    bookingId: bookingId,
    businessName: state.settings.businessName,
    serviceId: service.id,
    serviceName: service.name,
    priceLabel: service.priceLabel,
    durationMinutes: service.durationMinutes,
    date: slot.date,
    startIso: slot.startIso,
    endIso: slot.endIso,
    startTimeLabel: formatInstantTimeLabel_(new Date(slot.startMs), timezone),
    endTimeLabel: formatInstantTimeLabel_(new Date(slot.endMs), timezone),
    timezone: timezone,
    location: locationLabel
  };
}

function createCalendarEvent_(calendar, state, service, slot, request, bookingId) {
  const timezone = state.settings.timezone;
  const appointmentEndLabel = formatInstantTimeLabel_(new Date(slot.endMs), timezone);
  const bufferEndLabel = formatInstantTimeLabel_(new Date(slot.bufferEndMs), timezone);

  const descriptionLines = [
    'Booking ID: ' + bookingId,
    'Service: ' + service.name + ' (' + service.durationMinutes + ' min)',
    'Customer: ' + request.name,
    'Email: ' + request.email,
    'Phone: ' + request.phone
  ];
  if (request.address) {
    descriptionLines.push('Service Address: ' + request.address);
  }
  if (request.notes) {
    descriptionLines.push('', 'Notes:', request.notes);
  }
  descriptionLines.push('');
  descriptionLines.push('Appointment: ' + slot.label + ' – ' + appointmentEndLabel + ' (' + timezone + ')');
  if (service.bufferMinutes > 0) {
    descriptionLines.push('Buffer held on calendar until ' + bufferEndLabel + ' (' + service.bufferMinutes + ' min).');
  }
  descriptionLines.push('Booked online via ' + state.settings.businessName + '.');

  const options = { description: descriptionLines.join('\n') };
  const location = request.address || state.settings.location || '';
  if (location) options.location = location;

  // Calendar event end includes the buffer. The customer-facing appointment end
  // (summary.endIso) remains start + durationMinutes.
  return calendar.createEvent(
    service.name + ' - ' + request.name,
    new Date(slot.startMs),
    new Date(slot.bufferEndMs),
    options
  );
}

function appendBookingRow_(state, service, slot, request, bookingId, calendarEventId, now) {
  const timezone = state.settings.timezone;
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw publicError_('The booking system is not configured yet.');
  const sheet = ss.getSheetByName(SHEET_BOOKINGS);
  if (!sheet) {
    throw publicError_('The booking log is not set up yet. Please run setupSchedulerSheet() once.');
  }

  // Always append the 13 documented columns to the Bookings tab.
  const row = [
    now,
    safeSheetText_(bookingId),
    safeSheetText_(service.name),
    slot.date,
    formatInstantTimeLabel_(new Date(slot.startMs), timezone),
    formatInstantTimeLabel_(new Date(slot.endMs), timezone),
    safeSheetText_(request.name),
    safeSheetText_(request.email),
    safeSheetText_(request.phone),
    safeSheetText_(request.address),
    safeSheetText_(request.notes),
    'Confirmed',
    safeSheetText_(calendarEventId)
  ];
  sheet.appendRow(row);
}

/**
 * Prevent spreadsheet formula interpretation for customer-entered text.
 * A leading space is invisible in normal reading and keeps phone numbers
 * such as "+1 317 555 0100" as plain text.
 */
function safeSheetText_(value) {
  const text = String(value == null ? '' : value);
  return /^[=+\-@]/.test(text) ? ' ' + text : text;
}

// ============================================================================
// 6. SCHEDULING ENGINE
// ============================================================================

function readConfig_(now) {
  const settings = readSettings_();
  const allServices = readServices_();
  const activeServices = allServices.filter(function (service) { return service.active; });
  const hours = readWeeklyHours_();
  const blockedSet = readBlockedDates_();

  const openDays = [];
  for (let day = 0; day < 7; day++) {
    const entry = hours[day];
    if (entry && entry.open && entry.openMinutes < entry.closeMinutes) {
      openDays.push(day);
    }
  }

  const today = Utilities.formatDate(now, settings.timezone, 'yyyy-MM-dd');
  const maxDate = addDaysToDateString_(today, settings.maxDaysAhead);

  return {
    settings: settings,
    allServices: allServices,
    activeServices: activeServices,
    hours: hours,
    openDays: openDays,
    blockedSet: blockedSet,
    blockedDates: Object.keys(blockedSet).sort(),
    today: today,
    maxDate: maxDate
  };
}

function readSettings_() {
  const rows = readTabValues_(SHEET_SETTINGS);
  const map = {};
  for (let i = 1; i < rows.length; i++) {
    const key = normalizeKey_(rows[i][0]);
    if (key) map[key] = rows[i][1];
  }

  const businessName = normalizeSingleLine_(settingValue_(map, ['business name'])) || DEFAULT_BUSINESS_NAME;
  let ownerEmail = normalizeSingleLine_(settingValue_(map, ['owner email']));
  if (!ownerEmail) {
    ownerEmail = normalizeSingleLine_(DEFAULT_OWNER_EMAIL) || normalizeSingleLine_(Session.getEffectiveUser().getEmail());
  }
  const calendarId = normalizeSingleLine_(settingValue_(map, ['calendar id'])) || DEFAULT_CALENDAR_ID || 'primary';
  const configuredTimezone = normalizeSingleLine_(settingValue_(map, ['timezone']));
  const timezone = resolveTimezone_(configuredTimezone);
  const location = normalizeSingleLine_(
    settingValue_(map, ['location/address', 'location / address', 'location', 'address'])
  ) || DEFAULT_LOCATION;

  return {
    businessName: businessName,
    ownerEmail: ownerEmail,
    calendarId: calendarId,
    timezone: timezone,
    location: location,
    slotIntervalMinutes: parseIntegerInRange_(
      settingValue_(map, ['slot interval minutes']),
      DEFAULT_SLOT_INTERVAL_MINUTES,
      5,
      240
    ),
    minNoticeHours: parseIntegerInRange_(
      settingValue_(map, ['min notice hours']),
      DEFAULT_MIN_NOTICE_HOURS,
      0,
      720
    ),
    maxDaysAhead: parseIntegerInRange_(
      settingValue_(map, ['max days ahead']),
      DEFAULT_MAX_DAYS_AHEAD,
      1,
      365
    )
  };
}

function readServices_() {
  const rows = readTabValues_(SHEET_SERVICES);
  const services = [];
  const seenIds = {};

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.length === 0) continue;

    const id = normalizeSingleLine_(row[0]);
    const name = normalizeSingleLine_(row[1]);
    if (!id || !name) continue;

    const idKey = id.toLowerCase();
    if (Object.prototype.hasOwnProperty.call(seenIds, idKey)) continue;

    const duration = parseInt(String(row[2] == null ? '' : row[2]).trim(), 10);
    if (!isFinite(duration) || duration <= 0) continue;

    const bufferRaw = parseInt(String(row[3] == null ? '' : row[3]).trim(), 10);
    const buffer = isFinite(bufferRaw) ? bufferRaw : 0;

    seenIds[idKey] = true;
    services.push({
      id: id,
      name: name,
      durationMinutes: Math.min(720, Math.max(1, duration)),
      bufferMinutes: Math.min(480, Math.max(0, buffer)),
      priceLabel: normalizeSingleLine_(row[4]),
      description: normalizeSingleLine_(row[5]),
      active: parseBoolean_(row[6], true)
    });
  }
  return services;
}

function readWeeklyHours_() {
  const rows = readTabValues_(SHEET_WEEKLY_HOURS);
  const hours = [];
  for (let day = 0; day < 7; day++) {
    hours.push({
      day: day,
      open: false,
      openMinutes: null,
      closeMinutes: null,
      breakStartMinutes: null,
      breakEndMinutes: null
    });
  }

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.length === 0) continue;
    const dayIndex = dayLabelToIndex_(row[0]);
    if (dayIndex === -1) continue;

    const openFlag = parseBoolean_(row[1], false);
    const openMinutes = parseTimeToMinutes_(row[2]);
    const closeMinutes = parseTimeToMinutes_(row[3]);
    const validHours = openMinutes !== null && closeMinutes !== null && openMinutes < closeMinutes;

    hours[dayIndex] = {
      day: dayIndex,
      open: openFlag && validHours,
      openMinutes: openMinutes,
      closeMinutes: closeMinutes,
      breakStartMinutes: parseTimeToMinutes_(row[4]),
      breakEndMinutes: parseTimeToMinutes_(row[5])
    };
  }
  return hours;
}

function readBlockedDates_() {
  const rows = readTabValues_(SHEET_BLOCKED_DATES);
  const blocked = {};
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.length === 0) continue;
    const dateStr = normalizeSheetDate_(row[0]);
    if (dateStr) blocked[dateStr] = true;
  }
  return blocked;
}

function findServiceById_(services, serviceId) {
  const wanted = String(serviceId == null ? '' : serviceId).trim().toLowerCase();
  for (let i = 0; i < services.length; i++) {
    if (String(services[i].id).toLowerCase() === wanted) return services[i];
  }
  return null;
}

function getCalendar_(calendarId) {
  const id = String(calendarId == null ? '' : calendarId).trim();
  let calendar = null;

  if (!id || id.toLowerCase() === 'primary') {
    calendar = CalendarApp.getDefaultCalendar();
  } else {
    calendar = CalendarApp.getCalendarById(id);
  }

  if (!calendar) {
    throw publicError_('The booking calendar could not be opened. Please contact us directly.');
  }
  return calendar;
}

/**
 * Computes bookable slots for one date and service.
 *
 * Rules:
 *  - Date must be within [today, today + maxDaysAhead] in the business timezone.
 *  - Weekday must be open; blocked dates and all-day calendar events block the day.
 *  - Each slot reserves durationMinutes + bufferMinutes from its start. That
 *    entire reserved block must fit inside one open work window (outside any
 *    break) and must not overlap any timed calendar event.
 *  - Start time must be at or after now + minNoticeHours.
 *  - Slots step from each work-window start by slotIntervalMinutes.
 *  - endIso is the appointment end (start + duration); the buffer follows it.
 */
function computeAvailableSlots_(state, service, dateStr, now, calendar) {
  if (!isValidDateString_(dateStr)) return [];
  if (dateStr < state.today || dateStr > state.maxDate) return [];
  if (Object.prototype.hasOwnProperty.call(state.blockedSet, dateStr)) return [];

  const dayIndex = getDayOfWeek_(dateStr);
  const dayHours = state.hours[dayIndex];
  if (!dayHours || !dayHours.open) return [];

  const windows = getWorkWindowsInMinutes_(dayHours);
  if (windows.length === 0) return [];

  const timezone = state.settings.timezone;
  const dateParts = parseDateParts_(dateStr);
  const dayStart = zonedDateTimeToDate_(dateParts.year, dateParts.month, dateParts.day, 0, 0, timezone);
  const nextParts = parseDateParts_(addDaysToDateString_(dateStr, 1));
  const dayEnd = zonedDateTimeToDate_(nextParts.year, nextParts.month, nextParts.day, 0, 0, timezone);
  if (!dayStart || !dayEnd || dayEnd.getTime() <= dayStart.getTime()) return [];

  const busyInfo = getBusyInfoForDay_(calendar, dayStart, dayEnd);
  if (busyInfo.allDayBlocked) return [];

  const durationMinutes = service.durationMinutes;
  const bufferMinutes = service.bufferMinutes;
  const totalBlockMinutes = durationMinutes + bufferMinutes;
  const durationMs = durationMinutes * 60000;
  const blockMs = totalBlockMinutes * 60000;
  const earliestStartMs = now.getTime() + state.settings.minNoticeHours * 3600000;
  const interval = state.settings.slotIntervalMinutes;

  const slots = [];
  const seenStartMs = {};

  windows.forEach(function (window) {
    const windowEndInstant = zonedDateTimeToDate_(
      dateParts.year,
      dateParts.month,
      dateParts.day,
      Math.floor(window.end / 60),
      window.end % 60,
      timezone
    );
    const windowEndMs = windowEndInstant ? windowEndInstant.getTime() : dayEnd.getTime();

    for (let minute = window.start; minute + totalBlockMinutes <= window.end; minute += interval) {
      const start = zonedDateTimeToDate_(
        dateParts.year,
        dateParts.month,
        dateParts.day,
        Math.floor(minute / 60),
        minute % 60,
        timezone
      );
      if (!start) continue; // Nonexistent local time during a DST spring-forward gap.

      const startMs = start.getTime();
      if (startMs < earliestStartMs) continue;

      const endMs = startMs + durationMs;
      const blockEndMs = startMs + blockMs;
      if (blockEndMs > windowEndMs) continue;
      if (isRangeBusy_(startMs, blockEndMs, busyInfo.busy)) continue;

      const key = String(startMs);
      if (seenStartMs[key]) continue;
      seenStartMs[key] = true;

      slots.push({
        date: dateStr,
        startMs: startMs,
        endMs: endMs,
        bufferEndMs: blockEndMs,
        startIso: new Date(startMs).toISOString(),
        endIso: new Date(endMs).toISOString(),
        label: formatInstantTimeLabel_(start, timezone)
      });
    }
  });

  slots.sort(function (a, b) { return a.startMs - b.startMs; });
  return slots;
}

function getWorkWindowsInMinutes_(dayHours) {
  const open = dayHours.openMinutes;
  const close = dayHours.closeMinutes;
  if (open === null || close === null || open >= close) return [];

  const breakStart = dayHours.breakStartMinutes;
  const breakEnd = dayHours.breakEndMinutes;
  const hasBreak = breakStart !== null && breakEnd !== null && breakEnd > breakStart;

  if (!hasBreak) {
    return [{ start: open, end: close }];
  }

  const clippedBreakStart = Math.max(open, breakStart);
  const clippedBreakEnd = Math.min(close, breakEnd);
  if (clippedBreakEnd <= clippedBreakStart) {
    return [{ start: open, end: close }];
  }

  const windows = [];
  if (open < clippedBreakStart) windows.push({ start: open, end: clippedBreakStart });
  if (clippedBreakEnd < close) windows.push({ start: clippedBreakEnd, end: close });
  return windows;
}

function getBusyInfoForDay_(calendar, dayStart, dayEnd) {
  const rangeStartMs = dayStart.getTime();
  const rangeEndMs = dayEnd.getTime();
  const busy = [];
  let allDayBlocked = false;

  let events;
  try {
    events = calendar.getEvents(dayStart, dayEnd) || [];
  } catch (err) {
    console.error('Calendar event lookup failed: ' + err);
    throw publicError_('The booking calendar is not available right now. Please try again shortly.');
  }

  for (let i = 0; i < events.length; i++) {
    const event = events[i];
    let isAllDay = false;
    try {
      isAllDay = typeof event.isAllDayEvent === 'function' && event.isAllDayEvent();
    } catch (err) {
      isAllDay = false;
    }

    if (isAllDay) {
      // Any all-day event that overlaps the queried day (getEvents only returns
      // overlapping events) blocks the whole day.
      allDayBlocked = true;
      continue;
    }

    const eventStartMs = event.getStartTime().getTime();
    const eventEndMs = event.getEndTime().getTime();
    if (eventEndMs > rangeStartMs && eventStartMs < rangeEndMs) {
      busy.push({
        start: Math.max(eventStartMs, rangeStartMs),
        end: Math.min(eventEndMs, rangeEndMs)
      });
    }
  }

  return { allDayBlocked: allDayBlocked, busy: busy };
}

function isRangeBusy_(startMs, endMs, busyIntervals) {
  for (let i = 0; i < busyIntervals.length; i++) {
    const interval = busyIntervals[i];
    if (startMs < interval.end && endMs > interval.start) return true;
  }
  return false;
}

// ============================================================================
// 7. EMAIL NOTIFICATIONS
// ============================================================================

function sendBookingEmails_(state, service, slot, request, bookingId, locationLabel) {
  const timezone = state.settings.timezone;
  const friendlyDate = formatFriendlyDate_(slot.date);
  const startLabel = formatInstantTimeLabel_(new Date(slot.startMs), timezone);
  const endLabel = formatInstantTimeLabel_(new Date(slot.endMs), timezone);

  try {
    const customerOptions = {
      to: request.email,
      subject: 'Appointment confirmed: ' + service.name + ' on ' + friendlyDate,
      htmlBody: buildCustomerEmailHtml_(state, service, slot, request, bookingId, locationLabel),
      name: state.settings.businessName
    };
    if (isValidEmail_(state.settings.ownerEmail)) {
      customerOptions.replyTo = state.settings.ownerEmail;
    }
    MailApp.sendEmail(customerOptions);
  } catch (err) {
    console.error('Customer confirmation email failed: ' + err);
  }

  if (state.settings.ownerEmail) {
    try {
      MailApp.sendEmail({
        to: state.settings.ownerEmail,
        replyTo: request.email,
        subject: 'New booking: ' + request.name + ' - ' + service.name + ' - ' + slot.date + ' at ' + startLabel,
        htmlBody: buildOwnerEmailHtml_(state, service, slot, request, bookingId, locationLabel)
      });
    } catch (err) {
      console.error('Owner booking alert email failed: ' + err);
    }
  }
}

function buildCustomerEmailHtml_(state, service, slot, request, bookingId, locationLabel) {
  const timezone = state.settings.timezone;
  const startLabel = formatInstantTimeLabel_(new Date(slot.startMs), timezone);
  const endLabel = formatInstantTimeLabel_(new Date(slot.endMs), timezone);
  const friendlyDate = formatFriendlyDate_(slot.date);
  const firstName = request.name.split(' ')[0] || request.name;
  const serviceLine = escapeHtml_(service.name) +
    (service.priceLabel ? ' <span style="color:#78716c;">(' + escapeHtml_(service.priceLabel) + ')</span>' : '');
  const locationLine = escapeHtml_(locationLabel || 'To be confirmed').replace(/\n/g, '<br>');

  const rows = [
    emailDetailRow_('Service', serviceLine),
    emailDetailRow_('Date', escapeHtml_(friendlyDate)),
    emailDetailRow_('Time', escapeHtml_(startLabel + ' – ' + endLabel) +
      '<br><span style="color:#78716c;">' + escapeHtml_(timezone) + '</span>'),
    emailDetailRow_(request.address ? 'Service address' : 'Location', locationLine),
    emailDetailRow_('Booking reference', escapeHtml_(bookingId))
  ].join('');

  const notesBlock = request.notes
    ? '<div style="padding:6px 28px 4px;">' +
        '<p style="margin:0 0 6px;font-size:12px;line-height:1.5;color:#78716c;">Your notes</p>' +
        '<p style="margin:0;font-size:14px;line-height:1.6;color:#44403c;">' +
          escapeHtml_(request.notes).replace(/\n/g, '<br>') +
        '</p>' +
      '</div>'
    : '';

  return '' +
    '<div style="margin:0;padding:24px 12px;background:#f5f5f4;font-family:Arial,Helvetica,sans-serif;color:#1c1917;">' +
      '<div style="max-width:580px;margin:0 auto;background:#ffffff;border:1px solid #e7e5e4;border-radius:16px;overflow:hidden;">' +
        '<div style="padding:28px 28px 4px;">' +
          '<p style="margin:0 0 6px;font-size:12px;line-height:1.4;color:#78716c;">Appointment confirmed</p>' +
          '<h1 style="margin:0;font-size:24px;line-height:1.3;font-weight:700;color:#1c1917;">You’re booked with ' + escapeHtml_(state.settings.businessName) + '.</h1>' +
        '</div>' +
        '<div style="padding:14px 28px 4px;">' +
          '<p style="margin:0 0 8px;font-size:15px;line-height:1.6;color:#44403c;">Hi ' + escapeHtml_(firstName) + ',</p>' +
          '<p style="margin:0;font-size:15px;line-height:1.6;color:#44403c;">Your appointment is confirmed. Here are the details:</p>' +
        '</div>' +
        '<div style="padding:12px 28px 8px;">' +
          '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">' + rows + '</table>' +
        '</div>' +
        notesBlock +
        '<div style="padding:16px 28px 28px;">' +
          '<p style="margin:0;font-size:14px;line-height:1.6;color:#44403c;">Need to change anything? Reply to this email and we’ll help.</p>' +
        '</div>' +
      '</div>' +
      '<p style="max-width:580px;margin:14px auto 0;font-size:12px;line-height:1.5;color:#78716c;text-align:center;">Sent automatically by ' + escapeHtml_(state.settings.businessName) + '.</p>' +
    '</div>';
}

function buildOwnerEmailHtml_(state, service, slot, request, bookingId, locationLabel) {
  const timezone = state.settings.timezone;
  const startLabel = formatInstantTimeLabel_(new Date(slot.startMs), timezone);
  const endLabel = formatInstantTimeLabel_(new Date(slot.endMs), timezone);
  const friendlyDate = formatFriendlyDate_(slot.date);
  const serviceLine = escapeHtml_(service.name) +
    (service.priceLabel ? ' <span style="color:#78716c;">(' + escapeHtml_(service.priceLabel) + ')</span>' : '');
  const phoneHref = escapeHtml_(request.phone.replace(/[^0-9+]/g, ''));

  const rows = [
    emailDetailRow_('Customer', escapeHtml_(request.name)),
    emailDetailRow_('Email', '<a href="mailto:' + escapeHtml_(request.email) + '" style="color:#1c1917;">' + escapeHtml_(request.email) + '</a>'),
    emailDetailRow_('Phone', '<a href="tel:' + phoneHref + '" style="color:#1c1917;">' + escapeHtml_(request.phone) + '</a>'),
    emailDetailRow_('Service', serviceLine),
    emailDetailRow_('When', escapeHtml_(friendlyDate + ', ' + startLabel + ' – ' + endLabel) +
      '<br><span style="color:#78716c;">' + escapeHtml_(timezone) + '</span>'),
    emailDetailRow_(request.address ? 'Service address' : 'Location',
      escapeHtml_(locationLabel || 'To be confirmed').replace(/\n/g, '<br>')),
    request.notes ? emailDetailRow_('Notes', escapeHtml_(request.notes).replace(/\n/g, '<br>')) : '',
    emailDetailRow_('Booking reference', escapeHtml_(bookingId))
  ].join('');

  return '' +
    '<div style="margin:0;padding:24px 12px;background:#f5f5f4;font-family:Arial,Helvetica,sans-serif;color:#1c1917;">' +
      '<div style="max-width:580px;margin:0 auto;background:#ffffff;border:1px solid #e7e5e4;border-radius:16px;overflow:hidden;">' +
        '<div style="padding:28px 28px 4px;">' +
          '<p style="margin:0 0 6px;font-size:12px;line-height:1.4;color:#78716c;">New booking</p>' +
          '<h1 style="margin:0;font-size:24px;line-height:1.3;font-weight:700;color:#1c1917;">' + escapeHtml_(request.name) + ' booked ' + escapeHtml_(service.name) + '.</h1>' +
        '</div>' +
        '<div style="padding:14px 28px 4px;">' +
          '<p style="margin:0;font-size:15px;line-height:1.6;color:#44403c;">The appointment is on the calendar and the customer has been sent a confirmation. Details are below.</p>' +
        '</div>' +
        '<div style="padding:12px 28px 20px;">' +
          '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">' + rows + '</table>' +
        '</div>' +
      '</div>' +
      '<p style="max-width:580px;margin:14px auto 0;font-size:12px;line-height:1.5;color:#78716c;text-align:center;">Automated booking alert from ' + escapeHtml_(state.settings.businessName) + '.</p>' +
    '</div>';
}

function emailDetailRow_(label, valueHtml) {
  return '' +
    '<tr>' +
      '<td style="padding:9px 12px 9px 0;border-bottom:1px solid #ece9e4;font-size:13px;line-height:1.5;color:#78716c;width:126px;vertical-align:top;">' +
        escapeHtml_(label) +
      '</td>' +
      '<td style="padding:9px 0;border-bottom:1px solid #ece9e4;font-size:15px;line-height:1.5;color:#1c1917;vertical-align:top;">' +
        valueHtml +
      '</td>' +
    '</tr>';
}

function escapeHtml_(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// ============================================================================
// 8. TIMEZONE-SAFE DATE/TIME UTILITIES
// ============================================================================

/**
 * Converts a wall-clock date/time in an IANA timezone to an absolute Date.
 * Returns null for a nonexistent local time (the DST spring-forward gap).
 * All arithmetic is component-based so date-only strings never shift by a day.
 */
function zonedDateTimeToDate_(year, month, day, hour, minute, timezone) {
  const desiredUtcMs = Date.UTC(year, month - 1, day, hour, minute, 0);
  let guess = new Date(desiredUtcMs);

  for (let i = 0; i < 5; i++) {
    const parts = getZonedDateParts_(guess, timezone);
    const shownAsUtcMs = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
    const difference = desiredUtcMs - shownAsUtcMs;
    if (difference === 0) break;
    guess = new Date(guess.getTime() + difference);
  }

  const check = getZonedDateParts_(guess, timezone);
  if (check.year !== year || check.month !== month || check.day !== day ||
      check.hour !== hour || check.minute !== minute) {
    return null;
  }
  return guess;
}

function getZonedDateParts_(date, timezone) {
  const formatted = Utilities.formatDate(date, timezone, 'yyyy-MM-dd HH:mm:ss');
  const match = formatted.match(/^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/);
  if (!match) {
    throw new Error('Could not format date in timezone "' + timezone + '".');
  }
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
    hour: Number(match[4]),
    minute: Number(match[5]),
    second: Number(match[6])
  };
}

function formatInstantTimeLabel_(date, timezone) {
  const parts = getZonedDateParts_(date, timezone);
  return formatMinutesLabel_(parts.hour * 60 + parts.minute);
}

function formatMinutesLabel_(minutes) {
  const normalized = ((minutes % 1440) + 1440) % 1440;
  const hour24 = Math.floor(normalized / 60);
  const minute = normalized % 60;
  const suffix = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return hour12 + ':' + pad2_(minute) + ' ' + suffix;
}

function formatFriendlyDate_(dateStr) {
  const parts = parseDateParts_(dateStr);
  if (!parts) return dateStr;
  const dayIndex = getDayOfWeek_(dateStr);
  return LONG_DAY_NAMES[dayIndex] + ', ' + LONG_MONTH_NAMES[parts.month - 1] + ' ' + parts.day + ', ' + parts.year;
}

function isValidTimezone_(timezone) {
  const value = String(timezone == null ? '' : timezone).trim();
  if (!value) return false;
  try {
    Utilities.formatDate(new Date(), value, 'yyyy-MM-dd');
    return true;
  } catch (err) {
    return false;
  }
}

function resolveTimezone_(candidate) {
  const value = String(candidate == null ? '' : candidate).trim();
  if (isValidTimezone_(value)) return value;
  if (isValidTimezone_(DEFAULT_TIMEZONE)) return DEFAULT_TIMEZONE;
  return Session.getScriptTimeZone() || 'Etc/UTC';
}

/**
 * Parses a YYYY-MM-DD string using pure calendar arithmetic.
 * Returns { year, month, day } or null. Never calls new Date("YYYY-MM-DD").
 */
function parseDateParts_(dateStr) {
  if (typeof dateStr !== 'string') return null;
  const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1900 || year > 2999 || month < 1 || month > 12 || day < 1 || day > 31) return null;

  const probe = new Date(Date.UTC(year, month - 1, day));
  if (probe.getUTCFullYear() !== year || probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day) {
    return null;
  }
  return { year: year, month: month, day: day };
}

function isValidDateString_(dateStr) {
  return parseDateParts_(dateStr) !== null;
}

function addDaysToDateString_(dateStr, days) {
  const parts = parseDateParts_(dateStr);
  if (!parts) throw new Error('Invalid date string: ' + dateStr);
  const shifted = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + days));
  return pad4_(shifted.getUTCFullYear()) + '-' + pad2_(shifted.getUTCMonth() + 1) + '-' + pad2_(shifted.getUTCDate());
}

function getDayOfWeek_(dateStr) {
  const parts = parseDateParts_(dateStr);
  if (!parts) throw new Error('Invalid date string: ' + dateStr);
  return new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay();
}

function normalizeSheetDate_(value) {
  if (value instanceof Date && !isNaN(value.getTime())) {
    return Utilities.formatDate(value, getSpreadsheetTimezone_(), 'yyyy-MM-dd');
  }
  const text = String(value == null ? '' : value).trim();
  const match = text.match(/^(\d{4}-\d{2}-\d{2})/);
  if (match && isValidDateString_(match[1])) return match[1];
  return '';
}

function getSpreadsheetTimezone_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  return (ss && ss.getSpreadsheetTimeZone()) || Session.getScriptTimeZone() || 'Etc/UTC';
}

/**
 * Accepts sheet time cells (Date, numeric fraction of a day) or text such as
 * "09:00", "9:00", "9 AM", "9:00 PM", "9:00 p.m.", "noon", or "midnight".
 * Returns minutes from midnight, or null when blank/invalid.
 */
function parseTimeToMinutes_(value) {
  if (value === null || value === undefined || value === '') return null;

  if (value instanceof Date && !isNaN(value.getTime())) {
    const parts = Utilities.formatDate(value, getSpreadsheetTimezone_(), 'HH:mm').split(':');
    return Number(parts[0]) * 60 + Number(parts[1]);
  }

  if (typeof value === 'number' && isFinite(value)) {
    let fraction = value - Math.floor(value);
    let minutes = Math.round(fraction * 1440);
    if (minutes === 1440) minutes = 0;
    return minutes;
  }

  const text = String(value).trim().toLowerCase().replace(/\./g, '');
  if (!text) return null;
  if (text === 'midnight') return 0;
  if (text === 'noon') return 720;

  const match = text.match(/^(\d{1,2})(?::(\d{2}))?(?::(\d{2}))?\s*(am|pm)?$/);
  if (!match) return null;

  let hour = Number(match[1]);
  const minute = match[2] ? Number(match[2]) : 0;
  const seconds = match[3] ? Number(match[3]) : 0;
  const meridiem = match[4] || '';
  if (minute > 59 || seconds > 59) return null;

  if (meridiem) {
    if (hour < 1 || hour > 12) return null;
    if (hour === 12) hour = 0;
    if (meridiem === 'pm') hour += 12;
  } else if (hour > 23) {
    return null;
  }

  return hour * 60 + minute;
}

function parseIsoInstant_(value) {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(text)) {
    return null;
  }
  if (!isValidDateString_(text.slice(0, 10))) return null;
  const parsed = new Date(text);
  return isNaN(parsed.getTime()) ? null : parsed;
}

// ============================================================================
// 9. SMALL HELPERS
// ============================================================================

function readTabValues_(sheetName) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw publicError_('The booking system is not configured yet.');
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    throw publicError_('The booking system is not set up yet. Please run setupSchedulerSheet() once.');
  }
  return sheet.getDataRange().getValues();
}

function settingValue_(map, keys) {
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    if (!Object.prototype.hasOwnProperty.call(map, key)) continue;
    const value = map[key];
    if (value === null || value === undefined) continue;
    if (typeof value === 'string' && value.trim() === '') continue;
    return value;
  }
  return '';
}

function normalizeKey_(value) {
  return String(value == null ? '' : value).trim().toLowerCase().replace(/\s+/g, ' ');
}

function normalizeSingleLine_(value) {
  return String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
}

function normalizeMultiline_(value) {
  return String(value == null ? '' : value)
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();
}

function parseIntegerInRange_(value, fallback, min, max) {
  const parsed = parseInt(String(value == null ? '' : value).trim(), 10);
  if (!isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function parseBoolean_(value, fallback) {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  const text = String(value == null ? '' : value).trim().toLowerCase();
  if (['true', 'yes', 'y', '1', 'open', 'active', 'on'].indexOf(text) !== -1) return true;
  if (['false', 'no', 'n', '0', 'closed', 'inactive', 'off'].indexOf(text) !== -1) return false;
  return fallback;
}

function dayLabelToIndex_(label) {
  const key = String(label == null ? '' : label).trim().toLowerCase().slice(0, 3);
  return ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].indexOf(key);
}

function isValidEmail_(value) {
  const email = String(value == null ? '' : value).trim();
  if (!email || email.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

function isValidPhone_(value) {
  const phone = String(value == null ? '' : value).trim();
  if (!phone || phone.length > 40) return false;
  if (!/^[0-9+().\-\s xX]+$/.test(phone)) return false;
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15;
}

function publicError_(message) {
  const err = new Error(message);
  err.isPublic = true;
  return err;
}

function pad2_(number) {
  return number < 10 ? '0' + number : String(number);
}

function pad4_(number) {
  let text = String(number);
  while (text.length < 4) text = '0' + text;
  return text;
}
