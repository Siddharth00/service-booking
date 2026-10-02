# Service Booking

A minimal Next.js + TypeScript app with local PostgreSQL. This first lesson sets
up the environment only; there are no booking features or tables yet.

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
