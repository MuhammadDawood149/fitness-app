// On which weekday a workout is (FR-2.10).
import { useTranslation } from 'react-i18next';
import { weekdayName } from '@/lib/format';
import { Chips } from './Chips';

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7];

type Props = {
  title: string;
  value: number | null;
  onChange: (weekday: number | null) => void;
  /** Also offer "Any day": the workout is in the plan, but on no fixed weekday. */
  mayBeEmpty?: boolean;
};

export function WeekdayPicker({ title, value, onChange, mayBeEmpty = false }: Props) {
  const { t } = useTranslation();
  return (
    <Chips<number | null>
      title={title}
      value={value}
      onChange={onChange}
      choices={[
        ...WEEKDAYS.map((day) => ({
          value: day,
          label: weekdayName(day, 'short'),
          spokenLabel: weekdayName(day),
        })),
        ...(mayBeEmpty ? [{ value: null, label: t('gym.anyDay') }] : []),
      ]}
    />
  );
}
