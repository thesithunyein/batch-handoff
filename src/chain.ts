import {
  StrKey,
  Networks,
  rpc,
  TransactionBuilder,
  Keypair,
} from '@stellar/stellar-sdk'
import { Client, networks } from '../bindings/batch/src/index.ts'
import wallet from '../docs/proof/delegation-deployment.json' with { type: 'json' }
import pins from '../stellar-toolchain.json' with { type: 'json' }

import deployment from '../docs/proof/payout-deployment.json' with { type: 'json' }
export const fresh: {
  owner: string
  bookkeeper: string
  issuer: string
  recipients: string[]
  account: string
  batch: string
  rule: number
} | null = JSON.parse(process.env.BATCH_PUBLIC || 'null')
export const owner = fresh?.owner ?? wallet.owner
export const bookkeeper = fresh?.bookkeeper ?? wallet.bookkeeper
export const contract = fresh?.batch ?? networks.testnet.contractId
export const operator = fresh?.account ?? deployment.account
export const rule = fresh?.rule ?? deployment.rule
export const currency = fresh ? 'DEMO' : 'USDC'
const assetLabel = fresh ? 'Test USD' : currency
export const networkPassphrase = Networks.TESTNET
const issuer =
  fresh?.issuer ?? 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5'
const options = {
  contractId: contract,
  networkPassphrase,
  rpcUrl: pins.rpc,
  publicKey: owner,
  fee: 10000,
}
const client = new Client(options)
export const server = new rpc.Server(pins.rpc)
export type Payment = { address: string; amount: string }
export type Action =
  | { type: 'cancel'; id: string }
  | { type: 'fund'; id: string; expiry: number; rows: Payment[] }
export type Report = { errors: string[]; balance: string | null }
export const wait = (ms: number) =>
  new Promise((resolve) => setTimeout(resolve, ms))

export function units(value: string) {
  if (!/^\d{1,12}(\.\d{1,7})?$/.test(value)) return 0n
  const [whole, part = ''] = value.split('.')
  const n = BigInt(whole + part.padEnd(7, '0'))
  return n <= 9223372036854775807n ? n : 0n
}

type Line = {
  asset_code: string
  asset_issuer: string
  is_authorized: boolean
  balance: string
  limit: string
  buying_liabilities: string
}
async function line(address: string): Promise<Line | undefined> {
  const url = 'https://horizon-testnet.stellar.org/accounts/' + address
  for (let i = 0; i < 3; i++) {
    try {
      const res = await fetch(url, {
        cache: 'no-store',
        signal: AbortSignal.timeout(10000),
      })
      if (res.status === 404)
        throw Error('Account does not exist on Stellar Testnet.')
      if (res.ok) {
        const data: { balances: Line[] } = await res.json()
        return data.balances.find(
          (b) => b.asset_code === currency && b.asset_issuer === issuer,
        )
      }
    } catch (e) {
      if (e instanceof Error && e.message.startsWith('Account does')) throw e
    }
    await wait(400)
  }
  throw Error('Could not check this account. Retry validation.')
}

export async function validate(rows: Payment[]): Promise<Report> {
  if (!Array.isArray(rows) || !rows.length || rows.length > 5)
    throw Error('Include 1 to 5 recipients.')
  if (
    rows.some(
      (r) => typeof r?.address !== 'string' || typeof r.amount !== 'string',
    )
  )
    throw Error('Invalid recipient fields.')
  const amounts = new Map<string, bigint>()
  for (const r of rows)
    amounts.set(r.address, (amounts.get(r.address) ?? 0n) + units(r.amount))
  const [balance, errors] = await Promise.all([
    line(owner)
      .then((l) => (l?.is_authorized ? l.balance : null))
      .catch(() => null),
    Promise.all(
      rows.map(async ({ address, amount }, index) => {
        const label = 'Recipient ' + (index + 1)
        if (!StrKey.isValidEd25519PublicKey(address))
          return label + ' needs a valid Stellar G-address.'
        if (!units(amount))
          return label + ' needs a positive amount with up to 7 decimals.'
        try {
          const l = await line(address)
          if (!l)
            return (
              label +
              ' cannot receive ' +
              assetLabel +
              '. Ask them to add a ' +
              assetLabel +
              ' trustline.'
            )
          if (!l.is_authorized)
            return label + ' has an unauthorized ' + assetLabel + ' trustline.'
          if (
            units(l.limit) - units(l.balance) - units(l.buying_liabilities) <
            amounts.get(address)!
          )
            return label + ' needs a higher ' + assetLabel + ' trustline limit.'
          return ''
        } catch (e) {
          return label + ' · ' + (e as Error).message
        }
      }),
    ),
  ])
  return { errors, balance }
}

export async function getBatch(id: string) {
  const result = await client.get_batch({ batch_id: BigInt(id) })
  const b = result.result.unwrap()
  return {
    status: b.status.tag,
    total: b.total.toString(),
    expiry: Number(b.expires_at),
    rows: b.recipients.map(([address, n]) => ({ address, amount: exact(n) })),
  }
}
export function exact(n: bigint) {
  return String(n / 10000000n) + '.' + String(n % 10000000n).padStart(7, '0')
}

export async function send(
  action: Action,
  sign: (xdr: string) => Promise<string>,
) {
  if (!/^\d{1,20}$/.test(action.id) || BigInt(action.id) >= 2n ** 64n)
    throw Error('Invalid batch ID.')
  const batch_id = BigInt(action.id)
  if (action.type !== 'fund' && action.type !== 'cancel')
    throw Error('Unsupported operation.')
  if (action.type === 'fund') {
    if (
      !Number.isSafeInteger(action.expiry) ||
      action.expiry <= Date.now() / 1000
    )
      throw Error('Choose a future expiry.')
    const report = await validate(action.rows)
    const error = report.errors.find(Boolean)
    if (error) throw Error(error)
    if (
      !report.balance ||
      units(report.balance) <
        action.rows.reduce((s, r) => s + units(r.amount), 0n)
    )
      throw Error('Check the owner’s available balance.')
  }
  const assembled =
    action.type === 'cancel'
      ? await client.cancel({ batch_id })
      : await client.approve_and_fund({
          batch_id,
          expires_at: BigInt(action.expiry),
          recipients: action.rows.map((r) => [r.address, units(r.amount)]),
        })
  if (assembled.simulation && 'error' in assembled.simulation)
    throw Error(assembled.simulation.error)
  if (!assembled.built) throw Error('Simulation failed.')
  const expected = assembled.built.hash()
  const tx = TransactionBuilder.fromXDR(
    await sign(assembled.toXdr()),
    networkPassphrase,
  )
  if (
    !tx.hash().every((x, i) => x === expected[i]) ||
    !tx.signatures.some((s) =>
      Keypair.fromPublicKey(owner).verify(tx.hash(), s.signature),
    )
  )
    throw Error(
      'The signature does not match the owner and reviewed transaction.',
    )
  const result = await server.sendTransaction(tx)
  if (!['PENDING', 'DUPLICATE'].includes(result.status))
    throw Error('Submission rejected: ' + result.status)
  return result.hash
}

export async function confirmed(hash: string) {
  if (!/^[a-f0-9]{64}$/.test(hash)) throw Error('Invalid hash.')
  return (await server.getTransaction(hash)).status
}
