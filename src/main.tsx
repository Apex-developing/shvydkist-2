import { createRoot } from 'react-dom/client'
import { App } from './App'
import { supabaseBackend } from './supabase'
import * as kit from './trainer'
import './style.css'
void navigator.storage?.persist?.().catch(() => {})
createRoot(document.getElementById('root')!).render(<App backend={supabaseBackend('trainer')} persist kit={kit} />)
