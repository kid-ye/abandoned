import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import AreaPanel from '@/components/panels/AreaPanel';
import { areaLabel } from '@/lib/data-server';
import { isAreaId } from '@/lib/ids';

type Props = { params: Promise<{ osm: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { osm } = await params;
  const label = isAreaId(osm) ? await areaLabel(osm) : null;
  return label ? { title: label, description: `Abandoned places in ${label}.` } : {};
}

export default async function AreaPage({ params }: Props) {
  const { osm } = await params;
  if (!isAreaId(osm)) notFound();
  return <AreaPanel osm={osm} />;
}
