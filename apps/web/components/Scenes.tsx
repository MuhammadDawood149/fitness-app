'use client';
// The parts of the home page that the visitor can try: each one moves the 3D figure.
import { useEffect, useState } from 'react';
import { allTexts } from '@/lib/texts';
import type { Language } from '@/lib/texts';
import { setWish } from './figure/stage';
import type { Place } from './figure/stage';

type Props = { language: Language };

const number = (value: number, digits = 0) =>
  value.toLocaleString('en', { minimumFractionDigits: digits, maximumFractionDigits: digits });

const Slot = ({ place }: { place: Place }) => (
  <div className="slot" data-place={place} aria-hidden />
);

// The numbers of the app's own food list (supabase/food-list), for these servings.
const FOODS = [
  ['biryani', 537],
  ['karahi', 445],
  ['daal', 271],
  ['roti', 101],
  ['chai', 86],
] as const;
const TARGET = 1800;

export function Food({ language, children }: Props & { children: React.ReactNode }) {
  const t = allTexts[language].home;
  const [eaten, setEaten] = useState(0);
  useEffect(() => setWish('food', { liquid: eaten / TARGET }), [eaten]);
  const left = TARGET - eaten;
  return (
    <section className="scene food">
      <div className="say">
        <h1>{t.title}</h1>
        <p>{t.text}</p>
      </div>
      <div className="try">
        <ul className="foods">
          {FOODS.map(([name, kcal]) => (
            <li key={name}>
              <button type="button" onClick={() => setEaten((now) => now + kcal)}>
                <span>{t.foods[name]}</span>
                <span dir="ltr">{kcal} kcal</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="under">
          {children}
          {eaten > 0 ? (
            <button type="button" className="link" onClick={() => setEaten(0)}>
              {t.again}
            </button>
          ) : null}
        </div>
      </div>
      <div className="stand">
        <Slot place="food" />
        <p className="level" data-level role="status">
          <strong>{t.eaten.replace('{kcal}', number(eaten))}</strong>
          <span>{(left >= 0 ? t.left : t.over).replace('{kcal}', number(Math.abs(left)))}</span>
        </p>
      </div>
    </section>
  );
}

const LIFTS = { squat: -0.6, deadlift: -0.85, press: -0.12, curl: -0.55 };
type Lift = keyof typeof LIFTS;

export function Gym({ language }: Props) {
  const t = allTexts[language].gym;
  const [lift, setLift] = useState<Lift>('squat');
  const [kg, setKg] = useState(60);
  useEffect(() => setWish('gym', { pose: lift, turn: LIFTS[lift], barKg: kg }), [lift, kg]);
  return (
    <section className="scene gym">
      <div className="say">
        <h2>{t.title}</h2>
        <p>{t.text}</p>
      </div>
      <div className="try">
        <fieldset className="lifts">
          <legend>{t.lift}</legend>
          {(Object.keys(LIFTS) as Lift[]).map((name) => (
            <label key={name}>
              <input
                type="radio"
                name="lift"
                checked={lift === name}
                onChange={() => setLift(name)}
              />
              <span>{t.lifts[name]}</span>
            </label>
          ))}
        </fieldset>
        <label className="slide">
          <span>
            {t.weight} <output dir="ltr">{kg} kg</output>
          </span>
          <input
            type="range"
            min={20}
            max={120}
            step={5}
            value={kg}
            style={{ '--at': (kg - 20) / 100 } as React.CSSProperties}
            onChange={(event) => setKg(event.target.valueAsNumber)}
          />
        </label>
      </div>
      <div className="stand">
        <Slot place="gym" />
      </div>
    </section>
  );
}

// An example: 30 mornings on the scale, and the line the app draws through them.
const SCALE = [
  72.4, 72.9, 72.1, 72.6, 71.9, 73.1, 72.5, 72.0, 72.3, 71.5, 72.2, 72.7, 71.8, 71.4, 71.9, 71.2,
  72.3, 71.7, 71.1, 71.5, 70.8, 71.6, 71.9, 70.9, 71.2, 70.5, 71.0, 70.4, 71.3, 70.6,
];
const TREND = SCALE.reduce<number[]>((line, kg) => {
  const last = line.at(-1) ?? 72.5;
  return [...line, last + 0.1 * (kg - last)];
}, []);
const W = 600;
const H = 220;
const place = (day: number, kg: number) =>
  [10 + (day / (SCALE.length - 1)) * (W - 20), 12 + ((73.3 - kg) / 3.1) * (H - 24)] as const;

export function Trend({ language }: Props) {
  const t = allTexts[language].trend;
  const [day, setDay] = useState(16);
  const scale = SCALE[day] ?? 0;
  const line = TREND[day] ?? 0;
  const [x, y] = place(day, scale);
  const [, lineY] = place(day, line);
  return (
    <section className="scene trend">
      <div className="say">
        <h2>{t.title}</h2>
        <p>{t.text}</p>
      </div>
      <div className="try" dir="ltr">
        <svg viewBox={`0 0 ${W} ${H}`} aria-hidden>
          {SCALE.map((kg, i) => {
            const [cx, cy] = place(i, kg);
            return <circle key={i} cx={cx} cy={cy} r="4" />;
          })}
          <polyline points={TREND.map((kg, i) => place(i, kg).join()).join(' ')} />
          <line x1={x} x2={x} y1="0" y2={H} />
          <circle className="now" cx={x} cy={y} r="7" />
          <circle className="on" cx={x} cy={lineY} r="9" />
        </svg>
        <input
          type="range"
          aria-label={t.day}
          aria-valuetext={`${day + 1}: ${t.scale} ${number(scale, 1)} kg, ${t.line} ${number(line, 1)} kg`}
          min={0}
          max={SCALE.length - 1}
          value={day}
          style={{ '--at': day / (SCALE.length - 1) } as React.CSSProperties}
          onChange={(event) => setDay(event.target.valueAsNumber)}
        />
        <dl>
          <div>
            <dt>{t.scale}</dt>
            <dd>{number(scale, 1)} kg</dd>
          </div>
          <div>
            <dt>{t.line}</dt>
            <dd>{number(line, 1)} kg</dd>
          </div>
        </dl>
      </div>
      <div className="stand">
        <Slot place="trend" />
      </div>
    </section>
  );
}

export function Choice({ language }: Props) {
  const t = allTexts[language].choice;
  const [answer, setAnswer] = useState<'yes' | 'no' | null>(null);
  useEffect(() => setWish('choice', { pose: answer ? 'win' : 'stand' }), [answer]);
  return (
    <section className="scene choice">
      <div className="say">
        <h2>{t.title}</h2>
        <p>{t.text}</p>
      </div>
      <div className="try" aria-live="polite">
        {answer ? (
          <>
            <p className="question">{answer === 'yes' ? t.didYes : t.didNo}</p>
            <button type="button" className="link" onClick={() => setAnswer(null)}>
              {t.undo}
            </button>
          </>
        ) : (
          <>
            <p className="question">{t.question}</p>
            <p>{t.why}</p>
            <div className="answers">
              <button type="button" className="button" onClick={() => setAnswer('yes')}>
                {t.yes}
              </button>
              <button type="button" className="button plain" onClick={() => setAnswer('no')}>
                {t.no}
              </button>
            </div>
          </>
        )}
      </div>
      <div className="stand">
        <Slot place="choice" />
      </div>
    </section>
  );
}
