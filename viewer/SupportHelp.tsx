import { ArrowRight, CircleHelp, FileCheck2, Link2, LockKeyhole, Minus, Plus, Search, Send } from 'lucide-react'

export const helpSections = [
  ['how-it-works', 'Find a receipt'],
  ['receipt-status', 'Read the status'],
  ['share-receipt', 'Share or save'],
  ['compare-payments', 'Compare payments'],
  ['payout-team', 'For payout teams'],
  ['faq', 'Common questions'],
] as const

const questions = [
  ['find-your-id', 'Where do I find my payout ID?', 'Look in your payment confirmation or ask the sender. The payout ID is a number. You can also ask for the full receipt link.'],
  ['wallet', 'Do I need a wallet or an account?', 'No. Anyone with the receipt link or payout ID can look it up. The receipt page cannot send payments.'],
  ['payment-status', 'Does the deadline tell me when I was paid?', 'The deadline is the last time the bookkeeper could send the payout. Paid on uses the successful payment transaction. If its date is unavailable, use the Payment link when shown or ask the sender for the transaction link.'],
  ['test-payments', 'Is this real money?', 'No. The public viewer shows test USDC on Stellar’s test network. These funds have no monetary value.'],
  ['missing-receipt', 'What if the receipt is missing?', 'Check that you copied the full link or number. Ask the sender whether the payout used the public test USDC deployment. Payouts from a private local setup are visible in that local app.'],
  ['missing-history', 'Why is a transaction link missing?', 'The payment status comes from Stellar. The transaction list uses recent activity and can be incomplete. Try again later or ask the sender for the original transaction link.'],
  ['download-payments', 'Can I save a payment record?', 'Yes. On a paid receipt, choose Download CSV. The file lists each payment address, exact amount, asset, and network. The payout ID is in the filename.'],
  ['names', 'Why are recipients numbered?', 'The payment record uses wallet addresses. Names from the sender’s file stay in their browser. Use a payment address to identify a transfer.'],
] as const

const statuses = [
  ['Paid', 'The payout reached every recipient on the list.'],
  ['Waiting to be sent', 'The owner set aside funds. The bookkeeper still needs to send them.'],
  ['Cancelled', 'The owner recovered the funds before anyone was paid.'],
  ['Expired', 'The deadline passed. The owner can still recover the funds.'],
] as const

function Hero() {
  return (
    <div className="support-hero">
      <div>
        <span className="support-hero-icon"><CircleHelp aria-hidden="true" /></span>
        <h1>Help with receipts</h1>
        <p className="support-lead">Find a payment, check what was sent, and keep a copy for your records.</p>
      </div>
      <div className="support-hero-action">
        <div><Link2 aria-hidden="true" /><strong>Have a receipt link?</strong></div>
        <p>Open it directly or paste it into Receipts.</p>
        <a className="support-action" href="/">Check a payment <ArrowRight aria-hidden="true" /></a>
      </div>
    </div>
  )
}

function Content() {
  return (
    <>
      <section className="support-section" aria-labelledby="how-it-works">
        <h2 id="how-it-works">How it works</h2>
        <ol className="support-steps">
          <li><strong>Get the receipt link or payout ID.</strong><p>Ask the person or team that sent the payment.</p></li>
          <li><strong>Open the receipt.</strong><p>Follow the link or paste the payout ID into Receipts. You can check it without a wallet.</p></li>
          <li><strong>Check the details.</strong><p>Look at the status, total, and amount next to your payment address.</p></li>
        </ol>
      </section>

      <section className="support-section" aria-labelledby="receipt-status">
        <h2 id="receipt-status">Read the status</h2>
        <p>The status at the top describes the whole payout.</p>
        <p>Amount paid is the amount from this payout. Wallet balance is the amount of Testnet USDC currently held, checked when you open the receipt.</p>
        <dl className="support-statuses card">
          {statuses.map(([status, description]) => (
            <div key={status}>
              <dt><span className={'pill ' + (status === 'Paid' ? '' : 'checking')}>{status}</span></dt>
              <dd>{description}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="support-section" aria-labelledby="share-receipt">
        <h2 id="share-receipt">Share or save a receipt</h2>
        <div className="support-detail-grid">
          <div className="card">
            <h3><Link2 aria-hidden="true" />Copy receipt link</h3>
            <p>Anyone with the link can see the payment addresses and amounts. Share it with the people who need the record.</p>
          </div>
          <div className="card">
            <h3><FileCheck2 aria-hidden="true" />Download CSV</h3>
            <p>Save a paid receipt as a spreadsheet file. It records the exact amounts, even when extra decimal places are small.</p>
          </div>
        </div>
      </section>

      <section className="support-section" aria-labelledby="compare-payments">
        <h2 id="compare-payments">Compare payments with your file</h2>
        <ol className="support-steps">
          <li><strong>Open a paid receipt.</strong><p>Choose Compare with your payout file.</p></li>
          <li><strong>Pick the original CSV.</strong><p>Use the same file the owner prepared. The contents stay in this browser.</p></li>
          <li><strong>Review any differences.</strong><p>Only in file and Only on receipt identify rows with no matching address and exact amount.</p></li>
        </ol>
      </section>

      <section className="support-section" aria-labelledby="payout-team">
        <h2 id="payout-team">For owners and bookkeepers</h2>
        <div className="support-detail-grid">
          <div className="card">
            <h3><LockKeyhole aria-hidden="true" />Approve a payout</h3>
            <p>Upload a CSV with name, address, and amount. Fix any blocked rows, choose a deadline, and approve. Send the payout ID to your bookkeeper.</p>
          </div>
          <div className="card">
            <h3><Send aria-hidden="true" />Send an approved payout</h3>
            <p>Look up the payout ID in Send. Use the original file to compare addresses and amounts, then send the approved payments.</p>
          </div>
        </div>
        <p>If confirmation takes longer than expected, use Refresh status before retrying. To recover an unsent payout, the owner can cancel it from Approve.</p>
      </section>

      <section className="support-section" aria-labelledby="faq">
        <h2 id="faq">Common questions</h2>
        <div className="support-faq">
          {questions.map(([id, question, answer]) => (
            <details key={id} id={id}>
              <summary>{question}<span aria-hidden="true"><Plus /><Minus /></span></summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </section>

      <div className="support-callout">
        <Search aria-hidden="true" />
        <div><strong>Ready to check a payout?</strong><p>Have your receipt link or payout ID handy.</p></div>
        <a className="support-link" href="/">Go to Receipts <ArrowRight aria-hidden="true" /></a>
      </div>
    </>
  )
}

export const HelpPage = { Hero, Content }
