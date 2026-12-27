'use client';
// Place panel (THEME.md §5.8), in Google's order: photo carousel, title block, tabs, action row, then sections.

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useMap } from 'react-map-gl/maplibre';
import { loadCell } from '@/lib/data';
import { cellsInBox, distance, fmtDistance } from '@/lib/geo';
import { areaHref, placeHref } from '@/lib/ids';
import { FAMILY_ICONS, type IconName } from '@/lib/icons';
import { displayName, googleMapsHref, kindLine, osmUrl, srcFor, type CellRec, type Place } from '@/lib/places';
import { addRecent } from '@/lib/recents';
import { directionsHref } from '@/lib/routing';
import { toggleSaved, useSaved } from '@/lib/saved';
import { FAMILY_COLORS } from '@/lib/theme';
import { useApp } from '@/components/shell/AppState';
import CommonsImg from '@/components/place/CommonsImg';
import Icon from '@/components/ui/Icon';
import MapPlaceholder from '@/components/place/MapPlaceholder';
import PhotoCarousel from '@/components/place/PhotoCarousel';
import ShareDialog from '@/components/ui/ShareDialog';
import { useToast } from '@/components/ui/Toast';
import { reducedMotion, viewPadding } from '@/components/shell/useLayout';
import { usePlaceLive } from '@/components/place/usePlaceLive';

type Tab = 'overview' | 'photos' | 'about';
type Near = CellRec & { d: number };

function InfoRow({ icon, children, onClick, href, label }: {
  icon: IconName; children: React.ReactNode; onClick?: () => void; href?: string; label?: string;
}) {
  const cls = 'flex min-h-12 w-full items-center gap-6 px-6 py-2 text-left text-fg t-body-md';
  const inner = <><Icon name={icon} className="text-primary" /><span className="min-w-0 flex-1">{children}</span></>;
  if (href) return <a href={href} target="_blank" rel="noopener" className={`${cls} hover:bg-surface-container`} aria-label={label}>{inner}</a>;
  if (onClick) return <button type="button" onClick={onClick} className={`${cls} hover:bg-surface-container`} aria-label={label}>{inner}</button>;
  return <div className={cls}>{inner}</div>;
}

/** Horizontal strip with Google-style round arrows that only show when there's more to scroll that way. */
function Scroller({ label, children, arrowTop = 46 }: { label: string; children: React.ReactNode; arrowTop?: number }) {
  const ref = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });
  const measure = () => {
    const el = ref.current;
    if (!el) return;
    const left = el.scrollLeft > 4, right = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    // Only update when something changed: a new object every time would re-render forever.
    setEdges((e) => (e.left === left && e.right === right ? e : { left, right }));
  };
  useEffect(() => { measure(); });
  const by = (dx: number) => ref.current?.scrollBy({ left: dx, behavior: reducedMotion() ? 'auto' : 'smooth' });
  const arrow = (dir: -1 | 1) => (
    <button type="button" tabIndex={-1} aria-hidden onClick={() => by(dir * 300)} style={{ top: arrowTop }}
      className={`absolute z-[1] hidden size-8 -translate-y-1/2 place-items-center rounded-full bg-surface text-fg shadow-e1 hover:bg-surface-dim md:grid ${dir < 0 ? 'left-2' : 'right-2'}`}>
      <Icon name={dir < 0 ? 'chevron_left' : 'chevron_right'} size={20} />
    </button>
  );
  return (
    <div className="relative">
      {edges.left && arrow(-1)}
      <ul ref={ref} onScroll={measure} aria-label={label} className="flex snap-x gap-3 overflow-x-auto scroll-smooth px-6 pb-2 [scrollbar-width:none]">{children}</ul>
      {edges.right && arrow(1)}
    </div>
  );
}

const Section = ({ title, action, children }: { title?: string; action?: React.ReactNode; children: React.ReactNode }) => (
  <section className="border-t border-outline py-3">
    {title && <div className="flex items-center justify-between px-6 pt-1 pb-2"><h2 className="t-title-md">{title}</h2>{action}</div>}
    {children}
  </section>
);

const HERO_PHOTO_M = 150;

