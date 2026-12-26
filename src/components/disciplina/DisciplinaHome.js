'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import AdminLayout from '@/components/layout/AdminLayout'
import { SkeletonList } from '@/components/ui/Skeleton'
import { actualizarMontoPlan, listarAlumnos, listarPlanes, listarTurnos } from '@/lib/services/alumno.service'
import { inscribirEnPrograma, listarProgramas, retirarDePrograma } from '@/lib/services/programa.service'
import {
  alumnoEnDisciplina,
  disciplinaPorCodigo,
  guardarDisciplinaActiva,
  hrefDisciplina,
  inicioDisciplina,
  matriculaDeDisciplina,
  montoDisciplina,
} from '@/lib/academia/disciplina'
import { useDisciplinasCatalogo } from '@/lib/academia/useDisciplinasCatalogo'
import ModuleIcon from '@/components/ui/ModuleIcon'
import { ClipboardCheck, CreditCard, GraduationCap, LayoutGrid, Clock, BarChart3, UserPlus } from 'lucide-react'
import { etiquetaDias, rangoHorario } from '@/lib/academia/horario'
import { talleresActivos } from '@/lib/academia/pension'

export default function DisciplinaHome({ codigo }) {
  const router = useRouter()
  const { disciplinas } = useDisciplinasCatalogo()
  const meta = disciplinaPorCodigo(codigo, disciplinas)
  const [programa, setPrograma] = useState(null)
  const [alumnos, setAlumnos] = useState([])
  const [planes, setPlanes] = useState([])
  const [turnos, setTurnos] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [busqueda, setBusqueda] = useState('')
  const [idTurno, setIdTurno] = useState('')
  const [monto, setMonto] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [planDraft, setPlanDraft] = useState('')

  async function cargar() {
    setLoading(true)
    setError(null)
    try {
      const [programas, lista, pl, t] = await Promise.all([
        listarProgramas(),
        listarAlumnos(),
        listarPlanes(),
        listarTurnos(),
      ])
      setPrograma(programas.find((p) => p.codigo === codigo) || null)
      setAlumnos(lista)
      setPlanes(pl)
      setTurnos(t)
      const planActual = pl.find((x) => x.id_programa === (programas.find((p) => p.codigo === codigo)?.id_programa))
      setPlanDraft(planActual ? String(planActual.monto) : '')
    } catch (err) {
      setError(err.message || 'No se pudo cargar esta disciplina.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    guardarDisciplinaActiva(codigo)
    cargar()
  }, [codigo])

  const inscritos = useMemo(
    () => alumnos.filter((a) => alumnoEnDisciplina(a, codigo)),
    [alumnos, codigo],
  )
  const turnosDisciplina = turnos.filter((t) => t.id_programa === programa?.id_programa)
  const plan = planes.find((p) => p.id_programa === programa?.id_programa)
  const candidatos = useMemo(() => {
    const q = busqueda.toLowerCase().trim()
    if (q.length < 2) return []
    return alumnos.filter((a) => {
      if (alumnoEnDisciplina(a, codigo)) return false
      return [a.nombres, a.apellidos, a.dni, a.codigo_alumno].filter(Boolean).join(' ').toLowerCase().includes(q)
    }).slice(0, 8)
  }, [alumnos, busqueda, codigo])

  async function inscribir(alumno) {
    setGuardando(true)
    setError(null)
    try {
      const pension = monto === '' ? Number(plan?.monto || 0) : Number(monto)
      if (!(pension > 0)) throw new Error(`Indica la pensión mensual de ${programa?.nombre || 'esta disciplina'}.`)
      await inscribirEnPrograma({
        idAlumno: alumno.id_alumno,
        idPrograma: programa.id_programa,
        idTurno: idTurno || null,
        idPlan: plan?.id_plan || null,
        monto: pension,
      })
      setBusqueda('')
      await cargar()
    } catch (err) {
      setError(err.message || 'No se pudo inscribir.')
    } finally {
      setGuardando(false)
    }
  }

  async function retirar(alumno) {
    const ok = window.confirm(`¿Sacar a ${alumno.nombres} de ${programa?.nombre}? Su ficha y taekwondo se conservan.`)
    if (!ok) return
    try {
      await retirarDePrograma(alumno.id_alumno, programa.id_programa)
      await cargar()
    } catch (err) {
      setError(err.message || 'No se pudo sacar de esta disciplina.')
    }
  }

  const nombre = programa?.nombre || meta.nombre
  const quickLinks = [
    { label: 'Inicio / KPIs', href: inicioDisciplina(codigo), icon: LayoutGrid, bg: '#dbeafe', fg: '#2563eb' },
    { label: 'Alumnos', href: hrefDisciplina('/admin/alumnos', codigo), icon: GraduationCap, bg: '#e0e7ff', fg: '#4f46e5' },
    { label: 'Pagos', href: hrefDisciplina('/admin/pagos', codigo), icon: CreditCard, bg: '#cffafe', fg: '#0891b2' },
    { label: 'Asistencia', href: hrefDisciplina('/admin/asistencia', codigo), icon: ClipboardCheck, bg: '#ccfbf1', fg: '#0d9488' },
    { label: 'Horarios', href: hrefDisciplina('/admin/sedes', codigo), icon: Clock, bg: '#ffedd5', fg: '#ea580c' },
    { label: 'Reportes', href: hrefDisciplina('/admin/reportes', codigo), icon: BarChart3, bg: '#f3e8ff', fg: '#9333ea' },
  ]

  return (
    <AdminLayout
      title={nombre}
      subtitle="Sede El Recreo · mismos módulos que Taekwondo, datos separados por disciplina."
    >
      <div style={{ maxWidth: 980, margin: '0 auto', '--disciplina-color': meta.color }}>
        {error && <div className="academy-alert" style={{ marginBottom: 14, cursor: 'default' }}>{error}</div>}

        <div className="disciplina-hero">
          <p className="disciplina-hero-tag">{nombre}</p>
          <h2 className="disciplina-hero-title">Panel de {nombre}</h2>
          <p className="disciplina-hero-sub">
            Inscripciones, cobros y horarios con la misma experiencia que el dashboard principal.
          </p>
          <div className="disciplina-quick-grid">
            {quickLinks.map((l) => (
              <button key={l.label} type="button" className="academy-quick-card" onClick={() => router.push(l.href)}>
                <ModuleIcon icon={l.icon} bg={l.bg} fg={l.fg} size={40} />
                <span>{l.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="disciplina-kpis">
          <div className="academy-card"><strong>{inscritos.length}</strong><span>Alumnos</span></div>
          <div className="academy-card"><strong>{turnosDisciplina.length}</strong><span>Horarios</span></div>
          <div className="academy-card"><strong>S/ {Number(plan?.monto || 0).toFixed(0)}</strong><span>Pensión base</span></div>
        </div>

        <div className="academy-card" style={{ marginBottom: 14, display: 'flex', gap: 8, alignItems: 'end', flexWrap: 'wrap' }}>
          <label style={{ flex: '1 1 180px', fontSize: 12, fontWeight: 600, color: 'var(--academy-muted)' }}>
            Pensión mensual de {nombre}
            <input type="number" min="1" step="0.01" value={planDraft} onChange={(e) => setPlanDraft(e.target.value)} style={{ display: 'block', width: '100%', height: 38, marginTop: 6, borderRadius: 10, border: '1px solid var(--academy-border)', padding: '0 10px' }} />
          </label>
          <button
            type="button"
            className="ios-btn ios-btn-primary"
            style={{ height: 38 }}
            disabled={!plan?.id_plan || guardando}
            onClick={async () => {
              setGuardando(true)
              setError(null)
              try {
                await actualizarMontoPlan(plan.id_plan, planDraft)
                await cargar()
              } catch (err) {
                setError(err.message || 'No se pudo guardar la pensión.')
              } finally {
                setGuardando(false)
              }
            }}
          >
            Guardar pensión
          </button>
        </div>

        <button
          type="button"
          className="ios-btn ios-btn-primary"
          style={{ marginBottom: 14, display: 'inline-flex', alignItems: 'center', gap: 8 }}
          onClick={() => router.push(hrefDisciplina('/admin/alumnos?nuevo=1', codigo))}
        >
          <UserPlus size={18} aria-hidden />
          Nuevo alumno
        </button>

        <div className="academy-card" style={{ marginBottom: 14 }}>
          <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 4 }}>Inscribir en {nombre}</h2>
          <p style={{ fontSize: 13, color: 'var(--academy-muted)', marginBottom: 12 }}>
            Busca un niño que ya está en taekwondo u otra disciplina. No se crea otra ficha.
          </p>
          <div className="horario-horas">
            <label>
              Horario de {nombre}
              <select value={idTurno} onChange={(e) => setIdTurno(e.target.value)}>
                <option value="">Sin horario todavía</option>
                {turnosDisciplina.map((t) => (
                  <option key={t.id_turno} value={t.id_turno}>
                    {t.nombre} · {etiquetaDias(t.dias_array)} · {rangoHorario(t.hora_inicio, t.hora_fin)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Pensión S/
              <input type="number" min="1" step="0.01" value={monto} placeholder={plan ? String(plan.monto) : ''} onChange={(e) => setMonto(e.target.value)} />
            </label>
          </div>
          {!turnosDisciplina.length && (
            <p style={{ fontSize: 13, color: 'var(--academy-muted)', marginBottom: 8 }}>
              Todavía no hay horarios de {nombre}. Créalos en Horarios; solo verás los de esta disciplina.
            </p>
          )}
          <div className="ios-searchbar">
            <span className="ios-searchbar-icon material-symbols-rounded" style={{ fontSize: 18 }}>search</span>
            <input type="search" placeholder="Buscar por nombre, DNI o código..." value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
          </div>
          {candidatos.map((a) => (
            <button key={a.id_alumno} type="button" className="horario-alumno" disabled={guardando} onClick={() => inscribir(a)}>
              <span>{a.apellidos}, {a.nombres}</span>
              <em>{talleresActivos(a).map((m) => m.programa?.nombre).filter(Boolean).join(' · ') || 'Sin disciplina'} · Inscribir</em>
            </button>
          ))}
        </div>

        <div className="academy-card">
          <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 8 }}>{nombre} · {inscritos.length}</h3>
          {loading ? <SkeletonList rows={4} /> : inscritos.length === 0 ? (
            <p style={{ fontSize: 14, color: 'var(--academy-muted)' }}>Todavía no hay alumnos en {nombre}.</p>
          ) : inscritos.map((a) => {
            const mat = matriculaDeDisciplina(a, codigo)
            return (
              <div key={a.id_alumno} className="horario-alumno">
                <button type="button" style={{ flex: 1, textAlign: 'left', background: 'none', border: 'none', cursor: 'pointer', color: 'inherit' }} onClick={() => router.push(`/admin/alumnos/${a.id_alumno}`)}>
                  <strong>{a.apellidos}, {a.nombres}</strong>
                  <span style={{ display: 'block', fontSize: 12, color: 'var(--academy-muted)' }}>
                    {mat?.turno?.nombre || 'Sin horario'} · S/ {montoDisciplina(a, codigo).toFixed(0)}
                  </span>
                </button>
                <button type="button" className="ios-btn ios-btn-ghost" style={{ height: 32 }} onClick={() => retirar(a)}>Sacar</button>
              </div>
            )
          })}
        </div>
      </div>
    </AdminLayout>
  )
}
