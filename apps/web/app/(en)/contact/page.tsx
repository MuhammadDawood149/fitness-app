import { Contact } from '@/components/Articles';
import { allTexts } from '@/lib/texts';

export const metadata = { title: allTexts.en.nav.contact };

export default function Page() {
  return <Contact language="en" />;
}
