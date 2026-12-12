import React from 'react'
import ReactDOM from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import App from './App'
import './styles.css'
import './promotions.css'
import './discovery.css'
import './personalization.css'
import './nutrition.css'
import './weekly.css'
import './weekly-extra.css'
import './macro-pills.css'
import './recommendation-controls.css'
import './surfaces.css'
import './bokkort-theme.css'

ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>)
registerSW()

// The app uses system fallbacks until optional web fonts are available.
const fonts = document.createElement('link')
fonts.rel = 'stylesheet'
fonts.media = 'print'
fonts.onload = () => { fonts.media = 'all' }
fonts.href = 'https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Manrope:wght@600;700;800&display=swap'
document.head.append(fonts)
