import { Check } from 'lucide-react'
import { BrandMark } from '../src/product'

export function ReceiptIllustration() {
  return (
    <div className="receipt-illustration" aria-hidden="true">
      <svg className="scene-orbits" viewBox="0 0 540 500">
        <circle cx="270" cy="250" r="224" fill="currentColor" />
      </svg>
      <div className="card-scene">
        <div className="scene-shadow" />
        <div className="scene-object scene-object-back">
          <div className="scene-surface scene-back" />
        </div>
        <div className="scene-object scene-object-front">
          <div className="scene-surface scene-front">
            <div className="scene-card-header"><BrandMark decorative /><span>Receipt</span></div>
            <div className="scene-card-lines"><i /><i /><i /></div>
            <span className="scene-confirmation"><Check /> Verified</span>
          </div>
        </div>
      </div>
    </div>
  )
}
