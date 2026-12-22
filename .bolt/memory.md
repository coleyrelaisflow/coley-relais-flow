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

- Framework: Vite + React.
- Dependency installs require lenient peer-dependency resolution (npm's strict resolver errors on this package set); the compatible install setting is persisted in `.bolt/prompt` so future installs succeed automatically.
- Test suite: 19 tests covering business logic, subscription handling, and app routing — all passing; use as regression check after changes.

## Open questions & assumptions

- No explicit `.bolt/prompt` user instructions existed at seed time beyond the persisted install setting.
- Backend/data layer for the app not yet observed; assume client-side or mock data until confirmed.