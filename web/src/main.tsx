import '@fontsource/lilita-one'
import '@fontsource-variable/nunito'
import '@fontsource/young-serif'
import '@fontsource-variable/jetbrains-mono'
import './ui/base.css'
import './ui/screens.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import { ErrorBoundary } from './ui/ErrorBoundary.tsx'

createRoot(document.getElementById('root')!).render(<StrictMode><ErrorBoundary><App /></ErrorBoundary></StrictMode>)
