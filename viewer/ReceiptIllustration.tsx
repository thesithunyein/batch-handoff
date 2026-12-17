import { ArrowUpRight, Check, ReceiptText } from 'lucide-react'
import { BrandMark } from '../src/product'

export function ReceiptIllustration() {
  return (
    <div className="receipt-illustration" aria-hidden="true">
      <svg className="scene-orbits" viewBox="0 0 540 500" preserveAspectRatio="xMidYMid slice">
        <defs>
          <pattern id="receipt-grid" width="36" height="36" patternUnits="userSpaceOnUse">
            <path d="M36 0H0v36" fill="none" stroke="currentColor" strokeWidth="1" />
          </pattern>
        </defs>
        <path d="M0 0h540v500H0z" fill="url(#receipt-grid)" opacity=".2" />
        <g fill="none" stroke="currentColor" opacity=".48">
          <ellipse cx="271" cy="247" rx="183" ry="119" transform="rotate(-27 271 247)" />
          <ellipse cx="271" cy="247" rx="224" ry="152" transform="rotate(-27 271 247)" />
          <path d="M51 128h84m-42-42v84M452 387h40m-20-20v40" />
        </g>
        <g fill="currentColor"><circle cx="425" cy="108" r="4" /><circle cx="98" cy="356" r="4" /></g>
      </svg>
      <div className="card-scene">
        <div className="scene-shadow" />
        <div className="scene-object scene-object-back">
          <div className="scene-surface scene-back">
            <span className="scene-symbol"><ArrowUpRight /></span>
            <span className="scene-card-mark" />
          </div>
        </div>
        <div className="scene-object scene-object-front">
          <div className="scene-surface scene-front">
            <div className="scene-card-header"><BrandMark decorative /><span>Receipt</span></div>
            <div className="scene-stamp"><ReceiptText /></div>
            <div className="scene-card-lines"><i /><i /><i /></div>
            <span className="scene-confirmation"><Check /> Verified</span>
          </div>
        </div>
      </div>
    </div>
  )
}
