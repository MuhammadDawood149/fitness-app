// The root of the app: every screen is inside this layout.
//
// Two things keep the user on the right screens for their sign-in state:
// 1. useAuthRedirect (below) moves them whenever the state changes, e.g. Email -> Home on sign-in.
// 2. Stack.Protected blocks screens that don't fit, e.g. a link that opens /home while signed out.
import '@/i18n';
import { useEffect } from 'react';
import { Stack, router, useRootNavigationState, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from '@/auth/AuthProvider';

const SIGNED_OUT_SCREENS = ['welcome', 'email', 'verify', 'forgot-password'];

function useAuthRedirect() {
  const { loading, session, recovering } = useAuth();
  const segments = useSegments();
  const navigationReady = useRootNavigationState()?.key !== undefined;
  const current: string = segments[0] ?? 'index';

  useEffect(() => {
    if (loading || !navigationReady) return;
    // Email links are handled by their own screen, which moves on when it is done.
    if (current === 'auth-callback') return;

    let target: '/welcome' | '/reset-password' | '/home';
    let allowed: string[];
    if (!session) {
      target = '/welcome';
      allowed = SIGNED_OUT_SCREENS;
    } else if (recovering) {
      target = '/reset-password';
      allowed = ['reset-password'];
    } else {
      target = '/home';
      allowed = ['home'];
    }
    if (!allowed.includes(current)) router.replace(target);
  }, [loading, navigationReady, session, recovering, current]);
}

function RootNavigator() {
  const { session, recovering } = useAuth();
  const signedIn = session !== null;
  useAuthRedirect();

  return (
    <Stack screenOptions={{ headerShown: false }}>
      {/* The start screen: a loading spinner while the saved session is read. */}
      <Stack.Screen name="index" />
      <Stack.Screen name="auth-callback" />

      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="welcome" />
        <Stack.Screen name="email" />
        <Stack.Screen name="verify" />
        <Stack.Screen name="forgot-password" />
      </Stack.Protected>

      <Stack.Protected guard={signedIn && recovering}>
        <Stack.Screen name="reset-password" />
      </Stack.Protected>

      <Stack.Protected guard={signedIn && !recovering}>
        <Stack.Screen name="home" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <StatusBar style="dark" />
      <RootNavigator />
    </AuthProvider>
  );
}
