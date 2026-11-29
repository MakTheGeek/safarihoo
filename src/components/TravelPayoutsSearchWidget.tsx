import React, { useEffect, useRef } from 'react';
import { useLanguage } from '../context/LanguageContext';

const getFlightWidgetSrc = (locale: string) =>
  `https://tpemd.com/content?currency=usd&trs=429016&shmarker=569298&show_hotels=false&powered_by=false&locale=${locale}&searchUrl=www.aviasales.com%2Fsearch&primary_override=%2332a8dd&color_button=&color_icons=%230D0D0Eff&dark=%23262626&light=%23FFFFFFFf&secondary=%23FFFFFFFf&special=%23C4C4C4&color_focused=%2332a8dd&border_radius=0&no_labels=true&plain=true&promo_id=7879&campaign_id=100`;

const STAGE_HIDDEN_CSS =
  'position:fixed;left:-9999px;top:0;width:min(976px,calc(100vw - 24px));min-height:140px;opacity:0;pointer-events:none;z-index:-1;';
const STAGE_VISIBLE_CSS =
  'position:relative;left:auto;top:auto;width:100%;min-height:140px;opacity:1;pointer-events:auto;z-index:10;';

export const TravelPayoutsSearchWidget: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const { language } = useLanguage();
  const locale = language === 'FR' ? 'fr' : 'en';

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const triggerResizes = () => {
      window.dispatchEvent(new Event('resize'));
      setTimeout(() => window.dispatchEvent(new Event('resize')), 40);
      setTimeout(() => window.dispatchEvent(new Event('resize')), 150);
    };

    const hasRenderedContent = (el: HTMLElement) =>
      Array.from(el.children).some((child) => child.tagName !== 'SCRIPT');

    const stage = document.getElementById('tp-flight-preload-stage');
    const canAdoptPreloadStage =
      Boolean(stage) &&
      stage!.getAttribute('data-retired') !== 'true' &&
      stage!.getAttribute('data-locale') === locale;

    let observer: MutationObserver | null = null;
    let fallbackTimer: ReturnType<typeof setTimeout> | null = null;

    const markReady = () => {
      triggerResizes();
      window.dispatchEvent(new CustomEvent('tp-flight-widget-ready', { detail: { locale } }));
    };

    const onPreloadReady = (ev: Event) => {
      const detail = (ev as CustomEvent<{ locale?: string }>).detail;
      if (!detail?.locale || detail.locale === locale) {
        markReady();
      }
    };

    if (canAdoptPreloadStage && stage) {
      stage.style.cssText = STAGE_VISIBLE_CSS;
      stage.removeAttribute('aria-hidden');
      container.innerHTML = '';
      container.appendChild(stage);

      if (hasRenderedContent(stage) || (window as any).__TP_FLIGHT_PRELOAD_READY__ === locale) {
        triggerResizes();
      } else {
        window.addEventListener('tp-flight-widget-ready', onPreloadReady);
        observer = new MutationObserver(() => {
          if (hasRenderedContent(stage)) {
            markReady();
            observer?.disconnect();
          }
        });
        observer.observe(stage, { childList: true, subtree: true });
      }

      fallbackTimer = setTimeout(() => {
        triggerResizes();
      }, 4500);

      return () => {
        if (fallbackTimer) clearTimeout(fallbackTimer);
        window.removeEventListener('tp-flight-widget-ready', onPreloadReady);
        observer?.disconnect();
        if (stage.parentElement === container && stage.getAttribute('data-retired') !== 'true') {
          stage.style.cssText = STAGE_HIDDEN_CSS;
          stage.setAttribute('aria-hidden', 'true');
          document.body.appendChild(stage);
        }
      };
    }

    // Retire the initial preloaded stage if switching to another language
    if (stage && stage.getAttribute('data-retired') !== 'true') {
      stage.setAttribute('data-retired', 'true');
      stage.style.cssText = STAGE_HIDDEN_CSS;
      stage.setAttribute('aria-hidden', 'true');
      stage.innerHTML = '';
      document.body.appendChild(stage);
    }

    // Reset TravelPayouts singletons so language changes take effect cleanly
    try {
      if (typeof window !== 'undefined') {
        delete (window as any).CASCOON_GLOBAL;
        delete (window as any).TP_POWERED_BY;
        document.querySelector('#cascoon-style-css')?.remove();
      }
    } catch {
      // Ignore cleanup errors
    }

    container.innerHTML = '';

    const widgetDiv = document.createElement('div');
    widgetDiv.className = 'safarihoo-flight-widget';
    widgetDiv.style.width = '100%';
    widgetDiv.style.minHeight = '140px';

    observer = new MutationObserver(() => {
      if (hasRenderedContent(widgetDiv)) {
        markReady();
        observer?.disconnect();
      }
    });
    observer.observe(widgetDiv, { childList: true, subtree: true });

    const script = document.createElement('script');
    script.src = getFlightWidgetSrc(locale);
    script.async = true;
    script.charset = 'utf-8';
    script.setAttribute('fetchpriority', 'high');
    script.onload = () => {
      markReady();
    };

    widgetDiv.appendChild(script);
    container.appendChild(widgetDiv);

    fallbackTimer = setTimeout(() => {
      triggerResizes();
    }, 4500);

    return () => {
      if (fallbackTimer) clearTimeout(fallbackTimer);
      observer?.disconnect();
    };
  }, [locale]);

  return (
    <div
      id="travelpayouts-search-container"
      className="w-full my-2 sm:my-3 relative z-20 select-none min-h-[140px]"
    >
      <div
        key={`flight-widget-${locale}`}
        ref={containerRef}
        id="safarihoo-flight-widget-container"
        className="w-full relative z-10 min-h-[140px]"
      />
    </div>
  );
};
