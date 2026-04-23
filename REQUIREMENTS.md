# Turno BMS Customer App — Requirements Document

**Project:** Turno BMS Customer App
**Platform:** React Native (Expo, TypeScript)
**Document version:** v1.0 (2026-04-17)
**Status:** In active implementation — Phases 1–5 complete, Phases 6–14 pending
**Repo:** `/Users/vtharun/dev/battery-app`
**Plan file:** `~/.claude/plans/sorted-sparking-bubble.md`

---

## 1. Overview

Turno is an EV/battery-solutions company that sells battery packs (3-wheeler EV packs + stationary ESS/UPS packs). This app is the **B2C customer-facing companion** for owners of those packs. Customers use it to monitor pack health in real time, receive alerts, view warranty information, and raise support tickets.

### 1.1 Problem statement
Today, Turno customers cannot see what's happening inside their battery unless they call support. A self-serve mobile app will (a) reduce support load, (b) build trust through transparency, and (c) catch problems early (cell imbalance, over-temp, low SoC) before they strand a customer.

### 1.2 Product goals
| Goal | Measurable success signal |
|---|---|
| Self-serve health monitoring | DAU ≥ 40% of monthly active customers after 3 months |
| Early problem detection | ≥ 30% of HIGH_DEV / FET_TRIP events result in ticket or check-in before pack failure |
| Reduce support tickets for status questions | 20% drop in "how is my battery doing?" tickets |
| Trust & retention | App-store rating ≥ 4.3 |

### 1.3 Non-goals (v1)
- Device control (no firmware updates / charge schedule changes from the app).
- B2B fleet manager tooling (installers and Turno admins are out of scope — customer role only).
- Payments & purchasing of new batteries.
- Social features (referrals, sharing).
- Cross-plant analytics (one plant at a time; a plant switcher is the only multi-plant UI).

---

## 2. Users & personas

### 2.1 Primary persona — Commercial 3-wheeler owner
- Owns 1–5 EV 3-wheelers fitted with Turno batteries (each pack = one "plant").
- Uses the app daily before routes and after charging.
- Non-technical. Speaks Hindi / Kannada / English. On a mid-range Android (4–6 GB RAM).
- Needs: battery status at a glance, alerts if something is wrong, easy way to reach support.

### 2.2 Secondary persona — Stationary ESS owner
- Small business with a stationary Turno ESS pack (UPS-style).
- Uses the app weekly / on demand.
- Needs: uptime status, warranty, service request.

### 2.3 Excluded personas (role gate)
- Installers, technicians, fleet managers, Turno staff. Different tooling.

---

## 3. Scope

### 3.1 In-scope for v1
1. **Auth:** Phone + OTP sign-in.
2. **Plants:** List customer's plants, switch between them.
3. **Real-time monitoring:** Live telemetry polling (10 s).
4. **Historical charts:** SoH vs Cycles, Energy (Wh charge/discharge), Cycles, EFC, Temperature — over Day / Month / Year / Lifetime.
5. **Device detail:** BMS identity, cell-level SoC/SoH grids, status decoders.
6. **Alerts & push notifications:** Rules engine + list + detail + FCM push.
7. **Warranty & documents:** Status, expiry, downloadable PDFs.
8. **Support tickets:** List, new ticket with optional attachments, chat thread.
9. **Profile & settings:** Name, units, language, theme, notification prefs.

### 3.2 Out-of-scope for v1
- Device control of any kind.
- Cell raw voltages (backend-only per spec).
- Pack voltage / pack current (backend-only per spec).
- Per-sensor temperature exposure (only Max/Min shown).
- In-app purchases.
- Cross-customer comparisons / leaderboards.

---

## 4. Locked product decisions

The following have been answered and should not be re-opened without product sign-off:

