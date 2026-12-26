'use client'

import { useEffect, useState } from 'react'
import AdminLayout from '@/components/layout/AdminLayout'
import { adminFetch } from '@/lib/admin-client'
import { formatFecha } from '@/lib/utils/format'

export default function AuditoriaPage() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    async function load() {
      try {
        const res = await adminFetch('/api/admin/academia/auditoria')
        const json = await res.json()
        if (!res.ok) throw new Error(json.error || 'Sin acceso')
        setRows(json.rows || [])
      } catch (e) {
        setError(e.message || 'No se pudo cargar')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  return (
    <AdminLayout title="Auditoría" subtitle="Marcas de asistencia y cobros registrados">
      {loading ? <p>Cargando…</p> : null}
      {error ? <p style={{ color: '#dc2626' }}>{error}</p> : null}
      {!loading && !error ? (
        <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {rows.map((r) => (
            <li key={r.id_auditoria} className="academy-card" style={{ padding: 14, marginBottom: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                <strong>{r.accion} · {r.entidad}</strong>
                <span style={{ fontSize: 12, color: 'var(--academy-muted)' }}>{formatFecha(r.creado_en?.slice(0, 10))}</span>
              </div>
              <p style={{ fontSize: 13, margin: '6px 0 0', color: 'var(--academy-muted)' }}>
                {r.usuario?.nombre_completo || r.usuario?.username || 'Usuario'}
                {r.id_entidad ? ` · #${r.id_entidad}` : ''}
              </p>
              {r.detalle ? (
                <pre style={{ fontSize: 11, marginTop: 8, overflow: 'auto', opacity: 0.85 }}>
                  {JSON.stringify(r.detalle)}
                </pre>
              ) : null}
            </li>
          ))}
          {rows.length === 0 ? <p>No hay registros aún. Las marcas de asistencia y cobros vía panel generan entradas aquí.</p> : null}
        </ul>
      ) : null}
    </AdminLayout>
  )
}