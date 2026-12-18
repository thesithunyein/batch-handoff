import { useState } from 'react'
import { ArrowRight, ArrowUpRight, Braces, Check, Code2, Copy, LockKeyhole, Send, ShieldCheck } from 'lucide-react'
import { CopyText } from '../src/product'
import { batch, account } from '../docs/proof/payout-deployment.json'
import { usdcSac } from '../stellar-toolchain.json'

const repo = 'https://github.com/thesithunyein/batch-handoff'
const source = repo + '/blob/main/'
const explorer = 'https://stellar.expert/explorer/testnet/'
const paidReceipt = '/?batch=5115447304648815714'
const proofs = [
  { title: 'Open the Varial payout receipt', href: paidReceipt, outcome: 'Paid', description: 'The owner and bookkeeper signed in Varial. The receipt links to both transactions and shows the three test USDC payments.' },
  { title: 'Inspect a blocked second payment', href: explorer + 'tx/659fdd62bfbdff855e7eafd78715636659b83a81d78c40383d38c07c075bad1f', outcome: 'Rejected on-chain', description: 'A second execution was signed and submitted. Stellar recorded the failure and the recipient balances stayed the same.' },
  { title: 'Inspect a payout that rolled back', href: explorer + 'tx/c6d23f286aefa5ec3da87eafc793ba325368f55df485aa41724c47ac9ef1aab4', outcome: 'Rejected on-chain', description: 'The last recipient could not receive USDC. Earlier transfers rolled back, and the owner later recovered the funds.' },
]

const contracts = [
  ['Payout contract', batch],
  ['OpenZeppelin smart account', account],
  ['Circle Testnet USDC', usdcSac],
] as const

export const docsSections = [
  ['quickstart', 'Quickstart'],
  ['payout-flow', 'Payout flow'],
  ['verify-payments', 'On-chain evidence'],
  ['viewer-deploy', 'Host the viewer'],
  ['limits', 'Limits and recovery'],
] as const

