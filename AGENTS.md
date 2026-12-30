<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Red Kicks: guide for AI agents

Red Kicks is a portfolio sneaker store, a rebuild of redkicks.ir. The bar is a world-class store
(Nike, Foot Locker, Merrell). These rules are mandatory for every agent working in this repo.

## 1. Project at a glance

| Part | What it is |
|---|---|
| Framework | Next.js 16 App Router, React 19, TypeScript (read `node_modules/next/dist/docs/` first, see above) |
| Styling | Tailwind CSS 4, shadcn/ui on Base UI. `DESIGN.md` is the design authority |
| Data | PostgreSQL 17 in Docker (`docker-compose.yml`, port 5000), Prisma 7 with `@prisma/adapter-pg` |
| Tests | Vitest: unit tests (jsdom) and database tests (`lib/orders.test.ts`, needs Docker running). `@playwright/test` is installed, but there are no browser tests yet |
| Package manager | **npm** (`package-lock.json`). Do not switch to pnpm, yarn or bun |

Roadmap: 1 test everything ✅ · 2 clean code ✅ · 3 real orders (save orders, lower stock, server
price check, one DB transaction) · 4 sign-in (accounts, order history, synced wishlist, admin role)
· 5 admin area (products, stock, orders). Check `README.md` for the current status.

## 2. Where code lives (boundaries)

- `app/`: routes. Pages are **server components** that read the database through `lib/products.ts`
  and pass plain data down. Client components live in `app/components/<area>/`.
- `lib/`: logic with no UI. Pure helpers (`catalog.ts` filters, `mix.ts` ordering, `checkout.ts`
  money rules, `format.ts`, `search.ts`) and browser stores kept in localStorage (`cart.ts`,
  `wishlist.ts`, `recent-searches.ts`).
- `data/`: static store data (`brands.ts`, `navigation.ts`).
- `components/ui/`: generated shadcn components. Change them only on purpose.
- `prisma/`: schema, migrations, seed. `lib/generated/prisma` is generated: never edit it.

Rules:
- Only server code touches Prisma (`lib/prisma.ts`, `lib/products.ts`, `lib/orders.ts`).
  Client components may import **types** from these files, never values.
- Dependencies point one way: `app → lib/data`, never `lib → app`. `mix.ts` imports nothing
  from `catalog.ts`.
- No barrel files (`index.ts` that re-exports). Import from the file that owns the code.
- Never define a component inside another component.
- One job per file. Split a file only on a clean seam (a part that needs about 5 props or fewer);
  passing many values between pieces makes code harder, not easier.
- Server Actions are public endpoints: validate every input, never trust prices or stock from the
  browser, return only what the UI shows.
- Every private page calls `requireUser()` (`lib/session.ts`). `proxy.ts` only checks that a cookie exists.
  Read private data by the signed-in user's id, never by an id from the browser.

### Orders: do not break

`lib/orders.ts` and `app/checkout/actions.ts` handle every order. Keep these rules, and keep
`lib/orders.test.ts` passing:
- Prices and stock are read from the database inside the order transaction, never from the browser.
- Money in orders is whole cents (`toCents` in `lib/checkout.ts`), never decimals.
- Stock goes down in one conditional update (only if `stock >= quantity`), never read-then-write.
- Sizes are updated in a fixed order (product, colourway, size), so two orders can't block each other.
- One order per `checkoutId`. The browser keeps it (`lib/checkout-id.ts`) until the order is
  confirmed. The same request again returns the saved order; a changed one gets "already placed".
- Order lines keep their own copy of the shoe's name, size, price and image, with no link to
  `Product`, because the seed deletes and re-adds every product.

### Database and secrets

- Change the database only through `prisma/schema.prisma` and a new migration
  (`npx prisma migrate dev --name <what-changed>`), then `npx prisma generate`.
  Never edit a migration that has already been applied.
- Secrets live in `.env`, which is never committed. Add every new variable's name (not its value)
  to `.env.example`.
- Never log or return personal data (names, emails, addresses) to anyone but its owner.

## 3. Commands

```bash
docker compose up -d            # start Postgres
npm run db:migrate              # apply migrations (does NOT rebuild the client)
npm run db:generate             # rebuild the client after any schema change, then restart npm run dev
npm run db:seed                 # reset the catalogue (deletes every product, then re-adds them)
npm run dev                     # http://localhost:3000
npm run check                   # all four checks below, stops at the first failure
npm run lint                    # ESLint, fails on any warning
npm run typecheck               # type check
npm run test:run                # unit tests, once (npm test keeps re-running on every save)
npm run build                   # production build
```

## 4. Workflow (7 steps)

