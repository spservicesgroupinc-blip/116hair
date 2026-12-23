import React, { useEffect, useRef, useState } from 'react';
import { Scissors } from 'lucide-react';

interface RevealOnScrollProps {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
}

/**
 * Smooth compositor-only scroll reveal (opacity + translate3d).
 * Falls back immediately to visible when prefers-reduced-motion is enabled
 * or IntersectionObserver is unavailable so content is never stuck hidden.
 */
export function RevealOnScroll({
  children,
  className = '',
  delayMs = 0,
}: RevealOnScrollProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') {
      setVisible(true);
      return;
    }

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || !('IntersectionObserver' in window)) {
      setVisible(true);
      return;
    }

    const node = ref.current;
    if (!node) return;

    const checkVisible = () => {
      const rect = node.getBoundingClientRect();
      if (rect.top <= window.innerHeight + 120) {
        setVisible(true);
        return true;
      }
      return false;
    };

    if (checkVisible()) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.01, rootMargin: '120px 0px 140px 0px' }
    );

    const onScroll = () => {
      if (checkVisible()) {
        observer.disconnect();
        window.removeEventListener('scroll', onScroll);
      }
    };

    observer.observe(node);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  return (
    <div
      ref={ref}
      className={`reveal-base ${visible ? 'reveal-visible' : ''} ${className}`}
      style={delayMs > 0 ? { transitionDelay: `${delayMs}ms` } : undefined}
    >
      {children}
    </div>
  );
}

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  loading?: 'eager' | 'lazy';
}

/**
 * Zero-Broken-Image wrapper: always includes referrerPolicy="no-referrer",
 * descriptive alt text, and a styled editorial fallback if image loading fails.
 */
export function ResilientImage({
  src,
  alt,
  className = '',
  fallbackTitle = 'One Sixteen Hair Salon',
  loading = 'eager',
}: ResilientImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#1C1E21] via-[#26292E] to-[#172622] text-[#E4E4DF] p-8 text-center ${className}`}
      >
        <Scissors className="w-7 h-7 stroke-[1.5] text-[#A8B5AE] mb-3" aria-hidden="true" />
        <span className="font-serif text-xl tracking-tight">{fallbackTitle}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
