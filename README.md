# Currency Converter

A professional, responsive currency conversion web application built with React, TypeScript, Vite, and Tailwind CSS. It converts between 42 fiat currencies using the latest available rates from ExchangeRate-API's open endpoint, displays quoted-rate movement, and keeps favorites and recent conversions in local storage.

The app is a static single-page application. It requires no account, backend, API key, or environment variables.

## Features

- **Accurate conversion direction** — every result is calculated from the selected `FROM/TO` quote:

  ```text
  converted amount = source amount × current quoted rate
  ```

- **42 currencies** with searchable selectors, flags, currency names, symbols, and native decimal conventions (for example, JPY has 0 decimals while KWD has 3).
- **Live, latest-available rates** from `open.er-api.com` (ExchangeRate-API).
- **Rate movement tracking** for the selected pair:
  - current rate and previous valid rate;
  - absolute difference and percentage change;
  - up, down, unchanged, or unavailable status;
  - provider timestamps and pair-specific interpretation;
  - explicit explanation that movement never changes the conversion formula.
- **Safe handling of unavailable data**:
  - request timeout and network/API errors;
  - cache-aware loading with an explicit `Cached` label;
  - no fabricated, hard-coded, or silently substituted rates.
- **Currency swap** that preserves the amount and recalculates using the reverse quote.
- **Input validation** for empty, zero, negative, malformed, and excessively large values.
- **Favorites** for saving and restoring currency pairs.
- **Recent conversion history** on the device, including one-click restore.
- **Responsive layout** tested from 320 px phone widths through desktop widths.
- **Accessible controls** with keyboard-operable currency search, labels, focus states, live result announcements, and reduced-motion support.

## Technology Stack

| Layer | Technology |
| --- | --- |
| UI | React 19.2.6 |
| Language | TypeScript 5.9.3 |
| Build tool | Vite 7.3.8 |
| Styling | Tailwind CSS 4.1.17 |
| Tests | Vitest 5.1.2 |
| Utilities | clsx, tailwind-merge |
| Production packaging | vite-plugin-singlefile |

All application logic runs in the browser. Exchange rates are fetched directly from the provider over HTTPS.

## Project Structure

```text
Currency Convertor/
├── index.html                     # HTML shell, metadata, favicon
├── package.json                   # Scripts and dependencies
├── package-lock.json
├── tsconfig.json                  # Strict TypeScript configuration
├── vite.config.ts                 # React, Tailwind, alias, single-file build
├── README.md
├── public/
│   └── robots.txt                 # Crawler policy copied into the build
└── src/
    ├── App.tsx                    # Application state, rate loading, layout
    ├── main.tsx                   # React entry point
    ├── index.css                  # Tailwind import, global styles, motion rules
    ├── components/
    │   ├── AmountInput.tsx        # Controlled amount field and quick presets
    │   ├── ConversionResult.tsx   # Converted amount and loading/empty states
    │   ├── CurrencySelector.tsx   # Searchable, keyboard-accessible selector
    │   ├── FavoritesSection.tsx   # Saved pair list
    │   ├── HistorySection.tsx     # Recent conversions and restore action
    │   ├── RateDetails.tsx        # Rate, source, timestamps, movement panel
    │   └── SwapButton.tsx         # Currency swap control
    ├── services/
    │   └── exchangeRateApi.ts     # Provider integration, timeout, cache fallback
    ├── types/
    │   └── currency.ts            # Currency catalog and shared types
    └── utils/
        ├── cn.ts                  # Tailwind class merging
        ├── conversion.ts          # Amount validation, formula, movement math
        ├── format.ts              # Currency, rate, percentage, date formatting
        ├── rateHistory.ts         # Provider-update snapshots for movement
        └── storage.ts             # Validated localStorage helpers
```

## Requirements

- Node.js 20.19+ (or 22.12+)
- npm 10+
- A modern evergreen browser with `fetch`, `Intl`, and ES2020 support
- Internet access for live exchange rates

## Installation

```bash
npm install
```

No `.env` file is required. The application does not use an API key or expose sensitive configuration in frontend source code.

## Running Locally

```bash
npm run dev
```

Vite prints the local development URL, normally `http://localhost:5173`.

### Available Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server with hot reload |
| `npm run build` | Type-check with `tsc` and create the production bundle |
| `npm run preview` | Serve the production build locally |
| `npm test` | Run the Vitest suite once |
| `npm run test:watch` | Run tests in watch mode |
| `npm run typecheck` | Run strict TypeScript checking without emitting files |
| `npm run check` | Run tests and then the production build |

## Exchange Rate API

The app uses the keyless open endpoint:

```text
https://open.er-api.com/v6/latest/{BASE_CURRENCY}
```

Example:

```text
https://open.er-api.com/v6/latest/USD
```

