import { CircleAlert, X } from 'lucide-react'
import { CopyText } from './product'

export function WalletNotice({ error, role, address, onDismiss, onRetry, retryDisabled }: {
  error: string
  role: 'owner' | 'bookkeeper'
  address: string
  onDismiss: () => void
  onRetry: () => void
  retryDisabled: boolean
}) {
  const missing = error.startsWith('Install or unlock Varial')
  const wrongAccount = error.startsWith('Switch to the registered account ')
  const wrongNetwork = error === 'Switch your wallet to Stellar Testnet.'
  const title = wrongAccount
    ? `Choose the ${role} wallet`
    : wrongNetwork
      ? 'Switch to Stellar Testnet'
      : missing ? 'Varial couldn’t connect' : 'Wallet connection failed'
  const message = missing
    ? 'Open and unlock Varial in this browser, then try again.'
    : wrongAccount
      ? `In Varial, open the account menu and select the registered ${role}.`
      : wrongNetwork
        ? 'Change the network in Varial, then try again.'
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
        {wrongAccount && (
          <div className="wallet-notice-account">
            <span>Wallet address</span>
            <CopyText value={address} label={`${role} wallet address`} />
          </div>
        )}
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
