import React, { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { CLIENT_TESTIMONIALS, STUDIO_PROOF_METRICS } from '../data/salonData';
import { ResilientImage, RevealOnScroll } from './RevealOnScroll';

export function TestimonialsSection() {
  const [activeIndex, setActiveIndex] = useState(0);
  const current = CLIENT_TESTIMONIALS[activeIndex];

  const handlePrev = () => {
    setActiveIndex(
      (prev) => (prev - 1 + CLIENT_TESTIMONIALS.length) % CLIENT_TESTIMONIALS.length
    );
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % CLIENT_TESTIMONIALS.length);
  };

  return (
    <section
      id="testimonials"
      aria-labelledby="testimonials-heading"
      className="scroll-mt-[72px] py-20 sm:py-24 lg:py-32 bg-[#F7F7F5] text-[#141517]"
    >
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8">
        <RevealOnScroll>
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 pb-10 border-b border-[#E4E4DF]">
            <div className="max-w-[560px]">
              <p className="text-[13px] font-medium text-[#696E76] mb-3">
                Client Impressions · Verified Visits
              </p>
              <h2
                id="testimonials-heading"
                className="font-serif text-[clamp(2.1rem,3.6vw,3.15rem)] leading-[1.08] tracking-[-0.02em] text-[#141517]"
                style={{ textWrap: 'balance' }}
              >
                How our cuts and color wear months after leaving the chair.
              </h2>
            </div>

            {/* Grounded studio proof metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 lg:gap-8 pt-2 lg:pt-0">
              {STUDIO_PROOF_METRICS.map((metric) => (
                <div key={metric.value} className="sm:border-l sm:border-[#E4E4DF] sm:pl-6 first:border-l-0 first:pl-0">
                  <div className="font-serif text-[32px] leading-none tracking-[-0.02em] tabular-nums text-[#141517]">
                    {metric.value}
                  </div>
                  <p className="mt-2 text-[13px] leading-[1.45] text-[#696E76] max-w-[19ch]">
                    {metric.label}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </RevealOnScroll>

        {/* Main testimonial crossfade panel */}
        <div className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          {/* Crossfading client editorial photograph */}
          <RevealOnScroll className="lg:col-span-5">
            <div className="relative w-full aspect-[4/3] lg:h-full lg:min-h-[420px] rounded-[12px] overflow-hidden bg-[#EAEAE5]">
              {CLIENT_TESTIMONIALS.map((item, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <div
                    key={item.id}
                    className={`absolute inset-0 overflow-hidden transition-[opacity,transform] duration-[1600ms] ease-[cubic-bezier(0.33,0,0.2,1)] ${
                      isActive ? 'opacity-100 scale-100 z-10' : 'opacity-0 scale-[1.025] z-0'
                    }`}
                  >
                    <div
                      className={`absolute inset-x-0 top-0 ${
                        item.cropBottomOverlay ? 'h-[113%]' : 'h-full'
                      }`}
                    >
                      <ResilientImage
                        src={item.image}
                        alt={item.alt}
                        loading="lazy"
                        className={`w-full h-full object-cover ${
                          item.focalPosition ?? 'object-[50%_20%]'
                        } ${item.editorialGrade ? 'shop-photo-grade' : ''} ${
                          item.trimFilmBorder ? 'scale-[1.04]' : ''
                        }`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </RevealOnScroll>

          {/* Featured quote & controls */}
          <RevealOnScroll delayMs={90} className="lg:col-span-7 flex flex-col justify-between">
            <div key={current.id} className="animate-editorial-fade">
              <div className="flex items-center justify-between gap-4 text-[13px] text-[#696E76] mb-6">
                <span>{current.serviceReceived}</span>
                <span className="tabular-nums shrink-0">
                  0{activeIndex + 1} / 0{CLIENT_TESTIMONIALS.length}
                </span>
              </div>

              <blockquote className="font-serif text-[clamp(1.65rem,2.7vw,2.25rem)] leading-[1.32] tracking-[-0.015em] text-[#141517]">
                “{current.quote}”
              </blockquote>

              <div className="mt-7 pt-6 border-t border-[#E4E4DF] flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
                <div>
                  <p
                    data-testid="active-testimonial-name"
                    className="text-[16px] font-semibold text-[#141517]"
                  >
                    {current.clientName}
                  </p>
                  <p className="text-[14px] text-[#696E76] mt-0.5">
                    {current.role} · {current.visitFrequency}
                  </p>
                </div>

                <p
                  className="text-[13px] font-medium text-[#1F3A33] sm:text-right sm:max-w-[28ch]"
                  style={{ textWrap: 'balance' }}
                >
                  {current.outcomeSummary}
                </p>
              </div>
            </div>

            {/* Client selector strip & Prev/Next controls */}
            <div className="mt-10 pt-6 border-t border-[#E4E4DF] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div
                role="tablist"
                aria-label="Select client testimonial"
                className="flex flex-wrap items-center gap-x-5 gap-y-2"
              >
                {CLIENT_TESTIMONIALS.map((item, idx) => {
                  const isActive = idx === activeIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setActiveIndex(idx)}
                      className={`min-h-[44px] py-2 text-[14px] font-medium whitespace-nowrap cursor-pointer transition-colors duration-200 border-b-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F3A33] ${
                        isActive
                          ? 'text-[#141517] border-[#1F3A33]'
                          : 'text-[#696E76] border-transparent hover:text-[#141517]'
                      }`}
                    >
                      {item.clientName}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handlePrev}
                  aria-label="Previous client testimonial"
                  className="w-11 h-11 inline-flex items-center justify-center rounded-[10px] bg-white border border-[#D7D7D0] text-[#141517] hover:border-[#141517] active:scale-[0.96] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1F3A33]"
                >
                  <ChevronLeft className="w-4 h-4 stroke-[1.75]" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  aria-label="Next client testimonial"
                  className="w-11 h-11 inline-flex items-center justify-center rounded-[10px] bg-white border border-[#D7D7D0] text-[#141517] hover:border-[#141517] active:scale-[0.96] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1F3A33]"
                >
                  <ChevronRight className="w-4 h-4 stroke-[1.75]" aria-hidden="true" />
                </button>
              </div>
            </div>
          </RevealOnScroll>
        </div>
      </div>
    </section>
  );
}