Every new feature, and every change to orders, payment, accounts or the database, follows all 7 steps.
Small changes (text, colour, a simple bug) skip only the plan file and step 6. They still need a branch,
a pull request, the tests and the user's approval. Not sure if a change is small? Ask the user.

1. **Idea.** The user describes it in chat. Read the code you will touch and the relevant Next.js doc.
   Ask when something is unclear. Measure, don't guess.
2. **Plan, audit, save.** Write a short plan and run the matching skills on it **before** writing code.
   Any refactor, cleanup, performance change or backend work gets this audit too, even without a plan file:
   - structure: `audit-suite:audit-as-structural-eng`
   - backend, database, Server Actions: `audit-suite:audit-as-backend-eng`, `prisma-client-api`
   - React and Next.js performance: `vercel-react-best-practices`
   - UI: `DESIGN.md`, `audit-suite:audit-as-design-eng`, `web-design-guidelines`

   Say which skills you used and show the findings. Save the audited plan in `docs/specs/<feature>.md`,
   one page at most: goal, files that change, assumptions, and a task list with checkboxes.
3. **The user approves the plan.** Always, in chat. Write no code before a clear yes. If the plan changes
   later, update the file and ask again.
4. **Build on a separate branch**, named after the feature (e.g. `feat/order-history`), never on `main`.
   Make the smallest change that does the job. No new components or features during polish work
   unless asked.
   - Branch names start with the kind of work: `feat/`, `fix/`, `docs/` or `chore/`. Suggest a name and ask
     the user before creating the branch.
   - One topic per branch and pull request. A problem that was already on `main` gets its own `fix/` branch.
   - Related small changes can share one branch, one commit each. Keep the pull request small.
5. **Test** with the checklist below. Only documentation changed? CI on the pull request is enough.
6. **Compare with the plan.** Go through the plan file line by line, tick what is done and say what is
   missing or different.
7. **Finish.** Report in short, plain English: what changed, what was checked, what could not be checked.
   Show the proposed commit message and wait. After the user approves: commit, push the branch and open
   a pull request. The user merges it, only when CI is green. If the user says "merge it", the agent merges
   that one pull request, after checking that CI is green.
   - CI is red: never merge. Read the error, explain the cause in plain words, and fix it on the same branch
     after the user says yes. If the problem was already on `main`, use a separate `fix/` branch.
   - After the merge: GitHub deletes its branch by itself. The agent deletes the local branch, pulls `main`,
     and checks that CI on `main` is green.
   - The site broke after a merge: first undo it with GitHub's Revert button (it opens a new pull request).
     Then find the cause on a `fix/` branch.

If this file has no answer for a situation, don't guess. Ask the user, then suggest a rule to add here.

## 5. Verification checklist (all must pass)

1. `npm run check` (lint, types, tests and build).
2. Browser check of every page the change touches, in the in-app browser:
   phone (390×844), tablet (768×1024) and desktop. Reset the viewport to desktop afterwards.
   No console errors.
3. Refactors must not change look or behaviour: compare before and after (same HTML, same
   product order, same prices) with `git stash`.
4. Be honest: if something could not be seen or tested, say so.

## 6. Tests

- Unit tests sit next to the code: `lib/<name>.test.ts`. Add or update tests with every logic change.
- Time-based logic (Trending changes every 24 hours UTC) is tested with fixed times, never `Date.now()`.
- Database tests (from step 3) run against the local Docker Postgres and clean up after themselves.
  Never run tests or the seed against a database that is not local.

## 7. Design rules

- `DESIGN.md` is the authority for colour, type, spacing, motion and components. Change it on
  purpose and update it in the same change as the code.
- Brand red is `#d71920` (`bg-brand`), used only where `DESIGN.md` allows.
- Never edit, crop or recolour product photos.
- Every UI change works on phones, tablets and desktops.

## 8. Docs

- Keep `README.md` (features, status, stack, architecture) true after every milestone.
- Update `DESIGN.md` with any visual change.

## 9. Git

- **Never commit, push or deploy without explicit approval.** Show the commit message first.
  Never deploy at all unless the user asks.
- Conventional Commits with a short subject: `feat:`, `fix:`, `refactor:`, `test:`, `docs:`,
  `style:`, `chore:`. Add a body only when it helps.
- **No `Co-Authored-By` trailer**, even if a tool suggests one.
- No "Generated with Claude Code" or other AI lines in commits or pull requests.
- Prefer fewer, grouped commits. One commit per job (e.g. dead code and refactor are separate).
- Never commit `.env` or secrets.

## 10. Talking to the user

- Short, plain English a junior developer can follow. Answer questions in the order asked.
- Lead with the answer, then the details. Give a recommendation, not a list of options.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
