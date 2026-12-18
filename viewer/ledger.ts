import {
  Address,
  nativeToScVal,
  scValToNative,
  xdr,
} from '@stellar/stellar-sdk/base'
import { batch } from '../docs/proof/payout-deployment.json'
import { owner, bookkeeper } from '../docs/proof/delegation-deployment.json'
import { rpc } from '../stellar-toolchain.json'

export const contract = batch
export const explorer = 'https://stellar.expert/explorer/testnet/'
const horizonAccounts = 'https://horizon-testnet.stellar.org/accounts/'
const usdcIssuer = 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5'

async function query<T>(
  method: 'getLedgerEntries' | 'getLatestLedger',
  params: object,
): Promise<T> {
  const response = await fetch(rpc, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    signal: AbortSignal.timeout(15000),
  })
  if (!response.ok)
    throw Error('Stellar RPC is unavailable. Try again shortly.')
  const reply = await response.json()
  if (reply.error || !reply.result)
    throw Error('Stellar RPC could not read the ledger. Please retry.')
  return reply.result
}

// Frozen BatchPayout uses a persistent u64 key. No transaction or signer is needed.
export async function receipt(id: string) {
  const key = xdr.LedgerKey.contractData(
    new xdr.LedgerKeyContractData({
      contract: Address.fromString(contract).toScAddress(),
      key: nativeToScVal(BigInt(id), { type: 'u64' }),
      durability: xdr.ContractDataDurability.persistent,
    }),
  ).toXdr('base64')
  const result = await query<{
    entries?: { xdr: string; key: string }[]
    latestLedger: number
  }>('getLedgerEntries', { keys: [key] })
  const entry = result.entries?.find((e) => e.key === key)
  if (!entry)
    throw Error(
      'No live batch found on the published USDC contract. Check the payout ID.',
    )
  const data = xdr.LedgerEntryData.fromXdr(entry.xdr, 'base64')
  if (data.type !== 'contractData') throw Error('Unexpected ledger entry.')
  const record = scValToNative(data.value.val) as {
    recipients: [string, bigint][]
    total: bigint
    status: [string]
    expires_at: bigint
  }
  if (
    record.recipients.reduce((sum, [, amount]) => sum + amount, 0n) !==
    record.total
  )
    throw Error('Recipient amounts differ from the stored total.')
  let status = record.status[0]
  // The contract derives Expired at read time, leaving Pending in storage.
  if (status === 'Pending') {
    const { closeTime } = await query<{ closeTime: string }>(
      'getLatestLedger',
      {},
    )
    if (BigInt(closeTime) >= record.expires_at) status = 'Expired'
  }
  return {
    id,
    ledger: result.latestLedger,
    status,
    total: record.total,
    rows: record.recipients,
    expiry: Number(record.expires_at) * 1000,
  }
}

type WalletBalance = bigint | 'No USDC trustline' | 'Wallet not found' | 'Unavailable'

async function walletBalance(address: string): Promise<WalletBalance> {
  try {
    const response = await fetch(horizonAccounts + encodeURIComponent(address), {
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    })
    if (response.status === 404) return 'Wallet not found'
    if (!response.ok) return 'Unavailable'
    const account: {
      account_id: string
      balances: { asset_code?: string; asset_issuer?: string; balance: string }[]
    } = await response.json()
    if (account.account_id !== address || !Array.isArray(account.balances)) return 'Unavailable'
    const line = account.balances.find(balance => balance.asset_code === 'USDC' && balance.asset_issuer === usdcIssuer)
    if (!line) return 'No USDC trustline'
    if (typeof line.balance !== 'string' || !/^\d+\.\d{7}$/.test(line.balance)) return 'Unavailable'
    return BigInt(line.balance.replace('.', ''))
  } catch {
    return 'Unavailable'
  }
}

export async function walletBalances(addresses: string[]) {
  const entries = await Promise.all([...new Set(addresses)].map(async (address) => (
    [address, await walletBalance(address)] as const
  )))
  return new Map(entries)
}

type Invocation = {
  type: string
  parameters?: { value: string }[]
  transaction_hash: string
  transaction_successful: boolean
}
const labels = {
  approve_and_fund: 'Funding',
  execute: 'Execution',
  cancel: 'Refund',
}
export type Tx = { label: string; hash: string; success: boolean }
async function operations(account: string, id: string): Promise<Tx[]> {
  const res = await fetch(
    horizonAccounts + account +
      '/operations?order=desc&limit=200&include_failed=true',
    { signal: AbortSignal.timeout(12000) },
  )
  if (!res.ok) throw Error('History unavailable')
  const ops: Invocation[] = (await res.json())._embedded.records
  const links: Tx[] = []
  for (const op of ops) {
    if (
      op.type !== 'invoke_host_function' ||
      !op.parameters ||
      op.parameters.length < 3
    )
      continue
    const [target, method, ref] = op.parameters
      .slice(0, 3)
      .map((p) => scValToNative(xdr.ScVal.fromXdr(p.value, 'base64')))
    if (
      target !== contract ||
      ref !== BigInt(id) ||
      !Object.hasOwn(labels, method) ||
      !/^[a-f0-9]{64}$/.test(op.transaction_hash)
    )
      continue
    links.push({
      label: labels[method as keyof typeof labels],
      hash: op.transaction_hash,
      success: op.transaction_successful,
    })
  }
  return links
}

export async function history(id: string) {
  const results = await Promise.allSettled([
    operations(owner, id),
    operations(bookkeeper, id),
  ])
  const links = results.flatMap((r) =>
    r.status === 'fulfilled' ? r.value : [],
  )
  return {
    links: Array.from(new Map(links.map((t) => [t.hash, t])).values()),
    partial: results.some((r) => r.status === 'rejected'),
  }
}

export async function executionTime(hash: string): Promise<string | null> {
  try {
    const response = await fetch('https://horizon-testnet.stellar.org/transactions/' + hash, {
      signal: AbortSignal.timeout(10000),
    })
    if (!response.ok) return null
    const transaction = await response.json()
    if (transaction.hash !== hash || transaction.successful !== true ||
        typeof transaction.created_at !== 'string' || !Number.isFinite(Date.parse(transaction.created_at))) return null
    return transaction.created_at
  } catch {
    return null
  }
}
