import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import PhotoViewer from '@/components/place/PhotoViewer';
import { loadPlace } from '@/lib/data-server';
import { idFromSlug } from '@/lib/ids';
import { displayName } from '@/lib/places';

type Props = { params: Promise<{ slug: string }> };

async function fromSlug(slug: string) {
  const id = idFromSlug(slug);
  return id ? loadPlace(id) : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const place = await fromSlug((await params).slug);
  return { title: place ? `Photos of ${displayName(place)}` : 'Place not found' };
}

export default async function PhotosPage({ params }: Props) {
  const place = await fromSlug((await params).slug);
  if (!place) notFound();
  return (
    <Suspense>
      <PhotoViewer place={place} />
    </Suspense>
  );
}
