import { z } from '@hono/zod-openapi'
import { MAX_AMOUNT } from './store'

/** Validation errors from OpenAPIHono defaultHook */
export const ValidationErrorResponseSchema = z
  .object({
    error: z.literal('Validation failed'),
    details: z.array(
      z.object({
        field: z.string().openapi({ example: 'title' }),
        message: z.string().openapi({ example: 'String must contain at least 1 character(s)' }),
      })
    ),
  })
  .openapi('ValidationErrorResponse')

export const TodoSchema = z
  .object({
    id: z.number().int().positive().openapi({ example: 1 }),
    title: z.string().min(1).openapi({ example: 'Learn API testing' }),
    completed: z.boolean().openapi({ example: false }),
  })
  .openapi('Todo')

export const CreateTodoSchema = z
  .object({
    title: z.string().min(1).openapi({ example: 'Practice POST requests' }),
    completed: z.boolean().optional().openapi({ example: false }),
  })
  .openapi('CreateTodo')

export const TodoListSchema = z.array(TodoSchema).openapi('TodoList')

export const TodoIdParamSchema = z.coerce
  .number()
  .int()
  .positive()
  .openapi({
    param: { name: 'id', in: 'path' },
    example: 1,
  })

export const NotFoundSchema = z
  .object({
    error: z.literal('Not Found'),
    message: z.string().openapi({ example: 'Todo not found' }),
  })
  .openapi('NotFound')

/* ----------------------------- Banking ----------------------------- */

/** Business rule errors (404, 409, 422) */
export const ErrorSchema = z
  .object({
    error: z.string().openapi({ example: 'Insufficient funds' }),
    message: z.string().openapi({ example: 'Balance is ₹500.00, cannot take out ₹1,000.00.' }),
  })
  .openapi('Error')

export const AccountIdParamSchema = z
  .string()
  .regex(/^ACC-\d+$/, 'Account id must look like ACC-1001')
  .openapi({
    param: { name: 'id', in: 'path' },
    example: 'ACC-1001',
    description: 'Account id, for example ACC-1001',
  })

export const AmountSchema = z
  .number({
    required_error: 'Amount is required',
    invalid_type_error: 'Amount must be a number',
  })
  .int('Amount must be a whole number of paise (no decimals)')
  .positive('Amount must be greater than 0')
  .max(MAX_AMOUNT, `Amount cannot be more than ${MAX_AMOUNT} paise (₹1,00,000)`)
  .openapi({ example: 50000, description: 'Amount in paise. 50000 paise = ₹500' })

export const AccountSchema = z
  .object({
    id: z.string().openapi({ example: 'ACC-1001' }),
    holderName: z.string().openapi({ example: 'Asha Verma' }),
    type: z.enum(['savings', 'current']).openapi({ example: 'savings' }),
    balance: z.number().int().openapi({ example: 2500000, description: 'Balance in paise' }),
    balanceFormatted: z.string().openapi({ example: '₹25,000.00' }),
    status: z.enum(['active', 'frozen', 'closed']).openapi({ example: 'active' }),
    createdAt: z.string().openapi({ example: '2026-12-07T10:00:00.000Z' }),
  })
  .openapi('Account')

export const AccountListSchema = z.array(AccountSchema).openapi('AccountList')

export const CreateAccountSchema = z
  .object({
    holderName: z
      .string({ required_error: 'holderName is required' })
      .trim()
      .min(2, 'holderName must have at least 2 characters')
      .max(50, 'holderName can have at most 50 characters')
      .openapi({ example: 'Priya Sharma' }),
    type: z
      .enum(['savings', 'current'], {
        errorMap: () => ({ message: "type must be 'savings' or 'current'" }),
      })
      .openapi({ example: 'savings' }),
    initialDeposit: z
      .number({ invalid_type_error: 'initialDeposit must be a number' })
      .int('initialDeposit must be a whole number of paise')
      .min(0, 'initialDeposit cannot be negative')
      .max(MAX_AMOUNT, `initialDeposit cannot be more than ${MAX_AMOUNT} paise (₹1,00,000)`)
      .optional()
      .openapi({ example: 100000, description: 'Optional, in paise. Defaults to 0' }),
  })
  .openapi('CreateAccount')

