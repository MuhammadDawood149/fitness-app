// The root of the app: every screen is inside this layout.
//
// Two things keep the user on the right screens (D-42, D-44):
// 1. useRedirect (below) moves them whenever their state changes: signed out -> Welcome,
//    reset link -> Reset password, onboarding not finished -> their saved step, done -> Home.
// 2. Stack.Protected blocks screens that don't fit, e.g. a link that opens /home while signed out.
import '@/i18n';
import { useEffect, useState } from 'react';
import {
  DefaultTheme,
  Stack,
  ThemeProvider,
  router,
  useRootNavigationState,
  useSegments,
} from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { AuthProvider, useAuth } from '@/auth/AuthProvider';
import { BodyStage } from '@/body/BodyStage';
import { BODY_TEST } from '@/body/speed';
import { ThemeWave } from '@/components/ThemeSwitch';
import { usePersonOnStage } from '@/body/use-person';
import { useOffline } from '@/food/offline';
import { forgetDraft } from '@/gym/draft';
import { useKeepPlan } from '@/gym/queries';
import { useRestAlert } from '@/gym/rest-alert';
import { useKeepWorkouts } from '@/gym/workouts';
import { useAccountLanguage } from '@/i18n/LanguageChoice';
import { startLanguage } from '@/i18n/language';
import { startCrashReports } from '@/lib/crash-reports';
import { createQueryClient, useMe, useSavedMe } from '@/lib/queries';
import { allowedOnboardingScreens, stepPath } from '@/onboarding/steps';
import { useKeepChanges } from '@/progress/changes';
import { CrashScreen } from '@/launch/CrashScreen';
import { UpdateGate } from '@/launch/UpdateGate';
import { useReminders } from '@/reminders/reminders';
import { useLook } from '@/theme';

startCrashReports();
startLanguage();

/** Expo Router shows it when a screen breaks. */
export { CrashScreen as ErrorBoundary };

// Screens have no background of their own here: the 3D body stands behind them (DS-4).
const SCREEN_OPTIONS = {
  headerShown: false,
  animation: 'fade',
  contentStyle: { backgroundColor: 'transparent' },
} as const;
const NO_BACKGROUND = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, background: 'transparent' },
};

const SIGNED_OUT_SCREENS = ['welcome', 'email', 'verify', 'forgot-password'];
const FINISHED_SCREENS = [
  'home',
  'add-food',
  'food',
  'custom-food',
  'entry',
  'copy-meal',
  'gym',
  'start-training',
  'choose-plan',
  'plan-preview',
  'edit-plan',
  'edit-day',
  'exercises',
  'exercise',
  'custom-exercise',
  'workout',
  'workout-summary',
  'workout-history',
  'past-workout',
  'edit-workout',
  'progress',
  'weigh-in',
  'check-in',
  'measurements',
  'measure',
  'weekly-summary',
  'suggestions',
  'suggestion-settings',
  'profile',
  'profile/about',
  'profile/body',
  'profile/activity',
  'profile/goal',
  'profile/training',
  'profile/target',
  'profile/reminders',
  'profile/export-data',
  'profile/feedback',
  'profile/delete-account',
];

function useRedirect() {
  const { loading, session, recovering } = useAuth();
  const me = useMe();
  const segments = useSegments();
  const navigationReady = useRootNavigationState()?.key !== undefined;
  // "profile/index" and "profile" are the same screen.
  const current = segments.filter((s) => s !== 'index').join('/') || 'index';

  useEffect(() => {
    if (loading || !navigationReady) return;
    // Email links are handled by their own screen, which moves on when it is done.
    if (current === 'auth-callback') return;
    if (current === 'body-test' && BODY_TEST) return;

    let target: string;
    let allowed: string[];
    if (!session) {
      target = '/welcome';
      allowed = SIGNED_OUT_SCREENS;
    } else if (recovering) {
      target = '/reset-password';
      allowed = ['reset-password'];
    } else if (!me.data) {
      // Loading /me, or it failed: the start screen shows a spinner or "Try again".
      target = '/';
      allowed = ['index'];
    } else if (me.data.onboarding.completed) {
      target = '/home';
      allowed = FINISHED_SCREENS;
    } else {
      target = stepPath(me.data.onboarding.step); // resume where they stopped (FR-0.7)
      allowed = allowedOnboardingScreens(me.data);
    }
    if (!allowed.includes(current)) router.replace(target as never);
  }, [loading, navigationReady, session, recovering, me.data, current]);
}

