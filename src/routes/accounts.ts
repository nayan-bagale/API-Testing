import { createRoute, z, type OpenAPIHono } from '@hono/zod-openapi'
import {
  AccountListQuerySchema,
  AccountListSchema,
  AccountIdParamSchema,
  AccountSchema,
  CreateAccountSchema,
  MoneyRequestSchema,
  MoneyResponseSchema,
  TransactionListQuerySchema,
  TransactionListSchema,
  UpdateAccountSchema,
} from '../schemas'
import {
  accounts,
  findAccount,
  formatPaise,
  inactiveReason,
  insufficientFundsReason,
  openAccount,
  recordTransaction,
  toAccountResponse,
  transactions,
} from '../store'
import {
  accountInactive,
  accountNotFound,
  badAccountId,
  businessError,
  validationError,
} from './responses'

const idParams = z.object({ id: AccountIdParamSchema })

const notFound = (id: string) => ({ error: 'Not Found', message: `Account ${id} does not exist` })

const amountExamples = {
  valid: { summary: '✅ ₹500 (valid)', value: { amount: 50000 } },
  zero: { summary: '❌ Zero amount → 400', value: { amount: 0 } },
  negative: { summary: '❌ Negative amount → 400', value: { amount: -100 } },
  decimal: { summary: '❌ Decimal amount → 400', value: { amount: 100.5 } },
  tooLarge: { summary: '❌ More than ₹1,00,000 → 400', value: { amount: 10000001 } },
  text: { summary: '❌ Amount as text → 400', value: { amount: '500' } },
  missing: { summary: '❌ Missing amount → 400', value: {} },
}

/* ------------------------------ Routes ------------------------------ */

const createAccountRoute = createRoute({
  method: 'post',
  path: '/accounts',
  tags: ['Accounts'],
  summary: 'Open a new account',
  description: `Creates a bank account and returns it with a new id like \`ACC-1003\`.

**How to test**
1. Pick **✅ Savings account** from the Examples dropdown and click **Execute**.
2. Expect **201 Created**. Copy the \`id\` from the response, you will use it in the next routes.
3. Now pick each **❌** example and Execute. Each one should give **400** with a \`details\` list that tells you which field is wrong.`,
  request: {
    body: {
      required: true,
      content: {
        'application/json': {
          schema: CreateAccountSchema,
          examples: {
            savings: {
              summary: '✅ Savings account with ₹1,000',
              value: { holderName: 'Priya Sharma', type: 'savings', initialDeposit: 100000 },
            },
            current: {
              summary: '✅ Current account, zero balance',
              value: { holderName: 'Karan Patel', type: 'current' },
            },
            shortName: {
              summary: '❌ Name too short → 400',
              value: { holderName: 'A', type: 'savings' },
            },
            badType: {
              summary: '❌ Unknown account type → 400',
              value: { holderName: 'Priya Sharma', type: 'gold' },
            },
            negativeDeposit: {
              summary: '❌ Negative initial deposit → 400',
              value: { holderName: 'Priya Sharma', type: 'savings', initialDeposit: -500 },
            },
            empty: { summary: '❌ Empty body → 400', value: {} },
          },
        },
      },
    },
  },
  responses: {
    201: {
      content: { 'application/json': { schema: AccountSchema } },
      description: 'Account opened',
    },
    400: validationError('A field is missing or invalid', 'holderName', 'holderName is required'),
  },
})

const listAccountsRoute = createRoute({
  method: 'get',
  path: '/accounts',
  tags: ['Accounts'],
  summary: 'List accounts',
  description: `Returns every account. Two sample accounts (\`ACC-1001\`, \`ACC-1002\`) exist from the start.

**How to test**
1. Leave \`status\` empty and click **Execute**. Expect **200** and a list of accounts.
2. Choose \`frozen\` in \`status\` and Execute. You only see frozen accounts (maybe an empty list \`[]\`).`,
  request: { query: AccountListQuerySchema },
  responses: {
    200: {
      content: { 'application/json': { schema: AccountListSchema } },
      description: 'List of accounts',
    },
    400: validationError('Unknown status filter', 'status', "status must be 'active', 'frozen' or 'closed'"),
  },
})

const getAccountRoute = createRoute({
  method: 'get',
  path: '/accounts/{id}',
  tags: ['Accounts'],
  summary: 'Get one account',
  description: `Returns one account with its current balance.

**How to test**
1. Type \`ACC-1001\` in \`id\` and Execute. Expect **200**.
2. Type \`ACC-9999\` and Execute. Expect **404 Not Found** (right format, but no such account).
3. Type \`hello\` and Execute. Expect **400** (wrong id format).`,
  request: { params: idParams },
  responses: {
    200: {
      content: { 'application/json': { schema: AccountSchema } },
      description: 'Account found',
    },
    400: badAccountId,
    404: accountNotFound,
  },
})

