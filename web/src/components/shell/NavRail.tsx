'use client';
// Desktop navigation rail (THEME.md §5.1): menu, Saved, Recents, the last few places, theme toggle.

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { placeHref } from '@/lib/ids';
import { FAMILY_ICONS } from '@/lib/icons';
import { useRecents } from '@/lib/recents';
import { FAMILY_COLORS } from '@/lib/theme';
import { useApp } from '@/components/shell/AppState';
import CommonsImg from '@/components/place/CommonsImg';
import Icon from '@/components/ui/Icon';

function RailItem({ href, icon, label, active, onClick }: { href?: string; icon: Parameters<typeof Icon>[0]['name']; label: string; active?: boolean; onClick?: () => void }) {
  const inner = (
    <>
      <span className={`grid h-8 w-14 place-items-center rounded-full transition-colors ${active ? 'bg-primary-container text-on-primary-container' : 'group-hover:bg-surface-dim'}`}>
        <Icon name={icon} fill={active} />
      </span>
      <span className="t-label-md">{label}</span>
    </>
  );
  const cls = 'group flex w-full flex-col items-center gap-1 py-1.5 text-fg';
  return href
    ? <Link href={href} className={cls} aria-current={active ? 'page' : undefined}>{inner}</Link>
    : <button type="button" onClick={onClick} className={cls}>{inner}</button>;
}

export default function NavRail() {
  const pathname = usePathname();
  const recents = useRecents().slice(0, 3);
  const { dark, setTheme, setMenuOpen } = useApp();

  return (
    <nav aria-label="Main" className="absolute inset-y-0 left-0 z-[25] flex w-[72px] flex-col items-center border-r border-outline bg-surface pt-3 pb-3">
      <button type="button" onClick={() => setMenuOpen(true)} aria-label="Menu" aria-haspopup="dialog"
        className="mb-3 grid size-12 place-items-center rounded-full text-fg hover:bg-surface-dim">
        <Icon name="menu" />
      </button>
      <RailItem href="/saved" icon="bookmark" label="Saved" active={pathname === '/saved'} />
      <RailItem href="/recents" icon="history" label="Recents" active={pathname === '/recents'} />
      {recents.length > 0 && <span aria-hidden className="my-2 h-px w-10 bg-outline" />}
      <ul aria-label="Recent places" className="flex w-full flex-col gap-1">
        {recents.map((r) => (
          <li key={r.id}>
            <Link href={placeHref(r.id, r.name, r.type)} className="flex flex-col items-center gap-1 px-1 py-1 text-fg hover:bg-surface-dim">
              {r.image
                ? <CommonsImg img={r.image} width={40} className="size-10 rounded-lg bg-surface-dim object-cover" />
                : <span className="grid size-10 place-items-center rounded-lg text-white" style={{ background: FAMILY_COLORS[r.family] }}><Icon name={FAMILY_ICONS[r.family]} size={20} /></span>}
              <span className="line-clamp-2 w-full text-center break-words t-label-md !text-[11px] !leading-[13px]">{r.name}</span>
            </Link>
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => setTheme(dark ? 'light' : 'dark')} aria-label={dark ? 'Use light theme' : 'Use dark theme'}
        title={dark ? 'Light theme' : 'Dark theme'} className="mt-auto grid size-12 place-items-center rounded-full text-fg2 hover:bg-surface-dim hover:text-fg">
        <Icon name={dark ? 'light_mode' : 'dark_mode'} />
      </button>
    </nav>
  );
}
