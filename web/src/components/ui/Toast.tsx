'use client';
// Snackbars (THEME.md §5.16): dark pill, optional action, 4 s. Bottom-left beside the panel on desktop,
// bottom-centre above the sheet on phones.

import { createContext, useEffect, useCallback, useContext, useRef, useState } from 'react';
import { useApp } from '@/components/shell/AppState';
import { PANEL_WIDTH, PANEL_WIDTH_TABLET, RAIL_WIDTH, useIsDesktop, useIsMobile } from '@/components/shell/useLayout';

type Toast = { id: number; text: string; action?: { label: string; run: () => void } };
const Ctx = createContext<(text: string, action?: Toast['action']) => void>(() => {});

export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const show = useCallback((text: string, action?: Toast['action']) => {
    clearTimeout(timer.current);
    setToast({ id: Date.now(), text, action });
    timer.current = setTimeout(() => setToast(null), 4000);
  }, []);
  return (
    <Ctx.Provider value={show}>
      {children}
      <ToastView toast={toast} onDone={() => setToast(null)} />
    </Ctx.Provider>
  );
}

function ToastView({ toast, onDone }: { toast: Toast | null; onDone: () => void }) {
  const { panelOpen, sheetSnap } = useApp();
  const mobile = useIsMobile();
  const desktop = useIsDesktop();
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (!mobile || !toast) return;
    const panel = document.getElementById('panel-content')?.parentElement;
    if (!panel) { setHeight(0); return; }
    const measure = () => setHeight(panel.offsetHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(panel);
    return () => observer.disconnect();
  }, [mobile, toast, sheetSnap]);
  // From the layout hooks, not window: the server and the first client render must agree.
  const left = mobile ? undefined : (panelOpen ? (desktop ? RAIL_WIDTH + PANEL_WIDTH : PANEL_WIDTH_TABLET) : desktop ? RAIL_WIDTH : 0) + 24;
  return (
    <div role="status" aria-live="polite"
      className={`pointer-events-none fixed z-[60] ${mobile ? 'inset-x-4 flex justify-center' : 'bottom-6'}`}
      style={mobile ? { bottom: sheetSnap === 'full' ? 'max(16px, env(safe-area-inset-bottom))' : `min(${height + 12}px, 100dvh - 100px)` } : { left }}>
      {toast && (
        <div key={toast.id} className="pointer-events-auto flex min-h-12 max-w-[560px] items-center gap-4 rounded-md bg-inverse py-2 pr-2 pl-4 text-on-inverse shadow-e3 t-body-md">
          <span className="flex-1">{toast.text}</span>
          {toast.action && (
            <button type="button" onClick={() => { toast.action!.run(); onDone(); }}
              className="rounded px-3 py-2 font-medium text-[#A8C7FA] t-label-lg hover:bg-white/10">
              {toast.action.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
