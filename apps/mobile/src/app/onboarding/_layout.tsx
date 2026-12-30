// The onboarding steps (SRS section 9). Which steps the user may open is decided in the root
// layout; this one only shows them as a stack of screens without a header.
import { Stack } from 'expo-router';

export default function OnboardingLayout() {
  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: 'transparent' } }}
    />
  );
}
