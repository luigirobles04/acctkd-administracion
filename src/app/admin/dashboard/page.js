'use client'
import { useState, useEffect, useRef } from 'react'
import AdminLayout from '@/components/layout/AdminLayout'
import ModuleIcon from '@/components/ui/ModuleIcon'
import CinturonBadge from '@/components/ui/CinturonBadge'
import { SkeletonKpis, SkeletonList } from '@/components/ui/Skeleton'
import { supabase } from '@/lib/supabase'
import { useRouter } from 'next/navigation'
import { formatMoney, formatFecha } from '@/lib/utils/format'
import {
  listarMensualidadesProximasAVencer,
  obtenerMapaAlertasMensualidadPorAlumno,
  DIAS_VENCE_MENSUALIDAD_PRONTO,
} from '@/lib/services/pagoAlerts.service'
import { listarAlumnos, listarPlanes } from '@/lib/services/alumno.service'
import { listarProgramas } from '@/lib/services/programa.service'
import AlumnoAvatar from '@/components/alumnos/AlumnoAvatar'
import { alumnosActivosDeDisciplina, hrefDisciplina, pagoEsDeDisciplina } from '@/lib/academia/disciplina'
import { useDisciplina } from '@/lib/academia/useDisciplina'
import {
  GraduationCap,
  CreditCard,
  CalendarCheck,
  Trophy,
  TriangleAlert,
  ClipboardCheck,
  UserPlus,
  Wallet,
} from 'lucide-react'
import Chart from 'chart.js/auto'

function asistenciaBucket(row) {
  const obs = (row.observacion || '').toLowerCase()
  if (obs.includes('recuper')) return 'recuperacion'
  if (row.presente) return 'presente'
  if (row.justificado) return 'justificada'
  return 'ausente'
}

const MESES_LABEL = {
  '2026-01': 'Ene 26', '2026-02': 'Feb 26', '2026-03': 'Mar 26', '2026-04': 'Abr 26',
  '2026-05': 'May 26', '2026-06': 'Jun 26', '2026-07': 'Jul 26', '2026-08': 'Ago 26',
  '2026-09': 'Sep 26', '2026-10': 'Oct 26', '2026-11': 'Nov 26', '2026-12': 'Dic 26',
  '2025-11': 'Nov 25', '2025-12': 'Dic 25',
}