| Decision | Value |
|---|---|
| Platform | React Native (Expo with dev-client). Cross-platform iOS + Android. |
| TypeScript | Strict mode, `noUncheckedIndexedAccess: true`. |
| Audience | End customers only (B2C), single role. |
| Brand | Single brand: **Turno**. |
| Auth method | **Phone + OTP**. Dev OTP = `123456`. |
| Plants per user | Multiple; plant switcher in header. |
| Plant types | Both `ev` and `stationary` supported from a shared shell. |
| Hero UI | **BatteryStatusHero** (SoC fill + status chip + SoH + Cycles). NOT a solar power-flow — the telemetry has no Production/Grid/Load. |
| Cell detail surface | Customer sees **cell Individual SoC and SoH** (not raw cell voltages). Raw voltages are backend-only per PDF spec. |
| Data source | UI-first with mocked data; typed contracts so real API slots in. |
| SDK | Expo SDK **54** pinned (matches customer Expo Go). React 19.1, RN 0.81.5. |
| Dev OTP | `123456` (any phone number) — mocks only. |
| Theme | Emerald-green Turno brand, blue as info accent. Light + dark mode from day one. |
| Storage | AsyncStorage wrapper today (MMKV upgrade path preserved). |
| State | Zustand (client) + TanStack Query (server). |
| Mocks | In-process mock router in `src/mocks/handlers.ts` (no MSW — simpler for RN). |

---

## 5. Customer-visible parameter map

**Source of truth:** `~/Downloads/Dashboard - IoT - Dashboard parameters.pdf`.
Only yellow-highlighted fields from the PDF are shown in the customer app. Everything else is backend-only.

### 5.1 Customer-visible (from BMS)
- `Date`, `Time`
- `Battery_Status` — IDLE / CHG / DSCHG
- `SoC` (%), `SoH` (%)
- `Cycles`
- `Charging_Wh`, `Discharging_Wh`
- `Max_Temp`, `Min_Temp`
- `Alert_Status`
- `FET_Status`
- `Load_detection_Status`
- `CellBalance_status`

### 5.2 Customer-visible (derived / backend-computed)
- `Charge Cycles`, `Discharge Cycles`
- `Charge EFC`, `Discharge EFC`
- `Cell Individual SoC[]` (array, length = pack cell count)
- `Cell Individual SoH[]` (array, length = pack cell count)
- `Cell delta SoH — max`, `Cell delta SoH — min`, `Cell delta SoH` (spread)
- **Chart:** SoH vs Cycles (explicit PDF requirement)

### 5.3 Explicitly NOT shown to customer (backend-only)
- `Serial_Number` (shown only as BMS identifier on Device detail)
- `Pack_V`, `Pack_C`
- `Residual_Capacity`, `Rated_Capacity` (Ah values)
- Individual cell voltages `V1..Vn`
- Individual temperature sensors `T1..Tm`
- `Max_Volt`, `Min_Volt`, `Voltage_Deviation`
- `Temp_Deviation`, `FET_Temp`
- `Latitude`, `Longitude` (deferred; may surface for EV plants in v1.1)

**Guardrail:** any PR that renders a backend-only field to the customer UI must be rejected.

---

## 6. Functional requirements

### 6.1 Authentication (AUTH)

| ID | Requirement |
|---|---|
| AUTH-1 | On first launch, user sees a 1.5 s animated **Splash** screen (battery-fill logo + wordmark), then routes to Onboarding or Phone Entry based on persisted `onboardingDone` flag. |
| AUTH-2 | **Onboarding** is 3 swipeable slides with Skip / Next / Get Started. Shown only on first launch. |
| AUTH-3 | **Phone Entry** has a country-code picker (default +91 India, 6 preset countries in v1), 10-digit phone input, and mandatory Terms & Privacy checkbox. CTA disabled until valid phone AND terms accepted. |
| AUTH-4 | **OTP Verify** is a 6-digit input with auto-advance, backspace-reverse, paste-distribute, iOS SMS auto-fill (`oneTimeCode`), Android `autoComplete="sms-otp"`, haptic on each digit. |
| AUTH-5 | OTP has a 60 s resend countdown shown as a ring. After timeout, a tappable "Resend code" is available; tapping issues a new request and resets the timer. |
| AUTH-6 | On OTP success: if `user.name` is missing, route to **ProfileSetup** (name required, email optional); else route to Main. |
| AUTH-7 | Tokens persist via AsyncStorage; returning users skip Splash animation after hydration and go straight to Main. |
| AUTH-8 | Sign-out clears token, user, and current plant id. |

### 6.2 Plants (PLANT)

