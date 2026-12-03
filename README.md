# WalletLedger API

A REST API for user authentication, wallet accounts, deposits, withdrawals, transfers, ledger transactions, payment-provider webhooks, and reconciliation.

## Contents

- [Features](#features)
- [Requirements](#requirements)
- [Quick start](#quick-start)
- [Configuration](#configuration)
- [Run and verify the API](#run-and-verify-the-api)
- [Queues and background jobs](#queues-and-background-jobs)
- [Payments and webhooks](#payments-and-webhooks)
- [Tests and useful commands](#tests-and-useful-commands)
- [Troubleshooting](#troubleshooting)

## Features

- JWT-based registration and login
- Account, transaction, deposit, withdrawal, and transfer APIs
- Ledger entries and account reconciliation
- Paystack and Stripe payment integrations
- Signed webhook processing
- Database-backed jobs by default, with optional Redis/BullMQ support
- Interactive API documentation

## Requirements

- Git
- Node.js 20 or newer and npm
- PostgreSQL 14 or newer
- Redis 6.2 or newer only if you choose the Redis queue (the default queue does not require Redis)

## Quick start

### 1. Clone the repository

Replace `OWNER/REPOSITORY` with the GitHub repository path:

```bash
git clone https://github.com/OWNER/REPOSITORY.git
cd REPOSITORY
```

### 2. Install dependencies

```bash
npm ci
```

### 3. Create a PostgreSQL database

Create a database for local development (the example configuration uses `wallet_db`):

```sql
CREATE DATABASE wallet_db;
```

Make sure the PostgreSQL user in your configuration can connect to this database and create tables.

### 4. Configure environment variables

Copy the example file:

```powershell
# Windows PowerShell
Copy-Item .env.example .env
```

```bash
# macOS, Linux, or Git Bash
cp .env.example .env
```

Edit `.env` and set at least `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and a non-empty `DB_PASSWORD` for your PostgreSQL setup. Replace the sample `JWT_SECRET` with a unique secret. You can generate one with:

```bash
node -e "console.log(require('node:crypto').randomBytes(64).toString('hex'))"
```

Keep `.env` private; never commit secrets or real payment credentials.

### 5. Apply migrations and seed system accounts

```bash
npm run migration:run
npm run db:seed
```

The seeder creates the system clearing accounts used for payment postings. It is safe to run again if those accounts already exist.

### 6. Start the API

```bash
npm run dev
```

The API listens on `http://localhost:5000` by default. The application starts its configured background-job worker as part of startup.

## Configuration

The full list of available settings and development defaults is in `.env.example`. The most commonly changed values are:

| Variable | Purpose |
| --- | --- |
| `PORT` | HTTP port; defaults to `5000`. |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | PostgreSQL connection. |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | JWT signing secret and token lifetime. |
| `CORS_ORIGIN` | Allowed frontend origin(s); comma-separate multiple origins. |
| `QUEUE_CONNECTION` | `database` (default) or `redis`. |
| `REDIS_URL` | Redis connection URL when `QUEUE_CONNECTION=redis`. |
| `APP_URL`, `PAYMENT_CALLBACK` | Build the payment return URL; defaults produce `http://localhost:5000/payment/callback`. |
| `PAYMENT_DEFAULT_PROVIDER` | `paystack`, `stripe`, or `fake`. |

Payment provider credentials are only needed when using that provider. For local payment-flow testing without provider credentials, set:

```dotenv
PAYMENT_DEFAULT_PROVIDER=fake
PAYMENT_FAKE_ENABLED=true
```

Use the fake provider only for local development and testing. For Paystack or Stripe, configure the corresponding API and webhook secrets in `.env`; use provider sandbox credentials when available.

## Run and verify the API

Check the health endpoint:

```bash
curl http://localhost:5000/api/health
```

On Windows PowerShell, you can also run:

```powershell
Invoke-RestMethod http://localhost:5000/api/health
```

Expected response:

```json
{
  "success": true,
  "message": "Wallet API is running",
  "timestamp": "..."
}
```

Use the interactive Swagger UI to explore endpoints, register and log in, and authorize protected requests with the returned bearer token:

- Swagger UI: `http://localhost:5000/api/docs`
- OpenAPI JSON: `http://localhost:5000/api/docs/openapi.json`

The API documentation covers authentication, users, accounts, transactions, deposits, withdrawals, transfers, webhooks, and reconciliation.

## Queues and background jobs

The default `QUEUE_CONNECTION=database` stores jobs in PostgreSQL and requires no separate queue service. The worker starts with the API.

To use Redis/BullMQ instead, run a compatible Redis server and set the following in `.env`:

```dotenv
QUEUE_CONNECTION=redis
REDIS_URL=redis://127.0.0.1:6379
```

Redis 6.2 or newer is recommended for BullMQ.

## Payments and webhooks

The payment return endpoint is configured from `APP_URL` and `PAYMENT_CALLBACK`. By default it is `http://localhost:5000/payment/callback`. It displays the checkout return information; **the payment webhook is what confirms the wallet transaction**.

Payment providers need to reach your webhook endpoint over the network. For local webhook testing, use the provider's sandbox and a secure tunneling tool to expose your local server, then configure the resulting URL in the provider dashboard.

## Tests and useful commands

Run the TypeScript check:

```bash
npm run typecheck
```

The test runner loads `.env.testing`. Point it at a disposable test database, apply the migrations, and seed the system accounts before running:

```powershell
# Windows PowerShell
Copy-Item .env.example .env.testing
```

```bash
# macOS, Linux, or Git Bash
cp .env.example .env.testing
```

Set the `DB_*` values in `.env.testing` to a separate test database. The migration and seeding commands read `.env`, so temporarily set `.env` to the same test database while preparing it:

```bash
npm run migration:run
npm run db:seed
```

Register an active NGN customer account against the test database (for example, through Swagger while the API is configured to use that database), then run:

```bash
npm test
```

The current ledger integration test writes a transaction and ledger entries, and expects that customer account as well as the seeded clearing account. Restore your development `.env` when finished. **Do not point tests at a production database.**

| Command | Purpose |
| --- | --- |
| `npm run build` | Type-check and create the production bundle in `dist/`. |
| `npm start` | Start the production bundle (run `npm run build` first). |
| `npm run migration:run` | Apply pending database migrations. |
| `npm run migration:undo` | Undo the most recently applied migration. |
| `npm run db:seed` | Seed required system clearing accounts. |
| `npm run make:job -- <name>` | Generate a job and its worker handler. |

For additional project-specific custom commands, see [CUSTOM_COMMANDS.md](./CUSTOM_COMMANDS.md) when it is available in your local checkout. That file is gitignored and may not be included in a fresh GitHub clone.

Application logs are written under `storage/logs/` (by default, `storage/logs/system.log`).

## Troubleshooting

- **Missing environment variable:** Check `.env` and ensure the required database values, `DB_PASSWORD`, and `JWT_SECRET` are set.
- **Database connection or migration failure:** Confirm PostgreSQL is running, the database exists, and the configured user has the required permissions.
- **Port already in use:** Change `PORT` in `.env`; update `APP_URL` to use the same port.
- **Payment provider configuration error:** Configure the selected provider's sandbox credentials, or enable the fake provider for local testing.
- **Redis worker does not start:** Confirm Redis is reachable at `REDIS_URL`. If you do not need Redis, restore `QUEUE_CONNECTION=database`.