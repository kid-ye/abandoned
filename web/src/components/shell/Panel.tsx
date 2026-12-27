'use client';
// Side panel (THEME.md §5.6): docked next to the rail on desktop, own scroll, collapse tab on its edge; the search box
// floats over its top and a surface bar fades in behind it once you scroll. Phones get the bottom sheet instead.

import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useApp } from '@/components/shell/AppState';
import { useSheet } from '@/components/shell/BottomSheet';
import Icon from '@/components/ui/Icon';
import { useIsDesktop, useIsMobile } from '@/components/shell/useLayout';

// Server HTML can't know the screen size, so on phones CSS makes this panel look like the half-open sheet until
// the sheet takes over after hydration: the page paints before any JS runs.
const PHONE_SSR = 'max-md:fixed max-md:inset-x-0 max-md:top-auto max-md:bottom-0 max-md:w-full max-md:translate-x-0 max-md:rounded-t-2xl max-md:z-[22]';

export default function Panel({ children }: { children: React.ReactNode }) {
  const mobile = useIsMobile();
  const desktop = useIsDesktop();
  const pathname = usePathname();
  const { panelOpen, setPanelOpen, sheetSnap, setSheetSnap, panelTitle } = useApp();
  const scroller = useRef<HTMLDivElement>(null);
  const scrollPositions = useRef(new Map<string, number>());
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const markHistoryNavigation = () => sessionStorage.setItem('lb-history-navigation', '1');
    window.addEventListener('popstate', markHistoryNavigation);
    return () => window.removeEventListener('popstate', markHistoryNavigation);
  }, []);

  // Opening a place, area or tool opens the panel; the home view and a dropped pin start with just the map (like Google).
  useEffect(() => {
    const home = pathname === '/';
    const pin = pathname === '/here'; // dropped pin: a card over the map first, like Google
    setPanelOpen(!home && !pin);
    setSheetSnap(home ? 'peek' : 'half');
    const saved = scrollPositions.current.get(pathname) ?? 0;
    requestAnimationFrame(() => scroller.current?.scrollTo({ top: saved }));
    setScrolled(saved > 8);
  }, [pathname, setPanelOpen, setSheetSnap]);

  const sheet = useSheet(mobile, sheetSnap, setSheetSnap, panelTitle);

  // One <aside> for both layouts, content div always second: switching to the phone sheet after hydration
  // keeps the page inside mounted (no second paint of the title and photo).
  return (
    <aside aria-label={sheet ? 'Places panel' : 'Side panel'} style={sheet?.style}
      className={sheet?.className ?? `absolute inset-y-0 z-10 bg-surface shadow-e2 transition-transform duration-[250ms] ease-emph ${desktop ? 'left-[72px] w-[408px]' : 'left-0 w-[360px]'} ${panelOpen ? 'max-md:h-1/2' : '-translate-x-[calc(100%+72px)] max-md:h-[140px]'} ${PHONE_SSR}`}>
      {sheet ? sheet.top : <div aria-hidden className={`pointer-events-none absolute inset-x-0 top-0 z-[1] h-[72px] bg-surface transition-opacity duration-150 ${scrolled ? 'opacity-100 shadow-e1' : 'opacity-0'}`} />}
      <div ref={scroller} id="panel-content" tabIndex={-1} inert={!sheet && !panelOpen}
        onScroll={sheet ? undefined : (e) => { const el = e.target as HTMLElement; scrollPositions.current.set(pathname, el.scrollTop); setScrolled(el.scrollTop > 8); }}
        className={sheet?.contentClass ?? 'h-full overflow-y-auto pt-[72px] outline-none max-md:pt-10 [scrollbar-width:thin]'}>
        {children}
      </div>
      {!sheet && (
        <button type="button" onClick={() => setPanelOpen(!panelOpen)} aria-expanded={panelOpen}
          aria-label={panelOpen ? 'Collapse side panel' : 'Expand side panel'}
          className={`group absolute top-1/2 left-full grid h-12 max-md:hidden w-6 -translate-y-1/2 place-items-center rounded-r-lg bg-surface text-fg2 shadow-e1 hover:text-fg ${panelOpen ? '' : 'translate-x-[72px]'}`}>
          <span aria-hidden className="pointer-events-none absolute left-full ml-2 hidden whitespace-nowrap rounded bg-inverse px-3 py-2 text-on-inverse t-label-md group-hover:block group-focus-visible:block">
            {panelOpen ? 'Hide places' : 'Show places'}
          </span>
          <Icon name={panelOpen ? 'chevron_left' : 'chevron_right'} size={20} />
        </button>
      )}
    </aside>
  );
}
