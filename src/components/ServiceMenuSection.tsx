import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import {
  SALON_SERVICES,
  SERVICE_CATEGORIES,
  type ServiceCategory,
} from '../data/salonData';
import { calculateBookingTotals, formatDuration } from '../utils/bookingLogic';
import { RevealOnScroll } from './RevealOnScroll';

interface ServiceMenuSectionProps {
  selectedServiceIds: string[];
  onToggleService: (serviceId: string) => void;
  onProceedToBooking: () => void;
}

export function ServiceMenuSection({
  selectedServiceIds,
  onToggleService,
  onProceedToBooking,
}: ServiceMenuSectionProps) {
  const [activeCategory, setActiveCategory] = useState<'all' | ServiceCategory>('all');
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(true);
  const [isDragging, setIsDragging] = useState(false);

  const trackRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const dragStateRef = useRef({
    active: false,
    startX: 0,
    startScrollLeft: 0,
  });

  const filteredServices = useMemo(() => {
    if (activeCategory === 'all') return SALON_SERVICES;
    return SALON_SERVICES.filter((service) => service.category === activeCategory);
  }, [activeCategory]);

  const { totalPrice, totalDurationMinutes, selectedServices } = useMemo(
    () => calculateBookingTotals(selectedServiceIds),
    [selectedServiceIds]
  );

  /**
   * Compositor-only 3D spool perspective curve as cards glide left-to-right / right-to-left.
   * Uses a dedicated inner transform wrapper so CSS entrance keyframes never override live 3D transforms.
   */
  const applySpoolTransforms = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const trackRect = track.getBoundingClientRect();
    const isMobile = trackRect.width < 640;
    const firstCard = cardRefs.current[0];
    const firstCardWidth = firstCard ? firstCard.getBoundingClientRect().width : 360;
    const gutterLeft = firstCard ? firstCard.offsetLeft : 32;

    // On mobile, focus anchor is viewport center; on desktop, focus anchor starts aligned with Card 01
    // and smoothly sweeps across as the user nears the end of the track.
    const maxScroll = Math.max(1, track.scrollWidth - track.clientWidth);
    const scrollRatio = Math.min(1, Math.max(0, track.scrollLeft / maxScroll));
    const focusX = isMobile
      ? trackRect.left + trackRect.width / 2
      : trackRect.left +
        gutterLeft +
        firstCardWidth / 2 +
        scrollRatio * Math.max(0, trackRect.width - gutterLeft * 2 - firstCardWidth);

    let closestIndex = 0;
    let smallestDist = Number.POSITIVE_INFINITY;

    cardRefs.current.forEach((card, idx) => {
      if (!card) return;
      const rect = card.getBoundingClientRect();
      const cardCenter = rect.left + rect.width / 2;
      const delta = cardCenter - focusX;
      const absDist = Math.abs(delta);

      if (absDist < smallestDist) {
        smallestDist = absDist;
        closestIndex = idx;
      }

      if (prefersReduced) {
        card.style.transform = '';
        card.style.opacity = '1';
        return;
      }

      const norm = Math.max(-1.3, Math.min(1.3, delta / Math.max(firstCardWidth * 1.45, 340)));
      const absNorm = Math.abs(norm);
      const rotateY = -norm * 8.5;
      const scale = 1 - Math.min(absNorm, 1.15) * 0.055;
      const translateY = Math.min(absNorm, 1.15) * 12;
      const opacity = 1 - Math.min(absNorm, 1.2) * 0.24;

      card.style.transform = `perspective(1150px) translate3d(0, ${translateY.toFixed(1)}px, 0) rotateY(${rotateY.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
      card.style.opacity = opacity.toFixed(3);
    });

    setActiveSlideIndex(closestIndex);
    setCanScrollPrev(track.scrollLeft > 10);
    setCanScrollNext(track.scrollLeft + track.clientWidth < track.scrollWidth - 10);
  }, []);

  // Reset horizontal track smoothly when changing service category
  useEffect(() => {
    cardRefs.current = cardRefs.current.slice(0, filteredServices.length);
    const track = trackRef.current;
    if (track) {
      track.scrollTo({ left: 0, behavior: 'auto' });
    }
    setActiveSlideIndex(0);
    const rafId = window.requestAnimationFrame(applySpoolTransforms);
    return () => window.cancelAnimationFrame(rafId);
  }, [activeCategory, filteredServices.length, applySpoolTransforms]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    let rafId = 0;
    const scheduleUpdate = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        applySpoolTransforms();
      });
    };

    applySpoolTransforms();
    track.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate, { passive: true });
    return () => {
      track.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [applySpoolTransforms]);

  const scrollToCard = useCallback((index: number) => {
    const track = trackRef.current;
    const targetCard = cardRefs.current[index];
    if (!track || !targetCard) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const isMobile = track.clientWidth < 640;
    const firstCard = cardRefs.current[0];
    const startPad = isMobile
      ? (track.clientWidth - targetCard.clientWidth) / 2
      : firstCard
        ? firstCard.offsetLeft
        : 32;

    const targetLeft = targetCard.offsetLeft - startPad;

    track.scrollTo({
      left: Math.max(0, targetLeft),
      behavior: prefersReduced ? 'auto' : 'smooth',
    });
  }, []);

  const handleStep = (direction: -1 | 1) => {
    const track = trackRef.current;
    if (!track) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const firstCard = cardRefs.current[0];
    const stepDistance = firstCard ? firstCard.getBoundingClientRect().width + 24 : 380;

    track.scrollBy({
      left: direction * stepDistance,
      behavior: prefersReduced ? 'auto' : 'smooth',
    });
  };

  // Smooth desktop pointer drag-to-slide (preserves click targets on buttons)
  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'touch') return;
    if ((event.target as HTMLElement).closest('button')) return;
    const track = trackRef.current;
    if (!track) return;

    dragStateRef.current = {
      active: true,
      startX: event.clientX,
      startScrollLeft: track.scrollLeft,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.active) return;
    const track = trackRef.current;
    if (!track) return;

    const dx = event.clientX - dragStateRef.current.startX;
    track.scrollLeft = dragStateRef.current.startScrollLeft - dx * 1.15;
  };

  const handlePointerUpOrLeave = () => {
    if (!dragStateRef.current.active) return;
    dragStateRef.current.active = false;
    setIsDragging(false);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      handleStep(1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      handleStep(-1);
    }
  };

  return (
    <section
      id="services"
      aria-labelledby="services-heading"
      className="scroll-mt-[72px] py-16 sm:py-20 lg:py-24 bg-[#F7F7F5] text-[#141517] overflow-hidden"
    >
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8">
        <RevealOnScroll>
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#E4E4DF]">
            <div className="max-w-[560px]">
              <p className="text-[13px] font-medium text-[#696E76] mb-2.5">
                Service Menu · Transparent Pricing
              </p>
              <h2
                id="services-heading"
                className="font-serif text-[clamp(2rem,3.4vw,3rem)] leading-[1.08] tracking-[-0.02em] text-[#141517]"
                style={{ textWrap: 'balance' }}
              >
                Tailored cuts, luminous color, and restorative scalp rituals.
              </h2>
            </div>

            {/* Category filter + horizontal slide controls */}
            <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3">
              <div
                role="tablist"
                aria-label="Filter salon services by category"
                className="flex flex-wrap items-center gap-1 p-1 bg-[#ECECE8] rounded-[12px]"
              >
                {SERVICE_CATEGORIES.map((category) => {
                  const isActive = activeCategory === category.id;
                  return (
                    <button
                      key={category.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setActiveCategory(category.id)}
                      className={`min-h-[40px] px-3.5 py-2 rounded-[9px] text-[13px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F3A33] ${
                        isActive
                          ? 'bg-white text-[#141517] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                          : 'text-[#4A4D52] hover:text-[#141517]'
                      }`}
                    >
                      {category.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleStep(-1)}
                  disabled={!canScrollPrev}
                  aria-label="Slide services left"
                  className="w-11 h-11 inline-flex items-center justify-center rounded-[10px] bg-white border border-[#D7D7D0] text-[#141517] hover:border-[#141517] disabled:opacity-35 disabled:cursor-not-allowed active:scale-[0.96] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1F3A33]"
                >
                  <ChevronLeft className="w-4 h-4 stroke-[1.75]" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => handleStep(1)}
                  disabled={!canScrollNext}
                  aria-label="Slide services right"
                  className="w-11 h-11 inline-flex items-center justify-center rounded-[10px] bg-white border border-[#D7D7D0] text-[#141517] hover:border-[#141517] disabled:opacity-35 disabled:cursor-not-allowed active:scale-[0.96] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1F3A33]"
                >
                  <ChevronRight className="w-4 h-4 stroke-[1.75]" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </RevealOnScroll>
      </div>

      {/* Horizontal 3D Spool Service Carousel — compact height so users glide past effortlessly */}
      <RevealOnScroll delayMs={80}>
        <div className="relative mt-7">
          {/* Soft edge fade curtains on wide screens — fade in only when cards extend beyond the edge */}
          <div
            aria-hidden="true"
            className={`hidden lg:block pointer-events-none absolute inset-y-0 left-0 w-16 z-20 bg-gradient-to-r from-[#F7F7F5] to-transparent transition-opacity duration-300 ${
              canScrollPrev ? 'opacity-100' : 'opacity-0'
            }`}
          />
          <div
            aria-hidden="true"
            className={`hidden lg:block pointer-events-none absolute inset-y-0 right-0 w-20 z-20 bg-gradient-to-l from-[#F7F7F5] to-transparent transition-opacity duration-300 ${
              canScrollNext ? 'opacity-100' : 'opacity-0'
            }`}
          />

          <div
            ref={trackRef}
            data-testid="service-menu-list"
            role="region"
            aria-roledescription="carousel"
            aria-label="Salon services carousel"
            tabIndex={0}
            onKeyDown={handleKeyDown}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUpOrLeave}
            onPointerLeave={handlePointerUpOrLeave}
            className={`no-scrollbar service-carousel-track flex items-stretch gap-5 sm:gap-6 overflow-x-auto py-5 ${
              isDragging ? 'cursor-grabbing select-none' : 'snap-x snap-mandatory cursor-grab'
            } focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1F3A33]`}
          >
            {filteredServices.map((service, idx) => {
              const isSelected = selectedServiceIds.includes(service.id);
              return (
                <div
                  key={`${activeCategory}-${service.id}`}
                  ref={(el) => {
                    cardRefs.current[idx] = el;
                  }}
                  className="snap-center sm:snap-start shrink-0 w-[308px] sm:w-[356px] lg:w-[376px] will-change-transform"
                >
                  <article
                    style={{ animationDelay: `${Math.min(idx * 55, 220)}ms` }}
                    className={`animate-editorial-fade h-full min-h-[304px] rounded-[14px] border p-6 sm:p-7 flex flex-col justify-between transition-[border-color,background-color,box-shadow] duration-300 ${
                      isSelected
                        ? 'bg-[#F2F6F4] border-[#1F3A33] shadow-[0_14px_34px_-18px_rgba(20,21,23,0.18)]'
                        : 'bg-white border-[#E4E4DF] hover:border-[#C9C9C0] shadow-[0_12px_30px_-20px_rgba(20,21,23,0.12)]'
                    }`}
                  >
                    <div>
                      {/* Top row: Receipt Rule metadata */}
                      <div className="flex items-baseline justify-between gap-4 text-[13px] text-[#696E76] pb-4 border-b border-[#E4E4DF]">
                        <span className="tabular-nums">
                          {service.index}. {service.categoryLabel}
                        </span>
                        <span className="tabular-nums font-medium text-[#4A4D52] shrink-0">
                          {formatDuration(service.durationMinutes)}
                        </span>
                      </div>

                      <h3 className="mt-5 font-serif text-[26px] leading-[1.15] tracking-[-0.015em] text-[#141517]">
                        {service.name}
                      </h3>

                      <p className="mt-3 text-[15px] leading-[1.58] text-[#4A4D52]">
                        {service.description}
                      </p>

                      <p className="mt-3.5 text-[13px] text-[#696E76]">
                        {service.stylistNote}
                      </p>
                    </div>

                    {/* Bottom row: Receipt Rule price hard-left + Select action hard-right */}
                    <div className="mt-6 pt-5 border-t border-[#E4E4DF] flex items-center justify-between gap-4">
                      <div>
                        <span className="block text-[11px] text-[#696E76]">Starting at</span>
                        <span className="text-[22px] font-semibold tabular-nums leading-tight text-[#141517]">
                          ${service.price}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => onToggleService(service.id)}
                        aria-pressed={isSelected}
                        aria-label={
                          isSelected
                            ? `Remove ${service.name} from appointment`
                            : `Select ${service.name} for appointment`
                        }
                        className={`inline-flex items-center justify-center gap-2 min-h-[44px] min-w-[118px] px-4 py-2 rounded-[10px] text-[14px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-all duration-200 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F3A33] ${
                          isSelected
                            ? 'bg-[#1F3A33] text-white hover:bg-[#162B25]'
                            : 'bg-white text-[#141517] border border-[#D7D7D0] hover:border-[#141517]'
                        }`}
                      >
                        {isSelected ? (
                          <>
                            <Check className="w-4 h-4 stroke-[2]" aria-hidden="true" />
                            <span>Selected</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-4 h-4 stroke-[1.75]" aria-hidden="true" />
                            <span>Select</span>
                          </>
                        )}
                      </button>
                    </div>
                  </article>
                </div>
              );
            })}
          </div>
        </div>
      </RevealOnScroll>

      {/* Magnetic indicator rail & live booking summary */}
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 mt-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5 pt-5 border-t border-[#E4E4DF]">
          {/* Slide counter + magnetic indicator tabs */}
          <div className="flex items-center gap-4">
            <span
              data-testid="service-carousel-counter"
              className="text-[13px] font-medium tabular-nums text-[#141517] shrink-0"
            >
              0{Math.min(activeSlideIndex + 1, filteredServices.length)} / 0
              {filteredServices.length}
            </span>

            <div className="flex items-center gap-1" aria-label="Jump to service">
              {filteredServices.map((service, idx) => {
                const isCurrent = idx === activeSlideIndex;
                return (
                  <button
                    key={service.id}
                    type="button"
                    onClick={() => scrollToCard(idx)}
                    aria-label={`View ${service.name}`}
                    aria-current={isCurrent ? 'true' : undefined}
                    className="h-9 px-1 flex items-center justify-center cursor-pointer group focus-visible:outline-2 focus-visible:outline-[#1F3A33] rounded"
                  >
                    <span
                      className={`block h-[2.5px] rounded-full transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        isCurrent
                          ? 'w-7 bg-[#1F3A33]'
                          : 'w-2.5 bg-[#D1D1C9] group-hover:bg-[#8E939A]'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selection total & booking CTA */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6">
            <div className="text-[14px] text-[#4A4D52]">
              {selectedServices.length > 0 ? (
                <span data-testid="menu-selection-summary" className="tabular-nums">
                  <strong className="font-semibold text-[#141517]">
                    {selectedServices.length}{' '}
                    {selectedServices.length === 1 ? 'service' : 'services'}
                  </strong>{' '}
                  · {formatDuration(totalDurationMinutes)} ·{' '}
                  <strong className="font-semibold text-[#141517]">${totalPrice}</strong>
                </span>
              ) : (
                <span>Swipe or use arrows to browse services</span>
              )}
            </div>

            <button
              type="button"
              id="service-booking"
              onClick={onProceedToBooking}
              className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-2.5 rounded-[10px] bg-[#1F3A33] text-white text-[14px] font-medium hover:bg-[#162B25] active:scale-[0.97] transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F3A33] self-start sm:self-auto"
            >
              <span>
                {selectedServices.length > 0
                  ? 'Continue to Online Booking'
                  : 'Reserve an Appointment'}
              </span>
              <ArrowRight className="w-4 h-4 stroke-[1.75]" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
