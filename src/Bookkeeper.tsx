import { useEffect, useState, type ComponentType } from 'react'
import {
  ArrowUpRight,
  CheckCircle2,
  History,
  LoaderCircle,
  Play,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react'
import { contract, currency, exact, units, wait } from './chain'
import { read, local, demo } from './api'
import './bookkeeper.css'

const namespace = 'handoff:' + contract + ':'
const historyKey = namespace + 'history'
const history = (): string[] =>
  JSON.parse(localStorage.getItem(historyKey) ?? '[]')
export function remember(id: string) {
  localStorage.setItem(
    historyKey,
    JSON.stringify([id, ...history().filter((v) => v !== id)].slice(0, 8)),
  )
}
type Attempt = { hash: string; until: number; confirmed?: boolean }
type Batch = Awaited<ReturnType<typeof read>>
const attemptKey = (id: string) => namespace + 'run:' + id
function attempt(id: string): Attempt | null {
  return JSON.parse(localStorage.getItem(attemptKey(id)) ?? 'null')
}
async function lookup(hash: string) {
  return demo
    ? local<{ status: string; closed: number }>({ type: 'lookup', hash })
    : (await import('./execute')).lookup(hash)
}
export function Bookkeeper({
  connected,
  walletError,
  CopyText,
  money,
}: {
  connected: boolean
  walletError: string
  CopyText: ComponentType<{ value: string; full?: boolean }>
  money: (n: bigint) => string
}) {
  const [recent, setRecent] = useState(history)
  const [input, setInput] = useState(recent[0] ?? '')
  const [id, setId] = useState('')
  const [batch, setBatch] = useState<Batch>()
  const [ticket, setTicket] = useState<Attempt | null>(null)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [rejected, setRejected] = useState('')
  function store(value: Attempt | null) {
    if (value) localStorage.setItem(attemptKey(id), JSON.stringify(value))
    else localStorage.removeItem(attemptKey(id))
    setTicket(value)
  }
  async function task(label: string, fn: () => Promise<void>) {
    setBusy(label)
    setError('')
    setRejected('')
    try {
      await fn()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy('')
    }
  }
  // Never clear an in-flight hash on a transport timeout. Consult RPC and
  // get_batch together, including after a refresh or a role change.
  async function reconcile(target: string, t: Attempt, poll: boolean) {
    for (let n = 0; n < (poll ? 20 : 1); n++) {
      const tx = await lookup(t.hash)
      if (tx.status === 'NOT_FOUND' && tx.closed <= t.until && poll && n < 19) {
        await wait(1500)
        continue
      }
      const current = await read(target)
      setBatch(current)
      if (tx.status === 'SUCCESS' && current.status === 'Executed') {
        const complete = { ...t, confirmed: true }
        localStorage.setItem(attemptKey(target), JSON.stringify(complete))
        setTicket(complete)
        return
      }
      if (
        tx.status === 'FAILED' ||
        (tx.status === 'NOT_FOUND' && tx.closed > t.until)
      ) {
        localStorage.removeItem(attemptKey(target))
        setTicket(null)
        setError(
          'Previous transaction ' +
            (tx.status === 'FAILED'
              ? 'failed'
              : 'expired without confirmation') +
            '. Batch status: ' +
            current.status +
            '.',
        )
        return
      }
      setError(
        'Confirmation pending. Refresh status to check the transaction and batch before retrying.',
      )
      return
    }
  }
  function load(raw: string) {
    return task('Loading batch', async () => {
      const target = raw.trim()
      setBatch(undefined)
      setId('')
      setTicket(null)
      if (!/^\d{1,20}$/.test(target) || BigInt(target) >= 2n ** 64n)
        throw Error('Enter a valid numeric batch ID.')
      const normal = BigInt(target).toString()
      const current = await read(normal)
      setInput(normal)
      setBatch(current)
      setId(normal)
      const t = attempt(normal)
      setTicket(t)
      remember(normal)
      setRecent(history())
      if (t && !t.confirmed) await reconcile(normal, t, false)
    })
  }
  useEffect(() => {
    if (input) void load(input)
  }, [])
  const run = () =>
    task('Checking authorization', async () => {
      const existing = attempt(id)
      if (existing && !existing.confirmed) {
        setTicket(existing)
        await reconcile(id, existing, false)
        return
      }
      const engine = demo ? null : await import('./execute')
      const prepared = engine
        ? await engine.prepare(id)
        : await local<Attempt | { rejection: string; ledger: number }>({
            type: 'prepare',
            id,
          })
      if ('rejection' in prepared && prepared.rejection !== undefined) {
        setBatch(await read(id))
        setRejected(prepared.rejection + ' · Ledger ' + prepared.ledger)
        return
      }
      const t = { hash: prepared.hash, until: prepared.until }
      store(t)
      setBusy('Confirming payment')
      try {
        if (engine && 'signed' in prepared && prepared.signed)
          await engine.broadcast(prepared)
        else await local({ type: 'broadcast', hash: t.hash })
      } catch {
        await reconcile(id, t, false)
        return
      }
      await reconcile(id, t, true)
    })
  const executed = batch?.status === 'Executed'
  const pending = ticket && !ticket.confirmed
  return (
    <main className="wrap keeper">
      <div className="intro">
        <div>
          <h1>Run a payout batch</h1>
          <p>Review the owner’s approved payouts before releasing funds.</p>
        </div>
      </div>
      <form
        className="finder card"
        onSubmit={(e) => {
          e.preventDefault()
          void load(input)
        }}
      >
        <label htmlFor="batch-id">Batch ID</label>
        <input
          autoComplete="off"
          inputMode="numeric"
          id="batch-id"
          value={input}
          disabled={!!busy}
          placeholder="Enter a batch ID"
          onChange={(e) => setInput(e.target.value)}
        />
        <button className="secondary" disabled={!!busy || !input.trim()}>
          Load batch
        </button>
        <div className="spacer" />
        <History />
        <select
          aria-label="Recent batches"
          disabled={!!busy || !recent.length}
          value=""
          onChange={(e) => void load(e.target.value)}
        >
          <option disabled value="">
            Recent batches
          </option>
          {recent.map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </form>
      {(error || walletError) && (
        <div className="notice" role="alert">
          {error || walletError}
        </div>
      )}
      {batch ? (
        <div className="grid">
          <section>
            <div className="card list">
              <div className="head">
                <h2>{executed ? 'Payment receipt' : 'Approved payouts'}</h2>
                <small>{batch.rows.length}</small>
                <div className="spacer" />
                <span className={'pill ' + (executed ? '' : 'checking')}>
                  {executed && <CheckCircle2 />}
                  {batch.status}
                </span>
              </div>
              <div className="scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Recipient</th>
                      <th>Stellar address</th>
                      <th>Amount ({currency})</th>
                    </tr>
                  </thead>
                  <tbody>
                    {batch.rows.map((row, i) => (
                      <tr key={i}>
                        <td>
                          <div className="person">
                            <span className={'avatar a' + i}>R{i + 1}</span>
                            Recipient {i + 1}
                          </div>
                        </td>
                        <td>
                          <CopyText value={row.address} />
                        </td>
                        <td title={row.amount + ' ' + currency}>
                          {money(units(row.amount))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="foot">
                <ShieldCheck />
                Verified on Stellar Testnet
                <div className="spacer" />
                <button disabled={!!busy} onClick={() => load(id)}>
                  <RefreshCw />
                  Refresh status
                </button>
              </div>
            </div>
            {ticket && (
              <div className="card proof">
                <h3>
                  {ticket.confirmed
                    ? 'Execution confirmed'
                    : 'Checking transaction status'}
                </h3>
                <a
                  target="_blank"
                  rel="noreferrer"
                  href={
                    'https://stellar.expert/explorer/testnet/tx/' + ticket.hash
                  }
                >
                  {ticket.hash}
                  <ArrowUpRight />
                </a>
              </div>
            )}
            {rejected && (
              <div className="info" role="status">
                <ShieldCheck />
                <div>
                  <h3>Already executed</h3>
                  <p>
                    The contract rejected the repeat. No second payment was
                    sent.
                  </p>
                  <small>RPC simulation only · {rejected}</small>
                </div>
              </div>
            )}
          </section>
          <aside className="card">
            <h2>Batch summary</h2>
            <div className="amountLabel">
              {executed ? 'Total paid' : 'Total payout'}
            </div>
            <div
              className="amount"
              title={exact(BigInt(batch.total)) + ' ' + currency}
            >
              {money(BigInt(batch.total))} <span>{currency}</span>
            </div>
            <hr />
            <div className="receipt">
              <div>
                Batch ID <CopyText value={id} full />
              </div>
              <div>
                Expiry{' '}
                <b>
                  {new Date(batch.expiry * 1000).toLocaleString(undefined, {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </b>
              </div>
            </div>
            <button
              className="primary"
              disabled={
                !!busy ||
                !!pending ||
                !connected ||
                input.trim() !== id ||
                (!executed && batch.status !== 'Pending')
              }
              onClick={run}
            >
              {busy ? (
                <>
                  <LoaderCircle className="spin" />
                  {busy}…
                </>
              ) : executed ? (
                <>
                  <RefreshCw />
                  Run again
                </>
              ) : (
                <>
                  <Play />
                  Run batch
                </>
              )}
            </button>
            <p className="note">
              {pending
                ? 'Check status before retrying.'
                : !connected
                  ? 'Connect the bookkeeper wallet to sign.'
                  : executed
                    ? 'Repeat checks use RPC simulation.'
                    : 'Only the approved amounts can be paid.'}
            </p>
          </aside>
        </div>
      ) : (
        <div className="card empty">
          <History />
          <h2>{busy || 'Load an approved batch'}</h2>
          <p>
            Paste an ID from the owner or select a recent batch from this
            browser.
          </p>
        </div>
      )}
    </main>
  )
}
