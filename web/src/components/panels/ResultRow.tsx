'use client';
// Result row (THEME.md §5.10): name, category glyph + type, optional meta line, 80 px thumbnail on the right.

import Link from 'next/link';
import { FAMILY_ICONS } from '@/lib/icons';
import { FAMILY_COLORS } from '@/lib/theme';
import CommonsImg from '@/components/place/CommonsImg';
import Icon from '@/components/ui/Icon';
import MapPlaceholder from '@/components/place/MapPlaceholder';

type RowProps = {
  href: string;
  name: string;
  kind: string;
  family: number;
  image?: string;
  meta?: string;
  onHover?: (on: boolean) => void;
  trailing?: React.ReactNode;
  index?: number;
};

export default function ResultRow({ href, name, kind, family, image, meta, onHover, trailing, index }: RowProps) {
  return (
    <li className="relative border-b border-outline last:border-b-0">
      <Link href={href} data-row={index}
        onMouseEnter={() => onHover?.(true)} onMouseLeave={() => onHover?.(false)}
        onFocus={() => onHover?.(true)} onBlur={() => onHover?.(false)}
        className="flex min-h-24 items-start gap-4 py-3 pr-6 pl-6 hover:bg-surface-container focus-visible:bg-surface-container">
        <span className="min-w-0 flex-1 pt-0.5">
          <span className="block text-fg t-title-md">{name}</span>
          <span className="mt-0.5 flex items-center gap-1.5 text-fg2 t-body-md">
            <Icon name={FAMILY_ICONS[family]} size={18} style={{ color: FAMILY_COLORS[family] }} />
            <span className="truncate">{kind}</span>
          </span>
          {meta && <span className="mt-0.5 block truncate text-fg2 t-body-md">{meta}</span>}
        </span>
        {image ? (
          <CommonsImg img={image} width={80} loading="lazy" className="size-20 shrink-0 rounded-lg bg-surface-dim object-cover" />
        ) : (
          <MapPlaceholder id={href} family={family} className="size-20 shrink-0 rounded-lg" />
        )}
      </Link>
      {trailing && <div className="absolute top-2 right-2">{trailing}</div>}
    </li>
  );
}

/** Skeleton rows while a list loads (THEME.md §5.17). */
export function RowSkeletons({ n = 4 }: { n?: number }) {
  return (
    <ul aria-hidden>
      {Array.from({ length: n }, (_, i) => (
        <li key={i} className="flex gap-4 border-b border-outline px-6 py-3">
          <span className="flex-1 space-y-2 pt-1"><span className="skeleton block h-4 w-3/5" /><span className="skeleton block h-3 w-2/5" /><span className="skeleton block h-3 w-1/3" /></span>
          <span className="skeleton block size-20 rounded-lg" />
        </li>
      ))}
    </ul>
  );
}
