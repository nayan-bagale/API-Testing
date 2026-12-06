# API Testing Practice Worker

A small [Cloudflare Worker](https://developers.cloudflare.com/workers/) built with **Hono**, **Zod**, and **@hono/zod-openapi** so beginners can practice HTTP clients, status codes, validation errors, and business rules on a simple **banking API** and a **todo list**. Every route is defined with `createRoute`, which generates an **OpenAPI 3.0** spec at `/openapi.json` and interactive **Swagger UI** at `/docs`.

**Who it is for:** Anyone learning API testing (curl, Postman, REST Client, automated tests) who wants predictable endpoints and documented responses without setting up a database.

## Prerequisites

- [Node.js](https://nodejs.org/) 18+
- npm (comes with Node.js)
- A [Cloudflare account](https://dash.cloudflare.com/sign-up) only when you deploy (local dev does not require login)

## Install and run locally

```bash
npm install
npx wrangler dev
```

The dev server defaults to **http://localhost:8787**.

## Deploy

```bash
npx wrangler deploy
```

Wrangler prints the public `*.workers.dev` URL after deploy. Use that host instead of `localhost` in the examples below.

## Swagger UI

1. Open **http://localhost:8787/docs** (or visit `/`, which redirects to `/docs`).
2. Read the **Getting Started** guide at the top. It explains every step for absolute beginners.
3. Open any route, pick a request from the **Examples** dropdown, and click **Execute**.
   - ✅ examples should pass.
   - ❌ examples should fail with the status code shown in their label.

## Route reference

| Method | Path | Description | Status codes |
|--------|------|-------------|--------------|
| GET | `/` | Redirect to Swagger UI | 302 |
| GET | `/docs` | Swagger UI | 200 |
| GET | `/openapi.json` | OpenAPI 3.0 spec | 200 |
| POST | `/accounts` | Open an account | 201, 400 |
| GET | `/accounts` | List accounts (`?status=`) | 200, 400 |
| GET | `/accounts/{id}` | Get one account | 200, 400, 404 |
| PATCH | `/accounts/{id}` | Rename, freeze or unfreeze | 200, 400, 404, 409 |
| DELETE | `/accounts/{id}` | Close an account (balance must be 0) | 204, 400, 404, 409 |
| POST | `/accounts/{id}/deposit` | Deposit money | 200, 400, 404, 409 |
| POST | `/accounts/{id}/withdraw` | Withdraw money | 200, 400, 404, 409, 422 |
| GET | `/accounts/{id}/transactions` | Statement (`?type=`, `?limit=`) | 200, 400, 404 |
| POST | `/transfers` | Transfer between accounts | 201, 400, 404, 409, 422 |
| GET | `/todos` | List todos | 200 |
| POST | `/todos` | Create todo | 201, 400 |
| GET | `/todos/{id}` | Get one todo | 200, 400, 404 |
| PUT | `/todos/{id}` | Update todo | 200, 400, 404 |
| DELETE | `/todos/{id}` | Delete todo | 204, 400, 404 |

All data lives in memory and resets when the Worker restarts. Sample data on start: accounts `ACC-1001` (savings, ₹25,000), `ACC-1002` (current, ₹5,000), and todo `1`.

## Banking rules

- Amounts are **whole numbers in paise** (`50000` = ₹500).
- Each deposit, withdrawal or transfer must be more than 0 and at most ₹1,00,000 (`10000000`).
- You cannot take out more than the balance (**422**).
- Savings accounts must keep at least ₹500 (**422**).
- Frozen or closed accounts cannot send or receive money (**409**).
- An account can be closed only when its balance is ₹0 (**409**).
- Transfers to the same account are rejected (**400**).

## curl examples

Set the base URL once:

```bash
BASE=http://localhost:8787
```

### Banking

```bash
curl -s "$BASE/accounts"
curl -s -X POST "$BASE/accounts" -H "Content-Type: application/json" \
  -d '{"holderName":"Priya Sharma","type":"savings","initialDeposit":100000}'
curl -s "$BASE/accounts/ACC-1001"
curl -s -X POST "$BASE/accounts/ACC-1001/deposit" -H "Content-Type: application/json" \
  -d '{"amount":50000}'
curl -s -X POST "$BASE/accounts/ACC-1002/withdraw" -H "Content-Type: application/json" \
  -d '{"amount":600000}'     # 422 insufficient funds
curl -s -X POST "$BASE/transfers" -H "Content-Type: application/json" \
  -d '{"fromAccountId":"ACC-1001","toAccountId":"ACC-1002","amount":100000}'
curl -s "$BASE/accounts/ACC-1001/transactions?limit=5"
curl -s -X PATCH "$BASE/accounts/ACC-1002" -H "Content-Type: application/json" \
  -d '{"status":"frozen"}'
curl -s -i -X DELETE "$BASE/accounts/ACC-1001"   # 409 balance not zero
```

### Todos

```bash
curl -s "$BASE/todos"
curl -s -X POST "$BASE/todos" -H "Content-Type: application/json" \
  -d '{"title":"Learn curl","completed":false}'
curl -s "$BASE/todos/1"
curl -s -X PUT "$BASE/todos/1" -H "Content-Type: application/json" \
  -d '{"title":"Learn curl","completed":true}'
curl -s -i -X DELETE "$BASE/todos/1"
curl -s "$BASE/todos/abc"     # 400 validation error
curl -s "$BASE/todos/999"     # 404 not found
```

### OpenAPI and docs

```bash
curl -s -o /dev/null -w "%{http_code}\n" "$BASE/openapi.json"
curl -s -o /dev/null -w "%{http_code}\n" "$BASE/docs"
curl -s -o /dev/null -w "%{http_code}\n" -L "$BASE/"
```

## How Zod schemas become OpenAPI

1. Schemas live in `src/schemas.ts` and use `.openapi()` for descriptions and examples.
2. Each route uses `createRoute()` from `@hono/zod-openapi` and references those schemas for params, bodies, and responses.
3. `OpenAPIHono` collects every `createRoute` registration and exposes the merged document at `/openapi.json` via `app.doc()`.
4. Swagger UI at `/docs` loads that JSON so you can try requests in the browser.

Validation runs through the same Zod schemas; failures are formatted by `defaultHook` in `src/index.ts` as `{ "error": "Validation failed", "details": [...] }`.

## Project layout

- `src/index.ts`: app setup, CORS, logging, OpenAPI doc, Swagger UI
- `src/schemas.ts`: shared Zod/OpenAPI schemas
- `src/guide.ts`: beginner guide shown at the top of Swagger UI
- `src/store.ts`: in-memory banking data, sample accounts, and money rules
- `src/routes/accounts.ts`: account, deposit, withdraw and statement routes
- `src/routes/transfers.ts`: transfer route
- `src/routes/responses.ts`: shared OpenAPI error response blocks
- `src/routes/todos.ts`: todo CRUD routes

## Assumptions (simple defaults)

- Local dev uses Wrangler's default port **8787** if you do not pass `--port`.
- Request bodies are JSON only.
- Account ids look like `ACC-1001`; any other format returns 400.

See [docs/API.md](docs/API.md) for per-route examples and practice exercises.
