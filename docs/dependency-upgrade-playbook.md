# Dependency upgrade playbook

How the Memories app was upgraded (Dec 2026), written so the same can be done for HomeBase in a fresh session. Read this, then the repo's `AGENTS.md` / `CLAUDE.md`.

## How the user wants it done

- **Safe and regression-free over fast.** Upgrade in separate steps; build and test after each one; one commit per step.
- **Plan first, then ask.** Start with an inventory (`npm outdated`, `npm audit`) and a proposed order with risks per package. Ask which steps to do. Don't upgrade anything with user-visible risk (browser support, behaviour change) without sign-off.
- **The user builds and deploys** (`deploy-build.bat`). Never run Docker builds. After a batch of steps, stop and give a test list; the user deploys, tests, and reports back before the next batch.
- **Git is backup only:** commit directly on the working branch and push after each commit. Never suggest or open pull requests. Commit messages go in a file, then `git commit -F <file>`; prefixes `chore:` `fix:` `feat:`.
- **Minimise permission prompts:** batch commands, skip optional verification commands.
- **Things that already work must keep working.** In Memories the user's explicit concern was shared-diary images; ask what the equivalent is in HomeBase (likely finance data, calendar/ical feeds, shared lists, push notifications).

## The loop for each package

1. Read the package's major-version breaking changes. Grep the codebase for every use of the affected APIs before installing.
2. Install. If npm reports ERESOLVE peer conflicts between sibling packages (e.g. a family of `@scope/*` packages pinned to each other), `npm uninstall` the whole family and reinstall it together. Don't use `--force` / `--legacy-peer-deps`.
3. Regenerate anything generated (`npx prisma generate` — a stale generated client fails at runtime with a confusing error, not at type-check).
4. `rm -rf .next` (stale `.next/types` gives false tsc errors after Next/route changes), then `npx tsc --noEmit`, `npm test`, `npm run build`. Record the pre-existing tsc errors / test count first so you can tell new failures from old ones.
5. Where behaviour can change silently, test it for real, not just compile it:
   - DB client: run a small script against the dev DB (counts, a raw query).
   - HTTP/Google clients: response shapes changed (e.g. googleapis 191 returns a fetch `Headers` object, not a plain object — `headers['content-type']` silently became `undefined`). Test against a mock using the library's adapter hook, not real accounts.
   - ML / native libs: compare outputs old vs new, and check fallbacks still exist (transformers v4 dropped the `wasm` device Memories relied on → stayed on v3).
   - Editors / renderers: check that loading existing content and saving it produces the same output (Tiptap 3 StarterKit added Link/Underline/TrailingNode; turned off so opening an entry didn't rewrite its HTML).
6. Commit, push, move to the next package.

## Decisions and lessons from Memories

- **Don't take "latest" blindly.** npm `latest` for Prisma pointed at a release candidate. Check for the newest *stable* version; pin exactly when the jump is large.
- **Defer when the cost outweighs the gain, and say why.** Deferred in Memories: Prisma 7 (driver adapters + config rewrite), Tailwind 4 (Safari 16.4+/Chrome 111+ floor; build-time only, no runtime benefit), transformers 4 (lost the WASM fallback), vitest 5 (breaks with a lower-case drive letter in the cwd).
- **Fix what you find, but ask first.** Bugs found along the way (wrong Prisma raw-query method for a PRAGMA, unauthenticated viewers getting 401 on shared photos, export order inconsistent, a stray `.orig` file) were listed and the user chose which to fix as separate commits.
- **Security on every touched route:** auth on every route, queries scoped to the user, public routes only with sign-off. When relaxing access for a shared/token link, gate it on the token and scope to exactly what was shared.
- **Final report per batch:** a commit table, what to test after deploy (concrete, user-level steps), what was held back and why, known gaps with a recommendation.

## HomeBase starting point (as of 2026-12-05)

HomeBase is already far more current than Memories was — Next 16.2.4, React 19.2.4, Prisma 7.7 (with `@prisma/adapter-better-sqlite3`), Tailwind 4, vitest 4, date-fns 4, zod 4. So the big-framework work done in Memories is mostly unneeded. Suggested focus:

1. `npm outdated` and `npm audit` — get the real list before proposing anything.
2. Look closely at:
   - `next-auth` `^5.0.0-beta.31` — still a beta; check for a newer beta/stable and the changelog. Auth changes need careful testing (sign-in, sessions, PIN reset).
   - `xlsx` `^0.18.5` — the npm SheetJS package is no longer updated there and has known advisories; check `npm audit`, and how it's used (parsing user-uploaded files is the risky case).
   - `nodemailer` 7 (Memories is on 10), `@google/generative-ai` (check whether Google has a successor SDK), `pdfjs-dist`, `openai`, `lucide-react`, `recharts`, `@base-ui/react`, `shadcn`.
   - Patch/minor bumps within the same major — usually one low-risk commit.
3. Pre-existing local state: HomeBase is on `master`; check `git status` before starting and don't touch uncommitted changes you didn't make.