Provider: [ExchangeRate-API](https://www.exchangerate-api.com)

The response supplies:

- the base currency (`base_code`);
- the full rate table (`rates`);
- the provider's last update timestamp (`time_last_update_unix`);
- the expected next update timestamp (`time_next_update_unix`).

### Data handling rules

- Rates are requested for the currently selected source currency, so the selected pair direction is unambiguous.
- The target rate is read directly as `rates[targetCurrency]`.
- A missing or non-positive rate is treated as unavailable; it is never replaced with a made-up value.
- The displayed "provider rate updated" timestamp comes from the API, not from the local clock.
- The note "Retrieved" shows when this browser obtained the rate data.
- A request timeout is 12 seconds.
- Concurrent requests for the same base currency are de-duplicated.
- Successful responses are cached in memory for 10 minutes.
- If a network request fails, a locally cached response up to 24 hours old may be used **only** with a clear `Cached rates` warning and the original provider update time.
- Cached data older than 24 hours is rejected rather than presented as current.

Provider terms and availability are controlled by ExchangeRate-API. The public endpoint currently updates daily; this project does not claim real-time tick-by-tick pricing.

## Conversion Formula

For a selected source currency `FROM`, target currency `TO`, source amount `A`, and current quote `R`:

```text
R = provider rates[TO] when the provider base is FROM
Converted Amount = A × R
```

Example: if `1 USD = 86 INR`, then `100 USD × 86 = 8,600 INR`.

The conversion result always uses the **current rate**. The previous rate and percentage change are presentation-only information and never adjust the formula.

### Amount validation

- Empty input is allowed while editing and shows an empty result state.
- Zero and negative values are rejected.
- Letters, scientific notation, and malformed decimals are rejected.
- Up to eight decimal places are accepted for input.
- Values above `1,000,000,000` are rejected to keep arithmetic within safe numeric limits for all supported quote rates.
- Pasted thousands separators are normalized.

## Exchange Rate Movement

Movement is calculated only from real observations stored by this app:

```text
absolute change = current rate − previous rate
percentage change = ((current rate − previous rate) / previous rate) × 100
```

The app stores the latest two **distinct provider update timestamps** for each pair in `localStorage`. When the provider publishes a new update, the previous latest rate becomes the comparison point.

### Direction interpretation

For a quote such as `USD/INR`:

- Rate rises from 85 to 86 → quote increased → USD strengthened against INR; one USD buys more INR.
- Rate falls from 86 to 85 → quote decreased → USD weakened against INR; one USD buys fewer INR.
- Equal rates → unchanged.
- No previous valid provider update is available → `Movement unavailable`; no change is invented.

The interface clearly states that movement compares the current provider update with the previous saved check, and that the converted amount uses the current rate rather than the difference.

## Local Storage

All persistence is local to the browser and optional. The app remains usable if storage is blocked or full.

| Key | Data |
| --- | --- |
| `currency_converter_history` | Up to 10 recent conversions |
| `currency_converter_favorites` | Saved currency pairs |
| `currency_converter_rate_snapshots_v1` | Latest and previous provider rate checkpoints per pair |
| `currency_converter_rates_cache_v1` | Offline fallback rate tables with retrieval timestamps |

Stored values are validated before use. Malformed entries are ignored.

## Testing

Run the automated unit tests:

```bash
npm test
```

Current tests cover:

- parsing valid, empty, zero, negative, malformed, and oversized amounts;
- direct conversion using the quoted rate;
- reverse-direction conversion using the reciprocal quote;
- invalid amount/rate handling;
- upward, downward, unchanged, and unavailable movement calculations;
- rate and percentage formatting;
- native currency decimal formatting, including JPY and KWD.

Run TypeScript checks and the production build:

```bash
npm run typecheck
npm run build
```

Build output is written to `dist/`. With `vite-plugin-singlefile`, the production artifact is primarily a self-contained `dist/index.html` with inlined CSS and JavaScript.

## Deployment

The app can be deployed to any static host that serves the `dist/` folder, including:

- Netlify
- Vercel
- Cloudflare Pages
- GitHub Pages
- an S3-compatible static bucket
- any standard web server

### Deployment steps

```bash
npm ci
npm run build
```

Publish the contents of `dist/`. There is no server-side runtime, database, or API proxy required.

Ensure the hosting domain can reach `https://open.er-api.com` from visitors' browsers. Because the app has no client-side routing, no SPA rewrite rule is required.

### Caching guidance

Serve the hashed production asset with a long cache lifetime. If you deploy the single-file build, use a short cache lifetime for `index.html` so new releases are picked up promptly. No service worker is included.

## Browser and Responsive Support

Verified layouts include 320 px, 390 px, 768 px, 1024 px, and 1440 px widths. The currency selector becomes a focused mobile dialog below 640 px and a desktop popover above it. Inputs use decimal keyboards on phones, and controls meet practical touch-target sizes.

## Known Limitations

- Rates are latest-available provider data, normally updated daily. They are not live interbank executable prices.
- The provider's free endpoint does not supply historical rates. Movement therefore requires the app to have observed a previous provider update for that pair; on a first visit it is correctly shown as unavailable.
- Movement is stored per browser/device and per currency pair. Clearing site storage resets the baseline and conversion history.
- Rates are indicative and can differ from bank, card, or payment-provider rates due to spreads and fees.
- Only the curated list of 42 fiat currencies is exposed in the selector. The provider may support additional codes, but they are intentionally not shown.
- There is no backend, authentication, trading, payment, or financial advice functionality.
