import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'

console.log('🎓 Main.jsx - Loading ATTENDANCE MANAGEMENT SYSTEM v2.0')

const rootElement = document.getElementById('root')
console.log('Root element found:', rootElement ? 'SUCCESS' : 'FAILED')

if (!rootElement) {
  console.error('Root element not found!')
} else {
  const root = createRoot(rootElement)
  console.log('🎓 Creating React root and rendering ATTENDANCE APP')
  
  root.render(
    <StrictMode>
      <App />
    </StrictMode>
  )
  console.log('🎓 Attendance Management System rendered successfully!')
}
