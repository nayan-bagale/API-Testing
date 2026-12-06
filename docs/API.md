# API reference (practice Worker)

Base URL (local): `http://localhost:8787`

OpenAPI machine-readable spec: `GET /openapi.json`  
Interactive docs: `GET /docs`

---

## Banking

All amounts are **integers in paise** (100 paise = ₹1). Account ids look like `ACC-1001`.

Sample accounts on start:

| Id | Holder | Type | Balance |
|----|--------|------|---------|
| `ACC-1001` | Asha Verma | savings | ₹25,000 |
| `ACC-1002` | Rahul Mehta | current | ₹5,000 |

### Account object

```json
{
  "id": "ACC-1001",
  "holderName": "Asha Verma",
  "type": "savings",
  "balance": 2500000,
  "balanceFormatted": "₹25,000.00",
  "status": "active",
  "createdAt": "2026-01-01T09:00:00.000Z"
}
```

### POST /accounts

**Body:** `holderName` (2 to 50 chars), `type` (`savings` or `current`), `initialDeposit` (optional, paise).

```json
{ "holderName": "Priya Sharma", "type": "savings", "initialDeposit": 100000 }
```

**Status codes:** 201, 400

### GET /accounts

**Query:** `status` (optional): `active`, `frozen` or `closed`.

**Status codes:** 200, 400 (unknown status)

### GET /accounts/{id}

**Status codes:** 200, 400 (bad id format), 404

### PATCH /accounts/{id}

**Body:** at least one of `holderName`, `status` (`active` or `frozen`).

```json
{ "status": "frozen" }
```

**Status codes:** 200, 400, 404, 409 (account is closed)

### DELETE /accounts/{id}

Closes the account. Balance must be ₹0. The account stays in the list with `status: closed`.

**Response (409)**

```json
{
  "error": "Balance not zero",
  "message": "Account ACC-1001 still has ₹25,000.00. Withdraw or transfer it before closing."
}
```

**Status codes:** 204, 400, 404, 409 (balance not zero, or already closed)

### POST /accounts/{id}/deposit

```json
{ "amount": 50000 }
```

**Response (200)**

```json
{
  "account": { "id": "ACC-1001", "balance": 2550000, "balanceFormatted": "₹25,500.00", "...": "..." },
  "transaction": {
    "id": "TXN-3",
    "accountId": "ACC-1001",
    "type": "deposit",
    "amount": 50000,
    "balanceAfter": 2550000,
    "relatedAccountId": null,
    "transferId": null,
    "createdAt": "2026-12-07T10:05:00.000Z"
  }
}
```

**Status codes:** 200, 400 (bad amount), 404, 409 (frozen or closed)

### POST /accounts/{id}/withdraw

Same body and response as deposit.

**Response (422)**

```json
{ "error": "Insufficient funds", "message": "Balance is ₹5,000.00, cannot take out ₹6,000.00." }
```

**Status codes:** 200, 400, 404, 409, 422 (more than balance, or savings below ₹500)

### GET /accounts/{id}/transactions

Newest first. **Query:** `type` (optional), `limit` (1 to 100, default 20).

**Status codes:** 200, 400, 404

### POST /transfers

```json
{ "fromAccountId": "ACC-1001", "toAccountId": "ACC-1002", "amount": 100000 }
```

**Response (201)**

```json
{
  "transferId": "TRF-1",
  "fromAccountId": "ACC-1001",
  "toAccountId": "ACC-1002",
  "amount": 100000,
  "amountFormatted": "₹1,000.00",
  "fromBalanceAfter": 2400000,
  "toBalanceAfter": 600000,
  "createdAt": "2026-12-07T10:10:00.000Z"
}
```

Both accounts get a transaction (`transfer_out` and `transfer_in`) with the same `transferId`.

**Status codes:** 201, 400 (bad body or same account), 404, 409, 422

### Rules summary

| Rule | Status |
|------|--------|
| Amount is 0, negative, decimal, text, or above ₹1,00,000 | 400 |
| Account id has the wrong format | 400 |
| Account does not exist | 404 |
| Account is frozen or closed | 409 |
| Closing an account that still has money | 409 |
| Taking out more than the balance | 422 |
| Savings balance would go below ₹500 | 422 |
| Transfer to the same account | 400 |

---

## Todos

In-memory list; data is lost when the Worker restarts. Todo `1` exists from the start.

### GET /todos

**Response (200)**

```json
[
  { "id": 1, "title": "Learn API testing", "completed": false }
]
```

### POST /todos

**Body**

```json
{ "title": "Practice POST requests", "completed": false }
```

**Response (201)**

```json
{ "id": 1, "title": "Practice POST requests", "completed": false }
```

**Response (400)**

```json
{
  "error": "Validation failed",
  "details": [{ "field": "title", "message": "String must contain at least 1 character(s)" }]
}
```

**Status codes:** 201, 400

### GET /todos/{id}

**Response (404)**

```json
{ "error": "Not Found", "message": "Todo not found" }
```

**Status codes:** 200, 400 (id is not a positive integer), 404

### PUT /todos/{id}

**Body:** Same as create (`title` required, `completed` optional).

**Status codes:** 200, 400, 404

### DELETE /todos/{id}

**Description:** Deletes a todo. Returns an empty body on success.

**Status codes:** 204, 400, 404

---

## Errors

- **Validation (400):** `{ "error": "Validation failed", "details": [{ "field", "message" }] }`
- **Unknown path (404):** `{ "error": "Not Found", "message": "No route for /some/path" }`
- **Server error (500):** `{ "error": "Internal Server Error", "message": "An unexpected error occurred" }`

---

## Practice exercises

### Banking

1. **Happy path:** Open a savings account with ₹1,000, deposit ₹500, and confirm the balance is `150000`.
2. **Validation:** Deposit `0`, `-100`, `100.5` and `"500"`. Each should give 400 with a clear `details` message.
3. **Insufficient funds:** Withdraw ₹6,000 from `ACC-1002` and assert 422.
4. **Minimum balance:** Withdraw from `ACC-1001` so that less than ₹500 is left. Assert 422.
5. **Transfer:** Move ₹1,000 from `ACC-1001` to `ACC-1002`. Check both balances and both statements.
6. **Freeze:** Freeze `ACC-1002`, then try a deposit and a transfer into it. Both should be 409. Unfreeze and retry.
7. **Close:** Try to close `ACC-1001` (409). Open a current account with no deposit and close it (204). Close it again (409).
8. **Statement filters:** Call `/accounts/ACC-1001/transactions?type=deposit&limit=1` and check you get one deposit only.
9. **Not found vs bad format:** Compare `GET /accounts/ACC-9999` (404) with `GET /accounts/hello` (400).

### Todos

1. **Validation:** POST `/todos` with `{ "title": "" }` and inspect the 400 validation JSON shape.
2. **CRUD:** Create two todos, update one with PUT, delete one, list remaining items.
3. **Empty body:** DELETE a todo and verify the 204 response has no body.

### General

1. **OpenAPI:** Download `/openapi.json` and confirm every route you used appears with the correct status codes.
2. **Swagger:** Follow the step by step guide at the top of `/docs`.
3. **CORS:** From a browser devtools fetch on another origin, confirm preflight OPTIONS succeeds.
4. **Errors:** Hit an unknown path and read the JSON 404 from `app.notFound`.
