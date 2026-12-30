# Design – decisions

The approved design is `design/easyfit-2.html` (open it in a browser; the pictures next to it show
the same screens). Where an SRS says something else about how a screen looks, the design wins. What
a screen must do still comes from the SRS files.

- DS-1: One 3D body stands behind the screens and shows the user's day: black liquid rises with the
  calories eaten, and drains during a rest. It is never the only place where something is shown; the
  number is always there as text (NFR-0.9).
- DS-2: The body is the free MakeHuman model (CC0, no credit needed). `body-data.json` holds it in
  packed form (0.7 MB). It follows the user's height, weight, and woman or man.
- DS-3: It is drawn with `expo-gl`, directly on the graphics chip, without a 3D engine. If the phone
  can't do that, the app works without the body.
- DS-4: There is one body for the whole app. Screens only say what it should do, so it glides from
  one screen to the next, and the model is loaded once.
- DS-5: With the phone's "remove animations" setting on, nothing moves by itself and changes happen
  at once.
- DS-6: Test builds have a screen "Test the 3D body" that measures the speed of the phone. The goal
  is 30 pictures a second or more on a cheap phone. The switch is `EXPO_PUBLIC_BODY_TEST` in
  `eas.json`; it is not set for the store version.
- DS-7: The app uses its own fonts, Barlow and Barlow Condensed (free, Open Font License). They are
  built into the app, so they also work offline. Urdu needs its own font in Phase 7.
- DS-8: Light or dark follows the phone until the user chooses with the drop at the top right. The
  choice is saved on the phone.
- DS-9: The bar at the bottom has Food, Gym and You. The Body and Coach tabs from the design are
  added in the phases that build them, so no tab leads to an empty screen.
- DS-10: The top of a screen shows the headline and the body; everything else lies on a sheet that
  slides over it. Lists and forms without a body keep a plain background, so they stay fast.
- DS-11: The body shows a movement only for the overhead press, the back squat, the curl and the
  deadlift with a barbell. For other exercises it just stands there: a similar movement would teach
  the wrong form.
- DS-12: Without an answer to "woman or man" ("Prefer not to say"), the body is halfway between.
- DS-13: The app icon is the same figure on the orange of the app.
- DS-14: `app.json` tells Android's code shrinker to keep all of `expo-gl`, the 3D view. Version
  58.0.4 has no such rule itself, and without it installed builds close at once: the view's
  constructor is removed and `flush`, which its C++ part looks up by name, is renamed.
- DS-15: The main button is swiped: its orange circle goes from the left end to the right end. A tap
  still works, for screen readers and for people who can't swipe. Letting go early takes it back.
- DS-16: A rating of 1 to 5 is one round bar: tap a step, or slide over it (NFR-3.9: the answer is
  always also a word).
- DS-17: While the liquid covers the screen, the 3D body stands still, so the phone has only one
  thing to draw. The liquid never jumps ahead after a hiccup; it goes on from where it was.
- DS-18: When the keyboard opens, every screen gets shorter and scrolls to the box that is typed in.
