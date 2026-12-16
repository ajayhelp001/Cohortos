# Local setup — Windows PowerShell

> **Existing Windows workspace** Use [Database recovery and migrations](docs/DATABASE-RECOVERY.md) and [current progress](docs/DEVELOPMENT-PROGRESS.md). XAMPP MariaDB runs on 3306. Skip legacy Docker setup, db push and seed instructions below for this installation.

Development only. Use fictional data and no live credentials.

1. Install Node.js 22 LTS (or compatible newer LTS), Git, VS Code and Docker Desktop with WSL 2. Open Docker Desktop. Verify `node -v`, `npm -v`, `git --version`, `docker compose version` and `docker info`.
2. Open this folder (the one containing package.json and compose.yaml) in VS Code. Run:

```powershell
npm run setup:env
npm install
docker compose up -d
docker compose ps
```

Wait for both services to be healthy. MySQL is bound to local port 3307; Redis is bound to local port 6380. Redis is provisioned but not yet used by the app.

```powershell
npm run db:validate
npm run db:generate
npm run db:push
npm run db:seed
npm run build
npm run dev
```

The `db:push` command is for the disposable local development database only. Use migrations in the next foundation slice before deploying.

Open http://localhost:3000 . Use academy slug `demo` and email `admin@demo.test`; password is the generated `DEMO_PASSWORD` in `apps/api/.env`. Platform owner: slug `platform`, email `owner@cohortos.test`. Other roles: `faculty@demo.test`, `student@demo.test`, `parent@demo.test`. Second academy: slug `apex`, email `admin@apex.test` (and matching other role accounts). These use the same local seed password. Normal activation and sequential IDs are not implemented yet.

In a second terminal, with the app running:

```powershell
Invoke-RestMethod http://127.0.0.1:4000/health
$env:DEMO_PASSWORD = (Get-Content apps/api/.env | Where-Object { $_ -match '^DEMO_PASSWORD=' }) -replace '^DEMO_PASSWORD=', ''
node tests/smoke.mjs
Remove-Item Env:DEMO_PASSWORD
```

Stop app with Ctrl+C; stop containers using `docker compose stop`. Do not use `docker compose down -v` unless you deliberately want to erase the local database and Redis volumes. Do not share `.env` contents or commit it.

## Troubleshooting
- `npm` blocked in PowerShell: use `npm.cmd` instead of `npm` for each command.
- Docker daemon unreachable: open Docker Desktop and check `docker info`.
- npm network failure: check `npm ping` and local internet access.
- Port conflict: inspect local listeners; if changing database port update DATABASE_URL as well.
- Prisma or build error: stop and retain the full error output, redact secrets. Do not proceed to seed or run until fixed.

This is an unverified runtime prototype. Setup script was tested without third-party dependencies; npm registry and Docker are unavailable in the authoring environment, so dependency installation, Prisma validation, build, containers and browser smoke tests are pending.
