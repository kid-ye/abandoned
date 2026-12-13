import type { Metadata } from 'next';
import { Suspense } from 'react';
import HerePanel from '@/components/panels/HerePanel';

export const metadata: Metadata = { title: 'What’s here' };

export default function Page() {
  return (
    <Suspense>
      <HerePanel />
    </Suspense>
  );
}
