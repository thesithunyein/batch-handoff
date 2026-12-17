import {
  Address,
  Contract,
  Keypair,
  Operation,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  type xdr,
} from '@stellar/stellar-sdk'
import { delegatedEntries } from '../scripts/delegation.mjs'
import {
  bookkeeper,
  contract,
  networkPassphrase,
  operator,
  rule,
  server,
} from './chain.ts'

// Build only execute(id). Neither the browser nor a CSV can provide an invocation tree.
export async function prepare(id: string, key?: Keypair) {
  if (
    typeof id !== 'string' ||
    !/^\d{1,20}$/.test(id) ||
    BigInt(id) >= 2n ** 64n
  )
    throw Error('Enter a valid batch ID.')
  const source = await server.getAccount(bookkeeper)
  const operation = new Contract(contract).call(
    'execute',
    nativeToScVal(BigInt(id), { type: 'u64' }),
  )
  const create = (op: xdr.Operation) =>
    new TransactionBuilder(source, { networkPassphrase, fee: '10000' })
      .addOperation(op)
      .setTimeout(120)
      .build()
  const recording = create(operation)
  const sim = await server.simulateTransaction(recording, undefined, 'record')
  if (rpc.Api.isSimulationError(sim)) {
    if (/Error\(Contract, #1\)/.test(sim.error))
      return { rejection: sim.error, ledger: sim.latestLedger } as const
    throw Error(sim.error)
  }
  if (!sim.result || sim.result.auth?.length !== 1)
    throw Error('Expected one account authorization.')
  const [entry] = sim.result.auth
  const op = recording.operations[0]
  const root = entry.rootInvocation
  const cred =
    'addressV2' in entry.credentials
      ? entry.credentials.addressV2
      : 'address' in entry.credentials
        ? entry.credentials.address
        : null
  if (
    op.type !== 'invokeHostFunction' ||
    op.func.type !== 'hostFunctionTypeInvokeContract' ||
    !cred ||
    Address.fromScAddress(cred.address).toString() !== operator ||
    root.subInvocations.length ||
    !('contractFn' in root.function) ||
    !root.function.contractFn.equals(op.func.value)
  )
    throw Error('Unexpected execution authorization.')
  const signer = key ?? Keypair.fromPublicKey(bookkeeper)
  if (signer.publicKey() !== bookkeeper) throw Error('Bookkeeper mismatch.')
  const auth = await delegatedEntries(
    signer,
    operator,
    rule,
    entry,
    sim.latestLedger + 100,
    key ??
      (async (preimage: xdr.HashIdPreimage) => {
        const wallet = await import('@stellar/varial-sdk')
        const result = await wallet.signAuthEntry(preimage.toXdr('base64'), {
          address: bookkeeper,
          networkPassphrase,
        })
        if (
          result.error ||
          !result.signedAuthEntry ||
          result.signerAddress !== bookkeeper
        )
          throw Error('Wallet did not sign delegated authorization.')
        return Uint8Array.from(atob(result.signedAuthEntry), (c) =>
          c.charCodeAt(0),
        )
      }),
  )
  // Recording consumed the builder's local sequence. Load a new source before signing.
  const tx = new TransactionBuilder(await server.getAccount(bookkeeper), {
    networkPassphrase,
    fee: '10000',
  })
    .addOperation(Operation.invokeHostFunction({ func: op.func, auth }))
    .setTimeout(120)
    .build()
  const enforced = await server.simulateTransaction(tx, undefined, 'enforce')
  if (rpc.Api.isSimulationError(enforced)) throw Error(enforced.error)
  const built = rpc.assembleTransaction(tx, enforced).build()
  let signed = built
  if (key) built.sign(key)
  else {
    const wallet = await import('@stellar/varial-sdk')
    const result = await wallet.signTransaction(built.toXDR(), {
      address: bookkeeper,
      networkPassphrase,
    })
    if (result.error || !result.signedTxXdr)
      throw Error('Wallet did not sign execution.')
    const returned = TransactionBuilder.fromXDR(
      result.signedTxXdr,
      networkPassphrase,
    )
    if (
      'innerTransaction' in returned ||
      !returned.hash().every((v, i) => v === built.hash()[i]) ||
      !returned.signatures.some((s) =>
        signer.verify(returned.hash(), s.signature),
      )
    )
      throw Error('Unexpected wallet signature.')
    signed = returned
  }
  const hash = Array.from(signed.hash(), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('')
  return { hash, until: Number(signed.timeBounds!.maxTime), signed } as const
}
export type Prepared = Extract<
  Awaited<ReturnType<typeof prepare>>,
  { hash: string }
>
export async function broadcast(p: Prepared) {
  const result = await server.sendTransaction(p.signed)
  if (
    !['PENDING', 'DUPLICATE'].includes(result.status) ||
    result.hash !== p.hash
  )
    throw Error(
      'Submission returned ' +
        result.status +
        '. Check the transaction before retrying.',
    )
}
export async function lookup(hash: string) {
  if (!/^[a-f0-9]{64}$/.test(hash)) throw Error('Invalid transaction hash.')
  const result = await server.getTransaction(hash)
  return { status: result.status, closed: Number(result.latestLedgerCloseTime) }
}
