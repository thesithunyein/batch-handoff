import { CircleAlert, X } from 'lucide-react'

export function WalletNotice({ error, onDismiss, onRetry, retryDisabled }: {
  error: string
  onDismiss: () => void
  onRetry: () => void
  retryDisabled: boolean
}) {
  const missing = error.startsWith('Install or unlock Varial')
  const title = missing ? 'Varial couldn’t connect' : 'Wallet connection failed'
  const message = missing
    ? 'Open and unlock Varial in this browser, then try again.'
    : error === 'Wallet access was declined.'
      ? 'Try again and approve the connection in Varial.'
      : error

  return (
    <div className="wallet-notice">
      <CircleAlert className="wallet-notice-icon" aria-hidden="true" />
      <div className="wallet-notice-body">
        <div role="alert">
          <strong>{title}</strong>
          <p>{message}</p>
        </div>
        <div className="wallet-notice-actions">
          <button type="button" className="text" disabled={retryDisabled} onClick={onRetry}>Try again</button>
          {missing && <a href="https://varialwallet.com/" target="_blank" rel="noreferrer">Get Varial</a>}
        </div>
      </div>
      <button type="button" className="wallet-notice-dismiss" aria-label="Dismiss wallet notification" onClick={onDismiss}>
        <X aria-hidden="true" />
      </button>
    </div>
  )
}
