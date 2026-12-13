import type { Metadata } from 'next';
import { Suspense } from 'react';
import NearbyPanel from '@/components/panels/NearbyPanel';

export const metadata: Metadata = { title: 'Abandoned places nearby' };

export default function Page() {
  return (
    <Suspense>
      <NearbyPanel />
    </Suspense>
  );
}
