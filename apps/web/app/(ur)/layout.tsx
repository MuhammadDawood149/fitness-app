import type { ReactNode } from 'react';
import { metadataIn, Site } from '@/components/Site';

export { viewport } from '@/components/Site';
export const metadata = metadataIn('ur');

export default function Layout({ children }: { children: ReactNode }) {
  return <Site language="ur">{children}</Site>;
}
