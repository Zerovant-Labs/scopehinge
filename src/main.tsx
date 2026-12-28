import '@fontsource-variable/dm-sans'
import '@fontsource-variable/fraunces'
import '@fontsource/dm-mono/400.css'
import '@fontsource/dm-mono/500.css'
import './styles.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'

const rootEl = document.getElementById('root')
if (!rootEl) {
  throw new Error('Root element missing')
}

createRoot(rootEl).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
