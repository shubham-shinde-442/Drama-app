# Native app setup (ROOM 12, Expo / React Native, iOS first)
Written 2026-11-14 by the native engineer. Zero cost: no Expo/Apple account, no EAS, no store, no payments.

## Sources checked (docs.expo.dev, fetched 2026-11-14)
- https://docs.expo.dev/get-started/create-a-project/ : `create-expo-app@latest` (no `--template`) currently creates an SDK 57 project; SDK 58 is in a "transition period" and is created with `--template default@sdk-58`. The page names no Node version beyond "Node.js (LTS)" and does not mention TypeScript flags or router (UNVERIFIED from this page).
- https://docs.expo.dev/versions/latest/sdk/video/ : `npx expo install expo-video`; docs describe SDK 58, recommended `expo-video ~58.0.14`; API used: `useVideoPlayer`, `VideoView` (`contentFit`, `nativeControls`), events `statusChange`, `playingChange`, `timeUpdate` (needs `timeUpdateEventInterval > 0`), `playToEnd`.
- npm registry (`npm view expo dist-tags`): `latest` = 58.0.25 (also sdk-57 = 57.0.33). `npx create-expo-app@latest native --yes` (create-expo-app 5.0.0) actually produced an **SDK 58** project (expo ~58.0.25, react-native 0.88.1, react 19.3.0). The docs page and the CLI disagree about which SDK "latest" is; we kept what the CLI generated (58) because it matches the latest npm tag and the expo-video docs. Reversible: re-scaffold with `--template default@sdk-57`.
- Node requirement read from `node_modules/expo/package.json` engines: `^22.13.0 || ^24.3.0 || ^26.0.0 || >=27`. Installed Node is 24.15.0 (ok), npm 11.12.1. Xcode 26.6.

## Scaffold
`npx create-expo-app@latest native --yes` (default template, TypeScript, includes expo-router). Then removed the demo screens/components and unused packages (`@expo/ui`, expo-device, expo-glass-effect, expo-symbols, expo-web-browser, react-native-web, react-dom, expo-image, expo-font). Added with `npx expo install`: expo-video, @react-native-async-storage/async-storage, expo-asset; dev: jest-expo, jest, @types/jest. Licences: root `LICENSES.md`, section "Native app dependencies".

## Layout (native/)
- `src/core/*.ts` ported pure logic (+ `types.ts`); `src/__tests__/*.test.ts` ported tests (jest-expo, names kept); `src/testing/` assert shim (node:assert-compatible over jest `expect`) and helpers.
- `src/screens` Home, Player, Paywall (RN `Modal` bottom sheet), Simple (Legal placeholders, End-of-series, catalog error), Root (navigation state machine).
- `src/app/` expo-router entry with a single route (`index`); navigation between screens is app state, like the web app's hash router. `src/theme/tokens.ts` ports docs/app/design/tokens.css.
- `src/data/catalog.json`, `copy.json` copied from app/data (copy is NOT auto-synced); `assets/media/` = 3 episodes (mp4 16 MB total), posters, .vtt. `src/data/media.ts` maps catalog paths to `require()`d assets. `metro.config.js` adds the `vtt` asset extension.
- Storage: core stays synchronous; `src/services/persist.ts` preloads AsyncStorage into memory at start and writes through.

## Commands (all local, no login)
```
cd native
npm test            # jest-expo
npm run typecheck   # tsc --noEmit (tests and src/testing are excluded from tsc)
npx expo run:ios    # local native build with Xcode (generates native/ios, not committed by us)
```
`expo export --platform ios` was run to confirm Metro bundles the app together with the 16 MB of media (it does).

## Deviations / notes
- S-1: the web app (app/core) was fixed concurrently by another agent (`recordPlayed` sets `last` only after >= 3 s watched; `markEnded` sets `last` on end; no `markOpened`). The native port adopts that design and its tests ("opened but never played -> Watch episode 1"). S-10 / AC-16 end guard was changed natively to `saved <= duration - 3` (test updated first in the ported test file); the web copy still uses 2.
- CC button accessible name is "CC, captions" (contains visible "CC", WCAG 2.5.3, review S-3) instead of the static "Captions" in the task text; state via `accessibilityState.selected`.
- Controls are always visible (no auto-hide), avoiding review S-4/S-5. Tap area toggles play/pause and is hidden from assistive tech.
- `bundleIdentifier` / android package `com.example.room12.dev` are placeholders, not registered anywhere.
- dialog.test (DOM) not ported (web-only).

## 2026-11-14 install note
`npx expo install <pkgs>` hits an npm ERESOLVE (react-dom 19.3.1 wants react ^19.3.1; project pins 19.3.0). Use `npx expo install <pkgs> -- --legacy-peer-deps`. That flag pruned `@react-native/jest-preset`, which is now an explicit devDependency (jest-expo needs it). tsc clean, jest 119/119 after the change.
