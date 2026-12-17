import { createRoot } from 'react-dom/client'
import { useEffect } from 'react'
import '@fontsource-variable/inter'
import '../src/style.css'
import './viewer.css'
import './support.css'
import { ViewerHeader } from './ViewerHeader'
import { ViewerFooter } from './ViewerFooter'
import { HelpPage, helpSections } from './SupportHelp'
import { DocsPage, docsSections } from './SupportDocs'

const page = document.body.dataset.page === 'docs' ? 'docs' : 'help'
const sections = page === 'docs' ? docsSections : helpSections

function Support() {
  useEffect(() => {
    function openAnchor() {
      const target = document.getElementById(window.location.hash.slice(1))
      if (!target) return
      if (target instanceof HTMLDetailsElement) target.open = true
      target.scrollIntoView({ block: 'start' })
    }
    openAnchor()
    window.addEventListener('hashchange', openAnchor)
    return () => window.removeEventListener('hashchange', openAnchor)
  }, [])

  const { Hero, Content } = page === 'docs' ? DocsPage : HelpPage
  return (
    <div className="receipt-app">
      <ViewerHeader page={page} />
      <main id="main-content" className="wrap receipt-main support-main" tabIndex={-1}>
        <Hero />
        <div className="support-layout">
          <nav className="support-index" aria-label="On this page">
            <p>On this page</p>
            <ul>
              {sections.map(([id, label]) => <li key={id}><a href={'#' + id}>{label}</a></li>)}
            </ul>
          </nav>
          <div className="support-content"><Content /></div>
        </div>
      </main>
      <ViewerFooter />
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<Support />)