| ID | Requirement |
|---|---|
| PLANT-1 | After auth, call `GET /plants`. If only one plant, auto-select and jump to Overview. Else show **Plant List**. |
| PLANT-2 | Plant list shows name, `Serial_Number`, plant-type badge (EV / ESS), and cell count. |
| PLANT-3 | Header on every tab shows current plant name; tapping it opens a bottom-sheet **Plant Switcher**. |
| PLANT-4 | Selected plant id is persisted; app resumes to the last selected plant. |
| PLANT-5 | Switching plants re-fetches all data via React Query `queryKey` invalidation. |

### 6.3 Overview (OV)

| ID | Requirement |
|---|---|
| OV-1 | Hero widget: `BatteryStatusHero` — animated SoC fill (red < 20, amber < 40, green ≥ 40), status chip from `Battery_Status` (IDLE / CHARGING / DISCHARGING), SoH %, Cycles, "Updated HH:mm:ss". |
| OV-2 | Stat cards: Charging Wh today / Discharging Wh today / Max Temp / Min Temp. |
| OV-3 | Status chips row: Alert (from `Alert_Status`) / FET (CF + DF state) / Balance (from `CellBalance_status`) / Load (from `Load_detection_Status`). |
| OV-4 | δSoH summary: max / min / delta across cells. |
| OV-5 | Telemetry is polled every 10 s via `useTelemetry(plantId)`. Pauses when the app backgrounds; resumes on foreground. |
| OV-6 | Pull-to-refresh forces an immediate re-poll. |
| OV-7 | Skeleton loaders for all values until the first response arrives. |

### 6.4 Data tab (DATA)

| ID | Requirement |
|---|---|
| DATA-1 | Top-level tabs: **SoH vs Cycles** / Energy / Cycles / EFC / Temperature. |
| DATA-2 | **SoH vs Cycles** is the first-class chart (PDF mandate). Scatter / line of `(cycles, soh)` points over lifetime. |
| DATA-3 | Every chart has period sub-tabs Day / Month / Year / Lifetime with a date scrubber. |
| DATA-4 | Below each chart: summary stats (peak / avg / total as applicable). |
| DATA-5 | "Export CSV" button per chart (stub in v1 — generates a local file). |

### 6.5 Device tab (DEV)

| ID | Requirement |
|---|---|
| DEV-1 | Device list shows one row per BMS the user owns, with online/offline, model, firmware, and serial. |
| DEV-2 | **Battery detail** screen contains: identity block (SN, model, firmware, online), live status block (mirrors Overview hero), **Cell Individual SoC grid**, **Cell Individual SoH grid**, δSoH summary, status decoders, warranty card link, "Raise a ticket" action. |
| DEV-3 | Cell grid is interactive: tap a cell → bottom sheet with `{ index, SoC, SoH }`. Toggle between SoC and SoH coloring. |
| DEV-4 | Grid scales for both 16-cell and 96-cell packs (and anything in between). |
| DEV-5 | Grid colors are diverging around pack mean; outliers get a brand-color outline. |

### 6.6 Alerts (ALERT)

| ID | Requirement |
|---|---|
| ALERT-1 | Alerts rules engine parses telemetry + status fields into typed `Alert` objects with `code`, `severity`, `title`, `message`. |
| ALERT-2 | Supported codes: `NONE`, `HIGH_DEV`, `OVER_TEMP`, `UNDER_TEMP`, `OVER_VOLT`, `UNDER_VOLT`, `OVER_CURRENT`, `FET_TRIP`, `OPEN_WIRE_V`, `OPEN_WIRE_T`, `LOW_SOC`, `SOH_MILESTONE`, `OFFLINE`. |
| ALERT-3 | Severity ladder: `info` / `warning` / `error` / `critical`. |
| ALERT-4 | Alerts screen: list grouped by severity, tap → detail with triggering values and recommended action. |
| ALERT-5 | Bell icon in Overview header shows unread count; tap → Alerts list. |
| ALERT-6 | Push notifications via FCM + `@notifee/react-native`; deep-link into the relevant alert detail. |
| ALERT-7 | Settings → Notifications lets the customer disable categories (info, warning, error — critical always on). |

### 6.7 Warranty & documents (WARR)

| ID | Requirement |
|---|---|
| WARR-1 | Per-device warranty card: status (active / expiring / expired), start date, end date, remaining months. |
| WARR-2 | Documents list: label + download link (Turno manual, invoice, warranty certificate). |
| WARR-3 | Tap a doc → PDF viewer (inline, not external browser). |
| WARR-4 | "Raise warranty claim" button starts a new Support ticket pre-filled with device context. |

