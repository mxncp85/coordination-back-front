import { Navigate, NavLink, Route, Routes } from 'react-router-dom'
import Quests from './pages/Quests'
import Members from './pages/Members'
import Equipment from './pages/Equipment'
import Accounts from './pages/Accounts'
import { TeamCompositionPage } from './pages/TeamCompositionPage'
import { useApp } from './context/AppContext'
import { fmt } from './lib'
import './App.css'

// Chemins SVG de la maquette
const navigation = [
  {
    to: '/quetes',
    label: 'Quêtes',
    icon: 'M7 3h10a2 2 0 012 2v14a2 2 0 01-2 2H7a2 2 0 01-2-2V5a2 2 0 012-2zM9 8h6M9 12h6M9 16h4'
  },
  {
    to: '/equipe',
    label: 'Composer une équipe',
    icon: 'M12 4a3 3 0 100 6 3 3 0 000-6zM5 8a2.5 2.5 0 100 5 2.5 2.5 0 000-5zM19 8a2.5 2.5 0 100 5 2.5 2.5 0 000-5zM7 20v-1.5A4.5 4.5 0 0111.5 14h1a4.5 4.5 0 014.5 4.5V20M2 20v-1a3 3 0 013-3M22 20v-1a3 3 0 00-3-3'
  },
  {
    to: '/members',
    label: 'Aventuriers',
    icon: 'M16 20v-1.5a3.5 3.5 0 00-3.5-3.5h-5A3.5 3.5 0 004 18.5V20M10 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM20 20v-1.5a3.5 3.5 0 00-2.5-3.3M15.5 4.2a3.5 3.5 0 010 6.6'
  },
  {
    to: '/equipment',
    label: 'Équipements',
    icon: 'M12 3l8 3v6c0 4.5-3.2 7.8-8 9-4.8-1.2-8-4.5-8-9V6l8-3z'
  },
  {
    to: '/accounts',
    label: 'Trésorerie',
    icon: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v10M9.5 9.5h4a1.5 1.5 0 010 3h-3a1.5 1.5 0 000 3h4'
  }
]

function App() {
  const { theme, toggleTheme, solde } = useApp()

  return (
    <div className="app-layout">
      <nav className="sidebar" aria-label="Navigation principale">
        <div className="sidebar-brand">
          Les Capuches
          <br />
          d’Opale
        </div>
        <div className="sidebar-sub">GUILDE · SPRINT 1</div>

        {navigation.map(item => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `sidebar-link${isActive ? ' active' : ''}`
            }
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d={item.icon} />
            </svg>
            {item.label}
          </NavLink>
        ))}

        <div className="sidebar-spacer" />

        <div className="sidebar-treasure">
          Trésor
          <b>{solde === null ? '…' : fmt(solde)}</b>
        </div>
        <button type="button" className="nav-btn" onClick={toggleTheme}>
          {theme === 'dark'
            ? 'Passer en thème clair'
            : 'Passer en thème sombre'}
        </button>
      </nav>

      <main className="main-area">
        <Routes>
          <Route path="/" element={<Navigate to="/quetes" replace />} />
          <Route path="/quetes" element={<Quests />} />
          <Route path="/equipe" element={<TeamCompositionPage />} />
          <Route path="/members" element={<Members />} />
          <Route path="/equipment" element={<Equipment />} />
          <Route path="/accounts" element={<Accounts />} />
          <Route path="*" element={<Navigate to="/quetes" replace />} />
        </Routes>
      </main>
    </div>
  )
}

export default App
