import React, { useEffect, useState } from 'react';
import { ArrowUpRight, CalendarDays, Menu, X } from 'lucide-react';
import { SALON_INFO } from '../data/salonData';
import { BrandLogo } from './BrandLogo';

interface NavbarProps {
  activeSection: string;
  isDrawerOpen: boolean;
  onToggleDrawer: (open: boolean) => void;
  onNavigate: (sectionId: string) => void;
}

const NAV_LINKS = [
  { id: 'services', label: 'Services' },
  { id: 'gallery', label: 'Gallery' },
  { id: 'testimonials', label: 'Testimonials' },
  { id: 'booking', label: 'Booking' },
];

export function Navbar({
  activeSection,
  isDrawerOpen,
  onToggleDrawer,
  onNavigate,
}: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [showBookingLink, setShowBookingLink] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    const hero = document.getElementById('top');
    const booking = document.getElementById('booking');
    const serviceButton = document.getElementById('service-booking');
    let rafId = 0;
    const handleScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        const y = window.scrollY;
        setScrolled(y > 48);
        if (hero && booking && window.innerWidth < 768) {
          const button = serviceButton?.getBoundingClientRect();
          const height = window.innerHeight;
          setShowBookingLink(
            hero.getBoundingClientRect().bottom <= 64 &&
            booking.getBoundingClientRect().top >= height &&
            (!button || button.bottom <= 64 || button.top >= height)
          );
        } else {
          setShowBookingLink(false);
        }
        const docHeight =
          document.documentElement.scrollHeight - document.documentElement.clientHeight;
        const progress = docHeight > 0 ? Math.min(1, Math.max(0, y / docHeight)) : 0;
        setScrollProgress(progress);
        rafId = 0;
      });
    };

    handleScroll();
    window.addEventListener('resize', handleScroll);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('resize', handleScroll);
      window.removeEventListener('scroll', handleScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isDrawerOpen) {
        onToggleDrawer(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isDrawerOpen, onToggleDrawer]);

  const handleLinkClick = (event: React.MouseEvent<HTMLAnchorElement>, sectionId: string) => {
    event.preventDefault();
    onToggleDrawer(false);
    onNavigate(sectionId);
  };

  const bookingLinkVisible = showBookingLink && !isDrawerOpen;

  return (
    <>
      <a
        href="#booking"
        inert={!bookingLinkVisible}
        className={`fixed right-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-30 inline-flex min-h-12 items-center gap-2.5 rounded-full border border-white/30 bg-cypress py-2 pr-4 pl-2 text-sm font-semibold text-white shadow-[0_6px_22px_#102a2450] transition-[translate,opacity] duration-500 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cypress motion-reduce:transition-none md:hidden ${
          bookingLinkVisible ? 'translate-x-0 opacity-100' : 'translate-x-[125%] opacity-0'
        }`}
      >
        <span className="grid size-8 place-items-center rounded-full bg-[#F4E9D6] text-cypress">
          <CalendarDays className="size-[18px]" aria-hidden="true" />
        </span>
        Book appointment
        <ArrowUpRight className="size-4" aria-hidden="true" />
      </a>
      <header
        className={`fixed top-0 inset-x-0 z-40 transition-colors duration-500 ${
          scrolled
            ? 'bg-[#F7F7F5]/95 backdrop-blur-md border-b border-[#E4E4DF] text-[#141517]'
            : 'bg-gradient-to-b from-[#111214]/65 to-transparent text-white'
        }`}
      >
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 h-16 lg:h-[72px] flex items-center justify-between gap-8">
          {/* Zone 1: Seamlessly blended One Sixteen Hair Salon logo */}
          <a
            href="#top"
            onClick={(e) => handleLinkClick(e, 'top')}
            aria-label={SALON_INFO.name}
            className="inline-flex items-center whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1F3A33] rounded-[6px]"
          >
            <BrandLogo tone={scrolled ? 'on-light' : 'on-dark'} size="header" />
          </a>

          {/* Zone 2: 4 clean single-line navigation links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 lg:gap-9 text-[14px] font-medium"
          >
            {NAV_LINKS.map((link) => {
              const isActive = activeSection === link.id;
              return (
                <a
                  key={link.id}
                  href={`#${link.id}`}
                  onClick={(e) => handleLinkClick(e, link.id)}
                  className={`relative py-2 whitespace-nowrap shrink-0 transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1F3A33] ${
                    scrolled
                      ? isActive
                        ? 'text-[#141517]'
                        : 'text-[#4A4D52] hover:text-[#141517]'
                      : isActive
                        ? 'text-white'
                        : 'text-white/80 hover:text-white'
                  }`}
                >
                  {link.label}
                  <span
                    aria-hidden="true"
                    className={`absolute left-0 right-0 bottom-0.5 h-[1.5px] origin-left transition-transform duration-300 ${
                      scrolled ? 'bg-[#1F3A33]' : 'bg-white'
                    } ${isActive ? 'scale-x-100' : 'scale-x-0'}`}
                  />
                </a>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action (desktop) + menu button (mobile) */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('booking')}
              className={`hidden md:inline-flex items-center justify-center min-h-[42px] px-5 py-2 rounded-[10px] text-[13px] font-medium tracking-[0.01em] whitespace-nowrap shrink-0 cursor-pointer transition-all duration-200 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 ${
                scrolled
                  ? 'bg-[#1F3A33] text-white hover:bg-[#162B25] focus-visible:outline-[#1F3A33]'
                  : 'bg-white text-[#141517] hover:bg-[#EFEFED] focus-visible:outline-white'
              }`}
            >
              Book Appointment
            </button>

            <button
              type="button"
              onClick={() => onToggleDrawer(!isDrawerOpen)}
              aria-label={isDrawerOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={isDrawerOpen}
              aria-controls="mobile-navigation-drawer"
              className={`md:hidden inline-flex items-center justify-center w-11 h-11 rounded-[10px] cursor-pointer transition-colors duration-200 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 ${
                scrolled
                  ? 'text-[#141517] hover:bg-black/5 focus-visible:outline-[#1F3A33]'
                  : 'text-white hover:bg-white/15 focus-visible:outline-white'
              }`}
            >
              {isDrawerOpen ? (
                <X className="w-5 h-5 stroke-[1.75]" aria-hidden="true" />
              ) : (
                <Menu className="w-5 h-5 stroke-[1.75]" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Compositor-only smooth scroll progress hairline */}
        <div
          aria-hidden="true"
          className={`h-[1.5px] w-full origin-left transition-opacity duration-300 ${
            scrolled ? 'opacity-100 bg-[#1F3A33]' : 'opacity-0'
          }`}
          style={{ transform: `scaleX(${scrollProgress})` }}
        />
      </header>

      {/* Mobile slide-out navigation drawer with smooth spring deceleration */}
      <div
        aria-hidden={!isDrawerOpen}
        className={`fixed inset-0 z-50 md:hidden transition-opacity duration-500 ${
          isDrawerOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div
          onClick={() => onToggleDrawer(false)}
          className="absolute inset-0 bg-[#111214]/55 backdrop-blur-[2px]"
        />

        <aside
          id="mobile-navigation-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Site navigation"
          className={`drawer-spring absolute top-0 right-0 bottom-0 w-[82%] max-w-[340px] bg-[#F7F7F5] text-[#141517] shadow-2xl flex flex-col justify-between p-6 ${
            isDrawerOpen ? 'translate-x-0' : 'translate-x-full'
          }`}
        >
          <div>
            <div className="flex items-center justify-between pb-5 border-b border-[#E4E4DF]">
              <BrandLogo tone="on-light" size="drawer" />
              <button
                type="button"
                onClick={() => onToggleDrawer(false)}
                aria-label="Close navigation menu"
                className="w-11 h-11 inline-flex items-center justify-center rounded-[10px] text-[#141517] hover:bg-black/5 active:scale-[0.96] cursor-pointer"
              >
                <X className="w-5 h-5 stroke-[1.75]" aria-hidden="true" />
              </button>
            </div>

            <nav aria-label="Mobile navigation" className="mt-6 flex flex-col">
              {NAV_LINKS.map((link, idx) => (
                <a
                  key={link.id}
                  href={`#${link.id}`}
                  onClick={(e) => handleLinkClick(e, link.id)}
                  className="min-h-[52px] flex items-center justify-between py-3 border-b border-[#E4E4DF] text-[18px] font-medium text-[#141517] hover:text-[#1F3A33] transition-colors"
                >
                  <span>{link.label}</span>
                  <span className="text-[13px] tabular-nums text-[#696E76]">
                    0{idx + 1}
                  </span>
                </a>
              ))}
            </nav>
          </div>

          <div className="pt-6 space-y-4">
            <div className="text-[14px] text-[#4A4D52] leading-relaxed">
              <p className="font-medium text-[#141517]">{SALON_INFO.neighborhood}</p>
              <p>{SALON_INFO.address}</p>
              <p className="mt-1 tabular-nums">{SALON_INFO.phone}</p>
            </div>

            <button
              type="button"
              onClick={() => {
                onToggleDrawer(false);
                onNavigate('booking');
              }}
              className="w-full min-h-[48px] px-5 py-3 rounded-[10px] bg-[#1F3A33] text-white text-[15px] font-medium hover:bg-[#162B25] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
            >
              Book Appointment
            </button>
          </div>
        </aside>
      </div>
    </>
  );
}
