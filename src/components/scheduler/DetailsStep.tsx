// Guest-details step — mirrors the backend's validation rules exactly, so the
// friendly error strings match what Apps Script would reply with anyway.

import { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { formatMediumDate, formatInstantLabel } from './dateUtils';

export interface GuestDetails {
  fullName: string;
  email: string;
  phone: string;
  notes: string;
}

export interface GuestFieldErrors {
  fullName?: string;
  email?: string;
  phone?: string;
}

interface DetailsStepProps {
  serviceName: string;
  dateISO: string;
  startTimeLabel: string;
  endTimeLabel: string;
  timezone: string;
  guest: GuestDetails;
  errors: GuestFieldErrors;
  isSubmitting: boolean;
  bookingError: string | null;
  onBack: () => void;
  onSubmit: (guest: GuestDetails) => void;
}

/** Same rules (and same messages) as the Apps Script backend. */
function validateGuestDetails(values: GuestDetails): GuestFieldErrors {
  const errors: GuestFieldErrors = {};

  const fullName = values.fullName.trim();
  if (!fullName) errors.fullName = 'Please enter your full name.';
  else if (fullName.length > 80) {
    errors.fullName = 'Please shorten your name to 80 characters or fewer.';
  }

  const email = values.email.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    errors.email = 'Please enter a valid email address.';
  }

  const phone = values.phone.trim();
  const digits = phone.replace(/\D/g, '');
  if (!phone || phone.length > 40 || !/^[0-9+().\-\s xX]+$/i.test(phone)) {
    errors.phone = 'Please enter a valid phone number.';
  } else if (digits.length < 7 || digits.length > 15) {
    errors.phone = 'Please enter a valid phone number.';
  }

  return errors;
}

const inputClass =
  'w-full min-h-[48px] rounded-[10px] border bg-white px-4 py-2.5 text-[16px] text-[#17181B] placeholder:text-[#9AA0A8] focus:outline-none focus:ring-2 focus:ring-[#1F3A33]/25';

