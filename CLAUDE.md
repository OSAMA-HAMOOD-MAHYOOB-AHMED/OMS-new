# Al-Wakeel Al-Shamel OMS

An online shop for phone accessories (Saudi Arabia, Arabic first, English second) with
four roles: Customer, Admin, Retail Salesperson, Warehouse Manager.

| Part | Where | Runs on |
|---|---|---|
| Website (Vue 3 + Vite, Pinia, vue-router) | `frontend/` | Vercel: https://alwakeel-alshamel.vercel.app |
| API (ASP.NET Core) | `backend/Oms.Api/` | Render: https://oms-api-23gt.onrender.com |
| Database (Postgres) | `db/` (`supabase_init.sql`, seeds) | Supabase |
| Phone app (Expo) | `mobile/` (read `mobile/AGENTS.md` first) | EAS |

Schema changes the API needs at start-up live in the repositories' `EnsureSchemaAsync`
(for example `backend/Oms.Api/Catalog/CategoryRepository.cs`); the live database changes only
when Render restarts the API with that code.

## How to talk with the owner

- Reply in Arabic (the owner writes Gulf Arabic). Code, commit messages and comments stay in English.
- Every finding needs proof: the file and line, or the command run and its result.
- If something could not be checked, say so plainly. Do not guess.

## Hard rules

- **Never test against the live site, the live API or the live database.** Run everything
  locally. Demo accounts (`<role>@demo.local`) work only with the `DemoSeed__Password`
  environment variable set for the local API; never print that password.
- **Never print a key, password or token.** If one turns up, name only where it is.
- Never sign in to Render, Brevo, Supabase or Vercel, and never ask for their keys in chat.
- Never repeat the owner's phone number or email from the store settings.
- Ask before anything outward-facing beyond the request (emails, posts, deploy settings).

## Security audits

- Use Cloudflare's `security-audit` skill, installed locally in `.claude/skills/security-audit/`
  (unmodified, commit `c1c8a8c`; see `SOURCE.txt`). Questions and focused reviews use its guidance
  mode; a full audit runs only when the owner asks for one.
- Full-audit output goes outside the repo: `~/security-audit-skill/OMS-new/run-<N>/`.
- The skill's two validators (`validate-findings.cjs`, `validate-coverage-ledger.cjs`) need
  `O_NOFOLLOW`, which Node on Windows lacks, so they refuse every file there. Run them in WSL,
  where Node is installed for the user in `~/.local/node` (no sudo); for example:
  `wsl.exe -d Ubuntu-22.04 -- bash -lc 'node "<skill dir as /mnt/c/...>/validate-findings.cjs" <findings.json>'`
  (from Git Bash, prefix with `MSYS_NO_PATHCONV=1`). Its own tests pass there (65 of 65).
- Its rules match this file: source review and local sandboxed checks only, never the live site.

## Never commit

- `frontend/public/images/products/case.jpg` (the owner's own change, kept local)
- `frontend/.taste-skill/` (design-check tooling state)
- `.env`, `.claude/`, `appsettings.*.json.user`
- The untracked documents in the root (`PSM2 *.docx/pdf`, `Al-Wakeel Al-Shamel OMS - User Manual.*`)
  and the folders `unslop-home/` and `v0-mcp/`

Stage files by name (`git add <paths>`), never `git add -A` or `git add .`.

## Commits

- End every commit message with:
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
- Before committing website changes, run `npm run build` in `frontend/`; for API changes,
  `dotnet build` in `backend/Oms.Api/`.
- Branch: `main`, pushed to `origin`.

## Translations

- Every visible string goes through `tp('English text')` (or `t('key')`), with its Arabic in
  `frontend/src/i18n/phrases.js`.
- `mobile/src/i18n/phrases.js` must stay an exact copy of `frontend/src/i18n/phrases.js`.
  A local hook copies the newer file over the older after each edit; when editing outside
  Claude Code, copy it by hand.

## Website conventions

- Colours and tokens live in `frontend/src/style.css` (`--ink`, `--gold`, `--text`, `--muted`,
  `--border-strong`, `--focus`). Black and gold, from the logo.
- Two button styles a page: primary (ink fill) and secondary (white, 1px `--border-strong`),
  radius 12px, at least 44px tall, one height a style.
- The motion layer (`frontend/public/assets/motion/motion.css`) is loaded on every page: cards
  lift on hover unless they carry `m-nolift` (use it on form cards), and `.link` gets an arrow,
  so plain text links use `textLink`.
- Arabic is RTL: use logical properties (`inset-inline-start`, `margin-inline-end`), no
  letter spacing on Arabic text.
- Phones (≤768px): the header is one row (logo, name, search icon, notifications, cart, menu);
  the search box opens from the icon.
- Check layout at 320, 375, 768 and 1280 widths, in Arabic and English.
