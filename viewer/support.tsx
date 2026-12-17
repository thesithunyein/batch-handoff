import { createRoot } from 'react-dom/client'
import { useEffect } from 'react'
import { ArrowLeft, ArrowUpRight } from 'lucide-react'
import '@fontsource-variable/inter'
import '../src/style.css'
import './viewer.css'
import { ViewerHeader } from './ViewerHeader'
import { ViewerFooter } from './ViewerFooter'

const repo = 'https://github.com/thesithunyein/batch-handoff'
const testnetTx = 'https://stellar.expert/explorer/testnet/tx/'

const questions = [
  {
    id: 'find-your-id',
    question: 'Where do I find my payout ID?',
    answer: 'Look for a receipt link or payout ID in your payment confirmation. If you don’t have either, ask the sender. A payout ID is a number.',
  },
  {
    id: 'wallet',
    question: 'Do I need a wallet or an account?',
    answer: 'No. Anyone with the receipt link or payout ID can look it up. The viewer shows payment records and cannot move funds.',
  },
  {
    id: 'payment-status',
    question: 'What does the payment status mean?',
    answer: 'Paid means the test payments were sent. Waiting to be sent means funds are set aside. Cancelled means funds were returned. Expired means the deadline passed before payment.',
  },
  {
    id: 'test-payments',
    question: 'Is this real money?',
    answer: 'No. This viewer shows test USDC on Stellar Testnet. Both are used to try the payment flow without moving real money.',
  },
  {
    id: 'missing-receipt',
    question: 'What if I can’t find a receipt?',
    answer: 'Check that you copied the entire receipt link or payout ID. If it still doesn’t appear, ask the sender to confirm it. If the viewer couldn’t connect, try again later.',
  },
  {
    id: 'download-payments',
    question: 'Can I save a payment record?',
    answer: 'Open a paid receipt and choose Download CSV. The file lists each payment address, exact amount, and test network. The filename contains the payout ID.',
  },
]

const proofs = [
  {
    title: 'Open a paid receipt',
    href: '/?batch=14790385164248516495',
    description: 'Three payments of 2, 3, and 4 test USDC. Open Payment activity for the funding and payment links.',
  },
  {
    title: 'Inspect a blocked second payment',
    href: testnetTx + '659fdd62bfbdff855e7eafd78715636659b83a81d78c40383d38c07c075bad1f',
    description: 'A submitted transaction failed after the payout had already been sent.',
  },
  {
    title: 'Inspect a payout that rolled back',
    href: testnetTx + 'c6d23f286aefa5ec3da87eafc793ba325368f55df485aa41724c47ac9ef1aab4',
    description: 'The last recipient could not receive USDC. All three payments failed together and the funds stayed in escrow.',
  },
]

const guides = [
  { title: 'Setup and development', path: '/blob/main/docs/development.md', description: 'Run the app locally and see how the two payout roles work.' },
  { title: 'Testnet evidence', path: '/blob/main/docs/evidence.md', description: 'Inspect the contracts, paid receipts, refunds, and failed transactions.' },
  { title: 'Deploy the receipt viewer', path: '/blob/main/docs/viewer.md', description: 'Build and host the read-only viewer.' },
  { title: 'Source code', path: '', description: 'Browse the application, contracts, and verification scripts.' },
]

function HelpPage() {
  useEffect(() => {
    const anchor = location.hash.slice(1)
    if (questions.some(({ id }) => id === anchor))
      document.getElementById(anchor)?.scrollIntoView({ block: 'start' })
  }, [])

  return (
    <>
      <h1>Help with receipts</h1>
      <p className="support-lead">Find a payment and understand what its receipt shows.</p>
      <section className="card support-card" aria-labelledby="how-it-works">
        <h2 id="how-it-works">How it works</h2>
        <ol className="support-steps">
          <li><strong>Get a receipt link or payout ID.</strong><p>Ask the person or team who sent the payment.</p></li>
          <li><strong>Open the receipt.</strong><p>Open the link directly or paste the ID into the lookup.</p></li>
          <li><strong>Check the payment.</strong><p>Read the status, total, and amounts for each recipient.</p></li>
        </ol>
      </section>
      <section className="card support-card support-faq" aria-labelledby="faq">
        <h2 id="faq">Frequently asked questions</h2>
        {questions.map(({ id, question, answer }) => (
          <details key={id} id={id} open={location.hash === '#' + id || undefined}>
            <summary>{question}</summary>
            <p>{answer}</p>
          </details>
        ))}
      </section>
    </>
  )
}

function DocsPage() {
  return (
    <>
      <h1>Developer docs</h1>
      <p className="support-lead">Build, verify, or host Batch Handoff.</p>
      <section className="card support-card support-proof" aria-labelledby="verify-payments">
        <h2 id="verify-payments">Verify on Stellar</h2>
        <ul className="support-guides">
          {proofs.map(({ title, href, description }) => (
            <li key={title}>
              <a href={href}>
                <span><strong>{title}</strong><span className="guide-description">{description}</span></span>
                <ArrowUpRight aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
      </section>
      <ul className="card support-guides">
        {guides.map(({ title, path, description }) => (
          <li key={title}>
            <a href={repo + path}>
              <span><strong>{title}</strong><span className="guide-description">{description}</span></span>
              <ArrowUpRight aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>
    </>
  )
}

const page = document.body.dataset.page === 'docs' ? 'docs' : 'help'
createRoot(document.getElementById('root')!).render(
  <div className="receipt-app">
    <ViewerHeader page={page} />
    <main className="wrap receipt-main support-main">
      <a className="support-back" href="/"><ArrowLeft aria-hidden="true" />Check a payment</a>
      {page === 'docs' ? <DocsPage /> : <HelpPage />}
    </main>
    <ViewerFooter />
  </div>,
)