### 6.8 Support tickets (SUP)

| ID | Requirement |
|---|---|
| SUP-1 | Tickets list: subject, status chip (open / in_progress / resolved / closed), timestamp. |
| SUP-2 | New ticket: category select (Battery issue / Service visit / Warranty / Billing / Other), subject, description, up to 3 image attachments. |
| SUP-3 | Ticket detail: chat-style thread with `from: user / agent`, timestamps, attachments. |
| SUP-4 | User can add a message/attachment on any ticket in `open` or `in_progress` state. |
| SUP-5 | "Attach telemetry snapshot" toggle on new ticket (off by default) — includes current `CustomerTelemetry` JSON. |

### 6.9 Profile & Settings (ME)

| ID | Requirement |
|---|---|
| ME-1 | Profile header: avatar, name, phone. |
| ME-2 | Settings: theme (system / light / dark), language (en / hi / kn at minimum), units (°C default; °F optional), notification preferences. |
| ME-3 | Sign-out with confirmation. |
| ME-4 | About page: app version, privacy policy link, terms link, contact email. |

---

## 7. Non-functional requirements

### 7.1 Performance
- First-meaningful-paint on Overview ≤ 1.2 s after auth on a mid-range Android (Snapdragon 680 class).
- Battery hero + polling loop ≤ 2% CPU at idle.
- Cold start to Splash ≤ 2 s on a cleared install.
- All animations at 60 fps on Reanimated 4 UI thread (no JS-thread animations).

### 7.2 Connectivity
- Polling telemetry pauses while offline; show an offline banner.
- On reconnect, auto-refetch the active query.
- Show last-known values with a "stale" badge if > 60 s since last update.

### 7.3 Accessibility
- Minimum tap target 44×44 dp.
- Screen-reader labels on every interactive element.
- Reduce-motion: disable decorative animations (battery pulse, icon rings, page-dot expand), keep state-change animations (SoC interpolation, status chip crossfade).
- Contrast ≥ WCAG AA for text on both themes.

### 7.4 Internationalization
- i18next with en / hi / kn strings from v1.
- All user-visible strings go through `t()`; no inline literals in components (tables / labels live in `src/i18n/`).
- RTL layout not required for v1 (no RTL languages in target markets).

### 7.5 Privacy & security
- Token is stored in AsyncStorage only; no logs of PII.
- No analytics on screen content (only event names + IDs).
- Customer never sees another customer's data; every query is scoped by `plantId` owned by the authenticated user.
- Push notifications carry only IDs; the app fetches the detail after tap.

### 7.6 Error handling
- Global error boundary around the navigator.
- All network errors surface as inline states, not alerts (banners or per-field).
- Every screen has a defined empty state + loading state + error state.

---

## 8. Data model (TypeScript source of truth)

Located in `src/types/domain.ts`. Do not duplicate types elsewhere.

