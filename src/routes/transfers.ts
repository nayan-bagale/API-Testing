import { createRoute, type OpenAPIHono } from '@hono/zod-openapi'
import { TransferRequestSchema, TransferResponseSchema } from '../schemas'
import {
  findAccount,
  formatPaise,
  inactiveReason,
  insufficientFundsReason,
  newTransferId,
  recordTransaction,
} from '../store'
import { accountInactive, accountNotFound, businessError, validationError } from './responses'

const transferRoute = createRoute({
  method: 'post',
  path: '/transfers',
  tags: ['Transfers'],
  summary: 'Transfer money between accounts',
  description: `Moves money from one account to another. Both accounts get a new transaction in their statement.

**How to test**
1. Pick **✅ ₹1,000 from ACC-1001 to ACC-1002**, Execute. Expect **201 Created**.
2. Check both balances with \`GET /accounts/{id}\`. One went down, one went up by the same amount.
3. Try every **❌** example and match the status code written next to it.`,
  request: {
    body: {
      required: true,
      content: {
        'application/json': {
          schema: TransferRequestSchema,
          examples: {
            valid: {
              summary: '✅ ₹1,000 from ACC-1001 to ACC-1002',
              value: { fromAccountId: 'ACC-1001', toAccountId: 'ACC-1002', amount: 100000 },
            },
            sameAccount: {
              summary: '❌ Same account on both sides → 400',
              value: { fromAccountId: 'ACC-1001', toAccountId: 'ACC-1001', amount: 100000 },
            },
            negative: {
              summary: '❌ Negative amount → 400',
              value: { fromAccountId: 'ACC-1001', toAccountId: 'ACC-1002', amount: -100 },
            },
            missingTo: {
              summary: '❌ Missing toAccountId → 400',
              value: { fromAccountId: 'ACC-1001', amount: 100000 },
            },
            unknown: {
              summary: '❌ Account does not exist → 404',
              value: { fromAccountId: 'ACC-1001', toAccountId: 'ACC-9999', amount: 100000 },
            },
            tooMuch: {
              summary: '❌ More than balance → 422',
              value: { fromAccountId: 'ACC-1002', toAccountId: 'ACC-1001', amount: 9000000 },
            },
          },
        },
      },
    },
  },
  responses: {
    201: {
      content: { 'application/json': { schema: TransferResponseSchema } },
      description: 'Transfer done',
    },
    400: validationError(
      'A field is missing or invalid',
      'toAccountId',
      'fromAccountId and toAccountId must be different'
    ),
    404: accountNotFound,
    409: accountInactive,
    422: businessError(
      'Not enough money in the sender account',
      'Insufficient funds',
      'Balance is ₹5,000.00, cannot take out ₹90,000.00.'
    ),
  },
})

export function registerTransferRoutes(app: OpenAPIHono) {
  app.openapi(transferRoute, (c) => {
    const { fromAccountId, toAccountId, amount } = c.req.valid('json')

    const from = findAccount(fromAccountId)
    if (!from) {
      return c.json({ error: 'Not Found', message: `Account ${fromAccountId} does not exist` }, 404)
    }
    const to = findAccount(toAccountId)
    if (!to) {
      return c.json({ error: 'Not Found', message: `Account ${toAccountId} does not exist` }, 404)
    }

    const inactive = inactiveReason(from) ?? inactiveReason(to)
    if (inactive) {
      return c.json({ error: 'Account not active', message: inactive }, 409)
    }

    const insufficient = insufficientFundsReason(from, amount)
    if (insufficient) {
      return c.json({ error: 'Insufficient funds', message: insufficient }, 422)
    }

    const transferId = newTransferId()
    from.balance -= amount
    to.balance += amount
    const out = recordTransaction(from, 'transfer_out', amount, { accountId: to.id, transferId })
    recordTransaction(to, 'transfer_in', amount, { accountId: from.id, transferId })

    return c.json(
      {
        transferId,
        fromAccountId: from.id,
        toAccountId: to.id,
        amount,
        amountFormatted: formatPaise(amount),
        fromBalanceAfter: from.balance,
        toBalanceAfter: to.balance,
        createdAt: out.createdAt,
      },
      201
    )
  })
}
