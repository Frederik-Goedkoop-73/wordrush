# Third-party notices

WordRush's own code, sound effects, music loop, icons and SVG art are original
to this project. No third-party samples, fonts, images or branding are bundled.

## Dictionary: SCOWL

The word list is derived from **SCOWL** (Spell Checker Oriented Word Lists) by
Kevin Atkinson, http://wordlist.aspell.net/, obtained through the npm package
`wordlist-english` 1.2.1 (MIT). The vendored lists and the full SCOWL copyright
file are in `data/dictionary/source/scowl/` (`SCOWL-Copyright.txt`).

SCOWL is distributed under a permissive licence:

> Copyright 2000-2016 by Kevin Atkinson
>
> Permission to use, copy, modify, distribute and sell these word lists, the
> associated scripts, the output created from the scripts, and its
> documentation for any purpose is hereby granted without fee, provided that
> the above copyright notice appears in all copies and that both that copyright
> notice and this permission notice appear in supporting documentation. Kevin
> Atkinson makes no representations about the suitability of this array for any
> purpose. It is provided "as is" without express or implied warranty.

SCOWL incorporates material from upstream sources (Moby Words II, which is in
the public domain, 12Dicts, ENABLE, UK Advanced Cryptics and others) under
their own permissive terms, all reproduced in `SCOWL-Copyright.txt`. Ship that
file (or a link to it) in the app's credits/licences screen; the Settings
screen already shows `DICTIONARY_CREDIT`.

The curated files (`commonThreeLetterWords.txt`, `allowlist.txt`,
`denylist.txt`) are project-authored selections from SCOWL entries; they add no
third-party content.

## npm dependencies

All runtime and development dependencies are open source. Versions as locked
in `package-lock.json`; transitive dependencies carry their own licences
(run `npx license-checker --summary` for the full tree before store release).

| Package | Version | Licence |
|---|---|---|
| @expo/metro-runtime | 58.0.17 | MIT |
| @react-native-async-storage/async-storage | 2.2.0 | MIT |
| @testing-library/react-native | 14.1.0 | MIT |
| @types/jest | 30.0.0 | MIT |
| @types/react | 19.3.3 | MIT |
| eslint | 9.39.5 | MIT |
| eslint-config-expo | 58.0.4 | MIT |
| expo | 58.1.0 | MIT |
| expo-audio | 58.0.12 | MIT |
| expo-constants | 58.0.16 | MIT |
| expo-font | 58.0.12 | MIT |
| expo-haptics | 58.0.8 | MIT |
| expo-linking | 58.0.17 | MIT |
| expo-router | 58.0.33 | MIT |
| expo-splash-screen | 58.0.15 | MIT |
| expo-status-bar | 58.0.5 | MIT |
| expo-system-ui | 58.0.7 | MIT |
| jest | 30.5.2 | MIT |
| jest-expo | 58.0.16 | MIT |
| prettier | 3.10.1 | MIT |
| react | 19.3.0 | MIT |
| react-dom | 19.3.0 | MIT |
| react-native | 0.88.1 | MIT |
| react-native-gesture-handler | 3.3.0 | MIT |
| react-native-reanimated | 4.7.1 | MIT |
| react-native-safe-area-context | 5.11.1 | MIT |
| react-native-screens | 4.30.1 | MIT |
| react-native-svg | 15.16.0 | MIT |
| react-native-web | 0.21.4 | MIT |
| react-native-worklets | 0.13.0 | MIT |
| test-renderer | 1.3.0 | MIT |
| tsx | 4.23.15 | MIT |
| typescript | 6.0.3 | Apache-2.0 |
| wordlist-english | 1.2.1 | MIT |
| zustand | 5.1.0 | MIT |
