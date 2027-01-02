import { legalHtml } from '@/lib/legal';
import { texts } from '@/lib/texts';

export const metadata = { title: texts.nav.privacy };

export default function Page() {
  // Our own text from docs/legal, never something a user wrote.
  return <article dangerouslySetInnerHTML={{ __html: legalHtml('privacy') }} />;
}
