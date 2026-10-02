# Service Booking: a system design learning handbook

Learn system design by building, predicting, experimenting, and investigating.
The stack is Next.js, TypeScript, Node.js LTS, npm, and PostgreSQL through Docker
Compose. The learner owns the reasoning and core implementation; the mentor
provides questions, scaffolding, and reproducible experiments.

**Current checkpoint:** the initial assignment implementation passes sequential
checks but permits overlapping active bookings under competing requests. The
learner ran the experiment and observed **201 for both requests**, with both
bookings saved. This defect is intentionally preserved for the next lesson.
Concurrency-control options have been discussed; no fix has been chosen or
implemented yet. This is a local teaching application, not a production service.

## Read in learning order

| Checkpoint | What we built or learned | Status |
| --- | --- | --- |
| Lesson 01 | Local environment, server-only database access, health checks and failure recovery | Verified |
| Lesson 02 | Minimal booking model, interval rule, check-then-save endpoint, competing-request experiment | Built; sequential checks passed |
| Lesson 03 | Observed race, per-technician coordination, shared database coordination, transaction discussion | Observed and discussed; fix pending |

The initial commits reconstruct these completed milestones from the work done
before Git was initialized. They are created now, not backdated. From this point
on, each learning checkpoint updates this README and gets its own commit. Do not
squash away an experiment that explains why a later change exists.

```sh
git log --reverse --oneline
git show <commit-sha>
```

For an older checkpoint, read its own README: commands and schema evolve with
the lesson. Git tracks source and documentation, not PostgreSQL volume contents.
Checking out old code does not rewind database rows or schema.

## Prerequisites

- Node.js **22.23.2** (supported Node 22 LTS) and npm. With nvm installed, run
  `nvm install` and `nvm use` in this directory to select `.nvmrc`.
- A running Docker engine with Docker Compose v2. On the author's Mac this is
  OrbStack (`open /Applications/OrbStack.app`). Docker Desktop also works.
  Wait until `docker info` succeeds.

Check: `node --version`, `npm --version`, `docker info`, and
`docker compose version`.

## Start

Clone the repository once (private; access is required), then run:

```sh
git clone https://github.com/Siddharth00/service-booking.git
cd service-booking
nvm install
nvm use
npm ci
# First setup only; -n preserves an existing .env.
cp -n .env.example .env
chmod 600 .env
docker compose up -d --wait db
npm run db:setup
npm run dev
```

For an existing checkout, start in that directory and skip `git clone`.
If you do not use nvm, skip the nvm commands after confirming `node --version` matches.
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
baseline; the learner's competing-request run saved both overlapping bookings.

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

## Lessons from the experiment

### 1. Model availability by interval

A technician being idle now says nothing about a booking tomorrow. The roster
helps the operator choose a time, but the server must independently check it.
The requirement is: **one technician must never have overlapping active
assignments**. Cancelled bookings remain recorded without reserving their interval.

The learner first wrote the non-overlap condition:

```ts
newStart >= existingEnd || newEnd <= existingStart
```

Negating it detects overlap. Equality keeps touching endpoints valid:
10:00–11:00 and 11:00–12:00 can coexist. The implementation checks only active
bookings for the same technician. All intervals must have start before end.

### 2. Await does not queue separate requests

`await` makes one handler wait for its database operation. It does not make a
second request handler wait for the first handler to finish.

The learner proposed giving the first request the slot and rejecting the second.
The initial implementation did not contain a queue or enforce that order. The
experiment reproduced this sequence:

```text
A checks: no overlap
B checks: no overlap
A saves: 201
B saves: 201
```

Both checks were valid when performed. The check and the later insert were
separate operations, allowing this interleaving: a race condition. Sequential
tests passing therefore does not establish the no-overlap requirement.

### 3. Identify what must be coordinated

The learner reasoned that B should wait before checking until A has saved, and
that only requests for the same technician should wait. This is per-technician
mutual exclusion. Different technicians should be able to proceed independently.

A JavaScript Map would belong to one server process. With two server processes,
each has a different Map, so it cannot provide shared coordination. PostgreSQL
is shared. Locking an existing booking is insufficient when a technician has no
bookings; the technician row already exists even for its first assignment.

We discussed holding a lock on that row while checking and inserting, then
releasing it when the transaction commits or rolls back. A transaction groups
changes so they commit together or roll back. The transaction alone is not the
same thing as making all assignment requests run one at a time.

### 4. Options discussed, not implemented

| Option | Benefit | Trade-off |
| --- | --- | --- |
| Technician-row lock held through a transaction | Coordinates requests across servers for one technician | Every assignment-writing path must follow the locking rule |
| PostgreSQL exclusion constraint | Database rejects overlapping active intervals | Requires range types and handling constraint errors |
| Serializable transactions | Detects unsafe concurrent execution | Requires retry handling for serialization failures |

**Next learning step:** the learner chooses an approach, implements it, and
verifies it. There is no concurrency fix in this checkpoint. Do not assume any
option automatically guarantees strict HTTP arrival-order fairness; that was
part of the initial queue idea and has not been established.

The existing experiment hook waits for both checks to finish. A correct fix may
prevent the second request from reaching that point, so the harness must evolve
with the implementation rather than treating a hook timeout as a booking result.

## View the current database in a UI

There is no web database dashboard bundled with this app. **TablePlus is already
installed on the author's Mac**. Open it, create a PostgreSQL connection, and use
the values from your local `.env`:

| Connection field | Default local value |
| --- | --- |
| Host | `127.0.0.1` |
| Port | `5432` (or your `PGPORT`) |
| User | `service_booking` (or your `PGUSER`) |
| Database | `service_booking` (or your `PGDATABASE`) |
| Password | Your local `PGPASSWORD` from `.env` |

Start PostgreSQL first with `docker compose up -d --wait db`. Connect directly
over localhost; no SSH tunnel is needed. Browse the `public` schema and its
`operators`, `technicians`, and `bookings` tables. The experiment leaves rows in
place for inspection; sequential verification removes its own temporary rows.

In a SQL tab, inspect assignments without changing them:

```sql
SELECT id, technician_id, operator_id, start_time, end_time, status
FROM bookings
ORDER BY technician_id, start_time, id;
```

Use the technician ID printed by the experiment to focus on a particular run.
The app's `/api/health` route checks connectivity; it is not a database browser.

## How future lessons are recorded

Each learning commit updates this guide with the requirement or question, the
learner's proposed approach, prediction when relevant, exact reproduction
commands, observed result, explanation, and remaining work. Distinguish observed
results from predictions, and discussion from implementation. Preserve failed
approaches as historical checkpoints rather than silently replacing their story.
Keep credentials, local database contents, dependencies, and build output out of
Git. Add only concepts and behaviour covered by the lesson; RAG, agents, and the
broader booking workflow remain outside the current exercise.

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
