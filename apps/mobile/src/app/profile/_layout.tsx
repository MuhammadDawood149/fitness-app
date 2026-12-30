// Profile and its edit screens (FR-0.5, FR-0.22 to FR-0.24). The root layout keeps them closed
// until onboarding is finished.
import { Stack } from 'expo-router';

export default function ProfileLayout() {
  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: 'transparent' } }}
    />
  );
}
