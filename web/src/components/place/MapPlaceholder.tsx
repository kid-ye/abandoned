// Stand-in for a missing photo: a few faint "roads" drawn from the place id (same every time), tinted in the
// category colour, with the category glyph as the pin. Reads as "a spot on the map" rather than a grey box.

import { FAMILY_ICONS } from '@/lib/icons';
import { fnv1a } from '@/lib/ids';
import { FAMILY_COLORS } from '@/lib/theme';
import Icon from '@/components/ui/Icon';

function roads(seed: number): string {
  let s = seed || 1;
  const rnd = () => ((s = (s * 1103515245 + 12345) >>> 0) / 0xffffffff); // small LCG: deterministic per place
  const paths: string[] = [];
  for (let i = 0; i < 4; i++) {
    const horizontal = i % 2 === 0;
    const a = 10 + rnd() * 80, b = 10 + rnd() * 80, c = 10 + rnd() * 80;
    paths.push(horizontal ? `M-5 ${a} C30 ${b} 70 ${c} 105 ${b}` : `M${a} -5 C${b} 30 ${c} 70 ${b} 105`);
  }
  return paths.join(' ');
}

export default function MapPlaceholder({ id, family, iconSize = 32, className = '', children }: {
  id: string; family: number; iconSize?: number; className?: string; children?: React.ReactNode;
}) {
  const color = FAMILY_COLORS[family];
  return (
    <span aria-hidden={children ? undefined : true} className={`relative isolate grid place-items-center overflow-hidden ${className}`}
      style={{ background: `color-mix(in srgb, ${color} 12%, var(--surface-container))`, color }}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 -z-10 size-full">
        <path d={roads(fnv1a(id))} fill="none" stroke="currentColor" strokeOpacity={0.22} strokeWidth={2.5} strokeLinecap="round" />
      </svg>
      <span className="grid place-items-center gap-2">
        <Icon name={FAMILY_ICONS[family]} size={iconSize} />
        {children}
      </span>
    </span>
  );
}
