import { Outlet } from 'react-router-dom'
import { Layers } from 'lucide-react'

export default function Layout() {
  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 px-6 py-3">
        <div className="max-w-7xl mx-auto flex items-center gap-2">
          <Layers className="w-6 h-6 text-blue-500" />
          <span className="text-xl font-bold text-gray-900">AnnoTool</span>
        </div>
      </header>
      <main className="max-w-7xl mx-auto px-6 py-6">
        <Outlet />
      </main>
    </div>
  )
}
