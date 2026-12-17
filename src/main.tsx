import { useEffect, useState, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import Papa from 'papaparse'
import {
  ArrowUpRight,
  CalendarDays,
  Check,
  CheckCircle2,
  CircleAlert,
  Copy,
  Download,
  FileSpreadsheet,
  LoaderCircle,
  LockKeyhole,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
  Wallet,
} from 'lucide-react'
import '@fontsource-variable/inter'
import './style.css'
import { check, connect, demo, confirmTx, read, submit } from './api'
import {
  contract,
  currency,
  bookkeeper,
  fresh,
  exact,
  owner,
  units,
  wait,
  type Payment,
  type Report,
} from './chain'

import { Bookkeeper, remember } from './Bookkeeper'
type Row = Payment & { name: string }
type Receipt = { id: string; hash: string; cancelHash?: string; status: string }
const storage = 'batch-handoff:' + contract + (demo ? ':demo' : ':wallet')
const short = (s: string) =>
  s.length > 16 ? s.slice(0, 6) + '…' + s.slice(-6) : s
const money = (n: bigint) => {
  const cents = (n + 50000n) / 100000n
  return (
    (cents / 100n).toLocaleString('en-US') +
    '.' +
    String(cents % 100n).padStart(2, '0')
  )
}
function date(days = 0) {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10)
}
function parse(csv: string): Row[] {
  const { data, errors } = Papa.parse<string[]>(csv, {
    skipEmptyLines: 'greedy',
    delimiter: ',',
  })
  if (
    errors.length ||
    data
      .shift()
      ?.map((x) => x.trim())
      .join(',') !== 'name,address,amount' ||
    data.some((r) => r.length !== 3 || !r[0].trim())
  )
    throw Error(
      'Use the CSV columns name,address,amount and fill in every name.',
    )
  if (!data.length || data.length > 5)
    throw Error('Upload a CSV with 1 to 5 recipients.')
  return data.map((r) => {
    const [name, address, amount] = r.map((s) => s.trim())
    return { name, address, amount }
  })
}
function CopyText({ value, full = false }: { value: string; full?: boolean }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      className="copy"
      title={value}
      onClick={async () => {
        await navigator.clipboard.writeText(value)
        setCopied(true)
        setTimeout(() => setCopied(false), 1500)
      }}
    >
      {full ? value : short(value)}
      {copied ? <Check /> : <Copy />}
    </button>
  )
}
function Link({ hash }: { hash: string }) {
  return (
    <a
      title={hash}
      href={'https://stellar.expert/explorer/testnet/tx/' + hash}
      target="_blank"
      rel="noreferrer"
    >
      {short(hash)} <ArrowUpRight />
    </a>
  )
}
function App() {
  const [keeper, setKeeper] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const [rows, setRows] = useState<Row[]>([])
  const [source, setSource] = useState('Sample CSV')
  const [report, setReport] = useState<Report>()
  const [expiry, setExpiry] = useState(date(7))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const [connected, setConnected] = useState(demo)
  const [receipt, setReceipt] = useState<Receipt>()
  const [version, refresh] = useState(0)
  const payments = rows.map(({ address, amount }) => ({ address, amount }))
  const total = rows.reduce((sum, r) => sum + units(r.amount), 0n)
  const balance = report?.balance ? units(report.balance) : 0n
  const expiryTime = Math.floor(new Date(expiry + 'T23:59:59').getTime() / 1000)
  const invalid = report?.errors.some(Boolean)
  const problem =
    !receipt &&
    report &&
    (!report.balance
      ? 'Owner balance unavailable. Retry validation.'
      : total > balance
        ? 'The owner has insufficient ' + currency + '.'
        : !(expiryTime > Date.now() / 1000)
          ? 'Choose a future expiry.'
          : '')
  const locked = !!busy || !!receipt

  function replace(next: Row[], name: string) {
    setReport(undefined)
    setRows(next)
    setSource(name)
    setError('')
  }
  async function sample() {
    try {
      replace(parse(await (await fetch('/sample.csv')).text()), 'Sample CSV')
    } catch {
      setError('Sample unavailable. Upload a CSV or try again.')
    }
  }
  async function task(label: string, work: () => Promise<void>) {
    setError('')
    setBusy(label)
    try {
      await work()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy('')
    }
  }
  function save(next: Receipt) {
    setReceipt(next)
    localStorage.setItem(storage, JSON.stringify(next))
  }
  async function sync(current: Receipt) {
    const hash = current.cancelHash ?? current.hash
    if (current.status === 'Confirming') {
      for (let i = 0; i < 35; i++) {
        const state = await confirmTx(hash)
        if (state === 'SUCCESS') break
        if (state === 'FAILED') {
          if (current.cancelHash)
            save({ ...current, cancelHash: undefined, status: 'Pending' })
          else {
            localStorage.removeItem(storage)
            setReceipt(undefined)
            await sample()
          }
          throw Error('Transaction failed on Testnet. Check ' + hash)
        }
        if (i === 34)
          throw Error(
            'Confirmation delayed. Refresh the batch before continuing.',
          )
        await wait(1500)
      }
    }
    const b = await read(current.id)
    setExpiry(
      new Date(
        b.expiry * 1000 - new Date(b.expiry * 1000).getTimezoneOffset() * 60000,
      )
        .toISOString()
        .slice(0, 10),
    )
    replace(
      b.rows.map((r, i) => ({
        ...r,
        name:
          rows[i]?.address === r.address
            ? rows[i].name
            : 'Recipient ' + (i + 1),
      })),
      'On-chain batch',
    )
    remember(current.id)
    save({ ...current, status: b.status })
  }
  useEffect(() => {
    const saved = localStorage.getItem(storage)
    if (!saved) {
      void sample()
      return
    }
    const current: Receipt = JSON.parse(saved)
    setReceipt(current)
    void task('Checking batch', () => sync(current))
  }, [])
  useEffect(() => {
    if (!rows.length) return
    let active = true
    check(payments)
      .then((r) => {
        if (active) setReport(r)
      })
      .catch((e) => {
        if (active) setError(e.message)
      })
    return () => {
      active = false
    }
  }, [rows, version])
  const fund = () =>
    task('Funding batch', async () => {
      const id = crypto.getRandomValues(new BigUint64Array(1))[0].toString()
      const hash = await submit({
        type: 'fund',
        id,
        rows: payments,
        expiry: expiryTime,
      })
      const next = { id, hash, status: 'Confirming' }
      save(next)
      await sync(next)
    })
  const cancel = () =>
    task('Refunding', async () => {
      if (!receipt) return
      const cancelHash = await submit({ type: 'cancel', id: receipt.id })
      const next = { ...receipt, cancelHash, status: 'Confirming' }
      save(next)
      await sync(next)
    })
  const wallet = () =>
    task('Connecting', async () => {
      await connect(keeper ? bookkeeper : owner)
      setConnected(true)
    })
  const refunded = receipt?.status === 'Cancelled'
  return (
    <>
      <header>
        <div className="wrap bar">
          <div className="brand">
            <svg width="33" height="33" viewBox="0 0 36 36" aria-hidden="true">
              <path fill="#5946e8" d="M1 10 18 1l17 9-17 9z" />
              <path fill="#998dfa" d="M1 18l6-3 11 6 11-6 6 3-17 9z" />
              <path fill="#5946e8" d="M1 26l6-3 11 6 11-6 6 3-17 9z" />
            </svg>
            Batch Handoff
          </div>
          <nav className="roles" aria-label="Role">
            {['Owner', 'Bookkeeper'].map((label, i) => (
              <button
                key={label}
                disabled={!!busy}
                aria-pressed={keeper === !!i}
                onClick={() => {
                  if (keeper === !!i) return
                  setKeeper(!!i)
                  setConnected(demo)
                  setError('')
                  if (!i && receipt)
                    void task('Refreshing', () => sync(receipt))
                  else if (!i) refresh((v) => v + 1)
                }}
              >
                {label}
              </button>
            ))}
          </nav>
          <div className="spacer" />
          <span className={'mode ' + (demo ? 'demo' : '')}>
            <i />
            {demo ? 'TESTNET DEMO MODE' : 'STELLAR TESTNET'}
          </span>
          {connected ? (
            <div className="wallet">
              <Wallet />
              <CopyText value={keeper ? bookkeeper : owner} />
            </div>
          ) : (
            <button className="secondary" disabled={!!busy} onClick={wallet}>
              <Wallet />
              Connect wallet
            </button>
          )}
        </div>
      </header>
      {fresh && (
        <div className="assetBanner">
          Judge sandbox · DEMO is a self-issued test asset with no monetary
          value.
        </div>
      )}
      {keeper ? (
        <Bookkeeper
          connected={connected}
          walletError={error}
          CopyText={CopyText}
          money={money}
        />
      ) : (
        <main className="wrap">
          <div className="intro">
            <div>
              <h1>{receipt ? 'Batch details' : 'New payout batch'}</h1>
              <p>
                {receipt
                  ? 'Review your funded batch and track its status.'
                  : 'Review recipients and fund a batch for your bookkeeper to execute.'}
              </p>
            </div>
            {!receipt && (
              <a download href="/sample.csv">
                <Download />
                Download CSV template
              </a>
            )}
          </div>
          <div className="grid">
            <section>
              <div className="card list">
                <div className="head">
                  <h2>Recipients</h2>
                  <small>{rows.length} / 5</small>
                  <div className="spacer" />
                  {!receipt && (
                    <>
                      <button
                        className="text"
                        disabled={locked}
                        onClick={sample}
                      >
                        Use sample
                      </button>
                      <input
                        ref={file}
                        type="file"
                        accept=".csv,text/csv"
                        hidden
                        onChange={async (e) => {
                          const f = e.target.files?.[0]
                          e.target.value = ''
                          if (!f) return
                          try {
                            if (f.size > 65536)
                              throw Error('Choose a CSV under 64 KB.')
                            replace(parse(await f.text()), f.name)
                          } catch (err) {
                            replace([], '')
                            setError((err as Error).message)
                          }
                        }}
                      />
                      <button
                        className="secondary"
                        disabled={locked}
                        onClick={() => file.current?.click()}
                      >
                        <Upload />
                        Upload CSV
                      </button>
                    </>
                  )}
                </div>
                <div className="scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Address</th>
                        <th>Amount ({currency})</th>
                        <th>Status</th>
                        {!receipt && <th />}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r, i) => {
                        const issue = report?.errors[i]
                        return (
                          <tr key={i} className={issue ? 'bad' : ''}>
                            <td>
                              <div className="person">
                                <span className={'avatar a' + i}>
                                  {r.name
                                    .split(/\s+/)
                                    .slice(0, 2)
                                    .map((w) => w[0])
                                    .join('')
                                    .toUpperCase()}
                                </span>
                                <b title={r.name}>{r.name}</b>
                              </div>
                            </td>
                            <td>
                              <CopyText value={r.address} />
                            </td>
                            <td title={exact(units(r.amount)) + ' ' + currency}>
                              {units(r.amount) ? money(units(r.amount)) : '—'}
                            </td>
                            <td>
                              <span
                                className={
                                  'pill ' +
                                  (issue ? 'danger' : !report ? 'checking' : '')
                                }
                              >
                                {issue ? (
                                  <CircleAlert />
                                ) : report ? (
                                  <CheckCircle2 />
                                ) : (
                                  <LoaderCircle className="spin" />
                                )}
                                {issue
                                  ? 'Blocked'
                                  : report
                                    ? 'Ready'
                                    : 'Checking'}
                              </span>
                            </td>
                            {!receipt && (
                              <td>
                                <button
                                  className="icon"
                                  disabled={locked}
                                  aria-label={'Remove ' + r.name}
                                  onClick={() =>
                                    replace(
                                      rows.filter((_, j) => j !== i),
                                      'Edited CSV',
                                    )
                                  }
                                >
                                  <Trash2 />
                                </button>
                              </td>
                            )}
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="foot">
                  <FileSpreadsheet />
                  <span>{source || 'Upload a CSV to continue'}</span>
                  <div className="spacer" />
                  {report && !invalid && (
                    <span className="success">
                      <Check />
                      All recipients verified
                    </span>
                  )}
                  {!!rows.length && (
                    <button
                      aria-label="Retry validation"
                      className="icon"
                      disabled={!!busy}
                      onClick={() => {
                        setError('')
                        setReport(undefined)
                        refresh(version + 1)
                      }}
                    >
                      <RefreshCw />
                    </button>
                  )}
                </div>
                {report?.errors.map(
                  (e, i) =>
                    e && (
                      <div key={i} className="notice" role="alert">
                        {e}
                      </div>
                    ),
                )}
              </div>
              <div className="info">
                <ShieldCheck />
                <div>
                  <h3>Protected by escrow</h3>
                  <p>
                    Your bookkeeper can only release the exact payouts you
                    approve. You can cancel for a full refund until the batch is
                    executed.
                  </p>
                </div>
                <img src="/escrow.svg" alt="" />
              </div>
            </section>
            <aside className="card">
              <div className="summary">
                <h2>Batch summary</h2>
                {receipt && (
                  <span className="pill checking">{receipt.status}</span>
                )}
              </div>
              <div className="amountLabel">
                {refunded ? 'Refunded to owner' : 'Total payout'}
              </div>
              <div className="amount" title={exact(total) + ' ' + currency}>
                {money(total)} <span>{currency}</span>
              </div>
              {rows.some((r) => units(r.amount) % 100000n !== 0n) && (
                <p className="hint">
                  Rounded for display. Exact total {exact(total)} {currency}.
                </p>
              )}
              <div className="pair">
                <span>Owner balance</span>
                <b title={report?.balance || ''}>
                  {report?.balance ? money(balance) + ' ' + currency : '—'}
                </b>
              </div>
              <hr />
              {!receipt ? (
                <>
                  <label htmlFor="expiry">Batch expiry</label>
                  <div className="picker">
                    <CalendarDays />
                    <input
                      id="expiry"
                      type="date"
                      min={date()}
                      value={expiry}
                      disabled={locked}
                      onChange={(e) => setExpiry(e.target.value)}
                    />
                  </div>
                  <p className="hint">Expires at 11:59 PM local time.</p>
                </>
              ) : (
                <div className="receipt">
                  <div>
                    Batch ID <CopyText full value={receipt.id} />
                  </div>
                  <div>
                    Funding <Link hash={receipt.hash} />
                  </div>
                  {receipt.cancelHash && (
                    <div>
                      Refund <Link hash={receipt.cancelHash} />
                    </div>
                  )}
                  <div>
                    Expiry <b>{expiry}</b>
                  </div>
                  <button
                    className="text"
                    disabled={!!busy}
                    onClick={() => task('Refreshing', () => sync(receipt))}
                  >
                    <RefreshCw />
                    Refresh status
                  </button>
                </div>
              )}
              {(error || problem) && (
                <div role="alert" className="notice">
                  {error || problem}
                </div>
              )}
              {busy ? (
                <button disabled className="primary">
                  <LoaderCircle className="spin" />
                  {busy}…
                </button>
              ) : !receipt ? (
                <button
                  className="primary"
                  disabled={
                    !connected ||
                    !report ||
                    !rows.length ||
                    invalid ||
                    !!problem
                  }
                  onClick={fund}
                >
                  <LockKeyhole />
                  Approve and fund
                </button>
              ) : ['Pending', 'Expired'].includes(receipt.status) ? (
                <button
                  className="primary cancel"
                  disabled={!connected}
                  onClick={cancel}
                >
                  Cancel batch
                </button>
              ) : (
                (refunded || receipt.status === 'Executed') && (
                  <button
                    className="primary"
                    onClick={() => {
                      localStorage.removeItem(storage)
                      setReceipt(undefined)
                      setExpiry(date(7))
                      void sample()
                    }}
                  >
                    New batch
                  </button>
                )
              )}
              <div className="note">
                {!connected
                  ? 'Connect the owner wallet to sign.'
                  : demo
                    ? 'Testnet funds only. No real money.'
                    : 'You’ll sign in your wallet.'}
              </div>
            </aside>
          </div>
        </main>
      )}
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
