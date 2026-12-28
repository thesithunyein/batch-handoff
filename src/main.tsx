import { useEffect, useState, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { parsePayoutCsv as parse } from './payout-csv'
import {
  CalendarDays,
  Check,
  CheckCircle2,
  CircleAlert,
  CircleHelp,
  ClipboardCheck,
  Send,
  Users,
  Download,
  FileSpreadsheet,
  LoaderCircle,
  LockKeyhole,
  RefreshCw,
  Trash2,
  Upload,
  Wallet,
} from 'lucide-react'
import '@fontsource-variable/inter'
import './style.css'
import { check, connect, demo, confirmTx, read, submit } from './api'
import {
  contract,
  bookkeeper,
  fresh,
  exact,
  owner,
  units,
  wait,
  type Payment,
  type Report,
} from './chain'

import { BrandMark, TestMode, Currency, CopyText, TxLink, Details, ErrorNotice, statusLabel } from './product'
import { Bookkeeper, remember } from './Bookkeeper'
import { WalletNotice } from './WalletNotice'
type Row = Payment & { name: string }
type Receipt = { id: string; hash: string; cancelHash?: string; status: string }
const storage = 'batch-handoff:' + contract + (demo ? ':demo' : ':wallet')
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
function App() {
  const [keeper, setKeeper] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const [rows, setRows] = useState<Row[]>([])
  const [source, setSource] = useState('Sample CSV')
  const [report, setReport] = useState<Report>()
  const [expiry, setExpiry] = useState(date(7))
  const [error, setError] = useState('')
  const [walletError, setWalletError] = useState('')
  const walletButton = useRef<HTMLButtonElement>(null)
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
        ? 'The owner has insufficient funds.'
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
  async function task(label: string, work: () => Promise<void>, onError = setError) {
    setError('')
    setBusy(label)
    try {
      await work()
    } catch (e) {
      onError((e as Error).message)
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
    void task('Checking payout', () => sync(current))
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
    task('Locking funds', async () => {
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
  const wallet = () => {
    setWalletError('')
    return task('Connecting', async () => {
      await connect(keeper ? bookkeeper : owner)
      setConnected(true)
    }, setWalletError)
  }
  const refunded = receipt?.status === 'Cancelled'
  return (
    <div className="workspace">
      <header className="workspace-header">
        <div className="wrap bar">
          <BrandMark />
          <nav className="roles" aria-label="Role">
            {['Approve', 'Send'].map((label, i) => (
              <button
                key={label}
                disabled={!!busy}
                aria-pressed={keeper === !!i}
                onClick={() => {
                  if (keeper === !!i) return
                  setKeeper(!!i)
                  setConnected(demo)
                  setError('')
                  setWalletError('')
                  if (!i && receipt)
                    void task('Refreshing', () => sync(receipt))
                  else if (!i) refresh((v) => v + 1)
                }}
              >
                {i === 0 ? <ClipboardCheck aria-hidden="true" /> : <Send aria-hidden="true" />}
                {label}
              </button>
            ))}
          </nav>
          <div className="spacer" />
          <a className="workspace-help" href="https://batch-handoff.sithunyein.com/help/#payout-team" target="_blank" rel="noreferrer" aria-label="Payout help (opens in a new tab)">
            <CircleHelp aria-hidden="true" /><span>Help</span>
          </a>
          <TestMode />
          {connected ? (
            <div className="wallet">
              <Wallet />
              <CopyText value={keeper ? bookkeeper : owner} />
            </div>
          ) : (
            <button ref={walletButton} className="secondary" disabled={!!busy} onClick={wallet}>
              {busy === 'Connecting' ? <LoaderCircle aria-hidden="true" /> : <Wallet aria-hidden="true" />}
              {busy === 'Connecting' ? 'Connecting…' : 'Connect wallet'}
            </button>
          )}
        </div>
      </header>
      {walletError && (
        <WalletNotice
          error={walletError}
          role={keeper ? 'bookkeeper' : 'owner'}
          address={keeper ? bookkeeper : owner}
          onRetry={wallet}
          retryDisabled={!!busy}
          onDismiss={() => {
            setWalletError('')
            walletButton.current?.focus({ preventScroll: true })
          }}
        />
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
              <p className="role-label">Owner</p><h1>{receipt ? 'Payout details' : 'New payout'}</h1>
              <p>
                {receipt
                  ? 'Follow your payout from approval to payment.'
                  : 'Approve once. Your bookkeeper sends it later.'}
              </p>
            </div>
            {!receipt && (
              <a download href="/sample.csv">
                <Download />
                Download CSV template
              </a>
            )}
          </div>
          {!receipt && (
            <ol className="steps" aria-label="Payout progress">
              <li data-complete={rows.length ? '' : undefined} aria-current={!rows.length ? 'step' : undefined}>Add people</li>
              <li data-complete={rows.length && report && !invalid ? '' : undefined} aria-current={rows.length && (!report || invalid) ? 'step' : undefined}>Review</li>
              <li aria-current={rows.length && report && !invalid ? 'step' : undefined}>Approve</li>
            </ol>
          )}
          <div className="grid">
            <section>
              <div className="card list">
                <div className="head">
                  <span className="panel-icon"><Users aria-hidden="true" /></span>
                  <h2>People</h2>
                  <small>{rows.length} / 5</small>
                  <div className="spacer" />
                  {!receipt && (
                    <div className="list-actions">
                      <button
                        className="text"
                        disabled={locked}
                        onClick={sample}
                      >
                        Use sample
                      </button>
                      <input
                        aria-label="Upload payout CSV"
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
                    </div>
                  )}
                </div>
                {!rows.length && <p className="empty-copy">Upload a CSV to add people.</p>}
                <div className="scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Address</th>
                        <th>Amount</th>
                        <th>Status</th>
                        {!receipt && <th scope="col"><span className="sr-only">Actions</span></th>}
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
                            <td title={exact(units(r.amount)) + ' ' + (fresh ? 'Test USD' : 'USD')}>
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
                      <ErrorNotice key={i} error={e}/>
                    ),
                )}
              </div>
            </section>
            <aside className="card">
              <div className="summary">
                <h2>Summary</h2>
                <span className={'pill '+(receipt?.status === 'Executed' ? '' : 'checking')}>{receipt ? statusLabel(receipt.status) : 'Draft'}</span>
              </div>
              <div className="amountLabel">
                {refunded ? 'Refunded to owner' : 'Total payout'}
              </div>
              <div className="amount" title={exact(total) + ' ' + (fresh ? 'Test USD' : 'USD')}>
                {money(total)} <Currency testAsset={!!fresh} />
              </div>
              {rows.some((r) => units(r.amount) % 100000n !== 0n) && (
                <p className="hint">
                  Rounded for display. Exact total {exact(total)} {fresh ? 'Test USD' : 'USD'}.
                </p>
              )}
              <div className="pair">
                <span>Owner balance</span>
                <b title={report?.balance || ''}>
                  {report?.balance ? money(balance) + (fresh ? ' Test USD' : ' USD') : '—'}
                </b>
              </div>
              <hr />
              {!receipt ? (
                <>
                  <label htmlFor="expiry">Expiry date</label>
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
                    Payout ID <CopyText full value={receipt.id} label="payout ID" />
                  </div>
                  <div>
                    Funding <TxLink hash={receipt.hash} label="Open funding transaction" />
                  </div>
                  {receipt.cancelHash && (
                    <div>
                      Refund <TxLink hash={receipt.cancelHash} label="Open refund transaction" />
                    </div>
                  )}
                  <div>
                    Expiry <b>{expiry}</b>
                  </div>
                  <Details lines={['Payout ID: '+receipt.id, 'Funding: '+receipt.hash, ...(receipt.cancelHash ? ['Refund: '+receipt.cancelHash] : []), ...rows.map(r=>r.address)]}/>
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
                <ErrorNotice error={error || problem || ''}/>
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
                  Approve and lock funds
                </button>
              ) : ['Pending', 'Expired'].includes(receipt.status) ? (
                <button
                  className="primary cancel"
                  disabled={!connected}
                  onClick={cancel}
                >
                  Cancel payout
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
                    New payout
                  </button>
                )
              )}
              <div className="note">
                {!connected
                  ? 'Connect the owner wallet to sign.'
                  : demo
                    ? 'Funds stay locked until sent.'
                    : 'You’ll sign in your wallet.'}
              </div>
            </aside>
          </div>
        </main>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
