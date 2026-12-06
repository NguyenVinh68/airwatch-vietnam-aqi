# AirWatch

AirWatch is a local-first air quality dashboard for Vietnam. It uses a standalone account system, SQLite for account and station management, Open-Meteo for hourly modeled air quality, OpenStreetMap tiles for the map, and ExcelJS for styled workbook exports.

## Run on Windows

- Install Node.js 22.13 or newer and pnpm 10.
- Run `pnpm install --frozen-lockfile`.
- Run `pnpm dev` and open `http://127.0.0.1:3000`.
- The first account registered on that computer becomes the administrator. Later accounts can view the dashboard.
- The local SQLite database is created automatically in `data/airwatch.sqlite`.

The server binds to `127.0.0.1` by default. To use another port, set `PORT`; to bind to another interface, set `HOST` deliberately. Back up the `data` folder to preserve accounts and station changes.

## Deploy on Vercel

- Import this repository into Vercel and keep the project root at the repository root.
- Vercel uses `pnpm run build:vercel`; the Express function serves the API and single-page routes, while the built assets are copied into `public/` for CDN delivery.
- The current account and station store is SQLite. Vercel runs it under `/tmp/airwatch`, which is temporary function storage. Use a durable database before relying on hosted accounts or admin changes; temporary database contents may be lost when a function instance is replaced.

## Build and verify

- `pnpm check` checks TypeScript.
- `pnpm test` runs the automated checks.
- `pnpm build` creates the production bundle.
- `pnpm start` serves the production build.

Air quality values come from Open-Meteo's CAMS model grid and are estimates for the listed coordinates, not readings from physical sensors at those points. The chart contains hourly values; a background refresh checks for newer data every 10 minutes, while the model itself follows its provider's update schedule. The map uses OpenStreetMap tiles and shows the required attribution. Open-Meteo and OpenStreetMap retain their own usage terms.

