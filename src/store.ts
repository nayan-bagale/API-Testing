/**
 * In-memory banking data. Everything resets when the Worker restarts.
 * All money values are integers in paise (100 paise = ₹1).
 */

export type AccountType = 'savings' | 'current'
export type AccountStatus = 'active' | 'frozen' | 'closed'
export type TransactionType = 'deposit' | 'withdraw' | 'transfer_in' | 'transfer_out'

export interface Account {
  id: string
  holderName: string
  type: AccountType
  balance: number
  status: AccountStatus
  createdAt: string
}

export interface Transaction {
  id: string
  accountId: string
  type: TransactionType
  amount: number
  balanceAfter: number
  relatedAccountId: string | null
  transferId: string | null
  createdAt: string
}

/** Largest amount allowed in one deposit, withdrawal or transfer: ₹1,00,000 */
export const MAX_AMOUNT = 10_000_000

/** Savings accounts must keep at least ₹500 after a withdrawal or transfer */
export const SAVINGS_MIN_BALANCE = 50_000

export const accounts: Account[] = []
export const transactions: Transaction[] = []

let nextAccountNumber = 1001
let nextTransactionNumber = 1
let nextTransferNumber = 1

const rupeeFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
})

export function formatPaise(paise: number): string {
  return rupeeFormatter.format(paise / 100)
}

export function toAccountResponse(account: Account) {
  return { ...account, balanceFormatted: formatPaise(account.balance) }
}

export function findAccount(id: string): Account | undefined {
  return accounts.find((account) => account.id === id)
}

export function newTransferId(): string {
  return `TRF-${nextTransferNumber++}`
}

export function recordTransaction(
  account: Account,
  type: TransactionType,
  amount: number,
  related: { accountId: string; transferId: string } | null = null
): Transaction {
  const transaction: Transaction = {
    id: `TXN-${nextTransactionNumber++}`,
    accountId: account.id,
    type,
    amount,
    balanceAfter: account.balance,
    relatedAccountId: related?.accountId ?? null,
    transferId: related?.transferId ?? null,
    createdAt: new Date().toISOString(),
  }
  transactions.push(transaction)
  return transaction
}

export function openAccount(holderName: string, type: AccountType, initialDeposit: number): Account {
  const account: Account = {
    id: `ACC-${nextAccountNumber++}`,
    holderName,
    type,
    balance: initialDeposit,
    status: 'active',
    createdAt: new Date().toISOString(),
  }
  accounts.push(account)
  if (initialDeposit > 0) {
    recordTransaction(account, 'deposit', initialDeposit)
  }
  return account
}

/** Returns a reason when money cannot move in or out of this account, otherwise null. */
export function inactiveReason(account: Account): string | null {
  if (account.status === 'frozen') {
    return `Account ${account.id} is frozen. Unfreeze it with PATCH /accounts/${account.id} first.`
  }
  if (account.status === 'closed') {
    return `Account ${account.id} is closed.`
  }
  return null
}

/** Returns a reason when this account cannot pay out the amount, otherwise null. */
export function insufficientFundsReason(account: Account, amount: number): string | null {
  if (amount > account.balance) {
    return `Balance is ${formatPaise(account.balance)}, cannot take out ${formatPaise(amount)}.`
  }
  if (account.type === 'savings' && account.balance - amount < SAVINGS_MIN_BALANCE) {
    return `Savings accounts must keep at least ${formatPaise(SAVINGS_MIN_BALANCE)}. Balance after this would be ${formatPaise(account.balance - amount)}.`
  }
  return null
}

// Sample data so beginners can start with GET requests right away.
// Workers report time 0 at startup, so sample records get a fixed date instead.
const SEED_DATE = '2026-01-01T09:00:00.000Z'
for (const [name, type, balance] of [
  ['Asha Verma', 'savings', 2_500_000],
  ['Rahul Mehta', 'current', 500_000],
] as const) {
  const account = openAccount(name, type, balance)
  account.createdAt = SEED_DATE
}
for (const transaction of transactions) {
  transaction.createdAt = SEED_DATE
}
