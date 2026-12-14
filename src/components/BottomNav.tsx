import { Gauge, Home, List, PieChart, Plus } from 'lucide-react'
import type { TabId } from '../types'

interface BottomNavProps {
  activeTab: TabId
  onSelectTab: (tab: TabId) => void
  onAddClick: () => void
}

export function BottomNav({ activeTab, onSelectTab, onAddClick }: BottomNavProps) {
  return (
    <div className="bottom-dock-wrap">
      <nav className="bottom-pill" aria-label="Navegación principal">
        <button
          type="button"
          className={`bottom-tab ${activeTab === 'home' ? 'active' : ''}`}
          onClick={() => onSelectTab('home')}
          aria-label="Inicio"
        >
          <Home size={21} strokeWidth={activeTab === 'home' ? 2.3 : 1.8} />
        </button>

        <button
          type="button"
          className={`bottom-tab ${activeTab === 'movements' ? 'active' : ''}`}
          onClick={() => onSelectTab('movements')}
          aria-label="Movimientos"
        >
          <List size={21} strokeWidth={activeTab === 'movements' ? 2.3 : 1.8} />
        </button>

        <button
          type="button"
          className={`bottom-tab ${activeTab === 'coach' ? 'active' : ''}`}
          onClick={() => onSelectTab('coach')}
          aria-label="Semáforo y recomendaciones"
        >
          <Gauge size={21} strokeWidth={activeTab === 'coach' ? 2.3 : 1.8} />
        </button>

        <button
          type="button"
          className={`bottom-tab ${activeTab === 'analytics' ? 'active' : ''}`}
          onClick={() => onSelectTab('analytics')}
          aria-label="Analítica y metas"
        >
          <PieChart size={21} strokeWidth={activeTab === 'analytics' ? 2.3 : 1.8} />
        </button>
      </nav>

      <button
        type="button"
        className="fab-add"
        onClick={onAddClick}
        aria-label="Agregar movimiento"
      >
        <Plus size={24} strokeWidth={1.9} />
      </button>
    </div>
  )
}
