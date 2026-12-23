import React, { useCallback, useEffect, useState } from 'react';
import { BookingSection } from './components/BookingSection';
import { EditorialFadeGallery } from './components/EditorialFadeGallery';
import { Footer } from './components/Footer';
import { HeroSection } from './components/HeroSection';
import { Navbar } from './components/Navbar';
import { ServiceMenuSection } from './components/ServiceMenuSection';
import { TestimonialsSection } from './components/TestimonialsSection';
import {
  loadSavedBookings,
  saveBookings,
  type BookedAppointment,
} from './utils/bookingLogic';

const SECTION_IDS = ['top', 'services', 'gallery', 'testimonials', 'booking'];

export default function App() {
  const [activeSection, setActiveSection] = useState<string>('top');
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([
    'architectural-cut',
  ]);
  const [savedBookings, setSavedBookings] = useState<BookedAppointment[]>(() =>
    loadSavedBookings()
  );

  // Track active section in viewport for header navigation highlight
  useEffect(() => {
    if (typeof window === 'undefined' || !('IntersectionObserver' in window)) return;

    const elements = SECTION_IDS.map((id) => document.getElementById(id)).filter(
      (el): el is HTMLElement => Boolean(el)
    );
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target.id) {
          setActiveSection(visible[0].target.id);
        }
      },
      { rootMargin: '-30% 0px -55% 0px', threshold: [0.05, 0.25, 0.5] }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  // Lock body scroll cleanly when mobile slide-out drawer is open
  useEffect(() => {
    document.body.style.overflow = isDrawerOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [isDrawerOpen]);

  const handleNavigate = useCallback((sectionId: string) => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const behavior: ScrollBehavior = prefersReduced ? 'auto' : 'smooth';

    if (sectionId === 'top') {
      window.scrollTo({ top: 0, behavior });
      return;
    }

    const target = document.getElementById(sectionId);
    if (target) {
      target.scrollIntoView({ behavior, block: 'start' });
    }
  }, []);

  const handleToggleService = useCallback((serviceId: string) => {
    setSelectedServiceIds((prev) =>
      prev.includes(serviceId) ? prev.filter((id) => id !== serviceId) : [...prev, serviceId]
    );
  }, []);

  const handleSelectServiceAndBook = useCallback(
    (serviceId: string) => {
      setSelectedServiceIds((prev) => (prev.includes(serviceId) ? prev : [...prev, serviceId]));
      handleNavigate('booking');
    },
    [handleNavigate]
  );

  const handleResetSelectedServices = useCallback(() => {
    setSelectedServiceIds(['architectural-cut']);
  }, []);

  const handleSaveBooking = useCallback((appointment: BookedAppointment) => {
    setSavedBookings((prev) => {
      const next = [appointment, ...prev];
      saveBookings(next);
      return next;
    });
  }, []);

  const handleCancelBooking = useCallback((bookingId: string) => {
    setSavedBookings((prev) => {
      const next = prev.filter((b) => b.id !== bookingId);
      saveBookings(next);
      return next;
    });
  }, []);

  return (
    <div className="min-h-screen bg-[#111214]">
      <Navbar
        activeSection={activeSection}
        isDrawerOpen={isDrawerOpen}
        onToggleDrawer={setIsDrawerOpen}
        onNavigate={handleNavigate}
      />

      {/* Context-preserving parallax backdrop when mobile slide-out drawer is active */}
      <div
        className={`drawer-spring origin-top bg-[#F7F7F5] ${
          isDrawerOpen
            ? 'scale-[0.94] translate-y-2 rounded-[20px] overflow-hidden opacity-85'
            : 'rounded-none opacity-100'
        }`}
      >
        <main>
          <HeroSection
            onBookNow={() => handleNavigate('booking')}
            onExploreServices={() => handleNavigate('services')}
          />

          <ServiceMenuSection
            selectedServiceIds={selectedServiceIds}
            onToggleService={handleToggleService}
            onProceedToBooking={() => handleNavigate('booking')}
          />

          <EditorialFadeGallery onSelectServiceAndBook={handleSelectServiceAndBook} />

          <TestimonialsSection />

          <BookingSection
            selectedServiceIds={selectedServiceIds}
            onToggleService={handleToggleService}
            onResetSelectedServices={handleResetSelectedServices}
            savedBookings={savedBookings}
            onSaveBooking={handleSaveBooking}
            onCancelBooking={handleCancelBooking}
          />
        </main>

        <Footer onNavigate={handleNavigate} />
      </div>
    </div>
  );
}
