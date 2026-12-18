import viewerIcon from '../public/viewer-icon.svg?no-inline'
import { TestMode } from '../src/product'

const pages = [
  { id: 'receipts', label: 'Receipts', href: '/' },
  { id: 'help', label: 'Help', href: '/help/' },
  { id: 'docs', label: 'Docs', href: '/docs/' },
] as const

export function ViewerHeader({ page }: { page: 'receipts' | 'help' | 'docs' }) {
  return (
    <header className="receipt-header">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <div className="wrap bar">
        <a className="receipt-home" href="/" aria-label="Batch Handoff receipts">
          <img src={viewerIcon} width="36" height="36" alt="" />
        </a>
        <nav className="receipt-nav" aria-label="Main">
          {pages.map(({ id, label, href }) => (
            <a key={id} href={href} aria-current={page === id ? 'page' : undefined}>
              {label}
            </a>
          ))}
        </nav>
        <TestMode />
      </div>
    </header>
  )
}
