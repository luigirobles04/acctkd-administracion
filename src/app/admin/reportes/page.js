'use client'

import { useEffect, useMemo, useState } from 'react'
import AdminLayout from '@/components/layout/AdminLayout'
import ModuleIcon from '@/components/ui/ModuleIcon'
import { SkeletonKpis } from '@/components/ui/Skeleton'
import { supabase } from '@/lib/supabase'
import { formatMoney } from '@/lib/utils/format'
import { resumirAsistenciaMes, resumirPagosMes } from '@/lib/academia/reporte-mensual'
import { generarReporteMensualPdf } from '@/lib/academia/recibo-pdf'
import { BarChart3, FileDown } from 'lucide-react'
import { listarAlumnos, listarPlanes } from '@/lib/services/alumno.service'
import { useDisciplina } from '@/lib/academia/useDisciplina'
import { alumnoEnDisciplina, pagoEsDeDisciplina } from '@/lib/academia/disciplina'

function ymHoy() {
  return new Date().toISOString().slice(0, 7)
}

function tituloMes(ym) {
  const [y, m] = ym.split('-').map(Number)
  if (!y || !m) return ym
  const t = new Date(y, m - 1, 1).toLocaleDateString('es-PE', { month: 'long', year: 'numeric' })
  return t.charAt(0).toUpperCase() + t.slice(1)
}

