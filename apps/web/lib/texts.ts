// Every text of the website, in English and in Urdu (FR-7.15).
export const languages = ['en', 'ur'] as const;
export type Language = (typeof languages)[number];

/** The address of a page, such as 'terms/'. Urdu pages are below /ur/. */
export const linkTo = (language: Language, page: string) =>
  `/${language === 'ur' ? 'ur/' : ''}${page}`;

const en = {
  /** The name of this language, in this language. */
  language: 'English',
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
    title: 'Log your food.\nWatch yourself fill up.',
    text: 'EasyFit is a free diary for your food and your training, and it knows desi dishes. Tap one.',
    foods: {
      biryani: '1 plate of biryani',
      karahi: '1 bowl of karahi',
      daal: '1 bowl of daal',
      roti: '1 roti',
      chai: '1 cup of chai',
    },
    eaten: '{kcal} kcal eaten',
    left: '{kcal} of 1,800 left',
    over: '{kcal} over 1,800',
    again: 'Start again',
    play: 'Get it on Google Play',
    soon: 'Coming soon to Google Play',
    look: 'Dark colours',
  },
  gym: {
    title: 'Lift it right.\nThen lift more.',
    text: 'Follow a plan for the days you have, at home or in the gym. EasyFit shows you how to do every exercise, and remembers what you lifted last time.',
    lifts: { squat: 'Squat', deadlift: 'Deadlift', press: 'Press', curl: 'Curl' },
    lift: 'Exercise',
    weight: 'Weight on the bar',
  },
  trend: {
    title: 'The scale jumps.\nThe trend does not.',
    text: 'One night of biryani can move the scale by a kilo. So EasyFit shows you the line, not the jumps. Drag to see a day.',
    day: 'Day',
    scale: 'Scale',
    line: 'Trend',
  },
  choice: {
    title: 'It asks.\nYou decide.',
    text: 'EasyFit looks at what you logged and tells you when a change may help, always with the reason. Try one:',
    question: 'Swap squats for leg press?',
    why: 'Knee: pain after 3 of the last 4 workouts with squats.',
    yes: 'Yes, swap it',
    no: 'No, keep it',
    didYes: 'Swapped. Leg press is in your plan now.',
    didNo: 'Nothing changed. Squats stay in your plan.',
    undo: 'Undo',
  },
  end: {
    title: 'It is free, and it stays free.',
    facts: [
      'No ads, and your data is not sold.',
      'Logging food works without internet.',
      'Every screen is in English and in Urdu.',
      'You can download or delete everything.',
    ],
    screens: [
      ['food', 'The food diary of a day, with the calories that are left'],
      ['gym', 'A workout with its sets and the rest timer'],
      ['progress', 'The check-in with energy, sleep and pain'],
    ] as [string, string][],
    note: 'The calories of dishes are estimates. EasyFit gives general guidance for healthy people of 16 and over. It is not medical advice and does not diagnose or treat anything.',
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
};

