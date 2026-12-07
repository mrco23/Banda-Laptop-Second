import { createBrowserRouter } from 'react-router'
import AdminLayout from './components/admin/AdminLayout.jsx'
import SiteLayout from './components/SiteLayout.jsx'
import AdminDashboardPage from './pages/AdminDashboardPage.jsx'
import AdminProductsPage from './pages/AdminProductsPage.jsx'
import AdminSettingsPage from './pages/AdminSettingsPage.jsx'
import AdminUnitFormPage from './pages/AdminUnitFormPage.jsx'
import HomePage from './pages/HomePage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import NotFoundPage from './pages/NotFoundPage.jsx'
import UnitDetailPage from './pages/UnitDetailPage.jsx'

export const router = createBrowserRouter([
  {
    element: <SiteLayout />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/unit/:id', element: <UnitDetailPage /> },
    ],
  },
  { path: '/login', element: <LoginPage /> },
  {
    // TODO: guard with real authentication once the backend exists.
    path: '/admin',
    element: <AdminLayout />,
    children: [
      { index: true, element: <AdminDashboardPage /> },
      { path: 'produk', element: <AdminProductsPage /> },
      { path: 'produk/baru', element: <AdminUnitFormPage /> },
      { path: 'produk/:id/edit', element: <AdminUnitFormPage /> },
      { path: 'pengaturan', element: <AdminSettingsPage /> },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
])
