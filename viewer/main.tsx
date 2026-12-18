import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowDownToLine, CheckCircle2, Link2, Search, Send, LockKeyhole, Pause, Play, ReceiptText,
} from 'lucide-react'
import '@fontsource-variable/inter'
import '../src/style.css'
import './viewer.css'
import {
  CopyText, Details, TxLink, UsdcBadge,
} from '../src/product'
import { contract, executionTime, explorer, history as transactions, receipt, walletBalances } from './ledger'
import { ViewerHeader } from './ViewerHeader'
import { ViewerFooter } from './ViewerFooter'
import { ReceiptIllustration } from './ReceiptIllustration'
import { ComparePayments } from '../src/ComparePayments'
import edgeText from './edge-text.svg?no-inline'

const initial = new URLSearchParams(location.search).get('batch') ?? ''

function payoutId(raw: string) {
  let candidate = raw.trim()
  if (/^https?:\/\//i.test(candidate)) {
    try {
      candidate = new URL(candidate).searchParams.get('batch') ?? ''
    } catch {
      return null
    }
  }
  if (!/^\d{1,20}$/.test(candidate) || BigInt(candidate) >= 2n ** 64n)
    return null
  return String(BigInt(candidate))
}

const receiptStates: Record<string, { label: string; summary: string }> = {
  Executed: { label: 'Paid', summary: 'Everyone on the list was paid.' },
  Pending: { label: 'Waiting to be sent', summary: 'The money is set aside and hasn’t been sent.' },
  Cancelled: { label: 'Cancelled', summary: 'The sender got the money back.' },
  Expired: { label: 'Expired', summary: 'The payment deadline passed. No one was paid.' },
}

function RecipientSplit({ rows, total }: { rows: [string, bigint][]; total: bigint }) {
  if (total <= 0n || rows.length < 2) return null
  let start = 0
  return (
    <div className="recipient-split">
      <p>Share of the total</p>
      <svg className="split-bar" viewBox="0 0 100 12" preserveAspectRatio="none" aria-hidden="true">
        {rows.map(([, value], index) => {
          const end = index === rows.length - 1 ? 100 : start + Number(value) / Number(total) * 100
          const segment = <rect key={index} className={'split-color-' + (index % 5)} x={start} width={end - start} height={12} />
          start = end
          return segment
        })}
      </svg>
    </div>
  )
}

type LookupError = { message: string; help: string; details?: string }

function amount(n: bigint) {
  const part = (n % 10000000n).toString().padStart(7, '0')
  return (n / 10000000n).toLocaleString('en-US') +
    '.' + part.slice(0, 2) + part.slice(2).replace(/0+$/, '')
}

function exact(n: bigint) {
  const whole = n / 10000000n
  const fraction = (n % 10000000n).toString().padStart(7, '0')
  return whole + '.' + fraction
}

