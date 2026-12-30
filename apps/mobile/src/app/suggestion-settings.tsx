// Turn suggestions off, or only some kinds (FR-5.17).
import { StyleSheet, Switch, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { proposalTypes } from '@easyfit/shared';
import type { SuggestionSettings } from '@easyfit/shared';
import { Notice } from '@/components/Notice';
import { Text } from '@/components/Text';
import { TitledScreen } from '@/food/TitledScreen';
import { Loading } from '@/gym/Loading';
import { api } from '@/lib/api';
import { apiErrorKey } from '@/lib/api-errors';
import { useSuggestionChange, useSuggestions } from '@/suggestions/queries';
import { fontSize, spacing, themed, touchSize, useColors } from '@/theme';

export default function SuggestionSettingsScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const query = useSuggestions();
  const save = useSuggestionChange((next: SuggestionSettings) => api.saveSuggestionSettings(next));
  const settings = save.isPending ? save.variables : query.data?.settings;
  return (
    <TitledScreen title={t('suggestions.settings.title')}>
      <Loading of={[query]} />
      <Text style={styles.text}>{t('suggestions.settings.about')}</Text>
      {save.isError ? <Notice kind="error" message={t(apiErrorKey(save.error))} /> : null}
      {settings ? (
        <View>
          <SwitchRow
            label={t('suggestions.settings.all')}
            value={settings.enabled}
            disabled={save.isPending}
            onChange={(enabled) => save.mutate({ ...settings, enabled })}
          />
          {proposalTypes.map((type) => (
            <SwitchRow
              key={type}
              label={t(`suggestions.settings.types.${type}`)}
              value={settings.enabled && settings.types.includes(type)}
              disabled={save.isPending || !settings.enabled}
              onChange={(on) =>
                save.mutate({
                  ...settings,
                  types: proposalTypes.filter((other) =>
                    other === type ? on : settings.types.includes(other),
                  ),
                })
              }
            />
          ))}
        </View>
      ) : null}
    </TitledScreen>
  );
}

function SwitchRow(props: {
  label: string;
  value: boolean;
  disabled: boolean;
  onChange: (on: boolean) => void;
}) {
  const styles = useStyles();
  const colors = useColors();
  const { label, value, disabled, onChange } = props;
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Switch
        accessibilityLabel={label}
        value={value}
        disabled={disabled}
        onValueChange={onChange}
        trackColor={{ true: colors.accent, false: colors.border }}
        thumbColor={colors.surface}
      />
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    text: { fontSize: fontSize.body, color: colors.text },
    row: {
      minHeight: touchSize + 16,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },
    label: { flex: 1, fontSize: fontSize.body, color: colors.text },
  }),
);
