import stellarLogo from '../public/stellar-logo.png?no-inline'

export function ViewerFooter() {
  return (
    <footer className="viewer-footer">
      <div className="wrap viewer-footer-inner">
        <span>Batch Handoff</span>
        <img className="stellar-logo" src={stellarLogo} width={72} height={18} alt="Stellar" />
      </div>
    </footer>
  )
}
