import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import PlacePanel from '@/components/place/PlacePanel';
import { loadPlace } from '@/lib/data-server';
import { idFromSlug, placeHref } from '@/lib/ids';
import { commonsThumb, displayName, typeLabel } from '@/lib/places';

type Props = { params: Promise<{ slug: string }> };

async function fromSlug(slug: string) {
  const id = idFromSlug(slug);
  return id ? loadPlace(id) : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const place = await fromSlug((await params).slug);
  if (!place) return { title: 'Place not found' };
  const title = displayName(place);
  const description = `${typeLabel(place.type)} · ${place.familyName}. An abandoned place at ${place.lat.toFixed(4)}, ${place.lon.toFixed(4)}, on Left Behind.`;
  const images = place.image ? [commonsThumb(place.image, 1200)] : [];
  return {
    title,
    description,
    alternates: { canonical: placeHref(place.id, place.name, place.type) },
    openGraph: { title, description, images },
    twitter: { card: images.length ? 'summary_large_image' : 'summary', title, description, images },
  };
}

export default async function PlacePage({ params }: Props) {
  const place = await fromSlug((await params).slug);
  if (!place) notFound();
  return <PlacePanel place={place} />;
}
