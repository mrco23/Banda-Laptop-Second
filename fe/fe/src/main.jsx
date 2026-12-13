import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router'
import './index.css'
import { router } from './router.jsx'
import { UnitsProvider } from './store/UnitsContext.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <UnitsProvider>
      <RouterProvider router={router} />
    </UnitsProvider>
  </StrictMode>,
)