function RootNavigator() {
  const { session, recovering } = useAuth();
  const me = useMe();
  const client = useQueryClient();
  useRedirect();
  useSavedMe();
  const saved = useOffline(me.data?.onboarding.completed === true);
  useKeepPlan(saved);
  useKeepWorkouts(me.data?.onboarding.completed === true);
  useKeepChanges(me.data?.onboarding.completed === true);
  useAccountLanguage(me.data?.onboarding.completed === true);
  useRestAlert();
  useReminders(me.data?.onboarding.completed === true);
  usePersonOnStage();

  // Forget the previous user's data on sign-out.
  useEffect(() => {
    if (session) return;
    client.clear();
    forgetDraft();
  }, [session, client]);

  const signedIn = session !== null && !recovering;
  const completed = me.data?.onboarding.completed;

  return (
    <Stack screenOptions={SCREEN_OPTIONS}>
      {/* The start screen: a spinner while the session and profile load. */}
      <Stack.Screen name="index" />
      <Stack.Screen name="auth-callback" />

      <Stack.Protected guard={BODY_TEST}>
        <Stack.Screen name="body-test" />
      </Stack.Protected>

      <Stack.Protected guard={session === null}>
        <Stack.Screen name="welcome" />
        <Stack.Screen name="email" />
        <Stack.Screen name="verify" />
        <Stack.Screen name="forgot-password" />
      </Stack.Protected>

      <Stack.Protected guard={session !== null && recovering}>
        <Stack.Screen name="reset-password" />
      </Stack.Protected>

      {/* Home can't be reached until onboarding is finished (FR-0.7). */}
      <Stack.Protected guard={signedIn && completed === false}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>

      <Stack.Protected guard={signedIn && completed === true}>
        <Stack.Screen name="home" />
        <Stack.Screen name="add-food" />
        <Stack.Screen name="food" />
        <Stack.Screen name="custom-food" />
        <Stack.Screen name="entry" />
        <Stack.Screen name="copy-meal" />
        <Stack.Screen name="gym" options={{ animation: 'none' }} />
        <Stack.Screen name="start-training" />
        <Stack.Screen name="choose-plan" />
        <Stack.Screen name="plan-preview" />
        <Stack.Screen name="edit-plan" />
        <Stack.Screen name="edit-day" />
        <Stack.Screen name="exercises" />
        <Stack.Screen name="exercise" />
        <Stack.Screen name="custom-exercise" />
        <Stack.Screen name="workout" />
        <Stack.Screen name="workout-summary" />
        <Stack.Screen name="workout-history" />
        <Stack.Screen name="past-workout" />
        <Stack.Screen name="edit-workout" />
        <Stack.Screen name="progress" options={{ animation: 'none' }} />
        <Stack.Screen name="weigh-in" />
        <Stack.Screen name="check-in" />
        <Stack.Screen name="measurements" />
        <Stack.Screen name="measure" />
        <Stack.Screen name="weekly-summary" />
        <Stack.Screen name="suggestions" />
        <Stack.Screen name="suggestion-settings" />
        <Stack.Screen name="profile" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  const [queryClient] = useState(createQueryClient);
  const look = useLook();
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <StatusBar style={look === 'dark' ? 'light' : 'dark'} />
        <BodyStage />
        <ThemeProvider value={NO_BACKGROUND}>
          <RootNavigator />
          <UpdateGate />
        </ThemeProvider>
        <ThemeWave />
      </AuthProvider>
    </QueryClientProvider>
  );
}