const updateAccountRoute = createRoute({
  method: 'patch',
  path: '/accounts/{id}',
  tags: ['Accounts'],
  summary: 'Rename, freeze or unfreeze an account',
  description: `Changes only the fields you send. Use \`status\` to freeze (\`frozen\`) or unfreeze (\`active\`) an account.

**How to test**
1. Use \`id\` = \`ACC-1002\`, pick **✅ Freeze account**, Execute. Expect **200** and \`status: frozen\`.
2. Now try a deposit on \`ACC-1002\`. It fails with **409** because the account is frozen.
3. Come back, pick **✅ Unfreeze account**, Execute. Deposits work again.
4. Pick **❌ Empty body** and Execute. Expect **400**.`,
  request: {
    params: idParams,
    body: {
      required: true,
      content: {
        'application/json': {
          schema: UpdateAccountSchema,
          examples: {
            freeze: { summary: '✅ Freeze account', value: { status: 'frozen' } },
            unfreeze: { summary: '✅ Unfreeze account', value: { status: 'active' } },
            rename: { summary: '✅ Change holder name', value: { holderName: 'Rahul K. Mehta' } },
            close: { summary: "❌ Close with PATCH (use DELETE) → 400", value: { status: 'closed' } },
            empty: { summary: '❌ Empty body → 400', value: {} },
          },
        },
      },
    },
  },
  responses: {
    200: {
      content: { 'application/json': { schema: AccountSchema } },
      description: 'Account updated',
    },
    400: validationError('Body is empty or a field is invalid', 'request', 'Send at least one field: holderName or status'),
    404: accountNotFound,
    409: businessError('Account is closed', 'Account not active', 'Account ACC-1003 is closed.'),
  },
})

const closeAccountRoute = createRoute({
  method: 'delete',
  path: '/accounts/{id}',
  tags: ['Accounts'],
  summary: 'Close an account',
  description: `Closes the account. The balance must be ₹0 first. A closed account still shows in \`GET /accounts\` with \`status: closed\`.

**How to test**
1. Try \`ACC-1001\`. Expect **409** because it still has money.
2. Open a new **current** account with no initial deposit, then close it here. Expect **204 No Content** (empty body).
3. Close the same account again. Expect **409** (already closed).`,
  request: { params: idParams },
  responses: {
    204: { description: 'Account closed (empty body)' },
    400: badAccountId,
    404: accountNotFound,
    409: businessError(
      'Balance is not zero, or already closed',
      'Balance not zero',
      'Account ACC-1001 still has ₹25,000.00. Withdraw or transfer it before closing.'
    ),
  },
})

const depositRoute = createRoute({
  method: 'post',
  path: '/accounts/{id}/deposit',
  tags: ['Accounts'],
  summary: 'Deposit money',
  description: `Adds money to the account. Amount is in **paise** (50000 = ₹500).

**How to test**
1. \`id\` = \`ACC-1001\`, pick **✅ ₹500 (valid)**, Execute. Expect **200**. \`balance\` goes up by 50000.
2. Try every **❌** example. Each one gives **400**.
3. Freeze the account with PATCH, then deposit again. Expect **409**.`,
  request: {
    params: idParams,
    body: {
      required: true,
      content: { 'application/json': { schema: MoneyRequestSchema, examples: amountExamples } },
    },
  },
  responses: {
    200: {
      content: { 'application/json': { schema: MoneyResponseSchema } },
      description: 'Money deposited',
    },
    400: validationError('Amount is invalid', 'amount', 'Amount must be greater than 0'),
    404: accountNotFound,
    409: accountInactive,
  },
})

const withdrawRoute = createRoute({
  method: 'post',
  path: '/accounts/{id}/withdraw',
  tags: ['Accounts'],
  summary: 'Withdraw money',
  description: `Takes money out of the account. Amount is in **paise**.

**Rules**
- You cannot take out more than the balance.
- A **savings** account must keep at least **₹500** (50000 paise) after the withdrawal.

**How to test**
1. \`id\` = \`ACC-1001\`, pick **✅ ₹500 (valid)**, Execute. Expect **200**. \`balance\` goes down.
2. \`id\` = \`ACC-1002\` (current, ₹5,000). Send \`{"amount": 600000}\`. Expect **422 Insufficient funds**.
3. \`id\` = \`ACC-1001\` (savings). Withdraw everything except ₹100. Expect **422** because of the ₹500 minimum.`,
  request: {
    params: idParams,
    body: {
      required: true,
      content: {
        'application/json': {
          schema: MoneyRequestSchema,
          examples: {
            ...amountExamples,
            tooMuch: { summary: '❌ More than balance → 422', value: { amount: 9000000 } },
          },
        },
      },
    },
  },
  responses: {
    200: {
      content: { 'application/json': { schema: MoneyResponseSchema } },
      description: 'Money withdrawn',
    },
    400: validationError('Amount is invalid', 'amount', 'Amount must be greater than 0'),
    404: accountNotFound,
    409: accountInactive,
    422: businessError(
      'Not enough money',
      'Insufficient funds',
      'Balance is ₹5,000.00, cannot take out ₹6,000.00.'
    ),
  },
})

