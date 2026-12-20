// Starts the whole app (real layout and screens) at a given address, for tests.
import { renderRouter } from 'expo-router/testing-library';
import RootLayout from '@/app/_layout';
import Index from '@/app/index';
import AuthCallback from '@/app/auth-callback';
import Welcome from '@/app/welcome';
import EmailScreen from '@/app/email';
import Verify from '@/app/verify';
import ForgotPassword from '@/app/forgot-password';
import ResetPassword from '@/app/reset-password';
import Home from '@/app/home';

export function renderApp(initialUrl = '/') {
  return renderRouter(
    {
      _layout: RootLayout,
      index: Index,
      'auth-callback': AuthCallback,
      welcome: Welcome,
      email: EmailScreen,
      verify: Verify,
      'forgot-password': ForgotPassword,
      'reset-password': ResetPassword,
      home: Home,
    },
    { initialUrl },
  );
}
