'use client';
// The persistent map screen (THEME.md §4): rail + docked panel + floating search + chips + controls.
// Pages render into the panel, so the map stays loaded while you move between places and areas.

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { MapProvider } from 'react-map-gl/maplibre';
import { AppStateProvider, useApp } from '@/components/shell/AppState';
import Chips from '@/components/map/Chips';
import Icon from '@/components/ui/Icon';
import MainMenu from '@/components/shell/MainMenu';
import { ZoomLocate } from '@/components/map/MapControls';
import MeasureBar from '@/components/map/MeasureBar';
import NavRail from '@/components/shell/NavRail';
import Panel from '@/components/shell/Panel';
import SearchBox from '@/components/shell/SearchBox';
import { ToastProvider } from '@/components/ui/Toast';
import { PANEL_WIDTH, PANEL_WIDTH_TABLET, RAIL_WIDTH, useIsDesktop, useIsMobile } from '@/components/shell/useLayout';

const MapView = dynamic(() => import('@/components/map/MapView'), { ssr: false });

/** True once the page's own HTML images (the place photo) have loaded, so map code and tiles don't compete with them. */
function usePageLoaded() {
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if (document.readyState === 'complete') return setLoaded(true);
    const on = () => setLoaded(true);
    // A stalled remote photo must not block the interactive map indefinitely.
    const timer = window.setTimeout(on, 1500);
    window.addEventListener('load', on, { once: true });
    return () => { window.clearTimeout(timer); window.removeEventListener('load', on); };
  }, []);
  return loaded;
}

function Screen({ children }: { children: React.ReactNode }) {
  const { panelOpen, sheetSnap, menuOpen, setMenuOpen, searchHerePending, searchHere } = useApp();
  const pathname = usePathname();
  const desktop = useIsDesktop();
  const mobile = useIsMobile();
  const rail = desktop ? RAIL_WIDTH : 0;
  const panelW = desktop ? PANEL_WIDTH : PANEL_WIDTH_TABLET;
  const searchW = panelW - 32;
  const chipsLeft = panelOpen ? rail + panelW + 16 : rail + 16 + searchW + 12;
  const controlsHidden = mobile && sheetSnap !== 'peek';
  const mapOn = usePageLoaded();

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-surface-dim">
      <a href="#panel-content"
        className="absolute top-2 left-2 z-[70] -translate-y-24 rounded-md bg-primary px-4 py-2 text-on-primary t-label-lg focus:translate-y-0">
        Skip to list of places
      </a>
      {/* Tab order like Google's: search → rail → panel → chips → map controls → map (the map still draws underneath). */}
      <div className="absolute z-20" style={mobile ? { top: 'max(12px, env(safe-area-inset-top))', left: 12, right: 12 } : { top: 12, left: rail + 16, width: searchW }}>
        <SearchBox />
      </div>
      {desktop && <NavRail />}
      <Panel>{children}</Panel>
      <div inert={mobile && sheetSnap === 'full'} className={`absolute z-[5] transition-[left,opacity] duration-[250ms] ease-emph ${mobile && sheetSnap === 'full' ? 'pointer-events-none opacity-0' : ''}`}
        style={mobile ? { top: 'calc(max(12px, env(safe-area-inset-top)) + 58px)', left: 8, right: 0 } : { top: 20, left: chipsLeft, right: 12 }}>
        <Chips />
      </div>

      {searchHerePending && pathname === '/' && (
        <button type="button" onClick={searchHere}
          className="absolute z-[6] flex h-9 -translate-x-1/2 items-center gap-2 rounded-full bg-surface pr-4 pl-3 text-primary shadow-e2 t-label-lg hover:bg-surface-dim"
          style={{ top: mobile ? 118 : 68, left: mobile ? '50%' : `calc(${panelOpen ? rail + panelW : rail}px + (100% - ${panelOpen ? rail + panelW : rail}px) / 2)` }}>
          <Icon name="search" size={18} /> Search this area
        </button>
      )}

      <div inert={controlsHidden} className={`absolute right-3 z-[5] transition-opacity duration-200 ${controlsHidden ? 'pointer-events-none opacity-0' : ''}`}
        style={{ bottom: mobile ? 152 : 36 }}>
        <ZoomLocate />
      </div>

      <MeasureBar />
      {mapOn && <MapView />}
      {menuOpen && <MainMenu onClose={() => setMenuOpen(false)} />}
    </div>
  );
}

export default function Shell({ children }: { children: React.ReactNode }) {
  return (
    <MapProvider>
      <AppStateProvider>
        <ToastProvider>
          <Screen>{children}</Screen>
        </ToastProvider>
      </AppStateProvider>
    </MapProvider>
  );
}
