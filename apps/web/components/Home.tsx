import Image from 'next/image';
import { allTexts } from '@/lib/texts';
import type { Language } from '@/lib/texts';
import { Figure } from './figure/Figure';
import { Choice, Food, Gym, Trend } from './Scenes';

const PLAY_URL = process.env.NEXT_PUBLIC_PLAY_URL;

function Get({ language }: { language: Language }) {
  const { play, soon } = allTexts[language].home;
  return PLAY_URL ? (
    <a className="button" href={PLAY_URL}>
      {play}
    </a>
  ) : (
    <p className="soon">{soon}</p>
  );
}

export function Home({ language }: { language: Language }) {
  const { end } = allTexts[language];
  return (
    <div className="home">
      <Figure />
      <Food language={language}>
        <Get language={language} />
      </Food>
      <Gym language={language} />
      <Trend language={language} />
      <Choice language={language} />
      <section className="end">
        <div>
          <h2>{end.title}</h2>
          <ul>
            {end.facts.map((fact) => (
              <li key={fact}>{fact}</li>
            ))}
          </ul>
          <Get language={language} />
        </div>
        <div className="screens">
          {end.screens.map(([name, alt]) => (
            <Image key={name} src={`/${name}.webp`} alt={alt} width={540} height={1156} />
          ))}
        </div>
        <p className="note">{end.note}</p>
      </section>
    </div>
  );
}
