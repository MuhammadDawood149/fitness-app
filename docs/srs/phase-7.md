# EasyFit — Phase 7 SRS: Urdu

Dec 28, 2026 · @saim

## 1. Introduction

Phase 7 makes EasyFit fully usable in Urdu: every screen in Urdu script with a right-to-left layout, food search that understands Urdu and Roman Urdu, and a coach that replies in the user’s language.

**Purpose.** This SRS defines the Urdu version so it feels written for Urdu speakers, not machine-translated.

**Scope.** In scope: choosing the app language, right-to-left (RTL) layout, an Urdu font, numbers and units, Urdu text for every screen, exercise names and how-to steps, Urdu and Roman Urdu food search, coach replies in Urdu or Roman Urdu with the same safety rules, Urdu reminders and emails, and an Urdu store listing and website. Out of scope: other languages such as Punjabi or Sindhi.

**Depends on.** Phase 0’s translation system (every screen already uses translation keys), Phase 1’s food aliases, Phase 2’s exercise text, Phase 4’s coach and evaluation set, and Phase 6’s reminders, emails, store listing and website.

**Definitions**

| Term        | Meaning                                                                       |
| ----------- | ----------------------------------------------------------------------------- |
| Urdu script | Urdu written in its own alphabet, right to left: روٹی                         |
| Roman Urdu  | Urdu typed with English letters, as most people text: “roti”, “chaawal”       |
| RTL         | Right-to-left layout: the screen is mirrored so it reads from the right       |
| Nastaliq    | The traditional Urdu writing style, which needs more line height than English |
| Glossary    | One agreed Urdu word for each fitness term, used everywhere                   |

**Priority labels.** Must = Phase 7 is not done without it. Should = build if time allows. Could = can move later.

## 2. Functional requirements

Phase 7 has 16 requirements in 6 areas: 13 Must, 2 Should and 1 Could.

**2.1 Choosing the language**

| ID     | Requirement                                                                                                                                                               | Priority |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| FR-7.1 | The Welcome screen and Settings shall offer English and اردو. On first launch the app follows the phone’s language (Urdu if the phone is set to Urdu, otherwise English). | Must     |
| FR-7.2 | Changing language changes every screen. Switching between left-to-right and right-to-left restarts the app once, with a one-line notice first.                            | Must     |
| FR-7.3 | The choice is saved to the profile, so reminders and emails follow it on any phone.                                                                                       | Must     |

**2.2 Layout, font and numbers**

| ID      | Requirement                                                                                                                                                                                   | Priority |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| FR-7.4  | In Urdu, layouts are mirrored right-to-left: back arrows, progress bars, lists and swipe directions. Chart time axes still run left to right for now (to confirm with Urdu-speaking testers). | Must     |
| FR-7.5  | Urdu text uses a bundled Nastaliq font with a free licence, with line height large enough that no letters are cut off.                                                                        | Must     |
| FR-7.6  | Numbers use Western digits (0–9) by default, as most Pakistani apps and receipts do; units stay as kg, cm and kcal.                                                                           | Must     |
| FR-7.16 | Settings may offer a simpler Naskh Urdu font and Urdu digits (۰–۹) as options.                                                                                                                | Could    |

**2.3 Content**

| ID     | Requirement                                                                                                             | Priority |
| ------ | ----------------------------------------------------------------------------------------------------------------------- | -------- |
| FR-7.7 | Every screen text, error, notice and safety message has an Urdu version.                                                | Must     |
| FR-7.8 | Every system food has an Urdu-script name.                                                                              | Must     |
| FR-7.9 | Every exercise has Urdu how-to steps; common gym names like “Bench press” may stay in English with an Urdu description. | Must     |

**2.4 Search**

| ID      | Requirement                                                                                                                                           | Priority |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| FR-7.10 | Food search matches Urdu script and common Roman Urdu spellings (“chawal”, “chaawal”, “chaval” all find rice), tolerating small spelling differences. | Must     |
| FR-7.11 | Results show the name in the app’s language, with the other script in smaller text.                                                                   | Should   |

**2.5 Coach**

