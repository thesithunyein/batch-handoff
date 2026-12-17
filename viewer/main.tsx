import { Wordmark, TestMode, CopyText, TxLink, Details, ErrorNotice, statusLabel } from '../src/product'
import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  CheckCircle2,
  Search,
  Link2,
  ShieldCheck,
} from 'lucide-react'
import '@fontsource-variable/inter'
import '../src/style.css'
import '../src/bookkeeper.css'
import './viewer.css'
import {
  contract,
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
          <Wordmark />
          <span className="role">Receipts</span>
          <div className="spacer" />
          <TestMode />
        </div>
      </header>
      <main className="wrap">
        <div className="intro">
          <div>
            <h1>Check a payout</h1>
            <p>
              See who was paid and when.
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
          <label htmlFor="id">Payout ID</label>
          <input
            id="id"
            inputMode="numeric"
            autoComplete="off"
            value={id}
            onChange={(e) => setId(e.target.value)}
            placeholder="Payout ID"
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
          <ErrorNotice error={error}/>
        )}
        {data && (
          <div className="grid">
            <section>
              <div className="card list">
                <div className="head">
                  <h2>People</h2>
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
                        <th>Wallet</th>
                        <th>Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.rows.map(([address, n], i) => (
                        <tr key={i}>
                          <td>
                            <div className="person"><span className="avatar">R{i + 1}</span><CopyText value={address} label="wallet address"/></div>
                          </td>
                          <td>{amount(n)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="foot">
                  <ShieldCheck />
                  Payout verified
                </div>
              </div>
              <div className="card links">
                <h2>Transactions</h2>
                {!links ? (
                  <p>Finding transactions…</p>
                ) : (
                  <>
                    {links.links.map((t) => (
                      <div className="tx" key={t.hash}>
                        <span>{t.label === 'Execution' ? 'Payment' : t.label}{t.success ? '' : ' · Failed'}</span>
                        <TxLink hash={t.hash} label={'Open '+t.label.toLowerCase()+' transaction'}/>
                      </div>
                    ))}
                    {(links.partial || !links.links.length) && (
                      <p>Some transaction links are unavailable.</p>
                    )}

                  </>
                )}
              </div>
            </section>
            <aside className="card">
              <div className="summary">
                <h2>Summary</h2>
                <span
                  className={
                    'pill ' + (data.status === 'Executed' ? '' : 'checking')
                  }
                >
                  {data.status === 'Executed' && <CheckCircle2 />}
                  {statusLabel(data.status)}
                </span>
              </div>
              <div className="amountLabel">
                {data.status === 'Executed'
                  ? 'Total paid'
                  : data.status === 'Cancelled'
                    ? 'Total refunded'
                    : 'Payout total'}
              </div>
              <div className="amount">
                {amount(data.total)} <span>USD</span>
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
              <Details lines={['Payout ID: '+data.id, 'Contract: '+contract, 'Ledger: '+data.ledger,...data.rows.map(([address])=>address),...(links?.links.map(t=>t.hash) ?? [])]}/>
            </aside>
          </div>
        )}
      </main>
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
