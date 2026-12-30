// Every text of the website, in one place, so Phase 7 can add Urdu (FR-7.15).
export const texts = {
  name: 'EasyFit',
  description:
    'A free fitness app for Pakistan: log desi food, follow a workout plan and see your progress.',
  nav: {
    home: 'Home',
    privacy: 'Privacy',
    terms: 'Terms',
    delete: 'Delete account',
    contact: 'Contact',
  },
  home: {
    title: 'Food, gym and progress. Free.',
    text: 'EasyFit knows roti, daal and biryani. Log a meal in seconds, follow a workout plan that fits your days, and see where you are going.',
    play: 'Get it on Google Play',
    soon: 'Coming soon to Google Play',
    features: [
      [
        'Your food',
        'Desi dishes in portions you know, like a plate, a bowl or one roti. It also works without internet.',
      ],
      [
        'Your workouts',
        'A plan for the days you have, at home or in the gym. It remembers what you lifted last time.',
      ],
      [
        'Your progress',
        'A calm trend instead of a number that jumps every day, with a 15-second check-in.',
      ],
      [
        'You decide',
        'EasyFit may suggest a change and shows you why. Nothing changes until you say yes.',
      ],
      ['No ads', 'Your health information is not sold or shown to anyone else.'],
      ['Reminders you choose', 'Off until you want them, and never more than 3 a day.'],
    ],
    screens: [
      ['food', 'The food diary of a day, with the calories that are left'],
      ['gym', 'The workout plan of the week'],
      ['progress', 'The weight trend with a chart'],
    ],
    note: 'EasyFit gives general guidance for healthy people of 16 and over. It is not medical advice and does not diagnose or treat anything.',
  },
  contact: {
    title: 'Contact',
    text: 'In the app, use "Send feedback" in your profile. Without the app, open an issue on GitHub. Issues are public, so leave out health details.',
    link: 'Open an issue on GitHub',
  },
  delete: {
    title: 'Delete your account',
    text: 'This deletes your EasyFit account and everything in it: your profile, food diary, workouts, check-ins and messages. It happens straight away and cannot be undone.',
    inApp:
      'With the app: open your profile and choose "Delete account". Without the app: sign in here.',
    email: 'Email',
    password: 'Password',
    signIn: 'Sign in',
    google: 'Sign in with Google',
    signedIn: 'Signed in as',
    type: 'Type DELETE to confirm',
    button: 'Delete my account for ever',
    cancel: 'Cancel',
    done: 'Your account and all its data are deleted.',
    wrong: 'That email and password do not fit together.',
    failed: 'Something went wrong. Nothing was deleted. Please try again.',
    off: 'This form is not available right now. Please use the app.',
  },
} as const;
