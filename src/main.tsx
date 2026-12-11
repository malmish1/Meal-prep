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

registerSW({ immediate: true })
ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>)
