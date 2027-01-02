// Roman Urdu has no fixed spelling: "chawal", "chaawal" and "chaval" are the same word (FR-7.10).
// Before searching, both the typed text and the names are written in one simple way. The function
// fold_spelling in the database does exactly the same (P7-D-1), so keep the two in step.

const RULES: [RegExp, string][] = [
  // An Arabic keyboard writes some Urdu letters with another sign, and the small marks above and
  // below the letters are mostly left out.
  [/\u064A/g, '\u06CC'],
  [/\u0643/g, '\u06A9'],
  [/[\u0647\u0629]/g, '\u06C1'],
  [/\u0622/g, '\u0627'],
  [/[\u064B-\u0652]/g, ''],
  [/aa/g, 'a'],
  [/ee/g, 'i'],
  [/oo/g, 'u'],
  [/v/g, 'w'],
  [/q/g, 'k'],
  [/ck/g, 'k'],
  [/ph/g, 'f'],
  // "bhindi" and "bindi", "khichri" and "kichri". "ch" and "sh" are sounds of their own.
  [/([bdgkt])h/g, '$1'],
  // "chai" and "chay", "paye" and "pai"
  [/[ae][iy]/g, 'e'],
  // "makkhan" and "makhan"
  [/([a-z])\1+/g, '$1'],
];

export const foldSpelling = (text: string) =>
  RULES.reduce((word, [find, put]) => word.replace(find, put), text.trim().toLowerCase());
