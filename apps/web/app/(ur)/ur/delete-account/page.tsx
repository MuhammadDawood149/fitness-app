import { DeleteAccount } from '@/components/Articles';
import { allTexts } from '@/lib/texts';

export const metadata = { title: allTexts.ur.nav.delete };

export default function Page() {
  return <DeleteAccount language="ur" />;
}
