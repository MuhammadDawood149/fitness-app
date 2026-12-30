// The daily check-in (FR-3.8 to FR-3.14). A usual day is 5 taps from Home: open it, choose
// energy, sleep and mood, and "Nothing unusual" (NFR-3.1). It can be changed for 7 days.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  addDays,
  bodyParts,
  CHECK_IN_DAYS_BACK,
  severities,
  shouldSeeDoctor,
  sides,
  symptoms,
} from '@easyfit/shared';
import type { BodyPart, CheckIn, CheckInAnswers, Pain, Symptom } from '@easyfit/shared';
import { Button } from '@/components/Button';
import { Checkbox } from '@/components/Checkbox';
import { Notice } from '@/components/Notice';
import { BUST } from '@/components/Screen';
import { Text } from '@/components/Text';
import { TextField } from '@/components/TextField';
import { dayName } from '@/food/DateBar';
import { goBack, TitledScreen } from '@/food/TitledScreen';
import { Chips } from '@/gym/Chips';
import { Loading } from '@/gym/Loading';
import { useWeek } from '@/gym/queries';
import { Stepper } from '@/gym/Stepper';
import { useToday } from '@/lib/dates';
import { formatMacro } from '@/lib/format';
import { newestFirst, withDay } from '@/progress/change';
import { useSaveChange } from '@/progress/changes';
import { useCheckIns } from '@/progress/queries';
import { Rating } from '@/progress/Rating';
import { ToggleChips } from '@/progress/ToggleChips';
import { fontSize, spacing, themed } from '@/theme';

const USUAL_SLEEP = 7.5;
const WITH_SIDES: BodyPart[] = ['knee', 'shoulder', 'elbow', 'wrist'];

export default function CheckInScreen() {
  const { t } = useTranslation();
  const today = useToday();
  const [date, setDate] = useState(today);
  const [seeDoctor, setSeeDoctor] = useState(false);
  const { query, checkIns } = useCheckIns(today);
  const save = useSaveChange();
  const saved = checkIns.find((checkIn) => checkIn.date === date);
  const days = Array.from({ length: CHECK_IN_DAYS_BACK + 1 }, (_, back) => addDays(today, -back));

  function submit(answers: CheckInAnswers) {
    save({ kind: 'checkIn', date, problem: null, body: answers });
    // The same rule as in the backend, so it also works without internet (FR-3.14).
    const latest = newestFirst(withDay(checkIns, { date, ...answers })).filter(
      (checkIn) => checkIn.date <= date,
    );
    if (shouldSeeDoctor(latest)) setSeeDoctor(true);
    else goBack();
  }

  if (seeDoctor) {
    return (
      <TitledScreen title={t('progress.checkIn.saved')} body={BUST}>
        <Notice kind="success" message={t('progress.checkIn.seeDoctor')} />
        <Button label={t('offline.dismiss')} onPress={goBack} />
      </TitledScreen>
    );
  }
  return (
    <TitledScreen title={t('progress.checkIn.title')} body={BUST}>
      <Chips
        title={t('progress.checkIn.day')}
        oneLine
        value={date}
        onChange={setDate}
        choices={days.map((value) => ({ value, label: dayName(t, value, today) }))}
      />
      {/* Without internet the form still opens, only without an earlier answer. */}
      {query.isPending ? (
        <Loading of={[query]} />
      ) : (
        <Form
          key={`${date} ${saved ? 'saved' : 'new'}`}
          today={today}
          date={date}
          saved={saved}
          usualSleep={checkIns[0]?.sleepHours ?? USUAL_SLEEP}
          onSave={submit}
        />
      )}
    </TitledScreen>
  );
}

type FormProps = {
  today: string;
  date: string;
  saved: CheckIn | undefined;
  usualSleep: number;
  onSave: (answers: CheckInAnswers) => void;
};

