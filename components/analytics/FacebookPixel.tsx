'use client';

import { useEffect } from 'react';
import Script from 'next/script';
import Cookies from 'js-cookie';
import { LoadOnInteraction } from './LoadOnInteraction';

const FB_EVENTS_SRC = 'https://connect.facebook.net/en_US/fbevents.js';

/**
 * The ID is interpolated into an inline <Script>, so anything but digits can
 * break the surrounding JavaScript. A literal `\n` inside the double quotes in
 * .env.local — which dotenv expands into a real newline — once produced
 * `fbq('init', '1388…` followed by a line break, an unterminated string that
 * threw "Invalid or unexpected token" on every page and took the pixel with it.
 * Trim, then verify, then use.
 */
// weblyx.cz uses its own pixel, fixed here so a stale NEXT_PUBLIC_FB_PIXEL_ID
// on Vercel cannot override it. seitelyx.de still reads the env variable.
const WEBLYX_CZ_PIXEL_ID = '1135496859350014';
const RAW_FB_PIXEL_ID = (
  process.env.NEXT_PUBLIC_DOMAIN === 'seitelyx.de'
    ? process.env.NEXT_PUBLIC_FB_PIXEL_ID || '883179307835842'
    : WEBLYX_CZ_PIXEL_ID
).trim();
const FB_PIXEL_ID = /^\d+$/.test(RAW_FB_PIXEL_ID) ? RAW_FB_PIXEL_ID : '';

export function FacebookPixel() {
  useEffect(() => {
    const checkAndUpdateConsent = () => {
      if (typeof window === 'undefined' || !window.fbq) return;

      const consent = Cookies.get('cookie-consent');
      if (consent) {
        try {
          const parsed = JSON.parse(consent);
          if (parsed.marketing === true) {
            window.fbq('consent', 'grant');
          }
        } catch {
          // Invalid cookie, keep revoked
        }
      }
    };

    // Check immediately and on cookie changes
    checkAndUpdateConsent();
    const interval = setInterval(checkAndUpdateConsent, 2000);

    // Stop polling once consent is granted
    const stopWhenGranted = setInterval(() => {
      const consent = Cookies.get('cookie-consent');
      if (consent) {
        try {
          const parsed = JSON.parse(consent);
          if (parsed.marketing === true) {
            clearInterval(interval);
            clearInterval(stopWhenGranted);
          }
        } catch {
          // keep polling
        }
      }
    }, 2000);

    return () => {
      clearInterval(interval);
      clearInterval(stopWhenGranted);
    };
  }, []);

  if (!FB_PIXEL_ID) return null;

  return (
    <>
      <Script
        id="facebook-pixel"
        strategy="afterInteractive"
        dangerouslySetInnerHTML={{
          __html: `
            !function(f,n)
            {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
            n.callMethod.apply(n,arguments):n.queue.push(arguments)};
            if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
            n.queue=[]}(window);
            fbq('consent', 'revoke');
            fbq('init', '${FB_PIXEL_ID}');
            fbq('track', 'PageView');
          `,
        }}
      />
      {/* The stub above queues every fbq() call; the library that replays
          them waits for the first interaction. See LoadOnInteraction. */}
      <LoadOnInteraction srcs={[FB_EVENTS_SRC]} />
    </>
  );
}

/**
 * Helper function to track Facebook Pixel events
 */
export function trackLeadEvent() {
  if (typeof window !== 'undefined' && window.fbq) {
    window.fbq('track', 'Lead');
  }
}

declare global {
  interface Window {
    fbq: any;
  }
}