```ts
type PlantType = 'ev' | 'stationary';

type Plant = {
  id: string;
  serialNumber: string;
  name: string;
  type: PlantType;
  address?: string;
  timezone: string;
  installedAt: string;
  cellCount: number;
  tempSensorCount: number;
};

type BatteryStatus = 'IDLE' | 'CHG' | 'DSCHG';

type CustomerTelemetry = {
  plantId: string;
  at: string;                     // ISO
  localDate: string;              // YYYY-MM-DD
  localTime: string;              // HH:mm:ss

  status: BatteryStatus;
  soc: number;                    // 0..100
  soh: number;                    // 0..100
  cycles: number;

  chargingWhToday: number;
  dischargingWhToday: number;

  maxTempC: number;
  minTempC: number;

  alert: AlertCode;
  fet: { charge: boolean; discharge: boolean };
  loadDetection: LoadDetectionCode;
  cellBalance: CellBalanceCode;

  cellSoc: number[];              // length === plant.cellCount
  cellSoh: number[];              // length === plant.cellCount
  deltaSoh: { max: number; min: number; delta: number };
};

type AlertCode =
  | 'NONE' | 'HIGH_DEV' | 'OVER_TEMP' | 'UNDER_TEMP'
  | 'OVER_VOLT' | 'UNDER_VOLT' | 'OVER_CURRENT'
  | 'FET_TRIP' | 'OPEN_WIRE_V' | 'OPEN_WIRE_T'
  | 'LOW_SOC' | 'SOH_MILESTONE' | 'OFFLINE';

type LoadDetectionCode = 'NONE' | 'CHARGER' | 'LOAD' | 'BOTH' | 'UNKNOWN';
type CellBalanceCode   = 'IDLE' | 'BALANCING' | 'FAULT';

type Period = 'day' | 'month' | 'year' | 'lifetime';

type SohCyclesPoint = { at: string; cycles: number; soh: number };
type EnergySeries   = { period: Period; points: { t: string; chargingWh: number; dischargingWh: number }[]; totals: { charge: number; discharge: number } };
type CyclesSeries   = { period: Period; points: { t: string; charge: number; discharge: number }[];           totals: { charge: number; discharge: number } };
type EfcSeries      = { period: Period; points: { t: string; charge: number; discharge: number }[];           totals: { charge: number; discharge: number } };
type TempSeries     = { period: Period; points: { t: string; maxC: number; minC: number }[] };

type Alert    = { id; plantId; code; severity; title; message; at; read };
type Ticket   = { id; subject; category; status; createdAt; messages: {from; body; at; attachments}[] };
type Warranty = { deviceId; status; startsAt; endsAt; docs: {label; url}[] };
type User     = { id; phone; name?; email?; avatarUrl? };
```

### 8.1 Raw BMS payload → CustomerTelemetry
`src/lib/telemetry/parse.ts::parseTelemetry` is the **only** place the raw string payload is decoded. It handles:
- Underscore-delimited array fields (`cell_soc`, `cell_soh`, `cell_temperature`, ...).
- Placeholder values (`"-"`, `""`, `null`) → `null`.
- `fet_status` string → `{ charge, discharge }`.
- `cb_status` / `cell_status` / `temp_status` → per-bank decoded values.
- Right-sizes cell arrays to `plant.cellCount`.

### 8.2 API contracts (mocked in v1)
```
POST /auth/otp/request         { phone }                          → { requestId }
POST /auth/otp/verify          { requestId, code }                → { token, user }
GET  /me                                                          → User
GET  /plants                                                      → Plant[]
GET  /plants/:id                                                  → Plant
GET  /plants/:id/telemetry                                        → CustomerTelemetry    (poll 10 s)
GET  /plants/:id/energy        ?period&date                       → EnergySeries
GET  /plants/:id/cycles        ?period&date                       → CyclesSeries
GET  /plants/:id/efc           ?period&date                       → EfcSeries
GET  /plants/:id/temp          ?period&date                       → TempSeries
GET  /plants/:id/soh-cycles                                       → SohCyclesPoint[]
GET  /plants/:id/alerts        ?unread&cursor                     → Alert[]
PATCH /alerts/:id              { read: true }                     → Alert
GET  /plants/:id/devices                                          → Device[]
GET  /devices/:id/warranty                                        → Warranty
GET  /tickets  |  POST /tickets  |  POST /tickets/:id/messages
PUT  /me/notifications
```

---

## 9. Screen inventory & navigation

### 9.1 Screen list (25 total for v1)
```
Auth stack (5)
  ├── Splash
  ├── Onboarding
  ├── PhoneEntry
  ├── OtpVerify
  └── ProfileSetup

Root stack (2)
  ├── PlantList
  └── Main (tabs below)

Main tabs (4)
  ├── Overview
  ├── Data
  ├── Device
  └── Me

Stack screens reachable from tabs (9)
  ├── Plant switcher (bottom sheet)
  ├── Alerts list
  ├── Alert detail
  ├── Notification preferences
  ├── Warranty list
  ├── Warranty detail / PDF viewer
  ├── Tickets list
  ├── New ticket
  ├── Ticket detail (chat)

Nested bottom sheets (2)
  ├── Country picker (PhoneEntry)
  └── Cell detail (Device)

Settings sub-stack (3)
  ├── Settings home
  ├── Theme / Language / Units
  └── About
```

### 9.2 Deep links
- `turno://plants/:id` → Overview
- `turno://plants/:id/alerts/:alertId` → Alert detail
- `turno://plants/:id/device` → Device detail
- `turno://tickets/:id` → Ticket detail

