import type { Metadata } from 'next';
import SavedPanel from '@/components/panels/SavedPanel';

export const metadata: Metadata = { title: 'Saved places' };

export default function Saved() {
  return <SavedPanel />;
}
