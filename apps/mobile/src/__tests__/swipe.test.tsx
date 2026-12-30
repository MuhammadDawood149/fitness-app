import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Button } from '@/components/Button';
import { Rating } from '@/progress/Rating';
import { swipe } from '@/testing/swipe';

/** The view around the first thing with this role; it listens to the finger. */
function around(role: 'button' | 'radio') {
  const frame = screen.getAllByRole(role)[0]?.parent;
  if (!frame) throw new Error('Nothing around it');
  return frame;
}

describe('Main button', () => {
  async function show(disabled = false) {
    jest.useFakeTimers();
    const onPress = jest.fn();
    await render(<Button label="Save" onPress={onPress} disabled={disabled} />);
    const frame = around('button');
    return { onPress, frame };
  }
  afterEach(() => jest.useRealTimers());

  it('works with a swipe to the right, and still with a tap', async () => {
    const { onPress, frame } = await show();
    await swipe(frame.props, 350, [30, 60, 160, 290]);
    await act(() => jest.advanceTimersByTime(1000));
    expect(onPress).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByRole('button'));
    expect(onPress).toHaveBeenCalledTimes(2);
  });

  it('does nothing after a short swipe, or when it is off', async () => {
    const { onPress, frame } = await show();
    await swipe(frame.props, 350, [30, 60, 90]);
    await act(() => jest.advanceTimersByTime(1000));
    expect(onPress).not.toHaveBeenCalled();

    const off = await show(true);
    expect(await swipe(off.frame.props, 350, [30, 160, 290])).toBe(false);
  });

  it('leaves moves up and down to the screen, so it can scroll', async () => {
    const { frame } = await show();
    expect(await swipe(frame.props, 350, [30, 60, 90], 200)).toBe(false);
  });
});

it('a rating follows the finger along the bar', async () => {
  const onChange = jest.fn();
  await render(<Rating name="mood" value={null} onChange={onChange} />);
  const bar = around('radio');
  // The test phone is 750 points wide, so the bar starts at 25.
  await swipe(bar.props, 700, [40, 60, 200, 210, 500, 740]);
  expect(onChange.mock.calls.flat()).toEqual([2, 4, 5]);
});
