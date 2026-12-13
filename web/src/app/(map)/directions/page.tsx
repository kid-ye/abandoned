import type { Metadata } from 'next';
import { Suspense } from 'react';
import DirectionsPanel from '@/components/panels/DirectionsPanel';

export const metadata: Metadata = { title: 'Directions' };

export default function Page() {
  return (
    <Suspense>
      <DirectionsPanel />
    </Suspense>
  );
}
