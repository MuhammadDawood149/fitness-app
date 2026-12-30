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
