import React from 'react';
import { Scheduler } from './scheduler/Scheduler';
import { SALON_INFO } from '../data/salonData';

interface BookingSectionProps {
  selectedServiceIds: string[];
}

/**
 * "Plan your visit" — hosts the native four-step booking scheduler.
 * All header / hero / service-card CTAs scroll here; the scheduler itself
 * handles service choice, live availability, and confirmation.
 */
export function BookingSection({ selectedServiceIds }: BookingSectionProps) {
  return (
    <section
      id="booking"
      aria-labelledby="booking-heading"
      className="scroll-mt-[72px] border-t border-[#E4E4DF] bg-[#EFEFE9] py-20 text-[#141517] sm:py-24 lg:py-32"
    >
      <div className="mx-auto w-full max-w-[1200px] px-5 sm:px-8">
        <div className="max-w-[640px] pb-10">
          <p className="mb-3 text-[13px] font-medium text-[#696E76]">Appointments</p>
          <h2
            id="booking-heading"
            className="font-serif text-[clamp(2.1rem,3.6vw,3.15rem)] leading-[1.08] tracking-[-0.02em] text-[#141517]"
            style={{ textWrap: 'balance' }}
          >
            Plan your visit.
          </h2>
          <p className="mt-3 text-[16px] leading-[1.55] text-[#4A4D52]">
            Pick a service, choose a time that suits you, and we’ll confirm by email — or call{' '}
            <a
              className="whitespace-nowrap font-semibold underline underline-offset-4"
              href={`tel:${SALON_INFO.phone.replace(/\D/g, '')}`}
            >
              {SALON_INFO.phone}
            </a>{' '}
            and we’ll book you in.
          </p>
        </div>

        <Scheduler initialServiceId={selectedServiceIds[0] ?? null} />
      </div>
    </section>
  );
}
