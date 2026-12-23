import React from 'react';
import { SALON_INFO } from '../data/salonData';
import { BrandLogo } from './BrandLogo';

interface FooterProps {
  onNavigate: (sectionId: string) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    e.preventDefault();
    onNavigate(id);
  };

  return (
    <footer className="bg-[#111214] text-white/80 border-t border-white/10">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-14 sm:py-16">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-white/12">
          <div className="md:col-span-5">
            <a
              href="#top"
              onClick={(e) => handleClick(e, 'top')}
              aria-label={SALON_INFO.name}
              className="inline-flex items-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white rounded-[6px]"
            >
              <BrandLogo tone="on-dark" size="footer" />
            </a>
            <p className="mt-4 max-w-[36ch] text-[14px] leading-[1.6] text-white/65">
              Precision cuts, dimensional color, and restorative botanical scalp rituals in
              downtown Garrett, Indiana.
            </p>
          </div>

          <div className="md:col-span-4 text-[14px] space-y-1.5">
            <p className="font-medium text-white mb-2">Salon &amp; Hours</p>
            <p className="text-white/70">{SALON_INFO.address}</p>
            <p className="text-white/70 tabular-nums">{SALON_INFO.hoursSummary}</p>
            <p className="text-white/55">{SALON_INFO.closedNote}</p>
            <p className="pt-2 text-white/80 tabular-nums">
              {SALON_INFO.phone} · {SALON_INFO.email}
            </p>
          </div>

          <div className="md:col-span-3 text-[14px]">
            <p className="font-medium text-white mb-2">Explore</p>
            <ul className="space-y-2">
              {[
                { id: 'services', label: 'Service Menu' },
                { id: 'gallery', label: 'Salon Lookbook' },
                { id: 'testimonials', label: 'Client Impressions' },
                { id: 'booking', label: 'Online Booking' },
              ].map((item) => (
                <li key={item.id}>
                  <a
                    href={`#${item.id}`}
                    onClick={(e) => handleClick(e, item.id)}
                    className="inline-block py-0.5 text-white/70 hover:text-white transition-colors"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="pt-7 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[13px] text-white/50">
          <p>© {new Date().getFullYear()} {SALON_INFO.name}. All rights reserved.</p>
          <p>{SALON_INFO.neighborhood} · By Appointment</p>
        </div>
      </div>
    </footer>
  );
}
