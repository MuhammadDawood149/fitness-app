// The pages with text, in both languages.
import { legalHtml } from '@/lib/legal';
import { allTexts } from '@/lib/texts';
import type { Language } from '@/lib/texts';
import { DeleteForm } from './DeleteForm';

type Props = { language: Language };

export function Legal({ language, name }: Props & { name: 'privacy' | 'terms' }) {
  // Our own text from docs/legal, never something a user wrote.
  return <article dangerouslySetInnerHTML={{ __html: legalHtml(name, language) }} />;
}

export function Contact({ language }: Props) {
  const { contact } = allTexts[language];
  return (
    <article>
      <h1>{contact.title}</h1>
      <p>{contact.text}</p>
      <a className="button" href="https://github.com/MuhammadDawood149/fitness-app/issues">
        {contact.link}
      </a>
    </article>
  );
}

export function DeleteAccount({ language }: Props) {
  const t = allTexts[language].delete;
  return (
    <article>
      <h1>{t.title}</h1>
      <p>{t.text}</p>
      <p>{t.inApp}</p>
      <DeleteForm language={language} />
    </article>
  );
}
