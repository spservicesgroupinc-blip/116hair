import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCalendarICS,
  calculateBookingTotals,
  formatDuration,
  formatMinutesToTime,
  generateConfirmationCode,
  getAvailableTimeSlots,
  getBookableDays,
  validateGuestDetails,
  type BookedAppointment,
} from './bookingLogic';

test('calculateBookingTotals sums unique selected services accurately', () => {
  const result = calculateBookingTotals([
    'architectural-cut',
    'botanical-scalp-ritual',
    'architectural-cut', // duplicate should be ignored
  ]);

  assert.equal(result.selectedServices.length, 2);
  assert.equal(result.totalPrice, 75 + 85);
  assert.equal(result.totalDurationMinutes, 60 + 60);
});

test('formatDuration and formatMinutesToTime format studio times clearly', () => {
  assert.equal(formatDuration(45), '45 min');
  assert.equal(formatDuration(60), '1 hr');
  assert.equal(formatDuration(150), '2 hr 30 min');
  assert.equal(formatMinutesToTime(570), '9:30 AM');
  assert.equal(formatMinutesToTime(720), '12:00 PM');
  assert.equal(formatMinutesToTime(1050), '5:30 PM');
});

test('getBookableDays marks Mondays closed and respects stylist days off', () => {
  // Reference date: Sunday 2026-12-20 -> next day is Monday 2026-12-21
  const ref = new Date(2026, 11, 20);
  const daysAny = getBookableDays('any', 7, ref);

  assert.equal(daysAny.length, 7);
  assert.equal(daysAny[0].dayOfWeek, 1); // Monday
  assert.equal(daysAny[0].isAvailable, false);
  assert.equal(daysAny[0].closedReason, 'Studio closed');
  assert.equal(daysAny[1].isAvailable, true); // Tuesday

  // Lauren Brooks is off Monday & Tuesday
  const daysLauren = getBookableDays('lauren-brooks', 7, ref);
  assert.equal(daysLauren[1].isAvailable, false);
  assert.match(daysLauren[1].closedReason ?? '', /Lauren off/);
});

test('getAvailableTimeSlots respects closing time and excludes overlapping bookings', () => {
  // Thursday 2026-12-24: open 9:30 (570) to 19:00 (1140)
  const existing: BookedAppointment[] = [
    {
      id: 'b1',
      confirmationCode: '116-1234',
      serviceIds: ['architectural-cut'],
      serviceNames: ['Signature Precision Cut'],
      stylistId: 'hannah-miller',
      stylistName: 'Hannah Miller',
      dateISO: '2026-12-24',
      timeSlot: '10:00 AM',
      startMinutes: 600,
      totalDurationMinutes: 90,
      totalPrice: 75,
      guest: { fullName: 'Test Guest', email: 'test@example.com', phone: '2605551234', notes: '' },
      createdAtISO: '2026-12-23T00:00:00Z',
    },
  ];

  const slots = getAvailableTimeSlots({
    dateISO: '2026-12-24',
    stylistId: 'hannah-miller',
    totalDurationMinutes: 150, // 2h 30m: latest start must be 16:30 (990)
    existingBookings: existing,
  });

  assert.ok(slots.length > 0);
  const lastSlot = slots[slots.length - 1];
  assert.equal(lastSlot.startMinutes, 990); // 4:30 PM + 2h30m = 7:00 PM

  // 10:00 AM and 11:00 AM overlap with 10:00–11:30 existing booking
  const slot1000 = slots.find((s) => s.startMinutes === 600);
  const slot1100 = slots.find((s) => s.startMinutes === 660);
  assert.equal(slot1000?.available, false);
  assert.equal(slot1100?.available, false);

  // Monday must return zero slots
  const mondaySlots = getAvailableTimeSlots({
    dateISO: '2026-12-21',
    stylistId: 'any',
    totalDurationMinutes: 60,
  });
  assert.equal(mondaySlots.length, 0);
});

test('validateGuestDetails catches invalid inputs and passes clean submissions', () => {
  const invalid = validateGuestDetails(
    { fullName: 'A', email: 'bad-email', phone: '123', notes: '' },
    [],
    '',
    ''
  );
  assert.ok(invalid.services);
  assert.ok(invalid.dateTime);
  assert.ok(invalid.fullName);
  assert.ok(invalid.email);
  assert.ok(invalid.phone);

  const valid = validateGuestDetails(
    { fullName: 'Claire Bennett', email: 'claire@garrett.in', phone: '(260) 555-0192', notes: '' },
    ['architectural-cut'],
    '2026-12-24',
    '11:30 AM'
  );
  assert.deepEqual(valid, {});
});

test('generateConfirmationCode and buildCalendarICS produce expected Garrett IN output', () => {
  const code = generateConfirmationCode('2026-12-24|claire@garrett.in|1');
  assert.match(code, /^116-\d{4}$/);

  const ics = buildCalendarICS({
    id: 'b2',
    confirmationCode: code,
    serviceIds: ['architectural-cut'],
    serviceNames: ['Signature Precision Cut'],
    stylistId: 'hannah-miller',
    stylistName: 'Hannah Miller',
    dateISO: '2026-12-24',
    timeSlot: '11:30 AM',
    startMinutes: 690,
    totalDurationMinutes: 60,
    totalPrice: 75,
    guest: { fullName: 'Claire Bennett', email: 'claire@garrett.in', phone: '2605550192', notes: '' },
    createdAtISO: '2026-12-23T00:00:00Z',
  });

  assert.match(ics, /BEGIN:VCALENDAR/);
  assert.match(ics, /DTSTART:20261224T113000/);
  assert.match(ics, /DTEND:20261224T123000/);
  assert.match(ics, /One Sixteen Hair Salon/);
  assert.match(ics, /116 N Cowen St, Garrett, IN 46738/);
});
