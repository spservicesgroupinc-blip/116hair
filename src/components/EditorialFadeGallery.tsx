import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { LOOKBOOK_CHAPTERS } from '../data/salonData';
import { ResilientImage, RevealOnScroll } from './RevealOnScroll';

interface EditorialFadeGalleryProps {
  onSelectServiceAndBook: (serviceId: string) => void;
}

export function EditorialFadeGallery({
  onSelectServiceAndBook,
}: EditorialFadeGalleryProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const sectionRef = useRef<HTMLElement | null>(null);
  const photoStageRef = useRef<HTMLDivElement | null>(null);

  // Subtle compositor-only vertical parallax as the visitor scrolls through the lookbook
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let rafId = 0;
    const updateParallax = () => {
      rafId = 0;
      const section = sectionRef.current;
      const stage = photoStageRef.current;
      if (!section || !stage) return;

      const rect = section.getBoundingClientRect();
      const viewportHeight = window.innerHeight;
      if (rect.bottom < 0 || rect.top > viewportHeight) return;

      const progress = (viewportHeight - rect.top) / (viewportHeight + rect.height);
      const offsetPx = (progress - 0.5) * -28; // Subtle ±14px compositor translate
      stage.style.transform = `translate3d(0, ${offsetPx.toFixed(1)}px, 0) scale(1.06)`;
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateParallax);
      }
    };

    updateParallax();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const currentChapter = LOOKBOOK_CHAPTERS[activeIndex];

  const handlePrev = () => {
    setActiveIndex((prev) => (prev - 1 + LOOKBOOK_CHAPTERS.length) % LOOKBOOK_CHAPTERS.length);
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % LOOKBOOK_CHAPTERS.length);
  };

  return (
    <section
      id="gallery"
      ref={sectionRef}
      aria-labelledby="gallery-heading"
      className="scroll-mt-[72px] py-20 sm:py-24 lg:py-32 bg-[#111214] text-white overflow-hidden"
    >
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8">
        <RevealOnScroll>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pb-10 border-b border-white/15">
            <div className="max-w-[560px]">
              <p className="text-[13px] font-medium tracking-[0.02em] text-white/65 mb-3">
                The Salon Lookbook · Signature Craft
              </p>
              <h2
                id="gallery-heading"
                className="font-serif text-[clamp(2.1rem,3.6vw,3.15rem)] leading-[1.08] tracking-[-0.02em] text-white"
                style={{ textWrap: 'balance' }}
              >
                Quiet craft, finished in natural window light.
              </h2>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[13px] tabular-nums text-white/70 mr-2">
                0{activeIndex + 1} / 0{LOOKBOOK_CHAPTERS.length}
              </span>
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous lookbook photograph"
                className="w-11 h-11 inline-flex items-center justify-center rounded-[10px] border border-white/20 text-white hover:bg-white/10 active:scale-[0.96] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
              >
                <ChevronLeft className="w-4 h-4 stroke-[1.75]" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Next lookbook photograph"
                className="w-11 h-11 inline-flex items-center justify-center rounded-[10px] border border-white/20 text-white hover:bg-white/10 active:scale-[0.96] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
              >
                <ChevronRight className="w-4 h-4 stroke-[1.75]" aria-hidden="true" />
              </button>
            </div>
          </div>
        </RevealOnScroll>

        {/* Balanced 2-column stretch split: Full photo crossfade stage left + interactive chapters right */}
        <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          {/* Left: Full Photo Crossfade Frame */}
          <RevealOnScroll className="lg:col-span-7">
            <div className="relative w-full aspect-[4/3] lg:h-full lg:min-h-[500px] rounded-[12px] overflow-hidden bg-[#1B1D20]">
              <div
                ref={photoStageRef}
                className="absolute inset-0 will-change-transform"
                style={{ transform: 'translate3d(0, 0, 0) scale(1.06)' }}
              >
                {LOOKBOOK_CHAPTERS.map((chapter, idx) => {
                  const isActive = idx === activeIndex;
                  return (
                    <div
                      key={chapter.id}
                      className={`absolute inset-0 overflow-hidden transition-[opacity,transform] duration-[1800ms] ease-[cubic-bezier(0.33,0,0.2,1)] ${
                        isActive
                          ? 'opacity-100 scale-100 z-10'
                          : 'opacity-0 scale-[1.03] z-0'
                      }`}
                    >
                      <div
                        className={`absolute inset-x-0 top-0 ${
                          chapter.cropBottomOverlay ? 'h-[113%]' : 'h-full'
                        }`}
                      >
                        <ResilientImage
                          src={chapter.image}
                          alt={chapter.alt}
                          loading="eager"
                          className={`w-full h-full object-cover ${chapter.focalPosition} ${
                            chapter.editorialGrade ? 'shop-photo-grade' : ''
                          } ${chapter.trimFilmBorder ? 'scale-[1.04]' : ''}`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Measured bottom scrim for crisp caption legibility across bright plaster frames */}
              <div className="absolute inset-x-0 bottom-0 z-20 p-6 pt-14 bg-gradient-to-t from-[#111214]/92 via-[#111214]/55 to-transparent">
                <p
                  key={currentChapter.id + '-subtitle'}
                  className="animate-editorial-fade text-[13px] font-medium text-white/95 tracking-[0.02em]"
                >
                  {currentChapter.number}. {currentChapter.subtitle}
                </p>
              </div>
            </div>
          </RevealOnScroll>

          {/* Right: Editorial chapter selector & active story */}
          <RevealOnScroll delayMs={100} className="lg:col-span-5 flex flex-col justify-between">
            <div className="divide-y divide-white/15 border-b border-white/15">
              {LOOKBOOK_CHAPTERS.map((chapter, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={chapter.id}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    aria-current={isActive ? 'true' : undefined}
                    className={`w-full text-left py-6 cursor-pointer transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                      isActive ? 'text-white' : 'text-white/55 hover:text-white/85'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-4">
                      <span className="font-serif text-[26px] leading-[1.15] tracking-[-0.01em]">
                        {chapter.title}
                      </span>
                      <span className="text-[13px] tabular-nums shrink-0 opacity-75">
                        {chapter.number}
                      </span>
                    </div>

                    {isActive && (
                      <div className="animate-editorial-fade mt-3 pr-2">
                        <p className="text-[15px] leading-[1.6] text-white/80">
                          {chapter.description}
                        </p>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="pt-8">
              <button
                type="button"
                onClick={() => onSelectServiceAndBook(currentChapter.serviceId)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 min-h-[48px] px-6 py-3 rounded-[10px] bg-white text-[#141517] text-[14px] font-semibold hover:bg-[#ECECE8] active:scale-[0.97] transition-all duration-200 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <span>{currentChapter.serviceCta}</span>
                <ArrowRight className="w-4 h-4 stroke-[1.75]" aria-hidden="true" />
              </button>
            </div>
          </RevealOnScroll>
        </div>
      </div>
    </section>
  );
}
