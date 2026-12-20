// Knows whether someone is signed in, and tells every screen when that changes.
//
// On start it reads the saved session from secure storage, so a returning user stays signed in
// (FR-0.4, T-14). After that, Supabase reports every sign-in, sign-out and token refresh.
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';

type PendingSignUp = { email: string; password: string };

type AuthState = {
  /** True until the saved session has been read. */
  loading: boolean;
  session: Session | null;
  /** True after opening a "reset password" email link, until the new password is saved. */
  recovering: boolean;
  finishRecovery: () => void;
  /**
   * The email and password from a sign-up waiting for email confirmation. Kept in memory only
   * (never stored), so "I've confirmed" can sign in without asking again (D-38).
   */
  pendingSignUp: () => PendingSignUp | null;
  setPendingSignUp: (value: PendingSignUp | null) => void;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [recovering, setRecovering] = useState(false);
  const pending = useRef<PendingSignUp | null>(null);

  useEffect(() => {
    // Supabase first sends INITIAL_SESSION with the saved session (or null if there is none or it
    // can't be read), then every later change, always in order. Listening to this alone avoids a
    // separate getSession() call that could answer after a newer sign-in and undo it.
    const { data } = supabase.auth.onAuthStateChange((event, newSession) => {
      setSession(newSession);
      setLoading(false);
      if (event === 'PASSWORD_RECOVERY') setRecovering(true);
      if (event === 'SIGNED_OUT') setRecovering(false);
      if (newSession) pending.current = null;
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      loading,
      session,
      recovering,
      finishRecovery: () => setRecovering(false),
      pendingSignUp: () => pending.current,
      setPendingSignUp: (v) => {
        pending.current = v;
      },
    }),
    [loading, session, recovering],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>');
  return value;
}
