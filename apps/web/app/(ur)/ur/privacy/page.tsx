import { Legal } from '@/components/Articles';
import { allTexts } from '@/lib/texts';

export const metadata = { title: allTexts.ur.nav.privacy };

export default function Page() {
  return <Legal language="ur" name="privacy" />;
}
