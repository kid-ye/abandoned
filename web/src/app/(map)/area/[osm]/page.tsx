import { notFound } from 'next/navigation';
import AreaPanel from '@/components/panels/AreaPanel';
import { isAreaId } from '@/lib/ids';

export default async function AreaPage({ params }: { params: Promise<{ osm: string }> }) {
  const { osm } = await params;
  if (!isAreaId(osm)) notFound();
  return <AreaPanel osm={osm} />;
}
