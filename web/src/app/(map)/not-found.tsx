import Link from 'next/link';
import Icon from '@/components/ui/Icon';

export default function NotFound() {
  return (
    <div className="flex flex-col items-center px-8 py-10 text-center">
      <Icon name="location_on" size={48} className="text-fg2" />
      <h1 className="mt-4 t-title-md">Place not found</h1>
      <p className="mt-1 text-fg2 t-body-md">This link doesn&apos;t match any place on the map. It may have been removed in a data update.</p>
      <Link href="/" className="mt-5 flex h-10 items-center rounded-full bg-primary px-6 text-on-primary t-label-lg">Back to the map</Link>
    </div>
  );
}
