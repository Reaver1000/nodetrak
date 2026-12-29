# NodeTrak

![NodeTrak banner](docs/brand/banner.png)

[![CI](https://github.com/Reaver1000/nodetrak/actions/workflows/ci.yml/badge.svg)](https://github.com/Reaver1000/nodetrak/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178c6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-offline--first-5a0fc8)

NodeTrak is an open-source, offline-first progressive web app for anonymous fault reporting on factory floors. Frontline staff report the small, recurring faults that never reach a maintenance record, in a few taps, with or without a network connection, and without the report ever being tied to them. Managers get a dashboard that ranks bottlenecks and calculates the downtime they cause. A stock tab built for small shops applies the same approach to shelf counts and manager walk-rounds.

## Playable demo

Try the live demo at **https://reaver1000.github.io/nodetrak/**.

It runs a fictional corner shop, Corner Store Erfurt, with 250 products across 21 shelves, three walk-rounds and a set of fixture faults. The catalogue is curated smaller than the 10,000 item scale test so there is less to scroll on a phone; the list, import and ordering code is the same. No sign-in is needed. Use the Manager / Staff switch at the top to move between the manager dashboard and the staff reporting and counting flows.

The demo is a static build with no backend. Every `/api` call is answered inside the browser and state is saved in that browser's `localStorage`, so one visitor cannot see or change another visitor's copy. **Reset demo** clears local changes and reloads the seeded shop. The demo build makes no third-party requests.

To build and preview the demo locally:

```bash
VITE_DEMO_MODE=true VITE_BASE=/ npm run build
npx vite preview
```

On Windows PowerShell, set `$env:VITE_DEMO_MODE="true"` and `$env:VITE_BASE="/"` before `npm run build`. The GitHub Pages workflow in `.github/workflows/pages.yml` builds the same app with `VITE_DEMO_MODE=true` and `VITE_BASE=/nodetrak/`.

## Why NodeTrak

A machine that stops for three minutes every hour loses roughly four hours a week, yet its maintenance record can still show zero unplanned stoppages. The faults that cause that loss are the ones people clear by hand and never log.

People stay quiet for a reason: reporting a recurring fault on your own machine can read as an admission that you cannot handle it. Anonymity and low-friction submission change whether a fault gets reported at all. NodeTrak is built around those two levers, with the reporting flow and the database schema both designed to keep reports anonymous.

## What it does

- Reports a fault in seconds through a step-by-step wizard, with `Other / Not listed` fallbacks so an incomplete registry never blocks a report.
- Works with no connection. Reports go into a local IndexedDB queue and upload automatically when the network returns. There is no separate offline mode to learn.
- Guarantees anonymity structurally. No user, device or session identifier is attached to a report, and the schema provides no path to attribute one.
- Derives real downtime by pairing each failure event with the resolution that follows it and flagging incidents that are still open.
- Ranks bottlenecks in a manager dashboard: Pareto by machine, issue-type distribution, downtime events and a recent-report feed.
- Includes a machine registry with QR labels, machine retirement that keeps history, and role-based user management.
- Controls access with Google Sign-In, a local allow-list, role-based access and server-side sessions in HTTP-only cookies.
- Meets WCAG 2.2 Level AA, checked with automated tooling, keyboard traversal and screen-reader testing.
- Adapts to the workplace through setup templates. Pick an environment and NodeTrak sets the four hierarchy labels, a seeded example structure and matching issue types.
- Includes a **Stock** tab for counting stock on the shelves. Load a supplier or ordering CSV of up to 10,000 items with shelf locations, let staff record counts as they walk past, and ask for a walk-round of one area when it is quiet. Counts, low-stock items and walk progress appear on the manager dashboard within seconds.

## Workplace templates

NodeTrak starts from the dashboard. On a fresh workspace the analytics page points to the template picker in Machine Registry, where ten workplace templates are available:

| Template | Factory label | Areas | Machines | Parts | Example site |
|---|---|---|---|---|---|
| Manufacturing workshop | Factory | Area | Machine | Part | Meridian Precision Works |
| Fulfilment warehouse | Warehouse | Zone | Equipment | Component | Northgate Fulfilment Centre |
| Hospital ward | Hospital | Ward | Device | Accessory | St. Marien Klinikum |
| Office | Office | Floor | Station | Networking | Kontorhaus Erfurt |
| Commercial kitchen | Kitchen | Section | Appliance | Component | Kantine am Anger |
| Data centre | Data Centre | Hall | Rack | Component | Rechenzentrum Erfurt Nord |
| Laboratory | Laboratory | Lab | Instrument | Module | Institut fuer Materialpruefung |
| Construction site | Construction Site | Zone | Plant | Attachment | Baustelle Erfurt Sued |
| Farm | Farm | Area | Equipment | Part | Oakfield Farm |
| Small shop | Shop | Section | Shelf | Bin | Corner Store Erfurt |

Applying a template replaces the current hierarchy and labels. Reports already stored keep the IDs they were written with. Every label and structure can still be edited by hand in Machine Registry after choosing a template.

## Stock counts and walk-rounds

The **Inventory** tab is a stock list built from what staff physically see on the shelves. A small shop with 10,000 items can load its supplier or ordering list as CSV, then pickers, packers and shop staff record counts as they walk past. Each row shows the last observed quantity, the time someone last looked and the exact shelf, so the list is as close to real time as the walk-round makes it. It is not synced from a till or a warehouse system.

- **Catalogue at scale:** names, SKUs, shelf locations, categories, units, reorder and target levels. Search, area, status, category and sort filters run in SQLite and the list is paginated (25 items, or 50 during a walk), so a 10,000 item catalogue stays fast in the browser. Counting is inline: type the number, press Enter, and focus moves to the next uncounted row.
- **Near real-time view:** the stock list, the manager dashboard panel and walk-round progress poll every few seconds. New counts, low items and recently counted items appear without a reload. Every row carries its own last-count time, and the summary splits items into counted and not counted in the last 24 hours.
- **Walk-rounds:** a manager asks for one area to be counted when it is quiet, with an optional note. The request moves through Requested, In progress and Done. Staff start or pause the walk, see the area in shelf order, can hide items already counted in that walk, and finish when done. Counts made during a walk are linked to it.
- **Anonymous counts:** `stock_counts` has no author, device or session column, same as fault reports. Managers can edit the catalogue, set reorder and target levels, delete items and delete walk-rounds. Staff can add an item they find on the shelf, and its first count can join the open walk.
- **Low stock and ordering:** an item needs ordering when its last count is zero or at or below its reorder level. The dashboard lists the top items with shelf, last count time and a suggested order quantity from the target level. `GET /api/stock/export.csv?status=low` exports that list.
- **Order-system hook:** `GET /api/stock/overview`, `/api/stock/items` (filtered and paginated), `/api/stock/counts` and `/api/stock/walks` return JSON with area ids, shelf locations and ISO timestamps. `GET /api/stock/export.csv` returns a flat manager CSV with factory and area names, SKU, name, quantity, reorder and target levels, suggested order, stock status, count timestamp and linked walk. Predictive ordering is not built in; the JSON and CSV exports are the seam where an order list or ordering system connects.
- **Honest freshness:** nothing syncs with a till, ERP or sensor. A quantity is one person's count at a point in time, and the UI shows when that was on every row.

## Screenshots

The screenshots show the app running against seeded demo data for the fictional Corner Store Erfurt shop, including a 10,000 item stock catalogue and a walk-round in progress.

| Manager dashboard | Report a fault |
|---|---|
| ![Manager dashboard showing Pareto ranking and downtime events](docs/screenshots/dashboard.png) | ![Fault-reporting wizard at the fault-category step](docs/screenshots/report-fault.png) |

| Mark a machine back online | Offline capture |
|---|---|
| ![Resolution confirmation screen](docs/screenshots/mark-back-online.png) | ![Application operating offline with status indicator](docs/screenshots/offline.png) |

| Stock counts and walk-rounds | Workplace templates |
|---|---|
| ![Stock tab with a 10,000 item catalogue, walk-round requests and inline counts in shelf order](docs/screenshots/inventory.png) | ![Workplace template picker in the machine registry with ten environments including Small shop](docs/screenshots/templates.png) |

## Quick start

Requires Node.js 22 or later.

```bash
npm install
npm run dev
```

The app opens at <http://localhost:3000>.

With no Google credentials configured, the login screen offers a development sign-in as either employee or manager, so the app runs immediately. That bypass is disabled the moment a client ID is present and is unreachable when `NODE_ENV=production`.

Open Machine Registry after signing in as manager to choose a workplace template or edit the hierarchy.

## Tests

```bash
npm test          # unit and integration (Vitest): 46 tests
npm run test:watch
npm run test:e2e   # Playwright end-to-end specs
```

- **25 unit tests** cover downtime pairing, open-failure detection, the workplace templates, stock item and count validation, walk-round validation and CSV parsing.
- **21 integration tests** exercise the real authentication middleware and the API against an in-memory SQLite database.
- **5 Playwright specs** cover the operator flow and an offline-to-online synchronisation cycle.

## Environment variables

Copy `.env.example` to `.env` (it is git-ignored) and fill in the values.

| Variable | Scope | Purpose |
|---|---|---|
| `VITE_GOOGLE_CLIENT_ID` | Build-time, browser | Renders the Google Sign-In button |
| `GOOGLE_CLIENT_ID` | Server | Verifies ID tokens; required in production |
| `BOOTSTRAP_MANAGER_EMAIL` | Server | Email allowed to claim the manager role on an empty database |
| `NODE_ENV` | Server | `production` enables static serving and the fail-closed auth guard |
| `DB_PATH` | Server | SQLite file location (defaults to `nodetrak.db`) |
| `PORT` | Server | Listen port (defaults to `3000`) |

## Design decisions

### Anonymity is structural, not a policy

A privacy promise that depends on administrators behaving well is only as durable as their goodwill. The guarantee is enforced by the schema:

```sql
CREATE TABLE IF NOT EXISTS logs (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  log_type    TEXT    NOT NULL DEFAULT 'failure',
  factory_id  TEXT    NOT NULL,
  area_id     TEXT    NOT NULL,
  machine_id  TEXT    NOT NULL,
  part_id     TEXT,
  issue_type  TEXT    NOT NULL,
  description TEXT    NOT NULL DEFAULT '',
  timestamp   INTEGER NOT NULL
);
```

There is no author, device or session column, and therefore no join path to the `users` table. The query that would attribute a report cannot be written. The client side follows the same rule: the submission code never gathers an identifier to strip later.

This is a deliberate trade-off. It makes per-operator analysis impossible and removes any way to follow up with a reporter for detail. Those capabilities were given up in exchange for reports being made at all.

### Capture is decoupled from transmission

The wizard writes to **IndexedDB** and returns; it never touches the network. A separate poller uploads when connectivity allows and clears the local queue only after the server confirms receipt:

```ts
const res = await fetch('/api/logs/sync', { /* ... */ });

if (res.ok) {
  await clearSyncedLogs(pending.map(p => p.id));
}
```

That single `if` gives **at-least-once delivery**. A report may be transmitted twice, but it cannot be lost. For a system whose purpose is correcting systematic under-reporting, a duplicate is cheaper than a silent gap. Server-side, each batch is inserted inside a transaction, so a partially applied sync is impossible.

### Downtime, not just fault counts

It is easy to rank which machine collected the most complaints, but that does not say what the faults cost. Duration requires knowing when a machine came back, which led to a second event type (`resolution`), a second path through the wizard and a pairing function that walks each machine's events in time order as a single-slot state machine (`src/lib/pairLogs.ts`).

### Authentication is delegated; authorisation is local

Google verifies who someone is. The application decides what they may do by looking the verified email up in a local allow-list. ID tokens are verified server-side against Google's published keys (issuer, audience and `email_verified` are checked) rather than trusting what the client asserts. Sessions are 64-character random identifiers held in HTTP-only cookies and stored server-side, so sign-out and role changes take effect immediately. The server refuses to start in production without an identity provider, so it fails closed instead of silently serving an open API.

### Accessibility is part of done

Automated tools catch only part of the WCAG criteria, so the audit used Lighthouse and axe DevTools for machine-decidable checks, plus manual keyboard traversal and NVDA screen-reader testing. A re-audit after unrelated feature work found three new failures, which is a useful reminder that conformance belongs to the current version of the code. The interface scores 100 for accessibility in Lighthouse.

## Architecture

![Component and deployment view](docs/diagrams/architecture.png)

A React single-page client and an Express server share one process and one origin, so there is no CORS configuration and no divergence between development and production routing. In development Vite runs as Express middleware; in production the built bundle is served statically. SQLite keeps the deployment to a single file.

- **Offline synchronisation** - ![offline sync activity diagram](docs/diagrams/offline-sync.png)
- **Authentication flow** - ![authentication sequence diagram](docs/diagrams/auth-sequence.png)
- **Data model** - ![entity-relationship diagram](docs/diagrams/data-model.png)
- **Use cases** - ![use case diagram](docs/diagrams/use-case.png)

## Tech stack

| Layer | Choice |
|---|---|
| Client | React 19, TypeScript, Tailwind CSS 4, Recharts, lucide-react |
| Fonts | Space Grotesk and Instrument Serif, self-hosted |
| Server | Node.js, Express 4, served through tsx |
| Persistence | SQLite via better-sqlite3 (server), IndexedDB via `idb` (client queue) |
| Auth | Google Identity Services, `jose` for JWT/JWKS verification |
| Build | Vite 6 |
| Test | Vitest, Supertest, Playwright |

## Deployment

A multi-stage `Dockerfile` and a `fly.toml` are included. The container builds the client bundle, installs a Linux-compiled `better-sqlite3` and runs the server against a mounted volume at `/data`.

```bash
docker build --build-arg VITE_GOOGLE_CLIENT_ID=... -t nodetrak .
docker run -p 3000:3000 -v nodetrak-data:/data \
  -e GOOGLE_CLIENT_ID=... -e BOOTSTRAP_MANAGER_EMAIL=... nodetrak
```

The server intentionally refuses to start with `NODE_ENV=production` and no `GOOGLE_CLIENT_ID`. If a deploy fails its health check immediately, that is the first thing to check.

## Project status

NodeTrak is an open-source project and a working reference implementation of offline-first data capture, structural anonymity and tested full-stack TypeScript. Issues and pull requests are welcome.

## Licence

[MIT](LICENSE) (c) 2026 David Buchan
