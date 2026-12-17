import { useId, useRef, useState } from 'react'
import { FileCheck2, Upload } from 'lucide-react'
import { comparePayoutCsv } from './payout-csv'
import { CopyText } from './product'
import './compare-payments.css'

type Props = {
  payments: Parameters<typeof comparePayoutCsv>[1]
  asset: string
  approved?: boolean
}

export function ComparePayments({ payments, asset, approved = false }: Props) {
  const helpId = useId()
  const input = useRef<HTMLInputElement>(null)
  const revision = useRef(0)
  const [result, setResult] = useState<ReturnType<typeof comparePayoutCsv>>()
  const [error, setError] = useState('')

  function clear() {
    revision.current++
    setResult(undefined)
    setError('')
  }

  async function compare(file: File) {
    clear()
    const current = revision.current
    try {
      if (file.size > 64 * 1024) throw Error('Choose a CSV smaller than 64 KB.')
      const next = comparePayoutCsv(await file.text(), payments)
      if (revision.current === current) setResult(next)
    } catch (failure) {
      if (revision.current === current)
        setError(failure instanceof Error ? failure.message : 'Could not open this CSV.')
    }
  }

  return (
    <details className="card compare-payments" onToggle={(event) => {
      if (!event.currentTarget.open) clear()
    }}>
      <summary><FileCheck2 aria-hidden="true" />Compare with your payout file</summary>
      <div className="compare-body">
        <p id={helpId}>
          {approved ? 'Check the approved amounts before sending.' : 'Check each payment against your original CSV.'}
          {' Your file stays in this browser.'}
        </p>
        <input
          ref={input}
          hidden
          aria-label="Payout CSV"
          type="file"
          accept=".csv,text/csv"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0]
            event.currentTarget.value = ''
            if (file) void compare(file)
          }}
        />
        <div className="compare-actions">
          <button type="button" className="secondary" aria-describedby={helpId} onClick={() => input.current?.click()}>
            <Upload aria-hidden="true" />{result ? 'Choose another CSV' : 'Choose CSV'}
          </button>
          {result && <button type="button" onClick={clear}>Clear comparison</button>}
        </div>
        {error && <p className="notice" role="alert">{error}</p>}
        {result && (
          <>
            <p className="compare-result" role="status">
              <strong>{result.complete ? 'All payments match' : 'Review the differences'}</strong>
              <span>{result.matched} of {result.planned.length} file rows match by address and amount.</span>
            </p>
            <table>
              <thead><tr><th scope="col">Payment</th><th scope="col">Amount</th><th scope="col">Result</th></tr></thead>
              <tbody>
                {result.planned.map((row, i) => (
                  <tr key={i}>
                    <td><strong>{row.name}</strong><CopyText value={row.address} label="payment address" /></td>
                    <td>{row.amount} <small>{asset}</small></td>
                    <td>{row.matched ? 'Matched' : 'Only in file'}</td>
                  </tr>
                ))}
                {result.unmatched.map((row, i) => (
                  <tr key={'paid-' + i}>
                    <td><CopyText value={row.address} label="payment address" /></td>
                    <td>{row.amount} <small>{asset}</small></td>
                    <td>{approved ? 'Only in payout' : 'Only on receipt'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>
    </details>
  )
}
