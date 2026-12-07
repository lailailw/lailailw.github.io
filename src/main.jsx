import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './styles.css'

// SVG filters inside backdrop-filter only work in Chromium: enable the glass refraction there
if (navigator.userAgentData?.brands?.some((b) => /Chromium/.test(b.brand))) document.documentElement.classList.add('lg-refract')

createRoot(document.getElementById('root')).render(<App />)
