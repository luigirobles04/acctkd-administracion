'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { formatMoney, formatFecha } from '@/lib/utils/format'
import '@/app/academy-admin.css'

function authHeaders() {
  const token = typeof window !== 'undefined' ? localStorage.getItem('acctkd_apoderado_token') : null
  return token ? { Authorization: `Bearer ${token}` } : {}
}

export default function ApoderadoPanelPage() {
  const router = useRouter()
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    async function load() {
      const res = await fetch('/api/apoderado/resumen', { headers: authHeaders(), credentials: 'include' })
      const json = await res.json()
      if (!res.ok) {
        localStorage.removeItem('acctkd_apoderado_token')
        router.replace('/apoderado')
        return
      }
      setData(json)
    }
    load().catch((e) => setError(e.message))
  }, [router])

  function salir() {
    localStorage.removeItem('acctkd_apoderado_token')
    localStorage.removeItem('acctkd_apoderado_alumno')
    router.push('/apoderado')
  }

  if (error) return <p style={{ padding: 24 }}>{error}</p>
  if (!data) return <p style={{ padding: 24 }}>Cargando…</p>

  const { alumno, pagos, asistencia, eventos } = data

  return (
    <div style={{ maxWidth: 720, margin: '0 auto', padding: '20px 16px 48px' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 20 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 800, margin: 0 }}>
            {alumno.nombres} {alumno.apellidos}
          </h1>
          <p style={{ fontSize: 13, color: 'var(--academy-muted)' }}>{alumno.codigo_alumno} · {alumno.estado}</p>
        </div>
        <button type="button" className="ios-btn ios-btn-ghost" onClick={salir}>Salir</button>
      </header>

      <section className="academy-card" style={{ padding: 16, marginBottom: 12 }}>
        <h2 style={{ fontSize: 15, fontWeight: 700, margin: '0 0 8px' }}>Asistencia reciente</h2>
        <p style={{ fontSize: 28, fontWeight: 800, margin: 0 }}>
          {asistencia.pct != null ? `${asistencia.pct}%` : '—'}
        </p>
        <p style={{ fontSize: 12, color: 'var(--academy-muted)' }}>
          {asistencia.presente} presentes en {asistencia.total} marcas registradas
        </p>
      </section>

      <section className="academy-card" style={{ padding: 16, marginBottom: 12 }}>
        <h2 style={{ fontSize: 15, fontWeight: 700, margin: '0 0 12px' }}>Pagos y mensualidades</h2>
        <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {(pagos || []).map((p) => (
            <li key={p.id_pago} style={{ padding: '10px 0', borderBottom: '1px solid var(--academy-border)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontWeight: 600 }}>{p.concepto || 'Pago'}</span>
                <span>{formatMoney(p.monto_final || p.monto)}</span>
              </div>
              <div style={{ fontSize: 12, color: 'var(--academy-muted)' }}>
                {p.estado}
                {p.fecha_vencimiento ? ` · vence ${formatFecha(p.fecha_vencimiento)}` : ''}
                {p.numero_recibo ? ` · recibo ${p.numero_recibo}` : ''}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="academy-card" style={{ padding: 16 }}>
        <h2 style={{ fontSize: 15, fontWeight: 700, margin: '0 0 12px' }}>Eventos e inscripciones</h2>
        {(eventos || []).length === 0 ? (
          <p style={{ fontSize: 13, color: 'var(--academy-muted)' }}>No hay eventos abiertos ahora.</p>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {eventos.map((ev) => (
              <li key={ev.id_campeonato} style={{ padding: '8px 0' }}>
                <Link href={ev.portalUrl} style={{ fontWeight: 600 }}>{ev.nombre}</Link>
                <span style={{ fontSize: 12, color: 'var(--academy-muted)', marginLeft: 8 }}>{ev.estado}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}