export default function PlacePanel({ place }: { place: Place }) {
  const { meta, area, setSelected, setPanelTitle } = useApp();
  const { main } = useMap();
  const router = useRouter();
  const params = useSearchParams();
  const toast = useToast();
  const saved = useSaved().some((s) => s.id === place.id);
  const { wiki, region, slides, loadingPhotos } = usePlaceLive(place);
  const [tab, setTab] = useState<Tab>(() => params.get('tab') === 'photos' ? 'photos' : params.get('tab') === 'about' ? 'about' : 'overview');
  const [nearby, setNearby] = useState<Near[] | null>(null);
  const [sharing, setSharing] = useState(false);
  const [moreFacts, setMoreFacts] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const name = displayName(place);
  const href = placeHref(place.id, place.name, place.type);
  const coords = `${place.lat.toFixed(5)}, ${place.lon.toFixed(5)}`;
  const savedShape = { id: place.id, name, type: place.type, family: place.family, lon: place.lon, lat: place.lat, image: place.image };

  // Select on the map, bring it into view, remember it in Recents.
  useEffect(() => {
    setSelected({ lon: place.lon, lat: place.lat, f: place.family });
    setPanelTitle(name);
    const requested = params.get('tab');
    setTab(requested === 'photos' || requested === 'about' ? requested : 'overview');
    setMoreFacts(false);
    addRecent(savedShape);
    if (document.activeElement === document.body || !heading.current?.closest('article')?.contains(document.activeElement))
      heading.current?.focus({ preventScroll: true });
  }, [place.id, params]); // eslint-disable-line react-hooks/exhaustive-deps

  // Map readiness must never reset the active tab or move keyboard focus.
  useEffect(() => {
    const map = main?.getMap();
    if (!map) return;
    if (!map.getBounds().contains([place.lon, place.lat]) || map.getZoom() < 12) {
      const opts = { center: [place.lon, place.lat] as [number, number], zoom: Math.max(map.getZoom(), 15), padding: viewPadding() };
      if (reducedMotion()) map.jumpTo(opts); else map.flyTo({ ...opts, speed: 1.4 });
    }
  }, [place.id, main]); // eslint-disable-line react-hooks/exhaustive-deps

  // Esc closes the place (unless something on top handles it first).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('dialog[open],[role=menu]')) return;
      if (/^(INPUT|TEXTAREA)$/.test((e.target as HTMLElement).tagName)) return;
      router.push(area ? areaHref(area.osm) : '/');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [area, router]);

  // Nearby abandoned places within 30 km, photos first then nearest.
  useEffect(() => {
    if (!meta) return;
    let alive = true;
    setNearby(null);
    const pad = 0.3;
    const keys = cellsInBox([place.lon - pad, place.lat - pad, place.lon + pad, place.lat + pad], meta.cell, meta.cells);
    Promise.all(keys.map(loadCell))
      .then((cells) => {
        if (!alive) return;
        setNearby(cells.flat()
          .filter((r) => r[0] !== place.id)
          .map((r) => Object.assign([...r] as CellRec, { d: distance(place.lon, place.lat, r[1], r[2]) }))
          .filter((r) => r.d < 30000)
          .sort((a, b) => (b[5] ? 1 : 0) - (a[5] ? 1 : 0) || a.d - b.d)
          .slice(0, 12)
          .sort((a, b) => a.d - b.d));
      })
      .catch(() => alive && setNearby([]));
    return () => { alive = false; };
  }, [place.id, !!meta]); // eslint-disable-line react-hooks/exhaustive-deps

  const openPhoto = (i: number) => router.push(`${href}/photos?i=${i}`);
  // The hero shows only photos of (or right at) the place. Farther Commons photos were mostly of something else in
  // our sample, so they stay in the Photos strip and tab. Slides are sorted nearest first, so this is a prefix and
  // carousel indexes still match the photo viewer's.
  const hero = slides.filter((s) => s.dist === undefined || s.dist <= HERO_PHOTO_M);
  const copyCoords = () => navigator.clipboard.writeText(coords).then(() => toast('Coordinates copied'), () => toast('Couldn’t copy. Select the coordinates and copy them instead.'));
  const save = () => {
    toggleSaved(savedShape);
    toast(saved ? 'Removed from Saved' : 'Saved', { label: 'Undo', run: () => toggleSaved(savedShape) });
  };

  const tabs: [Tab, string][] = [['overview', 'Overview'], ['photos', 'Photos'], ['about', 'About']];
  const onTabKey = (e: React.KeyboardEvent, i: number) => {
    const next = e.key === 'ArrowRight' ? (i + 1) % 3 : e.key === 'ArrowLeft' ? (i + 2) % 3 : -1;
    if (next < 0) return;
    e.preventDefault();
    setTab(tabs[next][0]);
    document.getElementById(`tab-${tabs[next][0]}`)?.focus();
  };

  const actions: { label: string; icon: IconName; href?: string; onClick?: () => void; primary?: boolean; pressed?: boolean }[] = [
    { label: 'Directions', icon: 'directions', href: directionsHref(null, { label: name, lat: place.lat, lon: place.lon }), primary: true },
    { label: saved ? 'Saved' : 'Save', icon: 'bookmark', onClick: save, pressed: saved },
    { label: 'Nearby', icon: 'radar', href: `/nearby?at=${place.lat.toFixed(5)},${place.lon.toFixed(5)}` },
    { label: 'Share', icon: 'share', onClick: () => setSharing(true) },
  ];
  const facts = wiki?.extract;

  return (
    <article aria-labelledby="place-title" className="pb-8">
      {/* ① Photos: under the floating search box on desktop, like Google */}
      <div className="md:-mt-[72px]">
        {hero.length > 0 ? (
          <PhotoCarousel slides={hero} label={name} total={slides.length} onOpen={openPhoto} />
        ) : loadingPhotos ? (
          <div aria-hidden className="skeleton h-[240px] max-md:h-[clamp(112px,17dvh,180px)] !rounded-none" /> /* same height as photos or the band: no layout shift */
        ) : (
          <MapPlaceholder id={place.id} family={place.family} iconSize={48} className="h-[240px] max-md:h-auto max-md:py-2 w-full md:pt-[60px]">
            <span className="text-fg2 t-body-md">No photos of this place yet</span>
            {slides.length > 0 && (
              <button type="button" onClick={() => openPhoto(0)}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-outline bg-surface px-3 text-primary t-label-lg hover:bg-surface-container">
                <Icon name="photo_library" size={18} /> {slides.length} {slides.length === 1 ? 'photo' : 'photos'} nearby
              </button>
            )}
            <a href={googleMapsHref(place)} target="_blank" rel="noopener"
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-outline bg-surface px-3 text-primary t-label-lg hover:bg-surface-container">
              <Icon name="map" size={18} /> Look on Google Maps
            </a>
          </MapPlaceholder>
        )}
      </div>

      {/* ② Title block */}
      <header className="px-6 pt-5 pb-3 max-md:py-2">
        <h1 id="place-title" ref={heading} tabIndex={-1} className="t-title-lg outline-none">{name}</h1>
        <p className="mt-1 flex items-center gap-1.5 text-fg2 t-body-md">
          <Icon name={FAMILY_ICONS[place.family]} size={18} style={{ color: FAMILY_COLORS[place.family] }} />
          {kindLine(place.type, place.familyName)}
        </p>
        {region === undefined ? <span className="skeleton mt-2 block h-4 w-40" /> : region && <p className="mt-0.5 text-fg2 t-body-md">{region}</p>}
      </header>

      {/* ③ Tabs, sticky under the search box */}
      <div role="tablist" aria-label="Place details" className="sticky top-0 z-[2] flex border-b border-outline bg-surface px-3 md:top-0">
        {tabs.map(([id, label], i) => (
          <button key={id} id={`tab-${id}`} type="button" role="tab" aria-selected={tab === id} aria-controls={`panel-${id}`}
            tabIndex={tab === id ? 0 : -1} onClick={() => setTab(id)} onKeyDown={(e) => onTabKey(e, i)}
            className={`relative h-12 flex-1 t-label-lg ${tab === id ? 'text-primary' : 'text-fg2 hover:text-fg'}`}>
            {label}
            {tab === id && <span aria-hidden className="absolute inset-x-3 bottom-0 h-[3px] rounded-t-full bg-primary" />}
          </button>
        ))}
      </div>

      {/* ④ Actions */}
      <ul aria-label="Actions" className="flex justify-around overflow-x-auto px-3 pt-4 pb-3 max-md:py-1 [scrollbar-width:none]">
        {actions.map((a) => {
          const inner = (
            <>
              <span className={`grid size-10 place-items-center rounded-full ${a.primary ? 'bg-primary text-on-primary' : 'bg-primary-container text-on-primary-container'}`}>
                <Icon name={a.icon} size={20} fill={a.pressed || a.primary} />
              </span>
              <span className="text-primary t-label-md">{a.label}</span>
            </>
          );
          const cls = 'flex w-[72px] shrink-0 flex-col items-center gap-1.5 rounded-xl py-1 hover:bg-surface-container';
          return (
            <li key={a.label}>
              {a.href ? <Link href={a.href} className={cls}>{inner}</Link>
                : <button type="button" onClick={a.onClick} aria-pressed={a.pressed} className={cls}>{inner}</button>}
            </li>
          );
        })}
      </ul>

      <div id={`panel-${tab}`} role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === 'overview' && (
          <>
            {wiki?.description && (
              <Section>
                <button type="button" onClick={() => setTab('about')} className="flex w-full items-center gap-3 px-6 py-1 text-left t-body-md hover:bg-surface-container">
                  <span className="flex-1">{wiki.description.charAt(0).toUpperCase() + wiki.description.slice(1)}</span>
                  <Icon name="chevron_right" className="text-fg2" />
                </button>
              </Section>
            )}
            {wiki === undefined ? (
              <Section title="Quick facts"><div className="space-y-2 px-6"><span className="skeleton block h-4" /><span className="skeleton block h-4" /><span className="skeleton block h-4 w-2/3" /></div></Section>
            ) : facts && (
              <Section title="Quick facts">
                <p className={`px-6 t-body-md ${moreFacts ? '' : 'line-clamp-3'}`}>{facts}</p>
                <div className="flex gap-4 px-6 pt-1">
                  <button type="button" onClick={() => setMoreFacts((m) => !m)} className="text-primary t-label-lg hover:underline">{moreFacts ? 'Less' : 'More'}</button>
                  {wiki?.url && <a href={wiki.url} target="_blank" rel="noopener" className="text-primary t-label-lg hover:underline">Wikipedia</a>}
                </div>
              </Section>
            )}

            <Section>
              {region && <InfoRow icon="location_on">{region}</InfoRow>}
              <InfoRow icon="my_location" onClick={copyCoords} label={`Coordinates ${coords}. Copy`}>
                <span className="flex items-center justify-between gap-2">{coords}<Icon name="content_copy" size={18} className="text-fg2" /></span>
              </InfoRow>
              <InfoRow icon="public" href={osmUrl(place)} label="View on OpenStreetMap">OpenStreetMap</InfoRow>
              {place.geonames && <InfoRow icon="link" href={`https://www.geonames.org/${place.geonames}`} label="View on GeoNames">GeoNames</InfoRow>}
              <InfoRow icon="map" href={googleMapsHref(place)} label="Look on Google Maps (photos and reviews)">Google Maps · photos and reviews</InfoRow>
              {place.wikidata && <InfoRow icon="link" href={`https://www.wikidata.org/wiki/${place.wikidata}`} label="View on Wikidata">Wikidata · {place.wikidata}</InfoRow>}
              <InfoRow icon="edit" href={`https://www.openstreetmap.org/edit#map=19/${place.lat}/${place.lon}`} label="Suggest an edit on OpenStreetMap">Suggest an edit</InfoRow>
              <div className="flex gap-6 px-6 py-3 text-fg2 t-body-md">
                <Icon name="warning" />
                <span>Check access before visiting. Many abandoned sites are private land or structurally unsafe.</span>
              </div>
            </Section>

            {slides.length > 1 && (
              <Section title="Photos" action={<button type="button" onClick={() => setTab('photos')} className="text-primary t-label-lg hover:underline">See all</button>}>
                <Scroller label="Photos" arrowTop={60}>
                  {slides.slice(0, 8).map((s, i) => (
                    <li key={s.key} className="shrink-0 snap-start">
                      <button type="button" onClick={() => openPhoto(i)} aria-label={`Open photo ${i + 1}: ${s.alt}`} className="block overflow-hidden rounded-lg">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img {...srcFor(s.at, 120)} alt="" loading="lazy" decoding="async" className="size-[120px] bg-surface-dim object-cover transition-transform hover:scale-105" />
                      </button>
                    </li>
                  ))}
                </Scroller>
              </Section>
            )}

            <Section title="Nearby abandoned places"
              action={<Link href={`/nearby?at=${place.lat.toFixed(5)},${place.lon.toFixed(5)}`} className="text-primary t-label-lg hover:underline">View all</Link>}>
              {nearby === null ? (
                <div className="flex gap-3 px-6">{[0, 1].map((i) => <span key={i} className="skeleton block h-[200px] w-40 rounded-lg" />)}</div>
              ) : !nearby.length ? (
                <p className="px-6 text-fg2 t-body-md">Nothing else recorded within 30 km.</p>
              ) : (
                <Scroller label="Nearby abandoned places" arrowTop={55}>
                  {nearby.map((r) => {
                    const [type, fam] = meta!.types[r[3]];
                    return (
                      <li key={r[0]} className="w-40 shrink-0 snap-start">
                        <Link href={placeHref(r[0], r[4], type)} className="block rounded-lg hover:bg-surface-container">
                          {r[5] ? <CommonsImg img={r[5]} width={160} loading="lazy" className="h-[110px] w-full rounded-lg bg-surface-dim object-cover" />
                            : <MapPlaceholder id={r[0]} family={fam} className="h-[110px] w-full rounded-lg" />}
                          <span className="mt-2 line-clamp-2 t-label-lg">{r[4] || `Unnamed ${type}`}</span>
                          <span className="block truncate text-fg2 t-body-sm">{fmtDistance(r.d)} · {meta!.families[fam]}{!r[4] ? ` · ${r[2].toFixed(3)}, ${r[1].toFixed(3)}` : ''}</span>
                        </Link>
                      </li>
                    );
                  })}
                </Scroller>
              )}
            </Section>
          </>
        )}

        {tab === 'photos' && (
          loadingPhotos && !slides.length ? (
            <div className="grid grid-cols-2 gap-1 px-1 pt-1">{[0, 1, 2, 3].map((i) => <span key={i} className="skeleton block aspect-square !rounded-none" />)}</div>
          ) : !slides.length ? (
            <div className="flex flex-col items-center px-8 py-10 text-center">
              <Icon name="image" size={48} className="text-fg2" />
              <p className="mt-4 t-title-md">No photos yet</p>
              <p className="mt-1 text-fg2 t-body-md">There are no photos of this place or its surroundings on Wikimedia Commons.</p>
            </div>
          ) : (
            <>
              <ul className="grid grid-cols-2 gap-1 px-1 pt-1">
                {slides.map((s, i) => (
                  <li key={s.key}>
                    <button type="button" onClick={() => openPhoto(i)} aria-label={`Open photo ${i + 1}: ${s.alt}`} className="block w-full overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img {...srcFor(s.at, 200)} alt="" loading="lazy" decoding="async" className="aspect-square w-full bg-surface-dim object-cover transition-transform hover:scale-105" />
                    </button>
                  </li>
                ))}
              </ul>
              <p className="px-6 pt-3 text-fg2 t-body-sm">Geotagged photos from Wikimedia Commons, nearest first. Open one for its author and licence.</p>
            </>
          )
        )}

        {tab === 'about' && (
          <div className="py-2">
            {wiki?.extract && <Section title="About"><p className="px-6 t-body-md">{wiki.extract}</p></Section>}
            <Section title="Details">
              <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 px-6 t-body-md">
                <dt className="text-fg2">Type</dt><dd>{kindLine(place.type, place.type)}</dd>
                <dt className="text-fg2">Category</dt><dd>{place.familyName}</dd>
                {region && (<><dt className="text-fg2">Location</dt><dd>{region}</dd></>)}
                <dt className="text-fg2">Coordinates</dt><dd>{coords}</dd>
                {meta && (<><dt className="text-fg2">Data updated</dt><dd>{meta.updated}</dd></>)}
              </dl>
            </Section>
            <Section title="Sources">
              <InfoRow icon="public" href={osmUrl(place)}>OpenStreetMap</InfoRow>
              {place.geonames && <InfoRow icon="link" href={`https://www.geonames.org/${place.geonames}`}>GeoNames</InfoRow>}
              <InfoRow icon="map" href={googleMapsHref(place)}>Google Maps</InfoRow>
              {place.wikidata && <InfoRow icon="link" href={`https://www.wikidata.org/wiki/${place.wikidata}`}>Wikidata</InfoRow>}
              {wiki?.url && <InfoRow icon="open_in_new" href={wiki.url}>Wikipedia</InfoRow>}
              <InfoRow icon="edit" href={`https://www.openstreetmap.org/edit#map=19/${place.lat}/${place.lon}`}>Suggest an edit on OpenStreetMap</InfoRow>
            </Section>
          </div>
        )}
      </div>

      {sharing && <ShareDialog title={name} subtitle={region || kindLine(place.type, place.familyName)} image={slides[0]?.at(120)}
        url={window.location.origin + href} onClose={() => setSharing(false)} />}
    </article>
  );
}
