'use client';
// Category filter chips over the map (THEME.md §5.3). Google model: nothing selected = everything shown;
// tap to show only that category, tap more to add. Counts follow the current view or area.

import { useEffect, useRef, useState } from 'react';
import { FAMILY_ICONS } from '@/lib/icons';
import { FAMILY_COLORS } from '@/lib/theme';
import { useApp } from '@/components/shell/AppState';
import Icon from '@/components/ui/Icon';

export default function Chips() {
  const { meta, active, toggleFamily, resetFamilies, counts } = useApp();
  const scroller = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });

  const measure = () => {
    const el = scroller.current;
    if (!el) return;
    const left = el.scrollLeft > 4, right = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    setEdges((e) => (e.left === left && e.right === right ? e : { left, right }));
  };
  useEffect(() => {
    measure();
    window.addEventListener('resize', measure);
    const observer = new ResizeObserver(measure);
    if (scroller.current) observer.observe(scroller.current);
    return () => { window.removeEventListener('resize', measure); observer.disconnect(); };
  }, [meta, counts, active]);

  if (!meta) return null;
  const scrollBy = (dx: number) => scroller.current?.scrollBy({ left: dx, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  const arrow = (dir: 'left' | 'right') => (
    <button type="button" aria-label={dir === 'left' ? 'Scroll filters left' : 'Scroll filters right'} tabIndex={-1}
      onClick={() => scrollBy(dir === 'left' ? -240 : 240)}
      className={`absolute top-0 z-[1] grid size-8 max-md:size-11 place-items-center rounded-full bg-surface text-fg shadow-e1 hover:bg-surface-dim ${dir === 'left' ? 'left-0' : 'right-0'}`}>
      <Icon name={dir === 'left' ? 'chevron_left' : 'chevron_right'} size={20} />
    </button>
  );
  const mask = `linear-gradient(to right, ${edges.left ? 'transparent, #000 40px' : '#000'}, ${edges.right ? '#000 calc(100% - 40px), transparent' : '#000'})`;

  return (
    <div className="relative flex items-start gap-1">
      {active.length > 0 && (
        <button type="button" onClick={resetFamilies}
          className="flex h-8 shrink-0 items-center gap-1 rounded-full bg-surface pr-3 pl-2 text-fg shadow-e1 t-label-lg hover:bg-surface-dim max-md:h-11">
          <Icon name="close" size={18} /> Clear
        </button>
      )}
      <div className="relative min-w-0 flex-1">
        {edges.left && arrow('left')}
        <ul ref={scroller} onScroll={measure} aria-label="Filter by type of place"
          className="flex scroll-px-12 gap-2 overflow-x-auto px-1 pb-2 [scrollbar-width:none]" style={{ maskImage: mask, WebkitMaskImage: mask }}>
          {meta.families.map((f, i) => {
            const on = active.includes(i);
            return (
              <li key={f} className="shrink-0">
                <button type="button" aria-pressed={on} onClick={() => toggleFamily(i)}
                  className={`flex h-8 max-md:h-11 items-center gap-1.5 rounded-full pr-3 pl-2 whitespace-nowrap shadow-e1 t-label-lg transition-colors ${
                    on ? 'bg-primary-container text-on-primary-container' : 'bg-surface text-fg hover:bg-surface-dim'}`}>
                  {on ? <Icon name="check" size={18} /> : <Icon name={FAMILY_ICONS[i]} size={18} style={{ color: FAMILY_COLORS[i] }} />}
                  {f}
                  {counts && <span className={`t-body-sm ${on ? '' : 'text-fg2'}`}>{counts[i].toLocaleString()}</span>}
                </button>
              </li>
            );
          })}
        </ul>
        {edges.right && arrow('right')}
      </div>
    </div>
  );
}