function Command({ label, value }: { label: string; value: string }) {
  const [feedback, setFeedback] = useState('')

  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setFeedback('Copied')
    } catch {
      setFeedback('Select the command to copy it.')
    }
  }

  return (
    <div className="support-command">
      <div className="support-command-head">
        <span>{label}</span>
        <button type="button" onClick={copy} aria-label={'Copy ' + label.toLowerCase() + ' command'}>
          {feedback === 'Copied' ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
          {feedback === 'Copied' ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre><code>{value}</code></pre>
      {feedback && <span className={feedback === 'Copied' ? 'sr-only' : 'support-command-feedback'} role="status">{feedback}</span>}
    </div>
  )
}

function Hero() {
  return (
    <div className="support-hero">
      <div>
        <span className="support-hero-icon"><Braces aria-hidden="true" /></span>
        <h1>Developer docs</h1>
        <p className="support-lead">Run the payout flow, verify the transactions, and host the read-only viewer.</p>
      </div>
      <div className="support-hero-action">
        <div><Code2 aria-hidden="true" /><strong>From a clean clone</strong></div>
        <p>Use Node.js 24 LTS or 22.12+ in the 22 LTS line.</p>
        <a className="support-action" href="#quickstart">Start here <ArrowRight aria-hidden="true" /></a>
      </div>
    </div>
  )
}

function Content() {
  return (
    <>
      <section className="support-section" aria-labelledby="quickstart">
        <h2 id="quickstart">Quickstart</h2>
        <p>Use macOS, Linux, or Windows with Node.js, npm, a browser, and internet access. This path creates isolated Testnet identities, so you can run it without the project’s keys or a wallet extension.</p>
        <Command label="Run locally" value={`git clone ${repo}.git
cd batch-handoff
npm run demo:fresh`} />
        <p>Allow a few minutes on the first run for packages and Testnet setup. Open the local address printed in the terminal, then use the preloaded sample.</p>
        <ol className="support-steps">
          <li><strong>Approve and lock funds.</strong><p>Wait for three Ready rows, approve, and save the payout ID.</p></li>
          <li><strong>Send payments.</strong><p>Switch to Send. Check the amount and recipients, then send. The receipt should show three payments totaling 9 Test USD.</p></li>
          <li><strong>Check the repeat.</strong><p>Choose Send again. Expect Already paid. This repeat is checked in simulation, before a transaction is submitted.</p></li>
        </ol>
        <p>Test USD is a self-issued asset for the local run. The public receipt viewer reads the separate Circle Testnet USDC deployment.</p>
      </section>

      <section className="support-section" aria-labelledby="payout-flow">
        <h2 id="payout-flow">How the payout works</h2>
        <div className="support-detail-grid">
          <div className="card">
            <h3><LockKeyhole aria-hidden="true" />Owner approves</h3>
            <p>The contract holds the exact amounts approved by the owner. The owner can recover funds before execution.</p>
          </div>
          <div className="card">
            <h3><Send aria-hidden="true" />Bookkeeper releases</h3>
            <p>The delegated signer authorizes execution through an OpenZeppelin smart account. The contract pays the stored recipients in a single transaction.</p>
          </div>
        </div>
        <p>OpenZeppelin 0.8.0 scopes the delegation by contract address. The payout contract separately enforces the owner’s authority to fund and cancel and the smart account’s authority to execute. Execution rolls back if any transfer fails.</p>
        <a className="support-link" href={source + 'contracts/batch/src/lib.rs'}>Read the payout contract <ArrowUpRight aria-hidden="true" /></a>
      </section>

      <section className="support-section" aria-labelledby="verify-payments">
        <h2 id="verify-payments">Verify on Stellar</h2>
        <p>These links point to the published Testnet deployment. The two rejected cases below were submitted to the ledger.</p>
        <ul className="card support-proof-list">
          {proofs.map(({ title, href, outcome, description }) => (
            <li key={title}>
              <a href={href}>
                <span><strong>{title}</strong><span className="support-proof-description">{description}</span></span>
                <span className="support-proof-outcome">{outcome}</span>
                <ArrowUpRight aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
        <h3 className="support-subtitle">Published contract IDs</h3>
        <dl className="card support-contracts">
          {contracts.map(([label, id]) => (
            <div key={id}>
              <dt>{label}</dt>
              <dd>
                <CopyText value={id} label={label.toLowerCase() + ' ID'} />
                <a className="icon" href={explorer + 'contract/' + id} aria-label={'Open ' + label + ' in Stellar Expert'}><ArrowUpRight aria-hidden="true" /></a>
              </dd>
            </div>
          ))}
        </dl>
        <a className="support-link" href={source + 'docs/evidence.md'}>See balances and diagnostics <ArrowUpRight aria-hidden="true" /></a>
      </section>

      <section className="support-section" aria-labelledby="viewer-deploy">
        <h2 id="viewer-deploy">Host the read-only viewer</h2>
        <p>Run these commands from the repository root. The preview prints a local URL on port 4174.</p>
        <Command label="Build and preview" value={'npm ci\nnpm run build:viewer\nnpm run preview:viewer'} />
        <p>For Vercel, import the repository with the Vite preset and use <code>viewer-dist</code> as the output directory. The repository’s <code>vercel.json</code> provides the build and routing settings. The viewer requires no secrets or signing service.</p>
        <a className="support-link" href={source + 'docs/viewer.md'}>Read the deployment guide <ArrowUpRight aria-hidden="true" /></a>
      </section>

      <section className="support-section" aria-labelledby="limits">
        <h2 id="limits">Limits and recovery</h2>
        <dl className="support-statuses card support-limits">
          <div><dt>Confirmation interrupted</dt><dd>Reopen the payout and use Refresh status before sending again.</dd></div>
          <div><dt>Testnet dependencies</dt><dd>The local flow needs working Testnet services and the pinned contract builds. Run the same setup command again after a temporary outage.</dd></div>
          <div><dt>Wallet verification</dt><dd>Both roles signed the same Testnet payout in Varial. <a href={paidReceipt}>Open the verified receipt</a>.</dd></div>
          <div><dt>Receipt history</dt><dd>The viewer searches up to 200 recent operations per source account for transaction links. Older links can be missing even while the payout record is available.</dd></div>
        </dl>
        <div className="support-callout">
          <ShieldCheck aria-hidden="true" />
          <div><strong>Run the checks locally</strong><p>Use the repository guide for unit tests and the Testnet verification commands.</p></div>
          <a className="support-link" href={source + 'docs/development.md'}>Developer guide <ArrowUpRight aria-hidden="true" /></a>
        </div>
      </section>
    </>
  )
}

export const DocsPage = { Hero, Content }