export function DetailsStep({
  serviceName,
  dateISO,
  startTimeLabel,
  endTimeLabel,
  timezone,
  guest,
  errors,
  isSubmitting,
  bookingError,
  onBack,
  onSubmit,
}: DetailsStepProps) {
  const [values, setValues] = useState<GuestDetails>(guest);
  const [fieldErrors, setFieldErrors] = useState<GuestFieldErrors>({});
  const fullNameRef = useRef<HTMLInputElement | null>(null);
  const emailRef = useRef<HTMLInputElement | null>(null);
  const phoneRef = useRef<HTMLInputElement | null>(null);

  const shownErrors = { ...errors, ...fieldErrors };

  const update = (field: keyof GuestDetails, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (field === 'fullName' || field === 'email' || field === 'phone') {
      if (fieldErrors[field]) {
        setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
      }
    }
  };

  const validateField = (field: 'fullName' | 'email' | 'phone') => {
    const result = validateGuestDetails(values);
    setFieldErrors((prev) => ({ ...prev, [field]: result[field] }));
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = validateGuestDetails(values);
    setFieldErrors(result);
    if (result.fullName) {
      fullNameRef.current?.focus();
      return;
    }
    if (result.email) {
      emailRef.current?.focus();
      return;
    }
    if (result.phone) {
      phoneRef.current?.focus();
      return;
    }
    onSubmit({
      fullName: values.fullName.trim(),
      email: values.email.trim(),
      phone: values.phone.trim(),
      notes: values.notes.trim(),
    });
  };

  const fieldClass = (hasError: boolean) =>
    [inputClass, hasError ? 'border-[#B91C1C] focus:border-[#B91C1C]' : 'border-[#D7D7D0]'].join(
      ' '
    );

  return (
    <form noValidate onSubmit={handleSubmit}>
      <div className="rounded-[10px] border border-[#E4E4DF] bg-[#FAF9F7] px-5 py-4 text-[14px] leading-[1.6] text-[#4A4D52]">
        <p className="font-serif text-[19px] leading-snug text-[#17181B]">{serviceName}</p>
        <p className="mt-1 tabular-nums">
          {formatMediumDate(dateISO)} · {startTimeLabel} – {endTimeLabel} ({timezone})
        </p>
      </div>

      {bookingError && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-[10px] border border-[#F3D6D6] bg-[#FEF2F2] px-4 py-3 text-[14px] text-[#B91C1C]"
        >
          <span className="break-words">{bookingError}</span>
        </div>
      )}

      <div className="mt-6 space-y-5">
        <div>
          <label
            htmlFor="sched-full-name"
            className="mb-1.5 block text-[14px] font-medium text-[#17181B]"
          >
            Full name
          </label>
          <input
            ref={fullNameRef}
            id="sched-full-name"
            name="fullName"
            type="text"
            autoComplete="name"
            maxLength={80}
            required
            value={values.fullName}
            onChange={(event) => update('fullName', event.target.value)}
            onBlur={() => validateField('fullName')}
            aria-invalid={Boolean(shownErrors.fullName)}
            aria-describedby={shownErrors.fullName ? 'sched-full-name-error' : undefined}
            className={fieldClass(Boolean(shownErrors.fullName))}
            placeholder="Jordan Avery"
          />
          {shownErrors.fullName && (
            <p
              id="sched-full-name-error"
              role="alert"
              className="mt-1.5 text-[13px] font-medium text-[#B91C1C]"
            >
              {shownErrors.fullName}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="sched-email"
            className="mb-1.5 block text-[14px] font-medium text-[#17181B]"
          >
            Email address
          </label>
          <input
            ref={emailRef}
            id="sched-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            maxLength={254}
            required
            value={values.email}
            onChange={(event) => update('email', event.target.value)}
            onBlur={() => validateField('email')}
            aria-invalid={Boolean(shownErrors.email)}
            aria-describedby={shownErrors.email ? 'sched-email-error' : undefined}
            className={fieldClass(Boolean(shownErrors.email))}
            placeholder="you@example.com"
          />
          {shownErrors.email && (
            <p
              id="sched-email-error"
              role="alert"
              className="mt-1.5 text-[13px] font-medium text-[#B91C1C]"
            >
              {shownErrors.email}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="sched-phone"
            className="mb-1.5 block text-[14px] font-medium text-[#17181B]"
          >
            Phone number
          </label>
          <input
            ref={phoneRef}
            id="sched-phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            inputMode="tel"
            maxLength={40}
            required
            value={values.phone}
            onChange={(event) => setValues((prev) => ({ ...prev, phone: event.target.value }))}
            onBlur={() => validateField('phone')}
            aria-invalid={Boolean(shownErrors.phone)}
            aria-describedby={shownErrors.phone ? 'sched-phone-error' : undefined}
            className={fieldClass(Boolean(shownErrors.phone))}
            placeholder="(260) 555-0100"
          />
          {shownErrors.phone && (
            <p
              id="sched-phone-error"
              role="alert"
              className="mt-1.5 text-[13px] font-medium text-[#B91C1C]"
            >
              {shownErrors.phone}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="sched-notes"
            className="mb-1.5 block text-[14px] font-medium text-[#17181B]"
          >
            Anything we should know? <span className="font-normal text-[#696E76]">(optional)</span>
          </label>
          <textarea
            id="sched-notes"
            name="notes"
            rows={3}
            maxLength={1000}
            value={values.notes}
            onChange={(event) => update('notes', event.target.value)}
            className="w-full rounded-[10px] border border-[#D7D7D0] bg-white px-4 py-3 text-[16px] text-[#17181B] placeholder:text-[#9AA0A8] focus:outline-none focus:ring-2 focus:ring-[#1F3A33]/25"
            placeholder="Inspiration links, allergies, upcoming events…"
          />
        </div>
      </div>

      <div className="mt-8 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          disabled={isSubmitting}
          className="inline-flex min-h-[48px] items-center justify-center rounded-[10px] border border-[#D7D7D0] px-5 py-3 text-[14px] font-medium text-[#17181B] transition-colors hover:border-[#17181B] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back</span>
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          aria-busy={isSubmitting}
          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[10px] bg-[#1F3A33] px-6 py-3 text-[14px] font-semibold text-white transition-colors hover:bg-[#162B25] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? 'Booking…' : 'Confirm booking'}
          {!isSubmitting && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
        </button>
      </div>
    </form>
  );
}
