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
    ] as [string, string][],
    screens: [
      ['food', 'The food diary of a day, with the calories that are left'],
      ['gym', 'The workout plan of the week'],
      ['progress', 'The weight trend with a chart'],
    ] as [string, string][],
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
    title: 'کھانا، جم اور پیش رفت۔ مفت۔',
    text: 'EasyFit روٹی، دال اور بریانی کو جانتی ہے۔ چند سیکنڈ میں کھانا درج کریں، اپنے دنوں کے مطابق ورزش کا پلان اپنائیں، اور دیکھیں کہ آپ کہاں جا رہے ہیں۔',
    play: 'Google Play سے حاصل کریں',
    soon: 'جلد Google Play پر',
    features: [
      [
        'آپ کا کھانا',
        'دیسی کھانے ان مقداروں میں جو آپ جانتے ہیں، جیسے پلیٹ، پیالہ یا ایک روٹی۔ انٹرنیٹ کے بغیر بھی چلتی ہے۔',
      ],
      [
        'آپ کے ورک آؤٹ',
        'آپ کے دنوں کے مطابق پلان، گھر پر یا جم میں۔ ایپ یاد رکھتی ہے کہ پچھلی بار آپ نے کتنا وزن اٹھایا تھا۔',
      ],
      ['آپ کی پیش رفت', 'روز بدلتے نمبر کے بجائے ایک پرسکون رجحان، اور 15 سیکنڈ کا چیک اِن۔'],
      [
        'فیصلہ آپ کا',
        'EasyFit کوئی تبدیلی تجویز کر سکتی ہے اور وجہ بھی بتاتی ہے۔ جب تک آپ ہاں نہ کہیں، کچھ نہیں بدلتا۔',
      ],
      [
        'کوئی اشتہار نہیں',
        'آپ کی صحت کی معلومات نہ بیچی جاتی ہیں اور نہ کسی اور کو دکھائی جاتی ہیں۔',
      ],
      [
        'یاد دہانیاں آپ کی مرضی سے',
        'جب تک آپ نہ چاہیں بند رہتی ہیں، اور دن میں 3 سے زیادہ کبھی نہیں۔',
      ],
    ],
    screens: [
      ['food', 'ایک دن کی کھانے کی ڈائری، باقی کیلوریز کے ساتھ'],
      ['gym', 'ہفتے کا ورزش کا پلان'],
      ['progress', 'چارٹ کے ساتھ وزن کا رجحان'],
    ],
    note: 'EasyFit 16 سال اور اس سے زیادہ عمر کے صحت مند لوگوں کے لیے عام رہنمائی دیتی ہے۔ یہ طبی مشورہ نہیں ہے اور کسی بیماری کی تشخیص یا علاج نہیں کرتی۔',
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
