// The questions on each onboarding step are reused on the Profile edit screens (FR-0.22).
// A form only draws its fields; the "frame" around it (progress bar and Continue for onboarding,
// Back and Save for Profile) is passed in as `Frame`.
import type { ComponentType, ReactNode } from 'react';
import type { MeResponse } from '@easyfit/shared';

export type FrameProps = {
  title: string;
  children: ReactNode;
  error?: string | null;
  onContinue: () => void;
  canContinue?: boolean;
  busy?: boolean;
  continueLabel?: string;
};

export type Frame = ComponentType<FrameProps>;

export type FormProps<Values> = {
  Frame: Frame;
  /** The saved answers, to fill the fields in. */
  me: MeResponse | undefined;
  onSubmit: (values: Values) => void;
  busy: boolean;
  error: string | null;
};
