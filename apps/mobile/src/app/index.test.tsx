import { render, screen } from '@testing-library/react-native';
import Index from './index';

describe('app shell', () => {
  it('shows the app name from the translations', async () => {
    await render(<Index />);
    expect(screen.getByText('EasyFit')).toBeOnTheScreen();
  });
});
