import {
  Address,
  nativeToScVal,
  scValToNative,
  xdr,
} from '@stellar/stellar-sdk/base'
import { batch } from '../day3.json'
import { owner, bookkeeper } from '../day2.json'
import { rpc } from '../stellar-toolchain.json'

export const contract = batch
export const explorer = 'https://stellar.expert/explorer/testnet/'
export const sample = '14790385164248516495'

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
      'No live batch found on the published USDC contract. Check the ID or try the example.',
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
    'https://horizon-testnet.stellar.org/accounts/' +
      account +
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
