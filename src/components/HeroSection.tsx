import React, { useEffect, useState } from 'react';
import { ArrowDownRight } from 'lucide-react';
import { HERO_SLIDES } from '../data/salonData';
import { ResilientImage } from './RevealOnScroll';

interface HeroSectionProps {
  onBookNow: () => void;
  onExploreServices: () => void;
}

const SLIDE_INTERVAL_MS = 8500;

export function HeroSection({ onBookNow, onExploreServices }: HeroSectionProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mediaQuery.matches);
    const handleChange = (event: MediaQueryListEvent) => setPrefersReducedMotion(event.matches);
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    if (prefersReducedMotion) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, SLIDE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [prefersReducedMotion]);

  return (
    <section
      id="top"
      aria-label="One Sixteen Hair Salon showcase"
      className="relative min-h-[100svh] w-full overflow-hidden bg-[#111214] text-white flex flex-col justify-end"
    >
      {/* Full-bleed slow crossfading photography stack */}
      <div className="absolute inset-0" aria-hidden="true">
        {HERO_SLIDES.map((slide, index) => {
          const isActive = index === activeIndex;
          return (
            <div
              key={slide.id}
              className={`absolute inset-0 overflow-hidden transition-opacity duration-[2400ms] ease-[cubic-bezier(0.33,0,0.2,1)] ${
                isActive ? 'opacity-100 z-10' : 'opacity-0 z-0'
              }`}
            >
              <div
                className={`absolute inset-x-0 top-0 ${
                  slide.cropBottomOverlay ? 'h-[113%]' : 'h-full'
                }`}
              >
                <ResilientImage
                  src={slide.image}
                  alt={slide.alt}
                  loading="eager"
                  className={`w-full h-full object-cover ${slide.focalPosition} ${
                    slide.editorialGrade ? 'shop-photo-grade' : ''
                  } ${isActive && !prefersReducedMotion ? 'photo-ken-burns' : 'scale-[1.02]'}`}
                />
              </div>
            </div>
          );
        })}

        {/* Measured multi-stop scrim guaranteeing high-contrast legibility */}
        <div className="absolute inset-0 z-20 bg-gradient-to-t from-[#111214]/90 via-[#111214]/48 to-[#111214]/42" />
        <div className="absolute inset-0 z-20 bg-gradient-to-r from-[#111214]/70 via-[#111214]/24 to-transparent" />
      </div>

      {/* Foreground editorial content */}
      <div className="relative z-30 max-w-[1280px] w-full mx-auto px-5 sm:px-8 pt-28 pb-14 sm:pb-16 lg:pb-20">
        <div className="max-w-[700px]">
          <p className="text-[13px] sm:text-[14px] font-medium tracking-[0.04em] text-white/85 mb-4">
            {HERO_SLIDES[0].kicker}
          </p>

          <h1
            className="font-serif font-normal text-[clamp(2.65rem,5.4vw,4.75rem)] leading-[1.04] tracking-[-0.02em] text-white"
            style={{ textWrap: 'balance' }}
          >
            Architectural hair, shaped for natural light and effortless grow-out.
          </h1>

          <p className="mt-5 max-w-[54ch] text-[16px] sm:text-[17px] leading-[1.58] text-white/85">
            A calm, modern hair and color salon in downtown Garrett, Indiana. Precision dry-finished
            cuts, hand-painted dimensional color, and restorative botanical scalp rituals.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-4 sm:gap-6">
            <button
              type="button"
              onClick={onBookNow}
              className="inline-flex items-center justify-center min-h-[48px] px-7 py-3 rounded-[10px] bg-white text-[#141517] text-[15px] font-semibold tracking-[0.005em] whitespace-nowrap shrink-0 cursor-pointer hover:bg-[#ECECE8] active:scale-[0.97] transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-white"
            >
              Book an Appointment
            </button>

            <button
              type="button"
              onClick={onExploreServices}
              className="inline-flex items-center gap-2 min-h-[48px] px-2 text-[15px] font-medium text-white/90 hover:text-white border-b border-white/40 hover:border-white transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
            >
              <span>Explore Service Menu</span>
              <ArrowDownRight className="w-4 h-4 stroke-[1.75]" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

