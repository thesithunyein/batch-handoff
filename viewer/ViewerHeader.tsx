import { BrandMark, TestMode } from '../src/product'

const pages = [
  { id: 'receipts', label: 'Receipts', href: '/' },
  { id: 'help', label: 'Help', href: '/help/' },
] as const

export function ViewerHeader({ page }: { page: 'receipts' | 'help' | 'docs' }) {
  return (
    <header className="receipt-header">
      <div className="wrap bar">
        <a className="receipt-home" href="/" aria-label="Batch Handoff receipts">
          <BrandMark decorative />
        </a>
        <nav className="receipt-nav" aria-label="Main">
          {pages.map(({ id, label, href }) => (
            <a key={id} href={href} aria-current={page === id ? 'page' : undefined}>
              {label}
            </a>
          ))}
        </nav>
        <div className="spacer" />
        <TestMode label="Test payments" />
      </div>
    </header>
  )
}
