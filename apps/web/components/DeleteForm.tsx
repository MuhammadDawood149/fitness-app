'use client';
// Sign in, type DELETE, and the account is gone (FR-6.14, T6-9).
import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { createClient } from '@supabase/supabase-js';
import type { Session } from '@supabase/supabase-js';
import { CONFIRM_WORD, deleteAccount } from '@/lib/delete-account';
import { allTexts } from '@/lib/texts';
import type { Language } from '@/lib/texts';

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';

type Props = { language: Language };

export function DeleteForm({ language }: Props) {
  return URL && KEY ? (
    <Form language={language} />
  ) : (
    <p role="status">{allTexts[language].delete.off}</p>
  );
}

function Form({ language }: Props) {
  const t = allTexts[language].delete;
  // The sign-in is forgotten when the tab is closed.
  const supabase = useMemo(
    () =>
      createClient(URL, KEY, {
        auth: {
          flowType: 'pkce',
          storage: typeof window === 'undefined' ? undefined : window.sessionStorage,
        },
      }),
    [],
  );
  const [session, setSession] = useState<Session | null>(null);
  const [state, setState] = useState<'open' | 'busy' | 'done'>('open');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, [supabase]);

  async function run(job: () => Promise<string | null>) {
    setState('busy');
    setError(null);
    setError(await job().catch(() => t.failed));
    setState((now) => (now === 'done' ? now : 'open'));
  }

  function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void run(async () => {
      const { error: problem } = await supabase.auth.signInWithPassword({
        email: String(form.get('email')).trim(),
        password: String(form.get('password')),
      });
      if (!problem) return null;
      return problem.status === 400 ? t.wrong : t.failed;
    });
  }

  function remove(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) return;
    void run(async () => {
      // The account may be deleted only with a fresh token.
      const { data } = await supabase.auth.getSession();
      if (!data.session || !(await deleteAccount(URL, data.session.access_token))) return t.failed;
      setState('done');
      await supabase.auth.signOut({ scope: 'local' });
      return null;
    });
  }

  const problem = error ? <p role="alert">{error}</p> : null;
  if (state === 'done') return <p role="status">{t.done}</p>;
  if (session) {
    return (
      <form onSubmit={remove}>
        <p>
          {t.signedIn} <strong>{session.user.email}</strong>
        </p>
        <label>
          {t.type}
          <input name="confirm" required pattern={CONFIRM_WORD} autoComplete="off" />
        </label>
        {problem}
        <button className="button danger" disabled={state === 'busy'}>
          {t.button}
        </button>
        <button
          type="button"
          className="button plain"
          onClick={() => void supabase.auth.signOut({ scope: 'local' })}
        >
          {t.cancel}
        </button>
      </form>
    );
  }
  return (
    <form onSubmit={signIn}>
      <label>
        {t.email}
        <input name="email" type="email" required autoComplete="email" />
      </label>
      <label>
        {t.password}
        <input name="password" type="password" required autoComplete="current-password" />
      </label>
      {problem}
      <button className="button" disabled={state === 'busy'}>
        {t.signIn}
      </button>
      <button
        type="button"
        className="button plain"
        onClick={() =>
          void supabase.auth.signInWithOAuth({
            provider: 'google',
            options: { redirectTo: window.location.origin + window.location.pathname },
          })
        }
      >
        {t.google}
      </button>
    </form>
  );
}
