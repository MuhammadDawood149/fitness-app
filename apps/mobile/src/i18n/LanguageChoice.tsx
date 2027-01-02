// Choosing between English and Urdu, and keeping the choice in the account (FR-7.1 to FR-7.3).
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { languages, type Language } from '@easyfit/shared';
import { Chips } from '@/gym/Chips';
import { api } from '@/lib/api';
import { useMe, useUpdateMe } from '@/lib/queries';
import { supabase } from '@/lib/supabase';
import i18n from '.';
import { askRestart, forgetUnsent, language, readUnsent } from './language';

/** The notice is in the language that was chosen: that is the one the user can read. */
function wordsIn(next: Language) {
  const t = i18n.getFixedT(next);
  return { notice: t('language.notice'), restart: t('language.restart') };
}

export function LanguageChoice() {
  const { t } = useTranslation();
  return (
    <Chips
      title={t('language.title')}
      value={language}
      choices={languages.map((value) => ({ value, label: t(`language.${value}`) }))}
      onChange={(next) => {
        if (next === language) return;
        const cancel = i18n.getFixedT(next)('language.cancel');
        askRestart(next, { ...wordsIn(next), cancel }, true);
      }}
    />
  );
}

/** Used once, in the root layout: what was chosen here goes to the account, or else the other way. */
export function useAccountLanguage(finished: boolean) {
  const { data, dataUpdatedAt } = useMe();
  // The copy on the phone (dataUpdatedAt 0) may be from before the last choice, and so may an answer
  // that is still on its way: only the finished, fresh answer counts.
  const saved = dataUpdatedAt > 0 ? data?.profile?.language : undefined;
  const updateMe = useUpdateMe();
  const { set } = updateMe;

  useEffect(() => {
    if (!finished || saved === undefined) return;
    let gone = false;
    void (async () => {
      const unsent = Boolean(await readUnsent().catch(() => null));
      if (gone) return;
      if (saved !== null && !unsent) {
        if (saved !== language) askRestart(saved, wordsIn(saved), false);
        return;
      }
      if (saved !== language) {
        // Supabase sends the emails, and only knows what is in the sign-in account (FR-7.14).
        const { error } = await supabase.auth.updateUser({ data: { language } });
        if (error) throw error;
        await api.updateProfile({ language });
        set((me) => ({ ...me, profile: me.profile && { ...me.profile, language } }));
      }
      if (unsent) await forgetUnsent();
    })().catch(() => undefined); // without internet: again at the next start
    return () => {
      gone = true;
    };
    // `set` is new every time, but always does the same.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished, saved]);
}