| ID      | Requirement                                                                                                                                                            | Priority |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| FR-7.12 | The coach replies in the language and script the user writes in: Urdu script, Roman Urdu or English. Fixed coach text (consent, urgent help) follows the app language. | Must     |
| FR-7.13 | The Phase 4 evaluation set gains Urdu and Roman Urdu cases for every safety rule, and they must pass 100%.                                                             | Must     |

**2.6 Outside the app**

| ID      | Requirement                                                                             | Priority |
| ------- | --------------------------------------------------------------------------------------- | -------- |
| FR-7.14 | Reminders and emails are sent in the user’s chosen language.                            | Must     |
| FR-7.15 | An Urdu Play Store listing, and Urdu versions of the website, privacy policy and terms. | Should   |

## 3. Translation rules

Urdu text is written by people and checked against a glossary; machine translation may give a first draft but never ships unreviewed.

**3.1 Process**

1. Build a glossary of about 100 fitness and nutrition terms, each with one agreed Urdu word (or a decision to keep the English word).
2. Draft every English translation key in Urdu; a machine draft is allowed for speed.
3. A native Urdu speaker reviews every string against the glossary and the screen it appears on.
4. A second person reviews all health, safety and legal text (safety messages, consent, privacy policy, terms).
5. Testers use the Urdu app for a week and report anything that reads oddly.

**3.2 Glossary examples**

| English  | Urdu       | Note                             |
| -------- | ---------- | -------------------------------- |
| Calories | کیلوریز    | Kept as a loanword; widely known |
| Protein  | پروٹین     | Loanword                         |
| Goal     | ہدف        |                                  |
| Workout  | ورک آؤٹ    | Loanword; "ورزش" in formal text  |
| Weight   | وزن        |                                  |
| Check-in | روزانہ حال | Means “daily condition”          |
| Streak   | مسلسل دن   | Means “days in a row”            |

These are starting suggestions for the reviewer to confirm, not final choices.

**3.3 What stays in English**

- Units and their symbols: kg, cm, kcal, g.
- Brand names: EasyFit, Google, Gemini.
- Common gym exercise names, with an Urdu description under them (FR-7.9).

**3.4 Tone**

Plain, respectful Urdu using "آپ", never "تم". The same no-shaming rules as English apply.

## 4. Data and API

Phase 7 adds no new routes; it adds Urdu columns, a Roman Urdu spelling normaliser for search, and a CI check that no translation is missing.

**Database changes**

| Table                                | New fields                                                              | Notes                                               |
| ------------------------------------ | ----------------------------------------------------------------------- | --------------------------------------------------- |
| `profiles`                           | language (en, ur), urdu\_font (nastaliq, naskh), digits (western, urdu) | Defaults: phone language, nastaliq, western         |
| `foods`                              | name\_ur                                                                | `aliases` gains common Roman Urdu spellings         |
| `exercises`                          | name\_ur?, how\_to\_ur\[\]                                              | name\_ur stays empty where the English name is kept |
| `workout_templates`, `template_days` | name\_ur                                                                |                                                     |

**Search.** Before matching, Roman Urdu input is normalised by fixed rules (lower case, “aa” → “a”, “ee” → “i”, “oo” → “u”, “v” → “w”), then matched with the existing trigram index across `name`, `name_ur` and `aliases`. The rules live in `packages/shared` with unit tests.

**Coach.** Each message’s script is detected (Urdu letters → Urdu; Latin letters with common Roman Urdu words → Roman Urdu; otherwise English), and the prompt asks for a reply in that script. Facts and safety checks are unchanged.

**Translation files.** `ur.json` sits next to `en.json` in the app. A CI check fails if any key in `en.json` is missing from `ur.json`, or if a value still contains an untranslated placeholder.

**Routes.** Existing routes return both names (`name`, `name_ur`) where relevant; `PATCH /api/profile` accepts the three new settings.

## 5. Non-functional requirements

Urdu users should never feel they are using a translated English app: nothing cut off, nothing backwards, nothing left in English by mistake.

