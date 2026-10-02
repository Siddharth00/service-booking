# Service Booking

A minimal Next.js + TypeScript app with local PostgreSQL. The first booking
exercise now adds the learner's check-then-save assignment approach.

## Prerequisites

- Node.js **22.23.2** (supported Node 22 LTS) and npm. With nvm installed, run
  `nvm install` and `nvm use` in this directory to select `.nvmrc`.
- A running Docker engine with Docker Compose v2. This machine uses OrbStack:
  `open /Applications/OrbStack.app`. Wait until `docker info` succeeds.
  Docker Desktop with Compose also works.

Check: `node --version`, `npm --version`, `docker info`, and
`docker compose version`.

## Start

Run in a terminal:

```sh
cd /path/to/service-booking
nvm use
npm ci
# First setup only; -n preserves an existing .env.
cp -n .env.example .env
chmod 600 .env
docker compose up -d --wait db
npm run db:setup
npm run dev
```

If you do not use nvm, skip `nvm use` after confirming `node --version` matches.
Open [the landing page](http://localhost:3000).
Next.js runs on your Mac; PostgreSQL runs in Docker on `127.0.0.1:5432`.
Both read `.env`. Its sample password is for local development only. Keep `.env`
out of Git; never use `NEXT_PUBLIC_` for database credentials.

## Verify

In a second terminal:

```sh
cd /path/to/service-booking
docker compose ps
docker compose exec db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "SELECT 1 AS connected;"'
curl -i http://localhost:3000/api/health
npm run lint
npm run typecheck
```

Expect a healthy database container, a SQL result of `1`, and HTTP **200** with
`{"status":"ok","database":"connected"}`. The endpoint performs a real query
through the app's server-side connection pool and is never cached. A failed
connection returns HTTP **503** with
`{"status":"error","database":"unavailable"}`; it does not return credentials
or raw errors. Docker's own health check only checks database readiness.

**Your hands-on task:** leave Next.js running, predict the health response, then:

```sh
docker compose stop db
curl -i http://localhost:3000/api/health
docker compose up -d --wait db
curl -i http://localhost:3000/api/health
```

Expect **503**, then **200**, without restarting Next.js. The landing page can
still load while the database is down: serving a page and being ready for
database-backed requests are different checks.

To check a production build, first stop the dev server with **Ctrl+C**, then:

```sh
npm run build
npm start
```

In the second terminal, run the health `curl` command again. Keep PostgreSQL
running for that request; the build itself does not require a database.

## Stop

Stop Next.js with **Ctrl+C** in its terminal, then:

```sh
cd /path/to/service-booking
docker compose down
```

This removes this project's container and network but preserves the named
`postgres_data` volume. Do not add `--volumes` unless you intend to delete the
local database data.

## Small map of the app

- `app/page.tsx`: the landing page; `layout.tsx` and `globals.css` frame it.
- `app/api/health/route.ts`: the server endpoint that runs `SELECT 1`.
- `lib/db.ts`: a small `pg` connection pool, reused across development reloads.
  `server-only` prevents accidental imports into browser components. Connection
  and query timeouts keep failures bounded.
- `compose.yaml`: PostgreSQL 18, localhost-only port, readiness check, and a
  persistent volume. No app container is needed for this lesson.
- `.env.example`: shared local configuration template; `.env` is ignored.
- `.nvmrc` and `package-lock.json`: reproducible Node and npm dependency versions.

## First booking exercise

The schema in `db/001-bookings.sql` has operators, technicians (each belonging to
an operator), and bookings with technician, operator, start, end, and
`active | cancelled` status. Only the fields needed for this exercise are included.
Timestamps include a timezone; all examples use UTC (`Z`). End must be after start.

`POST /api/bookings` creates an active assignment and accepts:

```json
{
  "operatorId": 1,
  "technicianId": 1,
  "startTime": "2030-01-15T10:00:00Z",
  "endTime": "2030-01-15T11:00:00Z"
}
```

IDs must exist and the technician must belong to that operator. The verification
scripts create their own fixtures; the IDs above are illustrative. This is a
local learning endpoint with caller-supplied operator IDs, without authentication.
For this exercise, creating the booking also assigns it; request/approval flows
and reassignment are outside scope.

Your core implementation is in `lib/assign-booking.ts`: check for an active
overlap using your negated expression, reject with **409** if found, otherwise
insert and return **201**. Invalid input returns **400**. This is an experimental
baseline; its simultaneous-request behaviour still needs investigation.

With the normal dev server running, verify one-request-at-a-time behaviour:

```sh
npm run verify:assignments
```

These checks use fresh fixtures and remove only their own rows afterward. They
cover overlapping, contained, enclosing, touching, cancelled, and invalid intervals,
plus independence between technicians.

### Competing requests — predict before running

Stop your dev server with Ctrl+C, then start the experiment mode:

```sh
npm run dev:experiment
```

In another terminal, from this project directory with `nvm use` applied:

```sh
npm run experiment:assignments
```

The runner asks for your prediction before sending A and B for the same fresh
technician and interval. A development-only hook pauses each request **after the
availability check and before insertion** until both reach that point. This
reproduces a particular ordering; it does not change query results or provide
concurrency protection. The hook times out after 10 seconds if its partner never
arrives. Use one Next.js dev process; the hook is off during normal development
and production. If you later change the assignment algorithm, revisit the hook
placement before reusing this experiment.

Observe the request trace in the server terminal, HTTP responses in the runner,
and rows read directly from PostgreSQL. Rows are retained for investigation;
rerunning creates a fresh technician, so prior runs do not affect the result.

Open SQL to run the inspection query printed by the runner:

```sh
docker compose exec db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
```

Compare observations with your prediction before changing the implementation.
Return to normal development by stopping experiment mode and running `npm run dev`.

## Troubleshooting

- **Cannot reach Docker:** start OrbStack and wait for `docker info` to succeed.
- **Port 5432 occupied:** set `PGPORT=5433` in `.env`, rerun
  `docker compose up -d --wait db`, and restart Next.js. Keep `PGHOST=127.0.0.1`
  because the app runs on your Mac, outside Docker.
- **Port 3000 occupied:** use `npm run dev -- --port 3001`, then substitute 3001
  in browser and curl URLs.
- **503:** check `docker compose ps` and your `.env`, then restart Next.js after
  any environment edits. PostgreSQL initialization credentials apply only when
  the volume is first created; changing `.env` does not change an existing
  database user's password. Do not delete the volume as a routine fix.

References: [Node release schedule](https://github.com/nodejs/Release#release-schedule),
[Next.js setup](https://nextjs.org/docs/app/getting-started/installation),
[node-postgres pools](https://node-postgres.com/apis/pool), and
[PostgreSQL Docker image](https://hub.docker.com/_/postgres).