const listTransactionsRoute = createRoute({
  method: 'get',
  path: '/accounts/{id}/transactions',
  tags: ['Accounts'],
  summary: 'Account statement',
  description: `Lists the account's transactions, newest first.

**How to test**
1. \`id\` = \`ACC-1001\`, Execute. Expect **200** and the list of transactions.
2. Do a deposit, then call this again. The new deposit is at the top.
3. Set \`type\` = \`deposit\` to see only deposits. Set \`limit\` = \`1\` to see only the newest one.
4. Set \`limit\` = \`0\`. Expect **400**.`,
  request: { params: idParams, query: TransactionListQuerySchema },
  responses: {
    200: {
      content: { 'application/json': { schema: TransactionListSchema } },
      description: 'Transactions for this account',
    },
    400: validationError('Bad id, type or limit', 'limit', 'limit must be at least 1'),
    404: accountNotFound,
  },
})

/* ----------------------------- Handlers ----------------------------- */

export function registerAccountRoutes(app: OpenAPIHono) {
  app.openapi(createAccountRoute, (c) => {
    const body = c.req.valid('json')
    const account = openAccount(body.holderName, body.type, body.initialDeposit ?? 0)
    return c.json(toAccountResponse(account), 201)
  })

  app.openapi(listAccountsRoute, (c) => {
    const { status } = c.req.valid('query')
    const list = status ? accounts.filter((account) => account.status === status) : accounts
    return c.json(list.map(toAccountResponse), 200)
  })

  app.openapi(getAccountRoute, (c) => {
    const { id } = c.req.valid('param')
    const account = findAccount(id)
    if (!account) {
      return c.json(notFound(id), 404)
    }
    return c.json(toAccountResponse(account), 200)
  })

  app.openapi(updateAccountRoute, (c) => {
    const { id } = c.req.valid('param')
    const account = findAccount(id)
    if (!account) {
      return c.json(notFound(id), 404)
    }
    if (account.status === 'closed') {
      return c.json({ error: 'Account not active', message: `Account ${id} is closed.` }, 409)
    }
    const body = c.req.valid('json')
    if (body.holderName !== undefined) {
      account.holderName = body.holderName
    }
    if (body.status !== undefined) {
      account.status = body.status
    }
    return c.json(toAccountResponse(account), 200)
  })

  app.openapi(closeAccountRoute, (c) => {
    const { id } = c.req.valid('param')
    const account = findAccount(id)
    if (!account) {
      return c.json(notFound(id), 404)
    }
    if (account.status === 'closed') {
      return c.json({ error: 'Already closed', message: `Account ${id} is already closed.` }, 409)
    }
    if (account.balance !== 0) {
      return c.json(
        {
          error: 'Balance not zero',
          message: `Account ${id} still has ${formatPaise(account.balance)}. Withdraw or transfer it before closing.`,
        },
        409
      )
    }
    account.status = 'closed'
    return c.body(null, 204)
  })

  app.openapi(depositRoute, (c) => {
    const { id } = c.req.valid('param')
    const { amount } = c.req.valid('json')
    const account = findAccount(id)
    if (!account) {
      return c.json(notFound(id), 404)
    }
    const inactive = inactiveReason(account)
    if (inactive) {
      return c.json({ error: 'Account not active', message: inactive }, 409)
    }
    account.balance += amount
    const transaction = recordTransaction(account, 'deposit', amount)
    return c.json({ account: toAccountResponse(account), transaction }, 200)
  })

  app.openapi(withdrawRoute, (c) => {
    const { id } = c.req.valid('param')
    const { amount } = c.req.valid('json')
    const account = findAccount(id)
    if (!account) {
      return c.json(notFound(id), 404)
    }
    const inactive = inactiveReason(account)
    if (inactive) {
      return c.json({ error: 'Account not active', message: inactive }, 409)
    }
    const insufficient = insufficientFundsReason(account, amount)
    if (insufficient) {
      return c.json({ error: 'Insufficient funds', message: insufficient }, 422)
    }
    account.balance -= amount
    const transaction = recordTransaction(account, 'withdraw', amount)
    return c.json({ account: toAccountResponse(account), transaction }, 200)
  })

  app.openapi(listTransactionsRoute, (c) => {
    const { id } = c.req.valid('param')
    const { type, limit } = c.req.valid('query')
    if (!findAccount(id)) {
      return c.json(notFound(id), 404)
    }
    const list = transactions
      .filter((t) => t.accountId === id && (!type || t.type === type))
      .reverse()
      .slice(0, limit)
    return c.json({ accountId: id, count: list.length, transactions: list }, 200)
  })
}
