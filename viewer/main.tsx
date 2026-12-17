import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowUpRight,
  CheckCircle2,
  Search,
  Link2,
  ShieldCheck,
} from 'lucide-react'
import '@fontsource-variable/inter'
import '../src/style.css'
import './viewer.css'
import icon from '../public/icon.svg'
import {
  contract,
  explorer,
  history as transactions,
  receipt,
  sample,
} from './ledger'

const initial = new URLSearchParams(location.search).get('batch') ?? sample
function amount(n: bigint) {
  const part = (n % 10000000n).toString().padStart(7, '0')
  return (
    (n / 10000000n).toLocaleString('en-US') +
    '.' +
    part.slice(0, 2) +
    part.slice(2).replace(/0+$/, '')
  )
}
function App() {
  const request = useRef(0)
  const [id, setId] = useState(initial)
  const [data, setData] = useState<Awaited<ReturnType<typeof receipt>>>()
  const [links, setLinks] = useState<Awaited<ReturnType<typeof transactions>>>()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [copied, setCopied] = useState(false)
  async function load(raw: string) {
    const seq = ++request.current
    setError('')
    setData(undefined)
    setLinks(undefined)
    setCopied(false)
    setLoading(false)
    if (!/^\d{1,20}$/.test(raw.trim()) || BigInt(raw) >= 2n ** 64n) {
      setError('Enter a numeric batch ID between 0 and 18446744073709551615.')
      return
    }
    const n = String(BigInt(raw))
    setId(n)
    setLoading(true)
    window.history.replaceState(null, '', '?batch=' + n)
    try {
      const batch = await receipt(n)
      if (request.current !== seq) return
      setData(batch)
      setLoading(false)
      const result = await transactions(n)
      if (request.current === seq) setLinks(result)
    } catch (e) {
      if (request.current === seq) {
        setError((e as Error).message)
        setLoading(false)
      }
    }
  }
  useEffect(() => {
    void load(initial)
  }, [])
  return (
    <>
      <header>
        <div className="wrap bar">
          <div className="brand">
            <img src={icon} alt="" />
            Batch Handoff
          </div>
          <span className="role">Receipts</span>
          <div className="spacer" />
          <div className="mode">
            <i />
            STELLAR TESTNET
          </div>
        </div>
      </header>
      <main className="wrap">
        <div className="intro">
          <div>
            <h1>Verify a payout</h1>
            <p>
              Look up a batch on the published Circle USDC contract. No wallet
              required.
            </p>
          </div>
        </div>
        <form
          className="lookup card"
          onSubmit={(e) => {
            e.preventDefault()
            void load(id)
          }}
        >
          <label htmlFor="id">Batch ID</label>
          <input
            id="id"
            inputMode="numeric"
            autoComplete="off"
            value={id}
            onChange={(e) => setId(e.target.value)}
            placeholder="Enter a batch ID"
          />
          <button className="primary" disabled={loading || !id.trim()}>
            <Search />
            {loading ? 'Checking…' : 'Look up'}
          </button>
          <button type="button" className="text" onClick={() => load(sample)}>
            Use example
          </button>
        </form>
        {error && (
          <div role="alert" className="notice">
            {error}
          </div>
        )}
        {data && (
          <div className="grid">
            <section>
              <div className="card list">
                <div className="head">
                  <h2>Batch {data.id}</h2>
                  <div className="spacer" />
                  <button
                    onClick={async () => {
                      await navigator.clipboard.writeText(location.href)
                      setCopied(true)
                    }}
                  >
                    <Link2 />
                    {copied ? 'Copied' : 'Copy link'}
                  </button>
                </div>
                <div className="scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Recipient address</th>
                        <th>USDC</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.rows.map(([address, n], i) => (
                        <tr key={i}>
                          <td>
                            <a
                              href={explorer + 'account/' + address}
                              target="_blank"
                              rel="noreferrer"
                            >
                              <span className={'avatar a' + i}>R{i + 1}</span>
                              <code>{address}</code>
                              <ArrowUpRight />
                            </a>
                          </td>
                          <td>{amount(n)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="foot">
                  <ShieldCheck />
                  Read from ledger {data.ledger.toLocaleString('en-US')}
                </div>
              </div>
              <div className="card links">
                <h2>Transactions</h2>
                {!links ? (
                  <p>Checking Testnet history…</p>
                ) : (
                  <>
                    {links.links.map((t) => (
                      <a
                        className="tx"
                        href={explorer + 'tx/' + t.hash}
                        target="_blank"
                        rel="noreferrer"
                        key={t.hash}
                      >
                        <span>
                          {t.label}
                          {t.success ? '' : ' · Failed'}
                        </span>
                        <code title={t.hash}>
                          {t.hash.slice(0, 10)}…{t.hash.slice(-8)}
                        </code>
                        <ArrowUpRight />
                      </a>
                    ))}
                    {(links.partial || !links.links.length) && (
                      <p>
                        Some transaction links are unavailable. The batch above
                        comes directly from contract storage.
                      </p>
                    )}
                    <p className="hint">
                      Matches from the latest 200 operations per owner and
                      bookkeeper account.
                    </p>
                  </>
                )}
              </div>
            </section>
            <aside className="card">
              <div className="summary">
                <h2>Batch summary</h2>
                <span
                  className={
                    'pill ' + (data.status === 'Executed' ? '' : 'checking')
                  }
                >
                  {data.status === 'Executed' && <CheckCircle2 />}
                  {data.status}
                </span>
              </div>
              <div className="amountLabel">
                {data.status === 'Executed'
                  ? 'Total paid'
                  : data.status === 'Cancelled'
                    ? 'Total refunded'
                    : 'Batch total'}
              </div>
              <div className="amount">
                {amount(data.total)} <span>USDC</span>
              </div>
              <div className="pair">
                Recipients<b>{data.rows.length}</b>
              </div>
              <div className="pair">
                Expiry
                <b>
                  {new Date(data.expiry).toLocaleString(undefined, {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </b>
              </div>
              <hr />
              <a
                href={explorer + 'contract/' + contract}
                target="_blank"
                rel="noreferrer"
              >
                View contract <ArrowUpRight />
              </a>
              <code className="contract">{contract}</code>
            </aside>
          </div>
        )}
      </main>
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
