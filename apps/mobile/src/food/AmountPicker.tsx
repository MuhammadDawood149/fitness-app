// Choosing how much: a serving and how many, or grams (FR-1.12), with the calories and macros of
// that amount right below it (FR-1.13).
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useTranslation } from 'react-i18next';
import { nutrientsFor } from '@easyfit/shared';
import type { Per100g, Serving } from '@easyfit/shared';
import { ChoiceGroup } from '@/components/ChoiceGroup';
import { IconButton } from '@/components/IconButton';
import { TextField } from '@/components/TextField';
import { inLanguage } from '@/i18n/names';
import { formatMacro, formatNumber } from '@/lib/format';
import { font, fontSize, radius, spacing, themed } from '@/theme';
import { GRAMS } from './amount';
import type { useAmount } from './amount';

type Props = { servings: Serving[]; per100g: Per100g; picked: ReturnType<typeof useAmount> };

const MACROS = [
  { label: 'onboarding.targets.protein', field: 'proteinG' },
  { label: 'onboarding.targets.carbs', field: 'carbsG' },
  { label: 'onboarding.targets.fat', field: 'fatG' },
] as const;

export function AmountPicker({ servings, per100g, picked }: Props) {
  const styles = useStyles();
  const { t } = useTranslation();
  const error = picked.error ? t(picked.error) : undefined;
  const nutrients = picked.grams === null ? null : nutrientsFor(per100g, picked.grams);
  return (
    <>
      <ChoiceGroup<string>
        title={t('food.detail.serving')}
        value={picked.choice}
        onChange={picked.choose}
        choices={[
          ...servings.map((serving) => ({
            value: serving.id,
            label: inLanguage(serving.name),
            description: t('food.grams', { grams: formatNumber(serving.grams) }),
          })),
          { value: GRAMS, label: t('food.detail.inGrams') },
        ]}
      />
      {picked.choice === GRAMS ? (
        <TextField
          label={t('food.detail.gramsLabel')}
          value={picked.gramsText}
          onChangeText={picked.setGramsText}
          error={error}
          keyboardType="decimal-pad"
          maxLength={7}
          selectTextOnFocus
        />
      ) : (
        <View style={styles.quantity}>
          <View style={styles.field}>
            <TextField
              label={t('food.detail.quantity')}
              value={picked.quantityText}
              onChangeText={picked.setQuantityText}
              error={error}
              keyboardType="decimal-pad"
              maxLength={5}
              selectTextOnFocus
            />
          </View>
          <View style={styles.steps}>
            <IconButton
              icon="minus"
              label={t('food.detail.less')}
              onPress={() => picked.step(-1)}
            />
            <IconButton icon="plus" label={t('food.detail.more')} onPress={() => picked.step(1)} />
          </View>
        </View>
      )}
      <View style={styles.preview} accessibilityLiveRegion="polite">
        <Text style={styles.kcal}>
          {nutrients ? t('day.kcal', { kcal: formatNumber(nutrients.kcal) }) : ' '}
        </Text>
        <View style={styles.macros}>
          {MACROS.map(({ label, field }) => (
            <View key={field} style={styles.macro}>
              <Text style={styles.value}>
                {nutrients ? t('food.grams', { grams: formatMacro(nutrients[field]) }) : ' '}
              </Text>
              <Text style={styles.caption}>{t(label)}</Text>
            </View>
          ))}
        </View>
      </View>
    </>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    quantity: { flexDirection: 'row', gap: spacing.sm },
    field: { flex: 1 },
    // Lines up with the text box, below its label.
    steps: { flexDirection: 'row', gap: spacing.sm, marginTop: 22 },
    preview: {
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      padding: spacing.md,
      gap: spacing.sm,
      alignItems: 'center',
    },
    kcal: {
      fontFamily: font.headline,
      fontSize: fontSize.title,
      fontWeight: '700',
      color: colors.text,
    },
    macros: { flexDirection: 'row', alignSelf: 'stretch' },
    macro: { flex: 1, alignItems: 'center' },
    value: { fontSize: fontSize.body, fontWeight: '700', color: colors.text },
    caption: { fontSize: fontSize.small, color: colors.textMuted },
  }),
);