export const UpdateAccountSchema = z
  .object({
    holderName: z
      .string()
      .trim()
      .min(2, 'holderName must have at least 2 characters')
      .max(50, 'holderName can have at most 50 characters')
      .optional()
      .openapi({ example: 'Asha V. Verma' }),
    status: z
      .enum(['active', 'frozen'], {
        errorMap: () => ({ message: "status must be 'active' or 'frozen'" }),
      })
      .optional()
      .openapi({ example: 'frozen' }),
  })
  .refine((body) => body.holderName !== undefined || body.status !== undefined, {
    message: 'Send at least one field: holderName or status',
  })
  .openapi('UpdateAccount')

export const AccountListQuerySchema = z.object({
  status: z
    .enum(['active', 'frozen', 'closed'], {
      errorMap: () => ({ message: "status must be 'active', 'frozen' or 'closed'" }),
    })
    .optional()
    .openapi({ param: { name: 'status', in: 'query' }, example: 'active' }),
})

export const MoneyRequestSchema = z.object({ amount: AmountSchema }).openapi('MoneyRequest')

export const TransactionSchema = z
  .object({
    id: z.string().openapi({ example: 'TXN-3' }),
    accountId: z.string().openapi({ example: 'ACC-1001' }),
    type: z
      .enum(['deposit', 'withdraw', 'transfer_in', 'transfer_out'])
      .openapi({ example: 'deposit' }),
    amount: z.number().int().openapi({ example: 50000 }),
    balanceAfter: z.number().int().openapi({ example: 2550000 }),
    relatedAccountId: z.string().nullable().openapi({ example: null }),
    transferId: z.string().nullable().openapi({ example: null }),
    createdAt: z.string().openapi({ example: '2026-12-07T10:05:00.000Z' }),
  })
  .openapi('Transaction')

export const MoneyResponseSchema = z
  .object({
    account: AccountSchema,
    transaction: TransactionSchema,
  })
  .openapi('MoneyResponse')

export const TransactionListQuerySchema = z.object({
  type: z
    .enum(['deposit', 'withdraw', 'transfer_in', 'transfer_out'], {
      errorMap: () => ({
        message: "type must be 'deposit', 'withdraw', 'transfer_in' or 'transfer_out'",
      }),
    })
    .optional()
    .openapi({ param: { name: 'type', in: 'query' }, example: 'deposit' }),
  limit: z.coerce
    .number()
    .int('limit must be a whole number')
    .min(1, 'limit must be at least 1')
    .max(100, 'limit can be at most 100')
    .default(20)
    .openapi({ param: { name: 'limit', in: 'query' }, example: 20 }),
})

export const TransactionListSchema = z
  .object({
    accountId: z.string().openapi({ example: 'ACC-1001' }),
    count: z.number().int().openapi({ example: 1 }),
    transactions: z.array(TransactionSchema),
  })
  .openapi('TransactionList')

export const TransferRequestSchema = z
  .object({
    fromAccountId: z
      .string({ required_error: 'fromAccountId is required' })
      .regex(/^ACC-\d+$/, 'fromAccountId must look like ACC-1001')
      .openapi({ example: 'ACC-1001' }),
    toAccountId: z
      .string({ required_error: 'toAccountId is required' })
      .regex(/^ACC-\d+$/, 'toAccountId must look like ACC-1002')
      .openapi({ example: 'ACC-1002' }),
    amount: AmountSchema,
  })
  .refine((body) => body.fromAccountId !== body.toAccountId, {
    message: 'fromAccountId and toAccountId must be different',
    path: ['toAccountId'],
  })
  .openapi('TransferRequest')

export const TransferResponseSchema = z
  .object({
    transferId: z.string().openapi({ example: 'TRF-1' }),
    fromAccountId: z.string().openapi({ example: 'ACC-1001' }),
    toAccountId: z.string().openapi({ example: 'ACC-1002' }),
    amount: z.number().int().openapi({ example: 100000 }),
    amountFormatted: z.string().openapi({ example: '₹1,000.00' }),
    fromBalanceAfter: z.number().int().openapi({ example: 2400000 }),
    toBalanceAfter: z.number().int().openapi({ example: 600000 }),
    createdAt: z.string().openapi({ example: '2026-12-07T10:10:00.000Z' }),
  })
  .openapi('TransferResponse')