function Form({ today, date, saved, usualSleep, onSave }: FormProps) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [energy, setEnergy] = useState(saved?.energy ?? null);
  const [sleepHours, setSleepHours] = useState(saved?.sleepHours ?? usualSleep);
  const [sleepQuality, setSleepQuality] = useState(saved?.sleepQuality ?? null);
  const [mood, setMood] = useState(saved?.mood ?? null);
  const [felt, setFelt] = useState(saved?.symptoms ?? []);
  const [pains, setPains] = useState(saved?.pains ?? []);
  const [note, setNote] = useState(saved?.note ?? '');
  // The workout of that day, if the phone knows it.
  const workout = useWeek(today)
    .workouts.filter((w) => w.date === date && w.finishedAt)
    .at(-1);

  const toggleSymptom = (symptom: Symptom) =>
    setFelt(
      felt.some((item) => item.symptom === symptom)
        ? felt.filter((item) => item.symptom !== symptom)
        : [...felt, { symptom, severity: 'mild' }],
    );
  const togglePain = (bodyPart: BodyPart) =>
    setPains(
      pains.some((pain) => pain.bodyPart === bodyPart)
        ? pains.filter((pain) => pain.bodyPart !== bodyPart)
        : [...pains, { bodyPart, side: null, level: 3, duringWorkout: false, sessionId: null }],
    );
  const changePain = (changed: Pain, change: Partial<Pain>) =>
    setPains(pains.map((pain) => (pain === changed ? { ...pain, ...change } : pain)));

  const usual = !saved && felt.length === 0 && pains.length === 0 && note.trim() === '';
  const ready = energy !== null && sleepQuality !== null && mood !== null;
  function submit() {
    if (energy === null || sleepQuality === null || mood === null) return;
    const text = note.trim() || null;
    onSave({ energy, sleepHours, sleepQuality, mood, note: text, symptoms: felt, pains });
  }
  const saveButton = (
    <>
      {ready ? null : <Text style={styles.muted}>{t('progress.checkIn.rateFirst')}</Text>}
      <Button
        label={t(usual ? 'progress.checkIn.usual' : 'progress.checkIn.save')}
        disabled={!ready}
        onPress={submit}
      />
    </>
  );

  return (
    <>
      <Rating name="energy" value={energy} onChange={setEnergy} />
      <Rating name="sleepQuality" value={sleepQuality} onChange={setSleepQuality} />
      <Stepper
        label={t('progress.checkIn.sleepHours')}
        value={sleepHours}
        text={t('progress.checkIn.hours', { hours: formatMacro(sleepHours) })}
        min={0}
        max={14}
        step={0.5}
        onChange={setSleepHours}
      />
      <Rating name="mood" value={mood} onChange={setMood} />
      {usual ? saveButton : null}

      <ToggleChips
        title={t('progress.checkIn.digestion')}
        choices={symptoms.map((value) => ({ value, label: t(`progress.symptoms.${value}`) }))}
        chosen={felt.map(({ symptom }) => symptom)}
        onToggle={toggleSymptom}
      />
      {felt.map(({ symptom, severity }) => (
        <Chips
          key={symptom}
          title={t(`progress.symptoms.${symptom}`)}
          value={severity}
          choices={severities.map((value) => ({ value, label: t(`progress.severity.${value}`) }))}
          onChange={(next) =>
            setFelt(
              felt.map((item) => (item.symptom === symptom ? { symptom, severity: next } : item)),
            )
          }
        />
      ))}

      <ToggleChips
        title={t('progress.checkIn.pain')}
        choices={bodyParts.map((value) => ({ value, label: t(`progress.parts.${value}`) }))}
        chosen={pains.map(({ bodyPart }) => bodyPart)}
        onToggle={togglePain}
      />
      {pains.map((pain) => {
        const part = t(`progress.parts.${pain.bodyPart}`);
        return (
          <View key={`${pain.bodyPart} ${saved ? pain.side : ''}`} style={styles.pain}>
            {WITH_SIDES.includes(pain.bodyPart) ? (
              <Chips
                title={part}
                value={pain.side}
                choices={sides.map((value) => ({ value, label: t(`progress.sides.${value}`) }))}
                onChange={(side) => changePain(pain, { side })}
              />
            ) : (
              <Text style={styles.title}>{part}</Text>
            )}
            <Stepper
              label={t('progress.checkIn.level')}
              value={pain.level}
              text={t('progress.checkIn.outOf10', { level: pain.level })}
              min={1}
              max={10}
              onChange={(level) => changePain(pain, { level })}
            />
            <Checkbox
              checked={pain.duringWorkout}
              accessibilityLabel={t('progress.checkIn.duringWorkout')}
              onChange={(duringWorkout) =>
                changePain(pain, {
                  duringWorkout,
                  sessionId: duringWorkout ? (workout?.id ?? null) : null,
                })
              }
            >
              <Text style={styles.text}>{t('progress.checkIn.duringWorkout')}</Text>
            </Checkbox>
          </View>
        );
      })}

      <TextField
        label={t('progress.checkIn.note')}
        hint={t('common.optional')}
        value={note}
        onChangeText={setNote}
        maxLength={500}
        multiline
      />
      {usual ? null : saveButton}
    </>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    muted: { fontSize: fontSize.small, color: colors.textMuted },
    text: { fontSize: fontSize.body, color: colors.text },
    title: { fontSize: fontSize.small, fontWeight: '600', color: colors.text },
    pain: {
      gap: spacing.sm,
      paddingLeft: spacing.md,
      borderLeftWidth: 3,
      borderLeftColor: colors.accent,
    },
  }),
);
