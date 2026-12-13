import type { Metadata } from 'next';
import SavedPanel from '@/components/panels/SavedPanel';

export const metadata: Metadata = { title: 'Recents' };

export default function Recents() {
  return <SavedPanel kind="recents" />;
}
