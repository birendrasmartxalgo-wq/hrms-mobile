# Mobile performance baseline — Calendar slice

Established alongside the Calendar screen vertical slice (Phase A–D of the
mobile rebuild). These numbers become the floor that subsequent screens must
not regress against.

## How to measure

The app prints perf markers to the Metro console in `__DEV__` builds. They
come from `apps/mobile/src/perf/markers.ts` and are stamped at four points:

| Marker | Where | Meaning |
|---|---|---|
| `app:bundle` | `src/perf/markers.ts` module load | Earliest moment the JS bundle is parsed |
| `app:tti` | `app/_layout.tsx` after `isHydrated && !isChecking` | Auth gate + version gate done, first navigable route mounted |
| `calendar:mount` | `app/(tabs)/calendar.tsx` first render | Tab switched to Calendar |
| `calendar:dataReady` | `app/(tabs)/calendar.tsx` when `monthly` query resolves | TanStack hook returned data; grid colorised |

Two derived measures are logged automatically:

```
[perf] cold start TTI: <N>ms        (app:bundle → app:tti)
[perf] calendar mount → first data: <N>ms   (calendar:mount → calendar:dataReady)
```

### Procedure

1. **Build**: `bunx expo run:android --variant debug` from `apps/mobile/`. First-time build is 5-15 min.
2. **API**: `cd apps/api && bun run src/index.ts` — needs to be up on port 6000. Verify `http://localhost:6000/api/v1/health` returns `{ok:true}` from the host; the emulator reaches it via `http://10.0.2.2:6000`.
3. **Metro**: in a separate terminal, `cd apps/mobile && bunx expo start --dev-client` (or just `bun run start`). Confirm Metro picks up the connected emulator.
4. **Cold start**: fully close the app — `adb shell am force-stop com.smartxalgo.hrms` — then relaunch from the emulator's launcher (not from Metro). Read `[perf] cold start TTI: Nms` from the Metro console.
5. **Login**: `admin@smartxalgo.com / admin123` (in-memory mode credentials per repo CLAUDE.md), or the DB seeder credentials if running against a persistent Mongo.
6. **Tab to Calendar**: from Home, tap the Calendar tab. Read `[perf] calendar mount → first data: Nms`.
7. **Month swipe**: tap prev/next chevrons in the AppBar. Each fires a fresh `useMonthlyAttendanceQuery` — note visible jank.
8. **FPS**: enable Perf Monitor on Android — shake device (Ctrl+M in emulator) → "Show Perf Monitor". Record JS / UI thread FPS while idle, scrolling, and swiping months.
9. **Bundle size**: `cd apps/mobile && bunx expo export --platform android --output-dir ./.dev-export` then check `_expo/static/js/android/*.hbc` size. `rm -rf .dev-export` after.

Re-run on the **same device/emulator** each time. Numbers vary 2–3× between a Pixel 5 emulator and a low-end physical device — capture both rows if you have hardware.

## Targets and floor

The Calendar slice should comfortably fit inside these envelopes against the
emulator with `apps/api/` on `localhost`. Anything 50% above is a regression
worth investigating.

| Metric | Target | Notes |
|---|---|---|
| Cold-start TTI | < 2,000 ms | Below this is `app:bundle → app:tti`. Bundle parse + hydrate + version-check + first paint. |
| Tab switch → first byte | < 100 ms | UI alone; precedes data fetch. |
| Tab switch → data rendered | < 800 ms | `calendar:mount → calendar:dataReady`, dominated by `/attendance/monthly` round-trip. |
| Month swipe → data rendered | < 600 ms | Cached month re-renders ~instant; uncached month is a fresh fetch. |
| JS frame rate, scroll | ≥ 58 fps | Calendar's flat content makes this easy on Hermes + new arch. |
| JS frame rate, month swipe | ≥ 55 fps | Brief dip during data swap is acceptable. |
| Android debug bundle | < 4 MB JS | Excludes native code; this is the JS that crosses the bridge. |

## Observed numbers

Fill these in after the first developer build (Phase E). Use one row per
device/emulator class.

| Date | Device | Cold-start TTI | Calendar data | Swipe data | Scroll FPS | Swipe FPS | Bundle |
|---|---|---|---|---|---|---|---|
| _2026-05-16_ | _Pixel 5 emu (API 34, Hermes, new arch)_ | _TBD_ | _TBD_ | _TBD_ | _TBD_ | _TBD_ | 2.5 MB (Phase E, pre-migration) |
| _2026-05-16_ | _same emu, post-M1–M6_ | _TBD_ | _TBD_ | _TBD_ | _TBD_ | _TBD_ | 4.0 MB (Unistyles + full icon set + svg added) |

## Known one-time costs to ignore

- The **first** request after launch pays a TLS+handshake cost the cache
  doesn't see. Pre-warm with a `/health` ping if you're testing only the
  Calendar fetch.
- Reanimated installs its worklets module on first frame; expect the very
  first cold-start to be ~50 ms slower than every subsequent one.
- Expo Router builds its route table once at start. This is in `app:bundle → app:tti`.

## Future markers to add

When the next vertical slices land, add markers paired with screen names
following the same convention so they all show up in one log scan:

```
attendance:mount / attendance:dataReady
tasks:mount     / tasks:dataReady
chat:mount      / chat:dataReady
```

Resist adding more than two markers per screen — noise overwhelms signal
fast.