---

## 10. Visual & interaction guidelines

### 10.1 Brand
- Primary: Turno emerald (`#0FA874` light / `#22C891` dark).
- Gradient stops: `brandGradientFrom` → `brandGradientTo` on every auth hero.
- Blue (`#2F6BF5`) is the "info" accent, used sparingly.
- No colored shadows; soft neutral elevation only.

### 10.2 Typography
- System font (SF / Roboto). No custom font loads in v1.
- Hero stats: 36–40 pt bold, -0.5 letter-spacing.
- Body: 15 pt regular, 20 pt line-height.
- Labels / captions: 12–13 pt, UPPERCASE with 0.4 tracking for status labels.

### 10.3 Spacing & radii
- Base spacing: 4 / 8 / 12 / 16 / 20 / 24 / 32.
- Radii: sm 6 / md 10 / lg 14 / xl 20 / pill 999.

### 10.4 Theme support
- Light + dark from day one. No hard-coded hex outside `src/theme/colors.ts`.
- System-follow by default; user override in Settings.

### 10.5 Animation guidelines (summary; full catalog in `animations.md`)
- Every animation serves orientation, state-change, input-feedback, latency-masking, or attention-guiding. Decorative-only motion is rejected in PR review.
- UI-thread via Reanimated 4 worklets. No JS-thread `Animated.timing`.
- Durations: micro 120–180 ms / standard 220–320 ms / large 450–600 ms / ceremony 800–1200 ms.
- Honor `AccessibilityInfo.isReduceMotionEnabled()`.
- **Never:** count-up numbers on polled telemetry, loop the cell-grid rainbow, pulse an idle battery hero, slide bottom-tab transitions, confetti on OTP.

---

## 11. Technical stack

| Concern | Library |
|---|---|
| Platform | Expo SDK 54 (dev-client enabled), React 19.1, RN 0.81.5 |
| Navigation | `@react-navigation/native` + native-stack + bottom-tabs + material-top-tabs |
| Server state | `@tanstack/react-query` (10 s polling for telemetry) |
| Client state | `zustand` (authStore, plantStore, uiStore) |
| HTTP | Tiny wrapper (`src/lib/api/apiClient.ts`) with `USE_MOCKS` env toggle |
| Storage | `@react-native-async-storage/async-storage` (MMKV upgrade path reserved) |
| Mocks | In-process handler table at `src/mocks/handlers.ts` |
| Forms / validation | `react-hook-form` + `zod` (forms beyond auth) |
| SVG | `react-native-svg` |
| Animation | `react-native-reanimated` 4 + `react-native-worklets` |
| Gestures | `react-native-gesture-handler` |
| Bottom sheet | `@gorhom/bottom-sheet` |
| Charts | `react-native-gifted-charts` (Phase 7) |
| Maps | `react-native-maps` (deferred; EV location in v1.1) |
| Icons | `lucide-react-native` |
| Haptics | `expo-haptics` |
| Gradient | `expo-linear-gradient` |
| i18n | `i18next` + `react-i18next` |
| PDF | `react-native-pdf` (Phase 10) |
| Push | `@react-native-firebase/messaging` + `@notifee/react-native` (Phase 9) |
| Testing | Jest + React Native Testing Library + Detox (E2E, later) |

**Do NOT** add MSW — the mock router is simpler on RN Hermes.
**Do NOT** add MMKV before native prebuild workflow is proven stable.

---

## 12. Project structure

