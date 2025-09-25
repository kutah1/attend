import React from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { ToastContainer } from 'react-toastify'
import 'react-toastify/dist/ReactToastify.css'
import './index.css'
import App from './App.jsx'
import { ServiceStatusProvider } from './contexts/ServiceStatusContext'

console.log('🎓 Main.jsx - Loading ATTENDANCE MANAGEMENT SYSTEM v2.0')

const rootElement = document.getElementById('root')
console.log('Root element found:', rootElement ? 'SUCCESS' : 'FAILED')

if (!rootElement) {
  console.error('Root element not found!')
} else {
  const root = createRoot(rootElement)
  console.log('🎓 Creating React root and rendering ATTENDANCE APP')
  
  root.render(
    <React.StrictMode>
      <BrowserRouter>
        <ServiceStatusProvider>
          <App />
          <ToastContainer position="bottom-right" autoClose={5000} />
        </ServiceStatusProvider>
      </BrowserRouter>
    </React.StrictMode>
  )
  console.log('🎓 Attendance Management System rendered successfully!')
}
