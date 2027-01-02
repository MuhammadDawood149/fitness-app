import { Legal } from '@/components/Articles';
import { allTexts } from '@/lib/texts';

export const metadata = { title: allTexts.en.nav.terms };

export default function Page() {
  return <Legal language="en" name="terms" />;
}
