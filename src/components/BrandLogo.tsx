import React, { useEffect, useState } from 'react';
import { SALON_INFO } from '../data/salonData';

interface BrandLogoProps {
  /** 'on-dark' renders luminous white logo with transparent alpha; 'on-light' renders charcoal ink with transparent alpha */
  tone: 'on-dark' | 'on-light';
  size?: 'header' | 'drawer' | 'footer';
  className?: string;
}

const LOGO_SRC = '/assets/aistudio/Screenshot_2026-12-22_152542_d8bf96d6.png';

interface ProcessedLogos {
  onDarkUrl: string;
  onLightUrl: string;
}

let cachedLogosPromise: Promise<ProcessedLogos> | null = null;

/**
 * Converts the monochrome salon logo PNG into crisp true-alpha dark & light variants
 * so it blends seamlessly over photography, frosted glass headers, and dark surfaces
 * with zero rectangular backdrop box.
 */
function loadTransparentLogos(): Promise<ProcessedLogos> {
  if (cachedLogosPromise) return cachedLogosPromise;

  cachedLogosPromise = new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const width = img.naturalWidth || img.width;
        const height = img.naturalHeight || img.height;

        const srcCanvas = document.createElement('canvas');
        srcCanvas.width = width;
        srcCanvas.height = height;
        const srcCtx = srcCanvas.getContext('2d');
        if (!srcCtx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }
        srcCtx.drawImage(img, 0, 0);
        const srcData = srcCtx.getImageData(0, 0, width, height);
        const pixels = srcData.data;

        const lightCanvas = document.createElement('canvas');
        lightCanvas.width = width;
        lightCanvas.height = height;
        const lightCtx = lightCanvas.getContext('2d')!;
        const lightImg = lightCtx.createImageData(width, height);

        const darkCanvas = document.createElement('canvas');
        darkCanvas.width = width;
        darkCanvas.height = height;
        const darkCtx = darkCanvas.getContext('2d')!;
        const darkImg = darkCtx.createImageData(width, height);

        for (let i = 0; i < pixels.length; i += 4) {
          const r = pixels[i];
          const g = pixels[i + 1];
          const b = pixels[i + 2];
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;

          // Map bright background pixels (>= 244) to fully transparent (alpha 0),
          // preserve the subtle 116 shading softly, and keep dark lettering crisp & solid.
          let alpha = 0;
          if (lum < 244) {
            if (lum < 155) {
              // Main script & serif lettering: full crisp opacity
              alpha = 255;
            } else {
              // Subtle 116 shading gradient: smooth soft translucency with zero hard edges
              const t = (244 - lum) / (244 - 155);
              alpha = Math.round(Math.pow(t, 1.35) * 215);
            }
          }

          // Light-surface variant: deep studio ink (#141517)
          lightImg.data[i] = 20;
          lightImg.data[i + 1] = 21;
          lightImg.data[i + 2] = 23;
          lightImg.data[i + 3] = alpha;

          // Dark-surface variant: luminous clean white (#FFFFFF)
          darkImg.data[i] = 255;
          darkImg.data[i + 1] = 255;
          darkImg.data[i + 2] = 255;
          // Keep subtle 116 halo slightly softer on photography so lettering leads cleanly
          darkImg.data[i + 3] = lum < 155 ? 255 : Math.round(alpha * 0.55);
        }

        lightCtx.putImageData(lightImg, 0, 0);
        darkCtx.putImageData(darkImg, 0, 0);

        resolve({
          onLightUrl: lightCanvas.toDataURL('image/png'),
          onDarkUrl: darkCanvas.toDataURL('image/png'),
        });
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => reject(new Error('Failed to load logo image'));
    img.src = LOGO_SRC;
  });

  return cachedLogosPromise;
}

export function BrandLogo({ tone, size = 'header', className = '' }: BrandLogoProps) {
  const [logos, setLogos] = useState<ProcessedLogos | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    loadTransparentLogos()
      .then((result) => {
        if (active) setLogos(result);
      })
      .catch(() => {
        if (active) setFailed(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const heightClass =
    size === 'footer'
      ? 'h-14 sm:h-16'
      : size === 'drawer'
        ? 'h-11'
        : 'h-11 sm:h-12 lg:h-[52px]';

  if (failed) {
    return (
      <span
        className={`font-serif text-2xl font-medium tracking-[-0.015em] whitespace-nowrap ${
          tone === 'on-dark' ? 'text-white' : 'text-[#141517]'
        } ${className}`}
      >
        {SALON_INFO.name}
      </span>
    );
  }

  const resolvedSrc = logos
    ? tone === 'on-dark'
      ? logos.onDarkUrl
      : logos.onLightUrl
    : LOGO_SRC;

  return (
    <span className={`inline-flex items-center shrink-0 select-none ${className}`}>
      <img
        src={resolvedSrc}
        alt={SALON_INFO.name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${heightClass} w-auto object-contain transition-opacity duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          !logos && tone === 'on-dark' ? 'invert mix-blend-screen' : ''
        } ${!logos && tone === 'on-light' ? 'mix-blend-multiply' : ''}`}
      />
    </span>
  );
}
