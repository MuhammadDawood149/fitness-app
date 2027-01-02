import Image from 'next/image';
import { allTexts } from '@/lib/texts';
import type { Language } from '@/lib/texts';

const PLAY_URL = process.env.NEXT_PUBLIC_PLAY_URL;

export function Home({ language }: { language: Language }) {
  const { home } = allTexts[language];
  return (
    <>
      <section className="start">
        <h1>{home.title}</h1>
        <p>{home.text}</p>
        {PLAY_URL ? (
          <a className="button" href={PLAY_URL}>
            {home.play}
          </a>
        ) : (
          <p className="soon">{home.soon}</p>
        )}
      </section>
      <section className="screens">
        {home.screens.map(([name, alt], i) => (
          <Image
            key={name}
            src={`/${name}.png`}
            alt={alt}
            width={390}
            height={844}
            priority={i === 0}
          />
        ))}
      </section>
      <section className="features">
        {home.features.map(([title, text]) => (
          <div key={title}>
            <h2>{title}</h2>
            <p>{text}</p>
          </div>
        ))}
      </section>
      <p className="note">{home.note}</p>
    </>
  );
}
