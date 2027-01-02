import type { ReactNode } from 'react';
import { metadataIn, Site } from '@/components/Site';

export { viewport } from '@/components/Site';
export const metadata = metadataIn('en');

export default function Layout({ children }: { children: ReactNode }) {
  return <Site language="en">{children}</Site>;
}
