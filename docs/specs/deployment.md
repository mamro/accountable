# Spec: Deployment

Part of the Accountable spec. The index is in `docs/spec.md`. How Accountable is hosted.

## Where it runs

- **Render, free plan, one web service.** FastAPI serves both the API (under `/api`) and the built frontend (everything else; an unknown address that isn't under `/api` gets the app's `index.html`, so reloading any screen works). The service answers at its `onrender.com` address.
- **Supabase** holds the data (Postgres) and the accounts (Supabase Auth).
- `render.yaml` at the repo root describes the service: how it is built (install the backend, build the frontend), how it starts (uvicorn on all interfaces, on the port Render gives it), and the names of the three settings. It holds no values for them.
- The settings `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` are entered in Render's dashboard. The two Supabase ones are also needed when the frontend is built, because the browser needs them. The database address never reaches the browser.
- There is no health-check path: every API route refuses signed-out requests, so `render.yaml` leaves `healthCheckPath` out and Render treats the service as up once it listens on its port.
- **Migrations run when the service starts**, before it takes requests, so a new version brings the database up to date by itself. Running them again changes nothing. The app doesn't load sample data on its own; see `sample-data.md`.
- On the free plan Render stops an idle service, so the first request after a quiet spell is slow. Nothing is lost.

## Running it the way Render does

One command builds the frontend and serves everything from FastAPI on one port, reading the settings from `.env`, so the deployed behaviour can be checked on the same computer, signed in against Supabase (see `running.md`).

## Not in CI

CI builds and tests with no secrets and no connection to Supabase or Render. Deploying is done by Render from the repository, not by CI.
