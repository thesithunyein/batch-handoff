import { Check, ClipboardCheck, Send, ShieldCheck } from 'lucide-react'

const steps = [
  { Icon: ClipboardCheck, label: 'Funds approved' },
  { Icon: Send, label: 'Payments sent' },
  { Icon: ShieldCheck, label: 'Receipt verified' },
]

export function ReceiptIllustration() {
  return (
    <div className="receipt-illustration" aria-hidden="true">
      <div className="scene-paper">
        <p>Payment activity</p>
        <ul>
          {steps.map(({ Icon, label }) => (
            <li key={label}>
              <span className="tx-icon"><Icon /></span>
              <span>{label}</span>
              <span className="scene-check"><Check /></span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
