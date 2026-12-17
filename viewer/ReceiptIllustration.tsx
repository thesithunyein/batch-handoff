import { Check, Link2 } from 'lucide-react'
import { BrandMark } from '../src/product'

export function ReceiptIllustration() {
  return (
    <div className="receipt-illustration" aria-hidden="true">
      <div className="card-scene">
        <div className="scene-shadow" />
        <div className="scene-object scene-object-back">
          <div className="scene-surface scene-back">
            <span className="scene-symbol"><Link2 /></span>
            <span className="scene-caption">Payment record</span>
          </div>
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