export default function ReportesPage() {
  const [ym, setYm] = useState(ymHoy)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [pagos, setPagos] = useState([])
  const [asistRows, setAsistRows] = useState([])
  const [alumnos, setAlumnos] = useState([])
  const [planes, setPlanes] = useState([])
  const disciplina = useDisciplina()

  useEffect(() => {
    async function load() {
      if (!supabase) {
        setError('Supabase no está configurado.')
        setLoading(false)
        return
      }
      setLoading(true)
      setError(null)
      try {
        const [y, m] = ym.split('-').map(Number)
        const inicio = `${ym}-01`
        const fin = new Date(y, m, 0).toISOString().slice(0, 10)
        const [pagosRes, asistRes, listaAlumnos, listaPlanes] = await Promise.all([
          supabase
            .from('pago')
            .select('id_pago, id_alumno, id_plan, estado, monto, monto_final, fecha_pago, fecha_vencimiento, alumno:id_alumno(nombres, apellidos)')
            .limit(8000),
          supabase
            .from('asistencia_alumno')
            .select('presente, id_alumno, clase!inner(fecha, turno:id_turno(programa:id_programa(codigo)))')
            .gte('clase.fecha', inicio)
            .lte('clase.fecha', fin)
            .limit(8000),
          listarAlumnos().catch(() => []),
          listarPlanes().catch(() => []),
        ])
        if (pagosRes.error) throw pagosRes.error
        if (asistRes.error) throw asistRes.error
        setPagos(pagosRes.data || [])
        setAlumnos(listaAlumnos || [])
        setPlanes(listaPlanes || [])
        setAsistRows(asistRes.data || [])
      } catch (err) {
        setError(err?.message || 'No se pudo armar el reporte')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [ym])

  const idsDisciplina = useMemo(
    () => new Set(alumnos.filter((a) => alumnoEnDisciplina(a, disciplina.codigo)).map((a) => a.id_alumno)),
    [alumnos, disciplina.codigo],
  )
  const pagosDisciplina = useMemo(
    () => pagos.filter((p) => idsDisciplina.has(p.id_alumno) && pagoEsDeDisciplina(p, disciplina.codigo, planes)),
    [pagos, idsDisciplina, disciplina.codigo, planes],
  )
  const asist = useMemo(() => {
    const rows = asistRows.filter((r) => {
      const codigo = r.clase?.turno?.programa?.codigo
      if (codigo) return codigo === disciplina.codigo
      return idsDisciplina.has(r.id_alumno)
    })
    return resumirAsistenciaMes(rows)
  }, [asistRows, disciplina.codigo, idsDisciplina])
  const resumen = useMemo(() => resumirPagosMes(pagosDisciplina, ym), [pagosDisciplina, ym])

  function descargar() {
    generarReporteMensualPdf({
      academiaNombre: `${process.env.NEXT_PUBLIC_ACADEMIA_NOMBRE || 'ACCTKD'} · ${disciplina.nombre}`,
      mesLabel: tituloMes(ym),
      cobrado: resumen.cobrado,
      pendientes: resumen.pendientes,
      vencidos: resumen.vencidos,
      asistenciaPct: asist.pct,
      morosos: resumen.morosos,
    })
  }

  return (
    <AdminLayout
      title={`Reportes · ${disciplina.nombre}`}
      subtitle={`Ingresos, morosos y asistencia de ${disciplina.nombre} · Sede El Recreo`}
      actions={
        <button type="button" className="ios-btn ios-btn-primary" style={{ height: 38, padding: '0 14px', fontSize: 13 }} onClick={descargar} disabled={loading}>
          <FileDown size={16} />
          PDF
        </button>
      }
    >
      <div style={{ maxWidth: 980, margin: '0 auto' }}>
        <div className="academy-card" style={{ marginBottom: 14, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <ModuleIcon icon={BarChart3} bg="#ffedd5" fg="#ea580c" size={42} />
          <div style={{ flex: 1 }}>
            <p style={{ fontWeight: 700 }}>Reporte de {tituloMes(ym)}</p>
            <p style={{ fontSize: 12, color: 'var(--academy-muted)' }}>Descarga el PDF con ingresos, pendientes y asistencia.</p>
          </div>
          <input
            type="month"
            value={ym}
            onChange={(e) => e.target.value && setYm(e.target.value.slice(0, 7))}
            aria-label="Mes del reporte"
            style={{ padding: '8px 12px', borderRadius: 10, border: '1px solid var(--academy-border)' }}
          />
        </div>

        {error && (
          <div role="alert" style={{ marginBottom: 14, padding: 12, borderRadius: 12, background: 'rgba(229,57,53,0.1)', color: '#B71C1C' }}>
            {error}
          </div>
        )}

        {loading ? (
          <SkeletonKpis />
        ) : (
          <div className="academy-kpi-grid" style={{ marginBottom: 14 }}>
            <div className="academy-kpi-card" style={{ cursor: 'default' }}>
              <strong>{formatMoney(resumen.cobrado)}</strong>
              <div className="label">Ingresos cobrados</div>
            </div>
            <div className="academy-kpi-card" style={{ cursor: 'default' }}>
              <strong>{resumen.pendientes}</strong>
              <div className="label">Pendientes</div>
            </div>
            <div className="academy-kpi-card" style={{ cursor: 'default' }}>
              <strong>{resumen.vencidos}</strong>
              <div className="label">Vencidos</div>
            </div>
            <div className="academy-kpi-card" style={{ cursor: 'default' }}>
              <strong>{asist.pct == null ? '—' : `${asist.pct}%`}</strong>
              <div className="label">Asistencia</div>
            </div>
          </div>
        )}

        <div className="academy-card">
          <p style={{ fontWeight: 700, marginBottom: 10 }}>Morosos / pendientes</p>
          {loading ? (
            <p style={{ fontSize: 13, color: 'var(--academy-muted)' }}>Cargando…</p>
          ) : resumen.morosos.length === 0 ? (
            <p style={{ fontSize: 13, color: 'var(--academy-muted)' }}>No hay saldos pendientes.</p>
          ) : (
            resumen.morosos.slice(0, 40).map((m) => (
              <div key={m.id_pago} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '8px 0', borderTop: '1px solid var(--academy-border)' }}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>{m.nombre}</span>
                <span style={{ fontSize: 13 }}>{formatMoney(m.monto)} · {m.estado}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </AdminLayout>
  )
}
