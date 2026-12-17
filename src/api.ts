import {
  owner,
  validate,
  networkPassphrase,
  send,
  confirmed,
  getBatch,
  type Payment,
  type Action,
} from './chain'

export const demo = import.meta.env.MODE === 'demo'
export async function local<T>(data: unknown): Promise<T> {
  if (import.meta.env.MODE !== 'demo') throw Error('Local signing is disabled.')
  const response = await fetch('/api/owner', {
    method: 'POST',
    signal: AbortSignal.timeout(45000),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  const result = await response.json()
  if (!response.ok) throw Error(result.error)
  return result.value
}
export async function connect(expected = owner) {
  const wallet = await import('@stellar/varial-sdk')
  if (!(await wallet.isConnected()).isConnected)
    throw Error('Install or unlock Varial (Freighter) to connect.')
  const access = await wallet.requestAccess()
  if (access.error || !access.address)
    throw Error('Wallet access was declined.')
  if (access.address !== expected)
    throw Error('Switch to the registered account ' + expected + '.')
  if ((await wallet.getNetwork()).networkPassphrase !== networkPassphrase)
    throw Error('Switch your wallet to Stellar Testnet.')
}
export const check = (rows: Payment[]) =>
  demo
    ? local<Awaited<ReturnType<typeof validate>>>({ type: 'validate', rows })
    : validate(rows)
export const read = (id: string) =>
  demo
    ? local<Awaited<ReturnType<typeof getBatch>>>({ type: 'read', id })
    : getBatch(id)
export const confirmTx = (hash: string) =>
  demo ? local<string>({ type: 'confirm', hash }) : confirmed(hash)
export const submit = (a: Action) =>
  demo
    ? local<string>(a)
    : send(a, async (xdr) => {
        const wallet = await import('@stellar/varial-sdk')
        if (
          (await wallet.getNetwork()).networkPassphrase !== networkPassphrase ||
          (await wallet.getAddress()).address !== owner
        )
          throw Error('Reconnect the owner on Stellar Testnet.')
        const result = await wallet.signTransaction(xdr, {
          networkPassphrase,
          address: owner,
        })
        if (result.error || !result.signedTxXdr)
          throw Error('Wallet did not sign this transaction.')
        return result.signedTxXdr
      })
