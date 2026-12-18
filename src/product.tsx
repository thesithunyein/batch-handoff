import { useState } from 'react'
import brandMarkUrl from '../public/icon.svg?no-inline'
import usdcUrl from '../public/usdc.svg?no-inline'
import { ArrowUpRight, Check, Copy } from 'lucide-react'

export const testHint = 'Payments use test funds on Stellar Testnet. No real money moves.'
export const short = (value: string) =>
  value.length > 12 ? value.slice(0, 4) + '…' + value.slice(-4) : value

export function BrandMark({ decorative = false }: { decorative?: boolean }) {
  return <img className="brand-mark" src={brandMarkUrl} alt={decorative ? '' : 'Batch Handoff'} width={36} height={36} />
}
export function UsdcBadge() {
  return <span className="usdc-badge"><img src={usdcUrl} alt="" width={32} height={32} /><span>USDC</span></span>
}
export function TestMode({ label = 'Test mode' }: { label?: string }) {
  return <span className="mode" title={testHint} tabIndex={0}><i aria-hidden="true"/>{label}<span className="test-tip" role="tooltip">{testHint}</span></span>
}
export function Currency({ testAsset = false }: { testAsset?: boolean }) {
  return testAsset
    ? <span className="currency-test" title={testHint} tabIndex={0}>Test USD<span className="test-tip" role="tooltip">{testHint}</span></span>
    : <UsdcBadge />
}
export function statusLabel(status: string) {
  return ({ Pending: 'Ready', Executed: 'Paid', Confirming: 'Checking' } as Record<string,string>)[status] ?? status
}
export function CopyText({value, full = false, label = 'value'}: {value:string; full?:boolean; label?:string}) {
  const [message,setMessage] = useState('')
  return <button type="button" className="copy" aria-label={'Copy ' + label + ' ' + (full ? value : short(value))}
    onClick={async () => {
      try { await navigator.clipboard.writeText(value); setMessage('Copied') }
      catch { setMessage('Copy unavailable') }
    }}>
    <span>{full ? value : short(value)}</span>{message==='Copied'?<Check/>:<Copy/>}
    <span className="sr-only" role="status">{message}</span>
  </button>
}
export function TxLink({ hash, label = 'Open transaction' }: {hash:string; label?:string}) {
  return <span className="tx-ref"><CopyText value={hash} label="transaction ID"/>
    <a className="icon" aria-label={label} href={'https://stellar.expert/explorer/testnet/tx/'+hash} target="_blank" rel="noreferrer"><ArrowUpRight/></a>
  </span>
}
export function Details({ lines }: { lines: string[] }) {
  return <details className="details"><summary>Details</summary><ul>{lines.map((line,i)=><li key={i}>{line}</li>)}</ul></details>
}
export function ErrorNotice({ error }: { error: string }) {
  const recipient = error.match(/^Recipient (\d+)/)?.[0]
  let message = 'Something went wrong. Try again.'
  let help = ''
  if (recipient && /trustline/i.test(error)) {
    message = recipient + ' can’t receive USD yet.'
    help = /higher|limit/i.test(error) ? 'Ask them to check their receiving limit.'
      : /Test USD/i.test(error) ? 'Ask them to enable Test USD.' : 'Ask them to add USDC to their wallet.'
  } else if (recipient && /address/i.test(error)) message = recipient + ' needs a valid wallet address.'
  else if (recipient && /amount/i.test(error)) message = recipient + ' needs a valid amount.'
  else if (/future expiry|choose.*date/i.test(error)) message = 'Choose a future date.'
  else if (/insufficient|available balance/i.test(error)) message = 'Your balance is too low.'
  else if (/numeric batch|invalid batch/i.test(error)) message = 'Enter a valid payout ID.'
  else if (/not found|no live batch|#6\)/i.test(error)) message = 'We couldn’t find that payout.'
  else if (/confirmation|before retrying/i.test(error)) message = 'Check the payout status before retrying.'
  else if (/error loading dynamically imported module|failed to fetch dynamically imported module/i.test(error)) {
    message = 'Refresh this page and try again.'
    help = 'Use the same payout ID after refreshing.'
  }
  else if (/wallet|varial/i.test(error)) message = /declined|did not sign/i.test(error) ? 'Wallet approval declined.' : 'Check your wallet and try again.'
  else if (/CSV|rows|columns/i.test(error)) message = 'Check your file against the sample.'
  return <div className="notice"><div role="alert"><strong>{message}</strong>{help&&<p>{help}</p>}</div><Details lines={[error]}/></div>
}
