# Snapquote

Photo-first flat-rate booking for solo domestic trades. Built with Next.js 16, PostgreSQL, Drizzle ORM, and Playwright.

Requires Node 24 (24.13 or newer) and pnpm 10.33.0.

```sh
pnpm install --frozen-lockfile
```

## Database setup

Export `DATABASE_URL` pointing to PostgreSQL and apply the committed migrations:

```sh
export DATABASE_URL=postgres://factory:factory@127.0.0.1:5432/factory
pnpm db:migrate
```

Update `src/db/schema.ts`, run `pnpm exec drizzle-kit generate`, and commit the generated SQL and metadata under `drizzle/`.

## Setting the owner password

There is no sign-up page. Set or rotate the trades owner password for `/owner` by piping it on stdin (never pass it as a command argument):

```sh
printf 'your-strong-password\n' | DATABASE_URL=... pnpm owner:password
# on the VM, inside the running product container (no pnpm in the production image):
#   docker exec -i <container> node scripts/owner-password.mjs < password-file
```

Inside the production standalone container:

```sh
printf 'your-strong-password\n' | node scripts/owner-password.mjs
```

Rotating the password clears all existing owner sessions.

## Seeding demo bookings

Add one fictional pending test booking with a sample photo for each job (idempotent; skips any already present):

```sh
DATABASE_URL=... pnpm demo:seed
# on the VM: docker exec <container> node scripts/demo-seed.mjs
```

Inside the production standalone container:

```sh
node scripts/demo-seed.mjs
```

## Running locally

```sh
pnpm dev
```

Open <http://localhost:3000>.

## Checks

```sh
pnpm lint
pnpm typecheck
DATABASE_URL=... pnpm test
pnpm build
pnpm exec playwright install chromium
```

Start the production server with `COMMIT_SHA=$(git rev-parse HEAD) DATABASE_URL=... pnpm start`, then run the end-to-end journey:

```sh
BASE_URL=http://localhost:3000 pnpm test:e2e
```

Pass `OWNER_PASSWORD=...` as well to include the signed-in `/owner` review and accept/decline/done steps in the end-to-end run.
