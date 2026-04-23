# Turno BMS — Customer App

React Native (Expo + dev-client) customer app for Turno battery packs. Phases 1–5 of the implementation plan at `~/.claude/plans/sorted-sparking-bubble.md` are in place: auth, plants gate, Overview with a live-polling **Battery Status hero** driven by mocked BMS telemetry.

## Prerequisites

- Node 20+ and npm (or yarn / pnpm)
- Xcode 15+ (for iOS) and/or Android Studio (for Android)
- Expo dev-client build environment set up (first run only)

## First-time setup

```bash
# Install deps
npm install

# Generate native projects (iOS + Android). Required once.
npx expo prebuild

# Run on iOS simulator
npx expo run:ios

# Run on Android emulator
npx expo run:android
```

After the first `run:ios` / `run:android`, use `npm start` to launch Metro with the dev client.

## What works in this build (Phase 1–5)

- **Phone + OTP auth** — any 10-digit number accepts OTP `123456`.
- **Plants gate** — two mock plants (`Turno Truck #5`, `Turno ESS — Warehouse`). Selection is persisted.
- **Overview tab** — `BatteryStatusHero` with animated SoC fill; status chip (IDLE / CHARGING / DISCHARGING) from `Battery_Status`; SoH, Cycles. Alert / FET / Balancing / Load chips. Charging/Discharging Wh today, Max/Min Temp, δSoH summary.
- **Live polling** every 10 seconds — mock telemetry generator fluctuates values seeded from the real sample JSON.
- **Light + dark mode** — follows system.
- **Deep linking** — `turno://plants/:id`.

Stubs in place for `Data`, `Device`, and `Me` tabs. They render basic scaffolding and are built out in later phases.

## Toggle mocks vs real API

Mocks are ON by default. In `app.json` under `expo.extra`:

```json
{
  "USE_MOCKS": "1",
  "API_BASE_URL": "https://api.turno.example/v1"
}
```

Set `USE_MOCKS` to `"0"` and point `API_BASE_URL` at the real backend to exit mock mode.

## Project layout

```
battery-app/
├── App.tsx                  // Providers: QueryClient, SafeArea, Gestures, Navigation
├── index.ts                 // Expo entry
├── app.json                 // Expo config (dev-client, newArch)
├── babel.config.js          // reanimated plugin
├── tsconfig.json            // TS strict; @/ -> src/
└── src/
    ├── types/domain.ts      // Single source of truth
    ├── theme/               // Tokens: colors (light+dark), spacing, typography
    ├── components/          // Screen, Header, Button, Card, Badge, Skeleton
    ├── lib/
    │   ├── api/             // apiClient + endpoints + queryClient (USE_MOCKS switch)
    │   ├── telemetry/parse.ts  // raw BMS JSON -> CustomerTelemetry
    │   └── storage.ts       // AsyncStorage wrapper
    ├── mocks/
    │   ├── handlers.ts      // In-process mock router
    │   ├── sample-telemetry.ts  // The exact raw JSON you shared (for regression)
    │   └── seed-telemetry.ts    // Fluctuating mock generator
    ├── hooks/               // useTelemetry, useCurrentPlant, usePlants
    ├── navigation/          // Root / Auth / MainTab + deep linking
    ├── store/               // Zustand: authStore, plantStore
    └── features/
        ├── auth/            // Splash, Onboarding, Phone, OTP
        ├── plants/          // PlantListScreen
        ├── overview/        // OverviewScreen + BatteryStatusHero + StatusChip + StatCard
        ├── data/            // DataScreen (stub)
        ├── device/          // DeviceListScreen (stub)
        └── profile/         // ProfileScreen (stub)
```

## Customer-visible scope

Per the **IoT Dashboard parameters PDF**, this app surfaces only the yellow-highlighted
fields: `Date / Time`, `Battery_Status`, `SoC`, `SoH`, `Cycles`, `Charging_Wh`, `Discharging_Wh`, `Max_Temp`, `Min_Temp`, `Alert_Status`, `FET_Status`, `Load_detection_Status`, `CellBalance_status`, derived `Charge/Discharge Cycles`, `Charge/Discharge EFC`, `Cell Individual SoC[]`, `Cell Individual SoH[]`, and `Cell delta SoH` (max / min / delta). Raw cell voltages, per-sensor temperatures, pack voltage/current, and capacities in Ah are **backend-only** by spec and intentionally not rendered.

## What's next (Phases 6–14)

- Cell grid visualizations (SoC / SoH color-coded heatmap) on Device detail.
- Data tab: **SoH vs Cycles**, Energy, Cycles, EFC, Temperature charts over Day/Month/Year/Lifetime.
- Alerts rules engine + list + detail + push (FCM).
- Warranty + documents (PDF viewer).
- Support tickets (list / new / chat thread).
- Profile settings + i18n + theme overrides.
- Skeletons everywhere, pull-to-refresh, offline banner.
- Unit tests (parser, alert rules), integration tests (RNTL), Detox E2E.

## Troubleshooting

- **"Cannot resolve module @/..."** — run `npm start -- --clear` to reset Metro cache. Expo SDK 52+ reads path aliases from `tsconfig.json` automatically.
- **Reanimated "missing babel plugin"** — make sure `babel.config.js` has `'react-native-reanimated/plugin'` as the **last** entry.
- **Dev-client not launching** — re-run `npx expo prebuild` then `npx expo run:ios` (or Android). The dev-client is a custom build; it isn't fetched from the App Store.
