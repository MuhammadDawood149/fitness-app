import { fireEvent, render, screen } from '@testing-library/react-native';
import * as Sentry from '@sentry/react-native';
import { CrashScreen } from '@/launch/CrashScreen';
import { onlyTheMistake, startCrashReports, withoutData } from '@/lib/crash-reports';

describe('crash reports (FR-6.15, NFR-6.3)', () => {
  it('T6-11: leaves out everything that could be about the user', () => {
    const sent = onlyTheMistake({
      type: undefined,
      event_id: 'e1',
      message: 'Ali ate daal',
      user: { id: 'u1', email: 'ali@example.com' },
      request: { url: 'https://api/weights?kg=81.5' },
      breadcrumbs: [{ message: 'weight 81.5' }],
      extra: { food: 'daal' },
      tags: { name: 'Ali' },
      contexts: { device: { model: 'Pixel 6', name: "Ali's phone" } },
      exception: {
        values: [
          {
            type: 'TypeError',
            value: 'Bad weight 81.5 for "Ali" ali@example.com',
            stacktrace: { frames: [{ function: 'save', lineno: 12, vars: { kg: 81.5 } }] },
          },
        ],
      },
    });
    const text = JSON.stringify(sent);
    for (const secret of ['Ali', 'daal', '81.5', 'example.com', 'u1'])
      expect(text).not.toContain(secret);
    expect(sent.exception?.values?.[0]).toMatchObject({
      type: 'TypeError',
      value: 'Bad weight [number] for [text] [email]',
      stacktrace: { frames: [{ function: 'save', lineno: 12 }] },
    });
    expect(sent.contexts?.device?.model).toBe('Pixel 6');
  });

  it('cuts long texts', () => {
    expect(withoutData('x'.repeat(900))).toHaveLength(300);
  });

  it('sends nothing without an address', () => {
    startCrashReports();
    expect(Sentry.init).not.toHaveBeenCalled();
  });
});

it('a broken screen says so, reports it, and can be tried again', async () => {
  const retry = jest.fn();
  const error = new Error('broken');
  await render(<CrashScreen error={error} retry={retry} />);
  expect(screen.getByText('Something broke')).toBeOnTheScreen();
  expect(Sentry.captureException).toHaveBeenCalledWith(error);
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  expect(retry).toHaveBeenCalled();
});