```
battery-app/
├── App.tsx                     # providers: QueryClient, SafeArea, Gestures
├── index.ts                    # Expo entry, gesture-handler import
├── app.json, babel.config.js, metro.config.js, tsconfig.json, package.json
└── src/
    ├── navigation/             # RootNavigator, AuthNavigator, MainTabNavigator, linking, types
    ├── theme/                  # colors.ts, spacing.ts, typography.ts, index.ts (useTheme)
    ├── types/domain.ts         # single source of truth (section 8)
    ├── components/             # Screen, Header, Button, Card, Badge, Skeleton,
    │                           # BrandHero, BrandSheet, TextField, PhoneField, OtpField, CountdownRing
    ├── features/
    │   ├── auth/               # Splash, Onboarding, PhoneEntry, OtpVerify, ProfileSetup
    │   ├── plants/             # PlantListScreen, PlantSwitcherSheet
    │   ├── overview/           # OverviewScreen + BatteryStatusHero, StatusChip, StatCard
    │   ├── data/               # DataScreen + SohVsCyclesTab, EnergyTab, CyclesTab, EfcTab, TempTab
    │   ├── device/             # DeviceListScreen, BmsDetailScreen, CellGrid, CellDetailSheet
    │   ├── alerts/             # AlertsList, AlertDetail, NotificationPrefs
    │   ├── warranty/           # WarrantyList, WarrantyDetail, PdfViewer
    │   ├── support/            # TicketsList, NewTicket, TicketDetail
    │   └── profile/            # ProfileScreen, SettingsScreen, AboutScreen
    ├── lib/
    │   ├── api/                # apiClient.ts, endpoints.ts, queryClient.ts
    │   ├── telemetry/parse.ts  # raw BMS JSON → CustomerTelemetry
    │   ├── alerts/rules.ts     # telemetry → Alert[]
    │   ├── storage.ts          # AsyncStorage wrapper
    │   └── date.ts
    ├── mocks/                  # handlers.ts, sample-telemetry.ts, seed-plants.ts, seed-telemetry.ts
    ├── hooks/                  # useAuth, useCurrentPlant, useTelemetry, useTheme
    ├── store/                  # authStore, plantStore, uiStore
    └── i18n/                   # index.ts + en.ts / hi.ts / kn.ts (Phase 12)
```

---

## 13. Implementation roadmap

### 13.1 Phased delivery
| Phase | Deliverable | Status |
|---|---|---|
| 1 | Scaffold (Expo + nav shell + theme tokens + API client with USE_MOCKS) | ✅ Done |
| 2 | Auth (Splash → Onboarding → Phone → OTP, mock OTP `123456`) | ✅ Done |
| 3 | Plants gate + switcher + Overview shell | ✅ Done |
| 4 | Telemetry foundation (`parseTelemetry` + mock generator + `useTelemetry`) | ✅ Done |
| 5 | **BatteryStatusHero** + Overview content (stat cards, status chips, δSoH) | ✅ Done |
| 6 | Cell grid visualization (SoC + SoH heatmaps, cell detail sheet) | ⬜ Next |
| 7 | Data tab — **SoH vs Cycles** chart first, then Energy / Cycles / EFC / Temp | ⬜ |
| 8 | Device tab — Battery detail with identity, status, cell grid, warranty card | ⬜ |
| 9 | Alerts rules engine + list + detail + FCM push + notification prefs | ⬜ |
| 10 | Warranty + documents + PDF viewer | ⬜ |
| 11 | Support tickets (list + new + chat thread + attachments) | ⬜ |
| 12 | Me tab + profile + settings + i18n (en / hi / kn) + theme override | ⬜ |
| 13 | Polish — skeletons, empty states, error boundaries, pull-to-refresh, offline banner | ⬜ |
| 14 | Tests — unit (parser, alert rules) + integration (RNTL) + Detox E2E for the golden path | ⬜ |

### 13.2 Phase-6 starting point (next session)
Implement cell grid with these explicit sub-tasks:
1. `CellGrid` component — takes `{ values: number[]; metric: 'soc' | 'soh'; onCellPress(i) }`. Renders an N-cell grid with diverging color scale centered on the array mean.
2. `CellDetailSheet` — `@gorhom/bottom-sheet` modal with cell index, SoC, SoH, a micro-history placeholder.
3. `OverviewScreen` — add a compact `CellGrid` card below the δSoH card (read-only preview).
4. `BatteryDetailScreen` — full-size grid + metric toggle + outlier highlighting.

---

## 14. Current state — as of v1.0 of this document

