import { texts } from '@/lib/texts';

export const metadata = { title: texts.nav.contact };

export default function Contact() {
  const { contact } = texts;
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
