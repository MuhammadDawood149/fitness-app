import { texts } from '@/lib/texts';
import { DeleteForm } from './DeleteForm';

export const metadata = { title: texts.nav.delete };

export default function DeleteAccount() {
  return (
    <article>
      <h1>{texts.delete.title}</h1>
      <p>{texts.delete.text}</p>
      <p>{texts.delete.inApp}</p>
      <DeleteForm />
    </article>
  );
}
