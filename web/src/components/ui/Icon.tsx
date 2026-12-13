import type { IconName } from '@/lib/icons';

/** Material Symbols Rounded glyph. Decorative by default; pass `label` when the icon carries meaning on its own. */
export default function Icon({ name, size = 24, fill = false, label, className = '', style }: {
  name: IconName; size?: number; fill?: boolean; label?: string; className?: string; style?: React.CSSProperties;
}) {
  return (
    <span
      className={`material-symbols-rounded inline-block shrink-0 select-none ${className}`}
      style={{ fontSize: size, width: size, height: size, lineHeight: 1, fontVariationSettings: `'FILL' ${fill ? 1 : 0}, 'opsz' ${size <= 20 ? 20 : 24}`, ...style }}
      aria-hidden={label ? undefined : true}
      role={label ? 'img' : undefined}
      aria-label={label}
    >
      {name}
    </span>
  );
}
