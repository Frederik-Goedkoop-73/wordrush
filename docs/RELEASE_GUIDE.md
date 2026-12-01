# Release guide

## Before the first TestFlight / internal test

1. Set real identifiers in `app.json`: `ios.bundleIdentifier`,
   `android.package`, `name`, `slug`.
2. Replace the placeholder icon: `assets/icon.png` must be 1024 × 1024 for the
   App Store (current placeholder is 256 × 256). Update `adaptive-icon.png` and
   `splash-icon.png`.
3. `eas login` and `eas init` (writes the EAS project id into app.json).
4. Run `npm run verify` and the physical-device checklist in TESTING.md.
5. Update `CHANGELOG.md` and `version` in app.json/package.json.

## Builds

```bash
eas build --profile preview --platform all      # internal testers
eas build --profile production --platform ios
eas build --profile production --platform android
eas submit --platform ios                       # TestFlight
eas submit --platform android                   # Play internal track
```

`eas.json` profiles: `development` (dev client, device), `development-simulator`,
`preview` (internal distribution), `production` (store, auto-increment build
numbers).

## Store metadata notes

- Privacy: no data collected, no network access, no tracking (App Store
  privacy label "Data Not Collected"; Play Data safety "No data collected").
- Encryption: `ITSAppUsesNonExemptEncryption` is false.
- Credits: include the SCOWL notice (THIRD_PARTY_NOTICES.md) in the app's
  about/licences section or store description.

## Updating after release

- Never rename achievement or shop ids.
- Schema changes need a migration (DATA_MODEL.md).
- Dictionary changes: bump `DICTIONARY_VERSION`, note in CHANGELOG.
