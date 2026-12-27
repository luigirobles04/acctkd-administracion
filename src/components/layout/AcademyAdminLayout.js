'use client'

import { useEffect, useMemo, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import Image from 'next/image'
import {
  LayoutGrid,
  ClipboardCheck,
  GraduationCap,
  CreditCard,
  Clock,
  User,
  BarChart3,
  Trophy,
  Users,
  LogOut,
  Menu,
  Moon,
  Sun,
  Search,
  Download,
  Sparkles,
  ScrollText,
} from 'lucide-react'
import ModuleIcon from '@/components/ui/ModuleIcon'
import SupabaseConfigBanner from './SupabaseConfigBanner'
import PreviewDeploymentRedirect from './PreviewDeploymentRedirect'
import DisciplinaTabs from './DisciplinaTabs'
import { logout, getCurrentUser, isAdminCampeonato, rolNombreFromUser } from '@/lib/services/auth.service'
import { academiaMenuFiltrado } from '@/lib/academia/permisos'
import { registerServiceWorker } from '@/lib/offline/queue'
import { hrefDisciplina, inicioDisciplina } from '@/lib/academia/disciplina'
import { useDisciplina } from '@/lib/academia/useDisciplina'
import { useAcademiaRealtime } from '@/lib/academia/useAcademiaRealtime'
import { useChunkLoadRecovery } from '@/lib/academia/chunk-load-recovery'

const THEME_KEY = 'acctkd_academy_theme'
const TUTORIAL_KEY = 'acctkd_academy_tutorial_done'

const MENU_FULL = [
  { href: '/admin/dashboard', label: 'Dashboard', icon: LayoutGrid, bg: '#dbeafe', fg: '#2563eb' },
  { href: '/admin/asistencia', label: 'Asistencia', icon: ClipboardCheck, bg: '#ccfbf1', fg: '#0d9488' },
  { href: '/admin/alumnos', label: 'Alumnos', icon: GraduationCap, bg: '#dbeafe', fg: '#2563eb' },
  { href: '/admin/pagos', label: 'Pagos', icon: CreditCard, bg: '#cffafe', fg: '#0891b2' },
  { href: '/admin/sedes', label: 'Horarios', icon: Clock, bg: '#e0e7ff', fg: '#4f46e5' },
  { href: '/admin/maestros', label: 'Instructores', icon: User, bg: '#fce7f3', fg: '#db2777' },
  { href: '/admin/grados', label: 'Grados', beltKnot: true, bg: '#f3e8ff', fg: '#9333ea' },
  { href: '/admin/reportes', label: 'Reportes', icon: BarChart3, bg: '#ffedd5', fg: '#ea580c' },
  { href: '/admin/campeonatos', label: 'Eventos', icon: Trophy, bg: '#fee2e2', fg: '#dc2626' },
  { href: '/admin/usuarios', label: 'Usuarios', icon: Users, bg: '#e2e8f0', fg: '#334155' },
  { href: '/admin/auditoria', label: 'Auditoría', icon: ScrollText, bg: '#f1f5f9', fg: '#475569', soloAdmin: true },
  { href: '/admin/disciplinas', label: 'Disciplinas', icon: Sparkles, bg: '#ede9fe', fg: '#6d28d9', soloAdmin: true },
]

const MENU_CAMPEONATO = [
  { href: '/admin/campeonatos', label: 'Eventos', icon: Trophy, bg: '#fee2e2', fg: '#dc2626' },
]

const TABS = [
  { href: '/admin/dashboard', label: 'Inicio', icon: LayoutGrid },
  { href: '/admin/alumnos', label: 'Alumnos', icon: GraduationCap },
  { href: '/admin/asistencia', label: 'Asistencia', icon: ClipboardCheck },
  { href: '/admin/pagos', label: 'Pagos', icon: CreditCard },
]

const TUTORIAL_STEPS = [
  { title: '1 · Toma asistencia', body: 'Entra a Asistencia, elige el turno y marca presente o ausente. Es el primer paso del día.', href: '/admin/asistencia' },
  { title: '2 · Cobra la mensualidad', body: 'En Pagos registra el cobro o confirma uno pendiente. El sistema asigna número de recibo.', href: '/admin/pagos' },
  { title: '3 · Entrega el recibo', body: 'Desde el pago cobrado descarga el PDF o envía el aviso por WhatsApp al apoderado.', href: '/admin/pagos' },
]

function pathActive(pathname, href, search = '') {
  const [base, hrefQs] = String(href).split('?')
  const cur = new URLSearchParams(String(search).replace(/^\?/, ''))
  const want = new URLSearchParams(hrefQs || '')
  const pathOk = pathname === base || (base !== '/admin/dashboard' && pathname.startsWith(`${base}/`))
  if (!pathOk) return false
  if (base === '/admin/dashboard') {
    const wantD = want.get('d') || 'taekwondo'
    const curD = cur.get('d') || 'taekwondo'
    return wantD === curD
  }
  if (!hrefQs) return true
  for (const [k, v] of want.entries()) {
    if (cur.get(k) !== v) return false
  }
  return true
}

export default function AcademyAdminLayout({ children, title, subtitle, actions }) {
  const router = useRouter()
  const pathname = usePathname()
  const [searchQs, setSearchQs] = useState('')
  const [open, setOpen] = useState(false)
  const [user, setUser] = useState(null)
  const [theme, setTheme] = useState('light')
  const [tutorialStep, setTutorialStep] = useState(null)
  const [installEvent, setInstallEvent] = useState(null)
  const disciplina = useDisciplina()
  const esCampeonato = isAdminCampeonato(user)

  useChunkLoadRecovery()

  useAcademiaRealtime(() => {
    window.dispatchEvent(new Event('acctkd-academia-sync'))
  }, { activo: !esCampeonato })

  const menu = useMemo(() => {
    if (isAdminCampeonato(user)) return MENU_CAMPEONATO
    const rol = rolNombreFromUser(user) || user?.rol
    const base = MENU_FULL
      .filter((item) => !item.soloAdmin || rol === 'admin' || rol === 'organizador')
      .filter((item) => item.href !== '/admin/grados' || disciplina.usaGrados)
      .map((item) => {
        if (item.href === '/admin/dashboard') {
          return { ...item, href: inicioDisciplina(disciplina.codigo), label: disciplina.principal ? 'Dashboard' : 'Inicio' }
        }
        return { ...item, href: hrefDisciplina(item.href, disciplina.codigo) }
      })
    return academiaMenuFiltrado(rol, base)
  }, [user, disciplina])

  useEffect(() => {
    function syncSearch() {
      if (typeof window === 'undefined') return
      setSearchQs(window.location.search || '')
    }
    syncSearch()
    window.addEventListener('popstate', syncSearch)
    return () => window.removeEventListener('popstate', syncSearch)
  }, [pathname])

  useEffect(() => {
    const raw = getCurrentUser()
    if (raw) {
      setUser({
        ...raw,
        nombre: raw.nombre || raw.nombre_completo || raw.username || 'Admin',
        rol: typeof raw.rol === 'string' ? raw.rol : raw.rol?.nombre || 'Administrador',
      })
    }
    const stored = localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light'
    setTheme(stored)
    if (!isAdminCampeonato(raw) && localStorage.getItem(TUTORIAL_KEY) !== '1') {
      setTutorialStep(0)
    }
    registerServiceWorker()
    const onInstall = (e) => {
      e.preventDefault()
      setInstallEvent(e)
    }
    window.addEventListener('beforeinstallprompt', onInstall)
    return () => {
      window.removeEventListener('beforeinstallprompt', onInstall)
    }
  }, [])

  useEffect(() => {
    document.documentElement.setAttribute('data-academy-theme', theme)
    return () => {
      document.documentElement.removeAttribute('data-academy-theme')
    }
  }, [theme])

  useEffect(() => {
    function onKey(e) {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return
      const tag = (e.target?.tagName || '').toLowerCase()
      if (tag === 'input' || tag === 'textarea' || e.target?.isContentEditable) return
      e.preventDefault()
      router.push(hrefDisciplina('/admin/alumnos?buscar=1', disciplina.codigo))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [router, disciplina.codigo])

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    localStorage.setItem(THEME_KEY, next)
    document.documentElement.setAttribute('data-academy-theme', next)
  }

  async function handleLogout() {
    await logout()
    router.push('/login')
  }

  async function handleInstall() {
    if (!installEvent) return
    installEvent.prompt()
    await installEvent.userChoice
    setInstallEvent(null)
  }

  function cerrarTutorial() {
    localStorage.setItem(TUTORIAL_KEY, '1')
    setTutorialStep(null)
  }

  return (
    <div className="academy-shell" style={{ '--disciplina-color': disciplina.color || '#1a4d8c' }}>
      {open && (
        <div
          className="academy-overlay"
          style={{ background: 'rgba(0,0,0,0.55)' }}
          onClick={() => setOpen(false)}
        />
      )}

      <aside className={`academy-sidebar ${open ? 'open' : ''}`}>
        <div className="academy-brand">
          <Image src="/logo-transparent.png" alt="ACCTKD" width={38} height={38} />
          <div>
            <div className="academy-brand-name">ACCTKD Admin</div>
            <div className="academy-brand-sub">{disciplina.nombre} · El Recreo</div>
          </div>
        </div>
        <nav className="academy-nav">
          {menu.map((item) => {
            const active = pathActive(pathname, item.href, searchQs)
            return (
              <button
                key={item.href}
                type="button"
                className={`academy-nav-item${active ? ' active' : ''}`}
                onClick={() => { router.push(item.href); setOpen(false) }}
              >
                <ModuleIcon icon={item.icon} bg={item.bg} fg={item.fg} beltKnot={item.beltKnot} />
                <span>{item.label}</span>
              </button>
            )
          })}
        </nav>
        <div className="academy-side-user">
          <div className="academy-side-avatar">{user?.nombre?.[0]?.toUpperCase() || 'A'}</div>
          <div style={{ minWidth: 0 }}>
            <div className="academy-side-who">{user?.nombre || 'Admin'}</div>
            <div className="academy-side-mail">{user?.rol || 'Administrador'}</div>
          </div>
        </div>
        <button type="button" className="academy-nav-item academy-logout" onClick={handleLogout}>
          <ModuleIcon icon={LogOut} bg="#3f1d1d" fg="#fca5a5" />
          <span>Cerrar sesión</span>
        </button>
      </aside>

      <div className="academy-main">
        <header className="academy-navbar">
          <button type="button" className="academy-icon-btn academy-menu-btn" onClick={() => setOpen(true)} aria-label="Abrir menú">
            <Menu size={18} />
          </button>
          <div className="academy-navbar-copy">
            {title ? <h1>{title}</h1> : null}
            {subtitle ? <p>{subtitle}</p> : null}
          </div>
          <button
            type="button"
            className="academy-icon-btn"
            title="Buscar alumno (atajo /)"
            onClick={() => router.push(hrefDisciplina('/admin/alumnos?buscar=1', disciplina.codigo))}
          >
            <Search size={16} />
          </button>
          <button type="button" className="academy-icon-btn" title={theme === 'dark' ? 'Modo claro' : 'Modo oscuro'} onClick={toggleTheme}>
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          {installEvent ? (
            <button type="button" className="academy-icon-btn" title="Instalar app" onClick={handleInstall}>
              <Download size={16} />
            </button>
          ) : null}
          <button type="button" className="academy-icon-btn" title="Ver tutorial" onClick={() => setTutorialStep(0)}>
            <Sparkles size={16} />
          </button>
          {actions}
        </header>

        <main className="academy-content">
          <PreviewDeploymentRedirect />
          <SupabaseConfigBanner />
          {!esCampeonato ? <DisciplinaTabs activa={disciplina.codigo} /> : null}
          {children}
        </main>

        <nav className="academy-tabbar">
          {TABS.map((tab) => {
            const Icon = tab.icon
            const href = tab.href === '/admin/dashboard'
              ? inicioDisciplina(disciplina.codigo)
              : hrefDisciplina(tab.href, disciplina.codigo)
            const active = pathActive(pathname, href, searchQs)
            return (
              <button
                key={tab.href}
                type="button"
                className={active ? 'active' : ''}
                onClick={() => router.push(href)}
              >
                <Icon size={20} />
                {tab.label}
              </button>
            )
          })}
        </nav>
      </div>

      {tutorialStep != null && (
        <div className="academy-tutorial-overlay" role="dialog" aria-modal="true" aria-labelledby="tutorial-title">
          <div className="academy-tutorial-card">
            <p style={{ fontSize: 11, fontWeight: 700, color: '#9333ea', letterSpacing: 0.4, textTransform: 'uppercase' }}>
              Tutorial · paso {tutorialStep + 1} de 3
            </p>
            <h2 id="tutorial-title" style={{ fontSize: 20, fontWeight: 800, margin: '8px 0 8px' }}>
              {TUTORIAL_STEPS[tutorialStep].title}
            </h2>
            <p style={{ fontSize: 14, color: 'var(--academy-muted)', lineHeight: 1.5 }}>
              {TUTORIAL_STEPS[tutorialStep].body}
            </p>
            <div style={{ display: 'flex', gap: 8, marginTop: 18 }}>
              <button type="button" className="ios-btn ios-btn-ghost" style={{ flex: 1, height: 42 }} onClick={cerrarTutorial}>
                Saltar
              </button>
              {tutorialStep < 2 ? (
                <button
                  type="button"
                  className="ios-btn ios-btn-primary"
                  style={{ flex: 1, height: 42 }}
                  onClick={() => setTutorialStep(tutorialStep + 1)}
                >
                  Siguiente
                </button>
              ) : (
                <button
                  type="button"
                  className="ios-btn ios-btn-primary"
                  style={{ flex: 1, height: 42 }}
                  onClick={() => {
                    cerrarTutorial()
                    router.push(hrefDisciplina(TUTORIAL_STEPS[2].href, disciplina.codigo))
                  }}
                >
                  Empezar
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
