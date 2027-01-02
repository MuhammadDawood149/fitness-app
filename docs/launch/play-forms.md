# Answers for the Google Play forms

Checked against what the app really does on 2 January 2027. Check them again before each big release. Read Google's questions carefully: the words on their page may differ.

## Data safety

- Does the app collect or share user data? **Yes, it collects. It doesn't share.** Supabase only stores the data for us, which Google doesn't count as sharing.
- Is all data encrypted in transit? **Yes.**
- Can users ask for their data to be deleted? **Yes**, in the app and on the website's "Delete account" page.

| Data                                                        | Collected                      | Required?       | Why                         |
| ----------------------------------------------------------- | ------------------------------ | --------------- | --------------------------- |
| Email address                                               | Yes                            | Required        | Account                     |
| Name (display name)                                         | Yes                            | Required        | App functionality           |
| User IDs                                                    | Yes                            | Required        | Account                     |
| Other personal info (date of birth, sex)                    | Yes                            | Required        | App functionality (targets) |
| Health info (weight, measurements, pain, digestion, sleep)  | Yes                            | Partly optional | App functionality           |
| Fitness info (workouts, food, water)                        | Yes                            | Optional        | App functionality           |
| Other user-generated content (notes, own foods, feedback)   | Yes                            | Optional        | App functionality           |
| Crash logs and diagnostics                                  | Yes, once crash reports are on | Required        | Finding mistakes            |
| Location, contacts, photos, messages, calendar, web history | **No**                         |                 |                             |
| Advertising ID                                              | **No**                         |                 |                             |

## Health apps declaration

- Features: **Activity and fitness**, **Nutrition and weight management**, and **Sleep management** if the form asks about logging sleep.
- Is it a medical device, or does it diagnose or treat anything? **No.**
- Does it use Health Connect? **No.**

## Other questions

- Ads: **No.**
- App access: the reviewers need a test account. Make one in the production app, finish the setup questions, and type its email and password into the form.
- Target age: **16–17 and 18 and over.** Not for children.
- Content rating: no violence, no sex, no gambling. Users can't talk to each other. The text mentions no drugs.
- Exact alarms (`SCHEDULE_EXACT_ALARM`): used for the rest timer during a workout, which must ring on the second.
- Government app: No. Financial features: None.
