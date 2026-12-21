# Red Kicks: project and AI workflow audit

This file holds two audits. The newest is first.

# Audit 2: sign-in (roadmap step 4a)

- **Date:** 2026-12-21
- **Commit audited:** `0cebe9b` on `main` (working tree clean)
- **Scope:** everything added for sign-in (4a.1 to 4a.7): `lib/auth.ts`, `lib/auth-client.ts`, `lib/session.ts`,
  `lib/accounts.ts`, `lib/email.ts`, `lib/rate-limit.ts`, `app/api/auth`, `app/sign-in` (layout, pages, actions),
  `app/reset-password`, `app/account`, `app/components/auth/*`, `app/components/forms/Field.tsx`, `proxy.ts`
- **Lenses used:** backend (`audit-suite:audit-as-backend-eng`), structure (`audit-as-structural-eng`), design
  (`audit-as-design-eng`, checked against `DESIGN.md`). The first two skills are written for a Rust/Tauri app, so
  they were used as checklists, not followed word for word (see finding #10 of audit 1)
- **Changes made by the audit:** none, except this section

## Summary

The sign-in work is solid. Secrets stay on the server, the session cookie is `HttpOnly`, a new password signs out
every other device, reset links last 20 minutes and work once, sessions end 10 days after signing in, and every
private page checks the database through `requireUser()`; `proxy.ts` is only a fast first filter.

The biggest risks are **outside** the sign-in code: the Next.js version has known critical security problems, and
two things must exist before the site goes live (an email service, and rate limits that survive a restart).

**1 Critical, 2 High, 4 Medium, 5 Low.**

## Checks run

All on 2026-12-21 against `0cebe9b`, with the Docker database running.

| Check | Command | Result |
|---|---|---|
| Type check | `npx tsc --noEmit` | ✅ Passed |
| Lint | `npx eslint .` | ✅ Passed |
| Tests | `npx vitest run` | ✅ 11 files, 124 tests passed |
| Production build | `npx next build` | ✅ Passed |
| Dependency vulnerabilities | `npm audit --registry=https://registry.npmjs.org` | ❌ 28 found (3 critical, 10 high, 15 moderate). See #A1 |
| Sign-in flows by hand | browser, production build | ✅ Earlier in step 4a: sign up, sign in, wrong password, forgot password, reset, sign out, proxy |

## Findings

| # | Priority | Area | Evidence | Recommendation |
|---|---|---|---|---|
| A1 | **Critical** | Dependencies | Installed `next` is 16.3.5. `npm audit` lists 17 Next.js advisories for it, including remote code execution in image optimization with SVG files and in `use cache` (GHSA-2464-fhr4-w9xw, GHSA-673q-mjm6-r5xr). Fixed in 16.5.3 (same major version). `npm run dev` also listens on all network interfaces (`0.0.0.0:3000`), so other devices on the same Wi-Fi can reach it. Most other warnings come from dev tools (`shadcn`, `prisma`, `eslint`), plus `sharp` (high, fix in 0.35.5) | Upgrade Next.js to 16.5.3 as its own task, following the bundled upgrade guide, then rerun every check. Run `npm audit fix` for the rest. Move `shadcn` to `devDependencies` (audit 1 #20) |
| A2 | High | Email | `lib/email.ts` only prints reset links in development. In production nothing is sent, so **Forgot password does not work** on a live site | Connect an email service before deploying (already on the README roadmap) |
| A3 | High | Rate limits | Better Auth keeps its counters in memory (default `storage: "memory"`), and so does `lib/rate-limit.ts` (`checkEmail`). Counters reset on every restart and are not shared between servers, so on a serverless host they barely limit anything. Better Auth's limits are also **off** outside production | Before deploying, set Better Auth's `rateLimit.storage` to `"database"` (or Redis) and move `checkEmail` onto the same store |
| A4 | Medium | Accounts | No email verification. Anyone can create an account with someone else's email (`emailVerified` stays `false`). The real owner can take it back with Forgot password, but only once A2 is done | Turn on email verification together with the email service |
| A5 | Medium | Tests | Automated tests cover `emailHasAccount` and `proxy.ts` only. Not covered: `resetCodeEmail` (fake, expired, valid code), `checkEmail` (bad input, too many tries), the 10-day session setting, and the sign-in pages themselves. The session bug fixed in `2ad116e` was found by hand | Add database tests for `resetCodeEmail` and the session length, unit tests for `checkEmail`, and one Playwright test: sign up, sign out, sign in |
| A6 | Medium | Docs | `README.md` still lists "User accounts (sign up and log in)" under **In progress**. `AGENTS.md` §2 doesn't name the auth files, and has no rule that every private page must call `requireUser()` (the proxy alone is not security) | Move sign-in to Done in the README (keep "admin role" open). Add an "Auth: do not break" list to `AGENTS.md`, like the orders one |
| A7 | Medium | Rate limits | `checkEmail` allows 200 checks a minute **in total**, so one person sending many requests can block the sign-in page for everyone for a minute | Acceptable for now; solved together with A3 (a shared store lets the per-visitor limit do the work) |
| A8 | Low | Design | `DESIGN.md` §9.7 says inputs are `h-11` with a red focus ring and errors in `text-destructive`. `Field.tsx` (used by checkout and sign-in) uses `h-14`, an ink focus ring and `text-brand` errors, while the form messages in `AuthFlow` and `ResetPasswordForm` use `text-destructive`: two different reds in one form | Update §9.7 to match `Field.tsx`, and pick one red for form errors |
| A9 | Low | Validation | The sign-up name has no maximum length on the server (none found in Better Auth's sign-up route, none in `AuthFlow`) | Add a limit (for example 100 characters) in a Better Auth hook and on the field |
| A10 | Low | Data | Unused reset codes stay in the `verification` table after they expire (4 were found for the real account). They no longer work, but the table grows | Delete expired rows from time to time, or when a new code is made |
| A11 | Low | Privacy | `checkEmail` tells anyone whether an email has an account (the Nike-style flow needs it). It is limited and answers nothing else | Keep, by design. Mention it in the README security notes |
| A12 | Low | Structure | Auth components reach into checkout code: `finishCheckout()` in 3 places and `isEmail` from `lib/checkout-form.ts`. Both are deliberate (a new person must get a new checkout), but the email check lives in a checkout file | Optional: move `isEmail` to `lib/format.ts` or a small `lib/validate.ts` |

## Things done well

- Passwords and tokens never reach the browser or the logs; the reset page sends no referrer.
- `server-only` guards every file that touches the database or the auth secret.
- Fixed 10-day sessions (cookie and database end together), tested by moving dates in the database.
- `proxy.ts` skips Next.js prefetches, with a test, after it caused 546 requests in 5 seconds after signing out.
- Every sign-in step has its own URL and heading; the email is never put in the URL.

## Status of audit 1 findings

| # | Then | Now |
|---|---|---|
| 1, 2 | Setup missed `prisma generate` | ✅ Fixed (README and AGENTS.md) |
| 3, 11 | README roadmap and tables out of date | ✅ Fixed |
| 4 | Skills in two folders | ✅ Fixed (`.agents` removed) |
| 8, 9 | No order, migration and secret rules | ✅ Fixed (AGENTS.md) |
| 12 | No `.env.example` | ✅ Fixed |
| 16 | Playwright line misleading | ✅ Fixed (AGENTS.md says there are no browser tests yet) |
| 7 | AGENTS.md file list incomplete | ⚠️ Partly; auth files are now missing (A6) |
| 5 | No CI | ❌ Open |
| 6 | No rate limit on `placeOrder` | ❌ Open |
| 13 | Postgres open to the local network | ❌ Open |
| 14 | No `app/error.tsx` | ❌ Open |
| 15 | No clear error when `DATABASE_URL` is missing | ❌ Open |
| 10, 17-25 | Skills, small tests, scripts, formatting, prices in cents | Not rechecked |

## Next steps

1. **Before anything else:** upgrade Next.js (A1), as its own commit.
2. **Small fixes now:** README and AGENTS.md (A6), DESIGN.md §9.7 and one error red (A8), name length (A9).
3. **Tests:** A5.
4. **Before deploying:** email service with verification (A2, A4), shared rate limits (A3, A7), plus audit 1 #5, #6, #13, #14.

---

# Audit 1: project and AI workflow

- **Date:** 2026-12-01
- **Commit audited:** `90f256b` on `main` (working tree clean)
- **Scope:** the real repository at that commit, its Claude Code setup and its docs
- **Changes made by the audit:** none, except creating this file

## Summary

The application code is in good shape: strict TypeScript, clean lint, 116 passing tests including real
database tests, a passing production build, and a careful order backend (one transaction, server-side
prices, idempotent checkout). The weak points are **around** the code: setup docs that would fail on a
fresh clone, instructions that have drifted from the code, a messy skills setup, and no automation that
enforces the checks.

**No Critical findings.** 6 High, 10 Medium, 9 Low.

## Checks run during this audit

All were run on 2026-12-01 against commit `90f256b`, with the Docker database running.

| Check | Command | Result |
|---|---|---|
| Type check | `npx tsc --noEmit` | ✅ Passed (exit 0) |
| Lint | `npx eslint .` | ✅ Passed (exit 0, no warnings) |
| Unit and database tests | `npx vitest run` | ✅ 8 files, 116 tests passed |
| Production build | `npx next build` | ✅ Passed |
| Dependency vulnerabilities | `npm audit` | ⚪ **Not verified.** The configured registry (`registry.npmmirror.com`) does not support the audit endpoint |
| Fresh-clone setup | following `README.md` on a new machine | ⚪ **Not verified.** Not run; findings below come from reading config |

Tests per file: `cart` 21, `catalog` 42 (also covers `lib/mix.ts`), `checkout-form` 17, `checkout-id` 5,
`checkout` 5, `orders` 10 (real Postgres), `recent-searches` 3, `search` 13.

## All findings, by priority

| # | Priority | Area | Status | Evidence | Recommendation |
|---|---|---|---|---|---|
| 1 | High | README / setup | Needs improvement | `.gitignore:43` ignores `/lib/generated/prisma`; `package.json` has no `postinstall` or `generate` script; `README.md:91` runs only `npx prisma migrate dev`; the `prisma-cli` skill (line 225) says to run `prisma generate` explicitly after `migrate dev` | Add `npx prisma generate` to the setup steps, or a `"postinstall": "prisma generate"` script. Verify on a fresh clone |
| 2 | High | AGENTS.md | Needs improvement | `AGENTS.md:57` says `migrate dev` regenerates the client. In this project it did not: the `Order` model was missing from the client until `npx prisma generate` was run (step 3 work) | Fix the comment and add `npx prisma generate`. Add: restart `npm run dev` after generating, because `lib/prisma.ts` caches the client on `globalThis` |
| 3 | High | README | Needs improvement | `README.md:106` "[ ] Input validation on the server" and `:108` "[ ] Save orders to the database" are unchecked, but both exist (`app/checkout/actions.ts`, `lib/orders.ts`) and the Features section says they are done | Update the roadmap so it matches the code |
| 4 | High | Skills | Needs improvement | Skills live in two places. `.claude/skills/*` are symlinks into `.agents/skills/` (git `core.symlinks=false`). `.gitignore:46` ignores `/.claude/skills/prisma-*`, so a clone has no Prisma skills where Claude Code looks. Three skills are committed twice (`find-skills`, `next-dev-loop`, `vercel-react-best-practices` under both folders) | Keep skills in one folder (`.claude/skills/`), commit them once, and remove the symlinks and the `.agents` copy |
| 5 | High | Testing / workflow | Missing | No `.github/workflows/`; nothing runs lint, types, tests or build on push. All 6 recent commits went straight to `main` | Add one CI workflow: lint, `tsc`, `vitest run` with a Postgres service, `next build` |
| 6 | High | Security | Needs improvement | `app/checkout/actions.ts` `placeOrder` has no rate limit. Payments are a demo, so a script can place unlimited orders and drain stock. Limits are per order only (20 lines, 10 pairs) | Add a simple rate limit per IP or per checkout before any public deploy. Document it as a known gap until then |
| 7 | Medium | AGENTS.md | Needs improvement | `AGENTS.md:42` "future `lib/orders.ts`" (it exists). Not mentioned: `app/checkout/actions.ts`, `lib/checkout-form.ts`, `lib/checkout-id.ts`, the `server-only` guard | Update §2 and add a rule: server actions live in `app/<route>/actions.ts`, stay thin, and call `lib/` |
| 8 | Medium | AGENTS.md | Missing | No rules protect the order invariants that took the most work: money in cents, one order per `checkoutId`, conditional stock decrement, sorted lock order, order lines copy shoe details | Add a short "Orders: do not break" section that lists them, and points to `lib/orders.ts` and its tests |
| 9 | Medium | AGENTS.md | Missing | No migration rules (never edit an applied migration, name migrations, generate after migrating). No security rules (env vars, never log personal data) | Add both as short sections |
| 10 | Medium | AGENTS.md / skills | Needs improvement | `AGENTS.md` §4 requires `audit-suite:audit-as-backend-eng` and `audit-as-structural-eng`. Their `SKILL.md` files are written for a Tauri/Rust monorepo ("senior Rust/Backend Engineer… Tauri 2", `src-tauri/`, `crates/`). They also come from a claude.ai plugin, not the repo, so other contributors and agents don't have them | Keep using them as lenses, but add a project-specific checklist (orders, Prisma, server actions) to `AGENTS.md`, or write a small project skill |
| 11 | Medium | README | Needs improvement | The Database table (`README.md:57-64`) lists 4 tables; `Order` and `OrderLine` are missing. The Testing row (`:31`) says only "Vitest" | Add the order tables. Say that the database tests need Docker running |
| 12 | Medium | README / env | Missing | No `.env.example`. `.gitignore:34` (`.env*`) would also ignore one | Add `.env.example` with the variable names only (`POSTGRES_PASSWORD`, `DATABASE_URL`, optional `SITE_URL`) and add `!.env.example` to `.gitignore` |
| 13 | Medium | Security | Needs improvement | `docker-compose.yml:10` publishes Postgres as `"5000:5432"` on all network interfaces, so the database is reachable from the local network | Bind to localhost: `"127.0.0.1:5000:5432"` |
| 14 | Medium | Error handling | Missing | `app/not-found.tsx` exists, but there is no `app/error.tsx` or `app/global-error.tsx`. A database outage on any page shows the default error screen | Add `app/error.tsx` with a plain message and a retry button (DESIGN.md §9.8 "Error: what went wrong + retry") |
| 15 | Medium | Env handling | Needs improvement | `lib/prisma.ts:5` uses `process.env.DATABASE_URL!`. A missing variable fails later with an unclear driver error | Check it once at startup and throw a clear message |
| 16 | Medium | Testing | Missing | `@playwright/test` is installed and `AGENTS.md:23` says it is "for browser tests", but there is no Playwright config or test. The checkout flows (sold out, price changed, already placed, checking, reload) were only tested by hand in this project's history | Add one Playwright test for the main checkout path, or remove the package and fix the `AGENTS.md` line |
| 17 | Low | Testing | Missing | No tests for `lib/wishlist.ts` or for `app/checkout/actions.ts` input checks (zod rejects, duplicate lines, `checkOrder` with a bad id) | Add small unit tests |
| 18 | Low | Testing | Needs improvement | `lib/orders.test.ts` skips only when `DATABASE_URL` isn't local. If Docker is stopped, the suite errors instead of saying why (reasoned from the code, not run) | Print a clear "start Docker" message, or document it |
| 19 | Low | Scripts | Needs improvement | `package.json`: `test` runs Vitest in watch mode; no `test:run`, `typecheck`, `db:*` or single `check` script; `lint` has no `--max-warnings 0` | Add `typecheck`, `test:run`, `db:migrate`, `db:generate`, `db:seed` and a `check` script that runs them all |
| 20 | Low | Dependencies | Needs improvement | `shadcn` (a CLI) and `dotenv` (used only by `prisma.config.ts`, `prisma/seed.ts` and tests) sit in `dependencies` | Move them to `devDependencies` |
| 21 | Low | Formatting | Missing | No Prettier or EditorConfig. Formatting is consistent today only because it is done by hand | Optional: add Prettier with a `format:check` script |
| 22 | Low | DESIGN.md | Needs improvement | `DESIGN.md:313` says the navbar is "solid `bg-background`". `DESIGN.md:178-180` and `app/components/Navbar.tsx:97` say and use glass on `lg` | Fix line 313 |
| 23 | Low | Security | Not verified | No security headers (`next.config.ts` has no `headers()`); dependency audit could not run (see Checks) | Add basic headers before deploy. Run `npm audit` against the public npm registry |
| 24 | Low | Data model | Needs improvement | `prisma/schema.prisma`: `Product.price` and `salePrice` are `Float`. Orders store cents, so totals are safe, but catalogue prices are still floating point | Move product prices to integer cents when the admin area (step 5) edits prices |
| 25 | Low | Skills | Needs improvement | Several installed skills don't apply to this stack (details in section 2) | Remove them |

## 1. AGENTS.md

Files found: `AGENTS.md` (root, the real instructions), `CLAUDE.md` (one line, `@AGENTS.md`: correct), and
`.agents/skills/vercel-react-best-practices/AGENTS.md`. The last one is a skill's reference document, not
an instruction file for the repo; it is harmless.

| Section | Verdict | Notes |
|---|---|---|
| Next.js block | Good | Generated by `next dev`; must stay |
| §1 Project at a glance | Needs improvement | Roadmap does not mark step 3 done. Playwright line is misleading (#16) |
| §2 Where code lives | Needs improvement | Clear boundaries, but outdated and incomplete (#7) |
| §3 Commands | Needs improvement | Wrong comment on `migrate dev`, missing `generate` and restart (#2) |
| §4 Workflow | Good, with one gap | The audit-first rule works well in practice. The named audit skills are written for another stack (#10) |
| §5 Verification | Good | Clear and strict. Could also say how test data is cleaned up after browser tests |
| §6 Tests | Good | Matches the code (DB tests exist and clean up) |
| §7 Design rules | Good | Points to `DESIGN.md` |
| §8 Docs | Good rule, not followed | README drifted anyway (#3, #11) |
| §9 Git | Good | Explicit "no Co-Authored-By" overrides tool defaults, which is what the owner wants |
| §10 Talking to the user | Good | |
| Missing sections | Missing | Order invariants (#8), migrations and security (#9) |

No conflicting instructions were found between `AGENTS.md` and `CLAUDE.md`. `AGENTS.md` and `README.md`
disagree on the roadmap: README plans a monorepo next; AGENTS plans sign-in and admin next.

## 2. Skills

**Where they are:** project-level only. `~/.claude/skills` does not exist. There are 16 active skills in
`.claude/skills/` (13 are symlinks into `.agents/skills/`) and 2 disabled skills in
`.claude/skills-disabled/`, all listed in `skills-lock.json`. Separately, claude.ai plugins (audit-suite,
vercel, design, and others) provide more skills; those are not in the repo.

| Skill | Source | Relevant? | Verdict |
|---|---|---|---|
| `vercel-react-best-practices` | vercel-labs | Yes, used in step 2 | Keep. Also present in the audit-suite and vercel plugins, which makes 3 copies |
| `prisma-client-api` | prisma | Yes (queries, `$transaction`) | Keep |
| `prisma-cli` | prisma | Yes (migrate, generate) | Keep |
| `web-design-guidelines` | vercel-labs | Yes, for UI reviews | Keep. Duplicated by `audit-suite:web-design-guidelines` |
| `frontend-design` | anthropics | Partly (new UI only; `DESIGN.md` rules first) | Keep one copy. Duplicated by the `frontend-design` plugin |
| `next-dev-loop` | vercel/next.js | Possibly. It needs `next dev` and its own browser tooling; this project used the built-in browser instead | Not verified as usable here; keep only if it works |
| `prisma-orm-setup` | prisma | Low (setup is done) | Optional |
| `find-skills` | vercel-labs | Low (a meta tool) | Optional |
| `ui-ux-pro-max` | nextlevelbuilder | Low. 75 files of generic styles and palettes that can conflict with `DESIGN.md` | Remove |
| `prisma-upgrade-v7` | prisma | No. The project is already on Prisma 7 | Remove |
| `prisma-compute` | prisma | No. Prisma's hosting; this project uses Docker Postgres | Remove |
| `prisma-postgres-setup`, `prisma-postgres` | prisma | No. Prisma's cloud database; `prisma-postgres` is a deprecated alias (14 lines) | Remove |
| `prisma-database-setup` | prisma | No. A deprecated alias (14 lines) | Remove |
| `prisma-mongodb-upgrade` | prisma | No. MongoDB only | Remove |
| `prisma-driver-adapter-implementation` | prisma | No. For people writing Prisma adapters | Remove |
| `apple-design`, `improve-ui` (disabled) | emilkowalski, ibelick | Used once each | Delete, or move out of git if they stay disabled |

**Missing skills:** none are needed for this stack. The one gap worth filling is project-specific: a short
in-repo checklist or skill for reviewing order and Prisma changes (#10). Nothing needs to be downloaded.

## 3. README.md

| Topic | Status | Notes |
|---|---|---|
| Overview and purpose | Good | |
| Features and status | Needs improvement | Features are right; the roadmap contradicts them (#3) |
| Tech stack | Needs improvement | Missing zod, `server-only`; testing row incomplete |
| Architecture | Needs improvement | No mention of server actions or the checkout flow; monorepo plan disagrees with AGENTS.md |
| Installation | Needs improvement | Missing `prisma generate` (#1) |
| Environment variables | Needs improvement | Names are shown (no secrets exposed); no `.env.example` (#12); `SITE_URL` not mentioned |
| Database and migrations | Needs improvement | Order tables missing (#11); doesn't warn that the seed deletes every product |
| Seed | Good | Command shown |
| Development commands | Good | |
| Testing | Needs improvement | `npm test` is watch mode; Docker requirement not stated |
| Deployment | Missing | Not deployed yet (roadmap item); fine to leave until it is |
| Screenshots or demo | Missing | Worth adding: this is a portfolio project |

## 4. Documentation

Existing: `README.md` (115 lines), `AGENTS.md` (125), `DESIGN.md` (427, last changed `80a8180`). There is
no `docs/` folder (this report creates it), and no architecture, database, security or testing docs. The
best explanation of the order system currently lives only in commit messages.

**Recommended structure** (small on purpose):

| File | Holds | Audience |
|---|---|---|
| `README.md` | What it is, features, stack, setup, scripts, screenshots | Visitors, recruiters, new devs |
| `AGENTS.md` | Rules for AI agents: boundaries, commands, workflow, invariants | Claude Code and other agents |
| `DESIGN.md` | Visual rules | Anyone changing UI |
| `docs/ARCHITECTURE.md` | How a request flows; the checkout and order design (transaction, idempotency, race conditions); database tables | Developers, interviews |
| `docs/PROJECT_AUDIT.md` | This report | Owner |

Testing and security notes are short enough to live as sections in `AGENTS.md` and `ARCHITECTURE.md`
rather than separate files. Avoid duplicating the command list: keep it in `README.md` and point to it
from `AGENTS.md`, or the other way round, but not both in full.

## 5. Code quality and engineering workflow

| Topic | Status | Notes |
|---|---|---|
| TypeScript | Good | `strict: true`, path alias `@/*`, `tsc` passes |
| ESLint | Good | `next/core-web-vitals` + `next/typescript`; passes with no warnings |
| Formatting | Missing | #21 |
| Package scripts | Needs improvement | #19 |
| Dependencies | Needs improvement | #20. `cn` is the official shadcn package (not a mistake). Vulnerability scan not verified |
| Environment variables | Needs improvement | #12, #15. No env files are committed; no secret-like strings found by `git grep` |
| Error handling and logging | Needs improvement | Server actions catch, log with `console.error` and return plain answers (good). No `error.tsx` (#14) |
| Server/client boundaries | Good | `import "server-only"` in `lib/products.ts` and `lib/orders.ts`; client components import only types. `lib/prisma.ts` can't be guarded because `prisma/seed.ts` uses it; this isn't documented |
| Database access | Good | One module for reads; one transaction per order; conditional stock decrement; sorted locking; cents for order money. #24 for catalogue prices |
| Input validation | Good | zod at the server action boundary, plus shared form checks in `lib/checkout-form.ts` |
| Security | Needs improvement | #6, #13, #23. CSRF protection comes from Next.js server actions; `checkOrder` returns only an order number, looked up by an unguessable UUID |
| Git hygiene | Needs improvement | Conventional commits, small focused commits, no secrets tracked. No CI (#5); about 315 third-party skill files are tracked (#4) |

## 6. Testing and verification

**Covered:** bag rules and stock limits, catalogue filters and ordering, form checks, money rules,
checkout code storage, search, and placing orders against real Postgres (stock, double Pay, changed bag,
two shoppers and the last pair, price changes, unknown shoes).

**Not covered by automated tests:**

1. The checkout page itself: the messages for sold out, price changed, already placed, "checking your
   order" and the reload case. These were tested by hand only (#16).
2. Server action input handling in `app/checkout/actions.ts` (#17).
3. `lib/wishlist.ts` (#17).
4. Any page rendering (listing, product page, navbar menus).
5. Behaviour when the database is down, for both pages and tests (#14, #18).

## Action plan

**First: make the project reproducible and the instructions true** (about an hour, docs and config only)
1. Fix setup: add `prisma generate` to the README, or a `postinstall` script (#1); fix `AGENTS.md:57` (#2).
2. Bring `README.md` and `AGENTS.md` up to date: roadmap, order tables, file list, Docker for tests (#3, #7, #11).
3. Add `.env.example` and the `.gitignore` exception (#12).
4. Add the "Orders: do not break" section to `AGENTS.md` (#8, #9).

**Second: enforce the checks automatically**
1. Add `typecheck`, `test:run`, `db:*` and `check` scripts (#19).
2. Add one CI workflow that runs them with a Postgres service (#5).
3. Clean up skills: one folder, no symlinks, remove the ones that don't apply (#4, #25).

**Third: harden before deploying or starting the admin area**
1. Bind Postgres to localhost (#13) and add `app/error.tsx` (#14).
2. Add a rate limit to `placeOrder` and basic security headers (#6, #23).
3. Add one Playwright test for the checkout path and the missing unit tests (#16, #17).
4. Write `docs/ARCHITECTURE.md` with the order design (section 4).
