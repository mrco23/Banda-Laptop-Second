import { Link } from 'react-router'
import Icon from '../components/Icon.jsx'

export default function NotFoundPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-[#f3f7fc] p-6 text-center">
      <div>
        <p className="text-xs font-extrabold tracking-[1.5px] text-[#1769e0]">404</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#0a1d3b]">Halaman tidak ditemukan</h1>
        <p className="mt-2 text-sm text-slate-500">Alamat yang Anda buka tidak tersedia.</p>
        <Link to="/" className="detail-button mx-auto mt-6 w-fit">
          Kembali ke Beranda <Icon name="arrow" size={16} />
        </Link>
      </div>
    </main>
  )
}
