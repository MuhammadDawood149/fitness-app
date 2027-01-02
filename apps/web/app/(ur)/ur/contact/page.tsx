import { Contact } from '@/components/Articles';
import { allTexts } from '@/lib/texts';

export const metadata = { title: allTexts.ur.nav.contact };

export default function Page() {
  return <Contact language="ur" />;
}
