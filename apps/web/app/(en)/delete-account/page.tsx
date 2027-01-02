import { DeleteAccount } from '@/components/Articles';
import { allTexts } from '@/lib/texts';

export const metadata = { title: allTexts.en.nav.delete };

export default function Page() {
  return <DeleteAccount language="en" />;
}