function ymRestarMeses(ym, delta) {
  const [y, m] = ym.split('-').map(Number)
  const d = new Date(y, m - 1, 1)
  d.setMonth(d.getMonth() - delta)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

function sumaCobradoMes(pagosRows, ym) {
  return (pagosRows || [])
    .filter((p) => p.estado === 'pagado' && typeof p.fecha_pago === 'string' && p.fecha_pago.startsWith(ym))
    .reduce((s, p) => s + parseFloat(p.monto_final ?? p.monto ?? 0), 0)
}

function pctDelta(actual, anterior) {
  if (!anterior) return actual > 0 ? 100 : 0
  return Math.round(((actual - anterior) / anterior) * 100)
}

function ymLabel(ym) {
  return MESES_LABEL[ym] || ym
}

function saludoAhora() {
  const h = new Date().getHours()
  if (h < 12) return 'Buenos días'
  if (h < 19) return 'Buenas tardes'
  return 'Buenas noches'
}

function totalAsistMesLabel(pct, numAlumnos) {
  if (pct == null) {
    if (!numAlumnos) return 'Sin alumnos para tomar asistencia'
    return 'Sin marcas de asistencia este mes'
  }
  return 'Presentes / total de marcas del mes'
}

export default function DashboardPage() {
  const router = useRouter()
  const disciplina = useDisciplina()
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState({ alumnos: '—', maestros: '—', pagos: '—', campeonatos: '—' })
  const [kpis, setKpis] = useState({
    cobradoMes: 0,
    deltaMes: 0,
    vencidos: 0,
    proximos: 0,
    pctAsistenciaMes: null,
    campeonatosActivos: 0,
  })
  const [alertasCobro, setAlertasCobro] = useState([])
  const [alumnosPreview, setAlumnosPreview] = useState([])
  const [chartsReady, setChartsReady] = useState(false)
  const [syncTick, setSyncTick] = useState(0)
  const pagoEstadoRef = useRef(null)
  const ingresoMesRef = useRef(null)
  const asisteRef = useRef(null)
  const chartRefs = useRef([])

  const today = new Date()
  const dateStr = today.toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const dateCap = dateStr.charAt(0).toUpperCase() + dateStr.slice(1)

  useEffect(() => {
    if (!supabase) return

    async function load() {
      const inicioMes = new Date(today.getFullYear(), today.getMonth(), 1).toISOString().slice(0, 10)
      const finMes = new Date(today.getFullYear(), today.getMonth() + 1, 0).toISOString().slice(0, 10)
      const ymActual = today.toISOString().slice(0, 7)
      const ymAnterior = ymRestarMeses(ymActual, 1)

      const [{ count: ca }, { count: caAct }] = await Promise.all([
        supabase.from('campeonato').select('*', { count: 'exact', head: true }),
        supabase.from('campeonato').select('*', { count: 'exact', head: true }).in('estado', ['inscripciones', 'en_curso']),
      ])

      const [pagosRes, asistRes, mapaAlertas, proximasAlertas, alumnosActivos, planesData, programasData] = await Promise.all([
        supabase.from('pago').select('id_alumno, id_plan, estado, monto, monto_final, fecha_pago, fecha_vencimiento, concepto_pago(codigo), concepto').limit(8000),
        supabase.from('asistencia_alumno').select('id_alumno, presente, justificado, observacion, clase!inner(fecha)').gte('clase.fecha', inicioMes).lte('clase.fecha', finMes).limit(8000),
        obtenerMapaAlertasMensualidadPorAlumno().catch(() => ({})),
        listarMensualidadesProximasAVencer({ dias: DIAS_VENCE_MENSUALIDAD_PRONTO }).catch(() => []),
        listarAlumnos({ estado: 'activo' }).catch(() => []),
        listarPlanes().catch(() => []),
        listarProgramas().catch(() => []),
      ])

      const alumnosDisc = alumnosActivosDeDisciplina(alumnosActivos, disciplina.codigo, planesData || [])
      const idsDisciplina = new Set(alumnosDisc.map((a) => a.id_alumno))
      const programaActivo = (programasData || []).find((p) => p.codigo === disciplina.codigo)

      const pagosRowsAll = pagosRes.data || []
      const pagosRows = pagosRowsAll.filter(
        (p) => idsDisciplina.has(p.id_alumno) && pagoEsDeDisciplina(p, disciplina.codigo, planesData || []),
      )
      const asistRows = (asistRes.data || []).filter((r) => idsDisciplina.has(r.id_alumno))

      const cobradoMes = sumaCobradoMes(pagosRows, ymActual)
      const cobradoAnterior = sumaCobradoMes(pagosRows, ymAnterior)
      let vencidos = 0
      let proximos = 0
      Object.entries(mapaAlertas || {}).forEach(([id, a]) => {
        if (!idsDisciplina.has(Number(id))) return
        if (a.vencida) vencidos += 1
        if (a.pendienteProximo) proximos += 1
      })

      const asist = { presente: 0, ausente: 0, justificada: 0, recuperacion: 0 }
      asistRows.forEach((r) => {
        const b = asistenciaBucket(r)
        if (asist[b] !== undefined) asist[b] += 1
      })
      const totalAsistMes = Object.values(asist).reduce((a, b) => a + b, 0)
      const pctAsistenciaMes = totalAsistMes > 0 ? Math.round((asist.presente / totalAsistMes) * 100) : null

      let maestrosCount = 0
      if (programaActivo?.id_programa) {
        const { count: ma } = await supabase
          .from('maestro')
          .select('*', { count: 'exact', head: true })
          .eq('estado', 'activo')
          .eq('id_programa', programaActivo.id_programa)
        maestrosCount = ma ?? 0
      }

      const pagosMesCount = pagosRows.filter(
        (p) => p.estado === 'pagado' && typeof p.fecha_pago === 'string' && p.fecha_pago >= inicioMes,
      ).length

      setKpis({
        cobradoMes,
        deltaMes: pctDelta(cobradoMes, cobradoAnterior),
        vencidos,
        proximos,
        pctAsistenciaMes,
        campeonatosActivos: disciplina.principal ? (caAct ?? 0) : 0,
      })
      setAlertasCobro(
        (proximasAlertas || []).filter((p) => idsDisciplina.has(p.id_alumno || p.alumno?.id_alumno)).slice(0, 5),
      )
      setStats({
        alumnos: alumnosDisc.length,
        maestros: maestrosCount,
        pagos: pagosMesCount,
        campeonatos: disciplina.principal ? (ca ?? 0) : 0,
      })
      setAlumnosPreview(alumnosDisc.slice(0, 6))
      setLoading(false)

      const porEstado = {}
      const ingresoMes = {}
      ;(pagosRows || []).forEach((p) => {
        const e = (p.estado || 'sin_estado').toLowerCase()
        porEstado[e] = (porEstado[e] || 0) + 1
        if (p.estado === 'pagado' && p.fecha_pago) {
          const ym = p.fecha_pago.slice(0, 7)
          const m = parseFloat(p.monto_final ?? p.monto ?? 0)
          if (!Number.isNaN(m)) ingresoMes[ym] = (ingresoMes[ym] || 0) + m
        }
      })

      chartRefs.current.forEach((c) => c.destroy())
      chartRefs.current = []
      ;[pagoEstadoRef, ingresoMesRef, asisteRef].forEach((r) => {
        const existing = r.current ? Chart.getChart(r.current) : null
        if (existing) existing.destroy()
      })

      try {
      const commonTooltip = {
        backgroundColor: 'rgba(28,28,30,0.92)',
        titleFont: { size: 13, weight: '600' },
        bodyFont: { size: 12 },
        padding: 10,
        cornerRadius: 8,
      }

      if (pagoEstadoRef.current && Object.keys(porEstado).length > 0) {
        const labels = Object.keys(porEstado)
        const colores = labels.map((k) =>
          k === 'pagado' ? '#34C759' : k === 'pendiente' ? '#FF9500' : k === 'vencido' ? '#FF3B30' : '#8E8E93'
        )
        chartRefs.current.push(
          new Chart(pagoEstadoRef.current, {
            type: 'doughnut',
            data: {
              labels,
              datasets: [{ data: labels.map((k) => porEstado[k]), backgroundColor: colores, borderWidth: 0 }],
            },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              plugins: {
                legend: { position: 'bottom', labels: { boxWidth: 10, padding: 12, font: { size: 11 } } },
                tooltip: { ...commonTooltip },
              },
              cutout: '62%',
            },
          })
        )
      }

      if (ingresoMesRef.current) {
        const claves = Object.keys(ingresoMes).sort()
        const ult = claves.slice(-6)
        if (ult.length > 0) {
          chartRefs.current.push(
            new Chart(ingresoMesRef.current, {
              type: 'bar',
              data: {
                labels: ult.map(ymLabel),
                datasets: [
                  {
                    label: 'S/ cobrado (pagado)',
                    data: ult.map((k) => Math.round((ingresoMes[k] + Number.EPSILON) * 100) / 100),
                    backgroundColor: 'rgba(37,99,235,0.75)',
                    borderRadius: 6,
                    maxBarThickness: 36,
                  },
                ],
              },
              options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                  x: { grid: { display: false }, ticks: { font: { size: 11 } } },
                  y: { beginAtZero: true, grid: { color: 'rgba(0,0,0,0.06)' }, ticks: { font: { size: 11 } } },
                },
                plugins: {
                  legend: { display: false },
                  tooltip: {
                    ...commonTooltip,
                    callbacks: {
                      label: (ctx) => ` ${ctx.dataset.label}: S/ ${ctx.parsed.y.toFixed(2)}`,
                    },
                  },
                },
              },
            })
          )
        }
      }

      if (asisteRef.current && Object.values(asist).some((n) => n > 0)) {
        chartRefs.current.push(
          new Chart(asisteRef.current, {
            type: 'bar',
            data: {
              labels: ['Presente', 'Ausente', 'Justificada', 'Recuperación'],
              datasets: [
                {
                  data: [asist.presente, asist.ausente, asist.justificada, asist.recuperacion],
                  backgroundColor: ['#34C759', '#FF3B30', '#FF9500', '#5AC8FA'],
                  borderRadius: 6,
                  maxBarThickness: 28,
                },
              ],
            },
            options: {
              indexAxis: 'y',
              responsive: true,
              maintainAspectRatio: false,
              scales: {
                x: { beginAtZero: true, grid: { color: 'rgba(0,0,0,0.06)' } },
                y: { grid: { display: false } },
              },
              plugins: { legend: { display: false }, tooltip: { ...commonTooltip } },
            },
          })
        )
      }

      } catch (chartErr) {
        console.error(chartErr)
      } finally {
        setChartsReady(true)
        setLoading(false)
      }
    }

    load().catch((err) => {
      console.error(err)
      setLoading(false)
      setChartsReady(true)
    })
    return () => {
      chartRefs.current.forEach((c) => c.destroy())
      chartRefs.current = []
    }
  }, [disciplina.codigo, syncTick])

  useEffect(() => {
    const handler = () => setSyncTick((t) => t + 1)
    window.addEventListener('acctkd-academia-sync', handler)
    return () => window.removeEventListener('acctkd-academia-sync', handler)
  }, [])

  const kpiCards = [
    {
      label: 'Alumnos activos',
      value: stats.alumnos,
      meta: Number(stats.maestros) > 0
        ? `${stats.maestros} instructor${stats.maestros === 1 ? '' : 'es'} · ${disciplina.nombre}`
        : `Sin instructores en ${disciplina.nombre}`,
      href: '/admin/alumnos',
      icon: GraduationCap,
      bg: '#dbeafe',
      fg: '#2563eb',
    },
    {
      label: 'Ingresos del mes',
      value: formatMoney(kpis.cobradoMes),
      meta: kpis.cobradoMes > 0
        ? `${kpis.deltaMes >= 0 ? '+' : ''}${kpis.deltaMes}% vs mes anterior · ${disciplina.nombre}`
        : `Aún sin cobros de ${disciplina.nombre} este mes`,
      metaUp: kpis.deltaMes >= 0,
      href: '/admin/pagos',
      icon: CreditCard,
      bg: '#cffafe',
      fg: '#0891b2',
    },
    {
      label: 'Asistencia del mes',
      value: kpis.pctAsistenciaMes != null ? `${kpis.pctAsistenciaMes}%` : '—',
      meta: totalAsistMesLabel(kpis.pctAsistenciaMes, stats.alumnos),
      href: '/admin/asistencia',
      icon: CalendarCheck,
      bg: '#dcfce7',
      fg: '#16a34a',
    },
    disciplina.principal
      ? {
          label: 'Próximos eventos',
          value: kpis.campeonatosActivos,
          meta: 'FestCup y campeonatos',
          href: '/admin/campeonatos',
          icon: Trophy,
          bg: '#f3e8ff',
          fg: '#9333ea',
        }
      : {
          label: 'Mensualidades',
          value: kpis.vencidos + kpis.proximos,
          meta: `${kpis.vencidos} vencida${kpis.vencidos === 1 ? '' : 's'} · ${kpis.proximos} próxima${kpis.proximos === 1 ? '' : 's'}`,
          href: '/admin/pagos',
          icon: Wallet,
          bg: '#ffedd5',
          fg: '#ea580c',
        },
  ]

  return (
    <AdminLayout
      title={disciplina.nombre}
      subtitle={`${disciplina.principal ? 'Disciplina principal · ' : ''}Sede El Recreo · ${dateCap}`}
    >
      <div style={{ maxWidth: 1120, margin: '0 auto' }}>
        <div style={{ marginBottom: 18 }}>
          <p style={{ fontSize: 24, fontWeight: 800, letterSpacing: -0.5, margin: 0 }}>{saludoAhora()}</p>
          <p style={{ fontSize: 13, color: 'var(--academy-muted, var(--label3))', marginTop: 4 }}>
            {disciplina.nombre} · ACCTKD · Sede El Recreo · {dateCap}
          </p>
        </div>

        {loading ? (
          <SkeletonKpis />
        ) : (
          <div className="academy-kpi-grid" style={{ marginBottom: 14 }}>
            {kpiCards.map((k) => (
              <button key={k.label} type="button" className="academy-kpi-card" onClick={() => router.push(hrefDisciplina(k.href, disciplina.codigo))}>
                <ModuleIcon icon={k.icon} bg={k.bg} fg={k.fg} size={42} />
                <strong style={{ marginTop: 12 }}>{k.value}</strong>
                <div className="label">{k.label}</div>
                <div className={`meta${k.metaUp ? ' up' : ''}`}>{k.meta}</div>
              </button>
            ))}
          </div>
        )}

        {(kpis.vencidos > 0 || kpis.proximos > 0) && (
          <button type="button" className="academy-alert" style={{ marginBottom: 16 }} onClick={() => router.push(hrefDisciplina('/admin/pagos', disciplina.codigo))}>
            <TriangleAlert size={20} />
            <span>
              <strong>{kpis.vencidos} mensualidades vencidas</strong>
              {kpis.proximos ? ` · ${kpis.proximos} por vencer en ${DIAS_VENCE_MENSUALIDAD_PRONTO} días` : ''}
              {' — '}revisa Pagos para cobrar o enviar recordatorio
            </span>
          </button>
        )}

        {alertasCobro.length > 0 && (
          <div className="academy-card" style={{ marginBottom: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <p style={{ fontWeight: 700, fontSize: 14 }}>Cobranza próxima</p>
              <button type="button" className="ios-btn ios-btn-ghost" style={{ height: 32, fontSize: 13 }} onClick={() => router.push(hrefDisciplina('/admin/pagos', disciplina.codigo))}>Ver pagos</button>
            </div>
            {alertasCobro.map((p) => (
              <div key={p.id_pago} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '8px 0', borderTop: '1px solid var(--academy-border, var(--separator))' }}>
                <div>
                  <p style={{ fontSize: 14, fontWeight: 600 }}>{p.alumno?.nombres} {p.alumno?.apellidos}</p>
                  <p style={{ fontSize: 12, color: 'var(--academy-muted, var(--label3))' }}>Vence {formatFecha(p.fecha_vencimiento)} · {formatMoney(p.monto_final ?? p.monto)}</p>
                </div>
                <span className="ios-badge badge-yellow">Próximo</span>
              </div>
            ))}
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 12, marginBottom: 16 }}>
          <div className="academy-card">
            <p style={{ fontWeight: 700, fontSize: 14, marginBottom: 10 }}>Alumnos activos</p>
            {loading ? (
              <SkeletonList rows={4} />
            ) : alumnosPreview.length === 0 ? (
              <p style={{ fontSize: 13, color: 'var(--academy-muted)' }}>Aún no hay alumnos activos en {disciplina.nombre}.</p>
            ) : (
              alumnosPreview.map((a) => (
                <button
                  key={a.id_alumno}
                  type="button"
                  onClick={() => router.push(hrefDisciplina(`/admin/alumnos/${a.id_alumno}`, disciplina.codigo))}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 10, width: '100%',
                    padding: '10px 0', border: 'none', borderTop: '1px solid var(--academy-border, var(--separator))',
                    background: 'transparent', cursor: 'pointer', textAlign: 'left',
                  }}
                >
                  <AlumnoAvatar alumno={a} />
                  <span style={{ flex: 1, fontSize: 13, fontWeight: 600 }}>{a.apellidos}, {a.nombres}</span>
                  <CinturonBadge grado={a.grado} compact />
                </button>
              ))
            )}
          </div>
          <div className="academy-card">
            <p style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>Pagos por estado</p>
            <p style={{ fontSize: 12, color: 'var(--academy-muted)', marginBottom: 12 }}>Cuotas y cobros de {disciplina.nombre}</p>
            <div style={{ height: 220, position: 'relative' }}>
              <canvas ref={pagoEstadoRef} aria-label="Gráfico pagos por estado" />
              {!chartsReady && (
                <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--label3)', fontSize: 13 }}>
                  Cargando…
                </div>
              )}
            </div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 12, marginBottom: 20 }}>
          <div className="academy-card">
            <p style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>Ingresos por mes</p>
            <p style={{ fontSize: 12, color: 'var(--academy-muted)', marginBottom: 12 }}>Solo ingresos de {disciplina.nombre}</p>
            <div style={{ height: 220, position: 'relative' }}>
              <canvas ref={ingresoMesRef} aria-label="Gráfico ingresos por mes" />
            </div>
          </div>
          <div className="academy-card">
            <p style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>Asistencias del mes</p>
            <p style={{ fontSize: 12, color: 'var(--academy-muted)', marginBottom: 12 }}>Alumnos de {disciplina.nombre} en el mes</p>
            <div style={{ height: 200, position: 'relative' }}>
              <canvas ref={asisteRef} aria-label="Gráfico asistencias" />
            </div>
          </div>
        </div>

        <p style={{ fontSize: 13, fontWeight: 700, marginBottom: 10 }}>Acceso rápido</p>
        <div className="academy-quick-grid">
          {[
            { label: 'Tomar asistencia', href: '/admin/asistencia', icon: ClipboardCheck, bg: '#ccfbf1', fg: '#0d9488' },
            { label: 'Registrar pago', href: '/admin/pagos', icon: Wallet, bg: '#dcfce7', fg: '#16a34a' },
            { label: 'Nuevo alumno', href: '/admin/alumnos', icon: UserPlus, bg: '#dbeafe', fg: '#2563eb' },
            { label: 'Reporte mensual', href: '/admin/reportes', icon: Trophy, bg: '#ffedd5', fg: '#ea580c' },
          ].map((a) => (
            <button key={a.href} type="button" className="academy-quick-card" onClick={() => router.push(hrefDisciplina(a.href, disciplina.codigo))}>
              <ModuleIcon icon={a.icon} bg={a.bg} fg={a.fg} size={40} />
              <span>{a.label}</span>
            </button>
          ))}
        </div>
      </div>
    </AdminLayout>
  )
}