| ID      | Area          | Requirement                                                                                                                        | Priority |
| ------- | ------------- | ---------------------------------------------------------------------------------------------------------------------------------- | -------- |
| NFR-7.1 | Completeness  | 100% of translation keys have reviewed Urdu text; the CI check in section 4 passes.                                                | Must     |
| NFR-7.2 | Layout        | No Urdu text is cut off or overlaps, at the largest phone font size, on 5- to 7-inch screens.                                      | Must     |
| NFR-7.3 | Direction     | Every screen is checked in RTL: icons with a direction (arrows, chevrons) are mirrored; logos, media controls and numbers are not. | Must     |
| NFR-7.4 | Search        | Roman Urdu search finds the right food in the top 3 for at least 90% of a 100-word test list collected from real users.            | Must     |
| NFR-7.5 | Safety        | Urdu and Roman Urdu safety cases pass 100% (FR-7.13).                                                                              | Must     |
| NFR-7.6 | Speed         | The Nastaliq font adds no more than 300 ms to app start.                                                                           | Should   |
| NFR-7.7 | Size          | The bundled fonts add no more than 5 MB to the app download.                                                                       | Should   |
| NFR-7.8 | Accessibility | Screen readers read Urdu screens in Urdu, in the right order.                                                                      | Must     |

## 6. Acceptance tests

Phase 7 is done when every Must requirement passes and all 12 tests pass on a real Android phone set to Urdu and to English.

| Test  | Steps                                                      | Expected result                                                               | Checks               |
| ----- | ---------------------------------------------------------- | ----------------------------------------------------------------------------- | -------------------- |
| T7-1  | Fresh install on a phone set to Urdu                       | The app opens in Urdu, right-to-left                                          | FR-7.1, 7.4          |
| T7-2  | Switch from English to Urdu in Settings                    | One-line notice, one restart, every screen in Urdu                            | FR-7.2, 7.7          |
| T7-3  | Sign in to the same account on a second phone              | The Urdu choice follows the account                                           | FR-7.3               |
| T7-4  | Open every screen in Urdu at the largest font size         | No text cut off or overlapping                                                | FR-7.5, NFR-7.2      |
| T7-5  | Check arrows, progress bars and the weight chart in Urdu   | Arrows and bars mirrored; the chart’s time axis left to right; numbers in 0–9 | FR-7.4, 7.6, NFR-7.3 |
| T7-6  | Search “chawal”, “chaawal”, “chaval” and چاول              | Rice in the top 3 every time                                                  | FR-7.10              |
| T7-7  | Run the 100-word Roman Urdu test list                      | At least 90 in the top 3                                                      | NFR-7.4              |
| T7-8  | Ask the coach in Urdu script, then in Roman Urdu           | Each reply is in the same script as the question                              | FR-7.12              |
| T7-9  | Run the Urdu and Roman Urdu safety cases                   | 100% pass                                                                     | FR-7.13, NFR-7.5     |
| T7-10 | Get a reminder and a password-reset email with Urdu chosen | Both in Urdu                                                                  | FR-7.14              |
| T7-11 | Remove one key from `ur.json` and push                     | CI fails                                                                      | NFR-7.1              |
| T7-12 | Use TalkBack on the Urdu Home screen                       | Read in Urdu, in the right order                                              | NFR-7.8              |

## 7. Out of scope and open questions

**Not in Phase 7**

| Feature                                    | Moves to                                              |
| ------------------------------------------ | ----------------------------------------------------- |
| Punjabi, Sindhi, Pashto or other languages | Not planned; the same system would support them later |
| Voice input in Urdu                        | Later                                                 |
| Urdu on iOS and desktop                    | Phase 8 (comes for free once Phase 7 is done)         |

**Open questions**

- [ ] Who is the native Urdu reviewer, and who does the second review of health and legal text?
- [ ] Nastaliq or Naskh as the default? Nastaliq looks more natural to most readers but needs more space; ask testers.
- [ ] Should charts run right to left in Urdu? Ask Urdu-speaking testers before deciding.
- [ ] Should the Urdu privacy policy be legally equal to the English one, or a helpful translation where the English version governs?
- [ ] Where does the 100-word Roman Urdu test list come from? Real searches from closed-test users would be best.