### 14.1 What's done
- Full Expo SDK 54 project scaffold (`/Users/vtharun/dev/battery-app`).
- Dependencies installed and `npx expo install --check` green.
- TypeScript strict with `noUncheckedIndexedAccess`; `tsc --noEmit` clean.
- Bundle verified (`npx expo export --platform ios` → 3,160 modules, ~5.75 MB Hermes).
- Theme tokens for emerald Turno brand (light + dark).
- Reusable components: BrandHero, BrandSheet, TextField, PhoneField, OtpField, CountdownRing, Button (4 variants, 3 sizes), Card, Badge, Skeleton, Header, Screen.
- Auth flow redesigned: animated splash, 3-slide swipeable onboarding, phone entry with country picker, 6-digit OTP with paste + countdown ring, optional profile setup.
- Plants list + auto-select + persisted selection.
- `BatteryStatusHero` signature widget on Overview.
- 10 s polling via `useTelemetry` + mock generator fluctuating from the real sample JSON (`SOS15SHVBMS2404B01-0005`, 96-cell pack).
- Alert taxonomy defined; rules engine stubbed.
- Mock auth: any phone + OTP `123456`.
- Plan file and memory pointers saved (`~/.claude/plans/sorted-sparking-bubble.md`, `~/.claude/projects/.../memory/`).

### 14.2 What's not yet built
Phases 6–14 (see roadmap above). Stub screens exist for Data / Device / Me.

### 14.3 Known gaps / follow-ups
- `expo-env.d.ts` is not included in tsconfig — regenerated by Expo automatically, mostly fine; re-add to `include` if Expo globals are ever needed.
- `ios/` and `android/` folders exist from an earlier prebuild — safe to `rm -rf` and re-prebuild when switching to dev-client builds.
- `latitude` / `longitude` from telemetry are parsed but not surfaced; surface in v1.1 for EV plants (map pin on Overview).
- Gamification panel (₹ saved, kWh this month) is a v1.1 idea.
- Streaming (WebSocket) replaces polling once the backend supports it — wrapped in `useTelemetry`, zero UI change.

---

## 15. Acceptance criteria (golden path)

A build is releasable to beta when all of the following pass on a mid-range Android:

1. `npx expo install --check` reports **Dependencies are up to date**.
2. `npx tsc --noEmit` exits **0**.
3. `npx expo export --platform ios` completes with 0 errors.
4. Detox E2E **golden path**:
   - Cold start → Splash → Onboarding → Phone entry `9999999999` → OTP `123456` → (Profile setup with name `Test`) → Main → Overview shows live-updating SoC every 10 s.
   - Switch plant from header → Overview values update.
   - Device tab → Cell grid renders 96 cells → tap cell #12 → detail sheet opens with its SoC/SoH.
   - Data tab → SoH vs Cycles chart renders on mount → switch period → chart crossfades.
   - Alerts bell tap → Alerts list → tap HIGH_DEV → detail screen.
   - Raise a support ticket → appears in list.
   - Sign out → returns to Phone entry.
5. Light/dark mode flip at any point re-themes every screen without regressions.
6. Accessibility audit: all tap targets ≥ 44 dp, all interactive elements have labels, reduce-motion disables decorative motion only.
7. No hard-coded colors outside `src/theme/colors.ts` (lint rule).
8. No direct references to backend-only fields (raw cell voltages, `Pack_V`, `Pack_C`, per-sensor temperatures, `FET_Temp`, `Residual_Capacity`, `Rated_Capacity`) in any file under `src/features/`.

---

## 16. References

| Artifact | Location |
|---|---|
| Reference screenshots (SolarMan-style solar app) | Provided in conversation history; used for visual language only. |
| Sample BMS telemetry JSON | `src/mocks/sample-telemetry.ts` (verbatim from IoT team). |
| IoT Dashboard parameters PDF | `~/Downloads/Dashboard - IoT - Dashboard parameters.pdf` (authoritative customer-visible scope). |
| Full implementation plan | `~/.claude/plans/sorted-sparking-bubble.md`. |
| Animation spec | Provided in conversation history (section 10.5 summary). |
| Competitor visual inspiration (auth aesthetic) | "Kinetic Age" login screenshots — emerald hero + floating white card. |
| Turno public sites | https://turnovolt.in/ and https://www.turno.club/. |

---

## 17. How to resume in a new session

Point the new session at this file:

> Read `/Users/vtharun/dev/battery-app/REQUIREMENTS.md` and `/Users/vtharun/dev/battery-app/README.md`. Continue from **Phase 6 (Cell grid visualization)** per the roadmap.

The session will have the full locked context: tech stack, scope, data model, file layout, animation rules, acceptance gates, and what's already in the repo.
