# Project memory

## Product intent & audience

- "Colis Relais": French-language order management system for a parcel relay point.
- Pages: orders, stock, accounts, subscription billing, settings.
- Audience: relay-point staff managing parcels and inventory.

## Brand personality & voice

- UI and content are entirely in French; keep all user-facing copy French.

## Visual design & UX direction

- Multi-section app with side/main navigation across distinct functional pages (orders, stock, accounts, billing, settings).

## Decisions, constraints & rationale

- Stack: Vite + React via TanStack Start (server-rendered, Nitro-based).
- Build/output: app originally output to `.output`; build was changed (explicit Nitro static options) to always write static files to `dist` (client in `dist/client`, server in `dist/server`). Added `.bolt/config.json` declaring `npm run build` with output dir `dist` so the preview/publish pipeline finds the build without special flags.
- A legacy build wrapper wrote to `dist` only when a sandbox/Lovable flag was set; that conditional was bypassed in favor of unconditional `dist` output.
- Dependency installs require lenient peer-dependency resolution (npm's strict resolver errors on this package set); the compatible install setting is persisted in `.bolt/prompt` so future installs succeed automatically.
- Test suite: 19 tests covering business logic, subscription handling, and app routing — all passing; use as regression check after changes.

## Open questions & assumptions

- No explicit `.bolt/prompt` user instructions beyond the persisted install setting.
- Backend/data layer not yet observed; assume client-side or mock data until confirmed.