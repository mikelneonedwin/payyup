import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from '@tanstack/react-router'
import { registerSW } from 'virtual:pwa-register'
import { FinanceProvider } from './store/finance'
import { ThemeProvider } from './store/theme'
import { router } from './router'
import './index.css'

registerSW({ immediate: true })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <FinanceProvider>
        <RouterProvider router={router} />
      </FinanceProvider>
    </ThemeProvider>
  </StrictMode>,
)