const ur: typeof en = {
  language: 'اردو',
  name: 'EasyFit',
  description:
    'پاکستان کے لیے ایک مفت فٹنس ایپ: دیسی کھانا درج کریں، ورزش کا پلان اپنائیں اور اپنی پیش رفت دیکھیں۔',
  nav: {
    home: 'ہوم',
    privacy: 'پرائیویسی',
    terms: 'شرائط',
    delete: 'اکاؤنٹ حذف کریں',
    contact: 'رابطہ',
  },
  home: {
    title: 'کھانا لکھیں۔\nخود کو بھرتا دیکھیں۔',
    text: 'EasyFit ایک مفت ڈائری ہے، آپ کے کھانے اور ورزش کے لیے، اور یہ دیسی کھانے جانتی ہے۔ کسی کھانے پر ٹیپ کریں۔',
    foods: {
      biryani: '1 پلیٹ بریانی',
      karahi: '1 پیالہ کڑاہی',
      daal: '1 پیالہ دال',
      roti: '1 روٹی',
      chai: '1 کپ چائے',
    },
    eaten: '{kcal} kcal کھایا',
    left: '1,800 میں سے {kcal} باقی',
    over: '1,800 سے {kcal} زیادہ',
    again: 'پھر سے شروع کریں',
    play: 'Google Play سے حاصل کریں',
    soon: 'جلد Google Play پر',
    look: 'گہرا رنگ',
  },
  gym: {
    title: 'صحیح اٹھائیں،\nپھر زیادہ اٹھائیں۔',
    text: 'اپنے دنوں کے مطابق پلان اپنائیں، گھر پر یا جم میں۔ EasyFit ہر ورزش سکھاتی ہے اور یاد رکھتی ہے کہ پچھلی بار آپ نے کتنا وزن اٹھایا تھا۔',
    lifts: { squat: 'اسکواٹ', deadlift: 'ڈیڈ لفٹ', press: 'پریس', curl: 'کرل' },
    lift: 'ورزش',
    weight: 'بار پر وزن',
  },
  trend: {
    title: 'وزن اچھلتا ہے۔\nرجحان نہیں۔',
    text: 'ایک رات کی بریانی وزن کو ایک کلو بدل سکتی ہے۔ اس لیے EasyFit لکیر دکھاتی ہے، اچھل کود نہیں۔ دن دیکھنے کے لیے کھینچیں۔',
    day: 'دن',
    scale: 'ترازو',
    line: 'رجحان',
  },
  choice: {
    title: 'یہ پوچھتی ہے۔\nفیصلہ آپ کا۔',
    text: 'EasyFit دیکھتی ہے کہ آپ نے کیا لکھا، اور جب کچھ بدلنا بہتر ہو تو بتاتی ہے۔ وجہ ہمیشہ ساتھ ہوتی ہے۔ ایک مثال آزمائیں:',
    question: 'اسکواٹ کی جگہ لیگ پریس؟',
    why: 'گھٹنا: اسکواٹ والے پچھلے 4 ورک آؤٹ میں سے 3 کے بعد درد۔',
    yes: 'ہاں، بدل دیں',
    no: 'نہیں، رہنے دیں',
    didYes: 'بدل دیا۔ اب آپ کے پلان میں لیگ پریس ہے۔',
    didNo: 'کچھ نہیں بدلا۔ اسکواٹ آپ کے پلان میں ہے۔',
    undo: 'واپس لائیں',
  },
  end: {
    title: 'مفت ہے، اور مفت رہے گی۔',
    facts: [
      'کوئی اشتہار نہیں، اور آپ کا ڈیٹا نہیں بیچا جاتا۔',
      'کھانا انٹرنیٹ کے بغیر بھی لکھا جاتا ہے۔',
      'ہر اسکرین اردو اور انگریزی میں ہے۔',
      'آپ سب کچھ ڈاؤن لوڈ یا حذف کر سکتے ہیں۔',
    ],
    screens: [
      ['food', 'ایک دن کی کھانے کی ڈائری، باقی کیلوریز کے ساتھ'],
      ['gym', 'سیٹ اور آرام کے وقت کے ساتھ ورک آؤٹ'],
      ['progress', 'توانائی، نیند اور درد کا چیک اِن'],
    ],
    note: 'کھانوں کی کیلوریز اندازہ ہیں۔ EasyFit 16 سال اور اس سے زیادہ عمر کے صحت مند لوگوں کے لیے عام رہنمائی دیتی ہے۔ یہ طبی مشورہ نہیں ہے اور کسی بیماری کی تشخیص یا علاج نہیں کرتی۔',
  },
  contact: {
    title: 'رابطہ',
    text: 'ایپ میں اپنے پروفائل سے "رائے بھیجیں" استعمال کریں۔ ایپ کے بغیر GitHub پر لکھیں۔ وہاں لکھی بات سب کو نظر آتی ہے، اس لیے صحت کی تفصیل نہ لکھیں۔',
    link: 'GitHub پر لکھیں',
  },
  delete: {
    title: 'اپنا اکاؤنٹ حذف کریں',
    text: 'اس سے آپ کا EasyFit اکاؤنٹ اور اس کا سب کچھ حذف ہو جاتا ہے: پروفائل، کھانے کی ڈائری، ورک آؤٹ، چیک اِن اور پیغامات۔ یہ فوراً ہوتا ہے اور واپس نہیں ہو سکتا۔',
    inApp:
      'ایپ میں: اپنا پروفائل کھولیں اور "اکاؤنٹ حذف کریں" چنیں۔ ایپ کے بغیر: یہاں سائن اِن کریں۔',
    email: 'ای میل',
    password: 'پاس ورڈ',
    signIn: 'سائن اِن کریں',
    google: 'Google سے سائن اِن کریں',
    signedIn: 'سائن اِن ہے:',
    type: 'تصدیق کے لیے DELETE لکھیں',
    button: 'میرا اکاؤنٹ ہمیشہ کے لیے حذف کریں',
    cancel: 'منسوخ کریں',
    done: 'آپ کا اکاؤنٹ اور اس کا سارا ڈیٹا حذف ہو گیا۔',
    wrong: 'یہ ای میل اور پاس ورڈ درست نہیں۔',
    failed: 'کچھ غلط ہو گیا۔ کچھ حذف نہیں ہوا۔ دوبارہ کوشش کریں۔',
    off: 'یہ فارم اس وقت دستیاب نہیں۔ براہِ کرم ایپ استعمال کریں۔',
  },
};

export const allTexts: Record<Language, typeof en> = { en, ur };