function App() {
  const request = useRef(0)
  const receiptHeading = useRef<HTMLHeadingElement>(null)
  const moveFocus = useRef(false)
  const [id, setId] = useState(initial)
  const [hasOpenedReceipt, setHasOpenedReceipt] = useState(Boolean(initial))
  const [data, setData] = useState<Awaited<ReturnType<typeof receipt>>>()
  const [links, setLinks] = useState<Awaited<ReturnType<typeof transactions>>>()
  const [balances, setBalances] = useState<Awaited<ReturnType<typeof walletBalances>>>()
  const [paidAt, setPaidAt] = useState<string | null>()
  const [error, setError] = useState<LookupError>()
  const [loading, setLoading] = useState(false)
  const [shareStatus, setShareStatus] = useState('')
  const [motionPaused, setMotionPaused] = useState(false)

  async function load(raw: string, submitted = false) {
    const seq = ++request.current
    setError(undefined)
    setData(undefined)
    setLinks(undefined)
    setBalances(undefined)
    setPaidAt(undefined)
    setShareStatus('')
    setLoading(false)
    const n = payoutId(raw)
    if (n === null) {
      setError({
        message: 'That doesn’t look like a receipt.',
        help: 'Ask the sender for the receipt link or payout ID.',
      })
      return
    }
    setId(n)
    setLoading(true)
    window.history.replaceState(null, '', '?batch=' + n)
    try {
      const batch = await receipt(n)
      if (request.current !== seq) return
      moveFocus.current = submitted
      setData(batch)
      setHasOpenedReceipt(true)
      setLoading(false)
      void walletBalances(batch.rows.map(([address]) => address)).then((result) => {
        if (request.current === seq) setBalances(result)
      })
      const result = await transactions(n)
      if (request.current !== seq) return
      setLinks(result)
      if (batch.status === 'Executed') {
        const execution = result.links.find(tx => tx.label === 'Execution' && tx.success)
        const timestamp = execution ? await executionTime(execution.hash) : null
        if (request.current === seq) setPaidAt(timestamp)
      }
    } catch (e) {
      if (request.current === seq) {
        const details = (e as Error).message
        setError(
          details.startsWith('No live batch found')
            ? { message: 'We couldn’t find this payout.', help: 'Check the link or ask your sender for the payout ID.' }
            : { message: 'We couldn’t check this payout.', help: 'Try again in a moment.', details },
        )
        setLoading(false)
      }
    }
  }

  useEffect(() => {
    if (initial) void load(initial)
  }, [])

  useEffect(() => {
    if (!data || !moveFocus.current) return
    moveFocus.current = false
    receiptHeading.current?.focus()
  }, [data])

  async function copyReceipt() {
    try {
      await navigator.clipboard.writeText(location.href)
      setShareStatus('Link copied')
    } catch {
      setShareStatus('Copy unavailable. Use the address bar.')
    }
  }

  function downloadPayments() {
    if (data?.status !== 'Executed') return
    // Ledger addresses and amounts contain no spreadsheet formulas or CSV delimiters.
    const rows = data.rows.map(([address, value]) => [address, exact(value), 'USDC', 'Stellar Testnet'].join(','))
    const csv = ['payment_address,amount_paid,asset,network', ...rows].join('\r\n') + '\r\n'
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'payout-' + data.id + '.csv'
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const showIntro = !hasOpenedReceipt
  const state = data ? receiptStates[data.status] : undefined

  return (
    <div className="receipt-app">
      <ViewerHeader page="receipts" />

      <main id="main-content" className={'wrap receipt-main' + (showIntro ? ' receipt-main-landing' : '')} tabIndex={-1}>
        {showIntro && (
          <>
            <div className="landing-side-notes" aria-hidden="true" data-paused={motionPaused}>
              <img src={edgeText} width="20" height="380" alt="" />
              <img src={edgeText} width="20" height="380" alt="" />
            </div>
            <button
              type="button"
              className="landing-motion"
              aria-label={motionPaused ? 'Resume side text motion' : 'Pause side text motion'}
              onClick={() => setMotionPaused(!motionPaused)}
            >
              {motionPaused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
            </button>
          </>
        )}
        <section className={'receipt-lookup' + (showIntro ? ' receipt-landing' : '')} aria-labelledby="lookup-title">
          {showIntro ? (
            <div className="landing-copy">
              <h1 id="lookup-title">Check a payment</h1>
              <p className="landing-description">See who was paid and how much.</p>
            </div>
          ) : (
            <div className="receipt-title">
              <h1 id="lookup-title">Receipts</h1>
            </div>
          )}
          <form className="receipt-search" onSubmit={(e) => { e.preventDefault(); void load(id, true) }}>
            {showIntro && <h2>Find a receipt</h2>}
            <label htmlFor="id">Receipt link or payout ID</label>
            <div className="receipt-search-controls">
              <input
                id="id"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                aria-describedby={showIntro ? 'lookup-note' : 'lookup-help'}
                value={id}
                onChange={(e) => setId(e.target.value)}
                placeholder="Paste your link or ID"
              />
              <button className="primary" disabled={loading || !id.trim()}>
                {loading ? <span className="lookup-spinner" aria-hidden="true" /> : <Search aria-hidden="true" />}
                {loading ? 'Looking up…' : 'Find receipt'}
              </button>
            </div>
            {showIntro ? (
              <div className="lookup-note">
                <span id="lookup-note">No wallet or account needed.</span>
                <a href="/?batch=5115447304648815714">See a paid receipt</a>
              </div>
            ) : (
              <p id="lookup-help" className="lookup-help">
                <a href="/help/#find-your-id">Where do I find my payout ID?</a>
              </p>
            )}
          </form>
          {showIntro && <ReceiptIllustration />}
        </section>
        {loading && <p className="receipt-status" role="status">Looking up your receipt…</p>}
        {error && (
          <div className="notice">
            <div role="alert"><strong>{error.message}</strong><p>{error.help}</p></div>
            {error.details && <Details lines={[error.details]} />}
          </div>
        )}

        {data && (
          <div className="receipt-result" data-payment-status={data.status}>
            <section className="card payout-overview" aria-labelledby="payout-heading">
              <div className="payout-card-head">
                <div>
                  <h2 id="payout-heading" ref={receiptHeading} tabIndex={-1}>Payout receipt</h2>
                  <div className="payout-id">
                    <span>Payout ID</span><CopyText value={data.id} label="payout ID" />
                  </div>
                </div>
                <button type="button" className="share-receipt" onClick={copyReceipt}>
                  <Link2 aria-hidden="true" />{shareStatus === 'Link copied' ? 'Link copied' : 'Copy receipt link'}
                </button>
              </div>
              <span className="sr-only" role="status">{shareStatus}</span>
              {shareStatus.startsWith('Copy unavailable') && <p className="hint">{shareStatus}</p>}
              <dl className="payout-facts">
                <div className="payout-total">
                  <dt>{data.status === 'Executed' ? 'Total paid' : data.status === 'Cancelled' ? 'Total refunded' : 'Payout total'}</dt>
                  <dd>
                    <span className="payout-money">{amount(data.total)} <UsdcBadge /></span>
                    <span className={'pill ' + (data.status === 'Executed' ? '' : 'checking')}>
                      {data.status === 'Executed' && <CheckCircle2 aria-hidden="true" />}
                      {state?.label ?? data.status}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt>Recipients</dt>
                  <dd>{data.rows.length}</dd>
                </div>
                <div>
                  <dt>{data.status === 'Executed' ? 'Paid on' : 'Deadline'}</dt>
                  <dd>
                    {data.status === 'Executed'
                      ? paidAt
                        ? <time dateTime={paidAt}>{new Date(paidAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</time>
                        : paidAt === null ? 'Date unavailable' : 'Checking…'
                      : new Date(data.expiry).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
                  </dd>
                </div>
              </dl>
              <div className="payout-explanation">
                <strong>{state?.summary ?? 'See payment details below.'}</strong>
                <span>Test payment. No real money moved.</span>
              </div>
            </section>

            <div className="receipt-columns">
              <section className="card receipt-panel" aria-labelledby="recipients">
                <div className="receipt-panel-head">
                  <h2 id="recipients">Recipients</h2>
                  {data.status === 'Executed' && (
                    <button type="button" className="download-payments" onClick={downloadPayments}>
                      <ArrowDownToLine aria-hidden="true" />Download CSV
                    </button>
                  )}
                </div>
                <RecipientSplit rows={data.rows} total={data.total} />
                <table className="receipt-table">
                  <thead><tr><th scope="col">Recipient</th><th scope="col">{data.status === 'Executed' ? 'Amount paid' : 'Planned amount'}</th></tr></thead>
                  <tbody>{data.rows.map(([address, n], i) => {
                    const balance = balances?.get(address)
                    const walletAmount = typeof balance === 'bigint'
                      ? amount(balance) + ' USDC'
                      : balance ?? 'Checking…'
                    return (
                      <tr key={i}>
                        <td><span className="person">
                          <span className={'recipient-dot split-color-' + (i % 5)} aria-hidden="true" />
                          <span className="recipient-label">
                            <strong>Recipient {i + 1}</strong>
                            <CopyText value={address} label="payment address" />
                            <span className="recipient-balance">
                              <span>Wallet balance</span>
                              <a href={explorer + 'account/' + address} aria-label={'View current balance for recipient ' + (i + 1) + ', ' + walletAmount} target="_blank" rel="noreferrer">{walletAmount}</a>
                            </span>
                          </span>
                        </span></td>
                        <td className="recipient-amount"><span className="receipt-amount-chip">{amount(n)} <span>USDC</span></span></td>
                      </tr>
                    )
                  })}</tbody>
                </table>
              </section>

              <div className="receipt-side">
                <section className="card receipt-panel" aria-labelledby="transactions">
                  <div className="receipt-panel-head">
                    <h2 id="transactions">Payment activity</h2>
                  </div>
                  {!links ? <p className="receipt-message" role="status">Finding transactions…</p> : (
                    <>
                      {links.links.length > 0 && (
                        <ul className="transaction-list">
                          {links.links.map((tx) => {
                            const Icon = tx.label === 'Execution' ? Send : tx.label === 'Funding' ? LockKeyhole : ReceiptText
                            return (
                              <li className="tx" key={tx.hash}>
                                <span className="tx-icon" aria-hidden="true"><Icon /></span>
                                <span className="transaction-name">
                                  {tx.label === 'Execution' ? 'Payment' : tx.label === 'Funding' ? 'Funds set aside' : tx.label}
                                  {!tx.success && <small>Failed</small>}
                                </span>
                                <TxLink hash={tx.hash} label={'Open ' + tx.label.toLowerCase() + ' transaction'} />
                              </li>
                            )
                          })}
                        </ul>
                      )}
                      {(links.partial || !links.links.length) && (
                        <p className="receipt-message">Some transaction links are unavailable.</p>
                      )}
                    </>
                  )}
                </section>
                <section className="card receipt-panel receipt-tools" aria-labelledby="receipt-tools-heading">
                  <div className="receipt-panel-head">
                    <h2 id="receipt-tools-heading">Receipt tools</h2>
                  </div>
                  {data.status === 'Executed' && (
                    <ComparePayments key={data.id} payments={data.rows.map(([address, n]) => ({ address, amount: exact(n) }))} asset="USDC" />
                  )}
                  <details className="receipt-network">
                    <summary>
                      <span>Network details</span>
                      <span className="receipt-network-name">Stellar Testnet</span>
                    </summary>
                    <dl>
                      <div><dt>Payout ID</dt><dd><CopyText value={data.id} label="payout ID" /></dd></div>
                      <div><dt>Payout contract</dt><dd><CopyText value={contract} label="payout contract ID" /></dd></div>
                      <div><dt>Ledger checked</dt><dd>{data.ledger.toLocaleString()}</dd></div>
                    </dl>
                  </details>
                </section>
              </div>
            </div>
          </div>
        )}
      </main>
      <ViewerFooter />
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
