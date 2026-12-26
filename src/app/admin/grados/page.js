'use client'

import { useEffect, useState } from 'react'
import AdminLayout from '@/components/layout/AdminLayout'
import BeltIcon from '@/components/ui/BeltIcon'
import { SkeletonList } from '@/components/ui/Skeleton'
import { listarGrados, listarAlumnos } from '@/lib/services/alumno.service'
import { useDisciplina } from '@/lib/academia/useDisciplina'
import { useRouter } from 'next/navigation'

export default function GradosPage() {
  const [grados, setGrados] = useState([])
  const [conteo, setConteo] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const disciplina = useDisciplina()
  const router = useRouter()

  useEffect(() => {
    async function load() {
      setLoading(true)
      try {
        const [g, alumnos] = await Promise.all([
          listarGrados(),
          listarAlumnos({ estado: 'activo' }),
        ])
        setGrados(g)
        const map = {}
        for (const a of alumnos || []) {
          const id = a.id_grado_actual || a.grado?.id_grado
          if (!id) continue
          map[id] = (map[id] || 0) + 1
        }
        setConteo(map)
      } catch (err) {
        setError(err?.message || 'No se pudieron cargar los grados')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  return (
    <AdminLayout title="Grados" subtitle="Cinturones de taekwondo">
      <div style={{ maxWidth: 880, margin: '0 auto' }}>
        {!disciplina.usaGrados ? (
          <div className="academy-card">
            <p style={{ fontWeight: 700, marginBottom: 6 }}>Los grados son solo de taekwondo</p>
            <p style={{ fontSize: 14, color: 'var(--academy-muted)', marginBottom: 12 }}>
              MMA y ballet no usan cinturones. Cambia a la pestaña Taekwondo para ver este catálogo.
            </p>
            <button type="button" className="ios-btn ios-btn-primary" onClick={() => router.push('/admin/dashboard')}>Ir a Taekwondo</button>
          </div>
        ) : (
        <>
        {error && (
          <div role="alert" style={{ marginBottom: 14, padding: 12, borderRadius: 12, background: 'rgba(229,57,53,0.1)', color: '#B71C1C' }}>
            {error}
          </div>
        )}
        {loading ? (
          <div className="academy-card">
            <SkeletonList rows={8} />
          </div>
        ) : grados.length === 0 ? (
          <div className="academy-card">
            <p style={{ fontSize: 14, color: 'var(--academy-muted)' }}>No hay grados en el catálogo.</p>
          </div>
        ) : (
          <div className="academy-belt-grid">
            {grados.map((g) => (
              <div key={g.id_grado} className="academy-belt-card">
                <BeltIcon grado={g} size={72} title={g.nombre} />
                <strong>{g.nombre}</strong>
                <span>{g.descripcion || `Nivel ${g.nivel ?? '—'}`}</span>
                <span>{conteo[g.id_grado] || 0} alumnos</span>
              </div>
            ))}
          </div>
        )}
        </>
        )}
      </div>
    </AdminLayout>
  )
}
